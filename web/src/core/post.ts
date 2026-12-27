/** The picture's last steps: soft contact shadows, halos around bright things, and colours. */
import * as THREE from 'three';

const vertexShader = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) {
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending });
}

const LEVELS = 5;

export class Post {
  readonly target: THREE.WebGLRenderTarget;
  private ao: THREE.WebGLRenderTarget;
  private aoBlur: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  private aoPass = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDepth;
    uniform mat4 uProjection, uInverse;
    uniform vec2 uTexel;
    uniform float uRadius;
    vec3 at(vec2 uv) { float d = textureLod(tDepth, uv, 0.0).r; vec4 p = uInverse * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
    void main() {
      float d = texture2D(tDepth, vUv).r;
      if (d >= 1.0) { gl_FragColor = vec4(1.0); return; }
      vec3 p = at(vUv);
      vec3 l = at(vUv - vec2(uTexel.x, 0.0)), r = at(vUv + vec2(uTexel.x, 0.0));
      vec3 b = at(vUv - vec2(0.0, uTexel.y)), t = at(vUv + vec2(0.0, uTexel.y));
      vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p;
      vec3 dy = abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p;
      vec3 n = normalize(cross(dx, dy));
      float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float px = uRadius * uProjection[1][1] * 0.5 / -p.z;
      px = min(px, 0.12);
      float occ = 0.0;
      const int N = 14;
      for (int i = 0; i < N; i++) {
        float k = (float(i) + noise) / float(N);
        float a = (float(i) + noise) * 2.399963;
        vec2 o = vec2(cos(a), sin(a)) * sqrt(k) * px;
        o.x *= uTexel.x / uTexel.y;
        vec3 q = at(vUv + o) - p;
        float len = length(q);
        float c = max(0.0, dot(q, n) - 0.012 * -p.z * 0.05 - 0.006) / (len + 0.0001);
        occ += c * smoothstep(uRadius * 1.6, uRadius * 0.4, len);
      }
      float v = 1.0 - occ / float(N) * 1.9;
      gl_FragColor = vec4(clamp(v, 0.0, 1.0), fract(-p.z / 255.0 * 1.0), floor(-p.z) / 255.0, 1.0);
      gl_FragColor.g = -p.z;
    }`,
    { tDepth: { value: null }, uProjection: { value: new THREE.Matrix4() }, uInverse: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 0.7 } },
  );

  private blurPass = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tMap;
    uniform vec2 uTexel;
    void main() {
      vec4 c = texture2D(tMap, vUv);
      float sum = 0.0, w = 0.0;
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
        vec4 s = textureLod(tMap, vUv + vec2(x, y) * uTexel, 0.0);
        float k = exp(-abs(s.g - c.g) * 3.0);
        sum += s.r * k; w += k;
      }
      gl_FragColor = vec4(sum / w, c.g, 0.0, 1.0);
    }`,
    { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } },
  );

  private downPass = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tMap;
    uniform vec2 uTexel;
    uniform float uFirst;
    vec3 s(vec2 o) {
      vec3 c = min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(24.0));
      if (uFirst > 0.5) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(1.0, 2.6, m); }
      return c;
    }
    void main() {
      vec3 c = s(vec2(0.0)) * 4.0 + s(vec2(-1.0)) + s(vec2(1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0));
      gl_FragColor = vec4(c / 8.0, 1.0);
    }`,
    { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } },
  );

  private upPass = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tMap;
    uniform vec2 uTexel;
    void main() {
      vec3 c = vec3(0.0);
      c += texture2D(tMap, vUv + vec2(-1.0, 0.0) * uTexel * 2.0).rgb + texture2D(tMap, vUv + vec2(1.0, 0.0) * uTexel * 2.0).rgb;
      c += texture2D(tMap, vUv + vec2(0.0, -1.0) * uTexel * 2.0).rgb + texture2D(tMap, vUv + vec2(0.0, 1.0) * uTexel * 2.0).rgb;
      c += 2.0 * (texture2D(tMap, vUv + vec2(-1.0, -1.0) * uTexel).rgb + texture2D(tMap, vUv + vec2(1.0, 1.0) * uTexel).rgb + texture2D(tMap, vUv + vec2(1.0, -1.0) * uTexel).rgb + texture2D(tMap, vUv + vec2(-1.0, 1.0) * uTexel).rgb);
      gl_FragColor = vec4(c / 12.0, 1.0);
    }`,
    { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } },
    THREE.AdditiveBlending,
  );

  readonly finalPass = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tMap, tAo, tBloom;
    uniform float uExposure, uBloom, uVignette, uAo;
    vec3 tone(vec3 x) {
      // Khronos "neutral" curve: keeps the matte colours, only bends the highlights.
      const float start = 0.8 - 0.04, desat = 0.15;
      float m = min(x.r, min(x.g, x.b));
      float off = m < 0.08 ? m - 6.25 * m * m : 0.04;
      x -= off;
      float peak = max(x.r, max(x.g, x.b));
      if (peak < start) return x;
      float d = 1.0 - start;
      float np = 1.0 - d * d / (peak + d - start);
      x *= np / peak;
      float g = 1.0 - 1.0 / (desat * (peak - np) + 1.0);
      return mix(x, vec3(np), g);
    }
    void main() {
      vec3 c = texture2D(tMap, vUv).rgb;
      float ao = texture2D(tAo, vUv).r;
      ao = mix(1.0, pow(ao, 1.5), uAo);
      float bright = smoothstep(1.2, 3.0, max(c.r, max(c.g, c.b)));
      c *= mix(mix(vec3(0.16, 0.10, 0.13), vec3(1.0), ao), vec3(1.0), bright);
      c += texture2D(tBloom, vUv).rgb * uBloom;
      c = tone(c * uExposure);
      vec2 q = vUv - 0.5;
      c *= 1.0 - uVignette * smoothstep(0.25, 0.95, dot(q, q) * 2.0);
      c = pow(max(c, 0.0), vec3(0.96));
      c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 1.0);
      gl_FragColor = linearToOutputTexel(vec4(clamp(c, 0.0, 1.0), 1.0));
      float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      gl_FragColor.rgb += (n - 0.5) / 255.0;
    }`,
    {
      tMap: { value: null }, tAo: { value: null }, tBloom: { value: null },
      uExposure: { value: 1 }, uBloom: { value: 0.3 }, uVignette: { value: 0.32 }, uAo: { value: 1 },
    },
  );

  constructor() {
    const depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture });
    const half = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    this.ao = new THREE.WebGLRenderTarget(4, 4, half);
    this.aoBlur = new THREE.WebGLRenderTarget(4, 4, half);
    for (let i = 0; i < LEVELS; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, half));
    this.scene.add(this.quad);
    this.quad.frustumCulled = false;
  }

  setSize(w: number, h: number) {
    this.target.setSize(w, h);
    const hw = Math.max(1, w >> 1);
    const hh = Math.max(1, h >> 1);
    this.ao.setSize(hw, hh);
    this.aoBlur.setSize(hw, hh);
    this.mips.forEach((m, i) => m.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
  }

  private draw(renderer: THREE.WebGLRenderer, material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(this.scene, this.camera);
  }

  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, exposure: number) {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    const a = this.aoPass.uniforms;
    a.tDepth!.value = this.target.depthTexture;
    a.uProjection!.value.copy(camera.projectionMatrix);
    a.uInverse!.value.copy(camera.projectionMatrixInverse);
    a.uTexel!.value.set(1 / this.ao.width, 1 / this.ao.height);
    this.draw(renderer, this.aoPass, this.ao);
    this.blurPass.uniforms.tMap!.value = this.ao.texture;
    this.blurPass.uniforms.uTexel!.value.set(1 / this.ao.width, 1 / this.ao.height);
    this.draw(renderer, this.blurPass, this.aoBlur);

    let source: THREE.WebGLRenderTarget = this.target;
    for (let i = 0; i < LEVELS; i++) {
      const u = this.downPass.uniforms;
      u.tMap!.value = source.texture;
      u.uTexel!.value.set(1 / source.width, 1 / source.height);
      u.uFirst!.value = i === 0 ? 1 : 0;
      this.draw(renderer, this.downPass, this.mips[i]!);
      source = this.mips[i]!;
    }
    for (let i = LEVELS - 1; i > 0; i--) {
      const m = this.mips[i]!;
      this.upPass.uniforms.tMap!.value = m.texture;
      this.upPass.uniforms.uTexel!.value.set(1 / m.width, 1 / m.height);
      this.draw(renderer, this.upPass, this.mips[i - 1]!);
    }
    const f = this.finalPass.uniforms;
    f.tMap!.value = this.target.texture;
    f.tAo!.value = this.aoBlur.texture;
    f.tBloom!.value = this.mips[0]!.texture;
    f.uExposure!.value = exposure;
    this.draw(renderer, this.finalPass, null);
    renderer.autoClear = auto;
  }
}

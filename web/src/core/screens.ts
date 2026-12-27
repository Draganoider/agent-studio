/** Every monitor and whiteboard in the studio, drawn by one shader each. */
import * as THREE from 'three';
import { shared } from './materials.ts';

export const SCREEN = { off: 0, code: 1, terminal: 2, web: 3, docs: 4, error: 5, rest: 6, dots: 7 } as const;
export type ScreenMode = (typeof SCREEN)[keyof typeof SCREEN];

export interface PanelHandle {
  /** Screens: mode and colour. Boards: how much is drawn, 0..1. */
  set(mode: number, color?: THREE.ColorRepresentation): void;
  place(matrix: THREE.Matrix4): void;
  remove(): void;
}

class Panels {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** How many panels there is room for. It grows with the hall. */
  private space = 256;
  private info = new THREE.InstancedBufferAttribute(new Float32Array(this.space * 4), 4);
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(this.space * 3), 3);
  private free: number[] = [];
  private used = 0;

  constructor(fragment: string, uniforms: Record<string, THREE.IUniform> = {}) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('info', this.info);
    g.setAttribute('tint', this.tint);
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uLamp: shared.uLamp, uGlow: shared.uGlow, ...uniforms },
      vertexShader: /* glsl */ `
        attribute vec4 info; attribute vec3 tint;
        varying vec2 vUv; flat varying vec4 vInfo; flat varying vec3 vTint; flat varying vec3 vN;
        void main() { vUv = uv; vInfo = info; vTint = tint; vN = normalize(mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
          gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; flat varying vec4 vInfo; flat varying vec3 vTint; flat varying vec3 vN;
        uniform float uTime, uLamp, uGlow;
        #define HOUR 3600.0
        float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        ${fragment}`,
    });
    this.mesh = new THREE.InstancedMesh(g, m, this.space);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  private grow() {
    const wider = (old: THREE.InstancedBufferAttribute) => {
      const values = new Float32Array(this.space * old.itemSize);
      values.set(old.array);
      return new THREE.InstancedBufferAttribute(values, old.itemSize);
    };
    // Frees the old buffers on the graphics card. The next frame makes new ones.
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.space *= 2;
    this.info = wider(this.info);
    this.tint = wider(this.tint);
    this.mesh.geometry.setAttribute('info', this.info);
    this.mesh.geometry.setAttribute('tint', this.tint);
    this.mesh.instanceMatrix = wider(this.mesh.instanceMatrix);
  }

  add(matrix: THREE.Matrix4, width: number, height: number, seed: number): PanelHandle {
    const i = this.free.pop() ?? this.used++;
    if (this.used > this.space) this.grow();
    this.mesh.count = this.used;
    this.info.setXYZW(i, 0, width / Math.max(0.01, height), seed, shared.uTime.value);
    const m = new THREE.Matrix4();
    const place = (at: THREE.Matrix4) => {
      m.copy(at).scale(new THREE.Vector3(width, height, 1));
      this.mesh.setMatrixAt(i, m);
      this.mesh.instanceMatrix.needsUpdate = true;
    };
    place(matrix);
    const c = new THREE.Color('#58c7f3');
    this.tint.setXYZ(i, c.r, c.g, c.b);
    this.info.needsUpdate = this.tint.needsUpdate = true;
    let gone = false;
    return {
      place,
      set: (mode, color) => {
        if (gone) return;
        if (this.info.getX(i) !== mode) {
          this.info.setX(i, mode);
          this.info.setW(i, shared.uTime.value);
          this.info.needsUpdate = true;
        }
        if (color !== undefined) {
          c.set(color);
          this.tint.setXYZ(i, c.r, c.g, c.b);
          this.tint.needsUpdate = true;
        }
      },
      remove: () => {
        if (gone) return;
        gone = true;
        this.mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
        this.mesh.instanceMatrix.needsUpdate = true;
        this.free.push(i);
      },
    };
  }
}

export const makeScreens = () =>
  new Panels(/* glsl */ `
  float row(vec2 uv, float n, float y, float x0, float x1) {
    float f = fract(uv.y * n);
    return step(floor(uv.y * n), y) * step(y, floor(uv.y * n)) * step(0.28, f) * step(f, 0.74) * step(x0, uv.x) * step(uv.x, x1);
  }
  void main() {
    float mode = floor(vInfo.x + 0.5), aspect = vInfo.y, seed = vInfo.z, age = mod(uTime - vInfo.w, HOUR);
    vec2 uv = vUv;
    vec2 q = abs(uv - 0.5) * vec2(aspect, 1.0) - vec2(aspect, 1.0) * 0.5 + 0.05;
    float corner = length(max(q, 0.0));
    if (corner > 0.05) discard;
    // A working screen shines in the room's colour, so that you can tell it from far away.
    vec3 back = vec3(0.012, 0.022, 0.04) + vTint * (mode > 0.5 && mode < 4.5 || mode > 6.5 ? 0.09 + 0.09 * uv.y : 0.02);
    vec3 c = back;
    vec3 ink = vTint;
    float t = uTime + seed * 50.0;
    if (mode == 0.0) { c = vec3(0.012, 0.014, 0.02); }
    else if (mode == 1.0) {
      float n = 11.0, sc = t * 1.25 + sin(t * 0.7) * 0.6;
      float y = floor(uv.y * n - sc + 1000.0);
      float f = fract(uv.y * n - sc + 1000.0);
      // Large numbers have no digits left behind the point, and then every line gets the same length.
      y = mod(y, 256.0);
      float ind = floor(h(vec2(y * 0.31, seed)) * 4.0) * 0.07;
      float len = 0.18 + h(vec2(y, seed + 2.0)) * 0.5;
      float on = step(0.3, f) * step(f, 0.72) * step(0.12, h(vec2(y, seed + 5.0)));
      float a = step(0.09 + ind, uv.x) * step(uv.x, 0.09 + ind + len * 0.45);
      float b = step(0.12 + ind + len * 0.45, uv.x) * step(uv.x, 0.12 + ind + len);
      vec3 alt = h(vec2(y, seed + 8.0)) > 0.5 ? vec3(1.0, 0.62, 0.25) : vec3(0.55, 0.95, 0.55);
      c += on * (a * ink * 1.5 + b * alt * 0.85);
      c += step(uv.x, 0.045) * ink * 0.12;
    } else if (mode == 2.0) {
      float n = 9.0;
      float shown = mod(t * 2.6, n + 5.0);
      float y = floor((1.0 - uv.y) * n), f = fract((1.0 - uv.y) * n);
      float block = mod(floor(t * 2.6 / (n + 5.0)), 64.0);
      float len = 0.2 + 0.65 * h(vec2(y + block * 17.0, seed));
      c += step(y, shown) * step(0.3, f) * step(f, 0.7) * step(0.07, uv.x) * step(uv.x, 0.07 + len) * vec3(0.35, 1.0, 0.5) * 1.05;
      c += step(y, shown) * step(0.3, f) * step(f, 0.7) * step(0.03, uv.x) * step(uv.x, 0.05) * vec3(1.0, 0.8, 0.3);
    } else if (mode == 3.0) {
      c = vec3(0.75, 0.8, 0.86) * 0.5;
      c = mix(c, ink * 0.9, step(0.84, uv.y));
      float sc = t * 0.12;
      vec2 g = vec2(uv.x * 3.0, uv.y * 2.6 + sc);
      vec2 cell = floor(g), f = fract(g);
      float card = step(0.1, f.x) * step(f.x, 0.9) * step(0.15, f.y) * step(f.y, 0.9) * step(uv.y, 0.82);
      c = mix(c, 0.25 + 0.75 * vec3(h(cell + seed), h(cell + 3.1), h(cell + 7.7)), card * 0.8);
    } else if (mode == 4.0) {
      c = vec3(0.93, 0.89, 0.78) * (0.5 - 0.26 * uLamp);
      float n = 12.0, y = floor(uv.y * n), f = fract(uv.y * n);
      float len = 0.55 + 0.33 * h(vec2(y, seed + floor(t / 9.0)));
      float here = n - 1.0 - floor(mod(t * 1.33, n));
      c = mix(c, ink * 0.75 + 0.2, step(abs(y - here), 0.1) * step(0.06, uv.x) * step(uv.x, 0.94));
      c = mix(c, vec3(0.1, 0.1, 0.16), step(0.35, f) * step(f, 0.68) * step(0.1, uv.x) * step(uv.x, len));
    } else if (mode == 5.0) {
      float p = 0.5 + 0.5 * sin(t * 7.0);
      c = vec3(0.35, 0.03, 0.03) + vec3(0.8, 0.08, 0.05) * p * 0.7;
      vec2 k = (uv - 0.5) * vec2(aspect, 1.0);
      float cross_ = min(abs(k.x - k.y), abs(k.x + k.y));
      c += step(cross_, 0.06) * step(length(k), 0.3) * vec3(1.6);
    } else if (mode == 6.0) {
      vec2 k = (uv - 0.5) * vec2(aspect, 1.0);
      vec2 m = vec2(sin(t * 0.31) * (aspect * 0.5 - 0.2), sin(t * 0.43) * 0.3);
      c += ink * 0.45 * smoothstep(0.12, 0.1, length(k - m));
    } else {
      vec2 k = (uv - 0.5) * vec2(aspect, 1.0);
      for (int i = 0; i < 3; i++) {
        float b = max(0.0, sin(t * 4.0 - float(i) * 0.9)) * 0.08;
        c += ink * 1.3 * smoothstep(0.085, 0.07, length(k - vec2((float(i) - 1.0) * 0.26, b)));
      }
    }
    float sheen = smoothstep(0.02, 0.0, abs(uv.x * 0.6 + uv.y - 1.18)) * 0.02;
    float open = smoothstep(0.0, 0.25, age);
    gl_FragColor = vec4((c * open * (1.05 + 0.5 * uLamp) + sheen), 1.0);
  }`);

export const makeBoards = () =>
  new Panels(/* glsl */ `
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  void main() {
    float aspect = vInfo.y, seed = vInfo.z, shown = vInfo.x;
    vec2 p = vec2(vUv.x * aspect, vUv.y);
    float px = clamp(fwidth(p.y) * 1.5, 0.002, 0.03);
    vec2 g = vec2(p.x / aspect * 4.0, p.y * 2.0);
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    f.x *= aspect / 2.0;
    float order = (cell.x + (1.0 - cell.y) * 4.0 + 0.5) / 8.0;
    float k = smoothstep(order - 0.09, order + 0.02, shown);
    float r = h(cell + seed * 9.0);
    float d = 1.0;
    float a = atan(f.y, f.x) / 6.2832 + 0.5;
    if (r < 0.2) d = a < k ? abs(length(f) - 0.27) : 1.0;
    else if (r < 0.4) { vec2 q = abs(f) - 0.25; d = a < k ? abs(max(q.x, q.y)) : 1.0; }
    else if (r < 0.55) d = min(seg(f, vec2(-0.3, -0.22), vec2(-0.3 + 0.3 * k, -0.22 + 0.48 * k)), k > 0.5 ? min(seg(f, vec2(0.0, 0.26), vec2(0.3, -0.22)), seg(f, vec2(0.3, -0.22), vec2(-0.3, -0.22))) : 1.0);
    else if (r < 0.7) { d = seg(f, vec2(-0.38, 0.0), vec2(-0.38 + 0.72 * k, 0.0)); if (k > 0.9) d = min(d, min(seg(f, vec2(0.34, 0.0), vec2(0.2, 0.12)), seg(f, vec2(0.34, 0.0), vec2(0.2, -0.12)))); }
    else { for (int i = 0; i < 3; i++) { float y = 0.24 - float(i) * 0.24; d = min(d, seg(f, vec2(-0.36, y), vec2(-0.36 + k * (0.35 + 0.35 * h(cell + float(i) + seed)), y))); } }
    float ink = 1.0 - smoothstep(0.028 - px, 0.028 + px, d);
    vec3 col = r < 0.3 ? vec3(0.9, 0.32, 0.12) : (r < 0.62 ? vec3(0.08, 0.1, 0.16) : vTint * 0.75);
    vec3 paper = vec3(0.86, 0.85, 0.81) * (0.42 + 0.42 * (1.0 - uLamp)) * (0.85 + 0.15 * vN.z);
    gl_FragColor = vec4(mix(paper, col * 0.7, ink * step(0.01, k)), 1.0);
  }`);

/** Big letters for the plain room's toy blocks. */
export function letterTexture(text: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.font = `900 ${text.length > 1 ? 150 : 215}px "Nunito Variable", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, 128, 140);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * All materials. Nearly everything in the studio is drawn with one shader ("matte"): colour,
 * roughness, metalness and glow are stored per vertex, so a whole room is a single draw call.
 */
import * as THREE from 'three';

/** Values every material shares. Changing one here changes the whole picture. */
export const shared = {
  uTime: { value: 0 },
  /** Top-down map of all lamp light, see lightfield.ts. */
  uField: { value: null as THREE.Texture | null },
  /** min x, min z, 1 / width, 1 / depth of the area the map covers. */
  uFieldArea: { value: new THREE.Vector4(-50, -50, 0.01, 0.01) },
  /** How strong lamps are: 0 at noon, 1 at night. */
  uLamp: { value: 0 },
  uGlow: { value: 1 },
  /** Where the sun stands, as metres its light moves sideways per metre of height. */
  uSunSide: { value: new THREE.Vector2(0, 0.5) },
  /** Colour and strength of the sun patches on the hall's floor. */
  uSunPatch: { value: new THREE.Color(0, 0, 0) },
};

const fieldPars = /* glsl */ `
uniform sampler2D uField;
uniform vec4 uFieldArea;
uniform float uLamp;
uniform float uGlow;
uniform float uTime;
varying vec3 vWorld;
vec3 fieldLight(vec3 wp, vec3 wn) {
  vec2 uv = (wp.xz - uFieldArea.xy) * uFieldArea.zw;
  vec3 c = texture2D(uField, uv).rgb;
  float e = 0.006;
  vec3 k = vec3(0.33);
  float gx = dot(texture2D(uField, uv + vec2(e, 0.0)).rgb - texture2D(uField, uv - vec2(e, 0.0)).rgb, k);
  float gz = dot(texture2D(uField, uv + vec2(0.0, e)).rgb - texture2D(uField, uv - vec2(0.0, e)).rgb, k);
  float base = dot(c, k) + 0.02;
  vec3 dir = normalize(vec3(gx / base * 2.2, 0.75, gz / base * 2.2));
  float wrap = dot(wn, dir) * 0.6 + 0.4;
  float fall = exp(-max(wp.y - 0.6, 0.0) * 0.33);
  return c * max(wrap, 0.0) * fall;
}
`;

const worldVertex = /* glsl */ `
#include <project_vertex>
#ifdef USE_INSTANCING
  vWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif
`;

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** Adds the lamp light to a standard material's shader. */
function withField(shader: Shader) {
  Object.assign(shader.uniforms, shared);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
    .replace('#include <project_vertex>', worldVertex);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${fieldPars}`)
    .replace(
      '#include <lights_fragment_end>',
      /* glsl */ `#include <lights_fragment_end>
      vec3 wn = inverseTransformDirection(normal, viewMatrix);
      reflectedLight.indirectDiffuse += fieldLight(vWorld, wn) * uLamp * BRDF_Lambert(material.diffuseColor) * 3.14159;`,
    );
}

export interface MatteOptions {
  /** Pieces move with uBones, for agents. */
  bones?: THREE.Matrix4[];
  glass?: boolean;
  map?: THREE.Texture;
}

export interface MatteUniforms {
  /** 1 = lights on, 0 = the room is asleep. */
  uAwake: { value: number };
  uFade: { value: number };
  /** Glow of things that are lamps and nothing else: 1 = switched on, 0 = off. */
  uLit: { value: number };
  uBones?: { value: THREE.Matrix4[] };
}

export type MatteMaterial = THREE.MeshStandardMaterial & { own: MatteUniforms };

const bonePars = /* glsl */ `
attribute float bone;
uniform mat4 uBones[8];
`;

export function matte(options: MatteOptions = {}): MatteMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }) as MatteMaterial;
  if (options.glass) {
    m.transparent = true;
    m.depthWrite = false;
    m.side = THREE.DoubleSide;
  }
  if (options.map) m.map = options.map;
  m.own = { uAwake: { value: 1 }, uFade: { value: 1 }, uLit: { value: 1 } };
  if (options.bones) m.own.uBones = { value: options.bones };
  m.onBeforeCompile = (shader) => {
    withField(shader);
    Object.assign(shader.uniforms, m.own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 surf;\nvarying vec4 vSurf;\n${options.bones ? bonePars : ''}`)
      .replace('#include <begin_vertex>', `vSurf = surf;\n${options.bones ? 'vec3 transformed = (uBones[int(bone + 0.5)] * vec4(position, 1.0)).xyz;' : '#include <begin_vertex>'}`);
    if (options.bones) {
      shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3(uBones[int(bone + 0.5)]) * normal;');
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSurf;\nuniform float uAwake;\nuniform float uFade;\nuniform float uLit;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vSurf.x, 0.05);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vSurf.z * 8.0 * uGlow * uAwake * uLit;`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float grey = dot(outgoingLight, vec3(0.3, 0.55, 0.15));
        outgoingLight = mix(vec3(grey) * vec3(0.62, 0.68, 0.9) * 0.6, outgoingLight, 0.25 + 0.75 * uAwake);
        ${options.glass ? 'diffuseColor.a = vSurf.w * uFade;' : ''}
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => `matte${options.bones ? 'B' : ''}${options.glass ? 'G' : ''}${options.map ? 'M' : ''}`;
  return m;
}

/** The depth material that lets an agent's moving pieces cast shadows. */
export function boneDepth(bones: THREE.Matrix4[]): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBones = { value: bones };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${bonePars}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = (uBones[int(bone + 0.5)] * vec4(position, 1.0)).xyz;');
  };
  m.customProgramCacheKey = () => 'boneDepth';
  return m;
}

// --- floors ---------------------------------------------------------------------------------

export const FLOOR_PATTERNS = ['planks', 'checker', 'tiles', 'stone', 'grass', 'carpet', 'metal', 'blocks', 'concrete', 'sand', 'grid', 'dirt'] as const;
export type FloorPattern = (typeof FLOOR_PATTERNS)[number];

export interface FloorStyle {
  pattern: FloorPattern;
  /** Main colour, second colour, lines or grout. */
  colors: [string, string, string];
  /** Size of one tile, plank or cell in metres. */
  scale?: number;
  /** 0 = matte, 1 = polished. */
  gloss?: number;
  /** Colour of the band along the edge, if there is one. */
  border?: string;
}

const noisePars = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.1 + 7.0) * 0.3 + vnoise(p * 4.3 + 3.0) * 0.15; }
/** 1 on a line of half width w around 0, smooth at every distance. */
float line(float d, float w) { float a = fwidth(d) * 0.75 + 0.0005; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
`;

const patternCode: Record<FloorPattern, string> = {
  planks: /* glsl */ `
    float row = floor(p.y / s * 3.2);
    vec2 q = vec2(p.x / s + h21(vec2(row, 1.7)) * 5.0, p.y / s * 3.2);
    float len = floor(q.x / 1.9);
    float k = h21(vec2(row, len));
    col = mix(uC1, uC2, k * 0.8 + 0.2 * vnoise(vec2(q.x * 1.3, p.y * 26.0 / s)));
    float seam = max(line(fract(q.y) - 0.5 + 0.5 * sign(0.5 - fract(q.y)), 0.0), max(line(min(fract(q.y), 1.0 - fract(q.y)), 0.035), line(min(fract(q.x / 1.9), 1.0 - fract(q.x / 1.9)) * 1.9, 0.012)));
    col = mix(col, uC3, seam * 0.75);
    rough = 0.55 + 0.2 * k;`,
  checker: /* glsl */ `
    vec2 q = p / s;
    vec2 c = floor(q);
    float k = mod(c.x + c.y, 2.0);
    vec2 f = min(fract(q), 1.0 - fract(q));
    col = mix(uC1, uC2, k) * (0.94 + 0.1 * h21(c));
    col = mix(col, uC3, max(line(f.x, 0.02), line(f.y, 0.02)) * 0.8);
    rough = 0.42;`,
  tiles: /* glsl */ `
    vec2 q = p / s;
    vec2 c = floor(q);
    vec2 f = min(fract(q), 1.0 - fract(q));
    col = mix(uC1, uC2, h21(c)) * (0.95 + 0.1 * vnoise(p * 3.0));
    col = mix(col, uC3, max(line(f.x, 0.03), line(f.y, 0.03)));
    rough = 0.5;`,
  stone: /* glsl */ `
    vec2 q = p / s;
    vec2 ic = floor(q);
    float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = ic + vec2(x, y);
      vec2 o = g + 0.5 + (vec2(h21(g), h21(g + 31.7)) - 0.5) * 0.75;
      float d = length(q - o);
      if (d < d1) { d2 = d1; d1 = d; id = g; } else if (d < d2) d2 = d;
    }
    col = mix(uC1, uC2, h21(id + 3.0)) * (0.9 + 0.2 * vnoise(p * 4.0));
    col = mix(col, uC3, 1.0 - smoothstep(0.05, 0.13, d2 - d1));
    rough = 0.85;`,
  grass: /* glsl */ `
    float n = fbm(p / s);
    float tuft = vnoise(p * 9.0) * 0.5 + vnoise(p * 21.0) * 0.5;
    col = mix(uC1, uC2, smoothstep(0.3, 0.7, n));
    col = mix(col, uC3, smoothstep(0.62, 0.8, tuft) * 0.45);
    rough = 0.95;`,
  carpet: /* glsl */ `
    float weave = 0.94 + 0.06 * sin(p.x * 60.0) * sin(p.y * 60.0) * smoothstep(0.03, 0.0, fwidth(p.x));
    vec2 q = p / s;
    float k = mod(floor(q.x) + floor(q.y), 2.0);
    vec2 f = abs(fract(q) - 0.5);
    float dia = line(f.x + f.y - 0.32, 0.05);
    col = mix(uC1, uC2, k * 0.35) * weave;
    col = mix(col, uC3, dia * 0.5);
    rough = 0.97;`,
  metal: /* glsl */ `
    vec2 q = p / s;
    vec2 c = floor(q);
    vec2 f = min(fract(q), 1.0 - fract(q));
    col = mix(uC1, uC2, h21(c)) * (0.92 + 0.16 * vnoise(vec2(p.x * 2.0, p.y * 24.0)));
    float bolt = 1.0 - smoothstep(0.022, 0.032, length(f - 0.09));
    col = mix(col, uC3, max(max(line(f.x, 0.012), line(f.y, 0.012)), bolt * 0.8));
    rough = 0.42; metal = 0.35;`,
  blocks: /* glsl */ `
    vec2 q = p / s;
    vec2 c = floor(q);
    vec2 sub = floor(q * 4.0);
    vec2 f = min(fract(q), 1.0 - fract(q));
    float big = step(0.62, vnoise(c * 0.43 + 4.0));
    vec3 a = mix(uC1, uC2, h21(sub) * 0.65);
    col = mix(a, uC3 * (0.85 + 0.3 * h21(sub + 9.0)), big);
    col *= 1.0 - 0.13 * max(line(f.x, 0.02), line(f.y, 0.02));
    rough = 0.95;`,
  concrete: /* glsl */ `
    vec2 q = p / s;
    vec2 f = min(fract(q), 1.0 - fract(q));
    col = mix(uC1, uC2, fbm(p * 1.4)) * (0.95 + 0.08 * h21(floor(q)));
    col = mix(col, uC3, max(line(f.x, 0.008), line(f.y, 0.008)) * 0.7);
    float stain = smoothstep(0.62, 0.75, fbm(p * 0.7 + 20.0));
    col = mix(col, uC3, stain * 0.22);
    rough = 0.7 - stain * 0.2;`,
  sand: /* glsl */ `
    float r = sin(p.y * 7.0 / s + fbm(p / s) * 7.0) * 0.5 + 0.5;
    col = mix(uC1, uC2, r * 0.6 + 0.4 * fbm(p * 2.0));
    col = mix(col, uC3, step(0.985, h21(floor(p * 14.0))) * 0.6);
    rough = 1.0;`,
  grid: /* glsl */ `
    vec2 q = p / s;
    vec2 f = min(fract(q), 1.0 - fract(q));
    float l = max(line(f.x, 0.015), line(f.y, 0.015));
    float dot_ = 1.0 - smoothstep(0.05, 0.07, length(f));
    col = mix(uC1, uC2, 0.5 + 0.5 * vnoise(p * 0.6));
    float run = smoothstep(0.93, 1.0, sin(q.x * 0.7 + q.y * 0.35 - uTime * 0.7));
    glow = uC3 * (l * (0.16 + run * 0.5) + dot_ * 0.6);
    rough = 0.35;`,
  dirt: /* glsl */ `
    float n = fbm(p / s);
    col = mix(uC1, uC2, smoothstep(0.25, 0.75, n));
    float moss = smoothstep(0.56, 0.7, fbm(p * 0.55 / s + 13.0) + 0.08 * vnoise(p * 9.0));
    col = mix(col, uC3, moss);
    col *= 0.9 + 0.2 * vnoise(p * 11.0);
    rough = 0.97;`,
};

/** The top of a platform. The geometry needs an `edge` attribute: metres to the platform's edge. */
export function floorMaterial(style: FloorStyle): MatteMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }) as MatteMaterial;
  m.own = { uAwake: { value: 1 }, uFade: { value: 1 }, uLit: { value: 1 } };
  const uniforms = {
    uC1: { value: new THREE.Color(style.colors[0]) },
    uC2: { value: new THREE.Color(style.colors[1]) },
    uC3: { value: new THREE.Color(style.colors[2]) },
    uBorder: { value: new THREE.Color(style.border ?? style.colors[2]) },
    uScale: { value: style.scale ?? 1 },
    uGloss: { value: style.gloss ?? 0 },
  };
  m.onBeforeCompile = (shader) => {
    withField(shader);
    Object.assign(shader.uniforms, uniforms, m.own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float edge;\nvarying float vEdge;\nvarying vec2 vPlan;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge;\nvPlan = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vEdge;\nvarying vec2 vPlan;\nuniform vec3 uC1, uC2, uC3, uBorder;\nuniform float uScale, uGloss, uAwake, uFade;\n${noisePars}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 p = vPlan; float s = uScale;
        vec3 col = uC1; vec3 glow = vec3(0.0); float rough = 0.8; float metal = 0.0;
        { ${patternCode[style.pattern]} }
        ${style.border ? 'float b = smoothstep(0.5, 0.46, vEdge); col = mix(col, uBorder, b); glow *= 1.0 - b; col = mix(col, uBorder * 0.7, line(vEdge - 0.62, 0.025));' : ''}
        col *= 0.8 + 0.2 * smoothstep(0.0, 0.35, vEdge);
        diffuseColor.rgb = col;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(rough, 0.18, uGloss);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow * uAwake * uGlow;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float grey = dot(outgoingLight, vec3(0.3, 0.55, 0.15));
        outgoingLight = mix(vec3(grey) * vec3(0.62, 0.68, 0.9) * 0.6, outgoingLight, 0.25 + 0.75 * uAwake);
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => `floor-${style.pattern}-${style.border ? 1 : 0}`;
  return m;
}

/** The hall's own floor: warm planks with carpet runners between the platforms. */
export function hallFloorMaterial(spacing: number, loungeRadius: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    withField(shader);
    shader.uniforms.uSpacing = { value: spacing };
    shader.uniforms.uLounge = { value: loungeRadius };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uSpacing, uLounge;
        uniform vec2 uSunSide;
        uniform vec3 uSunPatch;
        ${noisePars}
        /** Sun that falls through tall windows: slanted patches with the shadows of the bars, which wander with the hours. */
        float sunPatch(vec2 p) {
          vec2 s = normalize(uSunSide);
          float v = p.y / max(s.y, 0.3);
          vec2 q = vec2(p.x - s.x * v, v) + uSunSide * 5.0;
          vec2 cell = vec2(8.6, 15.0);
          float row = floor(q.y / cell.y);
          q.x += row * cell.x * 0.5;
          vec2 f = (fract(q / cell) - 0.5) * cell;
          vec2 size = vec2(1.75, 3.9);
          vec2 e = abs(f);
          float soft = 0.22;
          // The far end is round, like the windows.
          float top = size.y - 0.55 * (e.x * e.x) / size.x;
          float a = (1.0 - smoothstep(size.x - soft, size.x + soft, e.x)) * (1.0 - smoothstep(top - soft, top + soft, e.y));
          float bars = min(abs(abs(f.x) - 0.6), abs(abs(f.y + 0.6) - 1.25));
          return a * (0.35 + 0.65 * smoothstep(0.05, 0.2, bars));
        }
        /** Metres to the border between two honeycomb cells, and the cell's own middle. */
        vec3 honey(vec2 p) {
          vec2 r = vec2(1.0, 1.7320508) * uSpacing;
          vec2 h = r * 0.5;
          vec2 a = mod(p + h, r) - h;
          vec2 b = mod(p, r) - h;
          vec2 g = dot(a, a) < dot(b, b) ? a : b;
          vec2 q = abs(g);
          float d = max(q.x, dot(q, vec2(0.5, 0.8660254)));
          return vec3(uSpacing * 0.5 - d, p - g);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 p = vWorld.xz;
        float row = floor(p.y * 2.1);
        float qx = p.x * 0.42 + h21(vec2(row, 4.2)) * 7.0;
        float k = h21(vec2(row, floor(qx)));
        vec3 wood = mix(vec3(0.150, 0.080, 0.052), vec3(0.255, 0.142, 0.088), k * 0.75 + 0.25 * vnoise(vec2(p.x * 1.1, p.y * 17.0)));
        float fy = fract(p.y * 2.1), fx = fract(qx);
        wood *= 1.0 - 0.55 * max(line(min(fy, 1.0 - fy), 0.02), line(min(fx, 1.0 - fx), 0.004));
        vec3 hc = honey(p);
        float lounge = length(p) - uLounge;
        float d = hc.x;
        if (length(hc.yz) < 1.0) d = min(d, 1e3);
        float ringD = abs(lounge - 1.15);
        float run = 1.0 - smoothstep(0.62, 0.63 + fwidth(d), d);
        if (length(hc.yz) < 1.0) run = max(run, 0.0);
        float ringRun = 1.0 - smoothstep(0.62, 0.63 + fwidth(ringD), ringD);
        float cd = ringRun > run ? ringD : d;
        float carpet = max(run, ringRun);
        vec3 rug = mix(vec3(0.135, 0.038, 0.044), vec3(0.178, 0.050, 0.054), vnoise(p * 2.5)) * (0.92 + 0.08 * sin(p.x * 50.0) * sin(p.y * 50.0));
        rug = mix(rug, vec3(0.40, 0.235, 0.12), line(cd - 0.5, 0.022));
        diffuseColor.rgb = mix(wood, rug, carpet);
        float rough = mix(0.52 + 0.2 * k, 0.97, carpet);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uSunPatch * sunPatch(vWorld.xz);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'hall-floor';
  return m;
}

/** A flat glowing colour, used for platform edges. */
export function glowMaterial(color: THREE.ColorRepresentation, strength = 2): THREE.MeshBasicMaterial {
  const c = new THREE.Color(color);
  const m = new THREE.MeshBasicMaterial({ color: c.multiplyScalar(strength) });
  m.toneMapped = false;
  return m;
}

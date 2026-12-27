/** Small effects from one shared set: sparks, smoke, bubbles and so on. All of them are one draw. */
import * as THREE from 'three';

export const EFFECTS = ['sparks', 'glow', 'smoke', 'bubbles', 'embers', 'stars', 'magic', 'hearts', 'code', 'dust', 'sleep', 'confetti', 'leaves', 'drops'] as const;
export type EffectKind = (typeof EFFECTS)[number];

interface Recipe {
  /** Picture in the atlas. */
  shape: number[];
  life: [number, number];
  size: [number, number];
  /** Size at the end compared with the start. */
  grow: number;
  /** Start speed: sideways and up. */
  spread: number;
  up: [number, number];
  gravity: number;
  color: string;
  glow: number;
  alpha: number;
  /** Particles per second at rate 1. */
  rate: number;
  jitter: number;
  spin: number;
}

const SHAPE = { dot: 0, diamond: 1, star: 2, puff: 3, bubble: 4, heart: 5, brace: 6, tag: 7, z: 8, square: 9, leaf: 10, ring: 11, plus: 12, note: 13, drop: 14 };
const TILES = 4;

const recipes: Record<EffectKind, Recipe> = {
  sparks: { shape: [SHAPE.diamond, SHAPE.dot], life: [0.35, 0.8], size: [0.05, 0.09], grow: 0.2, spread: 0.9, up: [0.8, 1.9], gravity: -4, color: '#ffc45c', glow: 4, alpha: 1, rate: 14, jitter: 0.06, spin: 4 },
  glow: { shape: [SHAPE.dot], life: [1.4, 2.6], size: [0.05, 0.12], grow: 0.4, spread: 0.1, up: [0.12, 0.35], gravity: 0, color: '#9dffb0', glow: 3, alpha: 0.9, rate: 5, jitter: 0.3, spin: 0 },
  smoke: { shape: [SHAPE.puff], life: [1.2, 2.0], size: [0.22, 0.38], grow: 1.7, spread: 0.1, up: [0.6, 0.95], gravity: 0, color: '#77727f', glow: 0.6, alpha: 0.8, rate: 5, jitter: 0.08, spin: 0.6 },
  bubbles: { shape: [SHAPE.bubble], life: [1.2, 2.4], size: [0.06, 0.15], grow: 1.3, spread: 0.12, up: [0.35, 0.75], gravity: 0, color: '#bff6ff', glow: 1.3, alpha: 0.85, rate: 5, jitter: 0.2, spin: 0 },
  embers: { shape: [SHAPE.dot], life: [0.9, 2], size: [0.025, 0.055], grow: 0.3, spread: 0.25, up: [0.5, 1.3], gravity: 0.2, color: '#ff8a3c', glow: 5, alpha: 1, rate: 9, jitter: 0.16, spin: 0 },
  stars: { shape: [SHAPE.star], life: [0.8, 1.5], size: [0.08, 0.16], grow: 0.2, spread: 0.35, up: [0.25, 0.7], gravity: 0, color: '#ffe27a', glow: 3, alpha: 1, rate: 5, jitter: 0.22, spin: 2 },
  magic: { shape: [SHAPE.diamond, SHAPE.star, SHAPE.ring], life: [0.9, 1.7], size: [0.07, 0.17], grow: 0.3, spread: 0.28, up: [0.25, 0.7], gravity: 0, color: '#b066ff', glow: 4, alpha: 1, rate: 6, jitter: 0.22, spin: 1.5 },
  hearts: { shape: [SHAPE.heart], life: [1, 1.8], size: [0.1, 0.18], grow: 0.6, spread: 0.2, up: [0.35, 0.7], gravity: 0, color: '#ff6f91', glow: 1.6, alpha: 1, rate: 3, jitter: 0.2, spin: 0 },
  code: { shape: [SHAPE.brace, SHAPE.tag, SHAPE.plus], life: [1, 1.8], size: [0.14, 0.22], grow: 0.8, spread: 0.18, up: [0.35, 0.65], gravity: 0, color: '#6fd3ff', glow: 2, alpha: 0.95, rate: 2.5, jitter: 0.25, spin: 0 },
  dust: { shape: [SHAPE.puff], life: [0.4, 0.8], size: [0.12, 0.22], grow: 2, spread: 0.7, up: [0.15, 0.5], gravity: 0, color: '#cdbca8', glow: 0.7, alpha: 0.55, rate: 10, jitter: 0.12, spin: 1 },
  sleep: { shape: [SHAPE.z], life: [2, 2.6], size: [0.13, 0.2], grow: 1.7, spread: 0.1, up: [0.28, 0.4], gravity: 0, color: '#cfd8ff', glow: 1.3, alpha: 0.9, rate: 0.75, jitter: 0.04, spin: 0 },
  confetti: { shape: [SHAPE.square, SHAPE.diamond], life: [1.4, 2.4], size: [0.06, 0.11], grow: 1, spread: 1.5, up: [2.2, 4], gravity: -3.6, color: '#ffffff', glow: 1.2, alpha: 1, rate: 30, jitter: 0.2, spin: 7 },
  leaves: { shape: [SHAPE.leaf], life: [2.4, 4], size: [0.08, 0.14], grow: 1, spread: 0.4, up: [-0.5, -0.25], gravity: 0, color: '#8fd668', glow: 0.8, alpha: 1, rate: 1.2, jitter: 0.7, spin: 1.6 },
  drops: { shape: [SHAPE.drop], life: [0.4, 0.7], size: [0.05, 0.09], grow: 0.8, spread: 0.1, up: [-0.2, 0], gravity: -5, color: '#7fe08a', glow: 1.4, alpha: 1, rate: 1.5, jitter: 0.08, spin: 0 },
};

const MAX = 1400;

export class Effects {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private data = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private live: { p: THREE.Vector3; v: THREE.Vector3; r: Recipe; age: number; life: number; size: number; shape: number; angle: number; spin: number; color: THREE.Color }[] = [];

  constructor() {
    const g = new THREE.PlaneGeometry(1, 1);
    for (const [k, a] of [['data', this.data], ['look', this.look], ['tint', this.tint]] as const) {
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
    }
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tAtlas: { value: atlas() } },
      vertexShader: /* glsl */ `
        attribute vec4 data; attribute vec4 look; attribute vec4 tint;
        varying vec2 vUv; varying vec4 vTint; varying float vShape;
        void main() {
          vUv = uv; vTint = tint; vShape = look.y;
          float s = sin(look.x), c = cos(look.x);
          vec2 q = mat2(c, s, -s, c) * position.xy * data.w;
          vec4 p = viewMatrix * vec4(data.xyz, 1.0);
          p.xy += q;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tAtlas;
        varying vec2 vUv; varying vec4 vTint; varying float vShape;
        void main() {
          vec2 cell = vec2(mod(vShape, ${TILES}.0), floor(vShape / ${TILES}.0));
          vec4 t = texture2D(tAtlas, (cell + clamp(vUv, 0.03, 0.97)) / ${TILES}.0);
          float a = t.a * min(vTint.a, 1.0);
          if (a < 0.01) discard;
          gl_FragColor = vec4(vTint.rgb * t.r, a);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(g, m, MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }

  emit(kind: EffectKind, at: THREE.Vector3, color?: string, count = 1, power = 1) {
    const r = recipes[kind];
    if (!r) return;
    for (let i = 0; i < count && this.live.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = r.spread * Math.sqrt(Math.random()) * power;
      const c = new THREE.Color(kind === 'confetti' ? `hsl(${Math.random() * 360}, 85%, 62%)` : (color ?? r.color));
      this.live.push({
        p: at.clone().add(V.set((Math.random() - 0.5) * 2 * r.jitter, (Math.random() - 0.5) * r.jitter, (Math.random() - 0.5) * 2 * r.jitter)),
        v: new THREE.Vector3(Math.cos(a) * s, lerp(r.up, Math.random()) * power, Math.sin(a) * s),
        r,
        age: 0,
        life: lerp(r.life, Math.random()),
        size: lerp(r.size, Math.random()),
        shape: r.shape[Math.floor(Math.random() * r.shape.length)]!,
        angle: r.spin ? Math.random() * 6 : 0,
        spin: (Math.random() - 0.5) * 2 * r.spin,
        color: c.multiplyScalar(Math.max(0.6, r.glow)),
      });
    }
  }

  /** Emits steadily: call every frame. */
  stream(kind: EffectKind, at: THREE.Vector3, dt: number, rate = 1, color?: string) {
    const n = (recipes[kind]?.rate ?? 0) * rate * dt;
    const count = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    if (count) this.emit(kind, at, color, count);
  }

  update(dt: number) {
    let n = 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]!;
      p.age += dt;
      if (p.age >= p.life) {
        this.live[i] = this.live[this.live.length - 1]!;
        this.live.pop();
        continue;
      }
      p.v.y += p.r.gravity * dt;
      p.v.x *= 1 - 0.6 * dt;
      p.v.z *= 1 - 0.6 * dt;
      p.p.addScaledVector(p.v, dt);
      if (p.r.gravity < 0 && p.p.y < 0.04) {
        p.p.y = 0.04;
        p.v.set(0, 0, 0);
      }
      p.angle += p.spin * dt;
    }
    for (const p of this.live) {
      const k = p.age / p.life;
      const alpha = p.r.alpha * Math.min(1, k * 8) * Math.min(1, (1 - k) * 2.5);
      this.data.setXYZW(n, p.p.x, p.p.y, p.p.z, p.size * (1 + (p.r.grow - 1) * k));
      this.look.setXYZW(n, p.angle, p.shape, 0, 0);
      this.tint.setXYZW(n, p.color.r, p.color.g, p.color.b, alpha);
      n++;
    }
    this.mesh.count = n;
    this.data.needsUpdate = this.look.needsUpdate = this.tint.needsUpdate = true;
  }
}

const V = new THREE.Vector3();
const lerp = ([a, b]: [number, number], t: number) => a + (b - a) * t;

function atlas(): THREE.CanvasTexture {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S * TILES;
  const g = c.getContext('2d')!;
  const tile = (i: number, draw: () => void) => {
    g.save();
    // The texture is flipped, so row 0 is at the bottom of the canvas.
    g.translate((i % TILES) * S + S / 2, (TILES - 1 - Math.floor(i / TILES)) * S + S / 2);
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.lineCap = g.lineJoin = 'round';
    draw();
    g.restore();
  };
  const poly = (pts: [number, number][]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  const soft = (r: number, stops: [number, string][]) => {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [o, s] of stops) f.addColorStop(o, s);
    g.fillStyle = f;
    g.fillRect(-S / 2, -S / 2, S, S);
  };
  const letter = (s: string, size: number) => {
    g.font = `900 ${size}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s, 0, 2);
  };
  tile(SHAPE.dot, () => soft(28, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]));
  tile(SHAPE.diamond, () => poly([[0, -26], [14, 0], [0, 26], [-14, 0]]));
  tile(SHAPE.star, () => poly(Array.from({ length: 8 }, (_, i) => [Math.sin((i * Math.PI) / 4) * (i % 2 ? 8 : 27), -Math.cos((i * Math.PI) / 4) * (i % 2 ? 8 : 27)] as [number, number])));
  tile(SHAPE.puff, () => soft(30, [[0, 'rgba(255,255,255,.95)'], [0.55, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]));
  tile(SHAPE.bubble, () => {
    soft(27, [[0, 'rgba(255,255,255,.12)'], [0.72, 'rgba(255,255,255,.2)'], [0.86, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(-9, -9, 4.5, 0, 7);
    g.fill();
  });
  tile(SHAPE.heart, () => {
    g.beginPath();
    g.moveTo(0, 22);
    g.bezierCurveTo(-42, -8, -18, -34, 0, -12);
    g.bezierCurveTo(18, -34, 42, -8, 0, 22);
    g.fill();
  });
  tile(SHAPE.brace, () => letter('{ }', 36));
  tile(SHAPE.tag, () => letter('</>', 30));
  tile(SHAPE.z, () => letter('z', 58));
  tile(SHAPE.square, () => g.fillRect(-16, -11, 32, 22));
  tile(SHAPE.leaf, () => {
    g.beginPath();
    g.moveTo(-24, 14);
    g.quadraticCurveTo(-14, -24, 24, -16);
    g.quadraticCurveTo(18, 22, -24, 14);
    g.fill();
  });
  tile(SHAPE.ring, () => {
    g.beginPath();
    g.arc(0, 0, 20, 0, 7);
    g.stroke();
  });
  tile(SHAPE.plus, () => letter('+', 58));
  tile(SHAPE.note, () => letter('♪', 54));
  tile(SHAPE.drop, () => {
    g.beginPath();
    g.moveTo(0, -24);
    g.bezierCurveTo(26, 10, 14, 24, 0, 24);
    g.bezierCurveTo(-14, 24, -26, 10, 0, -24);
    g.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

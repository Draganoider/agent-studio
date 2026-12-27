/** Renderer, sun, sky and the frame loop. The studio and the kit's preview both use it. */
import * as THREE from 'three';
import { daylightAt, type Daylight } from './daylight.ts';
import { LightField } from './lightfield.ts';
import { shared } from './materials.ts';
import { Post } from './post.ts';

/** Pixels of the sharpest picture, a little more than 2560 by 1440. */
const SHARP = 3_800_000;

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(26, 1, 1, 400);
  readonly renderer: THREE.WebGLRenderer;
  readonly field = new LightField();
  readonly post = new Post();
  readonly sun = new THREE.DirectionalLight();
  readonly ambient = new THREE.HemisphereLight();
  /** The point the camera looks at; the sun's shadow follows it. */
  readonly focus = new THREE.Vector3();
  shadowRange = 45;
  /** Fixed hour for screenshots, or null for the real time. */
  hour: number | null = null;
  light: Daylight = daylightAt(12);
  /** Called before every drawn frame with the seconds since the last one. */
  readonly onFrame: ((dt: number, time: number) => void)[] = [];
  onLight: (light: Daylight) => void = () => {};
  frames = 0;
  /** Milliseconds of script work per frame, smoothed. */
  cpu = 0;

  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private time = 0;
  private last = 0;
  private lightAge = Infinity;
  private raf = 0;
  private maxPixels = SHARP;
  private slow = { time: 0, frames: 0 };
  private tooSlow = 0;
  private fine = 0;
  /** How many good stretches it takes until a sharper picture is tried again. */
  private patience = 12;
  /** Seconds per picture before the picture was made less sharp, and how often that did not help. */
  private before = 0;
  private useless = 0;
  private leaveUntil = 0;
  /** Every picture the monitor can show while the camera moves; otherwise about 60 a second, to save power. */
  moving = true;

  constructor(readonly canvas: HTMLCanvasElement) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer = renderer;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.info.autoReset = false;

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.radius = 2.5;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun, this.sun.target, this.ambient);

    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTop: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() } },
        vertexShader: 'varying vec4 vP; void main() { vP = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vP; }',
        fragmentShader: 'varying vec4 vP; uniform vec3 uTop, uBottom; void main() { vec2 s = vP.xy / vP.w; float k = smoothstep(-0.9, 1.0, s.y); gl_FragColor = vec4(mix(uBottom, uTop, k), 1.0); }',
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    this.scene.environment = makeEnvironment(renderer);

    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
    Object.assign(window, { pauseForShot: (on: boolean) => (on ? this.stop() : this.start()) });
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(this.maxPixels / (w * h)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.post.setSize(Math.round(w * ratio), Math.round(h * ratio));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.raf || document.hidden) return;
    this.last = performance.now();
    this.slow = { time: 0, frames: 0 };
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      // The first frame's time can lie before the start, and nothing may ever run backwards.
      const since = Math.max(0, (now - this.last) / 1000);
      if (!this.moving && since < 1 / 85) return;
      this.last = now;
      this.frame(Math.min(0.1, since));
      this.adapt(since);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** A computer that cannot keep up gets a slightly less sharp picture. */
  private adapt(since: number) {
    // One long pause, such as while a room loads, says nothing about the computer.
    if (since > 0.12) return;
    this.slow.time += since;
    if (++this.slow.frames < 120) return;
    const average = this.slow.time / this.slow.frames;
    this.slow = { time: 0, frames: 0 };
    if (this.leaveUntil > performance.now()) return;
    const slow = average > 1 / 38;
    this.tooSlow = slow ? this.tooSlow + 1 : 0;
    this.fine = average < 1 / 50 ? this.fine + 1 : 0;
    if (this.fine >= this.patience && this.maxPixels < SHARP) {
      // Whatever kept the computer busy may be over. Try, but wait longer each time it was not.
      this.fine = 0;
      this.patience = Math.min(this.patience * 2, 400);
      this.maxPixels = Math.min(SHARP, this.maxPixels / 0.72);
      return this.resize();
    }
    if (this.tooSlow < 3) return;
    this.tooSlow = 0;
    this.useless = this.before && average > this.before * 0.93 ? this.useless + 1 : 0;
    this.before = average;
    if (this.useless >= 2) {
      // Fewer pixels do not help, so something else sets the pace: a slow monitor, or a power saver.
      this.useless = this.before = 0;
      this.leaveUntil = performance.now() + 10 * 60_000;
      this.maxPixels = SHARP;
      return this.resize();
    }
    if (this.maxPixels < 1_200_000) return;
    this.maxPixels = Math.min(this.maxPixels, this.canvas.width * this.canvas.height) * 0.72;
    this.resize();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  frame(dt: number) {
    const begin = performance.now();
    this.time += dt;
    this.frames++;
    // The graphics card counts with few digits, so its clock starts again every hour.
    shared.uTime.value = this.time % 3600;
    this.lightAge += dt;
    if (this.lightAge > 5) this.updateLight();
    for (const f of this.onFrame) f(dt, this.time);
    this.placeSun();
    this.renderer.info.reset();
    this.renderer.shadowMap.needsUpdate = this.frames % 2 === 1;
    this.field.render(this.renderer);
    this.sky.position.copy(this.camera.position);
    this.renderer.setRenderTarget(this.post.target);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.post.render(this.renderer, this.camera, this.light.exposure);
    this.cpu += (performance.now() - begin - this.cpu) * 0.05;
  }

  updateLight() {
    this.lightAge = 0;
    const now = new Date();
    const hour = this.hour ?? now.getHours() + now.getMinutes() / 60;
    const l = daylightAt(hour);
    this.light = l;
    this.sun.color.copy(l.sun);
    this.sun.intensity = l.sunPower;
    this.ambient.color.copy(l.sky);
    this.ambient.groundColor.copy(l.ground);
    this.ambient.intensity = l.ambient;
    this.scene.environmentIntensity = 0.16 + 0.3 * (1 - l.lamp);
    shared.uLamp.value = l.lamp;
    shared.uGlow.value = 0.75 + 0.45 * l.lamp;
    this.sky.material.uniforms.uTop!.value.copy(l.top);
    this.sky.material.uniforms.uBottom!.value.copy(l.bottom);
    this.onLight(l);
  }

  private placeSun() {
    const c = this.sun.shadow.camera;
    const r = Math.round(this.shadowRange);
    if (c.right !== r) {
      c.left = c.bottom = -r;
      c.right = c.top = r;
      c.near = 1;
      c.far = 220;
      c.updateProjectionMatrix();
    }
    // Move the shadow camera in steps of whole texels, or shadow edges would crawl.
    const step = (2 * r) / this.sun.shadow.mapSize.x;
    const dir = this.light.sunDirection;
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    const up = dir.clone().cross(right);
    const a = Math.round(this.focus.dot(right) / step) * step;
    const b = Math.round(this.focus.dot(up) / step) * step;
    const p = right.multiplyScalar(a).addScaledVector(up, b);
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(dir, 110);
  }
}

/** Soft boxes of light around the scene. Only metals and polished things show them clearly. */
function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const add = (color: string, power: number, size: [number, number, number], at: [number, number, number]) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const b = new THREE.Mesh(new THREE.BoxGeometry(...size), m);
    b.position.set(...at);
    s.add(b);
  };
  s.background = new THREE.Color('#5b4c52');
  add('#8a6f60', 1, [40, 0.5, 40], [0, -8, 0]);
  add('#ffe9cc', 7, [9, 0.4, 5], [-5, 12, -4]);
  add('#dfe9ff', 4, [6, 0.4, 8], [9, 11, 5]);
  add('#ffd3a0', 5, [0.4, 5, 7], [-14, 3, 2]);
  add('#cfd8ff', 3, [0.4, 6, 8], [14, 4, -2]);
  add('#fff2dd', 3.5, [8, 5, 0.4], [2, 4, 14]);
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s, 0.05).texture;
  g.dispose();
  return t;
}

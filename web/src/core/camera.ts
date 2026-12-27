/** Looks at the studio from above. It can turn and tilt, but never get lost or go below the floor. */
import * as THREE from 'three';

export interface View {
  x: number;
  y: number;
  z: number;
  distance: number;
  /** Radians around the hall; 0 looks from the front door. */
  turn: number;
  /** Radians above the horizon. */
  tilt: number;
}

export class CameraRig {
  readonly view: View;
  readonly goal: View;
  minDistance = 7;
  maxDistance = 140;
  minTilt = 0.32;
  maxTilt = 1.32;
  /** How far the camera's target may leave the middle. */
  reach = 40;
  /** Called when the user moves the camera. */
  onUser: () => void = () => {};
  /** Set while a drag is going on, so that it does not count as a click. */
  dragged = false;
  private speed = 5;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private canvas: HTMLElement,
    start: View,
    private focus: THREE.Vector3,
  ) {
    this.view = { ...start };
    this.goal = { ...start };
    this.listen();
    this.apply();
  }

  fly(to: Partial<View>, speed = 3.2) {
    if (to.turn !== undefined) {
      // Take the short way around.
      const d = to.turn - this.goal.turn;
      to = { ...to, turn: this.goal.turn + d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI };
    }
    Object.assign(this.goal, to);
    this.speed = speed;
    this.limit();
  }

  jump(to: Partial<View>) {
    this.fly(to);
    Object.assign(this.view, this.goal);
    this.apply();
  }

  update(dt: number) {
    const k = 1 - Math.exp(-dt * this.speed);
    const v = this.view as unknown as Record<string, number>;
    const g = this.goal as unknown as Record<string, number>;
    for (const p of ['x', 'y', 'z', 'turn', 'tilt']) v[p]! += (g[p]! - v[p]!) * k;
    this.view.distance *= Math.pow(this.goal.distance / this.view.distance, k);
    this.apply();
  }

  get moving(): boolean {
    return this.pointers.size > 0 || Math.abs(this.goal.distance / this.view.distance - 1) > 0.002 || Math.hypot(this.goal.x - this.view.x, this.goal.z - this.view.z) > 0.02 || Math.abs(this.goal.turn - this.view.turn) > 0.001;
  }

  private apply() {
    const v = this.view;
    const c = Math.cos(v.tilt) * v.distance;
    this.camera.position.set(v.x + Math.sin(v.turn) * c, v.y + Math.sin(v.tilt) * v.distance, v.z + Math.cos(v.turn) * c);
    this.camera.lookAt(v.x, v.y, v.z);
    this.camera.near = Math.max(0.5, v.distance * 0.08);
    this.camera.far = v.distance + 330;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.focus.set(v.x, v.y, v.z);
  }

  private limit() {
    const g = this.goal;
    g.tilt = Math.max(this.minTilt, Math.min(this.maxTilt, g.tilt));
    g.distance = Math.max(this.minDistance, Math.min(this.maxDistance, g.distance));
    const r = Math.hypot(g.x, g.z);
    if (r > this.reach) {
      g.x *= this.reach / r;
      g.z *= this.reach / r;
    }
  }

  /** Where the mouse points on the floor. */
  floorAt(clientX: number, clientY: number, height = 0): THREE.Vector3 | null {
    const b = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector3(((clientX - b.left) / b.width) * 2 - 1, -((clientY - b.top) / b.height) * 2 + 1, 0.5).unproject(this.camera);
    const d = p.sub(this.camera.position).normalize();
    if (d.y > -0.02) return null;
    return this.camera.position.clone().addScaledVector(d, (height - this.camera.position.y) / d.y);
  }

  private pan(dx: number, dy: number) {
    const k = (this.view.distance * 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / this.canvas.clientHeight;
    const s = Math.sin(this.view.turn);
    const c = Math.cos(this.view.turn);
    const ry = dy / Math.max(0.35, Math.sin(this.view.tilt));
    this.goal.x -= (dx * c + ry * s) * k;
    this.goal.z -= (-dx * s + ry * c) * k;
  }

  private listen() {
    const el = this.canvas;
    let button = 0;
    let moved = 0;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      button = e.button;
      moved = 0;
      this.dragged = false;
      this.pinch = 0;
    });
    el.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 5) return;
      this.dragged = true;
      this.speed = 12;
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch) this.goal.distance *= this.pinch / d;
        this.pinch = d;
        this.pan(dx / 2, dy / 2);
      } else if (button === 2 || button === 1 || e.shiftKey) this.pan(dx, dy);
      else {
        this.goal.turn -= dx * 0.005;
        this.goal.tilt += dy * 0.004;
      }
      this.limit();
      this.onUser();
    });
    const up = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      this.pinch = 0;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const before = this.goal.distance;
        const amount = Math.max(-120, Math.min(120, e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY));
        this.goal.distance = Math.max(this.minDistance, Math.min(this.maxDistance, before * Math.exp(amount * 0.0016)));
        // Zoom towards the mouse.
        const f = this.floorAt(e.clientX, e.clientY);
        const k = 1 - this.goal.distance / before;
        if (f && Math.hypot(f.x, f.z) < this.reach * 2) {
          this.goal.x += (f.x - this.goal.x) * k;
          this.goal.z += (f.z - this.goal.z) * k;
        }
        this.speed = 9;
        this.limit();
        this.onUser();
      },
      { passive: false },
    );
  }
}

/** An agent that can walk: from one station to the next, in through the door and out again. */
import type { Point } from '../../../shared/hex.ts';
import { Agent } from '../core/agent.ts';
import type { AnimationName } from '../core/poses.ts';
import type { Station } from '../core/stations.ts';
import type { Nav } from './nav.ts';

const turnTowards = (from: number, to: number, k: number) => {
  let d = to - from;
  d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
  return from + d * Math.min(1, k);
};

export class Actor {
  x = 0;
  z = 0;
  rot = 0;
  station: Station | null = null;
  walking = false;
  /** Seconds since it reached its station. */
  settled = 0;
  /** The station's direction follows the viewer, as with the "?" sign. */
  facesViewer = false;
  gone = false;
  private y = 0;
  private path: Point[] = [];
  private leg = 0;
  private speed = 2;
  private gait: AnimationName = 'walk';
  private blend = 1;
  private from = { x: 0, z: 0, rot: 0 };
  private size = 1;
  private sizeGoal = 1;
  private arrived: (() => void) | null = null;

  constructor(
    readonly agent: Agent,
    private nav: Nav,
  ) {}

  /** Puts the agent somewhere at once. */
  place(s: Station) {
    this.station = s;
    this.walking = false;
    this.blend = 1;
    this.x = s.x;
    this.z = s.z;
    this.rot = s.rot;
    this.y = this.nav.height(s.x, s.z);
    this.settled = 0;
    this.agent.play(s.animation, { seat: s.seat, keys: s.keys });
    this.show();
  }

  /** Appears at a point, small at first. */
  enter(at: Point, rot: number) {
    this.x = at[0];
    this.z = at[1];
    this.rot = rot;
    this.y = this.nav.height(...at);
    this.size = 0.05;
    this.sizeGoal = 1;
    this.station = null;
    this.agent.play('stand');
    this.show();
  }

  walkTo(s: Station, options: { carry?: boolean; done?: () => void } = {}) {
    this.path = this.nav.path([this.x, this.z], [s.x, s.z]);
    this.leg = 0;
    this.station = s;
    this.walking = true;
    this.blend = 1;
    this.settled = 0;
    this.arrived = options.done ?? null;
    this.gait = options.carry ? 'carry' : 'walk';
    let length = Math.hypot(this.path[0]![0] - this.x, this.path[0]![1] - this.z);
    for (let i = 1; i < this.path.length; i++) length += Math.hypot(this.path[i]![0] - this.path[i - 1]![0], this.path[i]![1] - this.path[i - 1]![1]);
    // Long ways are walked a little faster, so that nobody is on the road for ever.
    this.speed = (1.75 + Math.min(1.35, Math.max(0, length - 8) * 0.05)) * (this.agent.scale < 0.9 ? 0.85 : 1);
    this.agent.play(this.gait);
  }

  /** Changes what it does without moving. */
  pose(animation: AnimationName, options: { restart?: boolean } = {}) {
    if (!this.station) return;
    this.station = { ...this.station, animation };
    if (!this.walking) this.agent.play(animation, { seat: this.station.seat, keys: this.station.keys, restart: options.restart });
  }

  /** Shrinks away. */
  vanish() {
    this.sizeGoal = 0;
  }

  update(dt: number, turn: number) {
    if (this.walking) this.walk(dt);
    else {
      this.settled += dt;
      const s = this.station;
      if (s) {
        const rot = this.facesViewer ? turn : s.rot;
        if (this.blend < 1) {
          this.blend = Math.min(1, this.blend + dt / 0.38);
          const k = this.blend * this.blend * (3 - 2 * this.blend);
          this.x = this.from.x + (s.x - this.from.x) * k;
          this.z = this.from.z + (s.z - this.from.z) * k;
          this.rot = turnTowards(this.from.rot, rot, k);
        } else this.rot = turnTowards(this.rot, rot, dt * 5);
        this.y += (this.nav.height(this.x, this.z) - this.y) * Math.min(1, dt * 12);
      }
    }
    if (this.size !== this.sizeGoal) {
      const d = this.sizeGoal - this.size;
      this.size = Math.abs(d) < 0.02 ? this.sizeGoal : this.size + d * Math.min(1, dt * 7);
      if (this.size === 0) this.gone = true;
    }
    this.show();
    this.agent.faceViewer(turn);
    this.agent.update(dt);
  }

  private walk(dt: number) {
    let left = this.speed * dt;
    while (left > 0 && this.leg < this.path.length) {
      const [tx, tz] = this.path[this.leg]!;
      const dx = tx - this.x;
      const dz = tz - this.z;
      const d = Math.hypot(dx, dz);
      const step = Math.min(left, d);
      if (d > 0.001) {
        this.x += (dx / d) * step;
        this.z += (dz / d) * step;
        this.rot = turnTowards(this.rot, Math.atan2(dx, dz), dt * 9);
      }
      this.agent.context.walked += step / this.agent.scale;
      left -= step;
      if (d <= step + 0.001) this.leg++;
    }
    this.y += (this.nav.height(this.x, this.z) - this.y) * Math.min(1, dt * 14);
    // The last steps end beside the seat; from there the agent slides into place.
    const last = this.path[this.path.length - 1]!;
    if (this.leg >= this.path.length || (this.leg >= this.path.length - 2 && Math.hypot(last[0] - this.x, last[1] - this.z) < 0.55)) {
      this.walking = false;
      this.from = { x: this.x, z: this.z, rot: this.rot };
      this.blend = 0;
      const s = this.station!;
      this.agent.play(s.animation, { seat: s.seat, keys: s.keys });
      const done = this.arrived;
      this.arrived = null;
      done?.();
    }
  }

  private show() {
    const r = this.agent.root;
    r.position.set(this.x, this.y, this.z);
    r.rotation.y = this.rot;
    r.scale.setScalar(Math.max(0.001, this.size));
  }

  dispose() {
    this.gone = true;
    this.agent.dispose();
  }
}

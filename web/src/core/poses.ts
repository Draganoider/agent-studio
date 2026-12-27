/**
 * The shared animations. An agent is six solid pieces, so an animation is just a function that says
 * where each piece is at a moment. Positions are in agent space: the agent stands at the origin,
 * looks towards +z, its left hand is at +x, and a worker is 1.6 tall. Helpers use the same numbers,
 * scaled down.
 */

export const BODY = 0;
export const HEAD = 1;
export const HAND_L = 2;
export const HAND_R = 3;
export const FOOT_L = 4;
export const FOOT_R = 5;
export const PIECES = 6;
const STRIDE = 9;

const REST: [number, number, number][] = [
  [0, 0.26, 0],
  [0, 0.92, 0],
  [0.47, 0.55, 0.04],
  [-0.47, 0.55, 0.04],
  [0.17, 0, 0.02],
  [-0.17, 0, 0.02],
];

/** Position, rotation (x, y, z in radians) and scale of each piece. */
export class Pose {
  readonly v = new Float32Array(PIECES * STRIDE);
  /** 1 = open eyes, 0 = asleep. */
  eyes = 1;

  reset(): this {
    for (let i = 0; i < PIECES; i++) {
      const [x, y, z] = REST[i]!;
      this.v.set([x, y, z, 0, 0, 0, 1, 1, 1], i * STRIDE);
    }
    this.eyes = 1;
    return this;
  }
  move(i: number, x: number, y: number, z: number): this {
    const o = i * STRIDE;
    this.v[o]! += x;
    this.v[o + 1]! += y;
    this.v[o + 2]! += z;
    return this;
  }
  at(i: number, x: number, y: number, z: number): this {
    this.v.set([x, y, z], i * STRIDE);
    return this;
  }
  turn(i: number, x: number, y: number, z: number): this {
    const o = i * STRIDE + 3;
    this.v[o]! += x;
    this.v[o + 1]! += y;
    this.v[o + 2]! += z;
    return this;
  }
  /** Turns the whole agent on the spot, on top of what its pieces do. */
  spin(angle: number): this {
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    for (let i = 0; i < PIECES; i++) {
      const o = i * STRIDE;
      const x = this.v[o]!;
      const z = this.v[o + 2]!;
      this.v[o] = x * c + z * s;
      this.v[o + 2] = z * c - x * s;
      this.v[o + 4]! += angle;
    }
    return this;
  }
  squash(i: number, amount: number): this {
    const o = i * STRIDE + 6;
    this.v[o]! *= 1 + amount * 0.5;
    this.v[o + 1]! *= 1 - amount;
    this.v[o + 2]! *= 1 + amount * 0.5;
    return this;
  }
  copy(p: Pose): this {
    this.v.set(p.v);
    this.eyes = p.eyes;
    return this;
  }
  mix(p: Pose, k: number): this {
    for (let i = 0; i < this.v.length; i++) this.v[i]! += (p.v[i]! - this.v[i]!) * k;
    this.eyes += (p.eyes - this.eyes) * k;
    return this;
  }
}

/** What an agent carries in its hands. */
export type Held = 'none' | 'mug' | 'phone' | 'folder' | 'sign' | 'marker' | 'book' | 'box' | 'paddle';

export interface PoseContext {
  /** Seconds since the animation started. */
  t: number;
  /** 0..1, different for every agent, so that nobody moves in step. */
  seed: number;
  /** Metres walked so far. */
  walked: number;
  /** Height of the seat, in worker units. */
  seat: number;
  /** Height and distance of the keyboard, in worker units. */
  keys: [number, number];
  /** How far the head turns to show its face to the viewer, in radians. */
  view: number;
  /** How far the whole agent would have to turn to look at the viewer, in radians. */
  face: number;
}

export interface Animation {
  held?: Held;
  /** Seconds to blend into this animation. */
  blend?: number;
  pose(p: Pose, c: PoseContext): void;
}

const { sin, cos, max, min, abs, PI } = Math;
const clamp01 = (x: number) => max(0, min(1, x));
const ease = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
/** 0 → 1 → 0 between a and b, with soft ends. */
const hump = (x: number, a: number, b: number, soft = 0.25) => ease((x - a) / soft) * (1 - ease((x - b + soft) / soft));
/** Small steps while `k` is on its way between 0 and 1, for turning on the spot. */
const steps = (p: Pose, k: number) => {
  const busy = 4 * k * (1 - k);
  p.move(FOOT_L, 0, max(0, sin(k * PI * 4)) * 0.09 * busy, 0).move(FOOT_R, 0, max(0, -sin(k * PI * 4)) * 0.09 * busy, 0);
};
/** Slow, never repeating wander between -1 and 1. */
const drift = (t: number, s: number) => sin(t * 0.61 + s * 40) * 0.5 + sin(t * 0.37 + s * 91) * 0.35 + sin(t * 1.13 + s * 17) * 0.15;
/** Looks somewhere, holds it, then looks somewhere else. */
function glance(t: number, s: number, every = 3.4): number {
  const n = t / every + s * 13;
  const i = Math.floor(n);
  const r = (k: number) => {
    const x = sin(k * 127.1 + s * 311.7) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  };
  return r(i) + (r(i + 1) - r(i)) * ease((n - i - 0.82) / 0.18);
}

function breathe(p: Pose, c: PoseContext, k = 1) {
  const b = sin(c.t * 1.9 + c.seed * 6.28);
  p.move(BODY, 0, b * 0.006 * k, 0).squash(BODY, -b * 0.012 * k);
  p.move(HEAD, 0, b * 0.013 * k, 0);
  p.move(HAND_L, 0, b * 0.011 * k, 0).move(HAND_R, 0, b * 0.011 * k, 0);
}

/** Puts the agent on a seat. The feet hang close together in front, as if there were legs. */
function sit(p: Pose, c: PoseContext, lean = 0) {
  const up = c.seat - 0.26 + 0.02;
  p.move(BODY, 0, up, 0).turn(BODY, lean, 0, 0);
  p.move(HEAD, 0, up - abs(lean) * 0.05, sin(lean) * 0.6).turn(HEAD, lean * 0.4, 0, 0);
  p.move(HAND_L, 0, up, 0).move(HAND_R, 0, up, 0);
  const swing = sin(c.t * 1.4 + c.seed * 9) * 0.02;
  p.at(FOOT_L, 0.15, max(0, c.seat - 0.37), 0.32 + swing).at(FOOT_R, -0.15, max(0, c.seat - 0.37), 0.32 - swing);
  p.turn(FOOT_L, -0.12, 0.08, 0).turn(FOOT_R, -0.12, -0.08, 0);
}

function keysAt(p: Pose, c: PoseContext, i: number, x: number, tap: number) {
  p.at(i, x, c.keys[0] + 0.075 + tap * 0.045, c.keys[1] - tap * 0.012);
}

export const animations = {
  stand: {
    pose(p, c) {
      breathe(p, c);
      p.turn(HEAD, 0.02 * drift(c.t, c.seed), glance(c.t, c.seed) * 0.45, 0.04 * drift(c.t * 0.8, c.seed + 0.3));
      p.move(HAND_L, 0, 0, 0.02 * drift(c.t, c.seed)).move(HAND_R, 0, 0, 0.02 * drift(c.t, c.seed + 0.5));
    },
  },

  walk: {
    blend: 0.22,
    pose(p, c) {
      const f = c.walked * 4.3 + c.seed * 6;
      const s = sin(f);
      const step = abs(cos(f));
      p.move(BODY, 0, step * 0.05, 0.03).turn(BODY, 0.09, s * 0.1, cos(f) * 0.045);
      p.move(HEAD, 0, step * 0.058 - 0.01, 0.06).turn(HEAD, 0.03, -s * 0.05, -cos(f) * 0.03);
      p.move(HAND_L, -0.03, 0.03 + abs(s) * 0.05, -s * 0.27).turn(HAND_L, s * 0.5, 0, 0);
      p.move(HAND_R, 0.03, 0.03 + abs(s) * 0.05, s * 0.27).turn(HAND_R, -s * 0.5, 0, 0);
      p.move(FOOT_L, -0.03, max(0, cos(f)) * 0.17, s * 0.26).turn(FOOT_L, max(0, cos(f)) * 0.55 - max(0, s) * 0.35, 0, 0);
      p.move(FOOT_R, 0.03, max(0, -cos(f)) * 0.17, -s * 0.26).turn(FOOT_R, max(0, -cos(f)) * 0.55 - max(0, -s) * 0.35, 0, 0);
    },
  },

  /** Walking with something in both hands. */
  carry: {
    held: 'folder',
    blend: 0.22,
    pose(p, c) {
      animations.walk.pose(p, c);
      const step = abs(cos(c.walked * 4.3 + c.seed * 6)) * 0.05;
      p.at(HAND_L, 0.21, 0.6 + step, 0.4).at(HAND_R, -0.21, 0.6 + step, 0.4);
      p.v[HAND_L * STRIDE + 3] = 0;
      p.v[HAND_R * STRIDE + 3] = 0;
    },
  },

  type: {
    pose(p, c) {
      sit(p, c, 0.07);
      breathe(p, c, 0.7);
      // Bursts of typing with short pauses to look at the screen.
      const n = c.t * 0.23 + c.seed * 7;
      const busy = ease((sin(n * 6.28) + 0.55) * 3);
      const a = c.t * 15 + c.seed * 10;
      const l = max(0, sin(a)) * busy;
      const r = max(0, sin(a * 0.93 + 2.2)) * busy;
      keysAt(p, c, HAND_L, 0.17 + sin(c.t * 2.3 + c.seed) * 0.05 * busy, l);
      keysAt(p, c, HAND_R, -0.17 + sin(c.t * 1.9 + c.seed * 3) * 0.06 * busy, r);
      p.turn(HEAD, 0.13 * busy - 0.03 + sin(a * 0.5) * 0.012 * busy, glance(c.t, c.seed, 4) * 0.13 + c.view * 0.8, 0);
      p.move(HEAD, 0, (l + r) * -0.006, 0.02);
      p.turn(BODY, 0, (l - r) * 0.02, 0);
    },
  },

  /** Reading at the desk: a book in both hands, and a page turned now and then. */
  deskRead: {
    held: 'book',
    pose(p, c) {
      sit(p, c, -0.06);
      breathe(p, c);
      const turn = hump((c.t + c.seed * 5) % 5, 3.9, 4.8);
      p.at(HAND_L, 0.23 - turn * 0.3, c.keys[0] + 0.3 + turn * 0.09, c.keys[1] - 0.16 + turn * 0.02);
      p.at(HAND_R, -0.23, c.keys[0] + 0.3, c.keys[1] - 0.16);
      p.turn(HEAD, 0.24, sin(c.t * 1.1 + c.seed * 4) * 0.13 + c.view * 0.4, 0.03);
      p.move(HEAD, 0, 0, 0.03);
    },
  },

  /** Watching something run: leaning back, hands on the desk, a foot tapping. */
  deskWatch: {
    pose(p, c) {
      sit(p, c, -0.13);
      breathe(p, c);
      const tap = max(0, sin(c.t * 7 + c.seed * 5)) * ease(sin(c.t * 0.8 + c.seed * 9) * 3);
      keysAt(p, c, HAND_L, 0.24, 0);
      p.at(HAND_R, -0.3, c.keys[0] + 0.07 + tap * 0.06, c.keys[1] - 0.05);
      p.turn(HEAD, -0.02, glance(c.t, c.seed, 2.6) * 0.16 + c.view, 0.05 * drift(c.t, c.seed));
      p.move(FOOT_R, 0, max(0, sin(c.t * 6.2)) * 0.05, 0);
    },
  },

  /** A hand on the chin, eyes on the ceiling. */
  deskThink: {
    pose(p, c) {
      sit(p, c, -0.03);
      breathe(p, c);
      p.at(HAND_R, -0.13, c.seat + 0.72, 0.36).turn(HAND_R, 0.4, 0, 0);
      keysAt(p, c, HAND_L, 0.24, max(0, sin(c.t * 4 + c.seed)) * 0.35);
      p.turn(HEAD, -0.13 + 0.05 * drift(c.t, c.seed), glance(c.t, c.seed, 3) * 0.3 + c.view * 1.3, 0.09);
    },
  },

  deskPhone: {
    held: 'phone',
    pose(p, c) {
      sit(p, c, -0.08);
      breathe(p, c);
      p.at(HAND_R, -0.12, c.keys[0] + 0.38, c.keys[1] - 0.14);
      const swipe = max(0, sin(c.t * 3.1 + c.seed)) * 0.06;
      p.at(HAND_L, 0.07 + swipe, c.keys[0] + 0.37 + swipe * 0.4, c.keys[1] - 0.1);
      p.turn(HEAD, 0.2, -0.05 + 0.05 * drift(c.t, c.seed) + c.view * 0.5, 0.04);
    },
  },

  /** Rummaging in the filing cabinet. */
  dig: {
    pose(p, c) {
      breathe(p, c);
      // Every few seconds it turns round with what it found.
      const look = hump((c.t + c.seed * 7) % 7.4, 3.6, 7.2, 0.7);
      const a = c.t * 6.4 + c.seed * 8;
      const k = 1 - look;
      p.turn(BODY, 0.2 * k, sin(a * 0.5) * 0.08 * k, 0).move(BODY, 0, 0.02 * k, 0.04 * k);
      p.move(HEAD, 0, -0.05 * k, 0.17 * k).turn(HEAD, 0.3 * k + 0.16 * look, sin(a * 0.25) * 0.24 * k + c.view * (0.3 + look), 0.05);
      p.at(HAND_L, 0.17 - 0.05 * look, 1.06 + max(0, sin(a)) * 0.12 * k + 0.0 * look, 0.47 - look * 0.05);
      p.at(HAND_R, -0.17 + 0.05 * look, 1.06 + max(0, -sin(a)) * 0.12 * k, 0.47 - look * 0.05);
      p.move(FOOT_L, 0, 0.05 * k, -0.06 * k).turn(FOOT_L, 0.3 * k, 0, 0);
      steps(p, look);
      p.spin(c.face * 0.72 * look);
    },
  },

  /** Pulling the lever. leverAngle() moves the lever itself with the same clock. */
  lever: {
    pose(p, c) {
      breathe(p, c);
      const a = leverAngle(c.t);
      const pull = ease((a + 0.35) / 1.3);
      const [y, z] = leverHand(a);
      p.at(HAND_R, -0.25, y, z);
      p.at(HAND_L, 0.42, 0.62 + pull * 0.05, 0.12 - pull * 0.05);
      p.turn(BODY, 0.02 + pull * 0.2, 0.12, 0).move(BODY, -0.02, -0.02 * pull, 0);
      p.move(HEAD, -0.03, -0.07 * pull, 0.1 * pull).turn(HEAD, 0.1 * pull, -0.2 + c.view * 0.8, 0);
    },
  },

  /** A long command: standing by with a coffee. */
  coffee: {
    held: 'mug',
    pose(p, c) {
      breathe(p, c);
      const sip = hump((c.t + c.seed * 6) % 7, 4.6, 6.4, 0.45);
      p.at(HAND_R, -0.22 + sip * 0.1, 0.68 + sip * 0.38, 0.33 + sip * 0.06).turn(HAND_R, -sip * 0.55, 0, 0);
      p.at(HAND_L, 0.36, 0.56, 0.1);
      p.turn(HEAD, -0.13 * sip, glance(c.t, c.seed, 3.6) * 0.42 * (1 - sip), 0.03);
      p.move(FOOT_L, 0, max(0, sin(c.t * 5.5)) * 0.05 * (1 - sip), 0).turn(FOOT_L, -max(0, sin(c.t * 5.5)) * 0.3 * (1 - sip), 0, 0);
    },
  },

  phone: {
    held: 'phone',
    pose(p, c) {
      breathe(p, c);
      const talk = ease(sin(c.t * 0.9 + c.seed * 7) * 2 + 0.6);
      p.at(HAND_R, -0.44, 1.2, 0.08).turn(HAND_R, 0, 0, 0.2);
      p.at(HAND_L, 0.46 + 0.05 * sin(c.t * 3), 0.66 + 0.13 * sin(c.t * 4.2) * talk, 0.24 + 0.06 * talk);
      p.turn(HEAD, 0.03 * sin(c.t * 5) * talk, 0.18 * drift(c.t, c.seed), 0.13);
      p.turn(BODY, 0, 0.12 * drift(c.t * 0.7, c.seed), 0);
    },
  },

  /** At the whiteboard: writes for a while, then steps back and thinks. */
  board: {
    held: 'marker',
    pose(p, c) {
      breathe(p, c);
      const n = (c.t + c.seed * 9) % 9;
      const think = hump(n, 4.4, 9, 0.8);
      const w = 1 - think;
      const x = sin(c.t * 1.7) * 0.2;
      p.at(HAND_R, -0.2 + x * w + 0.09 * think, 1.2 + 0.09 * sin(c.t * 5.1) * w - 0.27 * think, 0.49 - 0.14 * think);
      p.at(HAND_L, 0.42 - 0.1 * think, 0.56 + 0.14 * think, 0.06 + 0.2 * think);
      p.turn(HEAD, -0.12 * w - 0.05 * think, -x * 0.5 * w + glance(c.t, c.seed, 2.4) * 0.3 * think + c.view * 0.7 * w, 0.09 * think);
      // Writes standing half beside the board, then turns round to think.
      const side = Math.sign(c.view) * Math.min(0.55, abs(c.view)) * w;
      p.turn(BODY, 0, side, 0).turn(FOOT_L, 0, side, 0).turn(FOOT_R, 0, side, 0);
      steps(p, think);
      p.spin(c.face * 0.78 * think);
    },
  },

  /** Holding up the "?" sign. */
  ask: {
    held: 'sign',
    blend: 0.4,
    pose(p, c) {
      const b = abs(sin(c.t * 2.4 + c.seed * 3));
      p.move(BODY, 0, b * 0.035, 0).squash(BODY, 0.05 * (1 - b));
      p.move(HEAD, 0, b * 0.05, 0).turn(HEAD, -0.12, 0.16 * drift(c.t, c.seed), 0.06 * sin(c.t * 1.2));
      const y = 1.78 + b * 0.05;
      const s = 0.05 * sin(c.t * 1.2);
      p.at(HAND_L, 0.4, y + s, 0.06).at(HAND_R, -0.4, y - s, 0.06);
    },
  },

  /** Resting on a sofa, feet up in the air. */
  lounge: {
    pose(p, c) {
      sit(p, c, -0.24);
      breathe(p, c, 1.5);
      p.move(BODY, 0, 0, -0.03).move(HEAD, 0, -0.02, -0.02);
      p.at(HAND_L, 0.38, c.seat + 0.2, 0.2).at(HAND_R, -0.38, c.seat + 0.2, 0.2);
      p.at(FOOT_L, 0.16, c.seat + 0.02, 0.6).at(FOOT_R, -0.16, c.seat + 0.02, 0.6);
      p.turn(FOOT_L, -0.95, 0.16, 0).turn(FOOT_R, -0.95, -0.16, 0);
      p.turn(HEAD, 0.05, glance(c.t, c.seed, 5) * 0.4 + c.view * 0.6, 0.05 * drift(c.t, c.seed));
      p.eyes = 1;
    },
  },

  /** On a sofa with a mug. */
  loungeMug: {
    held: 'mug',
    pose(p, c) {
      animations.lounge.pose(p, c);
      const sip = hump((c.t + c.seed * 6) % 8, 5.4, 7.4, 0.5);
      p.at(HAND_R, -0.2 + sip * 0.06, c.seat + 0.38 + sip * 0.36, 0.34).turn(HAND_R, -sip * 0.5, 0, 0);
      p.turn(HEAD, -0.12 * sip, 0, 0);
    },
  },

  /** Lying along a sofa, head on the armrest at -x. */
  nap: {
    blend: 0.7,
    pose(p, c) {
      const b = sin(c.t * 1.25 + c.seed * 6);
      const s = c.seat;
      p.at(BODY, 0.3, s + 0.27, 0.06).turn(BODY, 0, 0.1, 1.2).squash(BODY, -b * 0.02);
      p.at(HEAD, -0.34, s + 0.43 + b * 0.006, 0.06).turn(HEAD, 0.1, 0.25, 0.92 + b * 0.012);
      p.at(HAND_L, 0.07, s + 0.58 + b * 0.02, 0.24).at(HAND_R, -0.16, s + 0.12, 0.42);
      p.at(FOOT_L, 0.74, s + 0.16, 0.18).at(FOOT_R, 0.78, s + 0.13, -0.12);
      p.turn(FOOT_L, 0, 0.25, 1.45).turn(FOOT_R, 0, -0.1, 1.6);
      p.eyes = 0;
    },
  },

  /** Asleep in a beanbag or a chair. */
  doze: {
    blend: 0.7,
    pose(p, c) {
      sit(p, c, -0.42);
      const b = sin(c.t * 1.25 + c.seed * 6);
      p.move(BODY, 0, -0.02, 0).squash(BODY, -b * 0.02);
      p.move(HEAD, 0.02, -0.05 + b * 0.008, 0.0).turn(HEAD, 0.05 + b * 0.015, 0.1, 0.24);
      p.at(HAND_L, 0.15, c.seat + 0.34 + b * 0.015, 0.24).at(HAND_R, -0.15, c.seat + 0.3 + b * 0.015, 0.26);
      p.at(FOOT_L, 0.18, max(0.05, c.seat - 0.04), 0.64).at(FOOT_R, -0.18, max(0.05, c.seat - 0.06), 0.66);
      p.turn(FOOT_L, -0.95, 0.3, 0).turn(FOOT_R, -0.95, -0.25, 0);
      p.eyes = 0;
    },
  },

  /** Running out of context: papers go from the desk into a box. */
  pack: {
    held: 'box',
    pose(p, c) {
      sit(p, c, 0.03);
      const n = (c.t * 1.05 + c.seed) % 1;
      const go = ease(n * 2) - ease(n * 2 - 1);
      p.at(HAND_R, -0.48 + go * 0.4, c.keys[0] + 0.12 + sin(n * PI) * 0.36, c.keys[1] - 0.08);
      p.at(HAND_L, 0.33, c.keys[0] + 0.22, c.keys[1] - 0.08);
      p.turn(HEAD, 0.17, -0.35 + go * 0.4, 0);
      p.turn(BODY, 0, -0.1 + go * 0.12, 0);
    },
  },

  /** Telling the others what happened, next to the big screen. */
  present: {
    pose(p, c) {
      breathe(p, c);
      const n = (c.t + c.seed * 3) % 6;
      const point = hump(n, 0.3, 3, 0.4);
      const talk = sin(c.t * 4.6);
      p.at(HAND_R, -0.5 - 0.12 * point, 0.72 + 0.62 * point + 0.03 * talk, 0.18 - 0.04 * point);
      p.at(HAND_L, 0.43, 0.68 + 0.1 * sin(c.t * 3.3) * (1 - point), 0.26);
      p.turn(HEAD, 0.035 * talk, -0.35 * point + 0.2 * drift(c.t, c.seed) * (1 - point), 0.03 * sin(c.t * 2.1));
      p.move(HEAD, 0, 0.012 * abs(talk), 0).turn(BODY, 0, -0.16 * point, 0);
    },
  },

  /** Sitting in the audience. */
  listen: {
    pose(p, c) {
      sit(p, c, -0.05);
      breathe(p, c);
      p.at(HAND_L, 0.2, c.seat + 0.2, 0.28).at(HAND_R, -0.2, c.seat + 0.2, 0.28);
      p.turn(HEAD, 0.05 * max(0, sin(c.t * 2.2 + c.seed * 20)) * ease(sin(c.t * 0.5 + c.seed * 8) * 3), glance(c.t, c.seed, 6) * 0.2, 0.05 * drift(c.t, c.seed));
    },
  },

  clap: {
    blend: 0.25,
    pose(p, c) {
      sit(p, c, 0);
      const k = abs(sin(c.t * 9 + c.seed * 5));
      p.at(HAND_L, 0.07 + k * 0.17, c.seat + 0.52, 0.4).at(HAND_R, -0.07 - k * 0.17, c.seat + 0.52, 0.4);
      p.move(HEAD, 0, 0.02 * k, 0).turn(HEAD, -0.05, 0, 0.07 * sin(c.t * 3));
    },
  },

  /** A happy hop when something is finished. */
  cheer: {
    blend: 0.15,
    pose(p, c) {
      const n = (c.t * 1.7) % 1;
      const up = max(0, sin(n * PI)) * 0.3;
      for (let i = 0; i < PIECES; i++) p.move(i, 0, up * (i === HEAD ? 1.08 : 1), 0);
      p.squash(BODY, 0.12 * max(0, 1 - n * 6));
      p.at(HAND_L, 0.45, 1.35 + up, 0.05).at(HAND_R, -0.45, 1.35 + up, 0.05);
      p.turn(HEAD, -0.16, 0, 0.1 * sin(c.t * 5));
      p.turn(FOOT_L, up * 1.4, 0, 0).turn(FOOT_R, up * 1.4, 0, 0);
    },
  },

  wave: {
    blend: 0.2,
    pose(p, c) {
      breathe(p, c);
      p.at(HAND_R, -0.52 + sin(c.t * 9) * 0.11, 1.32, 0.12).turn(HAND_R, 0, 0, sin(c.t * 9) * 0.4);
      p.turn(HEAD, -0.03, 0, 0.12);
    },
  },

  /** Something went wrong: hands on the head. */
  oops: {
    blend: 0.18,
    pose(p, c) {
      sit(p, c, -0.05);
      const s = sin(c.t * 7) * 0.03;
      p.at(HAND_L, 0.4, c.seat + 1.02, 0.12).at(HAND_R, -0.4, c.seat + 1.02, 0.12);
      p.turn(HEAD, 0.12, s * 3, 0).squash(HEAD, 0.03);
    },
  },

  /** Table tennis. */
  rally: {
    held: 'paddle',
    pose(p, c) {
      breathe(p, c);
      const n = (c.t * 0.9 + (c.seed > 0.5 ? 0.5 : 0)) % 1;
      const hit = hump(n, 0.0, 0.42, 0.16);
      const side = sin(c.t * 0.9 * PI + c.seed * 20) * 0.25;
      p.at(HAND_R, -0.42 + hit * 0.34 + side * 0.4, 0.78 + hit * 0.2, 0.22 + hit * 0.34).turn(HAND_R, 0, hit * 0.9, 0);
      p.at(HAND_L, 0.42 + side * 0.3, 0.66, 0.16);
      p.turn(BODY, 0.1, hit * 0.4 - 0.1, 0).move(BODY, side * 0.3, -0.03, 0).move(HEAD, side * 0.33, -0.03, 0.06);
      p.move(FOOT_L, side * 0.3 + 0.05, 0, 0).move(FOOT_R, side * 0.3 - 0.05, 0, 0);
      p.turn(HEAD, 0.05, sin(c.t * 0.9 * PI * 2) * 0.12, 0);
    },
  },
} satisfies Record<string, Animation>;

export type AnimationName = keyof typeof animations;

/** Lever angle in radians around x at time t: up, a quick pull, a slow way back. */
export function leverAngle(t: number): number {
  const n = t % 3.6;
  const down = ease((n - 0.5) / 0.38);
  const back = ease((n - 1.7) / 1.1);
  return -0.35 + (down - back) * 1.35;
}

/** Height and distance of the lever's handle, seen from the agent at the machine. */
export function leverHand(angle: number): [number, number] {
  return [0.85 + 0.5 * cos(angle) + 0.02, 0.8 - 0.5 * sin(angle)];
}

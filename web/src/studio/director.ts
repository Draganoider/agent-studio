/** Decides where every agent is and what it does there, from what its session is doing. */
import * as THREE from 'three';
import type { Point } from '../../../shared/hex.ts';
import { homeAfter, STANDARD } from '../../../shared/options.ts';
import type { Activity, HelperState, SessionState } from '../../../shared/types.ts';
import { Agent, lookOf, type HeldModels } from '../core/agent.ts';
import type { Model } from '../core/assets.ts';
import type { EffectKind, Effects } from '../core/effects.ts';
import { leverAngle, type AnimationName } from '../core/poses.ts';
import type { Obstacle } from '../core/obstacles.ts';
import type { Spot, SpotKind } from '../core/room.ts';
import { Room } from '../core/room.ts';
import { SCREEN } from '../core/screens.ts';
import { deskStation, spotStation, type Station } from '../core/stations.ts';
import { Actor } from './actor.ts';
import type { Nav } from './nav.ts';
import type { FoldingDesks, Lounge, Rest } from './places.ts';

/** Seconds an activity has to last before an agent walks somewhere else for it. */
const LASTS = 12;
/** Seconds an agent stays at least where it has walked to. */
const STAY = 9;
const SOFA_AFTER = 20;
/** Seconds in the lounge until it gets sleepy. */
const SLEEPY_AFTER = 15 * 60;
/** Somebody who rests, but is not sleepy yet, takes a walk to a bench every few minutes. Seconds. */
const STROLL_EVERY = 150;
const STROLL_FOR = 75;
export const MAX_HELPERS = 8;

/** Everything with desks: a project's room or the visitors area. */
export interface Home {
  id: string;
  /** Changes when the room was built again. */
  version: number;
  outline: Point[];
  obstacles: Obstacle[];
  height: number;
  spots: Spot[];
  helperSeats: Spot[];
  workers: Model[];
  helper: Model;
  color: string;
  screen: string;
  effect: { kind: string; color?: string; rate?: number } | null;
  showHelperDesk(seat: Spot, on: boolean): void;
}

type Where = 'desk' | 'cabinet' | 'machine' | 'coffee' | 'whiteboard' | 'phone' | 'ask' | 'sofa' | 'lounge';

export interface HelperView {
  state: HelperState;
  actor: Actor;
  seat: Spot;
  leaving: boolean;
}

export interface WorkerView {
  session: SessionState;
  home: Home;
  /** Null while it is at home, after a long time without work. */
  actor: Actor | null;
  helpers: Map<string, HelperView>;
  /** Helpers that found no seat. */
  more: number;
  resting: 'room' | 'lounge' | 'away' | null;
}

interface Worker extends WorkerView {
  homeVersion: number;
  desk: Spot | null;
  folding: boolean;
  where: Where;
  spot: Spot | null;
  /** Which of the places at the spot: left or right on a sofa, for example. */
  slot: number;
  rest: Rest | null;
  holdUntil: number;
  oopsUntil: number;
  strollAt: number;
  seed: number;
  busySince: number;
}

const DESK: Record<Activity, { animation: AnimationName; screen: number }> = {
  edit: { animation: 'type', screen: SCREEN.code },
  read: { animation: 'deskRead', screen: SCREEN.docs },
  run: { animation: 'deskWatch', screen: SCREEN.terminal },
  web: { animation: 'deskPhone', screen: SCREEN.web },
  think: { animation: 'deskThink', screen: SCREEN.dots },
  delegate: { animation: 'deskWatch', screen: SCREEN.dots },
  compact: { animation: 'pack', screen: SCREEN.dots },
  error: { animation: 'oops', screen: SCREEN.error },
  ask: { animation: 'deskWatch', screen: SCREEN.dots },
  idle: { animation: 'deskWatch', screen: SCREEN.rest },
};

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100000) / 100000;
};

const V = new THREE.Vector3();

export class Director {
  readonly workers = new Map<string, Worker>();
  /** Agents on their way out. */
  private leaving = new Set<Actor>();
  private homes = new Map<string, Home>();
  private lounge!: Lounge;
  private age = 0;
  private clockOffset = 0;
  private drawers = new Map<Spot, number>();
  door: Point = [0, 34];
  /** How long agents rest, from the settings page. */
  options = STANDARD;

  constructor(
    private scene: THREE.Scene,
    private nav: Nav,
    private effects: Effects,
    private folding: FoldingDesks,
    private held: HeldModels,
  ) {}

  setLounge(l: Lounge) {
    this.lounge = l;
  }

  /** The server's clock, in case it differs from the page's. */
  setClock(now: number) {
    this.clockOffset = now - Date.now();
  }
  private now = () => Date.now() + this.clockOffset;

  // --- homes -------------------------------------------------------------------------------------

  setHome(home: Home) {
    this.homes.set(home.id, home);
  }

  removeHome(id: string) {
    this.homes.delete(id);
  }

  // --- sessions ----------------------------------------------------------------------------------

  /** Takes over the new state. `placed` puts everyone in place at once instead of letting them walk. */
  sync(sessions: SessionState[], placed: boolean) {
    // Whoever leaves goes first, so that a new session can have the desk.
    const seen = new Set(sessions.filter((s) => this.homes.has(s.project ?? 'visitors')).map((s) => s.id));
    for (const [id, w] of this.workers) if (!seen.has(id)) this.dismiss(id, w);
    for (const w of this.workers.values()) if (w.folding) this.betterDesk(w, placed);
    for (const s of sessions) {
      const home = this.homes.get(s.project ?? 'visitors');
      if (!home) continue;
      let w = this.workers.get(s.id);
      if (!w) {
        w = {
          session: s, home, homeVersion: home.version, actor: null, desk: null, folding: false, where: 'desk', spot: null, slot: 0, rest: null, helpers: new Map(), more: 0,
          holdUntil: 0, oopsUntil: 0, strollAt: Infinity, seed: hash(s.id), busySince: s.activity === 'idle' ? 0 : this.now(), resting: null,
        };
        this.workers.set(s.id, w);
        const old = w.session.activity === 'idle' && this.lasts(w) > this.homeAfter;
        if (old) w.resting = 'away';
        else this.appear(w, placed);
      }
      const before = w.session.activity;
      w.session = s;
      if (w.home !== home || w.homeVersion !== home.version) this.moveHome(w, home, placed);
      if (s.activity === 'error' && before !== 'error') w.oopsUntil = this.now() + 6000;
      if (s.activity !== 'idle' && before === 'idle') w.busySince = this.now();
      if (s.activity === 'idle' && before !== 'idle' && w.actor && !placed && this.now() - w.busySince > 60_000) this.celebrate(w);
      this.think(w, placed);
      this.syncHelpers(w, placed);
    }
  }

  private lasts(w: Worker): number {
    return (this.now() - w.session.since) / 1000;
  }

  /** Seconds without work until an agent goes to the lounge, and until it goes home. */
  private get loungeAfter(): number {
    return this.options.loungeAfter * 60;
  }
  private get homeAfter(): number {
    return homeAfter(this.options) / 1000;
  }
  private sleepy(w: Worker): boolean {
    return this.lasts(w) > this.loungeAfter + SLEEPY_AFTER;
  }

  private makeAgent(home: Home, kind: 'worker' | 'helper', tool: SessionState['tool'], seed: number): Actor {
    const n = kind === 'worker' ? lookOf(home.workers, seed) : 0;
    const model = kind === 'worker' ? home.workers[n]! : home.helper;
    const agent = new Agent({ model, tool, project: home.color, scale: kind === 'helper' ? 0.65 : 1 }, `${home.id}/${home.version}/${kind}${n}/${tool}`, this.held, seed);
    this.scene.add(agent.root);
    return new Actor(agent, this.nav);
  }

  /** Someone new comes in through the front door, or is simply there when the page opens. */
  private appear(w: Worker, placed: boolean) {
    w.actor = this.makeAgent(w.home, 'worker', w.session.tool, w.seed);
    w.where = 'desk';
    w.resting = null;
    this.claimDesk(w);
    if (placed) w.actor.place(this.deskPose(w));
    else {
      w.actor.enter([this.door[0] + (w.seed - 0.5) * 1.2, this.door[1] + 2.2], Math.PI);
      w.actor.walkTo(this.deskPose(w));
    }
  }

  private claimDesk(w: Worker) {
    if (w.desk) return;
    const free = w.home.spots.filter((s) => s.kind === 'desk' && s.users.size === 0);
    if (free.length) w.desk = free[0]!;
    else {
      const taken = [...w.home.helperSeats.filter((s) => s.users.size), ...[...this.workers.values()].filter((o) => o.folding && o.desk).map((o) => o.desk!)];
      w.desk = this.folding.add(w.home.outline, w.home.obstacles, taken, w.home.height, w.home.color);
      w.folding = true;
    }
    w.desk.users.add(w.session.id);
  }

  /** A real desk has become free: whoever sits at a folding desk moves over. */
  private betterDesk(w: Worker, placed: boolean) {
    if (!w.home.spots.some((s) => s.kind === 'desk' && s.users.size === 0)) return;
    this.releaseDesk(w);
    this.claimDesk(w);
    if (!w.actor || w.where !== 'desk') return;
    if (placed) w.actor.place(this.deskPose(w));
    else w.actor.walkTo(this.deskPose(w));
  }

  private releaseDesk(w: Worker) {
    if (!w.desk) return;
    w.desk.users.delete(w.session.id);
    w.desk.screen?.set(SCREEN.off);
    if (w.folding) this.folding.remove(w.desk);
    w.folding = false;
    w.desk = null;
  }

  private releaseSpot(w: Worker) {
    w.spot?.users.delete(w.session.id);
    w.spot = null;
    if (w.rest) this.lounge.leave(w.session.id);
    w.rest = null;
  }

  private moveHome(w: Worker, home: Home, placed: boolean) {
    this.releaseSpot(w);
    this.releaseDesk(w);
    for (const [id, h] of w.helpers) {
      h.actor.dispose();
      h.seat.users.delete(w.session.id + id);
      // The visitors area stays when its people move out.
      if (!h.seat.users.size) w.home.showHelperDesk(h.seat, false);
    }
    w.helpers.clear();
    const model = home.workers[lookOf(home.workers, w.seed)] !== w.home.workers[lookOf(w.home.workers, w.seed)] || home.color !== w.home.color;
    w.home = home;
    w.homeVersion = home.version;
    if (!w.actor) return;
    if (model) {
      const old = w.actor;
      w.actor = this.makeAgent(home, 'worker', w.session.tool, w.seed);
      w.actor.enter([old.x, old.z], old.rot);
      old.dispose();
    }
    this.claimDesk(w);
    w.where = 'desk';
    w.resting = null;
    w.holdUntil = 0;
    if (placed) w.actor.place(this.deskPose(w));
    else w.actor.walkTo(this.deskPose(w));
  }

  /** The session has ended, or did nothing for a long time: out through the front door. */
  private dismiss(id: string, w: Worker, forGood = true) {
    for (const h of w.helpers.values()) this.dismissHelper(w, h);
    this.releaseSpot(w);
    this.releaseDesk(w);
    if (w.actor) {
      const a = w.actor;
      a.facesViewer = false;
      this.leaving.add(a);
      a.walkTo({ x: this.door[0] + (w.seed - 0.5) * 1.2, z: this.door[1] + 2.4, rot: 0, animation: 'wave' }, { done: () => a.vanish() });
      w.actor = null;
    }
    w.resting = 'away';
    if (forGood) this.workers.delete(id);
  }

  private celebrate(w: Worker) {
    const a = w.actor!;
    this.effects.emit('stars', V.set(a.x, 2.1, a.z), undefined, 7);
  }

  // --- what a worker does --------------------------------------------------------------------------

  private deskPose(w: Worker): Station {
    const s = w.session;
    const look = DESK[w.oopsUntil > this.now() ? 'error' : s.activity];
    return deskStation(w.desk!, look.animation);
  }

  private wish(w: Worker): Where | 'home' {
    const lasts = this.lasts(w);
    if (w.oopsUntil > this.now()) return 'desk';
    switch (w.session.activity) {
      case 'ask':
        return lasts > 2 ? 'ask' : 'desk';
      case 'read':
        return lasts > LASTS ? 'cabinet' : 'desk';
      case 'run':
        return lasts > 45 ? 'coffee' : lasts > LASTS ? 'machine' : 'desk';
      case 'web':
        return lasts > LASTS ? 'phone' : 'desk';
      case 'think':
        return lasts > LASTS ? 'whiteboard' : 'desk';
      case 'idle':
        return lasts > this.homeAfter ? 'home' : lasts > this.loungeAfter ? 'lounge' : lasts > SOFA_AFTER ? 'sofa' : 'desk';
      default:
        return 'desk';
    }
  }

  private findSpot(w: Worker, kind: SpotKind, places: number): { spot: Spot; slot: number } | null {
    const from = w.desk!;
    const list = w.home.spots.filter((s) => s.kind === kind && s.users.size < places).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
    const spot = list[0];
    if (!spot) return null;
    // Whoever left first need not have been the last one to come.
    const taken = [...this.workers.values()].filter((o) => o !== w && o.spot === spot).map((o) => o.slot);
    return { spot, slot: taken.includes(0) ? 1 : 0 };
  }

  private think(w: Worker, placed = false) {
    const now = this.now();
    let want = this.wish(w);
    if (!w.actor) {
      if (want === 'home') return;
      this.appear(w, placed);
    }
    const actor = w.actor!;
    if (want === 'home') {
      if (w.helpers.size === 0) this.dismiss(w.session.id, w, false);
      return;
    }
    const busy = w.session.activity !== 'idle';
    this.updateScreen(w);
    if (want !== w.where) {
      // Someone who has just walked somewhere does not turn around at once.
      const urgent = want === 'ask' || !busy;
      if (w.where !== 'desk' && now < w.holdUntil && busy && !urgent) return;
      const station = this.goal(w, want);
      if (station) {
        const go = station.where !== w.where || station.where === 'lounge';
        w.where = station.where;
        w.resting = busy ? null : station.where === 'lounge' ? 'lounge' : 'room';
        w.holdUntil = now + STAY * 1000 + (placed ? 0 : 4000);
        actor.facesViewer = station.where === 'ask';
        if (go) {
          if (placed) actor.place(station.at);
          else actor.walkTo(station.at);
          return;
        }
      }
    }
    w.resting = busy ? null : w.where === 'lounge' ? 'lounge' : 'room';
    if (w.where === 'desk') {
      const look = this.deskPose(w).animation;
      if (actor.station?.animation !== look) actor.pose(look, { restart: look === 'oops' });
    } else if (w.where === 'lounge' && !actor.walking) {
      const bench = this.stroll(w);
      if (bench) actor.walkTo(bench);
    }
  }

  /** Claims a place for a wish and tells where it is. Falls back to the desk when it is taken. */
  private goal(w: Worker, want: Where): { where: Where; at: Station } | null {
    const id = w.session.id;
    const desk = (): { where: Where; at: Station } => {
      this.releaseSpot(w);
      this.claimDesk(w);
      return { where: 'desk', at: this.deskPose(w) };
    };
    const claim = (kind: SpotKind, places: number, animation?: AnimationName | ((slot: number) => AnimationName)) => {
      const found = this.findSpot(w, kind, places);
      if (!found) return null;
      this.releaseSpot(w);
      found.spot.users.add(id);
      w.spot = found.spot;
      w.slot = found.slot;
      return spotStation(found.spot, found.slot, typeof animation === 'function' ? animation(found.slot) : animation);
    };
    switch (want) {
      case 'desk':
        return desk();
      case 'ask': {
        this.releaseSpot(w);
        const [x, z] = Room.stand(w.desk!, -0.15, 1.45);
        return { where: 'ask', at: { x, z, rot: 0, animation: 'ask' } };
      }
      case 'phone': {
        this.releaseSpot(w);
        const [x, z] = Room.stand(w.desk!, -1.15, 0.75);
        return { where: 'phone', at: { x, z, rot: w.desk!.rot + 0.6, animation: 'phone' } };
      }
      case 'cabinet': {
        const at = claim('cabinet', 1);
        return at ? { where: 'cabinet', at } : null;
      }
      case 'machine': {
        const at = claim('machine', 1);
        return at ? { where: 'machine', at } : null;
      }
      case 'coffee': {
        // Whoever pulled the lever steps aside and waits next to the machine.
        if (w.where === 'machine' && w.spot) return { where: 'coffee', at: spotStation(w.spot, 1, 'coffee') };
        const at = claim('machine', 1, 'coffee');
        return at ? { where: 'coffee', at } : null;
      }
      case 'whiteboard': {
        const at = claim('whiteboard', 2);
        return at ? { where: 'whiteboard', at } : null;
      }
      case 'sofa': {
        const at = claim('sofa', 2, () => (w.seed > 0.5 ? 'loungeMug' : 'lounge'));
        if (at) return { where: 'sofa', at };
        return this.lasts(w) > SOFA_AFTER + 40 ? this.goal(w, 'lounge') : null;
      }
      case 'lounge': {
        if (w.rest) return null;
        w.strollAt = this.now() + (0.4 + w.seed) * STROLL_EVERY * 1000;
        const rest = this.lounge.take(id, this.sleepy(w), w.seed);
        if (!rest) return null;
        w.spot?.users.delete(id);
        w.spot = null;
        w.rest = rest;
        return { where: 'lounge', at: rest };
      }
    }
  }

  /** From the sofa to a bench by a window, and back again a little later. */
  private stroll(w: Worker): Station | null {
    const id = w.session.id;
    const onBench = w.rest?.kind === 'bench';
    const tired = this.sleepy(w);
    if (this.now() < w.strollAt || !w.rest || (tired && !onBench)) return null;
    const next = onBench ? this.lounge.take(id, tired, w.seed) : this.lounge.bench(id, (w.seed * 7 + this.now() / 1e6) % 1);
    if (!next) return null;
    w.rest.user = null;
    w.rest = next;
    w.strollAt = this.now() + (onBench ? (0.7 + w.seed) * STROLL_EVERY : STROLL_FOR) * 1000;
    return next;
  }

  private updateScreen(w: Worker) {
    const look = DESK[w.oopsUntil > this.now() ? 'error' : w.session.activity];
    w.desk?.screen?.set(look.screen, w.home.screen);
  }

  // --- helpers -------------------------------------------------------------------------------------

  private syncHelpers(w: Worker, placed: boolean) {
    const states = w.actor ? w.session.helpers : [];
    const ids = new Set(states.map((h) => h.id));
    for (const [id, h] of w.helpers) if (!ids.has(id) && !h.leaving) this.dismissHelper(w, h);
    let more = 0;
    for (const state of states) {
      const known = w.helpers.get(state.id);
      if (known) {
        known.state = state;
        if (!known.actor.walking) this.poseHelper(known, w.home);
        continue;
      }
      const seat = this.helperSeat(w);
      if (!seat) {
        more++;
        continue;
      }
      seat.users.add(w.session.id + state.id);
      w.home.showHelperDesk(seat, true);
      const actor = this.makeAgent(w.home, 'helper', w.session.tool, hash(state.id));
      const h: HelperView = { state, actor, seat, leaving: false };
      w.helpers.set(state.id, h);
      const at = deskStation(seat, DESK[state.activity].animation);
      if (placed) actor.place(at);
      else {
        const edge = this.edgePoint(w.home, seat);
        actor.enter(edge, Math.atan2(seat.x - edge[0], seat.z - edge[1]));
        this.effects.emit('dust', V.set(edge[0], 0.2, edge[1]), undefined, 6);
        actor.walkTo(at, { carry: true });
      }
      this.poseHelper(h, w.home);
    }
    w.more = more;
  }

  private helperSeat(w: Worker): Spot | null {
    if ([...w.helpers.values()].filter((h) => !h.leaving).length >= MAX_HELPERS) return null;
    const d = w.desk ?? w.home.spots[0]!;
    let best: Spot | null = null;
    let bestD = Infinity;
    for (const s of w.home.helperSeats) {
      if (s.users.size) continue;
      const k = Math.hypot(s.x - d.x, s.z - d.z);
      if (k < bestD) {
        bestD = k;
        best = s;
      }
    }
    return best;
  }

  private poseHelper(h: HelperView, home: Home) {
    // Helpers have no smoke of their own: a failed step just looks like thinking.
    const look = DESK[h.state.activity === 'error' ? 'think' : h.state.activity];
    h.seat.screen?.set(look.screen, home.screen);
    if (h.actor.station && h.actor.station.animation !== look.animation) h.actor.pose(look.animation);
  }

  private dismissHelper(w: Worker, h: HelperView) {
    h.leaving = true;
    const { home } = w;
    const edge = this.edgePoint(home, h.seat);
    h.seat.users.delete(w.session.id + h.state.id);
    home.showHelperDesk(h.seat, false);
    w.helpers.delete(h.state.id);
    this.leaving.add(h.actor);
    h.actor.walkTo({ x: edge[0], z: edge[1], rot: Math.atan2(edge[0] - h.seat.x, edge[1] - h.seat.z), animation: 'wave' }, {
      done: () => {
        h.actor.vanish();
        this.effects.emit('dust', V.set(edge[0], 0.25, edge[1]), undefined, 7);
      },
    });
  }

  /** The point just outside the platform that is nearest to a seat. */
  private edgePoint(home: Home, s: { x: number; z: number }): Point {
    let best: Point = [s.x, s.z];
    let bestD = Infinity;
    const poly = home.outline;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[j]!;
      const [bx, bz] = poly[i]!;
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.max(0.1, Math.min(0.9, ((s.x - ax) * dx + (s.z - az) * dz) / (dx * dx + dz * dz)));
      const p: Point = [ax + dx * t, az + dz * t];
      const d = Math.hypot(s.x - p[0], s.z - p[1]);
      if (d < bestD) {
        bestD = d;
        const k = 0.7 / (d || 1);
        best = [p[0] + (p[0] - s.x) * k, p[1] + (p[1] - s.z) * k];
      }
    }
    return best;
  }

  // --- every frame -----------------------------------------------------------------------------------

  /** Sends everyone's way again after the hall was rebuilt. */
  reroute() {
    for (const w of this.workers.values()) {
      const a = w.actor;
      if (a?.walking && a.station) a.walkTo(a.station);
    }
  }

  busyIn(home: string): { busy: number; resting: number } {
    let busy = 0;
    let resting = 0;
    for (const w of this.workers.values()) {
      if (w.home.id !== home || !w.actor) continue;
      if (w.session.activity === 'idle') resting++;
      else busy++;
    }
    return { busy, resting };
  }

  update(dt: number, turn: number) {
    this.age += dt;
    if (this.age > 0.5) {
      this.age = 0;
      for (const w of [...this.workers.values()]) this.think(w);
    }
    for (const w of this.workers.values()) {
      if (w.actor) {
        w.actor.update(dt, turn);
        this.decorate(w, dt);
      }
      for (const h of w.helpers.values()) h.actor.update(dt, turn);
    }
    for (const a of this.leaving) {
      a.update(dt, turn);
      if (a.gone) {
        a.dispose();
        this.leaving.delete(a);
      }
    }
    for (const [s, k] of this.drawers) {
      s.drawer?.(k);
      const open = [...s.users].some((id) => {
        const w = this.workers.get(id);
        return w?.where === 'cabinet' && w.actor && !w.actor.walking;
      });
      const next = k + ((open ? 1 : 0) - k) * Math.min(1, dt * 6);
      if (next < 0.01 && !open) this.drawers.delete(s);
      else this.drawers.set(s, next);
    }
  }

  /** Effects, levers and drawers around a worker. */
  private decorate(w: Worker, dt: number) {
    const a = w.actor!;
    if (a.walking) return;
    const animation = a.agent.animation;
    if (animation === 'lever' && w.spot) w.spot.lever?.(leverAngle(a.agent.context.t));
    if (w.where === 'cabinet' && w.spot && !this.drawers.has(w.spot)) this.drawers.set(w.spot, 0);
    if (animation === 'nap' || animation === 'doze') this.effects.stream('sleep', a.agent.head(V), dt);
    // The smoke comes out of the top of the monitor, not of the agent.
    if (animation === 'oops' && w.desk) this.effects.stream('smoke', V.set(w.desk.x - Math.sin(w.desk.rot) * 0.24, w.desk.y + 1.62, w.desk.z - Math.cos(w.desk.rot) * 0.24), dt, 1.2);
    if (animation === 'type' && w.home.effect) {
      const e = w.home.effect;
      this.effects.stream(e.kind as EffectKind, a.agent.hand(V, Math.sin(a.settled * 3) > 0), dt, (e.rate ?? 1) * 0.35, e.color);
    }
  }

  dispose() {
    for (const w of this.workers.values()) {
      w.actor?.dispose();
      for (const h of w.helpers.values()) h.actor.dispose();
    }
    for (const a of this.leaving) a.dispose();
  }
}

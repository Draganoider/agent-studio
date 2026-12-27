/** One project's platform with everything that stands on it. */
import * as THREE from 'three';
import { cellCenter, edgeDistance, insidePolygon, outline, PLATFORM_HEIGHT, type Cell, type Point } from '../../../shared/hex.ts';
import { PLANS, SIZE_PLANS, type CellPlanName, type Place, type RoomFile } from '../../../shared/theme.ts';
import { assemble, loadModel, type Model } from './assets.ts';
import { Builder, disposeTree, placeMatrix, type Hooks, type PanelFactory, type StageLike } from './builder.ts';
import type { Effects } from './effects.ts';
import type { Lamp } from './lightfield.ts';
import { matte, type FloorStyle } from './materials.ts';
import { buildPlatform } from './platform.ts';
import { SCREEN } from './screens.ts';
import { sheetsOver } from './sheets.ts';

export type SpotKind = 'desk' | 'cabinet' | 'machine' | 'whiteboard' | 'sofa' | 'helper' | 'seat' | 'stand';

export interface Spot extends Hooks {
  kind: SpotKind;
  /** World position and direction of the model's front. */
  x: number;
  z: number;
  /** Height of the floor there. */
  y: number;
  rot: number;
  scale: number;
  /** Seat height, when it is not the usual one of its kind. */
  seat?: number;
  /** Who uses it. */
  users: Set<string>;
}

export interface Obstacle {
  x: number;
  z: number;
  /** Half the width and depth. */
  w: number;
  d: number;
  rot: number;
}

export interface RoomOptions {
  id: string;
  title: string;
  color: string;
  cells: Cell[];
  theme: RoomFile;
  /** Folder of the theme, ending in '/'. */
  base: string;
  /** Folder of the plain theme, for models the room does not have. */
  fallback: string;
  special: number;
}

const FURNITURE = ['desk', 'chair', 'helper_desk', 'cabinet', 'machine', 'whiteboard', 'sofa', 'prop'] as const;
const rad = THREE.MathUtils.degToRad;

export class Room {
  readonly outline: Point[];
  readonly spots: Spot[] = [];
  readonly helperSeats: Spot[] = [];
  readonly obstacles: Obstacle[] = [];
  readonly center: Point;
  /** One or more looks. Every session keeps the one it got. */
  workers!: Model[];
  helper!: Model;
  /** Where the name sign floats: right above the prop. */
  sign = { x: 0, y: 3, z: 0 };
  /** 0..1: how much is going on here. The edge glows with it. */
  activity = 0;
  /** 0..1: lights on. */
  awake = 1;
  covered = false;

  private origin: Point;
  private base: Builder;
  private special: Builder | null = null;
  private specialModels: Model[] = [];
  private specialPlace: { place: Place; cell: Point } | null = null;
  private specialStage = 0;
  private specialAge = 10;
  private rim!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private rimColor: THREE.Color;
  private rimLamps: Lamp[] = [];
  private screenLamps: Lamp[] = [];
  /** Rugs, rails and painted lines: agents walk over them, but nothing grows through them. */
  private flat: { spot: Spot; model: Model }[] = [];
  private helperDesks!: HelperDesks;
  private sheets: THREE.Mesh | null = null;
  private sheetAge = 10;
  private shownActivity = -1;
  private shownAwake = -1;
  private size = 1;
  private sizeGoal = 1;
  private onPacked: () => void = () => {};
  private disposed = false;

  private constructor(
    readonly options: RoomOptions,
    private stage: StageLike,
    private makers: PanelFactory,
  ) {
    this.origin = cellCenter(options.cells[0]!);
    this.outline = outline(options.cells);
    this.rimColor = new THREE.Color(options.color);
    const centers = options.cells.map(cellCenter);
    this.center = [centers.reduce((s, c) => s + c[0], 0) / centers.length, centers.reduce((s, c) => s + c[1], 0) / centers.length];
    this.base = this.builder(this.origin);
  }

  static async load(options: RoomOptions, stage: StageLike, makers: PanelFactory): Promise<Room> {
    const room = new Room(options, stage, makers);
    await room.build();
    return room;
  }

  get triangles(): number {
    return this.base.triangles + (this.special?.triangles ?? 0);
  }

  private builder(origin: Point): Builder {
    const { id, color, title, theme } = this.options;
    const seed = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7) / 9973;
    return new Builder({ stage: this.stage, makers: this.makers, origin, color, title, screenColor: theme.screen, seed: (seed + Math.abs(origin[0] * 0.013 + origin[1] * 0.017)) % 1 });
  }

  private async model(name: string): Promise<Model> {
    const { base, fallback } = this.options;
    try {
      return await loadModel(`${base}models/${name}.glb`);
    } catch (e) {
      if (base === fallback) throw e;
      return loadModel(`${fallback}models/${name}.glb`);
    }
  }

  /** The cells of this room with their floor plans. */
  private plans(): { plan: CellPlanName; at: Point }[] {
    const names = SIZE_PLANS[String(this.options.cells.length) as '1'];
    return this.options.cells.map((c, i) => {
      const [x, z] = cellCenter(c);
      return { plan: names[i]!, at: [x - this.origin[0], z - this.origin[1]] };
    });
  }

  private async build() {
    const { theme } = this.options;
    const plans = this.plans();
    const extra = new Set<string>([...(theme.scatter ?? []).map((s) => s.model), ...(theme.workers ?? [])]);
    for (const { plan } of plans) for (const d of [...(theme.decor?.[plan] ?? []), ...(theme.decor?.any ?? [])]) extra.add(d.model);
    const loaded = new Map<string, Model>();
    await Promise.all([
      ...[...FURNITURE, 'worker', 'helper', 'special_1', 'special_2', 'special_3', 'special_4', 'special_5'].map(async (n) => loaded.set(n, await this.model(n))),
      ...[...extra].map(async (n) => {
        try {
          loaded.set(n, await this.model(n));
        } catch {
          console.warn(`Room ${this.options.id}: there is no model "${n}"`);
        }
      }),
    ]);
    if (this.disposed) return;
    const get = (n: string) => loaded.get(n)!;
    this.workers = ['worker', ...(theme.workers ?? [])].map((n) => loaded.get(n)).filter((m) => !!m);
    this.helper = get('helper');
    this.helperDesks = new HelperDesks(get('helper_desk'), (at) => this.builder(at));
    this.specialModels = [1, 2, 3, 4, 5].map((i) => get(`special_${i}`));

    // A theme may ask for the project's own colour, darker or lighter if it likes.
    const tone = (c: string): string => {
      if (!c.startsWith('project')) return c;
      const own = new THREE.Color(this.options.color);
      return '#' + (c === 'project_dark' ? own.multiplyScalar(0.42) : c === 'project_light' ? own.lerp(new THREE.Color('#ffffff'), 0.45) : own).getHexString();
    };
    const { slab, top, rim } = buildPlatform(
      this.outline.map(([x, z]) => [x - this.origin[0], z - this.origin[1]]),
      { ...theme.floor, colors: theme.floor.colors.map(tone), border: theme.floor.border && tone(theme.floor.border) } as FloorStyle,
      tone(theme.side ?? '#4a3f4d'),
      (m) => this.base.own(m),
    );
    this.rim = rim;
    this.base.group.add(slab, top, rim);
    this.lightEdge();

    const covers: { matrix: THREE.Matrix4; box: THREE.Box3 }[] = [];
    const put = (model: Model, cell: Point, place: Place, y = 0) => this.base.put(model, cell[0] + place.at[0], PLATFORM_HEIGHT + y, cell[1] + place.at[1], rad(place.rot), place.scale);

    for (const { plan, at } of plans) {
      const p = PLANS[plan];
      const spot = (kind: SpotKind, place: Place): Spot => ({
        kind,
        x: this.origin[0] + at[0] + place.at[0],
        z: this.origin[1] + at[1] + place.at[1],
        y: PLATFORM_HEIGHT,
        rot: rad(place.rot),
        scale: place.scale ?? 1,
        users: new Set(),
      });
      const furniture = (kind: 'desk' | 'cabinet' | 'machine' | 'whiteboard' | 'sofa', place: Place) => {
        const model = get(kind);
        const s = spot(kind, place);
        const { hooks, matrix } = put(model, at, place);
        Object.assign(s, hooks);
        this.spots.push(s);
        this.obstacles.push(blockOf(s, model));
        covers.push({ matrix, box: model.bounds });
        return s;
      };
      for (const place of p.desks) {
        const s = furniture('desk', place);
        this.shine(s, 0.42, 1.5);
        s.screen?.set(SCREEN.off);
        const [cx, cz] = offset(place, 0, 0.8);
        // The chair looks at the desk, so its back is on the far side.
        put(get('chair'), at, { at: [cx, cz], rot: place.rot + 180 });
        this.obstacles.push({ x: this.origin[0] + at[0] + cx, z: this.origin[1] + at[1] + cz, w: 0.3, d: 0.3, rot: s.rot });
      }
      if (p.cabinet) furniture('cabinet', p.cabinet);
      if (p.machine) furniture('machine', p.machine);
      if (p.whiteboard) furniture('whiteboard', p.whiteboard);
      if (p.sofa) furniture('sofa', p.sofa);
      if (p.prop) {
        put(get('prop'), at, p.prop);
        const s = spot('stand', p.prop);
        this.obstacles.push(blockOf(s, get('prop')));
        this.sign = { x: s.x, y: PLATFORM_HEIGHT + get('prop').bounds.max.y * s.scale, z: s.z };
      }
      if (p.special) {
        this.specialPlace = { place: p.special, cell: at };
        const s = spot('stand', p.special);
        this.obstacles.push({ x: s.x, z: s.z, w: 1.3 * s.scale, d: 1.3 * s.scale, rot: s.rot });
      }
      for (const h of p.helpers) this.helperSeats.push(spot('helper', h));
      for (const d of [...(theme.decor?.[plan] ?? []), ...(theme.decor?.any ?? [])]) {
        const model = loaded.get(d.model);
        if (!model) continue;
        const place = { at: d.at, rot: d.rot ?? 0, scale: d.scale ?? 1 };
        put(model, at, place, d.y ?? 0);
        if (!d.y && model.bounds.max.y > 0.25) this.obstacles.push(blockOf(spot('stand', place), model));
        else if (model.bounds.max.y <= 0.25) this.flat.push({ spot: spot('stand', place), model });
      }
      this.base.addLamp(at[0], at[1], 8, theme.light ?? '#ffc58a', 0.42);
    }

    this.scatter(plans, loaded);
    this.base.finish();
    this.sheets = new THREE.Mesh(sheetsOver(covers), this.base.own(matte()));
    this.sheets.castShadow = this.sheets.receiveShadow = true;
    this.sheets.visible = false;
    this.base.group.add(this.sheets);
    this.setSpecial(this.options.special, false);
    this.refresh(true);
  }

  /** A screen that is on throws a little light on its desk and the agent's face. */
  private shine(s: Spot, front: number, radius: number) {
    const panel = s.screen;
    if (!panel) return;
    const [x, z] = Room.stand(s, 0.1, front);
    const color = new THREE.Color(this.options.theme.screen ?? '#62cfff').lerp(new THREE.Color('#ffffff'), 0.15);
    const lamp = this.stage.field.add({ x, z, radius, color, power: 0 });
    this.screenLamps.push(lamp);
    s.screen = {
      ...panel,
      set: (mode, tint) => {
        panel.set(mode, tint);
        const power = mode === SCREEN.off ? 0 : mode === SCREEN.rest ? 0.12 : 0.55;
        if (lamp.power === power) return;
        lamp.power = power;
        this.stage.field.touch();
      },
    };
  }

  private lightEdge() {
    const poly = this.outline;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.2));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        this.rimLamps.push(this.stage.field.add({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, radius: 2.3, color: this.rimColor, power: 0 }));
      }
    }
  }

  private scatter(plans: { plan: CellPlanName; at: Point }[], loaded: Map<string, Model>) {
    let n = 1;
    const rnd = () => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    for (const s of this.options.theme.scatter ?? []) {
      const model = loaded.get(s.model);
      if (!model) continue;
      const wide = model.bounds.max.x - model.bounds.min.x;
      const [small, big] = s.scale ?? [0.8, 1.2];
      for (const { at } of plans) {
        for (let i = 0, tries = 0; i < s.count && tries < s.count * 12; tries++) {
          const x = this.origin[0] + at[0] + (rnd() - 0.5) * 12.5;
          const z = this.origin[1] + at[1] + (rnd() - 0.5) * 13;
          if (!insidePolygon(x, z, this.outline) || edgeDistance(x, z, this.outline) < (s.edge ?? 0.4)) continue;
          if (this.obstacles.some((o) => insideRect(x, z, o, wide * 0.25)) || this.flat.some((f) => covers(f, x, z, wide * 0.4))) continue;
          this.base.put(model, x - this.origin[0], PLATFORM_HEIGHT, z - this.origin[1], rnd() * 6.28, small + rnd() * (big - small));
          i++;
        }
      }
    }
  }

  cover(on: boolean) {
    if (on === this.covered || !this.sheets) return;
    this.covered = on;
    this.sheets.visible = on;
    this.sheetAge = 0;
  }

  setSpecial(stage: number, animate = true) {
    const s = Math.max(1, Math.min(5, stage));
    if (!this.specialPlace || s === this.specialStage) return;
    this.specialStage = s;
    this.special?.dispose();
    const { place, cell } = this.specialPlace;
    // Its own origin is the place itself, so that it can grow out of the floor.
    this.special = this.builder([this.origin[0] + cell[0] + place.at[0], this.origin[1] + cell[1] + place.at[1]]);
    this.special.put(this.specialModels[s - 1]!, 0, PLATFORM_HEIGHT, 0, rad(place.rot), place.scale);
    this.special.finish();
    this.special.setAwake(this.awake);
    this.specialAge = animate ? 0 : 10;
  }

  /** Shows or hides the small desk of a helper seat. */
  showHelperDesk(seat: Spot, on: boolean) {
    this.helperDesks.show(seat, on, this.awake);
  }

  /** Grows the whole room out of the floor, or packs it away. 0 = gone, 1 = full size. */
  private setSize(k: number) {
    this.size = k;
    this.base.rescale(k);
    this.special?.rescale(k);
    this.refresh(true);
  }

  /** Packs the room away. Dispose of it when this is done. */
  pack(): Promise<void> {
    this.sizeGoal = 0;
    return new Promise((done) => (this.onPacked = done));
  }

  unpack() {
    this.setSize(0.02);
    this.sizeGoal = 1;
  }

  /** Out of sight, until unpack() is called. */
  hide() {
    this.setSize(0);
    this.sizeGoal = 0;
  }

  /** The way from a spot to where the agent stands or sits: right, towards the front. */
  static stand(s: { x: number; z: number; rot: number; scale: number }, right: number, front: number): Point {
    return [s.x + (right * Math.cos(s.rot) + front * Math.sin(s.rot)) * s.scale, s.z + (-right * Math.sin(s.rot) + front * Math.cos(s.rot)) * s.scale];
  }

  update(dt: number, time: number, effects: Effects) {
    const live = 0.25 + 0.75 * this.activity;
    this.base.update(dt, time, effects, live);
    this.special?.update(dt, time, effects, live);
    if (this.specialAge < 1 && this.special) {
      this.specialAge += dt * 1.4;
      const k = Math.min(1, this.specialAge);
      const s = 1 + Math.sin(k * Math.PI * 2.5) * 0.18 * (1 - k);
      this.special.group.scale.set(2 - s, s, 2 - s);
    }
    if (this.sheetAge < 1 && this.sheets) {
      this.sheetAge += dt * 1.2;
      this.sheets.scale.y = Math.min(1, this.sheetAge);
    }
    this.helperDesks.update(dt);
    if (this.size !== this.sizeGoal) {
      const next = this.sizeGoal ? Math.min(1, this.size + dt * 1.5) : Math.max(0, this.size - dt * 1.8);
      this.setSize(next);
      if (next === 0) this.onPacked();
    }
    this.refresh();
  }

  private refresh(force = false) {
    if (!force && Math.abs(this.activity - this.shownActivity) < 0.01 && Math.abs(this.awake - this.shownAwake) < 0.005) return;
    if (force || Math.abs(this.awake - this.shownAwake) >= 0.005) {
      this.base.setAwake(this.awake);
      this.special?.setAwake(this.awake);
      this.helperDesks.setAwake(this.awake);
    }
    this.shownActivity = this.activity;
    this.shownAwake = this.awake;
    // The edge says from far away whether someone works here: a light by day too, or just paint.
    const glow = (0.12 + 0.88 * this.activity) * (0.15 + 0.85 * this.awake);
    this.rim.material.color.copy(this.rimColor).multiplyScalar(0.42 + 2.1 * glow);
    for (const l of this.rimLamps) l.power = 0.75 * glow * this.size;
    this.stage.field.touch();
  }

  dispose() {
    this.disposed = true;
    for (const l of [...this.rimLamps, ...this.screenLamps]) this.stage.field.remove(l);
    this.helperDesks?.dispose();
    this.special?.dispose();
    this.base.dispose();
  }
}

/** Whether a flat thing lies under a small round one. */
function covers({ spot, model }: { spot: Spot; model: Model }, x: number, z: number, radius: number): boolean {
  const b = model.root.opaque;
  if (!b) return false;
  const c = Math.cos(spot.rot);
  const s = Math.sin(spot.rot);
  return [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]].some(([ox, oz]) => {
    const dx = (x + ox! - spot.x) / spot.scale;
    const dz = (z + oz! - spot.z) / spot.scale;
    const px = dx * c - dz * s;
    const pz = dx * s + dz * c;
    if (px < model.bounds.min.x || px > model.bounds.max.x || pz < model.bounds.min.z || pz > model.bounds.max.z) return false;
    const side = (i: number, j: number) => (px - b.position[j * 3]!) * (b.position[i * 3 + 2]! - b.position[j * 3 + 2]!) - (b.position[i * 3]! - b.position[j * 3]!) * (pz - b.position[j * 3 + 2]!);
    for (let t = 0; t < b.index.length; t += 3) {
      const [i, j, k] = [b.index[t]!, b.index[t + 1]!, b.index[t + 2]!];
      const [p, q, r] = [side(i, j), side(j, k), side(k, i)];
      if ((p > 0 && q > 0 && r > 0) || (p < 0 && q < 0 && r < 0)) return true;
    }
    return false;
  });
}

/** The small desks that appear when a helper sits down and vanish when it leaves. */
export class HelperDesks {
  private open = new Map<Spot, { builder: Builder; want: number }>();

  constructor(
    private model: Model,
    private make: (at: Point) => Builder,
  ) {}

  show(seat: Spot, on: boolean, awake = 1) {
    let d = this.open.get(seat);
    if (on && !d) {
      const builder = this.make([seat.x, seat.z]);
      const { hooks } = builder.put(this.model, 0, seat.y, 0, seat.rot);
      builder.finish();
      builder.setAwake(awake);
      builder.rescale(0.02);
      seat.screen = hooks.screen;
      d = { builder, want: 1 };
      this.open.set(seat, d);
    }
    if (d) d.want = on ? 1 : 0;
  }

  update(dt: number) {
    for (const [seat, d] of this.open) {
      const now = d.builder.group.scale.x;
      if (now === d.want) continue;
      const s = Math.abs(d.want - now) < 0.02 ? d.want : now + (d.want - now) * Math.min(1, dt * 8);
      if (s > 0) d.builder.rescale(s);
      else {
        d.builder.dispose();
        seat.screen = undefined;
        this.open.delete(seat);
      }
    }
  }

  setAwake(k: number) {
    for (const d of this.open.values()) d.builder.setAwake(k);
  }

  dispose() {
    for (const d of this.open.values()) d.builder.dispose();
    this.open.clear();
  }
}

export function blockOf(s: { x: number; z: number; rot: number; scale: number }, model: Model): Obstacle {
  const b = model.bounds;
  const cx = ((b.min.x + b.max.x) / 2) * s.scale;
  const cz = ((b.min.z + b.max.z) / 2) * s.scale;
  return {
    x: s.x + cx * Math.cos(s.rot) + cz * Math.sin(s.rot),
    z: s.z - cx * Math.sin(s.rot) + cz * Math.cos(s.rot),
    w: ((b.max.x - b.min.x) / 2) * s.scale,
    d: ((b.max.z - b.min.z) / 2) * s.scale,
    rot: s.rot,
  };
}

/** A point beside (x) and in front of (z) a placed thing, in the same space as the place. */
export function offset(place: Place, x: number, z: number): Point {
  const r = rad(place.rot);
  return [place.at[0] + x * Math.cos(r) + z * Math.sin(r), place.at[1] - x * Math.sin(r) + z * Math.cos(r)];
}

export function insideRect(x: number, z: number, o: Obstacle, margin: number): boolean {
  const dx = x - o.x;
  const dz = z - o.z;
  const lx = dx * Math.cos(o.rot) - dz * Math.sin(o.rot);
  const lz = dx * Math.sin(o.rot) + dz * Math.cos(o.rot);
  return Math.abs(lx) < o.w + margin && Math.abs(lz) < o.d + margin;
}

export { assemble, disposeTree, placeMatrix };
export type { PanelFactory, StageLike };

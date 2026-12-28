/** The parts of the hall that belong to everybody: lounge, meeting room and visitors area. */
import * as THREE from 'three';
import { cellCenter, edgeDistance, insidePolygon, outline, PLATFORM_HEIGHT, type Point } from '../../../shared/hex.ts';
import { MEETING, VISITORS } from '../../../shared/types.ts';
import { loadModel, type Model } from '../core/assets.ts';
import { Builder, type PanelFactory, type StageLike } from '../core/builder.ts';
import type { Daylight } from '../core/daylight.ts';
import type { FloorStyle } from '../core/materials.ts';
import { buildPlatform } from '../core/platform.ts';
import { blockOf, insideRect, type Obstacle } from '../core/obstacles.ts';
import { HelperDesks, Room, type Spot, type SpotKind } from '../core/room.ts';
import { SCREEN } from '../core/screens.ts';
import type { Station } from '../core/stations.ts';
import { HALL_MODELS, LOUNGE_RADIUS, lampsOn } from './hall.ts';

const rad = THREE.MathUtils.degToRad;

export interface Rest extends Station {
  kind: 'sofa' | 'nap' | 'beanbag' | 'stool' | 'pingpong' | 'stand' | 'bench';
  /** Two rests with the same place cannot both be taken when one of them is a nap. */
  place: string;
  user: string | null;
}

async function load(names: string[]): Promise<Record<string, Model>> {
  return Object.fromEntries(await Promise.all(names.map(async (n) => [n, await loadModel(`${HALL_MODELS}${n}.glb`)] as const)));
}

abstract class Shared {
  readonly builder: Builder;
  readonly obstacles: Obstacle[] = [];
  abstract readonly outline: Point[];
  abstract readonly height: number;
  protected rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;

  constructor(
    protected stage: StageLike,
    makers: PanelFactory,
    readonly origin: Point,
    readonly color: string,
  ) {
    this.builder = new Builder({ stage, makers, origin, color, seed: 0.61 });
  }

  protected floor(style: FloorStyle, side: string, corner: number) {
    const { slab, top, rim } = buildPlatform(
      this.outline.map(([x, z]) => [x - this.origin[0], z - this.origin[1]]),
      style,
      side,
      (m) => this.builder.own(m),
      this.height,
      corner,
    );
    rim.material.color.set(this.color).multiplyScalar(1.1);
    this.rim = rim;
    this.builder.group.add(slab, top, rim);
    const poly = this.outline;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.2));
      for (let k = 0; k < n; k++) this.builder.addLamp(a[0] + ((b[0] - a[0]) * (k + 0.5)) / n - this.origin[0], a[1] + ((b[1] - a[1]) * (k + 0.5)) / n - this.origin[1], 2.1, this.color, 0.26);
    }
  }

  /** Lamps burn from dusk on. */
  setLight(l: Daylight) {
    this.builder.setLit(0.12 + 0.88 * lampsOn(l));
  }

  protected put(model: Model, x: number, z: number, rot = 0, scale = 1, solid = true) {
    const r = this.builder.put(model, x, this.height, z, rot, scale);
    if (solid) this.obstacles.push(blockOf({ x: this.origin[0] + x, z: this.origin[1] + z, rot, scale }, model));
    return r;
  }
}

// --- lounge --------------------------------------------------------------------------------------

export class Lounge extends Shared {
  readonly height = 0.14;
  readonly outline: Point[];
  readonly rests: Rest[] = [];
  /** Where the tiny archived rooms stand. */
  readonly shelfPlaces: THREE.Vector3[] = [];

  private constructor(stage: StageLike, private makers: PanelFactory) {
    super(stage, makers, [0, 0], '#ffb060');
    this.outline = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      return [Math.cos(a) * LOUNGE_RADIUS, Math.sin(a) * LOUNGE_RADIUS];
    });
  }

  static async create(stage: StageLike, makers: PanelFactory): Promise<Lounge> {
    const l = new Lounge(stage, makers);
    const m = await load(['lounge_sofa', 'beanbag_teal', 'beanbag_coral', 'beanbag_mustard', 'beanbag_plum', 'coffee_table', 'bar', 'stool', 'pingpong', 'shelf', 'rug_round', 'floor_lamp', 'plant_big', 'plant_tree']);
    l.floor({ pattern: 'planks', colors: ['#d39a62', '#e3b07a', '#8a5a38'], scale: 0.42, gloss: 0.3 }, '#6d4630', 0);

    l.put(m.shelf!, 0, -4.95);
    for (const [y, z] of [[1.57, 0.1], [0.67, 0.08]] as const) {
      for (let i = 0; i < 8; i++) l.shelfPlaces.push(new THREE.Vector3(-2.42 + i * 0.692, l.height + y, -4.95 + z));
    }
    l.things = Object.values(await load(['shelf_books', 'shelf_books_2', 'shelf_globe', 'shelf_cactus', 'shelf_boat', 'shelf_box']));
    l.fillShelf(new Set());
    const table: Point = [0, 1.7];
    l.put(m.rug_round!, ...table, 0, 1.12, false);
    l.put(m.coffee_table!, ...table);
    const sofas: [number, number, number][] = [
      [0, -0.35, 0],
      [-2.35, 1.85, 90],
      [2.35, 1.85, -90],
    ];
    sofas.forEach(([x, z, deg], i) => {
      const rot = rad(deg);
      l.put(m.lounge_sofa!, x, z, rot);
      const s = { x, z, rot, scale: 1 };
      for (const side of [-1, 1]) {
        const [sx, sz] = Room.stand(s, side * 0.5, 0.1);
        l.rests.push({ x: sx, z: sz, rot: rot - side * 0.12, animation: side < 0 ? 'lounge' : 'loungeMug', seat: 0.46, kind: 'sofa', place: `sofa${i}`, user: null });
      }
      const [nx, nz] = Room.stand(s, 0, 0.06);
      l.rests.push({ x: nx, z: nz, rot, animation: 'nap', seat: 0.46, kind: 'nap', place: `sofa${i}`, user: null });
    });
    const bags: [string, number, number, number][] = [
      ['beanbag_teal', -1.25, 4.55, 22],
      ['beanbag_plum', 1.3, 4.6, -18],
      ['beanbag_coral', -3.55, 4.0, 48],
      ['beanbag_mustard', 3.6, 3.95, -48],
    ];
    for (const [name, x, z, deg] of bags) {
      l.put(m[name]!, x, z, rad(deg));
      l.rests.push({ x, z, rot: rad(deg), animation: 'doze', seat: 0.42, kind: 'beanbag', place: name, user: null });
    }
    const bar = { x: 4.55, z: -1.35, rot: rad(-90), scale: 1 };
    l.put(m.bar!, bar.x, bar.z, bar.rot);
    for (const k of [-1.2, 0, 1.2]) {
      const [x, z] = Room.stand(bar, k, 0.98);
      l.put(m.stool!, x, z);
      l.rests.push({ x, z, rot: bar.rot + Math.PI + 0.9, animation: 'loungeMug', seat: 0.72, kind: 'stool', place: `stool${k}`, user: null });
    }
    const pp = { x: -3.95, z: -1.55, rot: rad(78), scale: 1 };
    l.put(m.pingpong!, pp.x, pp.z, pp.rot);
    for (const side of [-1, 1]) {
      const [x, z] = Room.stand(pp, side * 1.9, 0);
      l.rests.push({ x, z, rot: pp.rot - side * Math.PI * 0.5, animation: 'rally', kind: 'pingpong', place: 'pingpong', user: null });
    }
    l.put(m.floor_lamp!, -1.95, -0.75, rad(-60));
    l.put(m.floor_lamp!, 2.15, -0.75, rad(-120));
    l.put(m.plant_big!, -5.35, 1.6, 1, 0.75);
    l.put(m.plant_big!, 5.35, 1.75, 2.4, 0.75);
    l.put(m.plant_tree!, -3.75, -4.2, 0.5, 0.85);
    l.put(m.plant_tree!, 3.75, -4.2, 2.5, 0.85);
    for (const [x, z, deg] of [[2.5, -2.6, 200], [1.4, -3.4, 160], [-1.3, -3.3, 190], [-5.0, 3.1, 60], [5.0, 3.2, -60], [0.1, 5.55, 0]] as const)
      l.rests.push({ x, z, rot: rad(deg), animation: 'coffee', kind: 'stand', place: `${x}`, user: null });
    l.builder.addLamp(0, 1.5, 7, '#ffbd78', 0.7);
    l.builder.addLamp(0, -3, 6, '#ffbd78', 0.4);
    l.builder.finish();
    return l;
  }

  /** Small things for the places on the shelf that nobody needs yet. */
  private things!: Model[];
  private fill: Builder | null = null;

  /** Puts books, plants and toys where no archived project stands. */
  fillShelf(taken: Set<THREE.Vector3>) {
    this.fill?.dispose();
    const b = new Builder({ stage: this.stage, makers: this.makers, origin: [0, 0], color: this.color });
    const plan = [0, 2, null, 1, 3, null, 0, 5, 1, 4, 0, null, 5, 1, 3, 0];
    this.shelfPlaces.forEach((at, i) => {
      const n = plan[i];
      if (n !== null && n !== undefined && !taken.has(at)) b.put(this.things[n]!, at.x, at.y, at.z);
    });
    b.finish();
    this.fill = b;
  }

  /** Finds a place to rest. The longer someone has been idle, the sleepier the choice. */
  take(user: string, sleepy: boolean, seed: number): Rest | null {
    const free = this.rests.filter((r) => {
      if (r.user) return false;
      const others = this.rests.filter((o) => o.place === r.place && o.user);
      if (r.kind === 'nap') return others.length === 0;
      return !others.some((o) => o.kind === 'nap');
    });
    const wish: Rest['kind'][] = sleepy ? ['beanbag', 'nap', 'sofa', 'stool', 'stand', 'pingpong'] : ['sofa', 'pingpong', 'stool', 'beanbag', 'stand'];
    const lonely = this.rests.find((r) => r.kind === 'pingpong' && r.user);
    if (!sleepy && lonely) wish.unshift('pingpong');
    for (const kind of wish) {
      const list = free.filter((r) => r.kind === kind);
      // Nobody starts a game alone.
      if (kind === 'pingpong' && !lonely) continue;
      if (list.length) {
        const r = list[Math.floor(seed * list.length) % list.length]!;
        r.user = user;
        return r;
      }
    }
    return null;
  }

  /** Benches in the hall, outside of the lounge. */
  benches: Rest[] = [];

  /** A free bench for somebody who wants to stretch their legs. */
  bench(user: string, seed: number): Rest | null {
    const free = this.benches.filter((b) => !b.user);
    const b = free[Math.floor(seed * free.length) % free.length];
    if (b) b.user = user;
    return b ?? null;
  }

  leave(user: string) {
    for (const r of [...this.rests, ...this.benches]) if (r.user === user) r.user = null;
  }
}

// --- meeting room --------------------------------------------------------------------------------

export class Meeting extends Shared {
  readonly height = PLATFORM_HEIGHT;
  readonly outline = outline([MEETING]);
  readonly seats: (Station & { user: string | null })[] = [];
  readonly stageStation: Station;
  screen!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  private constructor(stage: StageLike, makers: PanelFactory) {
    super(stage, makers, cellCenter(MEETING), '#ff8f7a');
    const [x, z] = this.origin;
    this.stageStation = { x: x - 3.35, z: z - 1.6, rot: 0.35, animation: 'present' };
  }

  static async create(stage: StageLike, makers: PanelFactory): Promise<Meeting> {
    const r = new Meeting(stage, makers);
    const m = await load(['big_screen', 'podium', 'meeting_bench', 'plant_big', 'plant_tree']);
    r.floor({ pattern: 'carpet', colors: ['#57456b', '#64507a', '#8a6ba3'], scale: 1.1, border: '#3d3050' }, '#392f47', 0.55);
    // The big screen shows its own picture instead of the screens' shader.
    const panel = m.big_screen!.nodes.get('screen')!;
    const quad = panel.part.screens[0]!;
    const plain: Model = { ...m.big_screen!, nodes: new Map([...m.big_screen!.nodes].filter(([k]) => k !== 'screen')) };
    const at = r.put(plain, 0, -3.55);
    r.screen = new THREE.Mesh(new THREE.PlaneGeometry(quad.width, quad.height), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    r.screen.applyMatrix4(at.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(panel.pivot)).multiply(quad.matrix));
    r.builder.group.add(r.screen);
    r.put(m.podium!, -3.35, -0.95, 0.35);
    // Every second row is moved by half a seat, so that nobody sits behind another. The aisle stays free.
    [0.3, 1.75, 3.2].forEach((z, row) => {
      for (const s of [-1, 1]) {
        const x = s * 1.6 + 0.35 + (row === 1 ? 0.55 : 0);
        r.put(m.meeting_bench!, x, z, Math.PI);
        for (const k of [-0.55, 0.55]) r.seats.push({ x: r.origin[0] + x + k, z: r.origin[1] + z, rot: Math.PI, animation: 'listen', seat: 0.46, user: null });
      }
    });
    // The front row fills up first, from the aisle outwards.
    const rowOf = (z: number) => Math.round(z / 1.45);
    r.seats.sort((a, b) => rowOf(a.z) - rowOf(b.z) || Math.abs(a.x - r.origin[0] - 0.35) - Math.abs(b.x - r.origin[0] - 0.35));
    r.put(m.plant_big!, 4.6, -2.9, 1.2, 0.8);
    r.put(m.plant_tree!, -4.9, -2.9, 2.2, 0.85);
    r.put(m.plant_big!, -4.65, 2.7, 0.3, 0.75);
    r.put(m.plant_big!, 4.7, 2.7, 3, 0.75);
    r.builder.addLamp(0, -1.6, 6, '#9fc4ff', 0.5);
    r.builder.addLamp(0, 1.5, 7, '#ffc58a', 0.35);
    r.builder.finish();
    return r;
  }
}

// --- visitors area -------------------------------------------------------------------------------

export class Visitors extends Shared {
  readonly height = PLATFORM_HEIGHT;
  readonly outline = outline([VISITORS]);
  readonly spots: Spot[] = [];
  readonly helperSeats: Spot[] = [];
  /** Visitors wear the plain outfit. */
  workers!: Model[];
  helper!: Model;
  private helperDesks!: HelperDesks;

  private constructor(
    stage: StageLike,
    private makers: PanelFactory,
  ) {
    super(stage, makers, cellCenter(VISITORS), '#f0dcb8');
  }

  showHelperDesk(seat: Spot, on: boolean) {
    this.helperDesks.show(seat, on);
  }

  update(dt: number) {
    this.helperDesks.update(dt);
  }

  static async create(stage: StageLike, makers: PanelFactory): Promise<Visitors> {
    const r = new Visitors(stage, makers);
    const m = await load(['visitor_desk', 'visitor_chair', 'plant_big']);
    const plain = '/rooms/plain/models/';
    const [helper, desk, ...workers] = await Promise.all(['helper', 'helper_desk', 'worker', 'worker_2', 'worker_3', 'worker_4'].map((n) => loadModel(`${plain}${n}.glb`)));
    r.workers = workers;
    r.helper = helper!;
    r.helperDesks = new HelperDesks(desk!, (at) => new Builder({ stage, makers: r.makers, origin: at, color: r.color }));
    r.floor({ pattern: 'tiles', colors: ['#cbb291', '#d6c0a0', '#a68c6c'], scale: 1.15, border: '#8d6f52' }, '#5f4a3b', 0.55);
    const spot = (kind: SpotKind, x: number, z: number, deg: number): Spot => ({ kind, x: r.origin[0] + x, z: r.origin[1] + z, y: r.height, rot: rad(deg), scale: 1, users: new Set() });
    // Helpers sit in the gaps between the columns, two to the right of each desk.
    for (const [z, near, far] of [[-3.0, -0.2, 1.05], [0.1, -0.6, 0.65], [3.15, -1.05, 0.2]] as const) {
      for (const x of [-3.35, -0.1, 3.15]) {
        const s = spot('desk', x, z, -78);
        s.screen = r.put(m.visitor_desk!, x, z, s.rot).hooks.screen;
        s.screen?.set(SCREEN.off);
        const [cx, cz] = Room.stand({ x, z, rot: s.rot, scale: 1 }, 0, 0.8);
        r.put(m.visitor_chair!, cx, cz, s.rot + Math.PI);
        r.spots.push(s);
        r.helperSeats.push(spot('helper', x + 1.72, z + near, -72), spot('helper', x + 1.72, z + far, -72));
      }
    }
    r.put(m.plant_big!, 0, -5.4, 1, 0.75);
    r.put(m.plant_big!, 0.2, 5.6, 2, 0.6);
    r.builder.addLamp(0, 0, 8, '#ffcf9c', 0.4);
    r.builder.finish();
    return r;
  }
}

// --- folding desks -------------------------------------------------------------------------------

/** Extra desks for sessions that find all desks taken: inside along the edge, then just outside. */
export class FoldingDesks {
  private open = new Map<Spot, Builder>();
  private desk!: Model;
  private chair!: Model;

  constructor(
    private stage: StageLike,
    private makers: PanelFactory,
  ) {}

  async load() {
    this.desk = await loadModel(`${HALL_MODELS}folding_desk.glb`);
    this.chair = await loadModel(`${HALL_MODELS}folding_chair.glb`);
  }

  add(poly: Point[], obstacles: Obstacle[], taken: Spot[], y: number, color: string): Spot {
    const rot = rad(-78);
    const fits = (x: number, z: number, inside: boolean) => {
      const chair = Room.stand({ x, z, rot, scale: 1 }, 0, 0.8);
      for (const [px, pz] of [[x, z], chair] as Point[]) {
        if (insidePolygon(px, pz, poly) !== inside || edgeDistance(px, pz, poly) < (inside ? 0.45 : 0.4)) return false;
        if (inside && obstacles.some((o) => insideRect(px, pz, o, 0.42))) return false;
        if (taken.some((t) => Math.hypot(t.x - px, t.z - pz) < 1.25)) return false;
      }
      return true;
    };
    const pick = (): [number, number, boolean] => {
      for (const inside of [true, false]) {
        for (let i = 0; i < poly.length; i++) {
          // Start at the front, where a folding desk is easy to see.
          const a = poly[(i + 1) % poly.length]!;
          const b = poly[(i + 2) % poly.length]!;
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const nx = -(b[1] - a[1]) / len;
          const nz = (b[0] - a[0]) / len;
          for (let s = 0.6; s < len; s += 0.4) {
            const d = inside ? 1.0 : -0.85;
            const x = a[0] + ((b[0] - a[0]) * s) / len + nx * d;
            const z = a[1] + ((b[1] - a[1]) * s) / len + nz * d;
            if (fits(x, z, inside)) return [x, z, inside];
          }
        }
      }
      return [poly[0]![0], poly[0]![1], false];
    };
    const [x, z, inside] = pick();
    const floor = inside ? y : 0;
    const b = new Builder({ stage: this.stage, makers: this.makers, origin: [x, z], color });
    const { hooks } = b.put(this.desk, 0, floor, 0, rot);
    const [cx, cz] = Room.stand({ x: 0, z: 0, rot, scale: 1 }, 0, 0.8);
    b.put(this.chair, cx, floor, cz, rot + Math.PI);
    b.finish();
    const spot: Spot = { kind: 'desk', x, z, y: floor, rot, scale: 1, users: new Set(), ...hooks };
    this.open.set(spot, b);
    return spot;
  }

  remove(spot: Spot) {
    this.open.get(spot)?.dispose();
    this.open.delete(spot);
  }
}

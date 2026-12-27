/** One project's platform with everything that stands on it. */
import * as THREE from 'three';
import { cellCenter, edgeDistance, insidePolygon, outline, PLATFORM_HEIGHT, rounded, type Cell, type Point } from '../../../shared/hex.ts';
import { PLANS, SIZE_PLANS, type CellPlanName, type Place, type RoomFile } from '../../../shared/theme.ts';
import { assemble, loadModel, type EffectMark, type Model, type NodeInfo, type Part, type Placed } from './assets.ts';
import type { EffectKind, Effects } from './effects.ts';
import type { Lamp, LightField } from './lightfield.ts';
import { floorMaterial, matte, type FloorPattern, type MatteMaterial } from './materials.ts';
import { letterTexture, SCREEN, type PanelHandle } from './screens.ts';

export type SpotKind = 'desk' | 'cabinet' | 'machine' | 'whiteboard' | 'sofa' | 'helper';

export interface Spot {
  kind: SpotKind;
  /** World position and direction of the model's front. */
  x: number;
  z: number;
  rot: number;
  scale: number;
  screen?: PanelHandle;
  board?: PanelHandle;
  /** Moves the lever or the drawer. */
  lever?: (angle: number) => void;
  drawer?: (open: number) => void;
  /** Who uses it: one entry for every agent. */
  users: Set<string>;
}

export interface StageLike {
  scene: THREE.Scene;
  field: LightField;
}

export interface PanelFactory {
  screens: { add(m: THREE.Matrix4, w: number, h: number, seed: number): PanelHandle };
  boards: { add(m: THREE.Matrix4, w: number, h: number, seed: number): PanelHandle };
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

interface Mover {
  object: THREE.Object3D;
  kind: 'spin' | 'bob' | 'sway' | 'pulse' | 'roll';
  base: THREE.Vector3;
  seed: number;
}

const FURNITURE = ['desk', 'chair', 'helper_desk', 'cabinet', 'machine', 'whiteboard', 'sofa', 'prop'] as const;

export class Room {
  readonly group = new THREE.Group();
  readonly outline: Point[];
  readonly spots: Spot[] = [];
  readonly helperSeats: Spot[] = [];
  /** Things agents walk around: centre, half sizes and direction, in world space. */
  readonly obstacles: { x: number; z: number; w: number; d: number; rot: number }[] = [];
  readonly center: Point;
  worker!: Model;
  helper!: Model;
  triangles = 0;
  /** Where the name sign floats. */
  signHeight = 3;
  /** 0..1: how many agents work here. The edge glows with it. */
  activity = 0;
  /** 0..1: lights on. */
  awake = 1;
  covered = false;

  private origin: Point;
  private materials: MatteMaterial[] = [];
  private lamps: { lamp: Lamp; power: number; edge: boolean }[] = [];
  private movers: Mover[] = [];
  private emitters: { at: THREE.Vector3; mark: EffectMark }[] = [];
  private specialEmitters: { at: THREE.Vector3; mark: EffectMark }[] = [];
  private rim!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private rimColor: THREE.Color;
  private special: THREE.Group | null = null;
  private specialModels: Model[] = [];
  private specialPlace: { place: Place; cell: Point } | null = null;
  private specialStage = 0;
  private specialAge = 10;
  private helperDesk!: Model;
  private helperMeshes = new Map<Spot, THREE.Group>();
  private sheets: THREE.Mesh | null = null;
  private sheetAge = 10;
  private panels: PanelHandle[] = [];
  private shownActivity = -1;
  private shownAwake = -1;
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
    this.group.position.set(this.origin[0], 0, this.origin[1]);
  }

  static async load(options: RoomOptions, stage: StageLike, makers: PanelFactory): Promise<Room> {
    const room = new Room(options, stage, makers);
    await room.build();
    return room;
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
    const decorNames = new Set<string>();
    for (const { plan } of plans) for (const d of [...(theme.decor?.[plan] ?? []), ...(theme.decor?.any ?? [])]) decorNames.add(d.model);
    for (const s of theme.scatter ?? []) decorNames.add(s.model);
    const names = [...FURNITURE, 'worker', 'helper', ...Array.from({ length: 5 }, (_, i) => `special_${i + 1}`)];
    const loaded = new Map<string, Model>();
    await Promise.all([
      ...names.map(async (n) => loaded.set(n, await this.model(n))),
      ...[...decorNames].map(async (n) => {
        try {
          loaded.set(n, await this.model(n));
        } catch {
          console.warn(`Room ${this.options.id}: there is no model "${n}"`);
        }
      }),
    ]);
    if (this.disposed) return;
    this.worker = loaded.get('worker')!;
    this.helper = loaded.get('helper')!;
    this.helperDesk = loaded.get('helper_desk')!;
    this.specialModels = [1, 2, 3, 4, 5].map((i) => loaded.get(`special_${i}`)!);

    this.buildPlatform();
    const solid: Placed[] = [];
    const glass: Placed[] = [];
    const textured = new Map<THREE.Texture, Placed[]>();
    const covers: { matrix: THREE.Matrix4; box: THREE.Box3 }[] = [];

    const put = (model: Model, cell: Point, place: Place, y = 0): THREE.Matrix4 => {
      const scale = place.scale ?? 1;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(cell[0] + place.at[0], PLATFORM_HEIGHT + y, cell[1] + place.at[1]),
        new THREE.Quaternion().setFromAxisAngle(UP, THREE.MathUtils.degToRad(place.rot)),
        new THREE.Vector3(scale, scale, scale),
      );
      this.triangles += model.triangles;
      this.putPart(model.root, m, solid, glass, textured, this.emitters);
      for (const node of model.nodes.values()) if (!node.parent) this.putNode(model, node, m, this.group, solid, glass, textured, this.emitters);
      return m;
    };

    const seedBase = [...this.options.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7) / 9973;
    let seed = seedBase;
    const nextSeed = () => (seed = (seed * 9301 + 0.2113) % 1);

    for (const { plan, at } of plans) {
      const p = PLANS[plan];
      const spot = (kind: SpotKind, place: Place): Spot => {
        const s: Spot = {
          kind,
          x: this.origin[0] + at[0] + place.at[0],
          z: this.origin[1] + at[1] + place.at[1],
          rot: THREE.MathUtils.degToRad(place.rot),
          scale: place.scale ?? 1,
          users: new Set(),
        };
        return s;
      };
      const furniture = (kind: 'cabinet' | 'machine' | 'whiteboard' | 'sofa', place: Place) => {
        const model = loaded.get(kind)!;
        const s = spot(kind, place);
        this.hooks = s;
        this.hookSeed = nextSeed();
        const m = put(model, at, place);
        this.hooks = null;
        this.spots.push(s);
        this.block(s, model);
        covers.push({ matrix: m, box: model.bounds });
      };
      for (const place of p.desks) {
        const s = spot('desk', place);
        this.hooks = s;
        this.hookSeed = nextSeed();
        const m = put(loaded.get('desk')!, at, place);
        this.hooks = null;
        this.spots.push(s);
        this.block(s, loaded.get('desk')!);
        const [cx, cz] = offset(place, 0, 0.8);
        put(loaded.get('chair')!, at, { at: [cx, cz], rot: place.rot });
        this.obstacles.push({ x: this.origin[0] + at[0] + cx, z: this.origin[1] + at[1] + cz, w: 0.3, d: 0.3, rot: s.rot });
        covers.push({ matrix: m, box: loaded.get('desk')!.bounds });
      }
      if (p.cabinet) furniture('cabinet', p.cabinet);
      if (p.machine) furniture('machine', p.machine);
      if (p.whiteboard) furniture('whiteboard', p.whiteboard);
      if (p.sofa) furniture('sofa', p.sofa);
      if (p.prop) {
        put(loaded.get('prop')!, at, p.prop);
        this.block(spot('desk', p.prop), loaded.get('prop')!);
        this.signHeight = Math.max(this.signHeight, PLATFORM_HEIGHT + loaded.get('prop')!.bounds.max.y * (p.prop.scale ?? 1));
      }
      if (p.special) {
        this.specialPlace = { place: p.special, cell: at };
        const s = spot('desk', p.special);
        this.obstacles.push({ x: s.x, z: s.z, w: 1.35 * s.scale, d: 1.35 * s.scale, rot: s.rot });
      }
      for (const h of p.helpers) this.helperSeats.push(spot('helper', h));
      for (const d of [...(theme.decor?.[plan] ?? []), ...(theme.decor?.any ?? [])]) {
        const model = loaded.get(d.model);
        if (!model) continue;
        const place = { at: d.at, rot: d.rot ?? 0, scale: d.scale ?? 1 };
        put(model, at, place, d.y ?? 0);
        if (!d.y && model.bounds.max.y > 0.25) this.block(spot('desk', place), model);
      }
      this.lamps.push({ lamp: this.addLamp(at[0], at[1], 8, theme.light ?? '#ffc58a', 0), power: 0.42, edge: false });
    }

    this.scatter(plans, loaded, solid, glass, textured);
    this.addMeshes(this.group, solid, glass, textured);
    this.buildSheets(covers);
    this.setSpecial(this.options.special, false);
    this.stage.scene.add(this.group);
    this.refresh(true);
  }

  /** While a spot's model is placed, its screen, board, lever and drawer are connected to it. */
  private hooks: Spot | null = null;
  private hookSeed = 0;

  private putPart(part: Part, m: THREE.Matrix4, solid: Placed[], glass: Placed[], textured: Map<THREE.Texture, Placed[]>, emitters: { at: THREE.Vector3; mark: EffectMark }[]) {
    if (part.opaque) solid.push({ baked: part.opaque, matrix: m });
    if (part.glass) glass.push({ baked: part.glass, matrix: m });
    for (const t of part.textured) {
      const list = textured.get(t.map) ?? [];
      list.push({ baked: t.baked, matrix: m });
      textured.set(t.map, list);
    }
    const world = new THREE.Matrix4().makeTranslation(this.origin[0], 0, this.origin[1]).multiply(m);
    for (const l of part.lamps) {
      const at = l.at.clone().applyMatrix4(world);
      const lamp = this.stage.field.add({ x: at.x, z: at.z, radius: l.radius, color: new THREE.Color(l.color), power: 0 });
      this.lamps.push({ lamp, power: l.power, edge: false });
    }
    for (const e of part.effects) emitters.push({ at: e.at.clone().applyMatrix4(world), mark: e });
    for (const q of part.screens) {
      const h = this.makers.screens.add(world.clone().multiply(q.matrix), q.width * scaleOf(m), q.height * scaleOf(m), this.hookSeed);
      h.set(SCREEN.off, this.options.theme.screen ?? '#58c7f3');
      this.panels.push(h);
      if (this.hooks) this.hooks.screen = h;
      else h.set(SCREEN.rest);
    }
    for (const q of part.boards) {
      const h = this.makers.boards.add(world.clone().multiply(q.matrix), q.width * scaleOf(m), q.height * scaleOf(m), this.hookSeed);
      h.set(0.55, this.options.color);
      this.panels.push(h);
      if (this.hooks) this.hooks.board = h;
    }
    for (const q of part.initials) {
      const letter = [...this.options.title.trim()][0]?.toUpperCase() ?? '?';
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(q.width, q.height), new THREE.MeshStandardMaterial({ map: letterTexture(letter, this.options.color), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
      mesh.applyMatrix4(m.clone().multiply(q.matrix));
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  private putNode(model: Model, node: NodeInfo, m: THREE.Matrix4, parent: THREE.Object3D, solid: Placed[], glass: Placed[], textured: Map<THREE.Texture, Placed[]>, emitters: { at: THREE.Vector3; mark: EffectMark }[]) {
    const kind = /^(spin|bob|sway|pulse|roll)(_|$)/.exec(node.name)?.[1] as Mover['kind'] | undefined;
    const isLever = node.name === 'lever' && this.hooks;
    const isDrawer = node.name === 'drawer' && this.hooks;
    const at = m.clone().multiply(new THREE.Matrix4().makeTranslation(node.pivot.x, node.pivot.y, node.pivot.z));
    if (!kind && !isLever && !isDrawer) {
      this.putPart(node.part, at, solid, glass, textured, emitters);
      for (const c of model.nodes.values()) if (c.parent === node.name) this.putNode(model, c, at, parent, solid, glass, textured, emitters);
      return;
    }
    // A moving part is its own object. Everything below it moves with it.
    const holder = new THREE.Group();
    holder.applyMatrix4(at);
    const inner = new THREE.Group();
    holder.add(inner);
    parent.add(holder);
    const own: Placed[] = [];
    const ownGlass: Placed[] = [];
    const ownTextured = new Map<THREE.Texture, Placed[]>();
    const collect = (n: NodeInfo, local: THREE.Matrix4) => {
      const before = this.hooks;
      this.putPart({ ...n.part, lamps: [], effects: [], screens: [], boards: [], initials: [] }, local, own, ownGlass, ownTextured, emitters);
      this.putPart({ ...n.part, opaque: null, glass: null, textured: [] }, at.clone().multiply(local), [], [], new Map(), emitters);
      this.hooks = before;
      for (const c of model.nodes.values()) if (c.parent === n.name) collect(c, local.clone().multiply(new THREE.Matrix4().makeTranslation(c.pivot.x, c.pivot.y, c.pivot.z)));
    };
    collect(node, new THREE.Matrix4());
    this.addMeshes(inner, own, ownGlass, ownTextured);
    if (kind) this.movers.push({ object: inner, kind, base: new THREE.Vector3(), seed: (this.movers.length * 0.37) % 1 });
    if (isLever) this.hooks!.lever = (a) => (inner.rotation.x = -a);
    if (isDrawer) this.hooks!.drawer = (k) => (inner.position.z = 0.35 * k);
  }

  private addMeshes(parent: THREE.Object3D, solid: Placed[], glass: Placed[], textured: Map<THREE.Texture, Placed[]>) {
    const tints = { project: this.options.color };
    const g = assemble(solid, tints);
    if (g) {
      const mesh = new THREE.Mesh(g, this.own(matte()));
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    }
    const c = assemble(glass, tints);
    if (c) {
      const mesh = new THREE.Mesh(c, this.own(matte({ glass: true })));
      mesh.renderOrder = 4;
      parent.add(mesh);
    }
    for (const [map, list] of textured) {
      const mesh = new THREE.Mesh(assemble(list, tints)!, this.own(matte({ map })));
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }

  private own(m: MatteMaterial): MatteMaterial {
    this.materials.push(m);
    m.own.uAwake.value = this.awake;
    return m;
  }

  private addLamp(x: number, z: number, radius: number, color: string, power: number): Lamp {
    return this.stage.field.add({ x: this.origin[0] + x, z: this.origin[1] + z, radius, color: new THREE.Color(color), power });
  }

  private block(s: Spot, model: Model) {
    const b = model.bounds;
    const cx = ((b.min.x + b.max.x) / 2) * s.scale;
    const cz = ((b.min.z + b.max.z) / 2) * s.scale;
    this.obstacles.push({
      x: s.x + cx * Math.cos(s.rot) + cz * Math.sin(s.rot),
      z: s.z - cx * Math.sin(s.rot) + cz * Math.cos(s.rot),
      w: ((b.max.x - b.min.x) / 2) * s.scale,
      d: ((b.max.z - b.min.z) / 2) * s.scale,
      rot: s.rot,
    });
  }

  private buildPlatform() {
    const { theme } = this.options;
    const local = rounded(this.outline, 0.55, 6).map(([x, z]) => [x - this.origin[0], z - this.origin[1]] as Point);
    const H = PLATFORM_HEIGHT;
    const side = new THREE.Color(theme.side ?? '#4a3f4d');
    const n = local.length;
    // The side: a wall that is a little wider at the bottom, and a rounded top edge.
    const rings: { inset: number; y: number }[] = [
      { inset: -0.1, y: 0 },
      { inset: -0.04, y: H * 0.45 },
      { inset: 0, y: H - 0.05 },
      { inset: 0.05, y: H },
    ];
    const pos: number[] = [];
    const col: number[] = [];
    const surf: number[] = [];
    const idx: number[] = [];
    const normals = local.map((_, i) => {
      const a = local[(i + n - 1) % n]!;
      const b = local[(i + 1) % n]!;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      return [-dz / l, dx / l] as Point; // inwards
    });
    for (const r of rings) {
      local.forEach(([x, z], i) => {
        pos.push(x + normals[i]![0] * r.inset, r.y, z + normals[i]![1] * r.inset);
        col.push(side.r, side.g, side.b);
        surf.push(200, 0, 0, 255);
      });
    }
    for (let k = 0; k < rings.length - 1; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const a = k * n + i;
        const b = k * n + j;
        idx.push(a, a + n, b, b, a + n, b + n);
      }
    }
    const slab = new THREE.BufferGeometry();
    slab.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    slab.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    slab.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(surf), 4, true));
    slab.setIndex(idx);
    slab.computeVertexNormals();
    const slabMesh = new THREE.Mesh(slab, this.own(matte()));
    slabMesh.castShadow = slabMesh.receiveShadow = true;
    this.group.add(slabMesh);

    // The top, with the distance to the edge stored for the pattern's border.
    const ringAt = (d: number) => local.map(([x, z], i) => [x + normals[i]![0] * d, z + normals[i]![1] * d] as Point);
    const steps = [0.05, 0.35, 0.9];
    const fpos: number[] = [];
    const fedge: number[] = [];
    const fidx: number[] = [];
    for (const s of steps) {
      for (const [x, z] of ringAt(s)) {
        fpos.push(x, H, z);
        fedge.push(s);
      }
    }
    for (let k = 0; k < steps.length - 1; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const a = k * n + i;
        const b = k * n + j;
        fidx.push(a, a + n, b, b, a + n, b + n);
      }
    }
    const inner = ringAt(steps.at(-1)!);
    const tri = THREE.ShapeUtils.triangulateShape(inner.map(([x, z]) => new THREE.Vector2(x, z)), []);
    const base = (steps.length - 1) * n;
    for (const [a, b, c] of tri as [number, number, number][]) {
      const [p, q, r] = [inner[a]!, inner[b]!, inner[c]!];
      const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]);
      if (up > 0) fidx.push(base + a, base + b, base + c);
      else fidx.push(base + a, base + c, base + b);
    }
    const floor = new THREE.BufferGeometry();
    floor.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
    floor.setAttribute('normal', new THREE.Float32BufferAttribute(fpos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    floor.setAttribute('edge', new THREE.Float32BufferAttribute(fedge, 1));
    floor.setIndex(fidx);
    const top = new THREE.Mesh(floor, this.own(floorMaterial({ ...theme.floor, pattern: theme.floor.pattern as FloorPattern })));
    top.receiveShadow = true;
    this.group.add(top);

    // The glowing edge.
    const rimPos: number[] = [];
    const rimIdx: number[] = [];
    const profile: [number, number][] = [[-0.035, H - 0.075], [-0.055, H - 0.03], [-0.02, H + 0.022], [0.05, H + 0.03], [0.09, H + 0.002]];
    profile.forEach(([d, y]) => local.forEach(([x, z], i) => rimPos.push(x + normals[i]![0] * d, y, z + normals[i]![1] * d)));
    for (let k = 0; k < profile.length - 1; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const a = k * n + i;
        const b = k * n + j;
        rimIdx.push(a, a + n, b, b, a + n, b + n);
      }
    }
    const rim = new THREE.BufferGeometry();
    rim.setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
    rim.setIndex(rimIdx);
    this.rim = new THREE.Mesh(rim, new THREE.MeshBasicMaterial());
    this.group.add(this.rim);
    const poly = this.outline;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const count = Math.max(1, Math.round(len / 2.2));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const lamp = this.stage.field.add({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, radius: 2.3, color: this.rimColor, power: 0 });
        this.lamps.push({ lamp, power: 0.4, edge: true });
      }
    }
  }

  private scatter(plans: { plan: CellPlanName; at: Point }[], loaded: Map<string, Model>, solid: Placed[], glass: Placed[], textured: Map<THREE.Texture, Placed[]>) {
    let n = 1;
    const rnd = () => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    for (const s of this.options.theme.scatter ?? []) {
      const model = loaded.get(s.model);
      if (!model) continue;
      const wide = model.bounds.max.x - model.bounds.min.x;
      for (const { at } of plans) {
        for (let i = 0, tries = 0; i < s.count && tries < s.count * 12; tries++) {
          const x = this.origin[0] + at[0] + (rnd() - 0.5) * 12.5;
          const z = this.origin[1] + at[1] + (rnd() - 0.5) * 13;
          if (!insidePolygon(x, z, this.outline) || edgeDistance(x, z, this.outline) < (s.edge ?? 0.4)) continue;
          if (this.obstacles.some((o) => insideRect(x, z, o, wide * 0.25))) continue;
          const scale = (s.scale?.[0] ?? 0.8) + rnd() * ((s.scale?.[1] ?? 1.2) - (s.scale?.[0] ?? 0.8));
          const m = new THREE.Matrix4().compose(
            new THREE.Vector3(x - this.origin[0], PLATFORM_HEIGHT, z - this.origin[1]),
            new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6.28),
            new THREE.Vector3(scale, scale, scale),
          );
          this.putPart(model.root, m, solid, glass, textured, this.emitters);
          this.triangles += model.triangles;
          i++;
        }
      }
    }
  }

  /** White sheets for a room that has been quiet for a week. */
  private buildSheets(covers: { matrix: THREE.Matrix4; box: THREE.Box3 }[]) {
    const parts = covers.map(({ matrix, box }, k) => {
      const g = sheetGeometry(box, k);
      g.applyMatrix4(matrix);
      return g;
    });
    let count = 0;
    let icount = 0;
    for (const g of parts) {
      count += g.attributes.position!.count;
      icount += g.index!.count;
    }
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const col = new Float32Array(count * 3).fill(0.78);
    const surf = new Uint8Array(count * 4);
    const idx = new Uint32Array(icount);
    let v = 0;
    let i = 0;
    for (const g of parts) {
      pos.set(g.attributes.position!.array as Float32Array, v * 3);
      nor.set(g.attributes.normal!.array as Float32Array, v * 3);
      for (let k = 0; k < g.index!.count; k++) idx[i + k] = v + g.index!.getX(k);
      v += g.attributes.position!.count;
      i += g.index!.count;
    }
    for (let k = 0; k < count; k++) surf.set([240, 0, 0, 255], k * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.sheets = new THREE.Mesh(g, this.own(matte()));
    this.sheets.castShadow = this.sheets.receiveShadow = true;
    this.sheets.visible = false;
    this.group.add(this.sheets);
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
    if (this.special) {
      this.special.removeFromParent();
      disposeTree(this.special);
      this.movers = this.movers.filter((m) => !this.special!.getObjectById(m.object.id));
    }
    for (const l of this.lamps.filter((l) => 'special' in l)) this.stage.field.remove(l.lamp);
    this.lamps = this.lamps.filter((l) => !('special' in l));
    this.specialEmitters = [];
    const { place, cell } = this.specialPlace;
    const model = this.specialModels[s - 1]!;
    const g = new THREE.Group();
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(cell[0] + place.at[0], PLATFORM_HEIGHT, cell[1] + place.at[1]),
      new THREE.Quaternion().setFromAxisAngle(UP, THREE.MathUtils.degToRad(place.rot)),
      new THREE.Vector3(1, 1, 1).multiplyScalar(place.scale ?? 1),
    );
    const solid: Placed[] = [];
    const glass: Placed[] = [];
    const textured = new Map<THREE.Texture, Placed[]>();
    const lampsBefore = this.lamps.length;
    // The group's origin is the place itself, so that it can grow out of the floor.
    const local = new THREE.Matrix4();
    const world = m;
    const partAt = (part: Part, at: THREE.Matrix4) => {
      this.putPart({ ...part, lamps: [], effects: [], screens: [], boards: [], initials: [] }, at, solid, glass, textured, this.specialEmitters);
      this.putPart({ ...part, opaque: null, glass: null, textured: [] }, world.clone().multiply(at), [], [], new Map(), this.specialEmitters);
    };
    partAt(model.root, local);
    for (const node of model.nodes.values()) {
      if (node.parent) continue;
      const kind = /^(spin|bob|sway|pulse|roll)(_|$)/.test(node.name);
      if (!kind) partAt(node.part, new THREE.Matrix4().makeTranslation(node.pivot.x, node.pivot.y, node.pivot.z));
      else this.putNode(model, { ...node, part: { ...node.part, lamps: [], effects: [] } }, local, g, solid, glass, textured, this.specialEmitters);
    }
    for (const l of this.lamps.slice(lampsBefore)) Object.assign(l, { special: true });
    this.addMeshes(g, solid, glass, textured);
    g.applyMatrix4(m);
    this.group.add(g);
    this.special = g;
    this.specialAge = animate ? 0 : 10;
    this.signHeight = Math.max(this.signHeight, 2.6);
    this.shownAwake = -1;
  }

  /** Shows or hides the small desk of a helper seat. */
  showHelperDesk(seat: Spot, on: boolean) {
    let g = this.helperMeshes.get(seat);
    if (on && !g) {
      g = new THREE.Group();
      const m = new THREE.Matrix4().compose(new THREE.Vector3(seat.x, PLATFORM_HEIGHT, seat.z), new THREE.Quaternion().setFromAxisAngle(UP, seat.rot), new THREE.Vector3(1, 1, 1));
      const geometry = assemble([{ baked: this.helperDesk.root.opaque! }], { project: this.options.color });
      const mesh = new THREE.Mesh(geometry!, this.own(matte()));
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      g.applyMatrix4(m);
      g.position.x -= this.origin[0];
      g.position.z -= this.origin[1];
      this.group.add(g);
      this.helperMeshes.set(seat, g);
      const quads = [this.helperDesk.root, ...[...this.helperDesk.nodes.values()].map((n) => n.part)].flatMap((p) => p.screens.map((q) => ({ q, node: [...this.helperDesk.nodes.values()].find((n) => n.part === p) })));
      for (const { q, node } of quads) {
        const at = m.clone();
        if (node) at.multiply(new THREE.Matrix4().makeTranslation(node.pivot.x, node.pivot.y, node.pivot.z));
        seat.screen = this.makers.screens.add(at.multiply(q.matrix), q.width, q.height, (seat.x * 7.7 + seat.z) % 1);
        seat.screen.set(SCREEN.off, this.options.theme.screen ?? '#58c7f3');
      }
      g.scale.setScalar(0.01);
    }
    if (g) g.userData.want = on ? 1 : 0;
  }

  /** The way from a spot to where the agent stands or sits: right, towards the front. */
  static stand(s: Spot, right: number, front: number): Point {
    return [s.x + (right * Math.cos(s.rot) + front * Math.sin(s.rot)) * s.scale, s.z + (-right * Math.sin(s.rot) + front * Math.cos(s.rot)) * s.scale];
  }

  update(dt: number, time: number, effects: Effects) {
    const live = 0.25 + 0.75 * this.activity;
    for (const m of this.movers) {
      const t = time + m.seed * 20;
      const k = this.awake > 0.5 ? live : 0;
      if (m.kind === 'spin') m.object.rotation.y += dt * 0.9 * k;
      else if (m.kind === 'roll') m.object.rotation.z += dt * 1.4 * k;
      else if (m.kind === 'bob') m.object.position.y = Math.sin(t * 1.3) * 0.06 * k;
      else if (m.kind === 'sway') m.object.rotation.z = Math.sin(t * 0.9) * 0.05 * k;
      else m.object.scale.setScalar(1 + Math.sin(t * 2.2) * 0.03 * k);
    }
    if (this.awake > 0.5) {
      for (const list of [this.emitters, this.specialEmitters]) {
        for (const e of list) effects.stream(e.mark.kind as EffectKind, e.at, dt, e.mark.rate * live, e.mark.color);
      }
    }
    if (this.specialAge < 1 && this.special) {
      this.specialAge += dt * 1.4;
      const k = Math.min(1, this.specialAge);
      const s = 1 + Math.sin(k * Math.PI * 2.5) * 0.18 * (1 - k);
      const base = this.specialPlace!.place.scale ?? 1;
      this.special.scale.set(base * (2 - s), base * s, base * (2 - s));
    }
    if (this.sheetAge < 1 && this.sheets) {
      this.sheetAge += dt * 1.2;
      this.sheets.scale.y = Math.min(1, this.sheetAge);
    }
    for (const [seat, g] of this.helperMeshes) {
      const want = g.userData.want as number;
      const s = g.scale.x + (want - g.scale.x) * Math.min(1, dt * 9);
      g.scale.setScalar(Math.max(0.001, s));
      if (want === 0 && s < 0.03) {
        this.materials = this.materials.filter((m) => m !== (g.children[0] as THREE.Mesh).material);
        disposeTree(g);
        g.removeFromParent();
        seat.screen?.remove();
        seat.screen = undefined;
        this.helperMeshes.delete(seat);
      }
    }
    this.refresh();
  }

  private refresh(force = false) {
    if (!force && Math.abs(this.activity - this.shownActivity) < 0.01 && Math.abs(this.awake - this.shownAwake) < 0.005) return;
    this.shownActivity = this.activity;
    this.shownAwake = this.awake;
    const glow = (0.3 + 0.7 * this.activity) * (0.15 + 0.85 * this.awake);
    this.rim.material.color.copy(this.rimColor).multiplyScalar(0.5 + 1.5 * glow);
    for (const l of this.lamps) l.lamp.power = l.power * (l.edge ? glow * 1.4 : this.awake);
    this.stage.field.touch();
    for (const m of this.materials) m.own.uAwake.value = this.awake;
  }

  dispose() {
    this.disposed = true;
    for (const l of this.lamps) this.stage.field.remove(l.lamp);
    for (const p of this.panels) p.remove();
    for (const s of this.helperSeats) s.screen?.remove();
    disposeTree(this.group);
    this.group.removeFromParent();
  }
}

const UP = new THREE.Vector3(0, 1, 0);

const scaleOf = (m: THREE.Matrix4) => Math.hypot(m.elements[0]!, m.elements[1]!, m.elements[2]!);

/** A point in front of (z) and beside (x) a placed thing, in the same space as the place. */
export function offset(place: Place, x: number, z: number): Point {
  const r = THREE.MathUtils.degToRad(place.rot);
  return [place.at[0] + x * Math.cos(r) + z * Math.sin(r), place.at[1] - x * Math.sin(r) + z * Math.cos(r)];
}

export function insideRect(x: number, z: number, o: { x: number; z: number; w: number; d: number; rot: number }, margin: number): boolean {
  const dx = x - o.x;
  const dz = z - o.z;
  const lx = dx * Math.cos(o.rot) - dz * Math.sin(o.rot);
  const lz = dx * Math.sin(o.rot) + dz * Math.cos(o.rot);
  return Math.abs(lx) < o.w + margin && Math.abs(lz) < o.d + margin;
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const list = Array.isArray(m.material) ? m.material : [m.material];
    for (const x of list) {
      (x as THREE.MeshStandardMaterial).map?.dispose();
      x.dispose();
    }
  });
}

/** Cloth over a box: a soft top and sides with folds that widen towards the floor. */
function sheetGeometry(box: THREE.Box3, seed: number): THREE.BufferGeometry {
  const w = (box.max.x - box.min.x) / 2 + 0.06;
  const d = (box.max.z - box.min.z) / 2 + 0.06;
  const h = box.max.y + 0.05;
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const around = 56;
  const rings = 9;
  const pos: number[] = [cx, h, cz];
  const idx: number[] = [];
  for (let r = 0; r <= rings; r++) {
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = 1 / Math.pow(Math.pow(Math.abs(c), 6) + Math.pow(Math.abs(s), 6), 1 / 6);
      const down = Math.max(0, (r - 3) / (rings - 3));
      const out = r < 3 ? [0.55, 0.88, 0.985][r]! : 1;
      const fold = Math.sin(a * 11 + seed * 5) * 0.055 * down + Math.sin(a * 5 + seed * 2) * 0.05 * down;
      const wide = out + down * 0.05;
      pos.push(cx + c * k * w * wide + c * fold, r < 3 ? h - [0, 0.012, 0.05][r]! + Math.sin(a * 3 + seed + r) * 0.012 : h - 0.12 - (h - 0.16) * down + Math.sin(a * 7 + seed) * 0.03 * down, cz + s * k * d * wide + s * fold);
    }
  }
  for (let i = 0; i < around; i++) idx.push(0, 1 + ((i + 1) % around), 1 + i);
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < around; i++) {
      const a = 1 + r * around + i;
      const b = 1 + r * around + ((i + 1) % around);
      idx.push(a, b, a + around, b, b + around, a + around);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

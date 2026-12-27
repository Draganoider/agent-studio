/** Puts baked models together into as few objects as possible, and connects what moves or shines. */
import * as THREE from 'three';
import { assemble, type EffectMark, type Model, type NodeInfo, type Part, type Placed } from './assets.ts';
import type { EffectKind, Effects } from './effects.ts';
import type { Lamp, LightField } from './lightfield.ts';
import { matte, type MatteMaterial } from './materials.ts';
import { letterTexture, SCREEN, type PanelHandle } from './screens.ts';

export interface StageLike {
  scene: THREE.Scene;
  field: LightField;
}

export interface PanelFactory {
  screens: { add(m: THREE.Matrix4, w: number, h: number, seed: number): PanelHandle };
  boards: { add(m: THREE.Matrix4, w: number, h: number, seed: number): PanelHandle };
}

/** What a placed model gives back: the parts the studio controls. */
export interface Hooks {
  screen?: PanelHandle;
  board?: PanelHandle;
  /** Moves the lever or the drawer. */
  lever?: (angle: number) => void;
  drawer?: (open: number) => void;
}

interface Mover {
  object: THREE.Object3D;
  kind: 'spin' | 'bob' | 'sway' | 'pulse' | 'roll';
  /** Big things look heavy when they turn at a fifth of the speed. */
  slow: boolean;
  seed: number;
}

export interface BuilderOptions {
  stage: StageLike;
  makers: PanelFactory;
  /** World position of the group's origin. */
  origin: [number, number];
  color: string;
  title?: string;
  screenColor?: string;
  seed?: number;
}

const MOVES = /^(spin|bob|sway|pulse|roll)(_|$)/;

export class Builder {
  readonly group = new THREE.Group();
  materials: MatteMaterial[] = [];
  lamps: { lamp: Lamp; power: number }[] = [];
  triangles = 0;
  awake = 1;
  private movers: Mover[] = [];
  private emitters: { at: THREE.Vector3; mark: EffectMark }[] = [];
  private panels: { handle: PanelHandle; local: THREE.Matrix4 }[] = [];
  private solid: Placed[] = [];
  private glass: Placed[] = [];
  private textured = new Map<THREE.Texture, Placed[]>();
  private hooks: Hooks | null = null;
  private seed: number;
  private world: THREE.Matrix4;

  constructor(private options: BuilderOptions) {
    this.group.position.set(options.origin[0], 0, options.origin[1]);
    this.world = this.group.position.lengthSq() ? new THREE.Matrix4().makeTranslation(this.group.position) : new THREE.Matrix4();
    this.seed = options.seed ?? 0.37;
  }

  /** Places a model at a position inside the group. */
  put(model: Model, x: number, y: number, z: number, rot = 0, scale = 1): { hooks: Hooks; matrix: THREE.Matrix4 } {
    const matrix = placeMatrix(x, y, z, rot, scale);
    const hooks: Hooks = {};
    this.hooks = hooks;
    this.seed = (this.seed * 9301 + 0.2113) % 1;
    this.triangles += model.triangles;
    this.addPart(model.root, matrix);
    for (const node of model.nodes.values()) if (!node.parent) this.addNode(model, node, matrix);
    this.hooks = null;
    return { hooks, matrix };
  }

  /** Turns everything placed so far into meshes. */
  finish() {
    this.addMeshes(this.group, this.solid, this.glass, this.textured);
    this.solid = [];
    this.glass = [];
    this.textured = new Map();
    this.options.stage.scene.add(this.group);
  }

  own(m: MatteMaterial): MatteMaterial {
    this.materials.push(m);
    m.own.uAwake.value = this.awake;
    return m;
  }

  addLamp(x: number, z: number, radius: number, color: THREE.ColorRepresentation, power: number): { lamp: Lamp; power: number } {
    const [ox, oz] = this.options.origin;
    const l = { lamp: this.options.stage.field.add({ x: ox + x, z: oz + z, radius, color: new THREE.Color(color), power }), power };
    this.lamps.push(l);
    return l;
  }

  private addPart(part: Part, m: THREE.Matrix4) {
    if (part.opaque) this.solid.push({ baked: part.opaque, matrix: m });
    if (part.glass) this.glass.push({ baked: part.glass, matrix: m });
    for (const t of part.textured) {
      const list = this.textured.get(t.map) ?? [];
      list.push({ baked: t.baked, matrix: m });
      this.textured.set(t.map, list);
    }
    this.addMarks(part, m);
  }

  /** Lamps, effects, screens and boards: they live in world space, not in the merged meshes. */
  private addMarks(part: Part, m: THREE.Matrix4) {
    const world = this.world.clone().multiply(m);
    const scale = scaleOf(m);
    for (const l of part.lamps) {
      const at = l.at.clone().applyMatrix4(world);
      this.lamps.push({ lamp: this.options.stage.field.add({ x: at.x, z: at.z, radius: l.radius * scale, color: new THREE.Color(l.color), power: l.power * this.awake }), power: l.power });
    }
    for (const e of part.effects) this.emitters.push({ at: e.at.clone().applyMatrix4(world), mark: e });
    for (const q of part.screens) {
      const local = m.clone().multiply(q.matrix);
      const h = this.options.makers.screens.add(this.world.clone().multiply(local), q.width * scale, q.height * scale, this.seed);
      h.set(SCREEN.rest, this.options.screenColor ?? '#58c7f3');
      this.panels.push({ handle: h, local });
      if (this.hooks) this.hooks.screen ??= h;
    }
    for (const q of part.boards) {
      const local = m.clone().multiply(q.matrix);
      const h = this.options.makers.boards.add(this.world.clone().multiply(local), q.width * scale, q.height * scale, this.seed);
      h.set(0.55, this.options.color);
      this.panels.push({ handle: h, local });
      if (this.hooks) this.hooks.board ??= h;
    }
    for (const q of part.initials) {
      const letter = [...(this.options.title ?? '?').trim()][0]?.toUpperCase() ?? '?';
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(q.width, q.height), new THREE.MeshStandardMaterial({ map: letterTexture(letter, this.options.color), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
      mesh.applyMatrix4(m.clone().multiply(q.matrix));
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  private addNode(model: Model, node: NodeInfo, m: THREE.Matrix4) {
    const at = m.clone().multiply(new THREE.Matrix4().makeTranslation(node.pivot.x, node.pivot.y, node.pivot.z));
    const kind = MOVES.exec(node.name)?.[1] as Mover['kind'] | undefined;
    const special = node.name === 'lever' || node.name === 'drawer';
    if (!kind && !special) {
      this.addPart(node.part, at);
      for (const c of model.nodes.values()) if (c.parent === node.name) this.addNode(model, c, at);
      return;
    }
    // A moving part is its own object, and everything below it moves with it.
    const holder = new THREE.Group();
    holder.applyMatrix4(at);
    const inner = new THREE.Group();
    holder.add(inner);
    this.group.add(holder);
    const solid: Placed[] = [];
    const glass: Placed[] = [];
    const textured = new Map<THREE.Texture, Placed[]>();
    const collect = (n: NodeInfo, local: THREE.Matrix4) => {
      if (n.part.opaque) solid.push({ baked: n.part.opaque, matrix: local });
      if (n.part.glass) glass.push({ baked: n.part.glass, matrix: local });
      for (const t of n.part.textured) textured.set(t.map, [...(textured.get(t.map) ?? []), { baked: t.baked, matrix: local }]);
      this.addMarks(n.part, at.clone().multiply(local));
      for (const c of model.nodes.values()) if (c.parent === n.name) collect(c, local.clone().multiply(new THREE.Matrix4().makeTranslation(c.pivot.x, c.pivot.y, c.pivot.z)));
    };
    collect(node, new THREE.Matrix4());
    this.addMeshes(inner, solid, glass, textured);
    if (kind) this.movers.push({ object: inner, kind, slow: node.name.startsWith(`${kind}_slow`), seed: (this.movers.length * 0.37) % 1 });
    else if (node.name === 'lever' && this.hooks) this.hooks.lever = (a) => (inner.rotation.x = a);
    else if (this.hooks) this.hooks.drawer = (k) => (inner.position.z = 0.35 * k);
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

  /** Switches everything that glows in here on (1) or off (0): for lamps that rest by day. */
  setLit(k: number) {
    for (const m of this.materials) m.own.uLit.value = k;
  }

  setAwake(k: number) {
    this.awake = k;
    for (const l of this.lamps) l.lamp.power = l.power * k;
    this.options.stage.field.touch();
    for (const m of this.materials) m.own.uAwake.value = k;
  }

  /** Makes everything smaller or bigger, seen from the group's origin. */
  rescale(k: number) {
    this.group.scale.setScalar(Math.max(0.001, k));
    const world = this.world.clone().scale(new THREE.Vector3(k, k, k));
    for (const p of this.panels) p.handle.place(world.clone().multiply(p.local));
    for (const l of this.lamps) l.lamp.power = l.power * this.awake * k;
    this.options.stage.field.touch();
  }

  /** Moves everything that turns, floats or steams. `live` is how lively it is, 0..1. */
  update(dt: number, time: number, effects: Effects, live = 1) {
    if (this.awake < 0.5) return;
    for (const m of this.movers) {
      const t = time + m.seed * 20;
      const slow = m.slow ? 0.2 : 1;
      if (m.kind === 'spin') m.object.rotation.y += dt * 0.9 * slow * live;
      else if (m.kind === 'roll') m.object.rotation.z += dt * 1.4 * slow * live;
      else if (m.kind === 'bob') m.object.position.y = Math.sin(t * 1.3) * 0.06 * live;
      else if (m.kind === 'sway') m.object.rotation.z = Math.sin(t * 0.9) * 0.05 * live;
      else m.object.scale.setScalar(1 + Math.sin(t * 2.2) * 0.03 * live);
    }
    for (const e of this.emitters) effects.stream(e.mark.kind as EffectKind, e.at, dt, e.mark.rate * live, e.mark.color);
  }

  dispose() {
    for (const l of this.lamps) this.options.stage.field.remove(l.lamp);
    for (const p of this.panels) p.handle.remove();
    disposeTree(this.group);
    this.group.removeFromParent();
    this.lamps = [];
    this.panels = [];
    this.movers = [];
    this.emitters = [];
  }
}

const UP = new THREE.Vector3(0, 1, 0);

export function placeMatrix(x: number, y: number, z: number, rot = 0, scale = 1): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, rot), new THREE.Vector3(scale, scale, scale));
}

export const scaleOf = (m: THREE.Matrix4) => Math.hypot(m.elements[0]!, m.elements[1]!, m.elements[2]!);

export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const list = Array.isArray(m.material) ? m.material : [m.material];
    for (const x of list) {
      if ((x as THREE.MeshStandardMaterial).map instanceof THREE.CanvasTexture) (x as THREE.MeshStandardMaterial).map!.dispose();
      x.dispose();
    }
  });
}

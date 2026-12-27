/** One agent on the stage: its six pieces, what it holds, and the blending between animations. */
import * as THREE from 'three';
import { assemble, type Model, type Placed } from './assets.ts';
import { boneDepth, matte, type MatteMaterial } from './materials.ts';
import { animations, HAND_L, HAND_R, HEAD, PIECES, Pose, type Animation, type AnimationName, type Held, type PoseContext } from './poses.ts';

const PIECE_NAMES = ['body', 'head', 'hand_l', 'hand_r', 'foot_l', 'foot_r'] as const;
const EYES = 6;
const STRIDE = 9;

/** The scarf's colour tells which tool the agent belongs to. */
export const ACCENTS = { claude: '#f0751a', codex: '#17a99a' } as const;

export interface AgentLook {
  model: Model;
  tool: keyof typeof ACCENTS;
  project: string;
  /** 1 for workers, 0.65 for helpers. */
  scale: number;
}

/** Which of a room's workers someone with this seed (0 to 1) is. */
export const lookOf = (workers: Model[], seed: number) => Math.floor(seed * 997) % workers.length;

interface AgentGeometry {
  opaque: THREE.BufferGeometry;
  glass: THREE.BufferGeometry | null;
  eyes: THREE.Vector3;
  hat: number;
  /** Agents that wear it now. */
  users: number;
  forgotten: boolean;
}

const geometries = new Map<string, AgentGeometry>();

function geometryFor(look: AgentLook, key: string) {
  let g = geometries.get(key);
  if (g) return g;
  const parts: Placed[] = [];
  const glass: Placed[] = [];
  PIECE_NAMES.forEach((name, bone) => {
    const part = look.model.nodes.get(name)?.part;
    if (part?.opaque) parts.push({ baked: part.opaque, bone });
    if (part?.glass) glass.push({ baked: part.glass, bone });
  });
  const eyes = look.model.nodes.get('eyes');
  if (eyes?.part.opaque) parts.push({ baked: eyes.part.opaque, bone: EYES });
  const tints = { accent: ACCENTS[look.tool], project: look.project };
  const opaque = assemble(parts, tints);
  if (!opaque) throw new Error(`${look.model.name} has none of the six pieces`);
  g = { opaque, glass: assemble(glass, tints), eyes: eyes?.pivot ?? new THREE.Vector3(0, 0.3, 0), hat: look.model.bounds.max.y, users: 0, forgotten: false };
  geometries.set(key, g);
  return g;
}

export type HeldModels = Partial<Record<Held, Model>>;

export class Agent {
  readonly root = new THREE.Group();
  readonly scale: number;
  /** Top of the head or hat above the floor. */
  readonly height: number;
  animation: AnimationName = 'stand';
  readonly context: PoseContext;
  private bones = Array.from({ length: 8 }, () => new THREE.Matrix4());
  private material: MatteMaterial;
  private glassMaterial: MatteMaterial | null = null;
  private body: THREE.Mesh;
  private worn: AgentGeometry | null;
  private pose = new Pose().reset();
  private from = new Pose().reset();
  private target = new Pose().reset();
  private blendTime = 0;
  private blendLength = 0.3;
  private eyesAt: THREE.Vector3;
  private blinkAt = 0;
  private clock = 0;
  private held: Held = 'none';
  private heldMeshes = new Map<Held, THREE.Object3D>();
  private headLag = new THREE.Vector2();
  private lastTurn = 0;

  constructor(
    readonly look: AgentLook,
    key: string,
    private heldModels: HeldModels = {},
    seed = Math.random(),
  ) {
    const g = geometryFor(look, key);
    this.worn = g;
    g.users++;
    this.scale = look.scale;
    this.height = g.hat;
    this.eyesAt = g.eyes;
    this.material = matte({ bones: this.bones });
    this.body = new THREE.Mesh(g.opaque, this.material);
    this.body.customDepthMaterial = boneDepth(this.bones);
    this.body.castShadow = this.body.receiveShadow = true;
    this.body.frustumCulled = false;
    this.root.add(this.body);
    if (g.glass) {
      this.glassMaterial = matte({ bones: this.bones, glass: true });
      const glass = new THREE.Mesh(g.glass, this.glassMaterial);
      glass.frustumCulled = false;
      glass.renderOrder = 5;
      this.root.add(glass);
    }
    this.context = { t: 0, seed, walked: seed * 3, seat: 0.46, keys: [0.8, 0.56], view: 0, face: 0 };
    this.blinkAt = seed * 4;
    this.update(0);
  }

  play(name: AnimationName, options: { seat?: number; keys?: [number, number]; restart?: boolean } = {}) {
    if (options.seat !== undefined) this.context.seat = options.seat / this.scale;
    if (options.keys) this.context.keys = [options.keys[0] / this.scale, options.keys[1] / this.scale];
    if (name === this.animation && !options.restart) return;
    const next: Animation = animations[name];
    this.from.copy(this.pose);
    this.blendTime = 0;
    this.blendLength = next.blend ?? 0.32;
    this.animation = name;
    this.context.t = 0;
    this.setHeld(next.held ?? 'none');
  }

  private setHeld(held: Held) {
    if (held === this.held) return;
    const old = this.heldMeshes.get(this.held);
    if (old) old.visible = false;
    this.held = held;
    const model = this.heldModels[held];
    if (held === 'none' || !model) return;
    let o = this.heldMeshes.get(held);
    if (!o) {
      o = new THREE.Group();
      const g = model.root.opaque && assemble([{ baked: model.root.opaque }], { project: this.look.project, accent: ACCENTS[this.look.tool] });
      if (g) {
        const mesh = new THREE.Mesh(g, matte());
        mesh.castShadow = true;
        o.add(mesh);
      }
      o.matrixAutoUpdate = false;
      this.heldMeshes.set(held, o);
      this.root.add(o);
    }
    o.visible = true;
  }

  setAwake(k: number) {
    this.material.own.uAwake.value = k;
  }

  /** Turns the face a little towards the viewer, who looks from this direction. */
  faceViewer(turn: number) {
    let d = turn - this.root.rotation.y;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    // Nobody can look at someone behind them.
    const k = Math.max(0, 1 - Math.max(0, Math.abs(d) - 2.2) / 0.6);
    this.context.view = Math.max(-0.85, Math.min(0.85, d)) * k;
    this.context.face = d;
  }

  update(dt: number) {
    const c = this.context;
    c.t += dt;
    this.clock += dt;
    const target = this.target.reset();
    (animations[this.animation] as Animation).pose(target, c);
    if (this.blendTime < this.blendLength) {
      this.blendTime += dt;
      const k = Math.min(1, this.blendTime / this.blendLength);
      this.pose.copy(this.from).mix(target, k * k * (3 - 2 * k));
    } else this.pose.copy(target);

    // The head follows turns a moment later, which gives the loose pieces some weight.
    let turn = this.root.rotation.y - this.lastTurn;
    this.lastTurn = this.root.rotation.y;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    this.headLag.x += (Math.max(-0.5, Math.min(0.5, -turn * 5)) - this.headLag.x) * Math.min(1, dt * 9);

    let eyes = this.pose.eyes;
    const b = this.clock - this.blinkAt;
    if (b > 0) eyes *= Math.min(1, Math.abs(b - 0.07) / 0.07);
    if (b > 0.14) this.blinkAt = this.clock + 1.5 + ((this.clock * 7.3 + c.seed * 31) % 4);

    const p = this.pose.v;
    const s = this.scale;
    for (let i = 0; i < PIECES; i++) {
      const o = i * STRIDE;
      E.set(p[o + 3]!, p[o + 4]! + (i === HEAD ? this.headLag.x : 0), p[o + 5]!, 'YXZ');
      this.bones[i]!.compose(P.set(p[o]! * s, p[o + 1]! * s, p[o + 2]! * s), Q.setFromEuler(E), S.set(p[o + 6]!, p[o + 7]!, p[o + 8]!));
    }
    this.bones[EYES]!.makeScale(1, Math.max(0.12, eyes), 1).setPosition(this.eyesAt).premultiply(this.bones[HEAD]!);
    if (this.held !== 'none') this.placeHeld();
  }

  /** Small things sit in the right hand; big ones between both hands. */
  private placeHeld() {
    const o = this.heldMeshes.get(this.held);
    if (!o) return;
    const s = this.scale;
    if (this.held === 'mug' || this.held === 'phone' || this.held === 'marker' || this.held === 'paddle') {
      o.matrix.copy(this.bones[HAND_R]!);
    } else {
      L.setFromMatrixPosition(this.bones[HAND_L]!);
      P.setFromMatrixPosition(this.bones[HAND_R]!);
      const tilt = Math.atan2(L.y - P.y, L.x - P.x);
      const fixed = this.held === 'box' ? 0 : tilt;
      P.lerp(L, 0.5);
      if (this.held === 'box') P.set(0.12 * s, (this.context.keys[0] + 0.02) * s, (this.context.keys[1] + 0.02) * s);
      if (this.held === 'book') P.set(0, (this.context.keys[0] + 0.3) * s, (this.context.keys[1] - 0.16) * s);
      o.matrix.compose(P, Q.setFromEuler(E.set(0, 0, fixed)), S.set(1, 1, 1));
    }
    o.matrix.scale(S.set(s, s, s));
  }

  /** World position of a hand, for effects. */
  hand(out: THREE.Vector3, right = true): THREE.Vector3 {
    return out.setFromMatrixPosition(this.bones[right ? HAND_R : HAND_L]!).applyMatrix4(this.root.matrixWorld);
  }
  head(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 0.35 * this.scale, 0).applyMatrix4(this.bones[HEAD]!).applyMatrix4(this.root.matrixWorld);
  }

  dispose() {
    if (!this.worn) return;
    this.worn.users--;
    drop(this.worn);
    this.worn = null;
    this.material.dispose();
    this.glassMaterial?.dispose();
    (this.body.customDepthMaterial as THREE.Material).dispose();
    for (const o of this.heldMeshes.values()) {
      o.traverse((m) => {
        if ((m as THREE.Mesh).isMesh) {
          (m as THREE.Mesh).geometry.dispose();
          ((m as THREE.Mesh).material as THREE.Material).dispose();
        }
      });
    }
    this.root.removeFromParent();
  }
}

/** Frees a geometry that nobody wears and nobody will ask for again. */
function drop(g: AgentGeometry) {
  if (!g.forgotten || g.users > 0) return;
  g.opaque.dispose();
  g.glass?.dispose();
}

/** Drops the cached geometry of a room's agents after the room was rebuilt. */
export function forgetAgents(prefix: string) {
  for (const [k, g] of geometries) {
    if (!k.startsWith(prefix)) continue;
    geometries.delete(k);
    g.forgotten = true;
    drop(g);
  }
}

const P = new THREE.Vector3();
const L = new THREE.Vector3();
const S = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();

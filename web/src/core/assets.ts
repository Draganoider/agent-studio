/** Loads GLB models and turns them into few, plain geometries with colours stored per vertex. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { retry } from './retry.ts';

export interface Quad {
  /** Middle, size and orientation of a flat plate, in the space of its node. */
  matrix: THREE.Matrix4;
  width: number;
  height: number;
}

export interface LampMark {
  at: THREE.Vector3;
  color: string;
  power: number;
  radius: number;
}

export interface EffectMark {
  at: THREE.Vector3;
  kind: string;
  color?: string;
  rate: number;
}

/** Everything one node draws. Colours that depend on the project are kept as marks in `tint`. */
export interface Part {
  opaque: Baked | null;
  glass: Baked | null;
  textured: { baked: Baked; map: THREE.Texture }[];
  lamps: LampMark[];
  effects: EffectMark[];
  screens: Quad[];
  boards: Quad[];
  initials: Quad[];
}

export interface Baked {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  surf: Uint8Array;
  tint: Uint8Array;
  uv: Float32Array | null;
  index: Uint32Array;
}

export interface NodeInfo {
  name: string;
  parent: string | null;
  /** Position inside the parent node, or inside the model. */
  pivot: THREE.Vector3;
  part: Part;
}

export interface Model {
  name: string;
  root: Part;
  nodes: Map<string, NodeInfo>;
  bounds: THREE.Box3;
  triangles: number;
}

export const TINT = { none: 0, accent: 1, project: 2, projectDark: 3, projectLight: 4 } as const;

export interface Tints {
  accent?: THREE.ColorRepresentation;
  project?: THREE.ColorRepresentation;
}

const loader = new GLTFLoader();
const cache = new Map<string, Promise<Model>>();

export function loadModel(url: string): Promise<Model> {
  let p = cache.get(url);
  if (!p) {
    p = retry(() => loader.loadAsync(url)).then((g) => {
      const isNode = (o: THREE.Object3D) => (g.parser.associations.get(o) as { nodes?: number } | undefined)?.nodes !== undefined;
      return bakeModel(url.split('/').pop()!.replace(/\.glb.*$/, ''), g.scene, isNode);
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

/** Forgets models below a URL, so that a rebuilt room is loaded again. */
export function forgetModels(prefix: string) {
  for (const k of cache.keys()) if (k.startsWith(prefix)) cache.delete(k);
}

const emptyPart = (): Part => ({ opaque: null, glass: null, textured: [], lamps: [], effects: [], screens: [], boards: [], initials: [] });

interface Chunk {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  material: THREE.MeshStandardMaterial;
}

function bakeModel(name: string, scene: THREE.Object3D, isNode: (o: THREE.Object3D) => boolean): Model {
  scene.updateMatrixWorld(true);
  const nodes = new Map<string, NodeInfo>();
  const buckets = new Map<string | null, { chunks: Chunk[]; part: Part }>();
  const bucket = (key: string | null) => {
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { chunks: [], part: emptyPart() }));
    return b;
  };
  bucket(null);
  const bounds = new THREE.Box3();
  let triangles = 0;

  const visit = (o: THREE.Object3D, owner: string | null, ownerInverse: THREE.Matrix4) => {
    const data = o.userData as Record<string, unknown>;
    const isMark = 'light' in data || 'effect' in data;
    // GLTFLoader makes names unique, the original one is kept in userData.
    const own = String(data.name ?? o.name);
    if (!isMark && isNode(o) && own && own !== name) {
      const pivot = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(ownerInverse);
      nodes.set(own, { name: own, parent: owner, pivot, part: bucket(own).part });
      owner = own;
      ownerInverse = o.matrixWorld.clone().invert();
    }
    const local = ownerInverse.clone().multiply(o.matrixWorld);
    const b = bucket(owner);
    if (isMark) {
      const at = new THREE.Vector3().setFromMatrixPosition(local);
      if ('light' in data) b.part.lamps.push({ at, color: String(data.light), power: Number(data.power ?? 1), radius: Number(data.radius ?? 3) });
      else b.part.effects.push({ at, kind: String(data.effect), color: data.color as string | undefined, rate: Number(data.rate ?? 1) });
    }
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      const count = (mesh.geometry.index?.count ?? mesh.geometry.attributes.position!.count) / 3;
      triangles += count;
      bounds.expandByObject(mesh);
      const kind = material.name;
      if (kind === 'screen') b.part.screens.push(quadOf(mesh.geometry, local));
      else if (kind === 'board') b.part.boards.push(quadOf(mesh.geometry, local));
      else if (kind === 'initial') b.part.initials.push(quadOf(mesh.geometry, local));
      else b.chunks.push({ geometry: mesh.geometry, matrix: local, material });
    }
    for (const c of o.children) visit(c, owner, ownerInverse);
  };
  visit(scene, null, new THREE.Matrix4());

  for (const b of buckets.values()) {
    b.part.opaque = merge(b.chunks.filter((c) => !c.material.map && c.material.opacity >= 1));
    b.part.glass = merge(b.chunks.filter((c) => !c.material.map && c.material.opacity < 1));
    const maps = new Set(b.chunks.map((c) => c.material.map).filter((m) => m !== null));
    for (const map of maps) b.part.textured.push({ map, baked: merge(b.chunks.filter((c) => c.material.map === map))! });
  }
  return { name, root: buckets.get(null)!.part, nodes, bounds, triangles };
}

function quadOf(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): Quad {
  const g = geometry.clone().applyMatrix4(matrix);
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = new THREE.Vector3().fromBufferAttribute(g.attributes.normal as THREE.BufferAttribute, 0).normalize();
  const up = Math.abs(n.y) > 0.95 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const x = new THREE.Vector3().crossVectors(up, n).normalize();
  const y = new THREE.Vector3().crossVectors(n, x).normalize();
  const lo = new THREE.Vector2(Infinity, Infinity);
  const hi = new THREE.Vector2(-Infinity, -Infinity);
  const v = new THREE.Vector3();
  let depth = 0;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    lo.set(Math.min(lo.x, v.dot(x)), Math.min(lo.y, v.dot(y)));
    hi.set(Math.max(hi.x, v.dot(x)), Math.max(hi.y, v.dot(y)));
    depth = v.dot(n);
  }
  const c = new THREE.Vector3()
    .addScaledVector(x, (lo.x + hi.x) / 2)
    .addScaledVector(y, (lo.y + hi.y) / 2)
    .addScaledVector(n, depth + 0.004);
  return { matrix: new THREE.Matrix4().makeBasis(x, y, n).setPosition(c), width: hi.x - lo.x, height: hi.y - lo.y };
}

const TINT_NAMES: Record<string, number> = { accent: TINT.accent, project: TINT.project, project_dark: TINT.projectDark, project_light: TINT.projectLight };

function merge(chunks: Chunk[]): Baked | null {
  if (!chunks.length) return null;
  let vertices = 0;
  let indices = 0;
  for (const c of chunks) {
    vertices += c.geometry.attributes.position!.count;
    indices += c.geometry.index?.count ?? c.geometry.attributes.position!.count;
  }
  const hasUv = chunks.some((c) => c.material.map);
  const out: Baked = {
    position: new Float32Array(vertices * 3),
    normal: new Float32Array(vertices * 3),
    color: new Float32Array(vertices * 3),
    surf: new Uint8Array(vertices * 4),
    tint: new Uint8Array(vertices),
    uv: hasUv ? new Float32Array(vertices * 2) : null,
    index: new Uint32Array(indices),
  };
  const v = new THREE.Vector3();
  let vo = 0;
  let io = 0;
  for (const { geometry, matrix, material } of chunks) {
    const p = geometry.attributes.position!;
    const n = geometry.attributes.normal;
    const uv = geometry.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const flip = matrix.determinant() < 0;
    const e = material.emissive;
    const c = material.color;
    const peak = Math.max(c.r, c.g, c.b, 0.02);
    const glow = (Math.max(e.r, e.g, e.b) * material.emissiveIntensity) / peak;
    const tint = TINT_NAMES[material.name.replace(/\.\d+$/, '')] ?? 0;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(matrix).toArray(out.position, (vo + i) * 3);
      if (n) v.fromBufferAttribute(n as THREE.BufferAttribute, i).applyMatrix3(nm).normalize().toArray(out.normal, (vo + i) * 3);
      out.color.set([c.r, c.g, c.b], (vo + i) * 3);
      out.surf.set([material.roughness * 255, material.metalness * 255, Math.min(255, (glow / 8) * 255), material.opacity * 255], (vo + i) * 4);
      out.tint[vo + i] = tint;
      if (out.uv && uv) out.uv.set([uv.getX(i), uv.getY(i)], (vo + i) * 2);
    }
    const count = geometry.index?.count ?? p.count;
    for (let i = 0; i < count; i++) {
      const j = flip ? i - (i % 3) + (2 - (i % 3)) : i;
      out.index[io + i] = vo + (geometry.index ? geometry.index.getX(j) : j);
    }
    vo += p.count;
    io += count;
  }
  return out;
}

/** One piece of a merged geometry: a baked model placed somewhere. */
export interface Placed {
  baked: Baked;
  matrix?: THREE.Matrix4;
  bone?: number;
}

/** Joins baked models into one geometry, applying places and project colours. */
export function assemble(items: Placed[], tints: Tints = {}): THREE.BufferGeometry | null {
  let vertices = 0;
  let indices = 0;
  for (const { baked } of items) {
    vertices += baked.position.length / 3;
    indices += baked.index.length;
  }
  if (!vertices) return null;
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const color = new Float32Array(vertices * 3);
  const surf = new Uint8Array(vertices * 4);
  const bone = items.some((i) => i.bone !== undefined) ? new Float32Array(vertices) : null;
  const uv = items.some((i) => i.baked.uv) ? new Float32Array(vertices * 2) : null;
  const index = new Uint32Array(indices);
  const accent = new THREE.Color(tints.accent ?? '#f07818');
  const project = new THREE.Color(tints.project ?? '#7aa7ff');
  const table = [null, accent, project, project.clone().lerp(new THREE.Color('#1c1830'), 0.32), project.clone().lerp(new THREE.Color('#ffffff'), 0.45)];
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  let vo = 0;
  let io = 0;
  for (const { baked, matrix, bone: b } of items) {
    const count = baked.position.length / 3;
    if (matrix) {
      nm.getNormalMatrix(matrix);
      for (let i = 0; i < count; i++) {
        v.fromArray(baked.position, i * 3).applyMatrix4(matrix).toArray(position, (vo + i) * 3);
        v.fromArray(baked.normal, i * 3).applyMatrix3(nm).normalize().toArray(normal, (vo + i) * 3);
      }
    } else {
      position.set(baked.position, vo * 3);
      normal.set(baked.normal, vo * 3);
    }
    color.set(baked.color, vo * 3);
    surf.set(baked.surf, vo * 4);
    if (uv && baked.uv) uv.set(baked.uv, vo * 2);
    for (let i = 0; i < count; i++) {
      const t = table[baked.tint[i]!];
      if (t) t.toArray(color, (vo + i) * 3);
      if (bone) bone[vo + i] = b ?? 0;
    }
    const flip = matrix !== undefined && matrix.determinant() < 0;
    for (let i = 0; i < baked.index.length; i++) index[io + i] = vo + baked.index[flip ? i - (i % 3) + (2 - (i % 3)) : i]!;
    vo += count;
    io += baked.index.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true));
  if (bone) g.setAttribute('bone', new THREE.BufferAttribute(bone, 1));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

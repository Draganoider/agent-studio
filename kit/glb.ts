/** Reads the structure of a GLB file: just enough for the check, without drawing anything. */
import { readFileSync } from 'node:fs';

export type Vec3 = [number, number, number];

export interface GlbNode {
  name: string;
  parent: string | null;
  /** Origin of the node in the model's space. */
  origin: Vec3;
  min: Vec3;
  max: Vec3;
  triangles: number;
  materials: string[];
  extras: Record<string, unknown>;
}

export interface GlbMaterial {
  name: string;
  textured: boolean;
  alpha: number;
  glow: number;
  color: Vec3;
}

export interface Glb {
  bytes: number;
  nodes: GlbNode[];
  materials: GlbMaterial[];
  triangles: number;
  min: Vec3;
  max: Vec3;
  /** Middles of the squares of CELL metres that the model covers between ankle and head height. */
  footprint: [number, number][];
  /** The same for what lies lower than the ankles, such as a rug. */
  flat: [number, number][];
}

export const CELL = 0.1;
/** What lies flat on the floor or hangs above heads is in nobody's way. */
const LOW = 0.08;
const HIGH = 1.7;

type Matrix = number[];

const multiply = (a: Matrix, b: Matrix): Matrix => {
  const out: number[] = [];
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out.push(a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!);
  return out;
};

const apply = (m: Matrix, [x, y, z]: Vec3): Vec3 => [m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!];

interface RawNode {
  name?: string;
  mesh?: number;
  children?: number[];
  matrix?: Matrix;
  translation?: Vec3;
  rotation?: [number, number, number, number];
  scale?: Vec3;
  extras?: Record<string, unknown>;
}

function matrixOf(n: RawNode): Matrix {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

export function readGlb(path: string): Glb {
  const file = readFileSync(path);
  if (file.length < 20 || file.toString('latin1', 0, 4) !== 'glTF') throw new Error('this is not a GLB file');
  const length = file.readUInt32LE(12);
  const json = JSON.parse(file.toString('utf8', 20, 20 + length)) as {
    scene?: number;
    scenes?: { nodes?: number[] }[];
    nodes?: RawNode[];
    meshes?: { primitives: { attributes: Record<string, number>; indices?: number; material?: number }[] }[];
    accessors?: { count: number; componentType?: number; min?: number[]; max?: number[]; bufferView?: number; byteOffset?: number }[];
    bufferViews?: { byteOffset?: number; byteStride?: number }[];
    materials?: { name?: string; alphaMode?: string; emissiveFactor?: number[]; extensions?: Record<string, { emissiveStrength?: number }>; pbrMetallicRoughness?: { baseColorFactor?: number[]; baseColorTexture?: unknown } }[];
  };
  const bin = 20 + length + 8;
  const materials = (json.materials ?? []).map((m): GlbMaterial => {
    const c = m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1];
    return {
      name: m.name ?? '',
      textured: m.pbrMetallicRoughness?.baseColorTexture !== undefined,
      alpha: m.alphaMode && m.alphaMode !== 'OPAQUE' ? (c[3] ?? 1) : 1,
      glow: Math.max(...(m.emissiveFactor ?? [0])) * (m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1),
      color: [c[0]!, c[1]!, c[2]!],
    };
  });
  const nodes: GlbNode[] = [];
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  let total = 0;
  const covered = new Set<string>();
  const lying = new Set<string>();

  const cover = (a: Vec3, b: Vec3, c: Vec3) => {
    if (Math.min(a[1], b[1], c[1]) > HIGH) return;
    const steps = Math.min(60, Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(b[0] - c[0], b[2] - c[2]), Math.hypot(a[0] - c[0], a[2] - c[2])) / (CELL * 0.7)) || 1);
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps - i; j++) {
        const u = i / steps;
        const v = j / steps;
        const at = (k: 0 | 1 | 2) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v;
        if (at(1) <= HIGH) (at(1) >= LOW ? covered : lying).add(`${Math.floor(at(0) / CELL)},${Math.floor(at(2) / CELL)}`);
      }
    }
  };

  const points = (accessor: number): Vec3[] => {
    const a = json.accessors![accessor]!;
    const v = json.bufferViews![a.bufferView!]!;
    const at = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const step = v.byteStride ?? 12;
    return Array.from({ length: a.count }, (_, i) => [file.readFloatLE(at + i * step), file.readFloatLE(at + i * step + 4), file.readFloatLE(at + i * step + 8)] as Vec3);
  };

  const indices = (accessor: number): number[] => {
    const a = json.accessors![accessor]!;
    const at = bin + (json.bufferViews![a.bufferView!]!.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const read = a.componentType === 5125 ? (i: number) => file.readUInt32LE(at + i * 4) : a.componentType === 5123 ? (i: number) => file.readUInt16LE(at + i * 2) : (i: number) => file.readUInt8(at + i);
    return Array.from({ length: a.count }, (_, i) => read(i));
  };

  const visit = (index: number, parent: string | null, world: Matrix) => {
    const n = json.nodes![index]!;
    const m = multiply(world, matrixOf(n));
    const node: GlbNode = { name: n.name ?? '', parent, origin: [m[12]!, m[13]!, m[14]!], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], triangles: 0, materials: [], extras: n.extras ?? {} };
    for (const p of n.mesh === undefined ? [] : json.meshes![n.mesh]!.primitives) {
      node.triangles += json.accessors![p.indices ?? p.attributes.POSITION!]!.count / 3;
      if (p.material !== undefined) node.materials.push(materials[p.material]!.name);
      const world = points(p.attributes.POSITION!).map((point) => apply(m, point));
      const order = p.indices === undefined ? world.map((_, i) => i) : indices(p.indices);
      for (let i = 0; i + 2 < order.length; i += 3) cover(world[order[i]!]!, world[order[i + 1]!]!, world[order[i + 2]!]!);
      for (const w of world) {
        for (let i = 0; i < 3; i++) {
          node.min[i] = Math.min(node.min[i]!, w[i]!);
          node.max[i] = Math.max(node.max[i]!, w[i]!);
        }
      }
    }
    total += node.triangles;
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i]!, node.min[i]!);
      max[i] = Math.max(max[i]!, node.max[i]!);
    }
    nodes.push(node);
    for (const c of n.children ?? []) visit(c, node.name, m);
  };
  for (const r of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(r, null, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const middles = (squares: Set<string>) => [...squares].map((k) => k.split(',').map((n) => (Number(n) + 0.5) * CELL) as [number, number]);
  return { bytes: file.length, nodes, materials, triangles: total, min, max, footprint: middles(covered), flat: middles(lying) };
}

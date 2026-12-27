/** The slab a room stands on: side, patterned top and glowing edge. */
import * as THREE from 'three';
import { PLATFORM_HEIGHT, rounded, type Point } from '../../../shared/hex.ts';
import { floorMaterial, matte, type FloorStyle, type MatteMaterial } from './materials.ts';

export interface PlatformParts {
  slab: THREE.Mesh;
  top: THREE.Mesh;
  rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
}

/** Joins closed loops with the same number of points into a band. */
function band(loops: { points: Point[]; y: number }[]): { position: number[]; index: number[] } {
  const n = loops[0]!.points.length;
  const position: number[] = [];
  const index: number[] = [];
  for (const l of loops) for (const [x, z] of l.points) position.push(x, l.y, z);
  for (let k = 0; k < loops.length - 1; k++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = k * n + i;
      const b = k * n + j;
      index.push(a, a + n, b, b, a + n, b + n);
    }
  }
  return { position, index };
}

export function buildPlatform(poly: Point[], floor: FloorStyle, side: string, own: (m: MatteMaterial) => MatteMaterial, height = PLATFORM_HEIGHT, corner = 0.55): PlatformParts {
  const line = corner > 0 ? rounded(poly, corner, 6) : poly;
  const n = line.length;
  const inwards = line.map((_, i) => {
    const a = line[(i + n - 1) % n]!;
    const b = line[(i + 1) % n]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l] as Point;
  });
  const loop = (d: number) => line.map(([x, z], i) => [x + inwards[i]![0] * d, z + inwards[i]![1] * d] as Point);

  const s = band([
    { points: loop(-0.1), y: 0 },
    { points: loop(-0.04), y: height * 0.45 },
    { points: loop(0), y: height - 0.05 },
    { points: loop(0.05), y: height },
  ]);
  const count = s.position.length / 3;
  const c = new THREE.Color(side);
  const slabGeometry = new THREE.BufferGeometry();
  slabGeometry.setAttribute('position', new THREE.Float32BufferAttribute(s.position, 3));
  slabGeometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3));
  slabGeometry.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(Array.from({ length: count }, () => [200, 0, 0, 255]).flat()), 4, true));
  slabGeometry.setIndex(s.index);
  slabGeometry.computeVertexNormals();
  const slab = new THREE.Mesh(slabGeometry, own(matte()));
  slab.castShadow = slab.receiveShadow = true;

  // The top keeps its distance to the edge, so that patterns can draw a border.
  const steps = [0.05, 0.35, 0.9];
  const f = band(steps.map((d) => ({ points: loop(d), y: height })));
  const edge = steps.flatMap((d) => Array<number>(n).fill(d));
  const inner = loop(steps.at(-1)!);
  const base = (steps.length - 1) * n;
  for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(inner.map(([x, z]) => new THREE.Vector2(x, z)), []) as [number, number, number][]) {
    const [p, q, r] = [inner[a]!, inner[b]!, inner[d]!];
    const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]);
    if (up > 0) f.index.push(base + a, base + b, base + d);
    else f.index.push(base + a, base + d, base + b);
  }
  const topGeometry = new THREE.BufferGeometry();
  topGeometry.setAttribute('position', new THREE.Float32BufferAttribute(f.position, 3));
  topGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(f.position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  topGeometry.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  topGeometry.setIndex(f.index);
  const top = new THREE.Mesh(topGeometry, own(floorMaterial(floor)));
  top.receiveShadow = true;

  const r = band([
    { points: loop(-0.035), y: height - 0.075 },
    { points: loop(-0.055), y: height - 0.03 },
    { points: loop(-0.02), y: height + 0.022 },
    { points: loop(0.05), y: height + 0.03 },
    { points: loop(0.09), y: height + 0.002 },
  ]);
  const rimGeometry = new THREE.BufferGeometry();
  rimGeometry.setAttribute('position', new THREE.Float32BufferAttribute(r.position, 3));
  rimGeometry.setIndex(r.index);
  const rim = new THREE.Mesh(rimGeometry, new THREE.MeshBasicMaterial());
  return { slab, top, rim };
}

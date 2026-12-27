/** White sheets over the furniture of a room that has been quiet for a week. */
import * as THREE from 'three';

/** Cloth over a box: a soft top and sides with folds that widen towards the floor. */
function sheet(box: THREE.Box3, seed: number): THREE.BufferGeometry {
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
      const y = r < 3 ? h - [0, 0.012, 0.05][r]! + Math.sin(a * 3 + seed + r) * 0.012 : h - 0.12 - (h - 0.16) * down + Math.sin(a * 7 + seed) * 0.03 * down;
      pos.push(cx + c * k * w * wide + c * fold, y, cz + s * k * d * wide + s * fold);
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

export function sheetsOver(covers: { matrix: THREE.Matrix4; box: THREE.Box3 }[]): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  covers.forEach(({ matrix, box }, k) => {
    const g = sheet(box, k).applyMatrix4(matrix);
    const first = position.length / 3;
    for (const x of g.attributes.position!.array) position.push(x);
    for (const x of g.attributes.normal!.array) normal.push(x);
    for (const i of g.index!.array) index.push(first + i);
    g.dispose();
  });
  const count = position.length / 3;
  const surf = new Uint8Array(count * 4);
  for (let k = 0; k < count; k++) surf.set([240, 0, 0, 255], k * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(0.78), 3));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true));
  g.setIndex(index);
  return g;
}

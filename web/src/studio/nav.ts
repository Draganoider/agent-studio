/**
 * Finds ways through the hall: along the carpets, around furniture, never across another project. Whoever
 * stays in a room stays on its platform.
 */
import { cellAt, cellCenter, edgeDistance, insidePolygon, SPACING, type Point } from '../../../shared/hex.ts';
import { insideRect, type Obstacle } from '../core/obstacles.ts';

const STEP = 0.4;
/** What a step past something in a crowded room costs, and one right through it. */
const TIGHT = 4;
const THROUGH = 30;
/** What a step along the edge of a platform costs, so that nobody walks with one foot in the air. */
const EDGE = 2.5;

export interface Area {
  id: string;
  outline: Point[];
  height: number;
  obstacles: Obstacle[];
}

export class Nav {
  private size = 0;
  private half = 0;
  /** 0 = hall floor, otherwise the area's number. */
  private zone = new Uint8Array(0);
  /** 0 = free, 1 = too close to something, 2 = something stands here. */
  private blocked = new Uint8Array(0);
  private carpet = new Uint8Array(0);
  /** 1 = on a platform, but close to its edge. */
  private edge = new Uint8Array(0);
  private numbers = new Map<string, number>();
  private areas: Area[] = [];
  private g = new Float32Array(0);
  private from = new Int32Array(0);
  private stamp = new Uint32Array(0);
  private run = 0;

  build(half: number, areas: Area[], outer: (x: number, z: number) => boolean, hallObstacles: Obstacle[]) {
    this.half = half;
    this.size = Math.ceil((half * 2) / STEP);
    const n = this.size * this.size;
    this.zone = new Uint8Array(n);
    this.blocked = new Uint8Array(n);
    this.carpet = new Uint8Array(n);
    this.edge = new Uint8Array(n);
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.stamp = new Uint32Array(n);
    this.areas = areas;
    this.numbers = new Map(areas.map((a, i) => [a.id, i + 1]));
    for (let j = 0; j < this.size; j++) {
      for (let i = 0; i < this.size; i++) {
        const [x, z] = this.point(i, j);
        const k = j * this.size + i;
        if (!outer(x, z)) {
          this.blocked[k] = 1;
          continue;
        }
        this.carpet[k] = carpetDistance(x, z) < 0.75 ? 1 : 0;
        if (hallObstacles.some((o) => insideRect(x, z, o, 0.3))) this.blocked[k] = 1;
      }
    }
    areas.forEach((a, index) => {
      const xs = a.outline.map((p) => p[0]);
      const zs = a.outline.map((p) => p[1]);
      const [i0, j0] = this.cell(Math.min(...xs), Math.min(...zs));
      const [i1, j1] = this.cell(Math.max(...xs), Math.max(...zs));
      for (let j = Math.max(0, j0); j <= Math.min(this.size - 1, j1); j++) {
        for (let i = Math.max(0, i0); i <= Math.min(this.size - 1, i1); i++) {
          const [x, z] = this.point(i, j);
          if (!insidePolygon(x, z, a.outline)) continue;
          const k = j * this.size + i;
          this.zone[k] = index + 1;
          this.edge[k] = edgeDistance(x, z, a.outline) < 0.4 ? 1 : 0;
          this.blocked[k] = a.obstacles.reduce((b, o) => (b === 2 || insideRect(x, z, o, 0) ? 2 : insideRect(x, z, o, 0.24) ? 1 : b), 0);
        }
      }
    });
  }

  private point(i: number, j: number): Point {
    return [-this.half + (i + 0.5) * STEP, -this.half + (j + 0.5) * STEP];
  }
  private cell(x: number, z: number): [number, number] {
    return [Math.floor((x + this.half) / STEP), Math.floor((z + this.half) / STEP)];
  }

  areaAt(x: number, z: number): string | null {
    const [i, j] = this.cell(x, z);
    if (i < 0 || j < 0 || i >= this.size || j >= this.size) return null;
    const a = this.zone[j * this.size + i]!;
    return a ? this.areas[a - 1]!.id : null;
  }

  /** Height of the floor, with a soft step at platform edges. */
  height(x: number, z: number): number {
    const u = (x + this.half) / STEP - 0.5;
    const v = (z + this.half) / STEP - 0.5;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const h = (a: number, b: number) => {
      if (a < 0 || b < 0 || a >= this.size || b >= this.size) return 0;
      const k = this.zone[b * this.size + a]!;
      return k ? this.areas[k - 1]!.height : 0;
    };
    const s = (t: number) => t * t * (3 - 2 * t);
    const fu = s(u - i);
    const fv = s(v - j);
    return (h(i, j) * (1 - fu) + h(i + 1, j) * fu) * (1 - fv) + (h(i, j + 1) * (1 - fu) + h(i + 1, j + 1) * fu) * fv;
  }

  private nearestFree(x: number, z: number, allowed: (zone: number) => boolean): number {
    const [ci, cj] = this.cell(x, z);
    for (let r = 0; r < 12; r++) {
      let best = -1;
      let bestD = Infinity;
      for (let j = cj - r; j <= cj + r; j++) {
        for (let i = ci - r; i <= ci + r; i++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= this.size || j >= this.size) continue;
          const k = j * this.size + i;
          if (this.blocked[k] || !allowed(this.zone[k]!)) continue;
          const [px, pz] = this.point(i, j);
          const d = Math.hypot(px - x, pz - z);
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** A way from a to b as points, without a and ending at b. */
  path(a: Point, b: Point): Point[] {
    const za = this.numbers.get(this.areaAt(...a) ?? '') ?? 0;
    const zb = this.numbers.get(this.areaAt(...b) ?? '') ?? 0;
    // Within a room nobody steps down into the hall to get around the furniture: they squeeze past it instead.
    const stays = za > 0 && za === zb;
    const allowed = stays ? (z: number) => z === za : (z: number) => z === 0 || z === za || z === zb;
    const start = this.nearestFree(a[0], a[1], allowed);
    const goal = this.nearestFree(b[0], b[1], allowed);
    if (start < 0 || goal < 0) return [b];
    const cells = this.search(start, goal, allowed, stays, false) ?? (stays ? this.search(start, goal, allowed, stays, true) : null);
    if (!cells) return [b];
    if (!stays) return smooth(this.keepRight(cells), b, 3);
    // Round corners as generously as the platform allows, but never over its edge.
    const { outline } = this.areas[za - 1]!;
    const crossed = cells.filter((p) => this.stands(p)).length;
    for (const every of [3, 2]) {
      const way = smooth(cells, b, every);
      const steps = along(way);
      if (steps.every((p) => insidePolygon(...p, outline)) && (crossed || !steps.some((p) => this.stands(p) && Math.hypot(p[0] - b[0], p[1] - b[1]) > 0.9))) return way;
    }
    return smooth(cells, b, 1);
  }

  /** Whether furniture stands at a point. */
  private stands(p: Point): boolean {
    const [i, j] = this.cell(...p);
    return this.blocked[j * this.size + i] === 2;
  }

  /** The cheapest way over the grid. With `squeeze` it may also brush past furniture, or go through as a last resort. */
  private search(start: number, goal: number, allowed: (zone: number) => boolean, stays: boolean, squeeze: boolean): Point[] | null {
    const n = this.size;
    const gi = goal % n;
    const gj = Math.floor(goal / n);
    const far = (k: number) => {
      const dx = Math.abs((k % n) - gi);
      const dy = Math.abs(Math.floor(k / n) - gj);
      return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
    };
    this.run++;
    const heap = new Heap();
    this.g[start] = 0;
    this.stamp[start] = this.run;
    this.from[start] = -1;
    heap.push(start, far(start));
    const closed = new Uint8Array(n * n);
    while (heap.size) {
      const k = heap.pop();
      if (k === goal) break;
      if (closed[k]) continue;
      closed[k] = 1;
      const i = k % n;
      const j = Math.floor(k / n);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const x = i + di;
          const y = j + dj;
          if (x < 0 || y < 0 || x >= n || y >= n) continue;
          const m = y * n + x;
          if ((this.blocked[m] && !squeeze) || closed[m] || !allowed(this.zone[m]!)) continue;
          // Do not squeeze diagonally between two corners.
          if (di && dj && !squeeze && (this.blocked[j * n + x] || this.blocked[y * n + i])) continue;
          const floor = this.blocked[m] === 2 ? THROUGH : this.blocked[m] ? TIGHT : stays && this.edge[m] ? EDGE : this.zone[m] || this.carpet[m] ? 1 : 1.7;
          const g = this.g[k]! + (di && dj ? 1.414 : 1) * floor;
          if (this.stamp[m] === this.run && g >= this.g[m]!) continue;
          this.stamp[m] = this.run;
          this.g[m] = g;
          this.from[m] = k;
          heap.push(m, g + far(m));
        }
      }
    }
    if (this.stamp[goal] !== this.run) return null;
    const cells: Point[] = [];
    for (let k = goal; k >= 0; k = this.from[k]!) cells.push(this.point(k % n, Math.floor(k / n)));
    return cells.reverse();
  }

  /** People who meet in a walkway pass each other on the right. */
  private keepRight(cells: Point[]): Point[] {
    const n = cells.length;
    return cells.map((p, i) => {
      const a = cells[Math.max(0, i - 3)]!;
      const b = cells[Math.min(n - 1, i + 3)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const k = 0.34 * Math.min(1, Math.min(i, n - 1 - i) / 5);
      const q: Point = [p[0] - ((b[1] - a[1]) / l) * k, p[1] + ((b[0] - a[0]) / l) * k];
      const at = (o: Point) => {
        const [ci, cj] = this.cell(...o);
        return cj * this.size + ci;
      };
      return this.zone[at(p)] || this.zone[at(q)] || this.blocked[at(q)] ? p : q;
    });
  }
}

/** Metres to the middle of the nearest carpet: the borders between cells, and the lounge's ring. */
function carpetDistance(x: number, z: number): number {
  const [cx, cz] = cellCenter(cellAt(x, z));
  const px = Math.abs(x - cx);
  const pz = Math.abs(z - cz);
  return SPACING / 2 - Math.max(px, px * 0.5 + pz * 0.8660254);
}

/** Points along a way, a small step apart. */
function along(way: Point[]): Point[] {
  return way.flatMap((p, i) => {
    const a = way[i - 1] ?? p;
    const n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / (STEP / 4)));
    return Array.from({ length: n }, (_, k): Point => [a[0] + ((p[0] - a[0]) * (k + 1)) / n, a[1] + ((p[1] - a[1]) * (k + 1)) / n]);
  });
}

/** Rounds the corners of a grid path. The more cells it leaves out, the rounder they get. */
function smooth(cells: Point[], end: Point, every: number): Point[] {
  let pts = cells.filter((_, i) => i % every === 0 || i === cells.length - 1);
  pts.push(end);
  for (let k = 0; k < 2; k++) {
    const out: Point[] = [pts[0]!];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(pts.at(-1)!);
    pts = out;
  }
  return pts;
}

class Heap {
  private items: number[] = [];
  private keys: number[] = [];
  get size() {
    return this.items.length;
  }
  push(item: number, key: number) {
    let i = this.items.length;
    this.items.push(item);
    this.keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p]! <= key) break;
      this.items[i] = this.items[p]!;
      this.keys[i] = this.keys[p]!;
      i = p;
    }
    this.items[i] = item;
    this.keys[i] = key;
  }
  pop(): number {
    const top = this.items[0]!;
    const item = this.items.pop()!;
    const key = this.keys.pop()!;
    const n = this.items.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && this.keys[c + 1]! < this.keys[c]!) c++;
        if (this.keys[c]! >= key) break;
        this.items[i] = this.items[c]!;
        this.keys[i] = this.keys[c]!;
        i = c;
      }
      this.items[i] = item;
      this.keys[i] = key;
    }
    return top;
  }
}

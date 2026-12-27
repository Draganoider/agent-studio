/**
 * The honeycomb. Cells are pointy-top hexagons in axial coordinates (q, r); the lounge is (0, 0).
 * World coordinates: x = right, z = towards the front door.
 */
export type Cell = [q: number, r: number];
export type Point = [x: number, z: number];

/** Distance between the middles of two neighbouring cells. */
export const SPACING = 13.8;
/** From the middle of a platform to the middle of its side. */
export const APOTHEM = 5.7;
export const PLATFORM_HEIGHT = 0.3;

/** The six neighbours, starting in the east and going counter-clockwise seen from above. */
export const DIRECTIONS: Cell[] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

export const cellKey = (c: Cell) => `${c[0]},${c[1]}`;
export const sameCell = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
export const add = (a: Cell, b: Cell): Cell => [a[0] + b[0], a[1] + b[1]];
export const neighbours = (c: Cell) => DIRECTIONS.map((d) => add(c, d));

export function cellCenter([q, r]: Cell): Point {
  return [SPACING * (q + r / 2), SPACING * (Math.sqrt(3) / 2) * r];
}

export function ringOf([q, r]: Cell): number {
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}

/** All cells of one ring, clockwise from the east. */
export function ringCells(ring: number): Cell[] {
  if (ring === 0) return [[0, 0]];
  const out: Cell[] = [];
  let c: Cell = [ring, 0];
  for (const side of [5, 4, 3, 2, 1, 0]) {
    // From the east corner going down (south-west) first.
    const d = DIRECTIONS[(side + 5) % 6]!;
    for (let i = 0; i < ring; i++) {
      out.push(c);
      c = add(c, d);
    }
  }
  return out;
}

export function cellAt(x: number, z: number): Cell {
  const r = z / (SPACING * (Math.sqrt(3) / 2));
  const q = x / SPACING - r / 2;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const s = -q - r;
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
}

export function connected(cells: Cell[]): boolean {
  if (!cells.length) return false;
  const left = new Set(cells.map(cellKey));
  const stack = [cells[0]!];
  left.delete(cellKey(cells[0]!));
  while (stack.length) {
    for (const n of neighbours(stack.pop()!)) {
      if (left.delete(cellKey(n))) stack.push(n);
    }
  }
  return left.size === 0;
}

/** Corner i of a hexagon with the given apothem, i = 0 is south-east, going clockwise on screen. */
function corner(center: Point, i: number, apothem: number): Point {
  const R = apothem / Math.cos(Math.PI / 6);
  const a = Math.PI / 6 + (i * Math.PI) / 3;
  return [center[0] + R * Math.cos(a), center[1] + R * Math.sin(a)];
}

/**
 * The outline of the platform that covers these cells, as a closed polygon. The cells' hexagons are
 * joined first and then pulled in, so the gaps between joined cells are filled.
 */
export function outline(cells: Cell[], apothem = APOTHEM): Point[] {
  const mine = new Set(cells.map(cellKey));
  const half = SPACING / 2;
  const next = new Map<string, { to: Point; key: string }>();
  const key = (p: Point) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;
  let first = '';
  const start = new Map<string, Point>();
  for (const c of cells) {
    const m = cellCenter(c);
    for (let i = 0; i < 6; i++) {
      // The side from corner i to i + 1 looks in the direction of 60° * (i + 1), clockwise on screen.
      const a = ((i + 1) * Math.PI) / 3;
      const n = cellAt(m[0] + Math.cos(a) * SPACING, m[1] + Math.sin(a) * SPACING);
      if (mine.has(cellKey(n))) continue;
      const from = corner(m, i, half);
      const to = corner(m, i + 1, half);
      next.set(key(from), { to, key: key(to) });
      start.set(key(from), from);
      if (!first) first = key(from);
    }
  }
  const loop: Point[] = [];
  let k = first;
  do {
    loop.push(start.get(k)!);
    k = next.get(k)!.key;
  } while (k !== first && loop.length < 100);
  return inset(loop, half - apothem);
}

/** Moves every side of a clockwise-on-screen polygon inwards by d. */
export function inset(poly: Point[], d: number): Point[] {
  const n = poly.length;
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = poly[(i + n - 1) % n]!;
    const b = poly[i]!;
    const c = poly[(i + 1) % n]!;
    const u1 = unit(b[0] - a[0], b[1] - a[1]);
    const u2 = unit(c[0] - b[0], c[1] - b[1]);
    // Inward normals: x right, z down, polygon runs clockwise on screen.
    const n1: Point = [-u1[1], u1[0]];
    const n2: Point = [-u2[1], u2[0]];
    const k = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
    out.push([b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k]);
  }
  return out;
}

function unit(x: number, y: number): Point {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}

/** Rounds the corners of a polygon. */
export function rounded(poly: Point[], radius: number, steps = 5): Point[] {
  const out: Point[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[(i + n - 1) % n]!;
    const b = poly[i]!;
    const c = poly[(i + 1) % n]!;
    const u = unit(a[0] - b[0], a[1] - b[1]);
    const v = unit(c[0] - b[0], c[1] - b[1]);
    const p: Point = [b[0] + u[0] * radius, b[1] + u[1] * radius];
    const q: Point = [b[0] + v[0] * radius, b[1] + v[1] * radius];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const w0 = (1 - t) * (1 - t);
      const w1 = 2 * t * (1 - t);
      const w2 = t * t;
      out.push([p[0] * w0 + b[0] * w1 + q[0] * w2, p[1] * w0 + b[1] * w1 + q[1] * w2]);
    }
  }
  return out;
}

export function insidePolygon(x: number, z: number, poly: Point[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]!;
    const [xj, zj] = poly[j]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

/** Distance from a point to the nearest side of a polygon, never negative. */
export function edgeDistance(x: number, z: number, poly: Point[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j]!;
    const [bx, bz] = poly[i]!;
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

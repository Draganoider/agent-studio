/** Finding a spot in the honeycomb for a room. Used by the page and by the background process. */
import { cellCenter, cellKey, connected, neighbours, ringCells, ringOf, type Cell } from './hex.ts';
import { LOUNGE, MEETING, VISITORS } from './types.ts';

export const RESERVED = new Set([LOUNGE, MEETING, VISITORS].map(cellKey));

/** The honeycomb ends here. */
export const MAX_RINGS = 6;

interface Placed {
  id: string;
  status: string;
  cells: Cell[];
}

/** Cells nobody uses, leaving out one project's own. */
export function freeCells(rooms: Placed[], rings: number, except?: string): Set<string> {
  const used = new Set(rooms.filter((p) => p.id !== except && p.status !== 'archived').flatMap((p) => p.cells.map(cellKey)));
  const out = new Set<string>();
  for (let r = 1; r <= rings; r++) for (const c of ringCells(r)) if (!used.has(cellKey(c)) && !RESERVED.has(cellKey(c))) out.add(cellKey(c));
  return out;
}

const parse = (k: string) => k.split(',').map(Number) as Cell;

/** All ways to put a room of this size on free cells that include `start`. */
export function shapes(start: Cell, size: number, free: Set<string>): Cell[][] {
  if (!free.has(cellKey(start))) return [];
  let list: Cell[][] = [[start]];
  for (let n = 1; n < size; n++) {
    const next = new Map<string, Cell[]>();
    for (const s of list) {
      for (const c of s) {
        for (const m of neighbours(c)) {
          if (!free.has(cellKey(m)) || s.some((x) => cellKey(x) === cellKey(m))) continue;
          const shape = [...s, m];
          next.set(shape.map(cellKey).sort().join('|'), shape);
        }
      }
    }
    list = [...next.values()];
  }
  // Compact shapes first: a triangle looks better than a row.
  const spread = (s: Cell[]) => s.flatMap((a) => s.map((b) => Math.hypot(cellCenter(a)[0] - cellCenter(b)[0], cellCenter(a)[1] - cellCenter(b)[1]))).reduce((x, y) => x + y, 0);
  return list.filter(connected).sort((a, b) => spread(a) - spread(b));
}

/** The best place for a room of this size: as near to the lounge as possible. */
export function suggest(size: number, free: Set<string>, near?: Cell[]): Cell[] | null {
  let best: Cell[] | null = null;
  let score = Infinity;
  for (const k of free) {
    for (const s of shapes(parse(k), size, free)) {
      const keep = near ? near.filter((c) => s.some((x) => cellKey(x) === cellKey(c))).length : 0;
      const v = s.reduce((x, c) => x + ringOf(c) + Math.abs(cellCenter(c)[0]) * 0.001, 0) - keep * 100;
      if (v < score) {
        score = v;
        best = s;
      }
    }
  }
  return best;
}

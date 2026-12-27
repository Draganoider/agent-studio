/** Both maps are the same flat honeycomb: small in the corner, or big with everything you can change. */
import { cellCenter, cellKey, connected, neighbours, outline, ringCells, ringOf, SPACING, type Cell, type Point } from '../../../shared/hex.ts';
import { LOUNGE, MEETING, VISITORS, type ProjectState } from '../../../shared/types.ts';
import { svg } from './words.ts';

export const RESERVED = new Set([LOUNGE, MEETING, VISITORS].map(cellKey));

export interface MapRoom {
  project: ProjectState;
  busy: number;
  resting: number;
}

const path = (poly: Point[]) => 'M' + poly.map(([x, z]) => `${x.toFixed(2)} ${z.toFixed(2)}`).join('L') + 'Z';

export interface HoneycombOptions {
  rooms: MapRoom[];
  rings: number;
  names: boolean;
  /** Ids that match the search, or null for all. */
  match?: Set<string> | null;
  selected?: string | null;
  /** Cells that can be picked, when a room is being placed. */
  pick?: { free: Set<string>; chosen: Cell[]; onPick: (c: Cell) => void } | null;
  onRoom?: (id: string) => void;
}

/** Splits a name into at most two lines. */
function lines(name: string, limit: number): string[] {
  if (name.length <= limit) return [name];
  const words = name.split(/[\s-]+/);
  let a = words.shift() ?? '';
  while (words.length && (a + ' ' + words[0]).length <= limit) a += ' ' + words.shift();
  let b = words.join(' ');
  if (a.length > limit + 3) a = a.slice(0, limit + 2) + '…';
  if (b.length > limit + 3) b = b.slice(0, limit + 2) + '…';
  return b ? [a, b] : [a];
}

export function honeycomb(o: HoneycombOptions): SVGElement {
  const half = SPACING * (o.rings + 0.62);
  const root = svg('svg', { viewBox: `${-half} ${-half * 0.93} ${half * 2} ${half * 1.86}`, class: 'comb' });
  const used = new Set(o.rooms.filter((r) => r.project.status !== 'archived').flatMap((r) => r.project.cells.map(cellKey)));
  for (let r = 1; r <= o.rings; r++) {
    for (const c of ringCells(r)) {
      const k = cellKey(c);
      if (used.has(k) || RESERVED.has(k)) continue;
      const open = o.pick?.free.has(k);
      root.append(svg('path', { d: path(outline([c], 5.4)), class: open ? 'cell open' : 'cell', onclick: open ? () => o.pick!.onPick(c) : undefined }));
    }
  }
  const place = (c: Cell, name: string) => {
    const [x, z] = cellCenter(c);
    root.append(
      name === 'Lounge' ? svg('circle', { cx: 0, cy: 0, r: 5.6, class: 'cell place' }) : svg('path', { d: path(outline([c], 5.4)), class: 'cell place' }),
    );
    if (o.names) root.append(svg('text', { x, y: z + 0.5, class: 'place' }, name));
  };
  place(LOUNGE, 'Lounge');
  place(MEETING, 'Meeting');
  place(VISITORS, 'Visitors');
  for (const { project: p, busy, resting } of o.rooms) {
    if (p.status === 'archived') continue;
    const off = o.match ? !o.match.has(p.id) : false;
    const g = svg('g', { class: `room ${p.status}${busy ? ' busy' : ''}${off ? ' off' : ''}${o.selected === p.id ? ' selected' : ''}${o.pick ? ' still' : ''}`, style: `--c:${p.color}`, onclick: o.pick ? undefined : () => o.onRoom?.(p.id) });
    g.append(svg('path', { d: path(outline(p.cells)) }));
    if (o.names) {
      // Two spots side by side have their middle inside the room; any other shape uses its first spot.
      const wide = p.cells.length === 2 && p.cells[0]![1] === p.cells[1]![1];
      const centers = (wide ? p.cells : p.cells.slice(0, 1)).map(cellCenter);
      const x = centers.reduce((s, c) => s + c[0], 0) / centers.length;
      const z = centers.reduce((s, c) => s + c[1], 0) / centers.length;
      const words = lines(p.name, wide ? 16 : 10);
      const top = z - (words.length - 1) * 0.85 - 0.25;
      words.forEach((w, i) => g.append(svg('text', { x, y: top + i * 1.9 }, w)));
      const status = p.status === 'quiet' ? 'quiet' : busy ? `${busy} working` : resting ? `${resting} resting` : 'nobody in';
      g.append(svg('text', { x, y: top + words.length * 1.9 + 0.1, class: 'status' }, status));
      if (p.pinned) g.append(svg('circle', { cx: x, cy: top - 2.7, r: 0.5, class: 'pin' }));
    }
    root.append(g);
  }
  if (o.pick?.chosen.length) root.append(svg('path', { d: path(outline(o.pick.chosen)), class: 'chosen' }));
  return root;
}

/** Cells nobody uses, leaving out one project's own. */
export function freeCells(rooms: ProjectState[], rings: number, except?: string): Set<string> {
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

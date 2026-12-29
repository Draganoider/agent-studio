/** Both maps are the same flat honeycomb: small in the corner, or big with everything you can change. */
import { cellCenter, cellKey, outline, ringCells, SPACING, type Cell, type Point } from '../../../shared/hex.ts';
import { RESERVED } from '../../../shared/place.ts';
import { LOUNGE, MEETING, VISITORS, type ProjectState } from '../../../shared/types.ts';
import { svg } from './words.ts';

export interface MapRoom {
  project: ProjectState;
  busy: number;
  resting: number;
  /** Left out of the hall by the filter. Its spot is still taken. */
  hidden: boolean;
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
  pick?: { free: Set<string>; chosen: Cell[]; name: string; onPick: (c: Cell) => void } | null;
  onRoom?: (id: string) => void;
}

/** Where the name of a room goes: the middle of two spots side by side, or the first spot of any other shape. */
function middle(cells: Cell[]): { x: number; z: number; wide: boolean } {
  const wide = cells.length === 2 && cells[0]![1] === cells[1]![1];
  const centers = (wide ? cells : cells.slice(0, 1)).map(cellCenter);
  return { x: centers.reduce((s, c) => s + c[0], 0) / centers.length, z: centers.reduce((s, c) => s + c[1], 0) / centers.length, wide };
}

/** Splits a name into at most two lines. */
function lines(name: string, limit: number): string[] {
  if (name.length <= limit) return [name];
  const words = name.split(/[\s-]+/);
  let a = words.shift() ?? '';
  while (words.length && (a + ' ' + words[0]).length <= limit) a += ' ' + words.shift();
  let b = words.join(' ');
  if (a.length > limit + 2) a = a.slice(0, limit) + '…';
  if (b.length > limit + 2) b = b.slice(0, limit).trimEnd() + '…';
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
      root.append(svg('path', { d: path(outline([c], 5.4)), key: k, class: open ? 'cell open' : 'cell', onclick: open ? () => o.pick!.onPick(c) : undefined }));
    }
  }
  // The small map is a button itself, which opens the big one.
  const go = (id: string) => (e: Event) => {
    e.stopPropagation();
    o.onRoom?.(id);
  };
  const place = (c: Cell, name: string) => {
    const [x, z] = cellCenter(c);
    const id = name.toLowerCase();
    const look = { key: id, class: `cell place${o.selected === id ? ' selected' : ''}`, onclick: o.pick ? undefined : go(id) };
    root.append(name === 'Lounge' ? svg('circle', { cx: 0, cy: 0, r: 5.6, ...look }) : svg('path', { d: path(outline([c], 5.4)), ...look }));
    if (o.names) root.append(svg('text', { x, y: z + 0.5, key: `${id}-name`, class: 'place' }, name));
  };
  place(LOUNGE, 'Lounge');
  place(MEETING, 'Meeting');
  place(VISITORS, 'Visitors');
  for (const { project: p, busy, resting, hidden } of o.rooms) {
    if (p.status === 'archived') continue;
    const off = o.match ? !o.match.has(p.id) : false;
    const g = svg('g', { key: `room-${p.id}`, class: `room ${p.status}${busy ? ' busy' : ''}${off ? ' off' : ''}${hidden ? ' hidden' : ''}${o.selected === p.id ? ' selected' : ''}${o.pick ? ' still' : ''}`, style: `--c:${p.color}`, onclick: o.pick || hidden ? undefined : go(p.id) });
    g.append(svg('path', { d: path(outline(p.cells)) }));
    if (o.names) {
      const { x, z, wide } = middle(p.cells);
      const words = lines(p.name, wide ? 16 : 10);
      const top = z - (words.length - 1) * 0.85 - 0.25;
      words.forEach((w, i) => g.append(svg('text', { x, y: top + i * 1.9 }, w)));
      const parts = [busy && `${busy} working`, resting && `${resting} resting`].filter(Boolean);
      const status = hidden ? ['not shown'] : p.status === 'quiet' ? ['quiet'] : !parts.length ? ['nobody in'] : wide ? [parts.join(', ')] : parts;
      status.forEach((t, i) => g.append(svg('text', { x, y: top + words.length * 1.9 + 0.1 + i * 1.55, class: 'status' }, String(t))));
      if (p.pinned) g.append(svg('g', { class: 'pin', transform: `translate(${x} ${top - 2.75}) rotate(28)` }, svg('path', { d: 'M-0.62 -0.95h1.24l-0.18 0.85l0.42 0.45h-1.72l0.42 -0.45zM-0.11 0.35h0.22l-0.11 1z' })));
    }
    root.append(g);
  }
  if (o.pick?.chosen.length) {
    const { x, z, wide } = middle(o.pick.chosen);
    const words = lines(o.pick.name, wide ? 16 : 10);
    root.append(svg('g', { key: 'chosen', class: 'chosen' }, svg('path', { d: path(outline(o.pick.chosen)) }), ...words.map((w, i) => svg('text', { x, y: z + 0.6 + (i - (words.length - 1) / 2) * 1.9 }, w))));
  }
  return root;
}

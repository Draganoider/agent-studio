import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { readGlb } from '../kit/glb.ts';
import { cellCenter, insidePolygon, outline, type Cell, type Point } from '../shared/hex.ts';
import { PLANS, SIZE_PLANS, type Place, type RoomFile } from '../shared/theme.ts';
import { blockOf, type Obstacle } from '../web/src/core/obstacles.ts';
import { Nav } from '../web/src/studio/nav.ts';

const rooms = join(import.meta.dirname, '..', 'rooms');

/** A room as the page builds it: what stands in the way, and the places agents walk between. */
function room(id: string, cells: Cell[]) {
  const theme = JSON.parse(readFileSync(join(rooms, id, 'room.json'), 'utf8')) as RoomFile;
  const obstacles: Obstacle[] = [];
  const places: Point[] = [];
  cells.forEach((cell, i) => {
    const [ox, oz] = cellCenter(cell);
    const plan = SIZE_PLANS[String(cells.length) as '1'][i]!;
    const p = PLANS[plan];
    const beside = (o: Place, x: number, z: number): Point => {
      const r = (o.rot * Math.PI) / 180;
      return [ox + o.at[0] + x * Math.cos(r) + z * Math.sin(r), oz + o.at[1] - x * Math.sin(r) + z * Math.cos(r)];
    };
    const add = (name: string, o: Place) => {
      const { min, max } = readGlb(join(rooms, id, 'models', `${name}.glb`));
      if (max[1]! > 0.25) obstacles.push(blockOf({ x: ox + o.at[0], z: oz + o.at[1], rot: (o.rot * Math.PI) / 180, scale: o.scale ?? 1 }, { bounds: { min: { x: min[0]!, z: min[2]! }, max: { x: max[0]!, z: max[2]! } } }));
    };
    for (const d of p.desks) {
      add('desk', d);
      const [x, z] = beside(d, 0, 0.8);
      obstacles.push({ x, z, w: 0.3, d: 0.3, rot: 0 });
      places.push([x, z]);
    }
    for (const [name, x, z] of [['cabinet', 0.2, 0.92], ['machine', 0.3, 1.15], ['whiteboard', 0.5, 0.74], ['sofa', -0.55, 0.02]] as const) {
      const o = p[name];
      if (!o) continue;
      add(name, o);
      places.push(beside(o, x, z));
    }
    if (p.prop) add('prop', p.prop);
    if (p.special) add('special_5', p.special);
    for (const d of [...(theme.decor?.[plan] ?? []), ...(theme.decor?.any ?? [])]) if (!d.y) add(d.model, { ...d, rot: d.rot ?? 0 });
  });
  return { outline: outline(cells), obstacles, places };
}

function navOf(areas: { id: string; outline: Point[]; obstacles: Obstacle[] }[]): Nav {
  const nav = new Nav();
  nav.build(40, areas.map((a) => ({ ...a, height: 0.3 })), (x, z) => Math.hypot(x, z) < 38, []);
  return nav;
}

/** Points along a walk, five centimetres apart. */
function steps(from: Point, way: Point[]): Point[] {
  return way.flatMap(([x, z], i) => {
    const [px, pz] = way[i - 1] ?? from;
    const n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / 0.05));
    return Array.from({ length: n }, (_, k): Point => [px + ((x - px) * (k + 1)) / n, pz + ((z - pz) * (k + 1)) / n]);
  });
}

const SHAPES: Record<string, Cell[]> = {
  small: [[0, 0]],
  medium: [[0, 0], [1, 0]],
  'medium, diagonal': [[0, 0], [0, 1]],
  large: [[0, 0], [1, 0], [0, 1]],
  'large, in a row': [[0, 0], [1, 0], [2, 0]],
};

test('whoever walks from one place of a room to another stays on its platform', () => {
  for (const id of ['plain', 'chess', 'trains']) {
    for (const [shape, cells] of Object.entries(SHAPES)) {
      const r = room(id, cells);
      const nav = navOf([{ id, ...r }]);
      for (const a of r.places) {
        for (const b of r.places) {
          if (a === b) continue;
          const outside = steps(a, nav.path(a, b)).find((p) => !insidePolygon(...p, r.outline));
          assert.equal(outside, undefined, `${id}, ${shape}: [${a.map((n) => n.toFixed(1)).join(', ')}] to [${b.map((n) => n.toFixed(1)).join(', ')}]`);
        }
      }
    }
  }
});

test('furniture right across a room is squeezed past, not walked around outside', () => {
  const shape = outline([[0, 0]]);
  // Two tables with a gap in the middle that is too narrow to walk through comfortably.
  const wall: Obstacle[] = [{ x: -3.1, z: 0, w: 2.9, d: 0.4, rot: 0 }, { x: 3.1, z: 0, w: 2.9, d: 0.4, rot: 0 }];
  const way = steps([0, -3], navOf([{ id: 'a', outline: shape, obstacles: wall }]).path([0, -3], [0, 3]));
  assert.ok(way.every((p) => insidePolygon(...p, shape)));
  assert.ok(way.filter(([, z]) => Math.abs(z) < 0.3).every(([x]) => Math.abs(x) < 0.5), 'it takes the gap');
});

test('the way to another room goes through the hall, and not through a third room', () => {
  const [a, b, c] = ([[0, 0], [1, 0], [2, 0]] as Cell[]).map((cell, i) => ({ id: 'abc'[i]!, outline: outline([cell]), obstacles: [], middle: cellCenter(cell) }));
  const way = steps(a!.middle, navOf([a!, b!, c!]).path(a!.middle, c!.middle));
  assert.ok(way.some((p) => !insidePolygon(...p, a!.outline) && !insidePolygon(...p, c!.outline)));
  assert.ok(way.every((p) => !insidePolygon(...p, b!.outline)));
  assert.deepEqual(way.at(-1), c!.middle);
});

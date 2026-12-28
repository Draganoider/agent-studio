/** Says what is wrong with a room before it is used, and how to put it right. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { edgeDistance, outline } from '../shared/hex.ts';
import { PLANS, type CellPlanName, type DecorPlace, type Place, type RoomFile } from '../shared/theme.ts';
import { CELL, readGlb, type Glb, type Vec3 } from './glb.ts';

interface ModelSpec {
  required: boolean;
  size: Vec3;
  triangles: number;
  nodes: string[];
  about: string;
}
interface Spec {
  models: Record<string, ModelSpec>;
  decor: { size: Vec3; triangles: number };
  agents: { helperScale: number; height: number; rest: Record<string, Vec3>; pieceSize: Record<string, Vec3> };
  roomTriangles: number;
  roomMegabytes: number;
}

export const SPEC = JSON.parse(readFileSync(join(import.meta.dirname, 'spec.json'), 'utf8')) as Spec;
export const PATTERNS = ['planks', 'checker', 'tiles', 'stone', 'grass', 'carpet', 'metal', 'blocks', 'concrete', 'sand', 'grid', 'dirt'];
export const EFFECTS = ['sparks', 'glow', 'smoke', 'bubbles', 'embers', 'stars', 'magic', 'hearts', 'code', 'dust', 'sleep', 'confetti', 'leaves', 'drops'];
const MOVES = /^(spin|bob|sway|pulse|roll)(_\w+)?$/;
const PIECES = ['head', 'body', 'hand_l', 'hand_r', 'foot_l', 'foot_r'];
const PLAN_NAMES = ['compact', 'show', 'work', 'work2', 'any'];

export interface Finding {
  level: 'error' | 'warning';
  where: string;
  text: string;
}
export interface CheckResult {
  findings: Finding[];
  triangles: number;
  bytes: number;
}

/** A thing in the room and the squares of floor that it covers. */
interface Footprint {
  name: string;
  cells: Set<string>;
}

const isTone = (c: unknown) => typeof c === 'string' && (/^#[0-9a-f]{6}$/i.test(c) || /^project(_dark|_light)?$/.test(c));
const f = (n: number) => n.toFixed(2);

export function checkRoom(folder: string): CheckResult {
  const findings: Finding[] = [];
  const error = (where: string, text: string) => findings.push({ level: 'error', where, text });
  const warning = (where: string, text: string) => findings.push({ level: 'warning', where, text });
  const none = { findings, triangles: 0, bytes: 0 };

  const file = join(folder, 'room.json');
  if (!existsSync(file)) {
    error('room.json', 'There is no room.json in this folder. Copy the one from the kit: node kit/kit.ts new <id>');
    return none;
  }
  let room: RoomFile;
  try {
    room = JSON.parse(readFileSync(file, 'utf8')) as RoomFile;
  } catch (e) {
    error('room.json', `This is not valid JSON: ${(e as Error).message}`);
    return none;
  }
  checkFile(room, error, warning);

  const models = new Map<string, Glb>();
  const dir = join(folder, 'models');
  let bytes = 0;
  for (const name of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.glb')) : []) {
    bytes += statSync(join(dir, name)).size;
    try {
      models.set(name.slice(0, -4), readGlb(join(dir, name)));
    } catch (e) {
      error(`models/${name}`, `It cannot be read: ${(e as Error).message}. Build it again.`);
    }
  }
  const workers = room.workers ?? [];
  const decor = new Set<string>();
  for (const list of Object.values(room.decor ?? {})) for (const d of list ?? []) decor.add(d.model);
  for (const s of room.scatter ?? []) decor.add(s.model);

  for (const [name, spec] of Object.entries(SPEC.models)) {
    const m = models.get(name);
    if (!m) {
      if (spec.required) error(`models/${name}.glb`, `This model is missing. ${spec.about}`);
      continue;
    }
    checkModel(name, m, spec, error, warning);
  }
  for (const name of decor) {
    const m = models.get(name);
    if (!m) error('room.json', `The decor names a model "${name}", but there is no models/${name}.glb.`);
    else if (!SPEC.models[name]) {
      // Something flat may run through the whole room, like a rug or rails.
      const size: Vec3 = m.max[1]! - m.min[1]! <= 0.25 ? [7, 0.25, 7] : SPEC.decor.size;
      const places = Object.values(room.decor ?? {}).flatMap((l) => l ?? []).filter((d) => d.model === name);
      // Whoever lifts a model with "y" in every place wants it to hang.
      const lifted = places.length > 0 && places.every((d) => d.y) && !(room.scatter ?? []).some((s) => s.model === name);
      checkModel(name, m, { required: false, nodes: [], about: '', ...SPEC.decor, size }, error, warning, lifted);
    }
  }
  for (const name of workers) {
    const m = models.get(name);
    if (!m) error('room.json', `"workers" names a model "${name}", but there is no models/${name}.glb.`);
    else checkModel(name, m, SPEC.models.worker!, error, warning);
  }
  for (const name of models.keys()) if (!SPEC.models[name] && !decor.has(name) && !workers.includes(name)) warning(`models/${name}.glb`, 'Nothing uses this model. Add it to "decor" in room.json, or delete it.');
  for (const [name, helper] of [['worker', false], ['helper', true], ...workers.map((n) => [n, false])] as [string, boolean][]) {
    const m = models.get(name);
    if (m) checkAgent(name, m, helper, error, warning);
  }
  checkStages(models, warning);
  checkOwn(folder, models, warning);

  let triangles = 0;
  for (const plan of ['compact', 'show', 'work', 'work2'] as const) {
    const p = PLANS[plan];
    let sum = 0;
    const count = (n: string, times = 1) => (sum += (models.get(n)?.triangles ?? 0) * times);
    count('desk', p.desks.length);
    count('chair', p.desks.length);
    for (const n of ['prop', 'whiteboard', 'cabinet', 'machine', 'sofa'] as const) if (p[n]) count(n);
    if (p.special) sum += Math.max(0, ...[1, 2, 3, 4, 5].map((i) => models.get(`special_${i}`)?.triangles ?? 0));
    for (const d of [...(room.decor?.[plan] ?? []), ...(room.decor?.any ?? [])]) count(d.model);
    for (const s of room.scatter ?? []) count(s.model, s.count);
    triangles = Math.max(triangles, sum);
    checkPlan(plan, room, models, error, warning);
  }
  if (triangles > SPEC.roomTriangles) warning('room', `One spot of the room has ${Math.round(triangles).toLocaleString('en')} triangles, more than ${SPEC.roomTriangles.toLocaleString('en')}. Lower "detail" and "sides" on small round things first.`);
  if (bytes > SPEC.roomMegabytes * 1e6) warning('room', `The models take ${(bytes / 1e6).toFixed(1)} MB, more than ${SPEC.roomMegabytes} MB.`);
  return { findings, triangles, bytes };
}

type Say = (where: string, text: string) => unknown;

function checkFile(room: RoomFile, error: Say, warning: Say) {
  const at = 'room.json';
  const known = ['name', 'about', 'floor', 'side', 'screen', 'light', 'effect', 'decor', 'scatter', 'stages', 'workers', '$comment', '$schema'];
  for (const k of Object.keys(room)) if (!known.includes(k)) warning(at, `"${k}" means nothing to the studio. Is it a typing mistake? Known: ${known.slice(0, 11).join(', ')}.`);
  if (typeof room.name !== 'string' || !room.name.trim()) error(at, '"name" is missing: the name of the theme, shown in the list of themes.');
  if (!room.about) warning(at, '"about" is missing: one sentence on what the theme is and what it is for.');
  if (!room.floor || typeof room.floor !== 'object') error(at, '"floor" is missing. Example: { "pattern": "planks", "colors": ["#c99a70", "#dcb288", "#8f6645"] }');
  else {
    if (!PATTERNS.includes(room.floor.pattern)) error(at, `The floor pattern "${room.floor.pattern}" does not exist. Use one of: ${PATTERNS.join(', ')}.`);
    if (!Array.isArray(room.floor.colors) || room.floor.colors.length !== 3 || !room.floor.colors.every(isTone)) error(at, '"floor.colors" needs three colours like "#c99a70": main, second, and lines.');
    if (room.floor.border !== undefined && !isTone(room.floor.border)) error(at, '"floor.border" is not a colour like "#c99a70".');
  }
  for (const k of ['side', 'screen', 'light'] as const) if (room[k] !== undefined && !isTone(room[k])) error(at, `"${k}" is not a colour like "#c99a70".`);
  if (room.effect && !EFFECTS.includes(room.effect.kind)) error(at, `The effect "${room.effect.kind}" does not exist. Use one of: ${EFFECTS.join(', ')}.`);
  if (!room.effect) warning(at, 'There is no "effect": the small particles around agents at work. Example: { "kind": "sparks", "color": "#ffc45c" }');
  if (room.stages && (!Array.isArray(room.stages) || room.stages.length !== 5 || room.stages.some((n, i, a) => typeof n !== 'number' || (i > 0 && n <= a[i - 1]!)))) error(at, '"stages" needs five growing numbers, for example [1, 10, 50, 200, 1000].');
  for (const k of Object.keys(room.decor ?? {})) if (!PLAN_NAMES.includes(k)) error(at, `"decor.${k}" is not a floor plan. Use: ${PLAN_NAMES.join(', ')}.`);
}

function checkModel(name: string, m: Glb, spec: ModelSpec, error: Say, warning: Say, lifted = false) {
  const at = `models/${name}.glb`;
  const names = new Set(m.nodes.map((n) => n.name));
  for (const n of spec.nodes) {
    if (names.has(n)) continue;
    // The agents' pieces are checked on their own.
    if (!PIECES.includes(n)) error(at, `The part "${n}" is missing. ${spec.about}`);
  }
  for (const [part, material] of [['screen', 'screen'], ['board', 'board']] as const) {
    const n = spec.nodes.includes(part) ? m.nodes.find((x) => x.name === part) : null;
    if (n && !n.materials.includes(material)) error(at, `The part "${part}" needs a material that is named "${material}": mat("#0c1622", name="${material}"). The studio draws on it.`);
    if (n && n.triangles > 2) error(at, `The part "${part}" must be one flat plate made with quad(), but it has ${n.triangles} triangles.`);
  }
  for (const n of m.nodes) {
    if (n.name === name || n.parent === null || spec.nodes.includes(n.name) || n.extras.light || n.extras.effect || n.name === 'initial' || MOVES.test(n.name)) continue;
    if (/^(light|fx)/.test(n.name)) continue;
    warning(at, `The part "${n.name}" does not move. Parts that move by themselves are called spin_…, roll_…, bob_…, sway_… or pulse_….`);
  }
  for (const n of m.nodes) if (n.extras.effect && !EFFECTS.includes(String(n.extras.effect))) error(at, `The effect "${String(n.extras.effect)}" does not exist. Use one of: ${EFFECTS.join(', ')}.`);
  const size = m.max.map((v, i) => v - m.min[i]!) as Vec3;
  const axis = ['wide', 'high', 'deep'];
  size.forEach((v, i) => {
    if (v > spec.size[i]! * 1.02) (v > spec.size[i]! * 1.15 ? error : warning)(at, `It is ${f(v)} m ${axis[i]}, but only ${f(spec.size[i]!)} m fit. Make it smaller, or it will cut into its neighbours.`);
  });
  const agent = spec === SPEC.models.worker || spec === SPEC.models.helper;
  if (m.min[1]! < -0.03) error(at, `It goes ${f(-m.min[1]!)} m into the floor. The floor is at height 0.`);
  if (m.min[1]! > 0.05 && !agent && !lifted) warning(at, `It hovers ${f(m.min[1]!)} m above the floor. Is that on purpose?`);
  if (!agent && Math.abs((m.min[0]! + m.max[0]!) / 2) > 0.6) warning(at, `Its middle is ${f((m.min[0]! + m.max[0]!) / 2)} m beside its origin. Build around (0, 0, 0).`);
  if (m.triangles > spec.triangles) (m.triangles > spec.triangles * 1.6 ? error : warning)(at, `It has ${Math.round(m.triangles).toLocaleString('en')} triangles, and ${spec.triangles.toLocaleString('en')} are enough. Use fewer "sides" and a lower "detail" for small round things.`);
  const textures = m.materials.filter((x) => x.textured).length;
  if (textures > 1) warning(at, `It has ${textures} pictures on it. Every picture costs an extra draw: put them into one.`);
  const loud = m.materials.filter((x) => x.glow > 6);
  if (loud.length) warning(at, `${loud.map((x) => x.name).join(', ')} glows more than 6: at night it becomes a white spot. 0.4 to 1.2 is plenty for a surface.`);
  const pure = m.materials.filter((x) => !['screen', 'initial'].includes(x.name) && x.glow === 0 && (Math.max(...x.color) < 0.004 || Math.min(...x.color) > 0.98));
  if (pure.length) warning(at, 'It uses pure black or pure white. Take a dark violet such as #282436 or a cream such as #f5ecd9: they keep their shape in light and shadow.');
}

function checkAgent(name: string, m: Glb, helper: boolean, error: Say, warning: Say) {
  const at = `models/${name}.glb`;
  const k = helper ? SPEC.agents.helperScale : 1;
  const by = new Map(m.nodes.map((n) => [n.name, n]));
  for (const p of PIECES) {
    const n = by.get(p);
    if (!n) {
      error(at, `The piece "${p}" is missing. An agent has six: ${PIECES.join(', ')}. Build each one inside "with piece('${p}'${helper ? ', True' : ''}):".`);
      continue;
    }
    if (n.parent && PIECES.includes(n.parent)) error(at, `The piece "${p}" is inside "${n.parent}". The six pieces are next to each other.`);
    const rest = SPEC.agents.rest[p]!.map((v) => v * k) as Vec3;
    const off = Math.hypot(...rest.map((v, i) => v - n.origin[i]!));
    if (off > 0.03) error(at, `The origin of "${p}" is ${f(off)} m away from where it belongs (${rest.map(f).join(', ')}). Do not move it: build around (0, 0, 0) inside the piece.`);
    // The eyes belong to the head, so measure a piece together with what is in it.
    const inside = m.nodes.filter((x) => x.name === p || x.parent === p);
    const min = [0, 1, 2].map((i) => Math.min(...inside.map((x) => x.min[i]!)));
    const max = [0, 1, 2].map((i) => Math.max(...inside.map((x) => x.max[i]!)));
    const limit = SPEC.agents.pieceSize[p.split('_')[0]!]!.map((v) => v * k);
    ['wide', 'high', 'deep'].forEach((word, i) => {
      const v = max[i]! - min[i]!;
      if (v > limit[i]! * 1.05) warning(at, `"${p}" is ${f(v)} m ${word}, more than ${f(limit[i]!)}. It will cut into the desk or the chair.`);
    });
    if (p.startsWith('foot') && Math.abs(min[1]!) > 0.03) warning(at, `The sole of "${p}" is at height ${f(min[1]!)} instead of 0.`);
    if (p === 'body' && min[1]! < 0.16 * k) warning(at, `The body hangs down to ${f(min[1]!)}: the feet will disappear in it when the agent walks.`);
  }
  if (!by.has('eyes')) error(at, 'The part "eyes" is missing, so the agent cannot blink or sleep. Use dot_eyes() inside the head, or eyes_node() for your own.');
  else if (by.get('eyes')!.parent !== 'head') error(at, '"eyes" has to be built inside "with piece(\'head\')".');
  for (const n of m.nodes) if (MOVES.test(n.name)) error(at, `The part "${n.name}" will not be drawn: an agent has only its six pieces and "eyes". Build this part into its piece, without node().`);
  const scarf = m.nodes.find((n) => n.materials.includes('accent'));
  if (!scarf) error(at, 'Nothing uses accent(). Every agent wears a scarf: orange for Claude Code, teal for Codex. Use scarf() inside the body.');
  else if (scarf.name !== 'body') warning(at, `The scarf is on "${scarf.name}" and not on the body.`);
  const head = m.nodes.filter((n) => n.name === 'head' || n.parent === 'head');
  const front = Math.min(...head.map((n) => n.min[2]!), 0);
  const face = by.get('eyes');
  if (face && face.triangles > 0 && (face.min[2]! + face.max[2]!) / 2 < 0) error(at, `The face looks backwards (eyes at z = ${f(face.min[2]!)}, back of the head at ${f(front)}). In Blender the front is -y.`);
}

function checkStages(models: Map<string, Glb>, warning: Say) {
  const s = [1, 2, 3, 4, 5].map((i) => models.get(`special_${i}`));
  if (s.some((m) => !m)) return;
  for (let i = 1; i < 5; i++) {
    const a = s[i - 1]!;
    const b = s[i]!;
    const same = Math.abs(a.triangles - b.triangles) < 30 && a.max.every((v, k) => Math.abs(v - b.max[k]!) < 0.03);
    if (same) warning(`models/special_${i + 1}.glb`, `It looks the same as stage ${i}. Every stage has to be a step that can be seen from the other end of the hall.`);
  }
}

/** A new room starts as a copy of the plain one, so say what has not been changed yet. */
function checkOwn(folder: string, models: Map<string, Glb>, warning: Say) {
  const plain = join(import.meta.dirname, '..', 'rooms', 'plain', 'models');
  if (join(folder, 'models') === plain) return;
  const same = [...models].filter(([name, m]) => {
    if (!existsSync(join(plain, `${name}.glb`))) return false;
    const p = readGlb(join(plain, `${name}.glb`));
    return p.triangles === m.triangles && p.max.every((v, i) => Math.abs(v - m.max[i]!) < 0.001);
  });
  if (same.length) warning('models', `Still the plain room's own: ${same.map(([n]) => n).join(', ')}. Give this room its own ones.`);
}

// ---- where things stand ------------------------------------------------------------------------------

const rad = (deg: number) => (deg * Math.PI) / 180;

/** From a model's own coordinates to the room's, as [x, z]. */
function toRoom(place: Place, x: number, z: number): [number, number] {
  const k = place.scale ?? 1;
  const r = rad(place.rot);
  return [place.at[0] + (x * Math.cos(r) + z * Math.sin(r)) * k, place.at[1] + (-x * Math.sin(r) + z * Math.cos(r)) * k];
}

const square = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;

function footprint(name: string, place: Place, m: Glb | undefined): Footprint | null {
  if (!m) return null;
  return { name, cells: new Set(m.footprint.map(([x, z]) => square(...toRoom(place, x, z)))) };
}

/** Floor that two things share, in square metres. */
function shared(a: Footprint, b: Footprint): number {
  let n = 0;
  for (const c of a.cells) if (b.cells.has(c)) n++;
  return n * CELL * CELL;
}

/** A round place that agents need, seen from the thing it belongs to. */
function round(name: string, place: Place, x: number, z: number, radius: number): Footprint {
  const [cx, cz] = toRoom({ ...place, scale: 1 }, x, z);
  const cells = new Set<string>();
  for (let dx = -radius; dx <= radius; dx += CELL / 2) for (let dz = -radius; dz <= radius; dz += CELL / 2) if (Math.hypot(dx, dz) <= radius) cells.add(square(cx + dx, cz + dz));
  return { name, cells };
}

/** What stands on one spot of the room, what agents need there, and the seats of helpers. */
function floorOf(plan: CellPlanName, models: Map<string, Glb>) {
  const p = PLANS[plan];
  const fixed: (Footprint | null)[] = [];
  const free: Footprint[] = [];
  for (const n of ['prop', 'whiteboard', 'cabinet', 'machine', 'sofa'] as const) if (p[n]) fixed.push(footprint(`the ${n}`, p[n], models.get(n)));
  p.desks.forEach((d, i) => {
    fixed.push(footprint(`desk ${i + 1}`, d, models.get('desk')));
    free.push(round(`the chair of desk ${i + 1}`, d, 0, 0.8, 0.36));
  });
  if (p.special) fixed.push(footprint('the special place', p.special, models.get('special_5')));
  if (p.whiteboard) free.push(round('the place in front of the whiteboard', p.whiteboard, 0, 0.85, 0.45));
  if (p.cabinet) free.push(round('the place in front of the cabinet', p.cabinet, 0.2, 0.95, 0.35));
  if (p.machine) free.push(round('the place in front of the machine', p.machine, 0.3, 1.15, 0.35));
  if (p.sofa) free.push(round('the place in front of the sofa', p.sofa, 0, 0.9, 0.4));
  // A helper takes the free seat nearest to its worker's desk, so every seat of the plan is used.
  // Its desk belongs to the seat: it grows out of the floor there.
  const seats = p.helpers.map((h, i) => {
    const seat = round(`helper seat ${i + 1}`, h, 0, 0.35, 0.3);
    for (const c of footprint('', h, models.get('helper_desk'))?.cells ?? []) seat.cells.add(c);
    return seat;
  });
  return { fixed, free, seats };
}

const decorOf = (room: RoomFile, plan: CellPlanName): (DecorPlace & { rot: number })[] => [...(room.decor?.[plan] ?? []), ...(room.decor?.any ?? [])].map((d) => ({ ...d, rot: d.rot ?? 0 }));

/** The widest free places of every floor plan, with the furniture that the room has now. */
export function freePlaces(folder: string): Record<CellPlanName, { at: [number, number]; wide: number }[]> {
  const room = JSON.parse(readFileSync(join(folder, 'room.json'), 'utf8')) as RoomFile;
  const models = new Map<string, Glb>();
  for (const n of readdirSync(join(folder, 'models'))) if (n.endsWith('.glb')) models.set(n.slice(0, -4), readGlb(join(folder, 'models', n)));
  const poly = outline([[0, 0]], 5.5);
  const plans = ['compact', 'show', 'work', 'work2'] as const;
  return Object.fromEntries(
    plans.map((plan) => {
      const { fixed, free, seats } = floorOf(plan, models);
      const decor = decorOf(room, plan).filter((d) => !d.y && (models.get(d.model)?.max[1] ?? 0) > 0.12);
      const taken = [...fixed, ...free, ...seats, ...decor.map((d) => footprint(d.model, d, models.get(d.model)))].flatMap((o) => [...(o?.cells ?? [])]);
      const points = [...new Set(taken)].map((c) => c.split(',').map((n) => (Number(n) + 0.5) * CELL) as [number, number]);
      const places: { at: [number, number]; wide: number }[] = [];
      for (let x = -6; x <= 6; x += 0.1) {
        for (let z = -6; z <= 6; z += 0.1) {
          if (!within(x, z, poly)) continue;
          let r = edgeDistance(x, z, poly);
          for (const [px, pz] of points) r = Math.min(r, Math.hypot(x - px, z - pz) - CELL * 0.6);
          if (r > 0.3) places.push({ at: [Number(x.toFixed(2)), Number(z.toFixed(2))], wide: Math.floor(r * 20) / 10 });
        }
      }
      places.sort((a, b) => b.wide - a.wide);
      const best: typeof places = [];
      for (const c of places) if (best.length < 6 && best.every((o) => Math.hypot(o.at[0] - c.at[0], o.at[1] - c.at[1]) > (o.wide + c.wide) / 2)) best.push(c);
      return [plan, best];
    }),
  ) as Record<CellPlanName, { at: [number, number]; wide: number }[]>;
}

function checkPlan(plan: CellPlanName, room: RoomFile, models: Map<string, Glb>, error: Say, warning: Say) {
  const list = decorOf(room, plan);
  const poly = outline([[0, 0]], 5.7);
  const { fixed, free, seats } = floorOf(plan, models);
  const decor: Footprint[] = [];
  for (const d of list) {
    const m = models.get(d.model);
    const own = footprint(d.model, d, m);
    if (!m || !own) continue;
    const at = `room.json, decor.${plan}`;
    const name = `"${d.model}" at [${d.at.join(', ')}]`;
    // Something flat, such as a rug, stands nowhere, but it may not hang over the edge either.
    const cells = (m.footprint.length ? m.footprint : m.flat).map(([x, z]) => toRoom(d, x, z));
    const outside = cells.filter(([x, z]) => !within(x, z, poly)).length / Math.max(1, cells.length);
    if (outside > 0.12) error(at, `${name} stands over the edge of the platform (${Math.round(outside * 100)}% of it). Move it towards the middle.`);
    else if (outside > 0.04) warning(at, `${name} lies over the glowing edge of the platform (${Math.round(outside * 100)}% of it). Move it a little towards the middle.`);
    // Things that hang or stand on something else may be anywhere.
    if (d.y) continue;
    for (const o of [...fixed, ...decor]) if (o && shared(own, o) > 0.05) warning(at, `${name} stands inside ${o.name} (${f(shared(own, o))} m² of the same floor).`);
    // Rugs and floor lines are fine under a helper, so only things with some height count.
    if (m.max[1]! - m.min[1]! > 0.12) for (const o of seats) if (shared(own, o) > 0.05) warning(at, `${name} stands on ${o.name}: a helper or its desk would be inside it.`);
    for (const o of free) if (shared(own, o) > 0.02) error(at, `${name} blocks ${o.name}, so agents would walk into it.`);
    decor.push(own);
  }
}

function within(x: number, z: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i]!;
    const [bx, bz] = poly[j]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

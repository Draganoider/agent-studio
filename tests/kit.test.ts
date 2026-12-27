import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkRoom, freePlaces } from '../kit/check.ts';
import { PLANS } from '../shared/theme.ts';

const rooms = join(import.meta.dirname, '..', 'rooms');
/** Finding these takes a few seconds, so the tests share them. */
const chessPlaces = freePlaces(join(rooms, 'chess'));

function copy(change: (folder: string, room: Record<string, unknown>) => void) {
  const folder = mkdtempSync(join(tmpdir(), 'agent-studio-room-'));
  cpSync(join(rooms, 'chess'), folder, { recursive: true, filter: (p) => !/shots|source/.test(p) });
  const room = JSON.parse(readFileSync(join(folder, 'room.json'), 'utf8')) as Record<string, unknown>;
  change(folder, room);
  writeFileSync(join(folder, 'room.json'), JSON.stringify(room));
  try {
    return checkRoom(folder).findings;
  } finally {
    rmSync(folder, { recursive: true });
  }
}

test('the rooms in the repository pass the check', () => {
  const all = readdirSync(rooms).filter((id) => id !== 'hall' && existsSync(join(rooms, id, 'room.json')));
  assert.ok(all.length >= 3);
  for (const id of all) assert.deepEqual(checkRoom(join(rooms, id)).findings.filter((f) => f.level === 'error'), [], id);
});

test('the scripts of the rooms in the repository find the kit on every computer', () => {
  for (const id of readdirSync(rooms)) {
    const f = join(rooms, id, 'source', 'models.py');
    if (existsSync(f)) assert.doesNotMatch(readFileSync(f, 'utf8'), /[A-Z]:[\\/]|\/(Users|home)\//, id);
  }
});

test('a new room is a copy of the plain one that knows where the kit is', () => {
  const home = mkdtempSync(join(tmpdir(), 'agent-studio-home-'));
  const run = spawnSync(process.execPath, [join(rooms, '..', 'kit', 'kit.ts'), 'new', 'moon-base', '--name=Moon base'], { encoding: 'utf8', env: { ...process.env, AGENT_STUDIO_HOME: home } });
  const folder = join(home, 'rooms', 'moon-base');
  assert.equal(run.status, 0, run.stderr);
  assert.equal((JSON.parse(readFileSync(join(folder, 'room.json'), 'utf8')) as { name: string }).name, 'Moon base');
  const script = readFileSync(join(folder, 'source', 'models.py'), 'utf8');
  assert.ok(/\/kit\/blender"\)/.test(script) && !script.includes('"kit", "blender"'), 'the script needs the full path of the kit');
  assert.deepEqual(checkRoom(folder).findings.filter((f) => f.level === 'error'), []);
  rmSync(home, { recursive: true });
});

test('decor that keeps to the free places passes the check', () => {
  for (const plan of ['compact', 'show', 'work', 'work2'] as const) {
    const [widest] = chessPlaces[plan];
    assert.ok(widest && widest.wide > 1.2, plan);
    const findings = copy((_, room) => {
      const decor = room.decor as Record<string, unknown[]>;
      decor[plan] = [...(decor[plan] ?? []), { model: 'topiary', at: widest.at }];
    });
    assert.deepEqual(findings.filter((f) => f.where.endsWith(plan)), [], plan);
  }
});

test('a folder without settings, or with broken ones, is explained instead of crashing', () => {
  const empty = mkdtempSync(join(tmpdir(), 'agent-studio-room-'));
  assert.match(checkRoom(empty).findings[0]!.text, /no room.json/);
  writeFileSync(join(empty, 'room.json'), '{ "name": ');
  assert.match(checkRoom(empty).findings[0]!.text, /not valid JSON/);
  writeFileSync(join(empty, 'room.json'), '{}');
  assert.ok(checkRoom(empty).findings.some((f) => f.where === 'models/desk.glb' && f.level === 'error'));
  rmSync(empty, { recursive: true });
});

test('a missing or broken model is named', () => {
  const findings = copy((folder) => {
    rmSync(join(folder, 'models', 'desk.glb'));
    writeFileSync(join(folder, 'models', 'sofa.glb'), 'not a model');
  });
  assert.ok(findings.some((f) => f.where === 'models/desk.glb' && /missing/.test(f.text)));
  assert.ok(findings.some((f) => f.where === 'models/sofa.glb' && /cannot be read/.test(f.text)));
});

test('decor in the way of agents or over the edge is an error', () => {
  const findings = copy((_, room) => {
    room.decor = { compact: [{ model: 'topiary', at: [5.6, -3] }, { model: 'topiary', at: [-1.66, 0.28] }, { model: 'ghost', at: [0, 0] }] };
  });
  const errors = findings.filter((f) => f.level === 'error').map((f) => f.text);
  assert.ok(errors.some((t) => /over the edge/.test(t)));
  assert.ok(errors.some((t) => /blocks the chair of desk 1/.test(t)));
  assert.ok(errors.some((t) => /names a model "ghost"/.test(t)));
});

/** Where the helper of each seat sits, as [x, z]. */
const seatsOf = (plan: keyof typeof PLANS) =>
  PLANS[plan].helpers.map((h): [number, number] => {
    const r = (h.rot * Math.PI) / 180;
    return [h.at[0] + Math.sin(r) * 0.35, h.at[1] + Math.cos(r) * 0.35];
  });

test('high decor on any seat for helpers is a warning', () => {
  for (const plan of ['compact', 'show', 'work', 'work2'] as const) {
    const seats = seatsOf(plan);
    const findings = copy((_, room) => {
      room.decor = { [plan]: seats.map((at) => ({ model: 'topiary', at })) };
    });
    seats.forEach((_, i) => assert.ok(findings.some((f) => f.level === 'warning' && f.text.includes(`stands on helper seat ${i + 1}:`)), `${plan}, seat ${i + 1}`));
  }
});

test('the free places keep off every seat for helpers', () => {
  for (const plan of ['compact', 'show', 'work', 'work2'] as const) {
    for (const p of chessPlaces[plan]) {
      for (const [i, [x, z]] of seatsOf(plan).entries()) assert.ok(Math.hypot(p.at[0] - x, p.at[1] - z) > p.wide / 2 + 0.25, `${plan}: [${p.at.join(', ')}] is on seat ${i + 1}`);
    }
  }
});

test('unknown patterns, colours, effects and stages are explained', () => {
  const findings = copy((_, room) => {
    room.floor = { pattern: 'lava', colors: ['red', '#ffffff', '#000000'] };
    room.effect = { kind: 'rockets' };
    room.stages = [1, 1, 2, 3, 4];
    room.flor = 1;
  });
  const text = findings.map((f) => f.text).join('\n');
  for (const r of [/"lava" does not exist/, /three colours/, /"rockets" does not exist/, /five growing numbers/, /"flor" means nothing/]) assert.match(text, r);
});

test('an agent without its pieces is an error', () => {
  const findings = copy((folder) => cpSync(join(folder, 'models', 'sofa.glb'), join(folder, 'models', 'worker.glb')));
  const errors = findings.filter((f) => f.where === 'models/worker.glb' && f.level === 'error').map((f) => f.text);
  assert.ok(errors.some((t) => /"head" is missing/.test(t)));
  assert.ok(errors.some((t) => /accent/.test(t)));
});

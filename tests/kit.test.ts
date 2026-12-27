import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkRoom } from '../kit/check.ts';

const rooms = join(import.meta.dirname, '..', 'rooms');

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
  for (const id of ['chess', 'plain']) assert.deepEqual(checkRoom(join(rooms, id)).findings.filter((f) => f.level === 'error'), [], id);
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

test('high decor on a seat for helpers is a warning', () => {
  const findings = copy((_, room) => {
    room.decor = { compact: [{ model: 'topiary', at: [-3.35, 3.4] }] };
  });
  assert.ok(findings.some((f) => f.level === 'warning' && /stands on helper seat/.test(f.text)));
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

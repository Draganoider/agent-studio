import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { StudioState } from '../shared/types.ts';
import { DemoSource } from '../web/src/studio/demo.ts';

const rooms = join(import.meta.dirname, '..', 'rooms');

function state(...rest: [string?, string?, string?]): StudioState {
  let got: StudioState | undefined;
  new DemoSource('test', true, 0, rest[0] ?? null, rest[1] ?? null, rest[2] ?? null).start((s) => (got = s), () => {});
  return got!;
}

test('every room of the demo is in the repository', () => {
  const s = state();
  for (const id of [...s.projects.map((p) => p.theme), ...s.themes.map((t) => t.id)]) assert.ok(existsSync(join(rooms, id, 'room.json')), id);
  for (const p of s.projects) assert.ok(s.themes.some((t) => t.id === p.theme), `${p.theme} can be chosen`);
});

test('a room to try stands there once, with sessions that fit it', () => {
  const s = state('reef', 'Pixel Reef', '48d0c4');
  assert.deepEqual(s.projects.filter((p) => p.theme === 'reef').map((p) => [p.id, p.name, p.color]), [['crown', 'Pixel Reef', '#48d0c4']]);
  assert.ok(s.sessions.every((x) => x.project === null || s.projects.some((p) => p.id === x.project)), 'no session belongs to a room that is gone');
  assert.ok(s.sessions.filter((x) => x.project === 'crown').every((x) => !/bishop|rook/i.test(x.title)));
  const own = state('my-room', 'Mine', 'ffffff');
  assert.equal(own.projects.length, state().projects.length);
  assert.ok(own.sessions.filter((x) => x.project === 'crown').every((x) => !/bishop|rook/i.test(x.title)));
});

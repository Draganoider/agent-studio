import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STANDARD } from '../shared/options.ts';
import type { Activity, ProjectState, SessionState, StudioState } from '../shared/types.ts';
import { isRecent, onlyRecent, RECENT, type Recent } from '../web/src/studio/recent.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Two in the afternoon, wherever the test runs. */
const NOW = new Date(2030, 4, 15, 14, 0).getTime();

const project = (id: string, ago: number, status: ProjectState['status'] = 'active'): ProjectState => ({
  id, name: id, color: '#ffffff', theme: 'plain', themeVersion: '1', cells: [[1, 0]], pinned: false, status, lastWorkAt: NOW - ago, counts: 'commits', period: 'total', count: 0,
});
const session = (id: string, project: string | null, activity: Activity, ago: number): SessionState => ({
  id, tool: 'claude', project, folder: 'x', title: id, activity, since: NOW - ago, startedAt: NOW - ago - HOUR, steps: [], helpers: [],
});
const state = (projects: ProjectState[], sessions: SessionState[] = [], now = NOW): StudioState => ({
  build: 'test', now, projects, sessions, themes: [], visitors: [], ignored: [], options: STANDARD, startup: null,
});
const ids = (list: { id: string }[]) => list.map((x) => x.id);
const rooms = (s: StudioState, recent: Recent, keep?: Set<string>) => ids(onlyRecent(s, recent, keep).projects);
const people = (s: StudioState, recent: Recent) => ids(onlyRecent(s, recent).sessions);

test('each choice reaches as far back as it says, for rooms and for sessions', () => {
  const ago: [string, number][] = [
    ['now', 0], ['50min', 50 * MINUTE], ['2h', 2 * HOUR], ['10h', 10 * HOUR], ['2d', 2 * DAY], ['6d', 6 * DAY], ['20d', 20 * DAY], ['200d', 200 * DAY], ['2y', 730 * DAY],
  ];
  const s = state(ago.map(([id, a]) => project(id, a)), ago.map(([id, a]) => session(id, null, 'idle', a)));
  const reach: Record<Recent, number> = { hour: 2, '3hours': 3, today: 4, '3days': 5, week: 6, month: 7, year: 8, all: 9 };
  assert.deepEqual(Object.keys(reach).sort(), Object.keys(RECENT).sort(), 'every choice is tested');
  for (const [recent, n] of Object.entries(reach) as [Recent, number][]) {
    const expected = ago.slice(0, n).map(([id]) => id);
    assert.deepEqual(rooms(s, recent), expected, `rooms: ${recent}`);
    assert.deepEqual(people(s, recent), expected, `sessions: ${recent}`);
  }
});

test('today begins at midnight', () => {
  const midnight = new Date(2030, 4, 15).getTime();
  const s = state([project('before', NOW - midnight + 1), project('after', NOW - midnight)]);
  assert.deepEqual(rooms(s, 'today'), ['after']);
  // Shortly after midnight the last three hours reach further back than today.
  const night = state([project('late', NOW - midnight + HOUR)], [], midnight + HOUR);
  assert.deepEqual([rooms(night, 'today'), rooms(night, '3hours')], [[], ['late']]);
});

test('a session that works is active however long its step takes, and so is one that waits for an answer', () => {
  const s = state([], [session('long build', null, 'run', 5 * HOUR), session('asked', null, 'ask', 5 * HOUR), session('rests', null, 'idle', 5 * HOUR), session('just stopped', null, 'idle', MINUTE)]);
  assert.deepEqual(people(s, 'hour'), ['long build', 'asked', 'just stopped']);
  // Its room stays with it, however old everything else in there is.
  assert.deepEqual(rooms(state([project('old', 9 * DAY)], [session('asks', 'old', 'ask', 9 * DAY)]), 'hour'), ['old']);
});

test('a room stays with its sessions, on the shelf, and when it has just been added', () => {
  const s = state([project('busy', 9 * DAY), project('old', 9 * DAY), project('new', 9 * DAY), project('shelf', 40 * DAY, 'archived')], [session('a', 'busy', 'edit', 0), session('b', 'old', 'idle', 9 * DAY)]);
  assert.deepEqual(rooms(s, 'hour', new Set(['new'])), ['busy', 'new', 'shelf']);
  assert.deepEqual(people(s, 'hour'), ['a']);
});

test('the filter leaves the state itself alone', () => {
  const s = state([project('old', 9 * DAY)], [session('b', 'old', 'idle', 9 * DAY)]);
  const before = structuredClone(s);
  assert.equal(onlyRecent(s, 'all'), s);
  onlyRecent(s, 'hour');
  assert.deepEqual(s, before);
});

test('a saved choice that makes no sense is not used', () => {
  for (const v of ['hour', 'today', 'all']) assert.ok(isRecent(v), v);
  for (const v of [null, undefined, '', 'toString', 'fortnight', 3]) assert.ok(!isRecent(v), String(v));
});

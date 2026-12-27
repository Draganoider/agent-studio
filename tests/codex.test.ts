import assert from 'node:assert/strict';
import { utimesSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import { CodexReader, parseHead } from '../server/codex.ts';
import { Ignored } from '../server/folders.ts';
import { FakeHome, line, NOW, stamp } from './fake.ts';

let home: FakeHome;
let ignored: string[];
let reader: CodexReader;
let stay: number;
beforeEach(() => {
  home = new FakeHome();
  ignored = [];
  stay = 3600_000;
  reader = new CodexReader(home.paths.codex, new Ignored(() => ignored), () => stay);
});
afterEach(() => home.remove());

const cwd = 'C:\\made up\\castle';
const event = (type: string, ago: number) => line({ timestamp: stamp(ago), type: 'event_msg', payload: { type, last_agent_message: 'SECRET' } });
const call = (id: string, name: string, ago: number, input = '') => line({ timestamp: stamp(ago), type: 'response_item', payload: { type: 'custom_tool_call', call_id: id, name, input } });
const answer = (id: string, ago: number, output = 'SECRET') => line({ timestamp: stamp(ago), type: 'response_item', payload: { type: 'custom_tool_call_output', call_id: id, output } });
const rollout = (name: string, folder: string, text: string, head = {}) => {
  const p = home.rollout(name, folder, text, head);
  utimesSync(p, NOW / 1000 - 5, NOW / 1000 - 5);
  return p;
};

test('a session works between the start and the end of its task', async () => {
  const path = rollout('s1', cwd, event('task_started', 30) + call('1', 'apply_patch', 5, '*** Begin Patch\n*** Update File: src/king.ts\n+SECRET'));
  let [s] = await reader.poll(NOW);
  assert.equal(s!.tool, 'codex');
  assert.equal(s!.activity, 'edit');
  assert.equal(s!.steps[0]!.label, 'Edited king.ts');
  assert.equal(s!.title, 'Codex in castle');
  assert.doesNotMatch(JSON.stringify(s), /SECRET/);
  home.append(path, answer('1', 3) + event('task_complete', 2));
  [s] = await reader.poll(NOW);
  assert.equal(s!.activity, 'idle');
});

test('the rest after a turn without tools begins with that turn, not with an older one', async () => {
  rollout('s1', cwd, event('task_started', 7300) + event('task_complete', 7200) + event('task_started', 9) + event('task_complete', 5));
  const [s] = await reader.poll(NOW);
  assert.deepEqual([s!.activity, s!.since], ['idle', NOW - 5000]);
});

test('a session that ran a single task leaves soon, one with a person behind it stays', async () => {
  rollout('s1', cwd, event('task_started', 300) + event('task_complete', 200), { source: 'exec' });
  rollout('s2', cwd, event('task_started', 300) + event('task_complete', 200));
  rollout('s3', cwd, event('task_started', 9000) + event('task_complete', 8000));
  rollout('s4', cwd, event('task_started', 9000) + call('1', 'exec', 8000));
  assert.deepEqual((await reader.poll(NOW)).map((s) => s.id), ['x-s2']);
});

test('a session stays as long as the settings say, but never longer than a day', async () => {
  const at = (name: string, ago: number, text: string) => utimesSync(rollout(name, cwd, text), NOW / 1000 - ago, NOW / 1000 - ago);
  at('s1', 300, event('task_started', 400) + event('task_complete', 300));
  at('s2', 8000, event('task_started', 9000) + event('task_complete', 8000));
  at('s3', 90_000, event('task_started', 90_100) + event('task_complete', 90_000));
  // A command that says nothing for a while is still work, however short the rest is.
  at('s4', 600, event('task_started', 700) + call('1', 'exec', 600));
  const ids = async () => (await reader.poll(NOW)).map((s) => s.id).sort();
  assert.deepEqual(await ids(), ['x-s1', 'x-s4']);
  stay = 60_000;
  assert.deepEqual(await ids(), ['x-s4']);
  stay = Infinity;
  assert.deepEqual(await ids(), ['x-s1', 'x-s2', 'x-s4']);
});

test('automatic checks are left out and helpers belong to their session', async () => {
  rollout('s1', cwd, event('task_started', 30));
  rollout('g1', cwd, event('task_started', 30), { source: { subagent: { other: 'guardian' } }, thread_source: 'guardian_review' });
  rollout('h1', cwd, event('task_started', 20) + call('1', 'exec', 3), { source: { subagent: { thread_spawn: { parent_thread_id: 's1' } } }, thread_source: 'subagent' });
  const list = await reader.poll(NOW);
  assert.deepEqual(list.map((s) => [s.id, s.helpers.map((h) => h.id)]), [['x-s1', ['h1']]]);
});

test('ignored folders are dropped after their first line', async () => {
  ignored.push(cwd);
  rollout('s1', cwd, event('task_started', 30));
  assert.deepEqual(await reader.poll(NOW), []);
});

test('a first line that is not what it should be is no session', () => {
  assert.equal(parseHead(''), null);
  assert.equal(parseHead('{"type":"other","cwd":"C:\\\\x","id":"1"}'), null);
  assert.equal(parseHead('{"type":"session_meta","payload":{"id":"1"}}'), null);
});

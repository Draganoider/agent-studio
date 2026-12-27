import assert from 'node:assert/strict';
import { rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { ClaudeReader } from '../server/claude.ts';
import { Ignored } from '../server/folders.ts';
import { FakeHome, line, NOW, result, says, stamp, use } from './fake.ts';

let home: FakeHome;
let ignored: string[];
let reader: ClaudeReader;
beforeEach(() => {
  home = new FakeHome();
  ignored = [];
  reader = new ClaudeReader(home.paths.claude, new Ignored(() => ignored), home.processes);
});
afterEach(() => home.remove());

const cwd = 'C:\\made up\\castle';
const one = async (now = NOW) => (await reader.poll(now))[0]!;

test('a busy session shows its last kind of step, an idle one rests', async () => {
  home.session(11, cwd, 'aaa', 'busy', use('1', 'Read', 60, { file_path: 'x/map.ts' }) + result('1', 59) + use('2', 'Edit', 5, { file_path: 'x/king.ts' }));
  home.session(12, cwd, 'bbb', 'idle', use('1', 'Bash', 700) + result('1', 690) + says(680));
  const [a, b] = (await reader.poll(NOW)).sort((x, y) => (x.id < y.id ? -1 : 1));
  assert.equal(a!.activity, 'edit');
  assert.deepEqual(a!.steps.map((s) => s.label), ['Edited king.ts', 'Read map.ts']);
  assert.equal(a!.title, 'Session aaa');
  assert.equal(b!.activity, 'idle');
  assert.equal(b!.since, NOW - 680_000);
});

test('no message text and no output leaves the reader', async () => {
  home.session(11, cwd, 'aaa', 'busy', says(50) + use('1', 'Bash', 20, { command: 'SECRET COMMAND' }) + result('1', 10));
  assert.doesNotMatch(JSON.stringify(await reader.poll(NOW)), /SECRET/);
});

test('it follows a session that goes on', async () => {
  const path = home.session(11, cwd, 'aaa', 'busy', use('1', 'Bash', 60));
  assert.equal((await one()).activity, 'run');
  home.append(path, result('1', 50) + 'broken {\n' + use('2', 'WebSearch', 2));
  assert.equal((await one()).activity, 'web');
  home.append(path, line({ type: 'system', subtype: 'compact_boundary', timestamp: stamp(1) }));
  assert.equal((await one()).activity, 'compact');
  home.append(path, line({ type: 'kind-from-the-future', timestamp: 'never', message: 7 }));
  assert.equal((await one()).activity, 'compact');
});

test('a process that ended is gone, and so is a number that another program has now', async () => {
  home.session(11, cwd, 'aaa', 'busy', use('1', 'Bash', 5));
  home.session(12, cwd, 'bbb', 'busy', use('1', 'Bash', 5));
  home.running.set(12, NOW - 60_000);
  assert.deepEqual((await reader.poll(NOW)).map((s) => s.id), ['c-aaa']);
  home.running.delete(11);
  assert.deepEqual(await reader.poll(NOW), []);
});

test('after a crash, a number that a silent program has now does not count, but Claude Code itself may be silent', async () => {
  home.session(11, cwd, 'aaa', 'busy', use('1', 'Bash', 5));
  home.session(12, cwd, 'bbb', 'busy', use('1', 'Bash', 5));
  const silent = { alive: () => true, startTimes: async () => new Map([[12, 0]]) };
  assert.deepEqual((await new ClaudeReader(home.paths.claude, new Ignored(() => []), silent).poll(NOW)).map((s) => s.id), ['c-bbb']);
  // When nothing can be found out, for example right after the start of the computer, both are shown.
  const deaf = { alive: () => true, startTimes: async () => null };
  assert.equal((await new ClaudeReader(home.paths.claude, new Ignored(() => []), deaf).poll(NOW)).length, 2);
});

test('a session that is open in two terminals is one agent, and works when one of them does', async () => {
  home.session(11, cwd, 'aaa', 'idle', use('1', 'Bash', 5));
  home.session(12, cwd, 'aaa', 'busy', use('1', 'Bash', 5));
  home.session(13, cwd, 'aaa', 'idle', use('1', 'Bash', 5));
  const all = await reader.poll(NOW);
  assert.deepEqual(all.map((s) => [s.id, s.activity]), [['c-aaa', 'run']]);
});

test('half-written, empty and strange session files do no harm', async () => {
  home.session(11, cwd, 'aaa', 'busy', use('1', 'Bash', 5));
  await reader.poll(NOW);
  const dir = join(home.paths.claude, 'sessions');
  for (const pid of [13, 14, 15]) home.running.set(pid, NOW - 9_000_000);
  writeFileSync(join(dir, '13.json'), '');
  writeFileSync(join(dir, '14.json'), '[]');
  writeFileSync(join(dir, '15.json'), '{"sessionId":5,"cwd":null}');
  writeFileSync(join(dir, '11.json'), '{"pid":11,"sess');
  // The one that is being written stays as it was.
  assert.deepEqual((await reader.poll(NOW)).map((s) => [s.id, s.activity]), [['c-aaa', 'run']]);
});

test('a missing transcript still gives an agent', async () => {
  const path = home.session(11, cwd, 'aaa', 'busy', '');
  rmSync(path);
  assert.equal((await one()).activity, 'think');
});

test('the transcript is found when the session moved to another folder', async () => {
  const path = home.session(11, 'C:\\made up\\castle\\tower', 'aaa', 'busy', '');
  rmSync(path);
  home.write(home.transcript(cwd, 'aaa'), use('1', 'Edit', 3, { file_path: 'a.ts' }));
  assert.equal((await one()).activity, 'edit');
});

test('helpers come, work and leave', async () => {
  const path = home.session(11, cwd, 'aaa', 'busy', use('1', 'Agent', 30));
  const dir = path.replace('.jsonl', '');
  const agent = (id: string, meta: object, text: string) => {
    home.write(join(dir, 'subagents', `agent-${id}.meta.json`), JSON.stringify(meta));
    const p = home.write(join(dir, 'subagents', `agent-${id}.jsonl`), text);
    utimesSync(p, NOW / 1000, NOW / 1000);
    return p;
  };
  agent('h1', { agentType: 'Explore', description: 'Look at the towers' }, use('1', 'Grep', 4));
  agent('h2', { agentType: 'Explore', finished: true }, use('1', 'Grep', 4));
  // Never said that it finished, but has been silent for an hour.
  agent('h3', { agentType: 'Explore' }, use('1', 'Grep', 3600) + result('1', 3599));
  let s = await one();
  assert.deepEqual(s.helpers.map((h) => [h.id, h.label, h.activity]), [['h1', 'Look at the towers', 'read']]);
  // The session waits for its helper, which goes on.
  home.session(11, cwd, 'aaa', 'idle', use('1', 'Agent', 30));
  s = await one();
  assert.equal(s.activity, 'delegate');
  home.write(join(dir, 'subagents', 'agent-h1.meta.json'), JSON.stringify({ description: 'Look at the towers', finished: true }));
  s = await one();
  assert.deepEqual(s.helpers, []);
  assert.equal(s.activity, 'idle');
});

test('an ignored folder is dropped, its transcript is never opened', async () => {
  ignored.push('C:\\made up\\castle');
  home.session(11, cwd, 'aaa', 'busy', use('1', 'Bash', 5));
  home.session(12, 'c:/made up/castle/tower', 'bbb', 'busy', use('1', 'Bash', 5));
  home.session(13, 'C:\\made up\\castle-two', 'ccc', 'busy', use('1', 'Bash', 5));
  // The folder's name says nothing about the session in it, but it must not even be looked into.
  home.session(14, 'C:\\elsewhere', 'ddd', 'busy', '');
  rmSync(home.transcript('C:\\elsewhere', 'ddd'));
  home.write(home.transcript(cwd, 'ddd'), use('1', 'Edit', 5, { file_path: 'a.ts' }));
  const list = await reader.poll(NOW);
  const expected = process.platform === 'win32' ? ['c-ccc', 'c-ddd'] : ['c-bbb', 'c-ccc', 'c-ddd'];
  assert.deepEqual(list.map((s) => s.id).sort(), expected);
  assert.equal(list.find((s) => s.id === 'c-ddd')!.steps.length, 0);
});

test('another session in the same process takes its place', async () => {
  home.session(11, cwd, 'aaa', 'busy', use('1', 'Bash', 5));
  await reader.poll(NOW);
  home.session(11, cwd, 'zzz', 'busy', use('1', 'Edit', 5, { file_path: 'a.ts' }));
  assert.deepEqual((await reader.poll(NOW)).map((s) => [s.id, s.activity]), [['c-zzz', 'edit']]);
});

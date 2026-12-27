import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeTool, Track } from '../server/activity.ts';

const T = 1_900_000_000_000;

test('a tool call becomes a kind of work and a label without its content', () => {
  assert.deepEqual(describeTool('Edit', 'C:\\some where\\deep\\a.ts'), { activity: 'edit', label: 'Edited a.ts' });
  assert.deepEqual(describeTool('Read', '/home/x/b.md'), { activity: 'read', label: 'Read b.md' });
  assert.equal(describeTool('Bash').activity, 'run');
  assert.equal(describeTool('WebSearch').activity, 'web');
  assert.equal(describeTool('Agent').activity, 'delegate');
  assert.equal(describeTool('AskUserQuestion').activity, 'ask');
  assert.equal(describeTool('mcp__something__search_docs').activity, 'read');
  // A name nobody has seen before still gives something to show, and never its own text.
  assert.deepEqual(describeTool('BrandNew "thing"'), { activity: 'run', label: 'Used a tool' });
});

test('steps of the same kind count as one activity', () => {
  const t = new Track();
  t.begin('a', 'run', 'x', T);
  t.end('a', T + 1000);
  t.begin('b', 'run', 'x', T + 5000);
  assert.deepEqual(t.now(T + 6000), { activity: 'run', since: T });
  t.begin('c', 'edit', 'y', T + 9000);
  assert.deepEqual(t.now(T + 9500), { activity: 'edit', since: T + 9000 });
});

test('a long command stays a command, and silence after it is thinking', () => {
  const t = new Track();
  t.begin('a', 'run', 'x', T);
  assert.equal(t.now(T + 300_000).activity, 'run');
  t.end('a', T + 300_000);
  assert.equal(t.now(T + 303_000).activity, 'run');
  assert.equal(t.now(T + 330_000).activity, 'think');
});

test('a failure shows for a moment, a question for as long as it is open', () => {
  const t = new Track();
  t.begin('a', 'run', 'x', T);
  t.end('a', T + 1000, true);
  assert.equal(t.now(T + 2000).activity, 'error');
  assert.notEqual(t.now(T + 20_000).activity, 'error');
  t.begin('q', 'ask', 'Asked', T + 30_000);
  assert.equal(t.now(T + 900_000).activity, 'ask');
});

test('rest ends everything that was open and keeps its first time', () => {
  const t = new Track();
  t.begin('a', 'run', 'x', T);
  t.rest(T + 1000);
  t.rest(T + 5000);
  assert.equal(t.pending, false);
  assert.equal(t.restingSince, T + 1000);
});

test('the list of steps stays short', () => {
  const t = new Track();
  for (let i = 0; i < 100; i++) t.begin(String(i), i % 2 ? 'run' : 'edit', `step ${i}`, T + i * 5000);
  assert.equal(t.steps.length, 14);
  assert.equal(t.steps[0]!.label, 'step 99');
});

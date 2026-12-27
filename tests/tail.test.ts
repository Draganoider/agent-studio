import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { minutesOf, parseLines, Tail, timesSince } from '../server/tail.ts';
import { FakeHome, line, NOW, stamp } from './fake.ts';

const home = new FakeHome();
after(() => home.remove());
const file = (name: string, text: string) => home.write(join(home.root, 'tail', name), text);

test('reads only what was added, and waits for the end of a line', async () => {
  const path = file('grow.jsonl', line({ n: 1 }) + '{"n":');
  const tail = new Tail(path);
  assert.deepEqual((await tail.read())!.records, [{ n: 1 }]);
  assert.deepEqual((await tail.read())!.records, []);
  home.append(path, '2,"word":"дві"}\n' + line({ n: 3 }));
  assert.deepEqual((await tail.read())!.records, [{ n: 2, word: 'дві' }, { n: 3 }]);
});

test('a letter that is cut in two between two reads stays whole', async () => {
  const bytes = Buffer.from(line({ word: 'Ї' }));
  const path = file('cut.jsonl', '');
  writeFileSync(path, bytes.subarray(0, 10));
  const tail = new Tail(path);
  await tail.read();
  writeFileSync(path, bytes);
  assert.deepEqual((await tail.read())!.records, [{ word: 'Ї' }]);
});

test('skips broken lines', () => {
  assert.deepEqual(parseLines('{"a":1}\nnot json\n{"b":\n\n[1]\n{"c":3}'), [{ a: 1 }, { c: 3 }]);
});

test('starts again when the file became shorter, and says when it is gone', async () => {
  const path = file('short.jsonl', line({ n: 1 }) + line({ n: 2 }));
  const tail = new Tail(path);
  await tail.read();
  writeFileSync(path, line({ n: 9 }));
  const r = await tail.read();
  assert.equal(r!.restarted, true);
  assert.deepEqual(r!.records, [{ n: 9 }]);
  rmSync(path);
  assert.equal(await tail.read(), null);
});

test('reads only the end of a large file', async () => {
  const many = Array.from({ length: 5000 }, (_, i) => line({ i, pad: 'x'.repeat(50) })).join('');
  const tail = new Tail(file('large.jsonl', many), 4096);
  const { records } = (await tail.read())!;
  assert.ok(records.length > 10 && records.length < 100);
  assert.equal(records.at(-1)!.i, 4999);
});

test('finds the times since a moment from the end, also across blocks and in one very long line', async () => {
  const long = line({ timestamp: stamp(50), pad: 'y'.repeat(2_500_000) });
  const path = file('times.jsonl', line({ timestamp: stamp(9000) }) + line({ timestamp: stamp(100) }) + long + line({ timestamp: stamp(10) }));
  assert.deepEqual(await timesSince(path, NOW - 200_000), [100, 50, 10].map((s) => NOW - s * 1000));
  assert.deepEqual(await timesSince(join(home.root, 'nothing'), 0), []);
});

test('pauses do not count as work', () => {
  const m = 60_000;
  assert.equal(minutesOf([0, m, 2 * m, 60 * m, 61 * m]), 3);
});

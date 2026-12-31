import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, promises, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { request } from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { Ignored, inside, projectRoot } from '../server/folders.ts';
import { Commits } from '../server/git.ts';
import { createStudioServer, safeJoin } from '../server/http.ts';
import { StudioServer } from '../server/studio.ts';
import { STANDARD } from '../shared/options.ts';
import type { StudioAction, StudioState } from '../shared/types.ts';
import { FakeHome, line, NOW, result, stamp, use } from './fake.ts';

let home: FakeHome;
let now = NOW;
const make = () => new StudioServer(home.paths, { processes: home.processes, now: () => now });
beforeEach(() => {
  home = new FakeHome();
  now = NOW;
  home.write(join(home.paths.repo, 'rooms', 'plain', 'room.json'), '{"name":"Plain"}');
  home.write(join(home.paths.repo, 'rooms', 'plain', 'models', 'a.glb'), 'x');
});
afterEach(() => home.remove());

/** Notes every file the server opens. The readers use the same functions through 'node:fs/promises'. */
function watchReads() {
  const seen: string[] = [];
  const { open } = promises;
  promises.open = ((path: string, ...more: []) => (seen.push(String(path)), open(path, ...more))) as typeof open;
  syncBuiltinESMExports();
  return {
    stop() {
      promises.open = open;
      syncBuiltinESMExports();
      return seen;
    },
  };
}

const add = (path: string, cells: [number, number][] = [[1, 0]], more = {}): StudioAction => ({ type: 'add', path, name: 'Castle', color: '#112233', theme: 'plain', cells, counts: 'commits', period: 'total', ...more });

test('comparing folders', () => {
  assert.ok(inside('/a/b', '/a/b'));
  assert.ok(inside('/a/b/', '/a/b/c'));
  assert.ok(!inside('/a/b', '/a/bc'));
  assert.ok(!inside('', '/a'));
  assert.ok(inside('C:\\made up', '\\\\?\\C:\\made up\\inner'));
  const i = new Ignored(() => ['C:\\made up\\work']);
  assert.ok(i.hasEncoded('C--made-up-work'));
  assert.ok(i.hasEncoded('C--made-up-work-inner'));
  assert.ok(!i.hasEncoded('C--made-up-workshop'));
});

test('a worktree belongs to its project, wherever it is', async () => {
  const main = home.folder('castle');
  home.folder('castle', '.git');
  const tree = home.folder('elsewhere', 'tree');
  home.write(join(tree, '.git'), `gitdir: ${join(main, '.git', 'worktrees', 'tree')}\n`);
  assert.equal(projectRoot(join(tree)), main);
  const s = make();
  assert.deepEqual(await s.act(add(main)), { ok: true });
  home.session(1, tree, 'aaa', 'busy', use('1', 'Bash', 2));
  home.session(2, home.folder('castle', 'inner'), 'bbb', 'busy', use('1', 'Bash', 2));
  home.session(3, home.root, 'ccc', 'busy', use('1', 'Bash', 2));
  await s.refresh();
  assert.deepEqual(s.state().sessions.map((x) => [x.id, x.project]), [['c-aaa', 'castle'], ['c-bbb', 'castle'], ['c-ccc', null]]);
  assert.equal(s.state().visitors.length, 1);
});

test('rooms can be added, changed, packed away and removed, and this survives a restart', async () => {
  const a = home.folder('a');
  const b = home.folder('b');
  let s = make();
  assert.equal((await s.act(add(a))).ok, true);
  assert.equal((await s.act(add(a, [[2, 0]]))).ok, false, 'the same folder twice');
  assert.equal((await s.act(add(b))).ok, false, 'the spot is taken');
  assert.equal((await s.act(add(b, [[0, 0]]))).ok, false, 'the lounge');
  assert.equal((await s.act(add(b, [[2, 0], [-2, 0]]))).ok, false, 'two spots apart');
  assert.equal((await s.act(add(join(home.root, 'nothing'), [[2, 0]]))).ok, false, 'no folder');
  assert.equal((await s.act(add(b, [[2, 0], [2, -1]]))).ok, true);
  assert.equal((await s.act({ type: 'update', id: 'castle', cells: [[2, 0]] })).ok, false);
  assert.equal((await s.act({ type: 'update', id: 'castle', cells: [[1, 0], [1, -1]], name: 'Tower', pinned: true, color: 'red' })).ok, true);
  s = make();
  await s.refresh();
  const [p, q] = s.state().projects;
  assert.deepEqual([p!.name, p!.cells, p!.pinned, p!.color], ['Tower', [[1, 0], [1, -1]], true, '#112233']);
  assert.equal(q!.id, 'castle-2');
  assert.equal((await s.act({ type: 'archive', id: 'castle' })).ok, true);
  assert.equal(s.state().projects[0]!.status, 'archived');
  // Somebody else takes a part of its spot, so it comes back somewhere else.
  assert.equal((await s.act({ type: 'update', id: 'castle-2', cells: [[1, 0]] })).ok, true);
  assert.equal((await s.act({ type: 'unpack', id: 'castle' })).ok, true);
  const back = s.state().projects[0]!;
  assert.equal(back.cells.length, 2);
  assert.ok(!back.cells.some((c) => c[0] === 1 && c[1] === 0));
  assert.equal((await s.act({ type: 'remove', id: 'castle' })).ok, true);
  assert.equal((await s.act({ type: 'remove', id: 'castle' })).ok, false);
  assert.equal(make().settings.value.projects.length, 1);
});

test('a room without work becomes quiet, goes to the shelf, and comes back with new work', async () => {
  const a = home.folder('a');
  const s = make();
  home.write(home.transcript(a, 'old'), line({ type: 'user', cwd: a, timestamp: stamp(0) }));
  await s.act(add(a));
  await s.act(add(home.folder('b'), [[2, 0]], { name: 'Pinned' }));
  await s.act({ type: 'update', id: 'pinned', pinned: true });
  const status = () => s.state().projects.map((p) => p.status);
  assert.deepEqual(status(), ['active', 'active']);
  now = NOW + 8 * 86_400_000;
  await s.refresh();
  assert.equal(status()[0], 'quiet');
  now = NOW + 31 * 86_400_000;
  await s.refresh();
  assert.equal(status()[0], 'archived');
  assert.notEqual(status()[1], 'archived');
  home.session(1, a, 'aaa', 'busy', line({ type: 'assistant', timestamp: new Date(now).toISOString(), message: { content: [{ type: 'tool_use', id: '1', name: 'Bash', input: {} }] } }), { startedAt: now - 5000 });
  await s.refresh();
  assert.equal(status()[0], 'active');
});

test('the times on the settings page are checked, kept, and followed', async () => {
  let s = make();
  assert.deepEqual(s.state().options, STANDARD);
  const set = async (options: object) => (await s.act({ type: 'options', options } as StudioAction)).ok;
  for (const bad of [{ loungeFor: 0 }, { loungeFor: 1e9 }, { loungeFor: '60' }, { loungeAfter: null }, { loungeAfter: NaN }, { maxRooms: 0 }, { maxRooms: 'all' }, { other: 5 }, { toString: 5 }, null]) assert.equal(await set(bad as object), false, JSON.stringify(bad));
  assert.equal(await set({ loungeFor: 5, loungeAfter: null }), false, 'one bad time and none is taken');
  assert.deepEqual(s.state().options, STANDARD);
  assert.equal(await set({ loungeFor: null, quietAfter: 14 }), true);
  s = make();
  assert.deepEqual(s.state().options, { ...STANDARD, loungeFor: null, quietAfter: 14 });

  const a = home.folder('a');
  home.write(home.transcript(a, 'old'), line({ type: 'user', cwd: a, timestamp: stamp(0) }));
  await s.act(add(a));
  const status = async (days: number) => {
    now = NOW + days * 86_400_000;
    await s.refresh();
    return s.state().projects[0]!.status;
  };
  assert.equal(await status(8), 'active');
  assert.equal(await status(15), 'quiet');
  await set({ quietAfter: null, shelfAfter: null });
  assert.equal(await status(400), 'active');
  await set({ shelfAfter: 30 });
  assert.equal(await status(400), 'archived');
});

test('with a limit the rooms with the oldest work make space, and without one nothing goes', async () => {
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  const s = make();
  /** Adds a room whose project was worked on this long ago. */
  const room = async (name: string, cell: [number, number], ago: number) => {
    const path = home.folder(name);
    home.write(home.transcript(path, `s-${name}`), line({ type: 'user', cwd: path, timestamp: new Date(now - ago).toISOString() }));
    assert.deepEqual(await s.act(add(path, [cell], { name })), { ok: true });
  };
  const open = () => s.state().projects.filter((p) => p.status !== 'archived').map((p) => p.id);
  const limit = (maxRooms: number | null) => s.act({ type: 'options', options: { maxRooms } });
  const names = ['a', 'b', 'c', 'd', 'e'];
  for (const [i, n] of names.entries()) await room(n, [i + 1, 0], [5, 9, 2, 7, 1][i]! * DAY);
  now += 2 * DAY;
  await s.refresh();
  assert.deepEqual(open(), names, 'there is no limit until somebody sets one');

  await limit(5);
  assert.deepEqual(open(), names, 'as many as allowed are not too many');
  await limit(3);
  assert.deepEqual(open(), ['a', 'c', 'e'], 'b and d had the oldest work');
  await limit(null);
  assert.deepEqual(open(), ['a', 'c', 'e'], 'without the limit nobody comes back alone');
  await limit(3);

  // A new room stays, however old its project is, and the next one does not push it out at once.
  await room('f', [1, 1], 300 * DAY);
  assert.deepEqual(open(), ['c', 'e', 'f']);
  now += HOUR;
  assert.deepEqual(await s.act({ type: 'unpack', id: 'b' }), { ok: true });
  assert.deepEqual(open(), ['b', 'e', 'f']);

  // Work brings a room back. Whoever works or is pinned stays, also when that makes one too many.
  now += 2 * DAY;
  await s.act({ type: 'update', id: 'f', pinned: true });
  const step = () => line({ type: 'assistant', timestamp: new Date(now).toISOString(), message: { content: [{ type: 'tool_use', id: '1', name: 'Bash', input: {} }] } });
  for (const [i, n] of ['a', 'c', 'd'].entries()) home.session(i + 1, home.folder(n), `new-${n}`, 'busy', step(), { startedAt: now - 5000 });
  await s.refresh();
  assert.deepEqual(open(), ['a', 'c', 'd', 'f']);
  await s.refresh();
  assert.deepEqual(open(), ['a', 'c', 'd', 'f'], 'and it stays that way');
});

test('times that make no sense in the settings file do not break it', async () => {
  home.write(join(home.paths.data, 'settings.json'), JSON.stringify({ ignored: ['C:\\made up\\work'], options: { loungeAfter: 'soon', loungeFor: 100, shelfAfter: -1 }, projects: [] }));
  const s = make();
  assert.equal(s.settings.broken, false);
  // A value between the ones on offer is fine.
  assert.deepEqual(s.state().options, { ...STANDARD, loungeFor: 100 });
  assert.deepEqual(s.state().ignored, ['C:\\made up\\work']);
});

test('an ignored folder gets no room, no visitor and no commit count', async () => {
  const work = home.folder('work');
  const s = make();
  assert.equal((await s.act({ type: 'ignore', path: work })).ok, true);
  assert.equal((await s.act(add(work))).ok, false);
  home.session(1, work, 'aaa', 'busy', use('1', 'Bash', 2));
  // A worktree of the ignored project that lies outside of it.
  const tree = home.folder('tree');
  home.write(join(tree, '.git'), `gitdir: ${join(work, '.git', 'worktrees', 'tree')}\n`);
  home.session(2, tree, 'bbb', 'busy', use('1', 'Bash', 2));
  const kept = home.rollout('ccc', tree, line({ timestamp: stamp(3), type: 'event_msg', payload: { type: 'task_started' } }));
  const read = watchReads();
  await s.refresh();
  assert.deepEqual(s.state().sessions, []);
  assert.deepEqual(s.state().visitors, []);
  // Hiding them would not be enough: what they say is never opened.
  assert.deepEqual(read.stop().filter((p) => p === home.transcript(work, 'aaa') || p === home.transcript(tree, 'bbb')), []);
  rmSync(kept);
  const now2 = watchReads();
  await s.act({ type: 'unignore', path: work });
  assert.equal(s.state().sessions.length, 2);
  assert.ok(now2.stop().includes(home.transcript(tree, 'bbb')), 'the check above can see what is opened');
  // From the visitors straight onto the list.
  await s.act({ type: 'ignore', key: s.state().visitors[0]!.key });
  assert.deepEqual(s.state().sessions, []);
});

test('a folder is judged before anybody fills in a form for it', async () => {
  const work = home.folder('work');
  const boats = home.folder('paper-boats');
  const s = make();
  await s.act({ type: 'ignore', path: work });
  const check = (path: string) => s.act({ type: 'check', path });
  assert.deepEqual(await check(boats), { ok: true });
  assert.deepEqual(await check(` "${boats}" `), { ok: true }, 'as Windows copies it');
  assert.match((await check(join(boats, 'nowhere'))).error!, /no such folder/);
  assert.match((await check(work)).error!, /ignore list/);
  assert.match((await check(join(work, 'nowhere'))).error!, /ignore list/, 'the disk is not asked about an ignored folder');
  assert.equal(s.state().projects.length, 0);
  await s.act(add(boats));
  assert.match((await check(boats)).error!, /already has a room/);
});

test('a settings file that cannot be read shows nothing instead of forgetting the ignore list', async () => {
  const work = home.folder('work');
  const first = make();
  await first.act({ type: 'ignore', path: work });
  home.session(1, work, 'aaa', 'busy', use('1', 'Bash', 2));
  home.session(2, home.folder('other'), 'bbb', 'busy', use('1', 'Bash', 2));
  const path = join(home.paths.data, 'settings.json');
  const good = readFileSync(path, 'utf8');
  for (const bad of [good.slice(0, -4), '', '[]', '{"ignored": "' + work.replaceAll('\\', '/') + '"}', '{"ignored": [4]}']) {
    writeFileSync(path, bad);
    for (const s of [first, make()]) {
      await s.refresh();
      assert.deepEqual(s.state().sessions, [], bad);
      assert.match(s.state().problem ?? '', /settings file cannot be read/);
      assert.equal((await s.act({ type: 'ignore', path: home.root })).ok, false);
    }
    assert.equal(readFileSync(path, 'utf8'), bad, 'it is never written over');
  }
  writeFileSync(path, good);
  await first.refresh();
  assert.equal(first.state().problem, undefined);
  assert.deepEqual(first.state().sessions.map((x) => x.id), ['c-bbb']);
});

test('two studios on the same folder do not undo each other', async () => {
  const one = make();
  const two = make();
  await one.act(add(home.folder('a'), [[1, 0]], { name: 'One' }));
  await two.act(add(home.folder('b'), [[2, 0]], { name: 'Two' }));
  await one.act({ type: 'ignore', path: home.folder('c') });
  await two.refresh();
  assert.deepEqual(two.state().projects.map((p) => p.name), ['One', 'Two']);
  assert.equal(two.state().ignored.length, 1);
});

test('one failed look at git keeps the number of commits', async () => {
  const a = home.folder('a');
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: a, stdio: 'ignore' });
  git('init');
  git('commit', '--allow-empty', '-m', 'x');
  const c = new Commits();
  assert.equal((await c.count(a)).total, 1);
  git('commit', '--allow-empty', '-m', 'x');
  const head = readFileSync(join(a, '.git', 'HEAD'), 'utf8');
  writeFileSync(join(a, '.git', 'HEAD'), 'broken');
  assert.equal((await c.count(a)).total, 1);
  writeFileSync(join(a, '.git', 'HEAD'), head);
  assert.equal((await new Commits().count(a)).total, 2);
});

test('counts commits, sessions and hours, and reports what was done', async () => {
  const a = home.folder('a');
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: a, stdio: 'ignore' });
  git('init');
  for (let i = 0; i < 3; i++) git('commit', '--allow-empty', '-m', 'x');
  now = Date.now();
  const at = (min: number) => new Date(now - min * 60_000).toISOString();
  const minutes = Array.from({ length: 61 }, (_, i) => line({ type: 'user', cwd: a, timestamp: at(90 - i) })).join('');
  home.write(home.transcript(a, 's1'), minutes + line({ type: 'custom-title', customTitle: 'Draw the towers' }));
  home.write(home.transcript(a, 's2'), line({ type: 'user', cwd: a, timestamp: at(20 * 24 * 60) }));
  const s = make();
  await s.act(add(a));
  const count = async (counts: 'commits' | 'sessions' | 'hours', period: 'total' | 'week') => {
    await s.act({ type: 'update', id: 'castle', counts, period });
    return s.state().projects[0]!.count;
  };
  assert.equal(await count('commits', 'total'), 3);
  assert.equal(await count('commits', 'week'), 3);
  assert.equal(await count('sessions', 'total'), 2);
  assert.equal(await count('sessions', 'week'), 1);
  assert.equal(await count('hours', 'total'), 1);
  const r = await s.report(now - 2 * 3_600_000);
  assert.deepEqual(r.items.map((i) => [i.project, i.sessions, i.minutes, i.commits, i.titles]), [['castle', 1, 60, 3, ['Draw the towers']]]);
  assert.deepEqual((await s.report(now - 1000)).items.map((i) => i.sessions), r.items.length && (await s.report(now - 1000)).items.length ? [0] : []);
});

test('a settings file that cannot be read is never written over', async () => {
  const path = home.write(join(home.paths.data, 'settings.json'), '{"projects": [');
  const s = make();
  assert.equal((await s.act(add(home.folder('a')))).ok, false);
  assert.equal(readFileSync(path, 'utf8'), '{"projects": [');
  writeFileSync(path, '{"projects":[{"id":"x"},7,{"id":"ok","path":"/x","cells":[[1,0]],"color":"url(x)"}],"ignored":["/y"," "]}');
  assert.deepEqual(make().settings.value.projects.map((p) => [p.id, p.color]), [['ok', '#ffb648']]);
  assert.deepEqual(make().settings.value.ignored, ['/y']);
});

test('nothing is written outside of the app folder', async () => {
  const a = home.folder('a');
  home.session(1, a, 'aaa', 'busy', use('1', 'Bash', 2) + result('1', 1));
  const s = make();
  await s.act(add(a));
  await s.report(0);
  assert.ok(existsSync(join(home.paths.data, 'settings.json')));
  assert.deepEqual(execFileSync(process.execPath, ['-e', `console.log(require('fs').readdirSync(${JSON.stringify(a)}).length + require('fs').readdirSync(${JSON.stringify(join(home.paths.claude, 'sessions'))}).length)`]).toString().trim(), '1');
});

test('files outside of a folder cannot be reached', () => {
  const root = join(home.root, 'a');
  assert.equal(safeJoin(root, '../b'), null);
  assert.equal(safeJoin(root, '../ab/x'), null);
  assert.equal(safeJoin(root, 'x/y'), join(root, 'x', 'y'));
});

function call(port: number, path: string, headers: Record<string, string> = {}, body?: string): Promise<{ status: number; text: string }> {
  return new Promise((done, fail) => {
    const r = request({ host: '127.0.0.1', port, path, method: body === undefined ? 'GET' : 'POST', headers }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d));
      res.on('end', () => done({ status: res.statusCode!, text }));
    });
    r.on('error', fail);
    r.end(body);
  });
}

test('the page gets the state and every change of it, other pages get nothing', async () => {
  const a = home.folder('a');
  const server = createStudioServer({ port: 0, paths: home.paths, processes: home.processes, quiet: true });
  await new Promise((r) => server.once('listening', r));
  const { port, address } = server.address() as AddressInfo;
  try {
    assert.equal(address, '127.0.0.1');
    assert.equal((await call(port, '/api/state', { Host: 'evil.example' })).status, 403);
    assert.equal((await call(port, '/api/state', { Origin: 'https://evil.example' })).status, 403);
    const json = { 'Content-Type': 'application/json' };
    assert.equal((await call(port, '/api/action', { 'Content-Type': 'text/plain' }, JSON.stringify(add(a)))).status, 415);
    assert.equal((await call(port, '/api/action', { ...json, Origin: 'https://evil.example' }, JSON.stringify(add(a)))).status, 403);
    assert.equal((await call(port, '/api/action', json, '{"type":')).status, 400);
    assert.equal((await call(port, '/rooms/plain/room.json')).text, '{"name":"Plain"}');
    assert.equal((await call(port, '/rooms/plain/models/..%2f..%2f..%2fsettings.json')).status, 404);

    const events: StudioState[] = [];
    const seen = new Promise<void>((done, fail) => {
      const timer = setTimeout(() => fail(new Error('no second state')), 8000);
      const r = request({ host: '127.0.0.1', port, path: '/api/events' }, (res) => {
        let text = '';
        res.on('data', (d) => {
          text += d;
          for (let i = text.indexOf('\n\n'); i >= 0; i = text.indexOf('\n\n')) {
            const m = /^data: (.*)$/m.exec(text.slice(0, i));
            text = text.slice(i + 2);
            if (m) events.push(JSON.parse(m[1]!) as StudioState);
            if (events.length === 1 && m) void call(port, '/api/action', json, JSON.stringify(add(a)));
            if (events.at(-1)?.projects.length) {
              clearTimeout(timer);
              r.destroy();
              done();
              return;
            }
          }
        });
        res.on('error', () => {});
      });
      r.on('error', () => {});
      r.end();
    });
    await seen;
    assert.equal(events[0]!.projects.length, 0);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

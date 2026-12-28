import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { giveRoom } from '../kit/use.ts';
import { createStudioServer } from '../server/http.ts';
import type { Project } from '../server/settings.ts';
import type { StudioState } from '../shared/types.ts';
import { FakeHome } from './fake.ts';

let home: FakeHome;
/** Nothing listens on this port, so the studio counts as not running. */
const OFF = 1;
const settings = () => JSON.parse(readFileSync(join(home.paths.data, 'settings.json'), 'utf8')) as { projects: Project[]; ignored: string[] };
const room = (id: string, root = home.paths.data) => {
  home.write(join(root, 'rooms', id, 'room.json'), `{"name":"The ${id}"}`);
  home.write(join(root, 'rooms', id, 'models', 'a.glb'), 'x');
  return join(root, 'rooms', id);
};
const use = (id: string, who: string, wish = {}, port = OFF) => giveRoom(home.paths, port, join(home.paths.data, 'rooms', id), who, wish);

beforeEach(() => {
  home = new FakeHome();
  room('plain', home.paths.repo);
  room('garden');
  room('harbour');
});
afterEach(() => home.remove());

test('a project that the studio does not know is added together with its room', async () => {
  const a = home.folder('paper-boats');
  const b = home.folder('moon_base');
  const first = await use('harbour', a);
  assert.equal(first.ok, true, first.text);
  assert.match(first.text, /Paper boats .*The harbour.*next start/);
  assert.equal((await use('garden', b, { name: 'Moon', color: '#123456' })).ok, true);
  const [p, q] = settings().projects;
  assert.deepEqual([p!.id, p!.name, p!.path, p!.theme], ['paper-boats', 'Paper boats', a, 'harbour']);
  assert.deepEqual([q!.name, q!.color, q!.theme], ['Moon', '#123456', 'garden']);
  assert.match(p!.color, /^#[0-9a-f]{6}$/);
  assert.notDeepEqual(p!.cells, q!.cells, 'each has its own spot');
});

test('the studio that runs shows the room at once, with its theme', async () => {
  const server = createStudioServer({ port: 0, paths: home.paths, processes: home.processes, quiet: true });
  await new Promise((done) => server.once('listening', done));
  const { port } = server.address() as AddressInfo;
  const state = async () => (await (await fetch(`http://127.0.0.1:${port}/api/state`)).json()) as StudioState;
  try {
    assert.equal((await state()).projects.length, 0);
    // Finished only now: the studio has not seen this room yet.
    room('tower');
    const r = await use('tower', home.folder('castle'), {}, port);
    assert.ok(r.ok && /in the hall now/.test(r.text), r.text);
    const [p] = (await state()).projects;
    assert.deepEqual([p!.id, p!.theme], ['castle', 'tower']);
  } finally {
    await new Promise((done) => (server.close(done), server.closeAllConnections()));
  }
});

test('a project that is there already gets the room and stays as it is, whatever folder of it is named', async () => {
  const main = home.folder('castle');
  home.folder('castle', '.git');
  const tree = home.folder('elsewhere', 'tree');
  home.write(join(tree, '.git'), `gitdir: ${join(main, '.git', 'worktrees', 'tree')}\n`);
  assert.equal((await use('harbour', tree)).ok, true);
  assert.equal(settings().projects[0]!.path, main, 'a worktree is not a project of its own');
  const { theme: _, ...before } = settings().projects[0]!;
  for (const who of ['castle', main, home.folder('castle', 'inner'), tree, `"${main}"`]) {
    await use('harbour', 'castle');
    const r = await use('garden', who);
    assert.equal(r.ok, true, r.text);
    const { theme, ...after } = settings().projects[0]!;
    assert.equal(theme, 'garden', who);
    assert.deepEqual(after, before);
  }
  // A repository inside of a project is its own project, a plain folder is not.
  home.folder('castle', 'tools', '.git');
  assert.equal((await use('harbour', join(main, 'tools'))).ok, true);
  assert.deepEqual(settings().projects.map((p) => [p.name, p.theme]), [['Castle', 'garden'], ['Tools', 'harbour']]);
});

test('a room for an archived project brings it back', async () => {
  const a = home.folder('castle');
  await use('harbour', a);
  const all = settings();
  all.projects[0]!.archived = true;
  home.write(join(home.paths.data, 'settings.json'), JSON.stringify(all));
  assert.equal((await use('garden', a)).ok, true);
  assert.deepEqual([settings().projects[0]!.archived, settings().projects[0]!.theme], [false, 'garden']);
});

test('what cannot work is refused with words, and nothing changes', async () => {
  const secret = home.folder('secret', 'inner');
  home.write(join(home.paths.data, 'settings.json'), JSON.stringify({ ignored: [join(home.root, 'secret')], projects: [] }));
  const before = readFileSync(join(home.paths.data, 'settings.json'), 'utf8');
  const refused = async (words: RegExp, id: string, who: string, wish = {}) => {
    const r = await use(id, who, wish);
    assert.equal(r.ok, false);
    assert.match(r.text, words);
  };
  await refused(/ignore list/, 'garden', secret);
  await refused(/ignore list/, 'garden', join(home.root, 'secret', 'not there'));
  await refused(/no project "nobody"/, 'garden', 'nobody');
  await refused(/cannot show/, 'missing', home.folder('a'));
  await refused(/colour/, 'garden', home.folder('a'), { color: 'red' });
  home.write(join(home.paths.data, 'rooms', 'broken', 'room.json'), '{');
  await refused(/cannot show/, 'broken', home.folder('a'));
  const outside = await giveRoom(home.paths, OFF, room('garden', home.folder('b')), home.folder('a'), {});
  assert.match(outside.text, /its place is/);
  assert.equal(readFileSync(join(home.paths.data, 'settings.json'), 'utf8'), before);
  // A settings file that nobody can read is never written over: it holds the ignore list.
  home.write(join(home.paths.data, 'settings.json'), '{ "ignored": ');
  await refused(/cannot be read/, 'garden', home.folder('a'));
  assert.ok(existsSync(join(home.paths.data, 'settings.json')));
});

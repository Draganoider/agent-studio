/**
 * Drives the real page in a real browser against a real server that only sees made-up sessions.
 * It needs a graphics card and Chrome or Edge, so it is not part of "npm test":
 *
 *   npm run test:page
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { encoded } from '../../server/folders.ts';
import { openBrowser } from '../../scripts/shot.mjs';

const REPO = join(import.meta.dirname, '..', '..');
const SHOTS = join(REPO, '.scratch', 'shots', 'page');
const PORT = 4899;
const BASE = `http://127.0.0.1:${PORT}`;
const root = mkdtempSync(join(tmpdir(), 'agent-studio-page-'));
const children: ChildProcess[] = [];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** `daysAgo` is how old its commits are. */
function project(name: string, commits: number, daysAgo = 0): string {
  const p = join(root, 'projects', name);
  mkdirSync(p, { recursive: true });
  const date = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
  const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=Nobody', '-c', 'user.email=nobody@example.com', '-C', p, ...a], { stdio: 'ignore', env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
  git('init', '-q');
  for (let i = 0; i < commits; i++) git('commit', '-q', '--allow-empty', '-m', `Step ${i + 1}`);
  return p;
}

/** An open Claude Code session: a real process that does nothing, with made-up files. */
class FakeSession {
  readonly child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1e6)'], { stdio: 'ignore' });
  readonly startedAt = Date.now() + 500;
  readonly transcript: string;
  readonly id: string;
  readonly cwd: string;
  readonly name: string;
  constructor(id: string, cwd: string, name: string, status = 'busy', ago = 0) {
    this.id = id;
    this.cwd = cwd;
    this.name = name;
    children.push(this.child);
    this.transcript = join(root, 'claude', 'projects', encoded(cwd), `${id}.jsonl`);
    this.status(status);
    this.write({ type: 'user', timestamp: new Date(Date.now() - ago).toISOString(), message: { role: 'user', content: 'made up' } });
  }
  status(status: string) {
    const file = join(root, 'claude', 'sessions', `${this.child.pid}.json`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ pid: this.child.pid, sessionId: this.id, cwd: this.cwd, status, startedAt: this.startedAt, name: this.name }));
  }
  write(v: Record<string, unknown>, file = this.transcript) {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, JSON.stringify({ timestamp: new Date().toISOString(), ...v }) + '\n');
  }
  use(name: string, input: Record<string, unknown> = {}, file = this.transcript) {
    this.write({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: `t${Math.random()}`, name, input }] } }, file);
  }
  end() {
    this.child.kill();
    rmSync(join(root, 'claude', 'sessions', `${this.child.pid}.json`), { force: true });
  }
}

let server: ChildProcess;
async function startServer() {
  server = spawn(process.execPath, ['server/index.ts'], {
    cwd: REPO,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, AGENT_STUDIO_PORT: String(PORT), AGENT_STUDIO_HOME: join(root, 'studio'), CLAUDE_CONFIG_DIR: join(root, 'claude'), CODEX_HOME: join(root, 'codex'), APPDATA: join(root, 'windows') },
  });
  let text = '';
  server.stdout!.on('data', (d) => (text += d));
  server.stderr!.on('data', (d) => (text += d));
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${BASE}/api/health`).then((r) => r.ok).catch(() => false)) return;
    await sleep(100);
  }
  throw new Error('The server did not start:\n' + text);
}

const browser = await openBrowser({ width: 1440, height: 860 });
let page: Awaited<ReturnType<typeof browser.page>>;
const js = <T,>(code: string): Promise<T> => page.evaluate(code) as Promise<T>;
const click = (selector: string, words = '') =>
  js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(selector)})].find((x) => x.textContent.includes(${JSON.stringify(words)})); if (!e) throw new Error('nothing to click: ${selector} ${words}'); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); })()`);
const type = (field: string, text: string) =>
  js(`(() => { const i = document.querySelector('.big-map input[name=${field}]'); i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const submit = () => js(`document.querySelector('.big-map input[name=path]').form.requestSubmit()`);
/** A click as a hand makes it: the button is down for a moment. */
async function slowClick(selector: string, hold: number) {
  const [x, y] = await js<[number, number]>(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const mouse = (t: string, o = {}) => page.send('Input.dispatchMouseEvent', { type: t, x, y, ...o });
  await mouse('mouseMoved');
  await mouse('mousePressed', { button: 'left', buttons: 1, clickCount: 1 });
  await sleep(hold);
  await mouse('mouseReleased', { button: 'left', clickCount: 1 });
}
async function until(what: string, code: string, seconds = 12) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await js<boolean>(`!!(${code})`).catch(() => false)) return;
    await sleep(100);
  }
  await page.shot(join(SHOTS, 'failed.png'));
  throw new Error(`Never happened: ${what}`);
}
const settings = () => JSON.parse(readFileSync(join(root, 'studio', 'settings.json'), 'utf8')) as { options: Record<string, number | null>; projects: { id: string; cells: number[][]; pinned: boolean; archived?: boolean; name: string }[] };
const WORKERS = '[...studio.director.workers.values()]';
const VIEW = `(({ x, z, turn, distance }) => ({ x, z, turn, distance }))(studio.rig.view)`;
type View = { x: number; z: number; turn: number; distance: number };
/** Holds a key down. The letter is a Russian one: only the place on the keyboard counts. */
async function hold(code: string, ms: number, modifiers = 0): Promise<[View, View]> {
  const before = await js<View>(VIEW);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: 'ц', modifiers });
  await sleep(ms);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: 'ц', modifiers });
  await until('the camera has come to rest', `Math.hypot(studio.rig.goal.x - studio.rig.view.x, studio.rig.goal.z - studio.rig.view.z) < 0.01`, 3);
  return [before, await js<View>(VIEW)];
}

let failed = false;
async function step(name: string, run: () => Promise<void>) {
  if (failed) return;
  const t = Date.now();
  try {
    await run();
    console.log(`ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  } catch (e) {
    failed = true;
    console.log(`FAIL  ${name}\n      ${(e as Error).stack}`);
  }
}

const boats = project('paper-boats', 12);
const garden = project('moon-garden', 3);
let a!: FakeSession;
let b!: FakeSession;

try {
  await startServer();
  page = await browser.page(`${BASE}/?hour=14`, { width: 1440, height: 860 });
  await step('an empty studio opens', async () => {
    assert.ok(await page.ready());
    await until('it says how to begin', `document.querySelector('.hello.on')`);
    assert.equal(await js(`document.querySelector('.hello.on a').href`), `${BASE}/?demo`);
    await sleep(700);
    await page.shot(join(SHOTS, '1-empty.png'));
  });
  await step('a new session walks in through the door and sits with the visitors', async () => {
    a = new FakeSession('aaaa', boats, 'Fold the mast');
    a.use('Edit', { file_path: join(boats, 'mast.ts') });
    await until('the worker appears', `${WORKERS}.some((w) => w.actor)`);
    const [z, door] = await js<[number, number]>(`[${WORKERS}[0].actor.z, studio.hall.door[1]]`);
    assert.ok(Math.abs(z - door) < 6, `it starts at ${z}, the door is at ${door}`);
    await until('the folder has a sign', `[...document.querySelectorAll('#signs *')].some((x) => x.textContent.includes('paper-boats'))`);
    await until('it sits down', `!${WORKERS}[0].actor.walking`, 25);
    assert.equal(await js(`${WORKERS}[0].home.id`), 'visitors');
  });
  await step('a visitor gets a room on the big map', async () => {
    await click('button', 'Map');
    await page.shot(join(SHOTS, '2-map.png'));
    await click('.big-map button', 'Add');
    await click('.big-map button', 'Build the room');
    await until('the room is there', `studio.rooms.has('paper-boats') && !document.querySelector('.hello.on')`);
    await until('the worker moved in', `${WORKERS}[0].home.id === 'paper-boats'`);
    assert.equal(settings().projects[0]!.name, 'Paper boats');
  });
  await step('a second project is added by its folder', async () => {
    // Windows copies a path with quotes around it.
    await type('path', `"${garden}"`);
    await submit();
    await until('the form is there', `document.querySelector('.editor input[name=name]')?.value === 'Moon garden'`);
    await click('.big-map button', 'Large');
    await click('.big-map button', 'Build the room');
    await until('the room is there', `studio.rooms.has('moon-garden') && !document.querySelector('.editor')`);
    assert.equal(settings().projects[1]!.cells.length, 3);
  });
  await step('a folder that does not exist is refused with words', async () => {
    await type('path', join(root, 'nowhere'));
    await submit();
    await until('an error is shown', `document.querySelector('.big-map .error')`);
    assert.equal(await js(`document.querySelector('.editor')`), null, 'nobody fills in a form for it');
    assert.equal(await js(`document.querySelector('.big-map input[name=path]').value`), join(root, 'nowhere'), 'what was typed is still there');
    await type('path', garden);
    await submit();
    await until('it says that there is a room already', `document.querySelector('.big-map .error')?.textContent.includes('already')`);
  });
  await step('a slow click, the keyboard and a half-filled form survive the redraws', async () => {
    await js(`document.activeElement.blur()`);
    await js(`document.querySelector('.big-map .edit').focus()`);
    // The first room, and long enough for several redraws while the button is down.
    await slowClick('.big-map .comb g.room path', 2600);
    await until('the click counts', `!document.querySelector('.big-map.on') && document.querySelector('.panel.on')`, 3);
    await slowClick('.panel .actions button', 2600);
    await until('the editor opens', `document.querySelector('.big-map.on .editor')`, 3);
    await type('name', 'Half a name');
    await js(`document.querySelector('.editor .themes button').focus()`);
    await sleep(2200);
    assert.ok(await js(`document.activeElement.matches('.editor .themes button')`), 'the keyboard is where it was');
    await js(`void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
    await until('the map is closed', `!document.querySelector('.big-map.on')`);
    await click('button', 'Map');
    assert.equal(await js(`document.querySelector('.editor input[name=name]')?.value`), 'Half a name');
    await click('.big-map button', 'All rooms');
  });
  await step('a room is made bigger, moved, renamed and pinned', async () => {
    const before = settings().projects[0]!.cells;
    await click('.big-map li:has(button.edit) button.edit', 'Change');
    await until('the editor is open', `document.querySelector('.editor')`);
    const name = await js<string>(`document.querySelector('.editor input[name=name]').value`);
    await js(`(() => { const i = document.querySelector('.editor input[name=name]'); i.value = 'Boats'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click('.editor button', 'Medium');
    await page.shot(join(SHOTS, '3-change.png'));
    // The last free spot is far away from where the room is now.
    await js(`(() => { const l = [...document.querySelectorAll('.big-map .cell.open')]; l.at(-1).dispatchEvent(new MouseEvent('click', { bubbles: true })); })()`);
    await click('.editor button.main', 'Save and move');
    await until('it is saved', `!document.querySelector('.editor')`);
    const p = settings().projects.find((x) => x.name === 'Boats')!;
    assert.equal(p.cells.length, 2);
    assert.notDeepEqual(p.cells, before, name);
    await click('.big-map li:has(button.edit) button.edit', 'Change');
    await click('.editor button', 'Pin');
    await until('it is pinned', `[...document.querySelectorAll('.editor button')].some((x) => x.textContent === 'Unpin')`);
    await click('.big-map button.close');
  });
  await step('a helper comes, works at its own desk, and leaves when it is done', async () => {
    const file = join(a.transcript.replace(/\.jsonl$/, ''), 'subagents', 'agent-h1.jsonl');
    a.write({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'task1', name: 'Agent', input: { description: 'Look for sails', prompt: 'made up' } }] } });
    a.use('Read', { file_path: 'x.ts' }, file);
    writeFileSync(file.replace('.jsonl', '.meta.json'), JSON.stringify({ agentType: 'Explore', description: 'Look for sails', toolUseId: 'task1' }));
    await until('the helper is there', `${WORKERS}[0].helpers.size === 1`);
    await until('its desk has grown', `[...studio.rooms.get(${WORKERS}[0].home.id).room.helperSeats].some((s) => s.screen)`);
    a.write({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'task1', content: 'made up' }] } });
    writeFileSync(file.replace('.jsonl', '.meta.json'), JSON.stringify({ agentType: 'Explore', description: 'Look for sails', toolUseId: 'task1', finished: true }));
    await until('it has left', `${WORKERS}[0].helpers.size === 0`, 25);
  });
  await step('a room is packed onto the shelf and unpacked again', async () => {
    await click('button', 'Map');
    await js(`[...document.querySelectorAll('.big-map li')].find((x) => x.textContent.includes('Moon garden')).querySelector('.edit').click()`);
    await click('.editor button', 'Archive');
    await until('the room has gone', `!studio.rooms.has('moon-garden')`);
    await until('a tiny one stands on the shelf', `studio.minis.has('moon-garden')`);
    await click('.big-map button', 'Unpack');
    await until('the room is back', `studio.rooms.has('moon-garden') && !studio.minis.has('moon-garden')`);
    await click('.big-map button.close');
  });
  await step('the page survives a restart of the server, and nothing is lost', async () => {
    const before = settings();
    server.kill();
    await until('the page says so', `document.querySelector('.banner.on')`);
    await sleep(1500);
    await startServer();
    await until('the page goes on', `!document.querySelector('.banner.on')`, 15);
    assert.deepEqual(settings(), before);
    assert.equal(await js(`studio.rooms.size`), 2);
    assert.equal(await js(`${WORKERS}.filter((w) => w.actor).length`), 1);
  });
  await step('work starts in the second room, and clicking the small map flies there', async () => {
    b = new FakeSession('bbbb', garden, 'Plant the moon');
    b.use('Bash', { command: 'made up' });
    await until('both are working', `${WORKERS}.length === 2`);
    await js(`studio.flyTo('lounge')`);
    await until('the small map is there', `document.querySelector('.small-map.on g.room')`);
    await js(`[...document.querySelectorAll('.small-map g.room')].at(-1).dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await until('the panel shows the room', `document.querySelector('.panel.on h2')`);
    await sleep(1200);
    await page.shot(join(SHOTS, '4-room.png'));
  });
  await step('W, A, S and D move the camera as seen from it, and nothing else does', async () => {
    await js(`studio.flyTo('lounge')`);
    for (const turn of [0, 2]) {
      await js(`studio.rig.jump({ x: 0, z: 0, distance: 31, turn: ${turn} })`);
      const ways: [string, number, number][] = [['KeyW', 0, 1], ['KeyS', 0, -1], ['KeyD', 1, 0], ['KeyA', -1, 0]];
      for (const [code, right, ahead] of ways) {
        const [p, q] = await hold(code, 300);
        const [dx, dz] = [q.x - p.x, q.z - p.z];
        const went = [dx * Math.cos(turn) - dz * Math.sin(turn), -dx * Math.sin(turn) - dz * Math.cos(turn)];
        const far = Math.hypot(dx, dz);
        assert.ok(far > 1.5 && far < 14, `${code} went ${far} m`);
        assert.ok(went[0]! * right + went[1]! * ahead > far * 0.98, `${code} at ${turn} went ${went}`);
        assert.ok(Math.abs(q.distance - p.distance) < 0.1 && Math.abs(q.turn - p.turn) < 0.01, 'only the place changes');
      }
    }
    const still = ([p, q]: [View, View]) => Math.hypot(p.x - q.x, p.z - q.z) < 0.05;
    assert.ok(still(await hold('KeyS', 300, 2)), 'Ctrl+S is not for the camera');
    // However long it is held, the hall stays in sight.
    await hold('KeyW', 4000);
    assert.ok(await js(`Math.hypot(studio.rig.view.x, studio.rig.view.z) <= studio.hall.half + 0.1`), 'it stays in the hall');
    await click('button', 'Map');
    await js(`document.querySelector('.big-map input[name=search]').focus()`);
    assert.ok(still(await hold('KeyS', 300)), 'typing in the search does not move it');
    await js(`document.activeElement.blur()`);
    assert.ok(still(await hold('KeyS', 300)), 'neither does anything while the map is open');
    await click('.big-map button.close');
    assert.ok(!still(await hold('KeyS', 300)), 'it works again afterwards');
    // Whoever moved away by hand is not pulled back when the window changes its size.
    await js(`studio.overview(true)`);
    const [, there] = await hold('KeyD', 500);
    await js(`void dispatchEvent(new Event('resize'))`);
    await sleep(900);
    assert.ok(still([there, await js<View>(VIEW)]), 'it stays where it was');
    await js(`void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
    await until('Esc shows everything again', `!document.querySelector('.back.on')`);
  });
  await step('a session that ends leaves through the door', async () => {
    a.end();
    await until('it walks out', `${WORKERS}.length === 1`, 30);
    await until('nobody is left behind', `(studio.director.leaving?.length ?? studio.director.leaving?.size ?? 0) === 0`, 40);
  });
  await step('the settings page decides how long agents stay in the lounge', async () => {
    const choose = (name: string, value: string) =>
      js(`(() => { const f = document.querySelector('.settings select[name=${name}]'); f.value = ${JSON.stringify(value)}; if (f.value !== ${JSON.stringify(value)}) throw new Error('not on offer'); f.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    const c = new FakeSession('cccc', garden, 'Long ago', 'idle', 3 * 3600_000);
    const who = `${WORKERS}.find((w) => w.session.id === 'c-cccc')`;
    await until('the session is known', who);
    assert.equal(await js(`${who}.resting`), 'away', 'three hours are too long for the standard');
    await slowClick('.strip .gear', 60);
    await until('the page is open', `document.querySelector('.settings.on') && getComputedStyle(document.querySelector('.settings')).opacity === '1'`);
    await page.shot(join(SHOTS, '5-settings.png'));
    assert.ok(await js(`document.querySelector('.settings .actions button').disabled`), 'nothing to go back to yet');
    await choose('loungeFor', '240');
    await until('it is saved', `studio.state.options.loungeFor === 240`);
    assert.equal(settings().options.loungeFor, 240);
    await until('the agent comes in and goes to the lounge', `${who}.resting === 'lounge'`, 5);
    assert.ok(await js(`document.querySelector('.settings.on')`), 'the page stays open');
    await choose('loungeAfter', '120');
    await choose('loungeFor', 'null');
    await until('both are saved', `studio.state.options.loungeAfter === 120 && studio.state.options.loungeFor === null`);
    await choose('maxRooms', '8');
    await until('so is the limit for rooms', `studio.state.options.maxRooms === 8`);
    await js(`document.querySelector('.settings .actions button').click()`);
    await until('the standard is back', `studio.state.options.loungeFor === 60 && studio.state.options.maxRooms === null && document.querySelector('.settings select[name=loungeFor]').value === '60'`);
    await until('the agent goes home', `${who}.resting === 'away' && !${who}.actor`, 5);
    if (process.platform === 'win32') {
      const link = join(root, 'windows', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Agent Studio.lnk');
      await choose('startup', 'quiet');
      await until('the studio starts with Windows', `studio.state.startup === 'quiet' && !document.querySelector('.settings select[name=startup]').disabled`, 25);
      assert.ok(existsSync(link));
      await page.shot(join(SHOTS, '5-settings-startup.png'));
      await choose('startup', 'off');
      await until('and no longer', `studio.state.startup === 'off'`);
      assert.ok(!existsSync(link));
    }
    await js(`void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
    await until('Esc closes it', `!document.querySelector('.settings.on')`);
    c.end();
    await until('the session is gone', `!${who}`);
    await until('nobody is left behind', `studio.director.leaving.size === 0`, 40);
  });
  await step('the filter draws only what was active lately, and gives everything back', async () => {
    const choose = (value: string) => js(`(() => { const f = document.querySelector('.strip select'); f.value = ${JSON.stringify(value)}; f.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    const rooms = () => js<string[]>(`[...studio.rooms.keys()].sort()`);
    const all = await rooms();
    const attic = project('old-attic', 2, 5);
    const c = new FakeSession('dddd', attic, 'Dust the attic', 'idle', 5 * 86_400_000);
    await until('the visitor is known', `studio.state.visitors.some((v) => v.name === 'old-attic')`);
    await choose('hour');
    await until('the filter is on', `document.querySelector('.strip select.on')`);
    assert.equal(await js(`studio.director.workers.has('c-dddd')`), false, 'who rests for days is not drawn');
    await click('button', 'Map');
    await type('path', attic);
    await submit();
    await click('.big-map button', 'Build the room').catch(() => sleep(500).then(() => click('.big-map button', 'Build the room')));
    await until('a room that was just added is shown', `studio.rooms.has('old-attic')`);
    await click('.big-map button.close');
    await js(`studio.flyTo('old-attic')`);
    await choose('3hours');
    await until('the old room is packed away', `!studio.rooms.has('old-attic')`);
    // After a choice with the mouse the keys are for the camera again, after one with the keyboard they are not.
    const focused = (by: string) => js<boolean>(`(() => { const f = document.querySelector('.strip select'); f.focus(); f.dispatchEvent(new Event('${by}', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); const on = document.activeElement === f; f.blur(); return on; })()`);
    assert.deepEqual([await focused('pointerdown'), await focused('keydown')], [false, true]);
    await until('nobody looks at an empty spot', `studio.selected === null && !document.querySelector('.panel.on')`);
    assert.deepEqual(await rooms(), all, 'the others stay');
    await sleep(1500);
    await page.shot(join(SHOTS, '6-filter.png'));
    await click('button', 'Map');
    assert.ok(await js(`document.querySelectorAll('.big-map g.room.hidden').length === 1`), 'the map still knows where it is');
    assert.ok(await js(`[...document.querySelectorAll('.big-map li')].some((x) => x.textContent.includes('Old attic') && x.textContent.includes('5 days ago'))`));
    await sleep(400);
    await page.shot(join(SHOTS, '6-filter-map.png'));
    const spot = settings().projects.find((p) => p.id === 'old-attic')!.cells;
    // Somebody saves the settings file half-written, and then again as it was.
    const file = join(root, 'studio', 'settings.json');
    const good = readFileSync(file, 'utf8');
    writeFileSync(file, '{');
    await until('nothing is shown', `studio.state.problem && studio.rooms.size === 0`);
    writeFileSync(file, good);
    await until('the rooms are back', `!studio.state.problem && studio.rooms.size === ${all.length}`);
    await sleep(1000);
    assert.deepEqual(await rooms(), all, 'but not the hidden one');
    await click('.big-map li button.edit', 'Change');
    assert.equal(await js(`studio.ui.state.projects.length`), all.length + 1, 'its spot is not offered to others');
    await click('.big-map button', 'All rooms');
    await click('.big-map button.close');
    await js(`location.reload()`);
    await sleep(800);
    await page.ready();
    assert.deepEqual([await js(`document.querySelector('.strip select').value`), await rooms()], ['3hours', all], 'the choice is kept');
    await choose('week');
    await until('the room is back', `studio.rooms.has('old-attic')`);
    assert.deepEqual(settings().projects.find((p) => p.id === 'old-attic')!.cells, spot, 'in its old place');
    await choose('all');
    c.end();
    await js(`studio.source.act({ type: 'remove', id: 'old-attic' })`);
    await until('the attic is gone', `!studio.rooms.has('old-attic')`);
  });
  await step('every room fits into a narrow window too', async () => {
    const size = (width: number, height: number) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await js(`void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
    await size(360, 800);
    // The corners of all rooms, in parts of the window: 0 is the left edge and 1 the right one.
    const across = `(() => { const V = studio.stage.camera.position.constructor; return studio.platforms.flat().map(([x, z]) => (new V(x, 0.3, z).project(studio.stage.camera).x + 1) / 2); })()`;
    assert.ok(await js(`(({ left, right }) => left >= 0 && right <= innerWidth)(document.querySelector('.strip').getBoundingClientRect())`), 'the strip fits');
    await until('all of them are inside', `innerWidth === 360 && ${across}.every((x) => x > 0 && x < 1)`, 10);
    await page.shot(join(SHOTS, '5-narrow.png'));
    await size(1440, 860);
    await until('the window is wide again', `innerWidth === 1440`);
  });
  await step('a room is removed, and the project itself is not touched', async () => {
    await js(`window.confirm = () => true`);
    await click('button', 'Map');
    await js(`[...document.querySelectorAll('.big-map li')].find((x) => x.textContent.includes('Boats')).querySelector('.edit').click()`);
    await click('.editor button', 'Remove');
    await until('the room has gone', `studio.rooms.size === 1`);
    assert.equal(settings().projects.length, 1);
    assert.equal(execFileSync('git', ['-C', boats, 'rev-list', '--count', 'HEAD'], { encoding: 'utf8' }).trim(), '12');
    await click('.big-map button.close');
  });
  await step('a room that was made for another project comes into the hall by itself', async () => {
    const pool = project('tide-pool', 60);
    const room = join(root, 'studio', 'rooms', 'pool-room');
    cpSync(join(REPO, 'rooms', 'reef'), room, { recursive: true, filter: (p) => !/[\\/](shots|source)$/.test(p) });
    writeFileSync(join(room, 'room.json'), readFileSync(join(room, 'room.json'), 'utf8').replace(/"name": "[^"]*"/, '"name": "Pool room"'));
    assert.equal(await js(`studio.rooms.has('tide-pool')`), false);
    const said = execFileSync(process.execPath, [join(REPO, 'kit', 'kit.ts'), 'use', 'pool-room', '.'], { cwd: pool, encoding: 'utf8', env: { ...process.env, AGENT_STUDIO_PORT: String(PORT), AGENT_STUDIO_HOME: join(root, 'studio') } });
    assert.match(said, /in the hall now/);
    await until('the room is there with its own theme', `studio.rooms.get('tide-pool')?.theme.name === 'Pool room'`);
    assert.equal(settings().projects.at(-1)!.name, 'Tide pool');
    await sleep(2500);
    await page.shot(join(SHOTS, '6-new-room.png'));
    await js(`studio.flyTo('tide-pool')`);
    await sleep(2000);
    await page.shot(join(SHOTS, '6-new-room-close.png'));
    await js(`void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  });
  await step('after a while away, the meeting tells what happened, also in rooms that the filter hides', async () => {
    const night = project('night-shift', 2, 3 / 24);
    await js(`studio.source.act(${JSON.stringify({ type: 'add', path: night, name: 'Night shift', color: '#8f7ae5', theme: 'plain', cells: [[-2, 0]], counts: 'commits', period: 'total' })})`);
    await js(`localStorage.setItem('agent-studio.recent', 'hour')`);
    await js(`localStorage.setItem('agent-studio.last-visit', String(Date.now() - 5 * 3600_000))`);
    await js(`location.reload()`);
    await sleep(800);
    await page.ready();
    await until('a card is shown', `document.querySelector('.news.on')`);
    assert.equal(await js(`studio.rooms.has('night-shift')`), false);
    assert.ok(await js(`studio.news.speakers.some((s) => s.item.project === 'night-shift')`), 'it sends a speaker without its room');
    assert.equal(await js(`studio.news.speakers.length`), await js(`document.querySelectorAll('.news li').length`), 'everybody on the card speaks');
    await sleep(1500);
    await page.shot(join(SHOTS, '5-news.png'));
  });
  if (!failed) assert.deepEqual(page.logs.filter((l: string) => !/net::ERR_/.test(l)), [], 'the console has messages');
} catch (e) {
  failed = true;
  console.log((e as Error).stack);
} finally {
  if (failed && page!) console.log('console:', page.logs);
  await browser.close();
  for (const c of children) c.kill();
  server!?.kill();
  await sleep(300);
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(failed ? '\nThe page test failed.' : '\nThe page works.');
process.exit(failed ? 1 : 0);

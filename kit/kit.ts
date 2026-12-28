/**
 * The room kit: makes, builds, checks and shows rooms. Read kit/README.md first.
 *
 *   node kit/kit.ts new <room> [--name="My room"]      a new room, a copy of the plain one to change
 *   node kit/kit.ts build <room> [model ...]           runs the room's Blender script (or --blend=file.blend)
 *   node kit/kit.ts blend <room> [--out=file.blend]    puts all models into a .blend file for modelling by hand
 *   node kit/kit.ts check <room>                       says what is wrong and how to fix it
 *   node kit/kit.ts free <room>                        where decor still fits, and how wide it may be
 *   node kit/kit.ts shot <room> [set ...] [--out=dir]  pictures: room, night, close, agents, stages, hall; also models (one by
 *                                                      one, best while modelling), sizes, all, a single picture (size-2),
 *                                                      or a view of your own such as "show=desk&distance=5"
 *   node kit/kit.ts preview <room>                     opens the room in the browser
 *   node kit/kit.ts use <room> <project>               gives the room to a project of the running studio
 *   node kit/kit.ts list [--public]                    all rooms, or without the private ones
 *   node kit/kit.ts functions                          writes guide/FUNCTIONS.md again, after the kit was changed
 *
 * <room> is a room's id, or a path to its folder.
 */
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { basename, join, resolve } from 'node:path';
import { createStudioServer } from '../server/http.ts';
import { defaultPaths } from '../server/paths.ts';
import { checkRoom, freePlaces } from './check.ts';

const KIT = import.meta.dirname;
const paths = defaultPaths();
const privateRooms = join(paths.data, 'rooms');
const publicRooms = join(paths.repo, 'rooms');

const args = process.argv.slice(2);
const options = new Map(args.filter((a) => a.startsWith('--')).map((a) => [a.slice(2).split('=')[0]!, a.includes('=') ? a.slice(a.indexOf('=') + 1) : 'true']));
const [command, target, ...rest] = args.filter((a) => !a.startsWith('--'));

function fail(text: string): never {
  console.error(text);
  process.exit(1);
}

function folderOf(room: string | undefined): string {
  if (!room) fail('Which room? Give its id or the path to its folder.');
  const found = [join(privateRooms, room), join(publicRooms, room), resolve(room)].filter((p) => existsSync(join(p, 'room.json')) || existsSync(join(p, 'source')));
  if (found[1] && found[0]!.startsWith(privateRooms) && found[1].startsWith(publicRooms)) console.error(`There are two rooms "${room}". This is the private one; for the other give its path: rooms/${room}`);
  if (found[0]) return found[0];
  fail(`There is no room "${room}". Make it with: node kit/kit.ts new ${room}`);
}

/** Blender from BLENDER, the PATH, or one of the usual places. */
function findBlender(): string {
  const own = process.env.BLENDER;
  if (own) return existsSync(own) ? own : fail(`BLENDER points to ${own}, but there is no such file.`);
  const inPath = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['blender'], { encoding: 'utf8' }).stdout?.split(/\r?\n/)[0]?.trim();
  if (inPath && existsSync(inPath)) return inPath;
  const places: string[] = ['/Applications/Blender.app/Contents/MacOS/Blender'];
  for (const drive of ['C:', 'D:', 'E:', 'F:']) {
    for (const steam of ['Program Files (x86)/Steam', 'SteamLibrary', 'Steam']) places.push(`${drive}/${steam}/steamapps/common/Blender/blender.exe`);
    const base = `${drive}/Program Files/Blender Foundation`;
    if (existsSync(base)) for (const v of readdirSync(base).sort().reverse()) places.push(join(base, v, 'blender.exe'));
  }
  return places.find((p) => existsSync(p)) ?? fail('Blender was not found. Install Blender 4.2 or newer, or set the BLENDER variable to blender.exe.');
}

function newRoom() {
  if (!target || !/^[a-z0-9][a-z0-9-]{0,50}$/.test(target)) fail('Give the room an id of small letters, numbers and dashes, for example: node kit/kit.ts new space-garden');
  const folder = options.has('public') ? join(publicRooms, target) : join(privateRooms, target);
  if (existsSync(folder)) fail(`This room exists already: ${folder}`);
  mkdirSync(join(folder, 'models'), { recursive: true });
  const name = options.get('name') ?? target;
  const plain = join(publicRooms, 'plain');
  const theme = JSON.parse(readFileSync(join(plain, 'room.json'), 'utf8')) as { name: string; about: string };
  writeFileSync(join(folder, 'room.json'), JSON.stringify({ ...theme, name, about: '' }, null, 2) + '\n');
  mkdirSync(join(folder, 'source'));
  let script = readFileSync(join(plain, 'source', 'models.py'), 'utf8').replace(/^""".*?"""/s, `"""${name}. This began as a copy of the plain room: every model has to become this room's own."""`);
  // A private room lives far away from the kit. A public one must not tell where this computer keeps it.
  if (!options.has('public')) script = script.replace('os.path.join(HERE, "..", "..", "..", "kit", "blender")', JSON.stringify(join(KIT, 'blender').replaceAll('\\', '/')));
  writeFileSync(join(folder, 'source', 'models.py'), script);
  cpSync(join(plain, 'models'), join(folder, 'models'), { recursive: true });
  console.log(`Made ${folder}\n\n1. Read ${join(KIT, 'guide', 'ROOMS.md')} and MODELS.md\n2. Edit source/models.py and room.json\n3. node kit/kit.ts build ${target}\n4. node kit/kit.ts check ${target}\n5. node kit/kit.ts shot ${target}`);
}

function build(save?: string): boolean {
  const folder = folderOf(target);
  const script = join(folder, 'source', 'models.py');
  const blend = options.get('blend');
  if (!blend && !existsSync(script)) fail(`There is no ${script}.`);
  if (blend && !existsSync(blend)) fail(`There is no ${blend}.`);
  const start = blend ? ['--background', '--factory-startup', resolve(blend), '--python-exit-code', '1', '--python', join(KIT, 'blender', 'export_blend.py'), '--', join(folder, 'models')] : ['--background', '--factory-startup', '--python-exit-code', '1', '--python', script, '--'];
  const child = spawnSync(findBlender(), [...start, ...rest], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, AGENT_STUDIO_KIT: join(KIT, 'blender'), ...(save ? { AGENT_STUDIO_BLEND: save } : {}) },
  });
  const lines = `${child.stdout ?? ''}\n${child.stderr ?? ''}`.split(/\r?\n/);
  const kit = lines.filter((l) => l.startsWith('[kit]'));
  console.log(kit.join('\n'));
  const bad = child.status !== 0;
  if (bad) console.error(lines.slice(lines.findIndex((l) => l.startsWith('Traceback'))).filter((l) => l.trim() && !l.startsWith('[kit]')).slice(0, 40).join('\n'));
  return !bad;
}

function check(): boolean {
  const folder = folderOf(target);
  if (folder === join(publicRooms, 'hall')) fail('"hall" is the furniture of the hall itself, not a room of a project, so the rules for rooms do not fit it. Build it with "build" and look at it in the page.');
  const { findings, triangles, bytes } = checkRoom(folder);
  const order = { error: 0, warning: 1 };
  for (const f of findings.sort((a, b) => order[a.level] - order[b.level])) console.log(`${f.level === 'error' ? 'ERROR  ' : 'warning'}  ${f.where}\n         ${f.text}`);
  const errors = findings.filter((f) => f.level === 'error').length;
  console.log(`\n${basename(folder)}: ${errors} errors, ${findings.length - errors} warnings. ${Math.round(triangles).toLocaleString('en')} triangles in one spot, ${(bytes / 1e6).toFixed(1)} MB.`);
  if (!errors) console.log('The check cannot see. Now look at the pictures: node kit/kit.ts shot ' + target);
  return errors === 0;
}

/** Serves the page and this room, without any session data. */
async function serve(folder: string, port = 0): Promise<string> {
  if (!existsSync(join(paths.repo, 'dist', 'preview.html')) || newest(join(paths.repo, 'web')) > statSync(join(paths.repo, 'dist', 'preview.html')).mtimeMs) {
    console.log('Building the page, because its source is newer…');
    const r = spawnSync(process.execPath, [join(paths.repo, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'warn'], { cwd: paths.repo, stdio: 'inherit' });
    if (r.status !== 0) fail('The page could not be built. Run "npm install" in the studio first.');
  }
  const server = createStudioServer({ port, paths, extraRooms: { [basename(folder)]: folder }, filesOnly: true, quiet: true });
  await new Promise((done) => server.once('listening', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

function newest(dir: string): number {
  let t = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) t = Math.max(t, e.isDirectory() ? newest(join(dir, e.name)) : statSync(join(dir, e.name)).mtimeMs);
  return t;
}

const color = () => (options.get('color') ?? '#ffb648').replace('#', '');

/** Sets of pictures, each looking at one thing that can be wrong. */
function sets(id: string, extra: string[], name = id): Record<string, [string, string][]> {
  const room = `preview.html?room=${id}&color=${color()}`;
  const hall = `?demo&still&try=${id}&tryName=${encodeURIComponent(name)}&tryColor=${color()}`;
  const chunks: string[][] = [];
  for (let i = 0; i < extra.length; i += 4) chunks.push(extra.slice(i, i + 4));
  return {
    room: [['room-day', `${room}&hour=13`]],
    night: [['room-night', `${room}&hour=21`]],
    close: [
      ['close-left', `${room}&hour=13&distance=15&x=-2.6&z=0&tilt=0.65`],
      ['close-right', `${room}&hour=13&distance=15&x=2.6&z=0&tilt=0.65`],
      ['close-front', `${room}&hour=18&distance=12&x=0&z=2.2&tilt=0.5`],
    ],
    agents: [
      ['agents', `${room}&show=agents&play=stand,walk,type,ask,cheer&hour=13`],
      ['agents-rest', `${room}&show=agents&play=lounge,nap,lever,dig,phone&hour=13`],
      ['agents-back', `${room}&show=agents&play=stand,walk,type&face=3.14&hour=13`],
    ],
    models: [
      ['models-desk', `${room}&show=desk,chair,helper_desk&hour=13`],
      ['models-spots', `${room}&show=cabinet,machine,whiteboard,sofa&hour=13`],
      ['models-prop', `${room}&show=prop&hour=13`],
      ...chunks.map((c, i): [string, string] => [`models-decor${i + 1}`, `${room}&show=${c.join(',')}&hour=13`]),
    ],
    stages: [['stages', `${room}&show=special_1,special_2,special_3,special_4,special_5&hour=13&tilt=0.65&turn=0`]],
    sizes: [
      ['size-2', `${room}&size=2&stage=5&hour=13`],
      ['size-3', `${room}&size=3&stage=5&distance=54&z=7&hour=13`],
      ['size-3-night', `${room}&size=3&stage=5&distance=54&z=7&hour=21`],
      ['quiet', `${room}&quiet=1&hour=13`],
    ],
    hall: [
      ['hall-day', `${hall}&hour=13`],
      ['hall-night', `${hall}&hour=21`],
      ['hall-room', `${hall}&room=crown&hour=13`],
    ],
  };
}

async function shot() {
  const folder = folderOf(target);
  const id = basename(folder);
  const room = JSON.parse(readFileSync(join(folder, 'room.json'), 'utf8')) as { decor?: Record<string, { model: string }[]>; scatter?: { model: string }[]; name?: string };
  const extra = [...new Set([...Object.values(room.decor ?? {}).flat(), ...(room.scatter ?? [])].map((d) => d.model))];
  const all = sets(id, extra, room.name);
  const wanted = !rest.length ? ['room', 'night', 'close', 'agents', 'stages', 'hall'] : rest.flatMap((w) => (w === 'all' ? Object.keys(all) : [w]));
  // Anything with a "=" in it is a view of the user's own: "show=desk&distance=5".
  wanted.filter((w) => w.includes('=')).forEach((w) => (all[w] = [[w.replace(/[^\w.-]+/g, '_'), `preview.html?room=${id}&${w}&color=${color()}&hour=13`]]));
  // One picture of a set can be taken alone: "size-2".
  for (const w of wanted) for (const one of Object.values(all).flat()) if (!all[w] && one[0] === w) all[w] = [one];
  for (const w of wanted) if (!all[w]) fail(`There is no set "${w}". Use: ${Object.keys(all).join(', ')}, or a view of your own such as "show=desk&distance=5".`);
  const out = resolve(options.get('out') ?? join(folder, 'shots'));
  mkdirSync(out, { recursive: true });
  const base = await serve(folder);
  // A picture that two sets share is taken once.
  const list = [...new Map(wanted.flatMap((w) => all[w]!)).entries()];
  let failed = false;
  // A few pages at a time: each one draws as fast as it can.
  for (let i = 0; i < list.length; i += 4) {
    const pairs = list.slice(i, i + 4).flatMap(([name, query]) => [join(out, `${name}.png`), `${base}/${query}`]);
    await new Promise<void>((done) => spawn(process.execPath, [join(paths.repo, 'scripts', 'shot.mjs'), ...pairs, `--size=${options.get('size') ?? '1600x900'}`], { stdio: 'inherit' }).on('exit', (code) => ((failed ||= code !== 0), done())));
  }
  if (failed) fail('\nSome pictures failed, see above. Take those again by their names, best while the computer is less busy.');
  console.log(`\nLook at every picture in ${out}`);
  process.exit(0);
}

async function preview() {
  const folder = folderOf(target);
  const url = `${await serve(folder, Number(options.get('port') ?? 0))}/preview.html?room=${basename(folder)}&color=${color()}`;
  console.log(`${url}\n\nAdd &show=agents, &show=<model>, &size=1..3, &hour=0..24, &stage=1..5 or &quiet=1. Ctrl+C stops it.`);
  if (!options.has('no-open')) {
    const [cmd, ...a] = process.platform === 'win32' ? ['cmd', '/c', 'start', '', url.replaceAll('&', '^&')] : process.platform === 'darwin' ? ['open', url] : ['xdg-open', url];
    spawn(cmd!, a, { stdio: 'ignore', detached: true, windowsVerbatimArguments: true }).unref();
  }
}

async function use() {
  const id = basename(folderOf(target));
  if (!rest[0]) fail('Which project? Give its id, for example: node kit/kit.ts use space-garden my-project');
  const base = `http://127.0.0.1:${process.env.AGENT_STUDIO_PORT ?? 4820}`;
  const r = await fetch(`${base}/api/action`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'update', id: rest[0], theme: id }) }).catch(() => fail('The studio is not running. Start it with "npm start", or choose the theme in the big map.'));
  const result = (await r.json()) as { ok: boolean; error?: string };
  console.log(result.ok ? `${rest[0]} has the room ${id} now.` : result.error);
  process.exitCode = result.ok ? 0 : 1;
}

function free() {
  for (const [plan, places] of Object.entries(freePlaces(folderOf(target)))) console.log(`${plan.padEnd(8)} ${places.map((p) => `[${p.at.join(', ')}] ${p.wide} m`).join('   ')}`);
  console.log('\nThe middle of each free place and how wide a round thing may be there. Tall things belong at the back.');
}

function list() {
  for (const [what, root] of [['private', privateRooms], ['public', publicRooms]] as const) {
    if (what === 'private' && options.has('public')) continue;
    for (const id of existsSync(root) ? readdirSync(root) : []) {
      const f = join(root, id, 'room.json');
      if (id !== 'hall' && existsSync(f)) console.log(`${what.padEnd(8)} ${id.padEnd(28)} ${(JSON.parse(readFileSync(f, 'utf8')) as { name: string }).name}`);
    }
  }
}

/** Writes the list of the kit's functions again, after one of them was changed. */
function functions(): boolean {
  const child = spawnSync(findBlender(), ['--background', '--factory-startup', '--python-exit-code', '1', '--python', join(KIT, 'blender', 'reference.py')], { encoding: 'utf8' });
  console.log(`${child.stdout}\n${child.stderr}`.split(/\r?\n/).filter((l) => child.status !== 0 || l.startsWith('[kit]')).join('\n'));
  return child.status === 0;
}

switch (command) {
  case 'new': newRoom(); break;
  case 'build': process.exitCode = build() ? 0 : 1; break;
  case 'blend': process.exitCode = build(resolve(options.get('out') ?? join(folderOf(target), 'source', `${basename(folderOf(target))}.blend`))) ? 0 : 1; break;
  case 'check': process.exitCode = check() ? 0 : 1; break;
  case 'shot': await shot(); break;
  case 'preview': await preview(); break;
  case 'use': await use(); break;
  case 'free': free(); break;
  case 'list': list(); break;
  case 'functions': process.exitCode = functions() ? 0 : 1; break;
  default:
    console.log(readFileSync(import.meta.filename, 'utf8').split('*/')[0]!.replace(/^\/\*\*\n?|^ \* ?/gm, ''));
    process.exitCode = command ? 1 : 0;
}

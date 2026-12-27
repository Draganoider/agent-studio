/**
 * Starts the studio: builds the page when it is missing or older than its sources, runs the
 * background process, and opens the page.
 *
 *   npm start [-- --no-open] [-- --demo]
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const repo = resolve(import.meta.dirname, '..');
const port = Number(process.env.AGENT_STUDIO_PORT ?? 4820);
const args = new Set(process.argv.slice(2));
const url = `http://127.0.0.1:${port}/${args.has('--demo') ? '?demo' : ''}`;

if (!existsSync(join(repo, 'node_modules', 'vite'))) {
  console.error('Run "npm install" first.');
  process.exit(1);
}

function newest(dir) {
  let t = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    t = Math.max(t, e.isDirectory() ? newest(p) : statSync(p).mtimeMs);
  }
  return t;
}

function open() {
  if (args.has('--no-open')) return;
  const [cmd, ...rest] = process.platform === 'win32' ? ['cmd', '/c', 'start', '', url] : process.platform === 'darwin' ? ['open', url] : ['xdg-open', url];
  spawn(cmd, rest, { stdio: 'ignore', detached: true }).unref();
}

const running = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) })
  .then((r) => r.json())
  .catch(() => null);
if (running?.app === 'agent-studio') {
  console.log(`Agent Studio is already running: ${url}`);
  open();
  process.exit(0);
}

const built = join(repo, 'dist', 'index.html');
const sources = Math.max(newest(join(repo, 'web')), newest(join(repo, 'shared')), newest(join(repo, 'rooms')), statSync(join(repo, 'kit', 'floor-plans.json')).mtimeMs);
if (!existsSync(built) || statSync(built).mtimeMs < sources) {
  console.log('Building the page…');
  const r = spawnSync(process.execPath, [join(repo, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'warn'], { cwd: repo, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

await import('../server/index.ts');
console.log(`Agent Studio is running: ${url}\nPress Ctrl+C to stop it.`);
open();

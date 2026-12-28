/**
 * Starts the studio: builds the page when it is missing or older than its sources, runs the
 * background process, and opens the page.
 *
 *   npm start [-- --no-open] [-- --demo] [-- --background]
 *
 * With --background it goes on without a window, as when Windows starts it. `npm stop` ends it.
 */
import './node-version.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { buildPage } from './page.mjs';

const repo = resolve(import.meta.dirname, '..');
const port = Number(process.env.AGENT_STUDIO_PORT ?? 4820);
const args = new Set(process.argv.slice(2));
const url = `http://127.0.0.1:${port}/${args.has('--demo') ? '?demo' : ''}`;

function open() {
  if (args.has('--no-open')) return;
  const [cmd, ...rest] = process.platform === 'win32' ? ['cmd', '/c', 'start', '', url] : process.platform === 'darwin' ? ['open', url] : ['xdg-open', url];
  spawn(cmd, rest, { stdio: 'ignore', detached: true, windowsHide: true }).unref();
}

const running = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) })
  .then((r) => r.json())
  .catch(() => null);
if (running?.app === 'agent-studio') {
  console.log(`Agent Studio is already running: ${url}`);
  open();
  process.exit(0);
}

if (args.delete('--background')) {
  const data = process.env.AGENT_STUDIO_HOME ?? join(homedir(), '.agent-studio');
  mkdirSync(data, { recursive: true });
  const log = openSync(join(data, 'studio.log'), 'w');
  spawn(process.execPath, [import.meta.filename, ...args], { cwd: repo, detached: true, windowsHide: true, stdio: ['ignore', log, log] }).unref();
  console.log(`Agent Studio starts in the background: ${url}\n"npm stop" ends it. What it says is in ${join(data, 'studio.log')}`);
  process.exit(0);
}

if (!buildPage()) process.exit(1);

await import('../server/index.ts');
console.log(`Agent Studio is running: ${url}\nTo stop it, close this window or press Ctrl+C.`);
open();

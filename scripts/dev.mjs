/** For working on the studio itself: the background process restarts and the page reloads on changes. */
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';

const repo = resolve(import.meta.dirname, '..');
const run = (args) => spawn(process.execPath, args, { cwd: repo, stdio: 'inherit' });
const children = [run(['--watch-path=server', '--watch-path=shared', 'server/index.ts']), run([join('node_modules', 'vite', 'bin', 'vite.js')])];
for (const c of children) c.on('exit', () => children.forEach((o) => o.kill()));
process.on('SIGINT', () => children.forEach((c) => c.kill()));

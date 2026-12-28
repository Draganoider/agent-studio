/**
 * Makes the zip that people download from a release: the last commit, with the page already built, so that nothing has to
 * be installed but Node.js. It goes to .scratch/release/agent-studio.zip. The name has no version in it, because the README
 * links to releases/latest/download/agent-studio.zip.
 *
 *   npm run package
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const repo = resolve(import.meta.dirname, '..');
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
if (git('status', '--porcelain').trim()) {
  console.error('Commit first: the zip is made from the last commit, and the page from the files as they are.');
  process.exit(1);
}
if (spawnSync(process.execPath, [join(repo, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'warn'], { cwd: repo, stdio: 'inherit' }).status !== 0) process.exit(1);

const out = join(repo, '.scratch', 'release', 'agent-studio.zip');
mkdirSync(join(out, '..'), { recursive: true });
rmSync(out, { force: true });
// The server takes the rooms from rooms/, so their copies next to the page would only make the zip twice as large.
const page = ['', 'assets'].flatMap((dir) => [
  `--prefix=agent-studio/dist/${dir && `${dir}/`}`,
  ...readdirSync(join(repo, 'dist', dir), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => `--add-file=dist/${dir && `${dir}/`}${e.name}`),
]);
git('-c', 'core.autocrlf=false', 'archive', '--format=zip', '-9', '-o', out, ...page, '--prefix=agent-studio/', 'HEAD');
console.log(`${out}, ${(statSync(out).size / 2 ** 20).toFixed(1)} MB, from ${git('log', '-1', '--format=%h %s').trim()}`);

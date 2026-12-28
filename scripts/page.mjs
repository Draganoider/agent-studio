/** Builds the page when it is missing or older than its sources. The zip of a release has it already. */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const repo = resolve(import.meta.dirname, '..');
const vite = join(repo, 'node_modules', 'vite', 'bin', 'vite.js');

function newest(path) {
  if (!statSync(path).isDirectory()) return statSync(path).mtimeMs;
  return Math.max(0, ...readdirSync(path).map((name) => newest(join(path, name))));
}

/** npm belongs to Node.js, but it is only on the way to be found when npm itself started this. */
function install() {
  const near = [process.env.npm_execpath, join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'), join(dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')];
  const npm = near.find((p) => p && /npm-cli\.js$/.test(p) && existsSync(p));
  const what = ['install', '--include=dev', '--no-fund', '--no-audit', '--loglevel=error'];
  const how = { cwd: repo, stdio: 'inherit', windowsHide: true };
  return npm ? spawnSync(process.execPath, [npm, ...what], how) : spawnSync(`npm ${what.join(' ')}`, { ...how, shell: true });
}

/** Gives false when that did not work; the reason has been printed then. */
export function buildPage(sources = ['web', 'shared', 'rooms', 'kit/floor-plans.json']) {
  const built = ['index.html', 'preview.html'].map((f) => join(repo, 'dist', f));
  // Without the tools this is the zip of a release. Not every program that unpacks one keeps the dates, so they say nothing.
  const fresh = () => !existsSync(vite) || statSync(built[0]).mtimeMs >= Math.max(...sources.map((s) => newest(join(repo, s))));
  if (built.every((f) => existsSync(f)) && fresh()) return true;
  if (!existsSync(vite)) {
    console.log('Getting the tools that build the page. This happens once and takes up to a minute.');
    install();
    if (!existsSync(vite)) {
      console.error('That did not work. Is this computer online? "npm install" in this folder tries it again.');
      return false;
    }
  }
  console.log('Building the page.');
  return spawnSync(process.execPath, [vite, 'build', '--logLevel', 'warn'], { cwd: repo, stdio: 'inherit', windowsHide: true }).status === 0;
}

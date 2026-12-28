import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { StartupLink } from '../server/startup.ts';

const root = mkdtempSync(join(tmpdir(), 'agent-studio-start-'));
const repo = join(import.meta.dirname, '..');
const windows = { skip: process.platform !== 'win32' && 'only on Windows' };
const PORT = 4896;
const env = { ...process.env, AGENT_STUDIO_PORT: String(PORT), AGENT_STUDIO_HOME: join(root, 'studio'), CLAUDE_CONFIG_DIR: join(root, 'claude'), CODEX_HOME: join(root, 'codex'), APPDATA: join(root, 'windows') };
const health = () => fetch(`http://127.0.0.1:${PORT}/api/health`).then((r) => r.json() as Promise<{ app: string }>).catch(() => null);
const run = (script: string, ...more: string[]) => execFileSync(process.execPath, [join(repo, 'scripts', script), ...more], { env, encoding: 'utf8' });
async function until(ok: () => Promise<boolean>, seconds: number) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) if (await ok()) return true;
  return false;
}
after(async () => {
  if (await health()) run('stop.mjs');
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

test('the shortcut is made, changed and removed, and says itself what it does', windows, async () => {
  const folder = join(root, "It's a start & $more");
  mkdirSync(folder, { recursive: true });
  const link = new StartupLink(folder, repo);
  assert.equal(link.value, 'off');
  for (const value of ['quiet', 'page', 'quiet'] as const) {
    assert.deepEqual(await link.set(value), { ok: true });
    assert.equal(link.value, value);
    assert.equal(new StartupLink(folder, repo).value, value, 'after a restart too');
  }
  assert.equal(new StartupLink(folder, join(root, 'another copy')).value, 'off', 'it starts another copy of the studio');
  const says = execFileSync('powershell.exe', ['-NoProfile', '-Command', '$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:L); $s.TargetPath; $s.Arguments; $s.WorkingDirectory'], { env: { ...process.env, L: join(folder, readdirSync(folder)[0]!) }, encoding: 'utf8' });
  assert.deepEqual(says.trim().split(/\r?\n/), [process.execPath, `"${join(repo, 'scripts', 'start.mjs')}" --background --no-open`, repo]);
  assert.deepEqual(await link.set('off'), { ok: true });
  assert.deepEqual(readdirSync(folder), []);
  assert.deepEqual(await link.set('off'), { ok: true }, 'twice does no harm');
  assert.equal((await link.set('else' as 'off')).ok, false);
});

test('a computer without a Startup folder is not offered the switch', async () => {
  const none = new StartupLink(undefined, repo);
  assert.equal(none.value, null);
  assert.equal((await none.set('quiet')).ok, false);
});

test('it goes on in the background after the start has ended, and npm stop ends it', { skip: !existsSync(join(repo, 'dist', 'index.html')) && 'the page is not built' }, async () => {
  assert.match(run('stop.mjs'), /not running/);
  assert.match(run('start.mjs', '--background', '--no-open'), /in the background/);
  assert.ok(await until(async () => (await health())?.app === 'agent-studio', 60), 'it runs');
  const log = join(root, 'studio', 'studio.log');
  assert.ok(await until(async () => /is running/.test(readFileSync(log, 'utf8')), 5));
  assert.match(run('start.mjs', '--background', '--no-open'), /already running/, 'a second start does nothing');
  assert.match(run('stop.mjs'), /has stopped/);
  assert.ok(await until(async () => !(await health()), 5), 'it is gone');
});

test('npm stop leaves other programs alone', async () => {
  const other = spawn(process.execPath, ['-e', `require('http').createServer((q, r) => r.end('{}')).listen(${PORT}, '127.0.0.1')`], { stdio: 'ignore' });
  try {
    assert.ok(await until(async () => !!(await health()), 10));
    assert.match(run('stop.mjs'), /not running/);
    assert.equal(other.exitCode, null);
  } finally {
    other.kill();
  }
});

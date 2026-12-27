/** Counts commits. Only ever reads, and only asks git when the history has moved. */
import { execFile } from 'node:child_process';
import { open, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

function git(cwd: string, args: string[]): Promise<string | null> {
  return new Promise((done) => {
    // Without optional locks git does not even refresh its index in the watched project.
    execFile('git', args, { cwd, windowsHide: true, timeout: 20_000, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' } }, (e, out) => done(e ? null : String(out)));
  });
}

async function gitDir(path: string): Promise<string | null> {
  const p = join(path, '.git');
  const info = await stat(p).catch(() => null);
  if (!info) return null;
  if (info.isDirectory()) return p;
  const m = /^gitdir:\s*(.+)$/m.exec(await readFile(p, 'utf8').catch(() => ''));
  return m ? resolve(path, m[1]!.trim()) : null;
}

interface Known {
  mark: string;
  day: number;
  total: number;
  week: number;
  lastAt: number;
}

export class Commits {
  private known = new Map<string, Known>();

  /** Commits on the branch that is checked out, in total and in the last seven days. */
  async count(path: string, now = Date.now()): Promise<{ total: number; week: number; lastAt: number }> {
    const dir = await gitDir(path);
    if (!dir) return { total: 0, week: 0, lastAt: 0 };
    const log = join(dir, 'logs', 'HEAD');
    const info = (await stat(log).catch(() => null)) ?? (await stat(join(dir, 'HEAD')).catch(() => null));
    const mark = `${info?.size}-${info?.mtimeMs}`;
    const day = Math.floor(now / 3_600_000);
    const k = this.known.get(path);
    if (k?.mark === mark && k.day === day) return k;
    const total = k?.mark === mark ? k.total : Number(await git(path, ['rev-list', '--count', 'HEAD'])) || 0;
    const next = { mark, day, total, week: total ? await this.since(path, now - 7 * 86_400_000) : 0, lastAt: await lastLine(log) };
    this.known.set(path, next);
    return next;
  }

  async since(path: string, from: number, until?: number): Promise<number> {
    const args = ['rev-list', '--count', `--since=${Math.floor(from / 1000)}`];
    if (until) args.push(`--until=${Math.ceil(until / 1000)}`);
    return Number(await git(path, [...args, 'HEAD'])) || 0;
  }
}

/** When the history last moved: the end of git's own log of it. */
async function lastLine(log: string): Promise<number> {
  const file = await open(log, 'r').catch(() => null);
  if (!file) return 0;
  try {
    const { size } = await file.stat();
    const b = Buffer.alloc(Math.min(size, 2048));
    await file.read(b, 0, b.length, size - b.length);
    const m = [...b.toString('utf8').matchAll(/> (\d{9,11}) [+-]\d{4}/g)].pop();
    return m ? Number(m[1]) * 1000 : 0;
  } catch {
    return 0;
  } finally {
    await file.close();
  }
}

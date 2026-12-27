/**
 * What happened in a project's sessions over time: how many there were and how long they worked.
 * It needs only the times of the records, and remembers what it has read, because transcripts can
 * be a gigabyte.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { open, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { encoded, type Ignored } from './folders.ts';
import { short } from './session.ts';
import { minutesOf, timesSince } from './tail.ts';

const DAY = 86_400_000;
const PAUSE = 5 * 60_000;

export interface SessionFile {
  path: string;
  id: string;
  cwd: string;
}

interface Entry {
  offset: number;
  first: number;
  last: number;
  /** Minutes of work by day number. */
  days: Record<string, number>;
}

async function part(path: string, from: number, length: number): Promise<string> {
  const file = await open(path, 'r').catch(() => null);
  if (!file) return '';
  try {
    const { size } = await file.stat();
    const at = from < 0 ? Math.max(0, size + from) : from;
    const b = Buffer.alloc(Math.max(0, Math.min(length, size - at)));
    const { bytesRead } = await file.read(b, 0, b.length, at);
    return b.toString('utf8', 0, bytesRead);
  } catch {
    return '';
  } finally {
    await file.close();
  }
}

export class History {
  private entries: Record<string, Entry> = {};
  private cwds = new Map<string, string>();
  private file: string;
  private folder: string;
  private dirty = false;

  private claude: string;
  private ignored: Ignored;
  /** Which project a folder belongs to. */
  private projectOf: (cwd: string) => string | null;

  constructor(claude: string, data: string, ignored: Ignored, projectOf: (cwd: string) => string | null) {
    this.claude = claude;
    this.ignored = ignored;
    this.projectOf = projectOf;
    this.file = join(data, 'history.json');
    this.folder = data;
    try {
      this.entries = JSON.parse(readFileSync(this.file, 'utf8')) as Record<string, Entry>;
    } catch {
      this.entries = {};
    }
  }
  /** Claude Code's transcripts of one project, worktrees and folders inside it included. */
  async files(id: string, path: string): Promise<SessionFile[]> {
    const root = join(this.claude, 'projects');
    const name = encoded(path).toLowerCase();
    const out: SessionFile[] = [];
    for (const d of await readdir(root).catch(() => [] as string[])) {
      const low = d.toLowerCase();
      if (low !== name && !low.startsWith(name + '-')) continue;
      if (this.ignored.hasEncoded(d)) continue;
      for (const f of await readdir(join(root, d)).catch(() => [] as string[])) {
        if (!/^[\w-]+\.jsonl$/.test(f)) continue;
        const p = join(root, d, f);
        const cwd = await this.cwd(p);
        // The folder's name alone does not say it for sure.
        if (cwd && !this.ignored.has(cwd) && this.projectOf(cwd) === id) out.push({ path: p, id: f.slice(0, -6), cwd });
      }
    }
    return out;
  }

  private async cwd(path: string): Promise<string> {
    const known = this.cwds.get(path);
    if (known !== undefined) return known;
    const m = /"cwd":("(?:[^"\\]|\\.)*")/.exec(await part(path, 0, 256 * 1024));
    let cwd = '';
    try {
      cwd = m ? (JSON.parse(m[1]!) as string) : '';
    } catch {
      cwd = '';
    }
    this.cwds.set(path, cwd);
    return cwd;
  }

  /** The time of the last record in any of a project's transcripts. */
  async lastWork(files: SessionFile[]): Promise<number> {
    const dated = (await Promise.all(files.map(async (f) => ({ f, at: (await stat(f.path).catch(() => null))?.mtimeMs ?? 0 })))).sort((a, b) => b.at - a.at);
    let last = 0;
    for (const { f, at } of dated.slice(0, 12)) {
      // A file cannot hold anything newer than its own date.
      if (at < last) break;
      const stamps = [...(await part(f.path, -128 * 1024, 128 * 1024)).matchAll(/"timestamp":"([^"]{20,30})"/g)];
      last = Math.max(last, Date.parse(stamps.pop()?.[1] ?? '') || 0);
    }
    return last;
  }

  async totals(files: SessionFile[], now: number): Promise<{ sessions: number; hours: number; weekSessions: number; weekHours: number }> {
    let sessions = 0;
    let hours = 0;
    let weekSessions = 0;
    let weekHours = 0;
    const from = Math.floor((now - 7 * DAY) / DAY);
    for (const f of files) {
      const e = await this.entry(f.path);
      if (!e.last) continue;
      sessions++;
      if (e.last > now - 7 * DAY) weekSessions++;
      for (const [day, minutes] of Object.entries(e.days)) {
        hours += minutes / 60;
        if (Number(day) > from) weekHours += minutes / 60;
      }
    }
    this.save();
    return { sessions, hours, weekSessions, weekHours };
  }

  /** Reads only what was added since the last time, one megabyte after the other. */
  private async entry(path: string): Promise<Entry> {
    let e = this.entries[path] ?? { offset: 0, first: 0, last: 0, days: {} };
    const info = await stat(path).catch(() => null);
    if (!info) return e;
    if (info.size < e.offset) e = { offset: 0, first: 0, last: 0, days: {} };
    if (info.size > e.offset) {
      this.dirty = true;
      const file = await open(path, 'r').catch(() => null);
      if (!file) return e;
      try {
        const b = Buffer.alloc(1024 * 1024);
        let rest = '';
        while (e.offset < info.size) {
          const { bytesRead } = await file.read(b, 0, b.length, e.offset);
          if (!bytesRead) break;
          e.offset += bytesRead;
          const text = rest + b.toString('latin1', 0, bytesRead);
          for (const m of text.matchAll(/"timestamp":"(\d{4}-\d\d-\d\dT[\d:.]+Z)"/g)) {
            const t = Date.parse(m[1]!);
            if (!t) continue;
            e.first ||= t;
            const d = t - e.last;
            if (e.last && d > 0 && d < PAUSE) {
              const day = String(Math.floor(t / DAY));
              e.days[day] = (e.days[day] ?? 0) + d / 60_000;
            }
            e.last = Math.max(e.last, t);
          }
          // A date that was cut in two is found with the next part.
          rest = text.slice(-48);
          if (/"timestamp":"[^"]+"/.test(rest)) rest = rest.slice(rest.lastIndexOf('"timestamp":"') + 14);
        }
      } catch {
        // Gone while it was read.
      } finally {
        await file.close();
      }
    }
    this.entries[path] = e;
    return e;
  }

  private save() {
    if (!this.dirty) return;
    this.dirty = false;
    try {
      mkdirSync(this.folder, { recursive: true });
      writeFileSync(this.file, JSON.stringify(this.entries));
    } catch {
      // Only a memory aid: next time it is read again.
    }
  }

  /** For the meeting: what was done between two moments. */
  async between(files: SessionFile[], since: number, until: number): Promise<{ sessions: number; minutes: number; titles: string[] }> {
    let sessions = 0;
    let minutes = 0;
    const titles: { title: string; at: number }[] = [];
    for (const f of files) {
      const info = await stat(f.path).catch(() => null);
      if (!info || info.mtimeMs < since) continue;
      const times = (await timesSince(f.path, since)).filter((t) => t <= until);
      if (!times.length) continue;
      sessions++;
      minutes += minutesOf(times);
      const names = [...(await part(f.path, -256 * 1024, 256 * 1024)).matchAll(/"customTitle":("(?:[^"\\]|\\.)*")/g)];
      try {
        const title = short(JSON.parse(names.pop()?.[1] ?? '""'), 60);
        if (title) titles.push({ title, at: times.at(-1)! });
      } catch {
        // A name that cannot be read is left out.
      }
    }
    return { sessions, minutes: Math.round(minutes), titles: [...new Set(titles.sort((a, b) => b.at - a.at).map((t) => t.title))].slice(0, 4) };
  }
}

/**
 * Reads what Claude Code writes about its sessions. These files are internal to Claude Code and can
 * change with any release, so nothing outside this module knows about them.
 * See docs/llm-wiki/session-data.md.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { HelperState } from '../shared/types.ts';
import { describeTool, Track } from './activity.ts';
import { encoded, folderName, type Ignored } from './folders.ts';
import type { Processes } from './processes.ts';
import { num, obj, short, text, time, type RawSession } from './session.ts';
import { Tail } from './tail.ts';

/** A helper that has been silent for this long has left, even when nothing says that it finished. */
const HELPER_SILENT = 15 * 60_000;
/** The same, when its session rests as well. */
const HELPER_SILENT_ALONE = 3 * 60_000;
/** A process that began this much later than its session file says is another program. */
const START_SLACK = 5_000;
const LOOK_AGAIN = 30_000;

/** Applies records of a transcript to a track. */
export function readRecords(records: Record<string, unknown>[], track: Track, isHelper = false): { title?: string } {
  let title: string | undefined;
  for (const r of records) {
    const type = text(r.type);
    if (type === 'custom-title') {
      title = short(r.customTitle) || title;
      continue;
    }
    if (type === 'ai-title') {
      title ??= short(r.aiTitle) || undefined;
      continue;
    }
    const at = time(r.timestamp);
    if (!at) continue;
    // Older versions kept the helpers' records in the same file.
    if (r.isSidechain === true && !isHelper) continue;
    if (type === 'system') {
      if (r.subtype === 'compact_boundary') track.compacted(at);
      continue;
    }
    if (type !== 'assistant' && type !== 'user') continue;
    const content = obj(r.message).content;
    if (!Array.isArray(content)) {
      track.touch(at);
      continue;
    }
    for (const raw of content) {
      const b = obj(raw);
      if (b.type === 'tool_use') {
        const input = obj(b.input);
        const what = describeTool(text(b.name), text(input.file_path) || text(input.notebook_path) || text(input.path));
        track.begin(text(b.id), what.activity, what.label, at);
      } else if (b.type === 'tool_result') track.end(text(b.tool_use_id), at, b.is_error === true);
      else if (type === 'user' && text(b.text).startsWith('[Request interrupted by user')) track.rest(at);
      else track.touch(at);
    }
  }
  return title === undefined ? {} : { title };
}

interface Helper {
  id: string;
  track: Track;
  tail: Tail;
  label: string;
  metaAt: number;
  finished: boolean;
  checked: number;
}

interface Open {
  pid: number;
  id: string;
  startedAt: number;
  checked: boolean;
  /** Another program has this number now. */
  stale: boolean;
  track: Track;
  tail: Tail | null;
  lookedFor: number;
  title: string;
  helpers: Map<string, Helper>;
  restingSince: number;
}

export class ClaudeReader {
  private open = new Map<number, Open>();
  /** Registry files of ignored folders: not opened again while they exist. */
  private skip = new Set<string>();
  private dirs: { at: number; names: string[] } = { at: 0, names: [] };

  private root: string;
  private ignored: Ignored;
  private processes: Processes;

  constructor(root: string, ignored: Ignored, processes: Processes) {
    this.root = root;
    this.ignored = ignored;
    this.processes = processes;
  }

  /** Call this after the ignore list changed. */
  reset() {
    this.skip.clear();
    this.open.clear();
  }

  async poll(now: number): Promise<RawSession[]> {
    const dir = join(this.root, 'sessions');
    // Other files in this folder are none of the app's business.
    const files = (await readdir(dir).catch(() => [] as string[])).filter((f) => /^\d+\.json$/.test(f));
    const names = new Set(files);
    for (const s of this.skip) if (!names.has(s)) this.skip.delete(s);

    const found: { reg: Record<string, unknown>; pid: number; cwd: string }[] = [];
    await Promise.all(
      files.map(async (f) => {
        if (this.skip.has(f)) return;
        const pid = Number(f.slice(0, -5));
        if (!this.processes.alive(pid)) return;
        let reg: Record<string, unknown>;
        try {
          reg = obj(JSON.parse(await readFile(join(dir, f), 'utf8')));
        } catch {
          // Caught in the middle of being written: keep what was known until the next time.
          const o = this.open.get(pid);
          if (o) found.push({ reg: { sessionId: o.id, startedAt: o.startedAt, keep: true }, pid, cwd: this.cwds.get(pid) ?? '' });
          return;
        }
        const cwd = text(reg.cwd);
        if (!cwd || !text(reg.sessionId)) return;
        if (this.ignored.has(cwd)) {
          this.skip.add(f);
          this.open.delete(pid);
          return;
        }
        this.cwds.set(pid, cwd);
        found.push({ reg, pid, cwd });
      }),
    );

    const pids = new Set(found.map((f) => f.pid));
    for (const pid of this.open.keys()) if (!pids.has(pid)) this.open.delete(pid);
    for (const pid of this.cwds.keys()) if (!pids.has(pid)) this.cwds.delete(pid);
    for (const { reg, pid } of found) {
      const id = text(reg.sessionId);
      let o = this.open.get(pid);
      if (!o || o.id !== id) {
        // The same process can go on with another session, after /clear for example.
        o = { pid, id, startedAt: num(reg.startedAt) || now, checked: o?.checked ?? false, stale: o?.stale ?? false, track: new Track(), tail: null, lookedFor: 0, title: '', helpers: new Map(), restingSince: 0 };
        this.open.set(pid, o);
      }
    }
    await this.checkStarts();

    const out = new Map<string, RawSession>();
    for (const s of await Promise.all(found.map(({ reg, pid, cwd }) => this.session(reg, this.open.get(pid)!, cwd, now)))) {
      if (!s) continue;
      // One session can be open in two terminals. It is one agent, and it works when one of them does.
      const other = out.get(s.id);
      if (!other || (other.activity === 'idle' && (s.activity !== 'idle' || s.since > other.since))) out.set(s.id, s);
    }
    return [...out.values()];
  }

  private cwds = new Map<number, string>();
  /** Do not ask for start times before this, after it did not work. */
  private askAgain = 0;

  private async checkStarts() {
    const fresh = [...this.open.values()].filter((o) => !o.checked);
    if (!fresh.length || Date.now() < this.askAgain) return;
    const starts = await this.processes.startTimes(fresh.map((o) => o.pid));
    if (!starts) return void (this.askAgain = Date.now() + LOOK_AGAIN);
    for (const o of fresh) {
      o.checked = true;
      const t = starts.get(o.pid);
      // After a crash the file stays, and any program can get its number: also one that tells nothing.
      o.stale = t === undefined || t > o.startedAt + START_SLACK;
    }
  }

  private async session(reg: Record<string, unknown>, o: Open, cwd: string, now: number): Promise<RawSession | null> {
    if (o.stale) return null;
    if (!o.tail && now - o.lookedFor > LOOK_AGAIN) {
      o.lookedFor = now;
      const path = await this.transcript(cwd, o.id);
      if (path) o.tail = new Tail(path);
    }
    if (o.tail) {
      const r = await o.tail.read();
      if (!r) o.tail = null;
      else {
        const { title } = readRecords(r.records, o.track);
        if (title) o.title = title;
      }
      await this.readHelpers(o, now);
    }

    const status = text(reg.status);
    const busy = reg.keep ? !o.restingSince : status !== '' && status !== 'idle';
    if (busy) o.restingSince = 0;
    else if (!o.restingSince) {
      // How long it has been resting, also when the app was started later.
      o.restingSince = o.track.last || num(reg.statusUpdatedAt) || now;
      o.track.rest(o.restingSince);
    }
    const helpers = this.helpers(o, busy, now);
    const doing = busy ? o.track.now(now) : helpers.length ? { activity: 'delegate' as const, since: Math.min(...helpers.map((h) => h.since)) } : { activity: 'idle' as const, since: o.restingSince };
    // Anything that is neither busy nor idle most likely waits for the user.
    if (busy && /wait|input|ask|permission/i.test(status)) doing.activity = 'ask';
    return {
      id: `c-${o.id}`,
      tool: 'claude',
      cwd,
      title: short(reg.name) || o.title || `Session in ${folderName(cwd)}`,
      ...doing,
      startedAt: o.startedAt,
      lastAt: Math.max(o.track.last, busy ? now : 0),
      steps: o.track.steps,
      helpers,
    };
  }

  /** The transcript lies in a folder named after the folder the session was started in. */
  private async transcript(cwd: string, id: string): Promise<string | null> {
    if (!/^[\w-]+$/.test(id)) return null;
    const root = join(this.root, 'projects');
    const direct = join(root, encoded(cwd), `${id}.jsonl`);
    if (await stat(direct).catch(() => null)) return direct;
    if (Date.now() - this.dirs.at > LOOK_AGAIN) this.dirs = { at: Date.now(), names: await readdir(root).catch(() => []) };
    for (const name of this.dirs.names) {
      if (this.ignored.hasEncoded(name)) continue;
      const p = join(root, name, `${id}.jsonl`);
      if (await stat(p).catch(() => null)) return p;
    }
    return null;
  }

  private async readHelpers(o: Open, now: number) {
    const dir = join(o.tail!.path.replace(/\.jsonl$/, ''), 'subagents');
    const files = (await readdir(dir).catch(() => [] as string[])).filter((f) => /^agent-[\w-]+\.jsonl$/.test(f));
    await Promise.all(
      files.map(async (f) => {
        const id = f.slice(6, -6);
        let h = o.helpers.get(id);
        // A finished helper can be asked to go on, so have a look now and then.
        if (h?.finished && now - h.checked < LOOK_AGAIN) return;
        const path = join(dir, f);
        const info = await stat(path).catch(() => null);
        if (!info) return void o.helpers.delete(id);
        if (!h) {
          h = { id, track: new Track(), tail: new Tail(path, 128 * 1024), label: 'Helper', metaAt: 0, finished: false, checked: now };
          o.helpers.set(id, h);
        }
        h.checked = now;
        // The file cannot be older than its last record, so an old file needs no reading.
        if (now - info.mtimeMs > HELPER_SILENT && !h.track.last) {
          h.finished = true;
          return;
        }
        const metaPath = path.replace(/\.jsonl$/, '.meta.json');
        const meta = await stat(metaPath).catch(() => null);
        if (meta && meta.mtimeMs !== h.metaAt) {
          try {
            const m = obj(JSON.parse(await readFile(metaPath, 'utf8')));
            h.metaAt = meta.mtimeMs;
            h.finished = m.finished === true;
            h.label = short(m.description, 60) || short(m.agentType, 40) || 'Helper';
          } catch {
            // Being written: the next look gets it.
          }
        }
        if (h.finished) return;
        const r = await h.tail.read();
        if (r) readRecords(r.records, h.track, true);
      }),
    );
  }

  private helpers(o: Open, busy: boolean, now: number): HelperState[] {
    const out: HelperState[] = [];
    for (const h of o.helpers.values()) {
      if (h.finished || !h.track.last) continue;
      // Waiting for a long command is not silence.
      const limit = busy ? (h.track.pending ? HELPER_SILENT * 2 : HELPER_SILENT) : HELPER_SILENT_ALONE;
      if (now - h.track.last > limit) continue;
      out.push({ id: h.id, label: h.label, ...h.track.now(now) });
    }
    return out.sort((a, b) => (a.id < b.id ? -1 : 1));
  }
}

/**
 * Reads what Codex writes about its sessions. There is no list of open ones, so a session counts as
 * open while it works and for a while after. See docs/llm-wiki/session-data.md.
 */
import { open, readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { HelperState } from '../shared/types.ts';
import { describeTool, Track } from './activity.ts';
import { folderName, type Ignored } from './folders.ts';
import { num, obj, short, text, time, type RawSession } from './session.ts';
import { Tail } from './tail.ts';

/** A session that stopped in the middle of its work without a word. */
const LOST = 20 * 60_000;
/** How long a session that ran a single task and ended stays after its last answer. */
const STAY_EXEC = 60_000;
const LIST_AGAIN = 10_000;
const DAY = 86_400_000;

export interface CodexHead {
  id: string;
  cwd: string;
  exec: boolean;
  /** Written by the user's session, not by a helper or an automatic check. */
  user: boolean;
  parent: string;
  startedAt: number;
}

/** The first record says who wrote the file and where. It can be long, so only its start is read. */
export function parseHead(head: string): CodexHead | null {
  const field = (name: string) => {
    const m = new RegExp(`"${name}":\\s*("(?:[^"\\\\]|\\\\.)*")`).exec(head);
    try {
      return m ? (JSON.parse(m[1]!) as string) : '';
    } catch {
      return '';
    }
  };
  const cwd = field('cwd');
  const id = field('id');
  if (!/"type":\s*"session_meta"/.test(head) || !cwd || !id) return null;
  const thread = field('thread_source');
  return { id, cwd, exec: field('source') === 'exec', user: thread === '' || thread === 'user', parent: field('parent_thread_id'), startedAt: time(field('timestamp')) };
}

export function readRollout(records: Record<string, unknown>[], track: Track): { working?: boolean } {
  let working: boolean | undefined;
  for (const r of records) {
    const at = time(r.timestamp);
    if (!at) continue;
    const p = obj(r.payload);
    const kind = text(p.type);
    if (r.type === 'event_msg') {
      if (kind === 'task_started') {
        working = true;
        track.wake(at);
      } else if (kind === 'task_complete' || kind === 'turn_aborted') {
        working = false;
        track.rest(at);
      } else if (kind === 'context_compacted') track.compacted(at);
      else track.touch(at);
      continue;
    }
    if (r.type !== 'response_item') continue;
    // Anything that is made during a turn shows that there is one, also when its start was not read.
    if (/call$|reasoning/.test(kind)) working = true;
    if (kind === 'function_call' || kind === 'custom_tool_call' || kind === 'local_shell_call') {
      const input = text(p.input) || text(p.arguments);
      const what = codexTool(text(p.name) || kind, input);
      track.begin(text(p.call_id) || text(p.id), what.activity, what.label, at);
    } else if (kind === 'web_search_call') {
      const id = text(p.id) || String(at);
      track.begin(id, 'web', 'Searched the web', at);
      track.end(id, at);
    } else if (/_call_output$/.test(kind)) track.end(text(p.call_id), at, /^(Exit code: [1-9]|\{"error")/.test(text(p.output)));
    else track.touch(at);
  }
  return working === undefined ? {} : { working };
}

/** Codex wraps most things in one tool, so its input tells what kind of work it is. Only the kind is kept. */
function codexTool(name: string, input: string) {
  const patch = /\*\*\* (?:Update|Add) File: ([^\n"\\]+)/.exec(input);
  if (name === 'apply_patch' || patch) return describeTool('apply_patch', patch?.[1]?.trim());
  if (/^(exec|functions\.exec)$/.test(name)) {
    if (/image_gen/.test(input)) return { activity: 'edit' as const, label: 'Drew a picture' };
    if (/web_search|\bweb\./.test(input)) return describeTool('web_search');
  }
  if (/^wait/.test(name)) return { activity: 'run' as const, label: 'Waited for a result' };
  return describeTool(name);
}

interface Rollout {
  head: CodexHead | null;
  ignored: boolean;
  size: number;
  mtime: number;
  /** When the file was last seen growing. */
  grewAt: number;
  track: Track;
  tail: Tail;
  working: boolean;
}

export class CodexReader {
  private files = new Map<string, Rollout>();
  private listed = 0;
  private titles = new Map<string, string>();
  private titlesAt = 0;

  private root: string;
  private ignored: Ignored;
  private stay: () => number;

  /** `stay` is how long a session that somebody may still go on with stays after its last answer. Never more than a day. */
  constructor(root: string, ignored: Ignored, stay: () => number) {
    this.root = root;
    this.ignored = ignored;
    this.stay = stay;
  }

  reset() {
    this.files.clear();
    this.listed = 0;
  }

  async poll(now: number): Promise<RawSession[]> {
    if (now - this.listed > LIST_AGAIN) {
      this.listed = now;
      await this.list(now);
    }
    const stay = Math.min(DAY, this.stay());
    const open: Rollout[] = [];
    await Promise.all(
      [...this.files.values()].map(async (f) => {
        if (f.ignored || !f.head) return;
        const recent = now - Math.max(f.grewAt, f.track.last, f.mtime) < Math.max(stay, LOST);
        if (!recent) return;
        const before = f.track.last;
        const r = await f.tail.read();
        if (!r) return;
        const { working } = readRollout(r.records, f.track);
        if (working !== undefined) f.working = working;
        if (f.track.last > before && before) f.grewAt = now;
        const quiet = now - f.track.last;
        if (f.working && quiet > LOST) return;
        if (!f.working && quiet > (f.head.exec ? STAY_EXEC : stay)) return;
        open.push(f);
      }),
    );
    if (open.length) await this.readTitles();

    const helpers = new Map<string, HelperState[]>();
    for (const f of open) {
      if (!f.head!.parent || !f.working) continue;
      const list = helpers.get(f.head!.parent) ?? [];
      list.push({ id: f.head!.id, label: this.titles.get(f.head!.id) ?? 'Helper', ...f.track.now(now) });
      helpers.set(f.head!.parent, list);
    }
    const out: RawSession[] = [];
    for (const f of open) {
      const h = f.head!;
      if (!h.user || h.parent) continue;
      const mine = (helpers.get(h.id) ?? []).sort((a, b) => (a.id < b.id ? -1 : 1));
      const doing = f.working ? f.track.now(now) : { activity: 'idle' as const, since: f.track.restingSince };
      out.push({
        id: `x-${h.id}`,
        tool: 'codex',
        cwd: h.cwd,
        title: this.titles.get(h.id) ?? `Codex in ${folderName(h.cwd)}`,
        ...doing,
        startedAt: h.startedAt || f.track.last,
        lastAt: f.track.last,
        steps: f.track.steps,
        helpers: mine,
      });
    }
    return out;
  }

  /** Files are sorted into folders by the day the session began; one that is taken up again keeps its place. */
  private async list(now: number) {
    const root = join(this.root, 'sessions');
    const dirs = (await readdir(root, { recursive: true, withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() && /^rollout-.*\.jsonl$/.test(e.name));
    const seen = new Set<string>();
    await Promise.all(
      dirs.map(async (e) => {
        const path = join(e.parentPath, e.name);
        seen.add(path);
        const info = await stat(path).catch(() => null);
        if (!info) return;
        let f = this.files.get(path);
        if (!f) {
          f = { head: null, ignored: false, size: info.size, mtime: info.mtimeMs, grewAt: 0, track: new Track(), tail: new Tail(path), working: false };
          this.files.set(path, f);
        } else if (info.size !== f.size) {
          // Windows updates the date of an open file late, so its size tells more.
          f.size = info.size;
          f.grewAt = now;
        }
        f.mtime = info.mtimeMs;
        if (f.head || f.ignored || now - Math.max(f.mtime, f.grewAt) > DAY) return;
        f.head = await readHead(path);
        if (f.head && this.ignored.has(f.head.cwd)) {
          f.ignored = true;
          f.head = null;
        }
      }),
    );
    for (const p of this.files.keys()) if (!seen.has(p)) this.files.delete(p);
  }

  private async readTitles() {
    const path = join(this.root, 'session_index.jsonl');
    const info = await stat(path).catch(() => null);
    if (!info || info.mtimeMs === this.titlesAt || info.size > 20 * 1024 * 1024) return;
    this.titlesAt = info.mtimeMs;
    const known = new Set([...this.files.values()].flatMap((f) => (f.head ? [f.head.id] : [])));
    for (const line of (await readFile(path, 'utf8').catch(() => '')).split('\n')) {
      const id = /"id":"([\w-]+)"/.exec(line)?.[1];
      // The list has sessions of every folder: keep only the names of those that are shown.
      if (!id || !known.has(id)) continue;
      try {
        const name = short(obj(JSON.parse(line)).thread_name);
        if (name) this.titles.set(id, name);
      } catch {
        // Not a whole line.
      }
    }
  }
}

export async function readHead(path: string): Promise<CodexHead | null> {
  const file = await open(path, 'r').catch(() => null);
  if (!file) return null;
  try {
    const b = Buffer.alloc(4096);
    const { bytesRead } = await file.read(b, 0, b.length, 0);
    return parseHead(b.toString('utf8', 0, num(bytesRead)));
  } catch {
    return null;
  } finally {
    await file.close();
  }
}

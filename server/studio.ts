/** Puts everything together: which sessions there are, which room each belongs to, and what the page may see. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cellKey, type Cell } from '../shared/hex.ts';
import { change as changeOptions, homeAfter } from '../shared/options.ts';
import { freeCells, MAX_RINGS, RESERVED, suggest } from '../shared/place.ts';
import type { ActionResult, FolderInfo, ProjectState, Report, ReportItem, SessionState, StudioAction, StudioState } from '../shared/types.ts';
import { ClaudeReader } from './claude.ts';
import { CodexReader } from './codex.ts';
import { folderName, Ignored, inside, isScratch, norm, rootOf, typedPath, validFolder } from './folders.ts';
import { Commits } from './git.ts';
import { History } from './history.ts';
import type { Paths } from './paths.ts';
import { realProcesses, type Processes } from './processes.ts';
import type { RawSession } from './session.ts';
import { isCells, isColor, isCounts, isId, isPeriod, SettingsFile, type Project } from './settings.ts';
import { StartupLink } from './startup.ts';
import { readThemes, type Theme } from './themes.ts';

const DAY = 86_400_000;
/** How often to look while somebody watches, and while nobody does. */
const WATCHED = 1000;
const ALONE = 60_000;

interface Facts {
  lastWorkAt: number;
  count: number;
  /** When the slow part was last worked out. */
  at: number;
  key: string;
}

export class StudioServer {
  readonly settings: SettingsFile;
  private ignored: Ignored;
  private claude: ClaudeReader;
  private codex: CodexReader;
  private commits = new Commits();
  private history: History;
  private sessions: SessionState[] = [];
  private raw: RawSession[] = [];
  private facts = new Map<string, Facts>();
  private folders = new Map<string, string>();
  private themes = new Map<string, Theme>();
  private themesAt = 0;
  private listeners = new Set<(json: string) => void>();
  private last = '';
  private timer: NodeJS.Timeout | null = null;
  private turn: Promise<void> = Promise.resolve();
  private busyFacts = false;
  private stopped = false;

  private paths: Paths;
  private startup: StartupLink;
  private options: { extraRooms?: Record<string, string>; processes?: Processes; now?: () => number };

  constructor(paths: Paths, options: { extraRooms?: Record<string, string>; processes?: Processes; now?: () => number } = {}) {
    this.paths = paths;
    this.options = options;
    this.settings = new SettingsFile(paths.data);
    this.startup = new StartupLink(paths.startup, paths.repo);
    this.ignored = new Ignored(() => this.settings.value.ignored);
    this.claude = new ClaudeReader(paths.claude, this.ignored, options.processes ?? realProcesses);
    this.codex = new CodexReader(paths.codex, this.ignored, () => homeAfter(this.settings.value.options));
    this.history = new History(paths.claude, paths.data, this.ignored, (cwd) => this.projectOf(cwd)?.id ?? null);
  }

  private now() {
    return this.options.now?.() ?? Date.now();
  }

  start() {
    this.loop();
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }

  private loop() {
    if (this.stopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    void this.refresh().finally(() => {
      if (!this.stopped) this.timer = setTimeout(() => this.loop(), this.listeners.size ? WATCHED : ALONE);
    });
  }

  /** Looks at everything once. Calls wait for each other. */
  refresh(): Promise<void> {
    this.turn = this.turn.then(() => this.look()).catch((e) => console.error('Agent Studio:', (e as Error).message));
    return this.turn;
  }

  /** Sends the state now, and again whenever it changes. */
  async listen(send: (json: string) => void): Promise<() => void> {
    const first = this.listeners.size === 0;
    if (first) await this.refresh();
    send(JSON.stringify(this.state()));
    this.listeners.add(send);
    if (first) this.loop();
    return () => void this.listeners.delete(send);
  }

  private async look() {
    const now = this.now();
    if (now - this.themesAt > 3000) {
      this.themesAt = now;
      this.themes = readThemes([join(this.paths.data, 'rooms'), join(this.paths.repo, 'rooms')], this.options.extraRooms);
    }
    this.changedElsewhere();
    if (this.settings.broken) {
      // Without the ignore list nobody knows what must be left alone, so nothing is read at all.
      this.raw = [];
      this.sessions = [];
      return this.push();
    }
    const [a, b] = await Promise.all([this.claude.poll(now), this.codex.poll(now)]);
    this.raw = [...a, ...b].filter((s) => !this.ignored.has(s.cwd));
    this.sessions = this.raw
      .map(({ cwd, lastAt: _, ...s }): SessionState => ({ ...s, project: this.projectOf(cwd)?.id ?? null, folder: this.label(cwd) }))
      .sort((x, y) => x.startedAt - y.startedAt || (x.id < y.id ? -1 : 1));
    for (const s of this.raw) {
      const p = this.projectOf(s.cwd);
      const f = p && this.facts.get(p.id);
      if (f) f.lastWorkAt = Math.max(f.lastWorkAt, s.lastAt);
    }
    if (!this.busyFacts) {
      this.busyFacts = true;
      const work = this.updateFacts(now).finally(() => (this.busyFacts = false));
      // The first look waits, so that no room starts with a wrong special place.
      if (!this.last) await work;
    }
    this.tidy(now);
    this.push();
  }

  /** Takes over what a second studio or the user wrote into the settings file. */
  private changedElsewhere() {
    const before = this.settings.value.ignored.join('|');
    if (!this.settings.reload() || this.settings.value.ignored.join('|') === before) return;
    this.claude.reset();
    this.codex.reset();
  }

  private push() {
    const state = this.state();
    const { now: _, ...rest } = state;
    const json = JSON.stringify(rest);
    if (json === this.last) return;
    this.last = json;
    const full = JSON.stringify(state);
    for (const send of this.listeners) send(full);
  }

  // ---- which project -------------------------------------------------------------------------------

  private projectOf(cwd: string): Project | null {
    let best: Project | null = null;
    const match = (path: string) => {
      for (const p of this.settings.value.projects) if (inside(p.path, path) && (!best || norm(p.path).length > norm(best.path).length)) best = p;
    };
    match(cwd);
    // A worktree can lie outside of its project.
    if (!best && !this.ignored.has(cwd)) match(rootOf(cwd));
    return best;
  }

  private label(cwd: string): string {
    return isScratch(cwd) ? 'no folder' : folderName(rootOf(cwd));
  }

  private key(path: string): string {
    return createHash('sha256').update(norm(path)).digest('hex').slice(0, 16);
  }

  // ---- numbers that need more work ------------------------------------------------------------------

  private async updateFacts(now: number) {
    for (const p of [...this.settings.value.projects]) {
      if (this.ignored.has(p.path)) continue;
      const key = `${p.counts}/${p.period}/${p.path}`;
      const f = this.facts.get(p.id);
      const commits = await this.commits.count(p.path, now);
      let count = p.period === 'week' ? commits.week : commits.total;
      let last = Math.max(f?.lastWorkAt ?? 0, commits.lastAt);
      const slow = !f || f.key !== key || now - f.at > 10 * 60_000;
      if (slow) {
        const files = await this.history.files(p.id, p.path);
        last = Math.max(last, await this.history.lastWork(files));
        if (p.counts !== 'commits') {
          const t = await this.history.totals(files, now);
          const week = p.period === 'week';
          count = Math.round(p.counts === 'sessions' ? (week ? t.weekSessions : t.sessions) : week ? t.weekHours : t.hours);
        }
      } else if (p.counts !== 'commits') count = f.count;
      this.facts.set(p.id, { lastWorkAt: Math.max(last, this.facts.get(p.id)?.lastWorkAt ?? 0), count, at: slow ? now : f.at, key });
    }
  }

  /** Packs old rooms away, and brings them back when work starts again. */
  private tidy(now: number) {
    const { shelfAfter } = this.settings.value.options;
    let changed = false;
    for (const p of this.settings.value.projects) {
      const last = this.facts.get(p.id)?.lastWorkAt;
      if (last === undefined) continue;
      if (p.archived) {
        const working = this.sessions.some((s) => s.project === p.id && s.activity !== 'idle');
        if (last > p.archivedAt || working) changed = this.unpack(p) || changed;
      } else if (!p.pinned && shelfAfter !== null && now - Math.max(last, p.addedAt) > shelfAfter * DAY) {
        p.archived = true;
        p.archivedAt = now;
        changed = true;
      }
    }
    changed = this.makeSpace(now) || changed;
    if (changed) this.settings.save();
  }

  /** Packs away the rooms with the oldest work when there are more than the user wants. */
  private makeSpace(now: number): boolean {
    const { maxRooms } = this.settings.value.options;
    if (maxRooms === null) return false;
    const open = this.settings.value.projects.filter((p) => !p.archived && !this.ignored.has(p.path));
    const tooMany = open.length - maxRooms;
    if (tooMany <= 0) return false;
    const isNew = (p: Project) => now - p.addedAt < DAY;
    // Coming in counts as work for a day, or a room that was just added for an old project would be the first to go.
    const used = (p: Project) => Math.max(this.facts.get(p.id)!.lastWorkAt, isNew(p) ? p.addedAt : 0);
    // The last one to come in stays even when nobody else can go.
    const last = open.reduce((a, b) => (b.addedAt > a.addedAt ? b : a));
    const able = open.filter((p) => !p.pinned && this.facts.has(p.id) && !(p === last && isNew(p)) && !this.sessions.some((s) => s.project === p.id && s.activity !== 'idle'));
    const leaving = able.sort((a, b) => used(a) - used(b)).slice(0, tooMany);
    for (const p of leaving) {
      p.archived = true;
      p.archivedAt = now;
    }
    return leaving.length > 0;
  }

  private placed(except?: string) {
    return this.settings.value.projects.filter((p) => !p.archived && p.id !== except).map((p) => ({ id: p.id, status: 'active', cells: p.cells }));
  }

  /** Back to its old spot, or to the nearest free one. */
  private unpack(p: Project): boolean {
    const free = freeCells(this.placed(p.id), MAX_RINGS);
    if (!p.cells.every((c) => free.has(cellKey(c)))) {
      const cells = suggest(p.cells.length, freeCells(this.placed(p.id), 3)) ?? suggest(1, free);
      if (!cells) return false;
      p.cells = cells;
    }
    p.archived = false;
    // Otherwise a room taken from the shelf by hand would go straight back.
    p.addedAt = this.now();
    return true;
  }

  // ---- what the page sees ---------------------------------------------------------------------------

  state(): StudioState {
    const now = this.now();
    const { options } = this.settings.value;
    const quiet = options.quietAfter === null ? Infinity : options.quietAfter * DAY;
    const projects = (this.settings.broken ? [] : this.settings.value.projects)
      .filter((p) => !this.ignored.has(p.path))
      .map((p): ProjectState => {
        const f = this.facts.get(p.id);
        const last = f?.lastWorkAt ?? now;
        const theme = this.themes.has(p.theme) ? p.theme : 'plain';
        const here = this.sessions.some((s) => s.project === p.id);
        return {
          id: p.id,
          name: p.name,
          color: p.color,
          theme,
          themeVersion: this.themes.get(theme)?.version ?? '0',
          cells: p.cells,
          pinned: p.pinned,
          // A room that was just made is not covered in sheets, however old the project.
          status: p.archived ? 'archived' : now - Math.max(last, p.addedAt) > quiet && !here ? 'quiet' : 'active',
          // Whole minutes: the state must not change with every record.
          lastWorkAt: Math.floor(last / 60_000) * 60_000,
          counts: p.counts,
          period: p.period,
          count: f?.count ?? 0,
        };
      });
    this.folders.clear();
    const visitors = new Map<string, FolderInfo>();
    for (const s of this.raw) {
      if (isScratch(s.cwd) || this.projectOf(s.cwd)) continue;
      const root = rootOf(s.cwd);
      const key = this.key(root);
      this.folders.set(key, root);
      const v = visitors.get(key) ?? { key, name: folderName(root), sessions: 0 };
      v.sessions++;
      visitors.set(key, v);
    }
    return {
      build: this.build(),
      now,
      projects,
      sessions: this.sessions,
      themes: [...this.themes.values()].map(({ id, name, about }) => ({ id, name, about })).sort((a, b) => (a.id === 'plain' ? -1 : b.id === 'plain' ? 1 : a.name.localeCompare(b.name))),
      visitors: [...visitors.values()],
      ignored: this.settings.value.ignored,
      options,
      startup: this.startup.value,
      ...(this.settings.broken && { problem: `Nothing is shown, because the settings file cannot be read. Repair it: ${this.settings.path}` }),
    };
  }

  private build(): string {
    try {
      return readFileSync(join(this.paths.repo, 'dist', 'build.txt'), 'utf8').trim();
    } catch {
      return 'dev';
    }
  }

  async report(since: number): Promise<Report> {
    const until = this.now();
    // Longer ago than this nobody wants to hear about in one meeting.
    const from = Math.max(since, until - 14 * DAY);
    const items: ReportItem[] = [];
    for (const p of this.settings.broken ? [] : this.settings.value.projects) {
      if (this.ignored.has(p.path)) continue;
      const [w, commits] = await Promise.all([this.history.files(p.id, p.path).then((f) => this.history.between(f, from, until)), this.commits.since(p.path, from, until)]);
      if (w.sessions || commits) items.push({ project: p.id, name: p.name, color: p.color, commits, ...w });
    }
    items.sort((a, b) => b.minutes + b.commits * 5 - (a.minutes + a.commits * 5));
    return { since: from, until, items };
  }

  // ---- changes to the settings ----------------------------------------------------------------------

  async act(a: StudioAction): Promise<ActionResult> {
    this.changedElsewhere();
    if (this.settings.broken) return { ok: false, error: `The settings file cannot be read: ${this.settings.path}` };
    if (a.type === 'check') {
      const found = this.newFolder(a);
      return 'error' in found ? { ok: false, error: found.error } : { ok: true };
    }
    if (a.type === 'startup') {
      const done = await this.startup.set(a.startup);
      await this.refresh();
      return done;
    }
    const result = await this.change(a);
    if (result.ok) {
      this.settings.save();
      // The room may have been finished a moment ago.
      this.themesAt = 0;
      await this.refresh();
    }
    return result;
  }

  private free(cells: Cell[], except?: string): boolean {
    const used = new Set(this.placed(except).flatMap((p) => p.cells.map(cellKey)));
    return cells.every((c) => !used.has(cellKey(c)) && !RESERVED.has(cellKey(c)));
  }

  private folder(a: { key?: string; path?: string }): string | null {
    if (typeof a.key === 'string') return this.folders.get(a.key) ?? null;
    return typeof a.path === 'string' ? validFolder(a.path) : null;
  }

  /** Why this folder cannot get a room, or its path. An ignored one is not even looked for on the disk. */
  private newFolder(a: { key?: string; path?: string }): { path: string } | { error: string } {
    const ignored = { error: 'This folder is on the ignore list.' };
    if (typeof a.path === 'string' && this.ignored.has(typedPath(a.path))) return ignored;
    const path = this.folder(a);
    if (!path) return { error: 'There is no such folder.' };
    if (this.ignored.has(path)) return ignored;
    if (this.settings.value.projects.some((p) => norm(p.path) === norm(path))) return { error: 'This project already has a room.' };
    return { path };
  }

  private async change(a: Exclude<StudioAction, { type: 'check' | 'startup' }>): Promise<ActionResult> {
    const s = this.settings.value;
    const no = (error: string): ActionResult => ({ ok: false, error });
    if (a.type === 'add') {
      const found = this.newFolder(a);
      if ('error' in found) return no(found.error);
      const { path } = found;
      if (!isCells(a.cells) || !this.free(a.cells)) return no('This spot is taken.');
      const name = String(a.name ?? '').trim().slice(0, 40) || folderName(path);
      const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'project';
      let id = base;
      for (let i = 2; s.projects.some((p) => p.id === id); i++) id = `${base}-${i}`;
      s.projects.push({ id, name, path, color: isColor(a.color) ? a.color : '#ffb648', theme: isId(a.theme) ? a.theme : 'plain', cells: a.cells, pinned: false, archived: false, archivedAt: 0, addedAt: this.now(), counts: isCounts(a.counts) ? a.counts : 'commits', period: isPeriod(a.period) ? a.period : 'total' });
      await this.updateFacts(this.now());
      return { ok: true };
    }
    if (a.type === 'ignore') {
      const path = typeof a.key === 'string' ? this.folders.get(a.key) : typeof a.path === 'string' ? typedPath(a.path) : undefined;
      if (!path || !/[\\/]/.test(path)) return no('There is no such folder.');
      if (!s.ignored.some((p) => norm(p) === norm(path))) s.ignored.push(path);
      this.claude.reset();
      this.codex.reset();
      return { ok: true };
    }
    if (a.type === 'unignore') {
      s.ignored = s.ignored.filter((p) => norm(p) !== norm(String(a.path)));
      this.claude.reset();
      this.codex.reset();
      return { ok: true };
    }
    if (a.type === 'options') {
      const next = changeOptions(s.options, a.options);
      if (!next) return no('This cannot be used.');
      s.options = next;
      return { ok: true };
    }
    const p = s.projects.find((x) => x.id === a.id);
    if (!p) return no('There is no such room.');
    switch (a.type) {
      case 'update': {
        if (a.cells !== undefined) {
          if (!isCells(a.cells) || (!p.archived && !this.free(a.cells, p.id))) return no('This spot is taken.');
          p.cells = a.cells;
        }
        if (typeof a.name === 'string' && a.name.trim()) p.name = a.name.trim().slice(0, 40);
        if (isColor(a.color)) p.color = a.color;
        if (isId(a.theme)) p.theme = a.theme;
        if (typeof a.pinned === 'boolean') p.pinned = a.pinned;
        if (isCounts(a.counts)) p.counts = a.counts;
        if (isPeriod(a.period)) p.period = a.period;
        await this.updateFacts(this.now());
        return { ok: true };
      }
      case 'archive':
        p.archived = true;
        p.archivedAt = this.now();
        return { ok: true };
      case 'unpack':
        return this.unpack(p) ? { ok: true } : no('There is no free spot.');
      case 'remove':
        s.projects = s.projects.filter((x) => x !== p);
        this.facts.delete(p.id);
        return { ok: true };
      default:
        return no('Unknown action.');
    }
  }
}

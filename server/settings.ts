/** The user's own choices. They live in the app's folder, never in the repository. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { connected, ringOf, type Cell } from '../shared/hex.ts';
import { MAX_RINGS } from '../shared/place.ts';
import type { Counts, Period } from '../shared/types.ts';

export interface Project {
  id: string;
  name: string;
  path: string;
  color: string;
  theme: string;
  cells: Cell[];
  pinned: boolean;
  archived: boolean;
  /** When it was packed away. Work after this moment brings it back. */
  archivedAt: number;
  addedAt: number;
  counts: Counts;
  period: Period;
}

export interface Settings {
  /** Folders the app leaves alone. */
  ignored: string[];
  projects: Project[];
}

export const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export const isCounts = (v: unknown): v is Counts => v === 'commits' || v === 'sessions' || v === 'hours';
export const isPeriod = (v: unknown): v is Period => v === 'total' || v === 'week';
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,60}$/.test(v);

export function isCells(v: unknown): v is Cell[] {
  return (
    Array.isArray(v) &&
    v.length >= 1 &&
    v.length <= 3 &&
    v.every((c) => Array.isArray(c) && c.length === 2 && c.every((n) => Number.isInteger(n)) && ringOf(c as Cell) <= MAX_RINGS) &&
    new Set(v.map(String)).size === v.length &&
    connected(v as Cell[])
  );
}

function clean(raw: unknown): Settings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ignored = (Array.isArray(o.ignored) ? o.ignored : []).filter((p): p is string => typeof p === 'string' && p.trim() !== '');
  const projects: Project[] = [];
  for (const v of Array.isArray(o.projects) ? o.projects : []) {
    const p = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    if (!isId(p.id) || typeof p.path !== 'string' || !p.path || !isCells(p.cells) || projects.some((x) => x.id === p.id)) continue;
    projects.push({
      id: p.id,
      path: p.path,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 40) : p.id,
      color: isColor(p.color) ? p.color : '#ffb648',
      theme: isId(p.theme) ? p.theme : 'plain',
      cells: p.cells,
      pinned: p.pinned === true,
      archived: p.archived === true,
      archivedAt: typeof p.archivedAt === 'number' ? p.archivedAt : 0,
      addedAt: typeof p.addedAt === 'number' ? p.addedAt : 0,
      counts: isCounts(p.counts) ? p.counts : 'commits',
      period: isPeriod(p.period) ? p.period : 'total',
    });
  }
  return { ignored, projects };
}

export class SettingsFile {
  readonly path: string;
  value: Settings;
  /** Set when the file is there but cannot be read: then it is never written over. */
  broken = false;

  private folder: string;

  constructor(folder: string) {
    this.folder = folder;
    this.path = join(folder, 'settings.json');
    this.value = clean({});
    this.load();
  }

  load() {
    let raw: string;
    try {
      raw = readFileSync(this.path, 'utf8');
    } catch (e) {
      this.broken = (e as NodeJS.ErrnoException).code !== 'ENOENT';
      return;
    }
    try {
      this.value = clean(JSON.parse(raw.replace(/^\uFEFF/, '')));
      this.broken = false;
    } catch {
      this.broken = true;
    }
  }

  save(): boolean {
    if (this.broken) return false;
    mkdirSync(this.folder, { recursive: true });
    const next = `${this.path}.new`;
    writeFileSync(next, JSON.stringify(this.value, null, 2) + '\n');
    renameSync(next, this.path);
    return true;
  }
}

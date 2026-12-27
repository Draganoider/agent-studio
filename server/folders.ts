/** Comparing folders, and deciding which ones the app must leave alone. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';

const windows = process.platform === 'win32';

/** One spelling for one folder, for comparing only. */
export function norm(path: string): string {
  // Windows has a long spelling as well: \\?\C:\folder.
  const p = path.replace(/^[\\/]{2}\?[\\/](UNC[\\/])?/i, (_, unc) => (unc ? '//' : '')).replace(/[\\/]+/g, '/').replace(/\/$/, '');
  return windows ? p.toLowerCase() : p;
}

/** Whether `path` is `folder` or lies inside it. */
export function inside(folder: string, path: string): boolean {
  const f = norm(folder);
  const p = norm(path);
  return f !== '' && (p === f || p.startsWith(f + '/'));
}

/** How Claude Code names a folder's transcripts. Different folders can get the same name. */
export const encoded = (path: string) => path.replace(/[^a-zA-Z0-9]/g, '-');

export class Ignored {
  private list: () => string[];

  constructor(list: () => string[]) {
    this.list = list;
  }

  /**
   * Whether a folder is ignored: it lies inside of one, or it is a git worktree of one somewhere else.
   * Ask this before opening anything that belongs to the folder.
   */
  has(path: string): boolean {
    const list = this.list();
    if (list.some((f) => inside(f, path))) return true;
    if (!list.length) return false;
    const root = rootOf(path);
    return root !== path && list.some((f) => inside(f, root));
  }

  /**
   * Whether a transcript folder may belong to an ignored folder. The name does not tell for sure, so
   * anything that could be one counts as ignored: it is never opened to find out.
   */
  hasEncoded(name: string): boolean {
    const n = (windows ? name.toLowerCase() : name).replace(/^----(?=[a-z]--)/i, '');
    return this.list().some((f) => {
      const e = windows ? encoded(f.replace(/[\\/]$/, '')).toLowerCase() : encoded(f.replace(/\/$/, ''));
      return n === e || n.startsWith(e + '-');
    });
  }
}

/**
 * The project folder something runs in: the main folder of the git repository around it, also for a
 * worktree that lives somewhere else, or the folder itself.
 */
export function projectRoot(cwd: string): string {
  let dir = cwd;
  for (let i = 0; i < 12; i++) {
    const git = join(dir, '.git');
    try {
      const s = statSync(git);
      if (s.isDirectory()) return dir;
      const m = /^gitdir:\s*(.+?)[\\/]\.git[\\/]worktrees[\\/]/m.exec(readFileSync(git, 'utf8'));
      return m ? resolve(dir, m[1]!) : dir;
    } catch {
      const up = dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return cwd;
}

const roots = new Map<string, { root: string; at: number }>();

/** The same, remembered for a minute, because it is asked for every session on every look. */
export function rootOf(cwd: string): string {
  const known = roots.get(cwd);
  if (known && Date.now() - known.at < 60_000) return known.root;
  if (roots.size > 2000) roots.clear();
  const root = projectRoot(cwd);
  roots.set(cwd, { root, at: Date.now() });
  return root;
}

/** A path as a person gives it: Windows copies paths with quotes around them. */
export const typedPath = (path: string) => path.trim().replace(/^"|"$/g, '').trim();

export function validFolder(path: string): string | null {
  const p = typedPath(path);
  if (!isAbsolute(p) || !existsSync(p) || !statSync(p).isDirectory()) return null;
  return resolve(p);
}

export const folderName = (path: string) => basename(path.replace(/[\\/]+$/, '')) || path;

/** Chats without a folder run in throwaway workspaces of the desktop app. */
export const isScratch = (cwd: string) => /[\\/]scratch-workspaces[\\/]/i.test(cwd);

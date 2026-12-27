/** The rooms that can be chosen: the user's own first, then the ones that come with the studio. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ThemeInfo } from '../shared/types.ts';

export interface Theme extends ThemeInfo {
  folder: string;
  version: string;
}

export function readThemes(roots: string[], extra: Record<string, string> = {}): Map<string, Theme> {
  const out = new Map<string, Theme>();
  const add = (id: string, folder: string) => {
    if (id === 'hall' || out.has(id) || !/^[\w-]+$/.test(id)) return;
    const file = join(folder, 'room.json');
    if (!existsSync(file)) return;
    try {
      const room = JSON.parse(readFileSync(file, 'utf8')) as { name?: unknown; about?: unknown };
      let version = statSync(file).mtimeMs;
      for (const m of readdirSync(join(folder, 'models'), { withFileTypes: true })) if (m.isFile()) version = Math.max(version, statSync(join(folder, 'models', m.name)).mtimeMs);
      out.set(id, { id, folder, name: typeof room.name === 'string' ? room.name.slice(0, 40) : id, about: typeof room.about === 'string' ? room.about.slice(0, 200) : '', version: Math.round(version).toString(36) });
    } catch {
      // A room that is being made can be unfinished for a while.
    }
  };
  for (const [id, folder] of Object.entries(extra)) add(id, folder);
  for (const root of roots) {
    let names: string[] = [];
    try {
      names = readdirSync(root);
    } catch {
      continue;
    }
    for (const id of names) add(id, join(root, id));
  }
  return out;
}

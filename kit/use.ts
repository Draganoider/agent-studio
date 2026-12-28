/** Gives a room to a project, and adds a project that the studio does not know yet, so that the room is in the hall at once. */
import { existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { folderName, Ignored, inside, norm, rootOf, typedPath, validFolder } from '../server/folders.ts';
import type { Paths } from '../server/paths.ts';
import { isColor, SettingsFile, type Project } from '../server/settings.ts';
import { StudioServer } from '../server/studio.ts';
import { readThemes } from '../server/themes.ts';
import { freeColor, nice } from '../shared/newroom.ts';
import { freeCells, MAX_RINGS, suggest } from '../shared/place.ts';
import type { ActionResult, StudioAction } from '../shared/types.ts';

interface Answer {
  ok: boolean;
  text: string;
}

const no = (text: string): Answer => ({ ok: false, text });

/** The project of a folder. A repository inside of another project's folder is a project of its own. */
function projectOf(projects: Project[], folder: string): Project | undefined {
  const root = rootOf(folder);
  const exact = (path: string) => projects.find((p) => norm(p.path) === norm(path));
  const around = existsSync(join(root, '.git')) ? [] : projects.filter((p) => inside(p.path, folder));
  return exact(folder) ?? exact(root) ?? around.sort((a, b) => norm(b.path).length - norm(a.path).length)[0];
}

/** `who` is the folder of the project, or the id of one that is in the studio already. */
export async function giveRoom(paths: Paths, port: number, room: string, who: string, wish: { name?: string; color?: string }): Promise<Answer> {
  const theme = basename(room);
  const known = readThemes([join(paths.data, 'rooms'), join(paths.repo, 'rooms')]).get(theme);
  if (!known || norm(known.folder) !== norm(room)) return no(`The studio cannot show ${room}. A room needs a room.json without mistakes, and its place is ${join(paths.data, 'rooms')}.`);
  if (wish.color !== undefined && !isColor(wish.color)) return no('Give the colour like this: --color=#5f9dea');

  const settings = new SettingsFile(paths.data);
  if (settings.broken) return no(`The settings file of the studio cannot be read: ${settings.path}`);
  const { projects, ignored } = settings.value;

  const base = `http://127.0.0.1:${port}`;
  const running = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(3000) })
    .then(async (r) => ((await r.json()) as { app?: string }).app === 'agent-studio')
    .catch(() => false);
  /** The studio that runs makes the change itself. Without one it is made here, and the next one finds it. */
  const act = async (action: StudioAction): Promise<ActionResult> => {
    if (!running) return new StudioServer(paths).act(action).catch((e: Error) => ({ ok: false, error: e.message }));
    const r = await fetch(`${base}/api/action`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) });
    return (await r.json()) as ActionResult;
  };
  const answer = (r: ActionResult, text: string): Answer => (r.ok ? { ok: true, text: `${text} ${running ? 'It is in the hall now.' : 'The studio is not running, so it is there with the next start.'}` } : no(r.error ?? 'That did not work.'));

  let project = projects.find((p) => p.id === who);
  let folder = '';
  if (!project) {
    folder = resolve(typedPath(who));
    // Asked before anything looks at the folder itself.
    if (new Ignored(() => ignored).has(folder)) return no('This folder is on the ignore list of the studio, so it gets no room.');
    if (!validFolder(folder)) return no(`There is no project "${who}" in the studio, and no such folder. Give the path of the project's folder.`);
    project = projectOf(projects, folder);
  }
  if (project) {
    const { id, name, archived } = project;
    let r = await act({ type: 'update', id, theme, ...(wish.name && { name: wish.name }), ...(wish.color && { color: wish.color }) });
    if (r.ok && archived) r = await act({ type: 'unpack', id });
    return answer(r, `${wish.name ?? name} has the room "${known.name}".`);
  }

  // A git worktree or a folder further inside belongs to the project around it.
  const path = rootOf(folder);
  const cells = suggest(1, freeCells(projects.map((p) => ({ ...p, status: p.archived ? 'archived' : 'active' })), MAX_RINGS));
  if (!cells) return no('There is no free spot in the hall. Archive a room on the big map first.');
  const name = wish.name ?? nice(folderName(path));
  return answer(await act({ type: 'add', path, name, color: wish.color ?? freeColor(projects), theme, cells, counts: 'commits', period: 'total' }), `${name} (${path}) was added to the studio, with the room "${known.name}".`);
}

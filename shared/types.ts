/** What the background process tells the page. Nothing else leaves it: no message text, no output. */
import type { Cell } from './hex.ts';
import type { Options } from './options.ts';

export type Tool = 'claude' | 'codex';

export const ACTIVITIES = ['edit', 'read', 'run', 'web', 'think', 'delegate', 'compact', 'error', 'ask', 'idle'] as const;
export type Activity = (typeof ACTIVITIES)[number];

export interface Step {
  /** Milliseconds since 1970. */
  at: number;
  activity: Activity;
  /** A short label such as "Edited a file". */
  label: string;
}

export interface HelperState {
  id: string;
  label: string;
  activity: Activity;
  since: number;
}

export interface SessionState {
  id: string;
  tool: Tool;
  /** The added project it belongs to, or null for a visitor. */
  project: string | null;
  /** Name of the folder it runs in, for the sign in the visitors area. */
  folder: string;
  title: string;
  activity: Activity;
  /** Since when it has been doing this. */
  since: number;
  startedAt: number;
  steps: Step[];
  helpers: HelperState[];
}

export type Counts = 'commits' | 'sessions' | 'hours';
export type Period = 'total' | 'week';

export interface ProjectState {
  id: string;
  name: string;
  color: string;
  theme: string;
  /** Changes when the room's files change, so that the page loads it again. */
  themeVersion: string;
  cells: Cell[];
  pinned: boolean;
  /** quiet = a week without work, archived = packed away on the shelf. */
  status: 'active' | 'quiet' | 'archived';
  lastWorkAt: number;
  counts: Counts;
  period: Period;
  /** What the special place counts, so far. */
  count: number;
}

export interface ThemeInfo {
  id: string;
  name: string;
  about: string;
}

export interface FolderInfo {
  /** Opaque key the page sends back to add or ignore the folder. */
  key: string;
  name: string;
  sessions: number;
}

/** What happens when the user signs in to Windows: nothing, the studio starts, or it starts and opens the page. */
export type Startup = 'off' | 'quiet' | 'page';

export interface StudioState {
  /** Build of the page the server delivers; the page reloads when it changes. */
  build: string;
  now: number;
  projects: ProjectState[];
  sessions: SessionState[];
  themes: ThemeInfo[];
  /** Folders of visitors that could be added. */
  visitors: FolderInfo[];
  ignored: string[];
  options: Options;
  /** Null where the studio cannot start by itself. */
  startup: Startup | null;
  /** Why nothing can be shown, in words for the user. */
  problem?: string;
}

export interface ReportItem {
  project: string;
  name: string;
  color: string;
  sessions: number;
  minutes: number;
  commits: number;
  titles: string[];
}

export interface Report {
  since: number;
  until: number;
  items: ReportItem[];
}

/** Changes the page may ask for. They only touch the app's own settings, and `startup` the shortcut that starts it. */
export type StudioAction =
  /** Changes nothing: may this folder get a room? */
  | { type: 'check'; path: string }
  | { type: 'add'; key?: string; path?: string; name: string; color: string; theme: string; cells: Cell[]; counts: Counts; period: Period }
  | { type: 'update'; id: string; name?: string; color?: string; theme?: string; cells?: Cell[]; pinned?: boolean; counts?: Counts; period?: Period }
  | { type: 'archive'; id: string }
  | { type: 'unpack'; id: string }
  | { type: 'remove'; id: string }
  | { type: 'ignore'; key?: string; path?: string }
  | { type: 'unignore'; path: string }
  | { type: 'options'; options: Partial<Options> }
  | { type: 'startup'; startup: Startup };

export interface ActionResult {
  ok: boolean;
  error?: string;
}

/** Cells that belong to the studio itself. */
export const LOUNGE: Cell = [0, 0];
export const MEETING: Cell = [0, -1];
export const VISITORS: Cell = [0, 1];

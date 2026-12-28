/** Made-up projects and sessions, for screenshots, testing and trying the studio without an agent. */
import type { Cell } from '../../../shared/hex.ts';
import { change, STANDARD } from '../../../shared/options.ts';
import type { ActionResult, Activity, HelperState, ProjectState, Report, SessionState, StudioAction, StudioState, Tool } from '../../../shared/types.ts';
import type { Source } from './source.ts';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const LABELS: Record<Activity, string[]> = {
  edit: ['Edited kite.ts', 'Edited sails.css', 'Wrote harbour.test.ts', 'Edited README.md'],
  read: ['Read wind.ts', 'Searched the project', 'Read tides.json', 'Looked for files'],
  run: ['Ran a command', 'Ran the tests', 'Started a build'],
  web: ['Searched the web', 'Opened a web page'],
  think: ['Thinking'],
  delegate: ['Started a helper'],
  compact: ['Making room in its memory'],
  error: ['A step failed'],
  ask: ['Asked a question'],
  idle: ['Finished'],
};

const NEXT: [Activity, number, [number, number]][] = [
  ['edit', 34, [6, 26]],
  ['read', 22, [4, 24]],
  ['run', 18, [5, 60]],
  ['think', 12, [5, 24]],
  ['web', 6, [8, 25]],
  ['error', 3, [3, 4]],
  ['compact', 2, [12, 20]],
  ['ask', 2, [15, 40]],
];

type Plan = [id: string, name: string, color: string, theme: string, cells: Cell[], count: number, status: ProjectState['status']];

const PROJECTS: Plan[] = [
  ['crown', 'Castle and Crown', '#7fb2ff', 'chess', [[1, 0]], 128, 'active'],
  ['boats', 'Paper Boats', '#ffb347', 'plain', [[-1, 0], [-2, 0]], 640, 'active'],
  ['moon', 'Moon Garden', '#b48cff', 'moon', [[-1, 1]], 32, 'active'],
  ['trains', 'Tiny Trains', '#ff7a6b', 'trains', [[1, -1]], 210, 'active'],
  ['reef', 'Pixel Reef', '#48d0c4', 'reef', [[2, 0], [1, 1]], 1400, 'active'],
  ['owl', 'Owl Radio', '#ffd65c', 'owl', [[-1, 2]], 12, 'active'],
  ['kite', 'Weather Kite', '#8fe07a', 'plain', [[2, -1]], 74, 'active'],
  ['bakery', 'Bakery Bot', '#ff9ec4', 'bakery', [[1, -2], [2, -2]], 340, 'active'],
  ['lantern', 'Lantern Maps', '#e8a35c', 'plain', [[-2, 1]], 55, 'quiet'],
  ['choir', 'Cloud Choir', '#9fb4c8', 'plain', [[-1, -1]], 18, 'active'],
  ['socks', 'Sock Finder', '#c98bff', 'plain', [[-2, 2]], 5, 'archived'],
  ['clock', 'Slow Clock', '#6fd08c', 'plain', [[0, 2]], 90, 'archived'],
];

type Seat = [project: string | null, folder: string, title: string, tool: Tool, activity: Activity, sinceSeconds: number, helpers: number];

const SESSIONS: Seat[] = [
  ['crown', 'crown', 'Teach the bishop to bluff', 'claude', 'edit', 4, 2],
  ['crown', 'crown', 'Rook endgames', 'codex', 'think', 40, 0],
  ['boats', 'boats', 'Fold the new sails', 'claude', 'edit', 6, 3],
  ['boats', 'boats', 'Waves that sound right', 'claude', 'run', 70, 0],
  ['boats', 'boats', 'Harbour lights', 'codex', 'read', 30, 0],
  ['boats', 'boats', 'Rename the anchors', 'claude', 'idle', 200, 0],
  ['moon', 'moon', 'Plant the crater roses', 'claude', 'read', 3, 0],
  ['moon', 'moon', 'Night colours', 'codex', 'idle', 1700, 0],
  ['trains', 'trains', 'Whistle timing', 'claude', 'run', 20, 0],
  ['trains', 'trains', 'Bridge over the sofa', 'claude', 'ask', 90, 0],
  ['reef', 'reef', 'A shy octopus', 'claude', 'delegate', 60, 8],
  ['reef', 'reef', 'Coral that grows', 'codex', 'edit', 7, 0],
  ['reef', 'reef', 'Bubbles', 'claude', 'error', 1, 0],
  ['reef', 'reef', 'Fish that remember', 'claude', 'think', 60, 0],
  ['owl', 'owl', 'Midnight jingle', 'codex', 'web', 30, 0],
  ['kite', 'kite', 'Read the wind', 'claude', 'compact', 5, 0],
  ['kite', 'kite', 'Storm warnings', 'claude', 'idle', 900, 0],
  ['bakery', 'bakery', 'Proof the dough faster', 'claude', 'edit', 9, 1],
  ['bakery', 'bakery', 'Cinnamon mode', 'codex', 'run', 6, 0],
  ['bakery', 'bakery', 'Croissant layers', 'claude', 'idle', 800, 0],
  ['choir', 'choir', 'Tune the thunder', 'claude', 'idle', 2100, 0],
  [null, 'scratch', 'Try a new font', 'claude', 'edit', 5, 1],
  [null, 'scratch', 'Rename holiday photos', 'claude', 'idle', 900, 0],
  [null, 'old-notes', 'Sort old notes', 'codex', 'read', 4, 0],
];

export class DemoSource implements Source {
  private projects: ProjectState[];
  private sessions: (SessionState & { until: number })[];
  private ignored: string[] = [];
  private options = STANDARD;
  private listeners: ((s: StudioState) => void)[] = [];
  private n = 0;
  private rnd: () => number;
  private build: string;
  /** Nothing changes by itself: for screenshots that can be compared. */
  private still: boolean;

  constructor(
    build: string,
    still = false,
    more = 0,
    /** Shows this room in the place of the chess room, for trying it out. */
    tryRoom: string | null = null,
    tryName: string | null = null,
    tryColor: string | null = null,
  ) {
    this.build = build;
    this.still = still;
    let seed = 20;
    this.rnd = () => ((seed = (seed * 48271) % 2147483647), seed / 2147483647);
    const now = Date.now();
    // The room to try replaces the one that has it already, and brings that one's sessions along.
    const twin = tryRoom && tryRoom !== 'plain' ? PROJECTS.find((p) => p[3] === tryRoom && p[0] !== 'crown') : undefined;
    const titles = tryRoom && tryRoom !== 'chess' ? [...SESSIONS.filter((s) => s[0] === twin?.[0]).map((s) => s[2]), 'First steps', 'A better idea'] : [];
    const own = SESSIONS.filter((s) => !twin || s[0] !== twin[0]).map((s): Seat => (s[0] === 'crown' && titles.length ? [s[0], s[1], titles.shift()!, s[3], s[4], s[5], s[6]] : s));
    this.projects = PROJECTS.filter((p) => p !== twin).map(([id, name, color, theme, cells, count, status]) => ({
      id, theme: id === 'crown' && tryRoom ? tryRoom : theme, name: id === 'crown' && tryName ? tryName : name, color: id === 'crown' && tryColor ? `#${tryColor}` : color, themeVersion: '1', cells, pinned: id === 'crown', status, count, counts: 'commits', period: 'total',
      lastWorkAt: now - (status === 'active' ? 0 : status === 'quiet' ? 9 * DAY : 40 * DAY),
    }));
    const extra: Seat[] = Array.from({ length: more }, (_, i) => {
      const p = this.projects[i % (twin ? 9 : 10)]!;
      return [p.id, p.id, `Extra session ${i + 1}`, i % 3 ? 'claude' : 'codex', NEXT[i % 5]![0], (i * 7) % 50, i % 2] as Seat;
    });
    this.sessions = [...own, ...extra].map((s) => this.session(...s));
  }

  private session(project: string | null, folder: string, title: string, tool: Tool, activity: Activity, since: number, helpers: number): SessionState & { until: number } {
    const now = Date.now();
    const id = `demo-${++this.n}`;
    return {
      id, tool, project, folder, title, activity, since: now - since * 1000, startedAt: now - (since + 900) * 1000, until: now + (5 + this.rnd() * 30) * 1000,
      steps: Array.from({ length: 6 }, (_, i) => this.step(now - since * 1000 - i * 21_000, i ? NEXT[Math.floor(this.rnd() * 5)]![0] : activity)),
      helpers: Array.from({ length: helpers }, () => this.helper()),
    };
  }

  private step(at: number, activity: Activity) {
    const list = LABELS[activity];
    return { at, activity, label: list[Math.floor(this.rnd() * list.length)]! };
  }

  private helper(): HelperState {
    const what = ['Look for old sails', 'Check the tests', 'Read the manual', 'Compare two ideas', 'Find the loose screw'];
    return { id: `helper-${++this.n}`, label: what[this.n % what.length]!, activity: (['read', 'edit', 'run', 'think'] as const)[this.n % 4]!, since: Date.now() };
  }

  start(onState: (s: StudioState) => void, onConnection: (ok: boolean) => void) {
    this.listeners.push(onState);
    onConnection(true);
    onState(this.state());
    if (!this.still) setInterval(() => this.tick(), 1000);
  }

  private state(): StudioState {
    const visitors = new Map<string, number>();
    for (const s of this.sessions) if (!s.project && !this.ignored.includes(s.folder)) visitors.set(s.folder, (visitors.get(s.folder) ?? 0) + 1);
    return structuredClone({
      build: this.build,
      now: Date.now(),
      projects: this.projects,
      sessions: this.sessions.filter((s) => s.project || !this.ignored.includes(s.folder)).map(({ until: _, ...s }) => s),
      themes: [
        { id: 'plain', name: 'Plain', about: "The studio's own theme, for projects without a room of their own." },
        { id: 'chess', name: 'Royal chess hall', about: 'Kings in capes write the code, pawns help them.' },
        { id: 'trains', name: 'Tiny Trains', about: 'A model railway grown to life size, with moles at the engines.' },
        { id: 'reef', name: 'Pixel Reef', about: 'Sea creatures build a small game around a shy giant octopus.' },
        { id: 'moon', name: 'Moon Garden', about: 'Moon rabbits grow flowers of light around an old rocket.' },
        { id: 'bakery', name: 'Bakery Bot', about: "Enamel robots in chef's hats bake, walking cupcakes help them." },
        { id: 'owl', name: 'Owl Radio', about: 'Owls run a radio station at night, and fireflies help them.' },
      ],
      visitors: [...visitors].map(([name, sessions]) => ({ key: name, name, sessions })),
      ignored: this.ignored,
      options: this.options,
      startup: null,
    });
  }

  private push() {
    for (const l of this.listeners) l(this.state());
  }

  private tick() {
    const now = Date.now();
    let changed = false;
    for (const s of this.sessions) {
      if (now < s.until) continue;
      changed = true;
      if (s.activity === 'idle') {
        // Most rest on; some get a new task.
        if (now - s.since > 20 * MINUTE || this.rnd() < 0.6) {
          s.until = now + 30_000;
          continue;
        }
      }
      let k = this.rnd() * 106;
      let next: (typeof NEXT)[number] | null = null;
      for (const o of NEXT) if ((k -= o[1]) < 0 && !next) next = o;
      if (!next && s.activity !== 'idle') {
        this.change(s, 'idle', now);
        s.until = now + 60_000;
      } else {
        const [activity, , [a, b]] = next ?? NEXT[0]!;
        this.change(s, activity, now);
        s.until = now + (a + this.rnd() * (b - a)) * 1000;
      }
      if (this.rnd() < 0.12 && s.helpers.length < 4) s.helpers.push(this.helper());
      else if (this.rnd() < 0.2) s.helpers.shift();
      if (s.activity === 'edit' && this.rnd() < 0.15) {
        const p = this.projects.find((x) => x.id === s.project);
        if (p) p.count++;
      }
    }
    if (this.rnd() < 0.008) {
      const p = this.projects.filter((x) => x.status === 'active');
      const at = p[Math.floor(this.rnd() * p.length)]!;
      this.sessions.push(this.session(at.id, at.id, 'A brand new idea', this.rnd() < 0.7 ? 'claude' : 'codex', 'think', 0, 0));
      changed = true;
    }
    if (this.sessions.length > 26 && this.rnd() < 0.02) {
      const i = this.sessions.findIndex((s) => s.activity === 'idle');
      if (i >= 0) this.sessions.splice(i, 1);
      changed = true;
    }
    if (changed) this.push();
  }

  private change(s: SessionState, activity: Activity, now: number) {
    if (s.activity !== activity) s.since = now;
    s.activity = activity;
    s.steps = [this.step(now, activity), ...s.steps].slice(0, 12);
  }

  async act(a: StudioAction): Promise<ActionResult> {
    if (a.type === 'check') return { ok: true };
    const p = 'id' in a ? this.projects.find((x) => x.id === a.id) : undefined;
    if (a.type === 'add') {
      const id = `new-${++this.n}`;
      this.projects.push({ id, name: a.name, color: a.color, theme: a.theme, themeVersion: '1', cells: a.cells, pinned: false, status: 'active', lastWorkAt: Date.now(), counts: a.counts, period: a.period, count: 1 });
      for (const s of this.sessions) if (!s.project && s.folder === a.key) s.project = id;
    } else if (a.type === 'ignore') this.ignored.push(a.key ?? a.path ?? '');
    else if (a.type === 'unignore') this.ignored = this.ignored.filter((x) => x !== a.path);
    else if (a.type === 'options') this.options = change(this.options, a.options) ?? this.options;
    else if (!p) return { ok: false, error: 'There is no such project.' };
    else if (a.type === 'update') {
      const { type: _, id: __, ...rest } = a;
      Object.assign(p, Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)));
    } else if (a.type === 'archive') {
      p.status = 'archived';
      this.sessions = this.sessions.filter((s) => s.project !== p.id);
    } else if (a.type === 'unpack') {
      p.status = 'active';
      p.lastWorkAt = Date.now();
    } else if (a.type === 'remove') {
      this.projects = this.projects.filter((x) => x !== p);
      for (const s of this.sessions) if (s.project === p.id) s.project = null;
    }
    this.push();
    return { ok: true };
  }

  async report(since: number): Promise<Report> {
    const items = this.projects
      .filter((p) => p.status === 'active')
      .slice(0, 5)
      .map((p, i) => ({
        project: p.id, name: p.name, color: p.color, sessions: 2 + ((i * 3) % 5), minutes: 35 + i * 48, commits: (i * 5 + 3) % 14,
        titles: SESSIONS.filter((s) => s[0] === p.id).map((s) => s[2]).slice(0, 3),
      }));
    return { since, until: Date.now(), items };
  }
}

/** Everything flat on top of the scene: the strip, the maps, the panel and the tooltip. */
import { cellKey, ringOf, type Cell } from '../../../shared/hex.ts';
import type { Counts, Period, ProjectState, SessionState, StudioAction, StudioState } from '../../../shared/types.ts';
import type { ActionResult } from '../../../shared/types.ts';
import { freeCells, shapes, suggest } from '../../../shared/place.ts';
import { honeycomb, type MapRoom } from './map.ts';
import { DOING, el, fill, plural, span } from './words.ts';

export const PALETTE = ['#7fb2ff', '#48d0c4', '#8fe07a', '#ffd65c', '#ffb347', '#ff7a6b', '#ff9ec4', '#b48cff', '#c0c8d8'];

export interface UiHooks {
  flyTo(id: string): void;
  overview(): void;
  act(a: StudioAction): Promise<ActionResult>;
  /** What the studio knows about who is really there. */
  counts(id: string): { busy: number; resting: number };
}

type Selection = { kind: 'session'; id: string } | { kind: 'room'; id: string } | null;

interface Draft {
  /** Null while adding. */
  id: string | null;
  key?: string;
  path?: string;
  name: string;
  color: string;
  theme: string;
  cells: Cell[];
  counts: Counts;
  period: Period;
  original: Cell[];
}

export class Ui {
  private strip = el('div.strip');
  private banner = el('div.banner');
  private connected = true;
  private tip = el('div.tip');
  private panel = el('aside.panel');
  private small = el('button.small-map', { type: 'button', title: 'Open the big map', onclick: () => this.openMap() });
  private overview = el('button.back', { type: 'button', onclick: () => this.hooks.overview() }, 'See everything', el('kbd', {}, 'Esc'));
  private map = el('div.big-map', { role: 'dialog', ariaLabel: 'Map of the studio' });
  private hello = el(
    'section.hello',
    {},
    el('h2', {}, 'This studio has no rooms yet'),
    el('p', {}, 'Every project you add gets its own room, and its agents work there. Sessions that are open already sit with the visitors.'),
    el('button.main', { type: 'button', onclick: () => this.openMap() }, 'Add your first project'),
  );
  private state: StudioState | null = null;
  private selection: Selection = null;
  private zoomed = false;
  private search = '';
  private draft: Draft | null = null;
  private shape = 0;
  private message = '';
  mapOpen = false;

  /** The parts of the window that cards and maps cover right now. */
  covered(): DOMRect[] {
    return [this.strip, this.overview, this.small, this.panel].filter((e) => e === this.strip || e.classList.contains('on')).map((e) => e.getBoundingClientRect());
  }

  constructor(
    root: HTMLElement,
    private hooks: UiHooks,
    private demo: boolean,
  ) {
    root.append(this.strip, this.banner, this.overview, this.small, this.panel, this.hello, this.tip, this.map);
    this.map.addEventListener('pointerdown', (e) => {
      if (e.target === this.map) this.closeMap();
    });
    setInterval(() => this.showPanel(), 1000);
  }

  // --- state -----------------------------------------------------------------------------------------

  update(state: StudioState) {
    this.state = state;
    this.showBanner();
    this.showStrip();
    this.showSmall();
    this.showPanel();
    this.hello.classList.toggle('on', !state.projects.length);
    if (this.mapOpen && !this.map.contains(document.activeElement?.closest('input') ?? null)) this.showMap();
  }

  showStrip() {
    const s = this.state;
    if (!s) return;
    const busy = s.sessions.filter((x) => x.activity !== 'idle').length;
    const resting = s.sessions.filter((x) => x.activity === 'idle' && s.now - x.since < 3600_000).length;
    const key = `${busy}/${resting}`;
    if (this.strip.dataset.key === key) return;
    this.strip.dataset.key = key;
    this.strip.replaceChildren(
      el('span.brand', {}, 'Agent Studio', this.demo && el('em', {}, 'demo')),
      el('span.count', {}, el('i.busy'), el('b', {}, String(busy)), ' working'),
      el('span.count', {}, el('i.rest'), el('b', {}, String(resting)), ' resting'),
      el('button.map-button', { type: 'button', title: 'Open the map', onclick: () => this.openMap() }, 'Map'),
    );
  }

  connection(ok: boolean) {
    this.connected = ok;
    this.showBanner();
  }

  private showBanner() {
    const text = !this.connected ? 'The background process has stopped. This page goes on as soon as it is back.' : (this.state?.problem ?? '');
    if (this.banner.textContent !== text) this.banner.textContent = text;
    this.banner.classList.toggle('on', text !== '');
  }

  private rooms(): MapRoom[] {
    return this.state?.projects.map((project) => ({ project, ...this.hooks.counts(project.id) })) ?? [];
  }

  private rings(extra = 0): number {
    const used = this.state?.projects.filter((p) => p.status !== 'archived').flatMap((p) => p.cells) ?? [];
    return Math.max(2, ...used.map(ringOf)) + extra;
  }

  // --- small map ----------------------------------------------------------------------------------------

  setZoomed(on: boolean) {
    if (on === this.zoomed) return;
    this.zoomed = on;
    this.small.classList.toggle('on', on);
    this.overview.classList.toggle('on', on);
    this.showSmall();
  }

  private showSmall() {
    if (!this.zoomed) return;
    const s = this.selection;
    const here = s?.kind === 'room' ? s.id : this.state?.sessions.find((x) => x.id === s?.id)?.project;
    this.small.replaceChildren(
      honeycomb({
        rooms: this.rooms(),
        rings: this.rings(),
        names: false,
        selected: here ?? null,
        onRoom: (id) => this.hooks.flyTo(id),
      }),
    );
    this.small.querySelectorAll('g.room').forEach((g) => g.addEventListener('click', (e) => e.stopPropagation()));
  }

  // --- tooltip ----------------------------------------------------------------------------------------------

  hover(x: number, y: number, what: { title: string; lines: string[]; color: string } | null) {
    this.tip.classList.toggle('on', !!what);
    if (!what) return;
    this.tip.style.setProperty('--c', what.color);
    this.tip.replaceChildren(el('b', {}, what.title), ...what.lines.map((l) => el('span', {}, l)));
    const w = this.tip.offsetWidth;
    const h = this.tip.offsetHeight;
    this.tip.style.transform = `translate(${Math.min(innerWidth - w - 12, x + 16)}px, ${Math.min(innerHeight - h - 12, Math.max(12, y - h - 12))}px)`;
  }

  // --- panel ------------------------------------------------------------------------------------------------

  select(s: Selection) {
    this.selection = s;
    this.panel.dataset.key = '';
    this.showPanel();
    this.showSmall();
  }

  private showPanel() {
    const s = this.selection;
    const state = this.state;
    const session = s?.kind === 'session' ? state?.sessions.find((x) => x.id === s.id) : undefined;
    const project = state?.projects.find((p) => p.id === (s?.kind === 'room' ? s.id : session?.project));
    const visitors = s?.kind === 'room' && s.id === 'visitors';
    const on = !!(state && (session || (s?.kind === 'room' && (project || visitors))));
    this.panel.classList.toggle('on', on);
    if (!on || !state) return;
    this.panel.style.setProperty('--c', project?.color ?? '#c9c3d6');
    const now = Date.now();
    const close = el('button.close', { type: 'button', ariaLabel: 'Close', onclick: () => this.select(null) }, '×');
    if (session) {
      fill(
        this.panel,
        close,
        el('small', {}, project?.name ?? session.folder, ' · ', session.tool === 'claude' ? 'Claude Code' : 'Codex'),
        el('h2', {}, session.title),
        el('p.doing', {}, el('i', { className: session.activity === 'idle' ? 'rest' : 'busy' }), DOING[session.activity], el('span', {}, ' for ', span(now - session.since))),
        el('p.since', {}, 'Open for ', span(now - session.startedAt)),
        session.helpers.length > 0 && el('h3', {}, plural(session.helpers.length, 'helper')),
        session.helpers.length > 0 && el('ul', {}, ...session.helpers.map((h) => el('li', {}, el('span', {}, h.label || 'Helper'), el('em', {}, DOING[h.activity])))),
        session.steps.length > 0 && el('h3', {}, 'Recent steps'),
        session.steps.length > 0 && el('ol', {}, ...session.steps.slice(0, 8).map((x) => el('li', { className: x.activity === 'error' ? 'bad' : '' }, el('span', {}, x.label), el('em', {}, `${span(now - x.at)} ago`)))),
      );
      return;
    }
    const list = state.sessions.filter((x) => (visitors ? !x.project : x.project === project!.id));
    fill(
      this.panel,
      close,
      el('small', {}, visitors ? 'Sessions whose project has no room yet' : roomLine(project!)),
      el('h2', {}, visitors ? 'Visitors' : project!.name),
      !visitors && el('p.since', {}, countLine(project!)),
      list.length === 0 && el('p.since', {}, 'Nobody is in at the moment.'),
      el('ul.sessions', {}, ...list.map((x) => this.sessionRow(x, visitors, now))),
      visitors
        ? el('div.actions', {}, el('button', { type: 'button', onclick: () => this.openMap() }, 'Give one of them a room'))
        : el('div.actions', {}, el('button', { type: 'button', onclick: () => this.edit(project!) }, 'Change this room')),
    );
  }

  private sessionRow(x: SessionState, visitors: boolean, now: number) {
    return el(
      'li',
      {},
      el(
        'button',
        { type: 'button', onclick: () => this.onSession(x.id) },
        el('i', { className: x.activity === 'idle' ? 'rest' : 'busy' }),
        el('span', {}, x.title, el('em', {}, `${visitors ? x.folder + ' · ' : ''}${DOING[x.activity]}, ${span(now - x.since)}`)),
      ),
    );
  }
  onSession: (id: string) => void = () => {};

  // --- big map ----------------------------------------------------------------------------------------------

  openMap() {
    this.mapOpen = true;
    this.draft = null;
    this.message = '';
    this.map.classList.add('on');
    this.showMap();
    this.map.querySelector<HTMLInputElement>('input[type=search]')?.focus();
  }

  closeMap() {
    this.mapOpen = false;
    this.draft = null;
    this.map.classList.remove('on');
  }

  private edit(p: ProjectState) {
    if (!this.mapOpen) this.openMap();
    this.draft = { id: p.id, name: p.name, color: p.color, theme: p.theme, cells: p.cells, counts: p.counts, period: p.period, original: p.cells };
    this.shape = 0;
    this.message = '';
    this.showMap();
  }

  private add(name: string, key?: string, path?: string) {
    const free = freeCells(this.state!.projects, this.rings(1));
    const used = new Set(this.state!.projects.map((p) => p.color));
    this.draft = {
      id: null, key, path, name, color: PALETTE.find((c) => !used.has(c)) ?? PALETTE[this.state!.projects.length % PALETTE.length]!, theme: 'plain',
      cells: suggest(1, free) ?? [], counts: 'commits', period: 'total', original: [],
    };
    this.shape = 0;
    this.message = '';
    this.showMap();
  }

  private async send(a: StudioAction, then: () => void = () => {}) {
    const r = await this.hooks.act(a);
    this.message = r.ok ? '' : (r.error ?? 'That did not work.');
    if (r.ok) then();
    if (this.mapOpen) this.showMap();
  }

  private showMap() {
    const state = this.state;
    if (!state) return;
    const d = this.draft;
    const rooms = this.rooms();
    const q = this.search.trim().toLowerCase();
    const match = q ? new Set(state.projects.filter((p) => p.name.toLowerCase().includes(q) || state.sessions.some((s) => s.project === p.id && s.title.toLowerCase().includes(q))).map((p) => p.id)) : null;
    const rings = this.rings(d ? 1 : 0);
    const free = d ? freeCells(state.projects, rings, d.id ?? undefined) : null;
    const comb = honeycomb({
      rooms: d ? rooms.filter((r) => r.project.id !== d.id) : rooms,
      rings,
      names: true,
      match: d ? null : match,
      pick: d && free ? { free, chosen: d.cells, name: d.name, onPick: (c) => this.pick(c, free) } : null,
      onRoom: (id) => {
        this.closeMap();
        this.hooks.flyTo(id);
      },
    });
    const side = d ? this.editor(d, free!) : this.list(state, rooms, match);
    const box = el('div.box', {}, el('div.comb-box', {}, comb), side, el('button.close', { type: 'button', ariaLabel: 'Close the map', onclick: () => this.closeMap() }, '×'));
    const focused = document.activeElement instanceof HTMLInputElement && this.map.contains(document.activeElement) ? document.activeElement : null;
    const keep = focused && { name: focused.name, at: focused.selectionStart };
    const scroll = this.map.querySelector('.scroll')?.scrollTop ?? 0;
    this.map.replaceChildren(box);
    this.map.querySelector('.scroll')!.scrollTop = scroll;
    if (keep) {
      const again = this.map.querySelector<HTMLInputElement>(`input[name="${keep.name}"]`);
      again?.focus();
      if (keep.at !== null && again?.type !== 'color') again?.setSelectionRange(keep.at, keep.at);
    }
  }

  private pick(c: Cell, free: Set<string>) {
    const d = this.draft!;
    const size = Math.max(1, d.cells.length);
    const list = shapes(c, size, free);
    if (!list.length) {
      this.message = `There is no room for ${plural(size, 'spot')} here.`;
      this.showMap();
      return;
    }
    // Clicking the same spot again turns the room.
    this.shape = d.cells[0] && cellKey(d.cells[0]) === cellKey(c) ? this.shape + 1 : 0;
    d.cells = list[this.shape % list.length]!;
    this.message = '';
    this.showMap();
  }

  private list(state: StudioState, rooms: MapRoom[], match: Set<string> | null): HTMLElement {
    const shown = rooms.filter((r) => r.project.status !== 'archived' && (!match || match.has(r.project.id)));
    const archived = rooms.filter((r) => r.project.status === 'archived' && (!match || match.has(r.project.id)));
    shown.sort((a, b) => b.busy - a.busy || a.project.name.localeCompare(b.project.name));
    const path = el('input', { name: 'path', placeholder: 'Another project: C:\\path\\to\\it', ariaLabel: 'Folder of another project' });
    return el(
      'div.side',
      {},
      el('input', { type: 'search', name: 'search', placeholder: 'Search projects and sessions', value: this.search, oninput: (e: Event) => ((this.search = (e.target as HTMLInputElement).value), this.showMap()) }),
      this.message && el('p.error', {}, this.message),
      el(
        'div.scroll',
        {},
        el('h3', {}, 'Rooms'),
        shown.length === 0 && el('p.hint', {}, match ? 'No room matches.' : 'No rooms yet. Add your first project below.'),
        el(
          'ul.projects',
          {},
          ...shown.map(({ project: p, busy, resting }) =>
            el(
              'li',
              { style: `--c:${p.color}` },
              el('button.go', { type: 'button', onclick: () => (this.closeMap(), this.hooks.flyTo(p.id)) }, el('i'), el('span', {}, p.name, el('em', {}, statusLine(p, busy, resting)))),
              el('button.edit.later', { type: 'button', title: `Change ${p.name}`, onclick: () => this.edit(p) }, 'Change'),
            ),
          ),
        ),
        state.visitors.length > 0 && el('h3', {}, 'Visitors without a room'),
        state.visitors.length > 0 &&
          el(
            'ul.projects',
            {},
            ...state.visitors.map((v) =>
              el(
                'li',
                { style: '--c:#c9c3d6' },
                el('div.go', {}, el('i'), el('span', {}, v.name, el('em', {}, plural(v.sessions, 'session')))),
                el('button.edit.later', { type: 'button', onclick: () => this.send({ type: 'ignore', key: v.key }), title: `Never show ${v.name}` }, 'Ignore'),
                el('button.edit.main', { type: 'button', onclick: () => this.add(nice(v.name), v.key), title: `Give ${v.name} a room` }, 'Add'),
              ),
            ),
          ),
        archived.length > 0 && el('h3', {}, 'On the shelf'),
        archived.length > 0 &&
          el(
            'ul.projects',
            {},
            ...archived.map(({ project: p }) =>
              el('li', { style: `--c:${p.color}` }, el('div.go', {}, el('i'), el('span', {}, p.name, el('em', {}, 'archived'))), el('button.edit', { type: 'button', onclick: () => this.send({ type: 'unpack', id: p.id }) }, 'Unpack')),
            ),
          ),
        state.ignored.length > 0 && el('h3', {}, 'Ignored folders'),
        state.ignored.length > 0 &&
          el(
            'ul.projects',
            {},
            ...state.ignored.map((f) => el('li', { style: '--c:#6d6880' }, el('div.go', {}, el('i'), el('span', {}, f)), el('button.edit.later', { type: 'button', onclick: () => confirm(`Show sessions from ${f} again?`) && this.send({ type: 'unignore', path: f }) }, 'Show again'))),
          ),
      ),
      el(
        'form.row.foot',
        {
          onsubmit: (e: Event) => {
            e.preventDefault();
            const v = path.value.trim();
            if (v) this.add(nice(v.split(/[\\/]/).filter(Boolean).pop() ?? v), undefined, v);
          },
        },
        path,
        el('button.edit.main', { type: 'submit' }, 'Add'),
      ),
    );
  }

  private editor(d: Draft, free: Set<string>): HTMLElement {
    const p = d.id ? this.state!.projects.find((x) => x.id === d.id) : undefined;
    const set = (k: Partial<Draft>) => {
      Object.assign(d, k);
      this.showMap();
    };
    const choice = <T extends string>(options: [T, string][], value: T, on: (v: T) => void) =>
      el('div.choice', { role: 'radiogroup' }, ...options.map(([v, label]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === value), className: v === value ? 'on' : '', onclick: () => on(v) }, label)));
    const size = String(d.cells.length || 1);
    const moved = d.cells.map(cellKey).sort().join('|') !== d.original.map(cellKey).sort().join('|');
    return el(
      'div.side.editor.scroll',
      { style: `--c:${d.color}` },
      el('button.link', { type: 'button', onclick: () => ((this.draft = null), this.showMap()) }, '‹ All rooms'),
      el('h2', {}, d.id ? `Change ${p?.name ?? d.name}` : 'A new room'),
      this.message && el('p.error', {}, this.message),
      el('label', {}, 'Name', el('input', { name: 'name', value: d.name, maxLength: 40, oninput: (e: Event) => (d.name = (e.target as HTMLInputElement).value) })),
      el('span.label', {}, 'Size'),
      choice([['1', 'Small'], ['2', 'Medium'], ['3', 'Large']], size, (v) => {
        const n = Number(v);
        const start = d.cells[0];
        const next = (start && (n < d.cells.length ? shapes(start, n, new Set(d.cells.map(cellKey)))[0] : shapes(start, n, free)[0])) || suggest(n, free, d.cells);
        if (next) {
          this.message = '';
          set({ cells: next });
        } else {
          this.message = 'There is no place that big.';
          this.showMap();
        }
      }),
      el('p.hint', {}, d.cells.length > 1 ? 'Click a free spot on the map to put it there. Click again to turn it.' : 'Click a free spot on the map to put it there.'),
      el('span.label', {}, 'Colour'),
      el('div.colors', {}, ...PALETTE.map((c) => el('button', { type: 'button', style: `--c:${c}`, className: c === d.color ? 'on' : '', ariaLabel: c, onclick: () => set({ color: c }) })), el('input', { type: 'color', name: 'color', value: d.color, ariaLabel: 'Another colour', onchange: (e: Event) => set({ color: (e.target as HTMLInputElement).value }) })),
      el('span.label', {}, 'Theme'),
      el('div.themes', {}, ...this.state!.themes.map((t) => el('button', { type: 'button', className: t.id === d.theme ? 'on' : '', onclick: () => set({ theme: t.id }) }, el('b', {}, t.name), el('em', {}, t.about)))),
      el('span.label', {}, 'The special place grows with'),
      choice([['commits', 'Commits'], ['sessions', 'Sessions'], ['hours', 'Hours']], d.counts, (counts) => set({ counts })),
      choice([['total', 'In total'], ['week', 'Per week']], d.period, (period) => set({ period })),
      el(
        'div.actions',
        {},
        el(
          'button.main',
          {
            type: 'button',
            disabled: !d.cells.length,
            onclick: () => {
              const { name, color, theme, cells, counts, period } = d;
              if (!name.trim()) {
                this.message = 'The room needs a name.';
                this.showMap();
                return;
              }
              if (d.id) void this.send({ type: 'update', id: d.id, name: name.trim(), color, theme, counts, period, ...(moved ? { cells } : {}) }, () => (this.draft = null));
              else void this.send({ type: 'add', key: d.key, path: d.path, name: name.trim(), color, theme, cells, counts, period }, () => (this.draft = null));
            },
          },
          d.id ? (moved ? 'Save and move' : 'Save') : 'Build the room',
        ),
        p && el('button', { type: 'button', onclick: () => this.send({ type: 'update', id: p.id, pinned: !p.pinned }) }, p.pinned ? 'Unpin' : 'Pin'),
        p && el('button', { type: 'button', title: 'Pack the room into a tiny model on the shelf', onclick: () => this.send({ type: 'archive', id: p.id }, () => (this.draft = null)) }, 'Archive'),
        p &&
          el(
            'button.bad',
            { type: 'button', onclick: () => confirm(`Remove ${p.name} from the studio? The project itself is not touched, and its models stay on disk.`) && this.send({ type: 'remove', id: p.id }, () => (this.draft = null)) },
            'Remove',
          ),
      ),
      p && el('p.hint', {}, p.pinned ? 'Pinned: this room is never archived by itself.' : 'After 30 days without work the room moves to the shelf. Pin it to keep it.'),
    );
  }
}

/** my-cool_app → My cool app */
export function nice(folder: string): string {
  const s = folder.replace(/[-_]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function statusLine(p: ProjectState, busy: number, resting: number): string {
  if (busy || resting) return [busy && `${busy} working`, resting && `${resting} resting`].filter(Boolean).join(', ');
  return p.status === 'quiet' ? 'quiet' : 'nobody in';
}

function roomLine(p: ProjectState): string {
  const size = ['Small', 'Medium', 'Large'][p.cells.length - 1] ?? '';
  return `${size} room${p.pinned ? ', pinned' : ''}${p.status === 'quiet' ? ', quiet' : ''}`;
}

function countLine(p: ProjectState): string {
  const n = p.counts === 'hours' ? `${Math.round(p.count)} hours of work` : plural(Math.round(p.count), p.counts === 'commits' ? 'commit' : 'finished session');
  return `${n}${p.period === 'week' ? ' this week' : ' so far'}`;
}

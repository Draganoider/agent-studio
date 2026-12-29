/** Everything flat on top of the scene: the strip, the maps, the panel and the tooltip. */
import { cellKey, ringOf, type Cell } from '../../../shared/hex.ts';
import { freeColor, nice, PALETTE } from '../../../shared/newroom.ts';
import { homeAfter } from '../../../shared/options.ts';
import type { Counts, Period, ProjectState, SessionState, StudioAction, StudioState } from '../../../shared/types.ts';
import type { ActionResult } from '../../../shared/types.ts';
import { freeCells, shapes, suggest } from '../../../shared/place.ts';
import { honeycomb, type MapRoom } from './map.ts';
import { isRecent, RECENT, type Recent } from './recent.ts';
import { SettingsPage } from './settings.ts';
import { DOING, el, fill, plural, span, svg } from './words.ts';

export interface UiHooks {
  flyTo(id: string): void;
  overview(): void;
  act(a: StudioAction): Promise<ActionResult>;
  /** What the studio knows about who is really there. */
  counts(id: string): { busy: number; resting: number };
  /** Draws only what was active in this time. */
  show(recent: Recent): void;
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
  /** Whether the filter was last touched with the mouse and not with the keyboard. */
  private byMouse = false;
  private recent = el(
    'select.recent',
    {
      name: 'recent', title: 'Show only what was active in this time', ariaLabel: 'Show only what was active in this time', onchange: () => this.chooseRecent(),
      onpointerdown: () => (this.byMouse = true), onkeydown: () => (this.byMouse = false),
    },
    ...Object.entries(RECENT).map(([value, { label }]) => el('option', { value }, label)),
  );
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
    el('button.main', { type: 'button', onclick: () => this.openMap('path') }, 'Add your first project'),
    el('a', { href: '?demo', target: '_blank', rel: 'noopener' }, 'See the demo'),
  );
  /** Everything there is. The map needs it all, so that nobody builds on the spot of a hidden room. */
  private state: StudioState | null = null;
  /** What the filter leaves of it. */
  private shown: StudioState | null = null;
  private selection: Selection = null;
  private zoomed = false;
  private search = '';
  /** What was typed as the folder of a new project. */
  private path = '';
  private draft: Draft | null = null;
  /** The form as it was opened, to see whether something would be lost. */
  private untouched = '';
  private shape = 0;
  private message = '';
  mapOpen = false;
  readonly settings = new SettingsPage(
    (options) => this.hooks.act({ type: 'options', options }),
    (startup) => this.hooks.act({ type: 'startup', startup }),
  );

  /** Whether a page lies over the whole studio. */
  get covers(): boolean {
    return this.mapOpen || this.settings.isOpen;
  }

  /** The parts of the window that cards and maps cover right now. */
  covered(): DOMRect[] {
    return [this.strip, this.overview, this.small, this.panel].filter((e) => e === this.strip || e.classList.contains('on')).map((e) => e.getBoundingClientRect());
  }

  constructor(
    root: HTMLElement,
    private hooks: UiHooks,
    private demo: boolean,
    recent: Recent,
  ) {
    this.recent.value = recent;
    this.markRecent();
    root.append(this.strip, this.banner, this.overview, this.small, this.panel, this.hello, this.tip, this.map, this.settings.root);
    this.map.addEventListener('pointerdown', (e) => {
      if (e.target === this.map) this.closeMap();
    });
    setInterval(() => this.showPanel(), 1000);
  }

  // --- state -----------------------------------------------------------------------------------------

  update(state: StudioState, shown: StudioState) {
    this.state = state;
    this.shown = shown;
    this.showBanner();
    this.showStrip();
    this.showSmall();
    this.showPanel();
    this.hello.classList.toggle('on', !state.projects.length);
    this.settings.update(state.options, state.startup);
    if (this.mapOpen) this.showMap();
  }

  private chooseRecent() {
    if (!isRecent(this.recent.value)) return;
    this.markRecent();
    // After a click W, A, S and D are for the camera again. Whoever chooses with the keyboard keeps the place.
    if (this.byMouse) this.recent.blur();
    this.hooks.show(this.recent.value);
  }

  private markRecent() {
    this.recent.classList.toggle('on', this.recent.value !== 'all');
  }

  showStrip() {
    const s = this.shown;
    if (!s) return;
    const busy = s.sessions.filter((x) => x.activity !== 'idle').length;
    const resting = s.sessions.filter((x) => x.activity === 'idle' && s.now - x.since < homeAfter(s.options)).length;
    const key = `${busy}/${resting}`;
    if (this.strip.dataset.key === key) return;
    this.strip.dataset.key = key;
    fill(
      this.strip,
      el('span.brand', {}, 'Agent Studio', this.demo && el('em', {}, 'demo')),
      el('span.count', {}, el('i.busy'), el('b', {}, String(busy)), ' working'),
      el('span.count', {}, el('i.rest'), el('b', {}, String(resting)), ' resting'),
      this.recent,
      el('button.map-button', { type: 'button', title: 'Open the map', onclick: () => this.openMap() }, 'Map'),
      el('button.gear', { type: 'button', title: 'Settings', ariaLabel: 'Settings', onclick: () => this.settings.open() }, gear()),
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
    const shown = new Set(this.shown?.projects.map((p) => p.id));
    return this.state?.projects.map((project) => ({ project, hidden: !shown.has(project.id), ...this.hooks.counts(project.id) })) ?? [];
  }

  private rings(extra = 0): number {
    const used = this.state?.projects.filter((p) => p.status !== 'archived').flatMap((p) => p.cells) ?? [];
    return Math.max(2, ...used.map(ringOf)) + extra;
  }

  // --- small map ----------------------------------------------------------------------------------------

  /** `away` is any view that is not the opening one, also without having come closer. */
  setZoomed(on: boolean, away: boolean) {
    this.overview.classList.toggle('on', away);
    if (on === this.zoomed) return;
    this.zoomed = on;
    this.small.classList.toggle('on', on);
    this.showSmall();
  }

  private showSmall() {
    if (!this.zoomed) return;
    const s = this.selection;
    const here = s?.kind === 'room' ? s.id : this.state?.sessions.find((x) => x.id === s?.id)?.project;
    fill(
      this.small,
      honeycomb({
        rooms: this.rooms(),
        rings: this.rings(),
        names: false,
        selected: here ?? null,
        onRoom: (id) => this.hooks.flyTo(id),
      }),
    );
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
    this.panel.scrollTop = 0;
    this.showPanel();
    this.showSmall();
  }

  private showPanel() {
    const s = this.selection;
    const state = this.shown;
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
      { key: x.id },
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

  openMap(field: 'search' | 'path' = 'search') {
    this.mapOpen = true;
    this.message = '';
    this.search = '';
    this.map.classList.add('on');
    this.showMap();
    this.map.querySelector<HTMLInputElement>(`input[name=${this.draft ? 'name' : field}]`)?.focus();
  }

  /** A form with changes stays as it is until the map is opened again: Esc is pressed too easily. */
  closeMap() {
    this.mapOpen = false;
    if (this.draft && JSON.stringify(this.draft) === this.untouched) this.draft = null;
    this.map.classList.remove('on');
    if (this.map.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }

  private open(d: Draft) {
    this.draft = d;
    this.untouched = JSON.stringify(d);
    this.shape = 0;
    this.message = '';
    this.showMap();
  }

  private edit(p: ProjectState) {
    // Changes to the same room that were not saved are still there.
    if (!this.mapOpen && this.draft?.id !== p.id) this.draft = null;
    if (!this.mapOpen) this.openMap();
    if (this.draft?.id === p.id) return;
    this.open({ id: p.id, name: p.name, color: p.color, theme: p.theme, cells: p.cells, counts: p.counts, period: p.period, original: p.cells });
  }

  private add(name: string, key?: string, path?: string) {
    const free = freeCells(this.state!.projects, this.rings(1));
    this.open({
      id: null, key, path, name, color: freeColor(this.state!.projects), theme: 'plain',
      cells: suggest(1, free) ?? [], counts: 'commits', period: 'total', original: [],
    });
  }

  /** Asks about the folder first, so that nobody fills in a form for one that does not exist. */
  private async addPath() {
    const path = this.path.trim().replace(/^"|"$/g, '').trim();
    if (!path) return;
    const r = await this.hooks.act({ type: 'check', path });
    if (r.ok) return this.add(nice(path.split(/[\\/]/).filter(Boolean).pop() ?? path), undefined, path);
    this.message = r.error ?? 'That did not work.';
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
    fill(this.map, box);
  }

  private shelfLine(pinned: boolean): string {
    const days = this.state!.options.shelfAfter;
    if (pinned) return 'Pinned: this room is never archived by itself.';
    if (days === null) return 'Rooms are never archived by themselves. You can change that in the settings.';
    return `After ${plural(days, 'day')} without work the room moves to the shelf. Pin it to keep it.`;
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
    const found = rooms.filter((r) => r.project.status !== 'archived' && (!match || match.has(r.project.id)));
    const shown = found.filter((r) => !r.hidden);
    const hidden = found.filter((r) => r.hidden).sort((a, b) => b.project.lastWorkAt - a.project.lastWorkAt);
    const archived = rooms.filter((r) => r.project.status === 'archived' && (!match || match.has(r.project.id)));
    shown.sort((a, b) => b.busy - a.busy || a.project.name.localeCompare(b.project.name));
    const q = this.search.trim().toLowerCase();
    const visitors = state.visitors.filter((v) => v.name.toLowerCase().includes(q));
    const ignored = q ? state.ignored.filter((f) => f.toLowerCase().includes(q)) : state.ignored;
    const go = (id: string) => {
      this.closeMap();
      this.hooks.flyTo(id);
    };
    const nothing = !found.length && (match ? !archived.length && !visitors.length && !ignored.length && 'Nothing has this name.' : 'No rooms yet. Add your first project below.');
    return el(
      'div.side',
      { key: 'list' },
      el('input', {
        type: 'search', name: 'search', placeholder: 'Search projects and sessions', value: this.search,
        oninput: (e: Event) => ((this.search = (e.target as HTMLInputElement).value), this.showMap()),
        onkeydown: (e: Event) => q && shown[0] && (e as KeyboardEvent).key === 'Enter' && go(shown[0].project.id),
      }),
      el(
        'div.scroll',
        {},
        (shown.length > 0 || !found.length && !match) && el('h3', {}, 'Rooms'),
        nothing && el('p.hint', {}, nothing),
        el(
          'ul.projects',
          {},
          ...shown.map(({ project: p, busy, resting }) =>
            el(
              'li',
              { key: p.id, style: `--c:${p.color}` },
              el('button.go', { type: 'button', onclick: () => go(p.id) }, el('i'), el('span', {}, p.name, el('em', {}, statusLine(p, busy, resting)))),
              el('button.edit.later', { type: 'button', title: `Change ${p.name}`, onclick: () => this.edit(p) }, 'Change'),
            ),
          ),
        ),
        hidden.length > 0 && el('h3', { key: 'hidden' }, `Not shown: “${RECENT[this.recent.value as Recent].label}” is chosen`),
        hidden.length > 0 &&
          el(
            'ul.projects',
            { key: 'hidden-list' },
            ...hidden.map(({ project: p }) =>
              el(
                'li',
                { key: p.id, style: `--c:${p.color}` },
                el('div.go', {}, el('i'), el('span', {}, p.name, el('em', {}, `last work ${span(state.now - p.lastWorkAt)} ago`))),
                el('button.edit.later', { type: 'button', title: `Change ${p.name}`, onclick: () => this.edit(p) }, 'Change'),
              ),
            ),
          ),
        visitors.length > 0 && el('h3', {}, 'Visitors without a room'),
        visitors.length > 0 &&
          el(
            'ul.projects',
            {},
            ...visitors.map((v) =>
              el(
                'li',
                { key: v.key, style: '--c:#c9c3d6' },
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
              el('li', { key: p.id, style: `--c:${p.color}` }, el('div.go', {}, el('i'), el('span', {}, p.name, el('em', {}, 'archived'))), el('button.edit', { type: 'button', onclick: () => this.send({ type: 'unpack', id: p.id }) }, 'Unpack')),
            ),
          ),
        ignored.length > 0 && el('h3', {}, 'Ignored folders'),
        ignored.length > 0 &&
          el(
            'ul.projects',
            {},
            ...ignored.map((f) => el('li', { key: f, style: '--c:#6d6880' }, el('div.go', {}, el('i'), el('span', {}, f)), el('button.edit.later', { type: 'button', onclick: () => confirm(`Show sessions from ${f} again?`) && this.send({ type: 'unignore', path: f }) }, 'Show again'))),
          ),
      ),
      el(
        'form.foot',
        {
          onsubmit: (e: Event) => {
            e.preventDefault();
            void this.addPath();
          },
        },
        this.message && el('p.error', { role: 'alert' }, this.message),
        el(
          'div.row',
          {},
          el('input', {
            name: 'path', value: this.path, ariaLabel: 'Folder of a new project',
            placeholder: `${state.projects.length ? 'Another project' : 'Its folder'}: C:\\path\\to\\it`,
            oninput: (e: Event) => (this.path = (e.target as HTMLInputElement).value),
          }),
          el('button.edit.main', { type: 'submit' }, 'Add'),
        ),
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
      'div.side.editor',
      { key: `editor-${d.id}`, style: `--c:${d.color}` },
      el('button.link', { type: 'button', onclick: () => ((this.draft = null), (this.message = ''), this.showMap()) }, '‹ All rooms'),
      el('h2', {}, d.id ? `Change ${p?.name ?? d.name}` : 'A new room'),
      el(
        'div.scroll',
        {},
        el('label', {}, 'Name', el('input', { name: 'name', value: d.name, maxLength: 40, oninput: (e: Event) => set({ name: (e.target as HTMLInputElement).value }) })),
        d.path && el('p.hint.path', {}, d.path),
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
        el('div.colors', {}, ...PALETTE.map((c) => el('button', { type: 'button', style: `--c:${c}`, className: c === d.color ? 'on' : '', ariaLabel: c, onclick: () => set({ color: c }) })), el('input', { type: 'color', name: 'color', value: d.color, ariaLabel: 'Another colour', oninput: (e: Event) => set({ color: (e.target as HTMLInputElement).value }) })),
        el('span.label', {}, 'Theme'),
        el('div.themes', {}, ...this.state!.themes.map((t) => el('button', { type: 'button', className: t.id === d.theme ? 'on' : '', onclick: () => set({ theme: t.id }) }, el('b', {}, t.name), el('em', {}, t.about)))),
        el('span.label', {}, 'The special place grows with'),
        choice([['commits', 'Commits'], ['sessions', 'Sessions'], ['hours', 'Hours']], d.counts, (counts) => set({ counts })),
        choice([['total', 'In total'], ['week', 'Per week']], d.period, (period) => set({ period })),
        p && el('p.hint', {}, this.shelfLine(p.pinned)),
      ),
      el(
        'div.foot',
        {},
        this.message && el('p.error', { role: 'alert' }, this.message),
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
                else void this.send({ type: 'add', key: d.key, path: d.path, name: name.trim(), color, theme, cells, counts, period }, () => ((this.draft = null), (this.path = '')));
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
      ),
    );
  }
}

function gear(): SVGElement {
  const teeth = Array.from({ length: 8 }, (_, i) => svg('rect', { x: 10.4, y: 1.6, width: 3.2, height: 4.6, rx: 1, transform: `rotate(${i * 45} 12 12)` }));
  return svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { 'fill-rule': 'evenodd', d: 'M12 4.6a7.4 7.4 0 1 1 0 14.8a7.4 7.4 0 0 1 0-14.8zM12 8.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 0 0 0-6.4z' }), ...teeth);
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

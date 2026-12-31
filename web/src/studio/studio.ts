/** Puts everything together: loads the hall and the rooms, follows the state, and draws. */
import * as THREE from 'three';
import { cellKey, outline, ringOf, type Cell, type Point } from '../../../shared/hex.ts';
import { stageFor, type RoomFile } from '../../../shared/theme.ts';
import { MEETING, VISITORS, type ProjectState, type Report, type StudioState } from '../../../shared/types.ts';
import { forgetAgents, type HeldModels } from '../core/agent.ts';
import { forgetModels, loadModel } from '../core/assets.ts';
import { Builder } from '../core/builder.ts';
import { CameraRig, type View } from '../core/camera.ts';
import { Effects } from '../core/effects.ts';
import type { Held } from '../core/poses.ts';
import { retry } from '../core/retry.ts';
import { Room } from '../core/room.ts';
import { makeBoards, makeScreens } from '../core/screens.ts';
import { Stage } from '../core/stage.ts';
import type { Actor } from './actor.ts';
import { DemoSource } from './demo.ts';
import { Director, type Home, type WorkerView } from './director.ts';
import { Hall, HALL_MODELS } from './hall.ts';
import { Nav, type Area } from './nav.ts';
import { News, SPEAKERS } from './news.ts';
import { FoldingDesks, Lounge, Meeting, Visitors } from './places.ts';
import { isRecent, onlyRecent, type Recent } from './recent.ts';
import { Signs, type SignData } from './signs.ts';
import { LiveSource, type Source } from './source.ts';
import { Ui } from './ui.ts';
import { DOING, plural, span } from './words.ts';

interface Entry {
  key: string;
  project: ProjectState;
  room: Room;
  home: Home;
  theme: RoomFile;
}

interface Mini {
  key: string;
  builder: Builder;
  at: THREE.Vector3;
  project: ProjectState;
}

export interface StudioOptions {
  query: URLSearchParams;
  build: string;
  demo: boolean;
}

const LAST_VISIT = 'agent-studio.last-visit';
const RECENT_CHOICE = 'agent-studio.recent';

/** Radians above the horizon. Lower shows more faces, higher shows more of the rooms at the back. */
const OVERVIEW_TILT = 0.7;

export class Studio {
  readonly stage: Stage;
  readonly director: Director;
  private hall: Hall;
  private nav = new Nav();
  private effects = new Effects();
  private screens = makeScreens();
  private boards = makeBoards();
  private makers = { screens: this.screens, boards: this.boards };
  private lounge!: Lounge;
  private meeting!: Meeting;
  private visitors!: Visitors;
  private folding: FoldingDesks;
  private news!: News;
  private rig: CameraRig;
  private signs: Signs;
  private ui: Ui;
  private source: Source;
  private rooms = new Map<string, Entry>();
  private minis = new Map<string, Mini>();
  private themes = new Map<string, Promise<RoomFile>>();
  private held: HeldModels = {};
  private state: StudioState | null = null;
  private pending: StudioState | null = null;
  /** The newest state that came in, and how far the server's clock is ahead of the page's. */
  private latest: StudioState | null = null;
  private ahead = 0;
  private recent: Recent = 'all';
  /** Rooms that were added or unpacked since the filter was chosen. They stay, or a new room would never be seen. */
  private fresh = new Set<string>();
  /** The rooms of the last state that had any to tell. */
  private known: Set<string> | null = null;
  private working = false;
  private first = true;
  private rings = 0;
  private usedKey = '';
  private homeView: Partial<View> = {};
  /** The outlines of all rooms. */
  private platforms: Point[][] = [];
  private selected: string | null = null;
  private pointer: { x: number; y: number } | null = null;
  private hoverAge = 0;
  private signAge = 1;
  private version = 0;

  constructor(private options: StudioOptions) {
    const q = options.query;
    const canvas = document.getElementById('view') as HTMLCanvasElement;
    this.stage = new Stage(canvas);
    if (q.has('hour')) this.stage.hour = Number(q.get('hour'));
    this.stage.scene.add(this.screens.mesh, this.boards.mesh, this.effects.mesh);
    this.hall = new Hall(this.stage, this.makers);
    this.folding = new FoldingDesks(this.stage, this.makers);
    this.director = new Director(this.stage.scene, this.nav, this.effects, this.folding, this.held);
    this.rig = new CameraRig(this.stage.camera, canvas, { x: 0, y: 0, z: 0, distance: 100, tilt: OVERVIEW_TILT, turn: 0 }, this.stage.focus);
    this.signs = new Signs(document.getElementById('signs')!, (id) => this.flyTo(id));
    const chosen = q.get('recent') ?? (options.demo ? null : localStorage.getItem(RECENT_CHOICE));
    if (isRecent(chosen)) this.recent = chosen;
    this.ui = new Ui(
      document.getElementById('ui')!,
      {
        flyTo: (id) => this.flyTo(id),
        overview: () => this.overview(),
        act: (a) => this.source.act(a),
        counts: (id) => this.director.busyIn(id),
        show: (recent) => this.show(recent),
      },
      options.demo,
      this.recent,
    );
    this.ui.onSession = (id) => this.selectSession(id);
    this.source = options.demo ? new DemoSource(options.build, q.has('still'), Number(q.get('more') ?? 0), q.get('try'), q.get('tryName'), q.get('tryColor')) : new LiveSource();
    this.listen(canvas);
  }

  async open() {
    const { stage } = this;
    const names: Held[] = ['mug', 'phone', 'folder', 'sign', 'marker', 'book', 'box', 'paddle'];
    const [lounge, meeting, visitors] = await Promise.all([
      Lounge.create(stage, this.makers),
      Meeting.create(stage, this.makers),
      Visitors.create(stage, this.makers),
      this.hall.load(),
      this.folding.load(),
      ...names.map(async (n) => (this.held[n] = await loadModel(`${HALL_MODELS}held_${n}.glb`))),
    ]);
    Object.assign(this, { lounge, meeting, visitors });
    this.director.setLounge(lounge);
    const v: Home = {
      id: 'visitors', version: 0, outline: visitors.outline, obstacles: visitors.obstacles, height: visitors.height, spots: visitors.spots, helperSeats: visitors.helperSeats,
      workers: visitors.workers, helper: visitors.helper, color: '#7d88a6', screen: '#58c7f3', effect: null, showHelperDesk: (s, on) => visitors.showHelperDesk(s, on),
    };
    this.director.setHome(v);
    await document.fonts.ready;
    this.news = new News(meeting, this.nav, this.effects, stage.scene, this.held, document.getElementById('ui')!, () => this.flyTo('meeting'));
    stage.onLight = (l) => {
      this.hall.setLight(l);
      for (const place of [lounge, meeting, visitors]) place.setLight(l);
      this.news.setLight(l.lamp);
    };
    this.buildHall([], []);
    stage.updateLight();
    stage.onFrame.push((dt, time) => this.frame(dt, time));
    this.source.start(
      (s) => this.receive(s),
      (ok) => this.ui.connection(ok),
    );
    // Time goes on without news from the server, too.
    setInterval(() => this.recent !== 'all' && this.again(), 30_000);
  }

  // --- state ---------------------------------------------------------------------------------------------

  private receive(s: StudioState) {
    if (!this.options.demo && s.build && s.build !== 'dev' && this.options.build !== 'dev' && this.state && this.state.build !== s.build) {
      // The studio was updated: take the new page.
      location.reload();
      return;
    }
    this.latest = s;
    this.ahead = s.now - Date.now();
    this.pending = s;
    void this.work();
  }

  /** Draws only what was active in this time. */
  private show(recent: Recent) {
    this.recent = recent;
    this.fresh.clear();
    if (!this.options.demo) localStorage.setItem(RECENT_CHOICE, recent);
    this.again();
  }

  /** Applies the newest state once more, as of now. */
  private again() {
    if (this.latest) this.receive({ ...this.latest, now: Date.now() + this.ahead });
  }

  /** Applies states one after the other, always the newest one. */
  private async work() {
    if (this.working) return;
    this.working = true;
    try {
      while (this.pending) {
        const s = this.pending;
        this.pending = null;
        await this.apply(s);
      }
    } finally {
      this.working = false;
    }
  }

  private async apply(all: StudioState) {
    // While the settings file cannot be read there are no rooms at all. When it is back, they are not new.
    if (!all.problem) {
      const there = all.projects.filter((p) => p.status !== 'archived').map((p) => p.id);
      if (this.known) for (const id of there) if (!this.known.has(id)) this.fresh.add(id);
      this.known = new Set(there);
    }
    this.state = all;
    const s = onlyRecent(all, this.recent, this.fresh);
    this.director.setClock(s.now);
    this.director.options = s.options;
    const placed = this.first;
    const open = s.projects.filter((p) => p.status !== 'archived');
    // The spot of a room that the filter hides is empty, but not free.
    const taken = all.projects.filter((p) => p.status !== 'archived').flatMap((p) => p.cells);
    const usedKey = [open.flatMap((p) => p.cells), taken].map((cells) => cells.map(cellKey).sort().join('|')).join('/');
    const closed = [...this.rooms.values()].filter((e) => !open.some((p) => p.id === e.project.id));
    await Promise.all(closed.map((e) => this.closeRoom(e, true)));
    if (this.selected && has(all, this.selected) && !has(s, this.selected)) this.overview();
    if (usedKey !== this.usedKey) {
      this.usedKey = usedKey;
      this.buildHall(open, taken);
    }
    if (placed) {
      const entries = await Promise.all(open.map((p) => this.loadRoom(p).catch((e) => this.failed(p, e))));
      for (const e of entries) if (e) this.addRoom(e, false);
    } else {
      for (const p of open) {
        const old = this.rooms.get(p.id);
        if (old?.key === this.roomKey(p)) continue;
        const e = await this.loadRoom(p).catch((x) => this.failed(p, x));
        if (!e) continue;
        const animate = !old || !same(old.project, p);
        // The old one packs itself away first, often on the same spot.
        if (animate) e.room.hide();
        if (old) await this.closeRoom(old, animate);
        this.addRoom(e, animate);
      }
    }
    for (const p of open) {
      const e = this.rooms.get(p.id);
      if (!e) continue;
      e.project = p;
      e.room.setSpecial(stageFor(p.count, e.theme.stages), !placed);
      e.room.cover(p.status === 'quiet');
      if (placed) e.room.awake = p.status === 'quiet' ? 0 : 1;
    }
    await this.showShelf(s.projects.filter((p) => p.status === 'archived'));
    if (closed.length || placed || this.navDirty) this.buildNav();
    this.director.sync(s.sessions, placed);
    this.ui.update(all, s);
    this.updateSigns();
    if (placed) {
      this.first = false;
      this.start();
    }
  }

  private failed(p: ProjectState, e: unknown): null {
    console.error(`The room of ${p.name} could not be loaded`, e);
    return null;
  }

  private start() {
    const q = this.options.query;
    const n = (k: string) => (q.has(k) ? Number(q.get(k)) : undefined);
    if (q.has('room')) this.flyTo(q.get('room')!);
    if (q.has('session')) this.selectSession(q.get('session')!);
    const view = Object.fromEntries((['x', 'y', 'z', 'distance', 'turn', 'tilt'] as const).map((k) => [k, n(k)]).filter(([, v]) => v !== undefined)) as Partial<View>;
    this.rig.jump(view);
    this.stage.start();
    document.getElementById('cover')!.classList.add('gone');
    if (q.has('map')) this.ui.openMap();
    void this.meet();
    this.stage.frame(0.016);
    requestAnimationFrame(() => requestAnimationFrame(() => ((window as unknown as { ready: boolean }).ready = true)));
  }

  /** Tells what happened when the user comes back after a while. */
  private async meet() {
    const q = this.options.query;
    const last = Number(localStorage.getItem(LAST_VISIT) ?? 0);
    const visit = () => document.visibilityState === 'visible' && localStorage.setItem(LAST_VISIT, String(Date.now()));
    const now = Date.now();
    const since = q.has('news') ? now - Number(q.get('news') || 480) * 60_000 : last;
    if (since && (q.has('news') || this.longAway(now - since))) {
      await this.gather(await this.source.report(Math.max(since, now - 14 * 24 * 60 * 60_000)));
    }
    visit();
    setInterval(visit, 60_000);
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', async () => {
      if (document.hidden) {
        visit();
        hiddenAt = Date.now();
      } else if (hiddenAt && this.longAway(Date.now() - hiddenAt)) {
        await this.gather(await this.source.report(hiddenAt));
      }
    });
  }

  /** Whether being away for this long is worth a meeting. */
  private longAway(ms: number): boolean {
    const after = this.state?.options.meetingAfter ?? null;
    return after !== null && ms > after * 60_000 && !this.options.demo;
  }

  private async gather(report: Report | null) {
    if (!report?.items.length) return;
    const looks = new Map(await Promise.all(report.items.slice(0, SPEAKERS).map(async ({ project }) => [project, await this.look(project)] as const)));
    this.news.begin(report, (id) => looks.get(id) ?? null, true);
  }

  /** The outfits of a project. One whose room is not drawn, because of the filter or on the shelf, sends somebody too. */
  private async look(id: string) {
    const e = this.rooms.get(id);
    if (e) return { workers: e.room.workers, color: e.project.color, key: `${id}/${e.home.version}` };
    const p = this.state?.projects.find((x) => x.id === id);
    if (!p) return null;
    const theme = await this.theme(p.theme, p.themeVersion).catch(() => null);
    const load = (n: string) => loadModel(`/rooms/${p.theme}/models/${n}.glb`).catch(() => null);
    const found = theme ? (await Promise.all(['worker', ...(theme.workers ?? [])].map(load))).filter((m) => m !== null) : [];
    const workers = found.length ? found : [await loadModel('/rooms/plain/models/worker.glb')];
    // Its room or colour may have changed since the last meeting.
    forgetAgents(`${id}/meeting/`);
    return { workers, color: p.color, key: `${id}/meeting` };
  }

  // --- rooms -------------------------------------------------------------------------------------------------

  private roomKey(p: ProjectState): string {
    return [p.theme, p.themeVersion, p.color, p.name, p.cells.map(cellKey).join('|')].join('/');
  }

  private theme(id: string, version: string): Promise<RoomFile> {
    const key = `${id}?${version}`;
    let t = this.themes.get(key);
    if (!t) {
      t = retry(async () => {
        const r = await fetch(`/rooms/${id}/room.json?v=${version}`);
        if (!r.ok) throw Object.assign(new Error(`There is no room "${id}"`), { response: r });
        return (await r.json()) as RoomFile;
      });
      t.catch(() => this.themes.delete(key));
      this.themes.set(key, t);
    }
    return t;
  }

  private async loadRoom(p: ProjectState): Promise<Entry> {
    const old = this.rooms.get(p.id);
    if (old && old.project.theme === p.theme && old.project.themeVersion !== p.themeVersion) forgetModels(`/rooms/${p.theme}/`);
    let id = p.theme;
    const theme = await this.theme(id, p.themeVersion).catch(() => ((id = 'plain'), this.theme('plain', '1')));
    const room = await Room.load(
      { id: p.id, title: p.name, color: p.color, cells: p.cells, theme, base: `/rooms/${id}/`, fallback: '/rooms/plain/', special: stageFor(p.count, theme.stages) },
      this.stage,
      this.makers,
    );
    const home: Home = {
      id: p.id, version: ++this.version, outline: room.outline, obstacles: room.obstacles, height: 0.3, spots: room.spots, helperSeats: room.helperSeats,
      workers: room.workers, helper: room.helper, color: p.color, screen: theme.screen ?? '#58c7f3', effect: theme.effect ?? null, showHelperDesk: (s, on) => room.showHelperDesk(s, on),
    };
    return { key: this.roomKey(p), project: p, room, home, theme };
  }

  private navDirty = false;

  private addRoom(e: Entry, animate: boolean) {
    this.rooms.set(e.project.id, e);
    this.director.setHome(e.home);
    if (animate) {
      e.room.unpack();
      this.effects.emit('dust', new THREE.Vector3(e.room.center[0], 0.4, e.room.center[1]), undefined, 30, 3);
    }
    this.navDirty = true;
  }

  private async closeRoom(e: Entry, animate: boolean) {
    this.rooms.delete(e.project.id);
    this.director.removeHome(e.project.id);
    if (animate) {
      this.effects.emit('dust', new THREE.Vector3(e.room.center[0], 0.6, e.room.center[1]), undefined, 40, 3);
      this.packing.add(e.room);
      await e.room.pack();
      this.packing.delete(e.room);
    }
    e.room.dispose();
    forgetAgents(`${e.project.id}/${e.home.version}/`);
    this.navDirty = true;
  }
  private packing = new Set<Room>();

  /** Tiny models of archived projects on the lounge's shelf. */
  private async showShelf(list: ProjectState[]) {
    const before = [...this.minis.keys()].join('|');
    for (const [id, m] of this.minis) {
      if (list.some((p) => p.id === id && `${p.theme}/${p.color}` === m.key)) continue;
      m.builder.dispose();
      this.minis.delete(id);
    }
    const stand = await loadModel(`${HALL_MODELS}stand.glb`);
    for (const p of list) {
      if (this.minis.has(p.id)) continue;
      const taken = new Set([...this.minis.values()].map((m) => m.at));
      const at = this.lounge.shelfPlaces.find((v) => !taken.has(v));
      if (!at) break;
      const prop = await loadModel(`/rooms/${p.theme}/models/prop.glb`).catch(() => loadModel('/rooms/plain/models/prop.glb'));
      const b = new Builder({ stage: this.stage, makers: this.makers, origin: [at.x, at.z], color: p.color, title: p.name });
      b.put(stand, 0, at.y, 0);
      const box = prop.bounds;
      const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, (box.max.y - box.min.y) * 0.85);
      b.put(prop, 0, at.y + 0.075, 0, 0, 0.5 / size);
      b.finish();
      this.minis.set(p.id, { key: `${p.theme}/${p.color}`, builder: b, at, project: p });
      if (!this.first) this.effects.emit('stars', at.clone().add(new THREE.Vector3(0, 0.4, 0)), p.color, 10);
    }
    if (before !== [...this.minis.keys()].join('|')) this.lounge.fillShelf(new Set([...this.minis.values()].map((m) => m.at)));
  }

  // --- hall -----------------------------------------------------------------------------------------------------

  /** `taken` are the spots of all rooms, those that are not shown included. */
  private buildHall(open: ProjectState[], taken: Cell[]) {
    const rings = Math.max(2, ...open.flatMap((p) => p.cells).map(ringOf));
    const used = new Set([...taken, MEETING, VISITORS].map(cellKey));
    this.platforms = open.map((p) => outline(p.cells));
    this.hall.build(rings, used, this.platforms);
    this.director.door = this.hall.door;
    this.lounge.benches = this.hall.benches;
    this.navDirty = true;
    if (rings !== this.rings) {
      this.rings = rings;
      this.rig.reach = this.hall.half;
    }
    this.fitWindow();
    if (this.selected === null && !(this.rig.moved && !this.first)) this.overview(this.first);
  }

  private buildNav() {
    this.navDirty = false;
    const areas: Area[] = [
      { id: 'lounge', outline: this.lounge.outline, height: this.lounge.height, obstacles: this.lounge.obstacles },
      { id: 'meeting', outline: this.meeting.outline, height: this.meeting.height, obstacles: this.meeting.obstacles },
      { id: 'visitors', outline: this.visitors.outline, height: this.visitors.height, obstacles: this.visitors.obstacles },
      ...[...this.rooms.values()].map((e) => ({ id: e.project.id, outline: e.room.outline, height: 0.3, obstacles: e.room.obstacles })),
    ];
    this.nav.build(this.hall.half + 4, areas, (x, z) => this.hall.inside(x, z) || (Math.abs(x) < 1.2 && z > this.hall.door[1] - 1 && z < this.hall.door[1] + 3.5), this.hall.obstacles);
    this.director.reroute();
  }

  // --- camera ------------------------------------------------------------------------------------------------------

  /** The view that just shows every room. The empty outer floor may run out of the window. */
  private fit(turn = 0, tilt = OVERVIEW_TILT): Partial<View> {
    const rooms = [this.lounge.outline, this.meeting.outline, this.visitors.outline, ...this.platforms];
    const points = rooms.flat().flatMap(([x, z]) => {
      const back = x * Math.sin(turn) + z * Math.cos(turn) < 0;
      return [new THREE.Vector3(x, 0, z), new THREE.Vector3(x, back ? 4 : 0.3, z)];
    });
    return this.frameOf(points, turn, tilt, { left: -0.95, right: 0.95, top: 1 - 150 / innerHeight, bottom: -1 + 110 / innerHeight });
  }

  /** The opening view and how far out you can zoom both depend on the rooms and on the shape of the window. */
  private fitWindow() {
    this.homeView = this.fit();
    this.rig.maxDistance = Math.max(this.fitHall(), this.homeView.distance ?? 100) * 1.15;
  }

  /** How far away the camera may go: until the whole hall with its walls is in view. */
  private fitHall(): number {
    const points = this.hall.outline.flatMap(([x, z]) => [new THREE.Vector3(x, 0, z), new THREE.Vector3(x, z < 0 ? 4.6 : 0.8, z)]);
    return this.frameOf(points, 0, OVERVIEW_TILT, { left: -0.985, right: 0.985, top: 0.86, bottom: -0.96 }).distance ?? 100;
  }

  /** The view of one platform, with room for the strip, the sign and, on a wide window, the panel. */
  private fitRoom(poly: Point[]): Partial<View> {
    const middle = (Math.min(...poly.map((p) => p[1])) + Math.max(...poly.map((p) => p[1]))) / 2;
    const points = poly.flatMap(([x, z]) => [new THREE.Vector3(x, 0, z), new THREE.Vector3(x, z < middle ? 3.6 : 0.3, z)]);
    const panel = Math.min(0.9, (330 / innerWidth) * 2);
    const turn = this.rig.goal.turn;
    return this.frameOf(points, turn, 0.65, { left: innerWidth > 1000 ? -1 + panel : -0.95, right: 0.97, top: 1 - 230 / innerHeight, bottom: -0.93 });
  }

  /** Finds the closest view in which all points lie inside a part of the window (-1..1 each way). */
  private frameOf(points: THREE.Vector3[], turn: number, tilt: number, area: { left: number; right: number; top: number; bottom: number }): Partial<View> {
    const cam = new THREE.PerspectiveCamera(this.stage.camera.fov, this.stage.camera.aspect);
    const v = new THREE.Vector3();
    const at = new THREE.Vector3(points.reduce((s, p) => s + p.x, 0) / points.length, 0, points.reduce((s, p) => s + p.z, 0) / points.length);
    const back = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
    const right = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn));
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    let near = 10;
    let far = 300;
    for (let i = 0; i < 20; i++) {
      const d = (near + far) / 2;
      let box = { left: 9, right: -9, top: -9, bottom: 9 };
      for (let k = 0; k < 5; k++) {
        cam.position.copy(at).addScaledVector(back, Math.cos(tilt) * d);
        cam.position.y = Math.sin(tilt) * d;
        cam.lookAt(at);
        cam.updateMatrixWorld();
        cam.updateProjectionMatrix();
        box = { left: 9, right: -9, top: -9, bottom: 9 };
        for (const p of points) {
          v.copy(p).project(cam);
          box.left = Math.min(box.left, v.x);
          box.right = Math.max(box.right, v.x);
          box.top = Math.max(box.top, v.y);
          box.bottom = Math.min(box.bottom, v.y);
        }
        at.addScaledVector(back, -((box.top + box.bottom - area.top - area.bottom) / 2) * d * half * 1.2);
        at.addScaledVector(right, ((box.left + box.right - area.left - area.right) / 2) * d * half * cam.aspect * 0.9);
      }
      if (box.right - box.left < area.right - area.left && box.top - box.bottom < area.top - area.bottom) far = d;
      else near = d;
    }
    return { x: at.x, y: 0, z: at.z, distance: far, tilt, turn };
  }

  overview(jump = false) {
    this.selected = null;
    this.ui.select(null);
    if (jump) this.rig.jump(this.homeView);
    else this.rig.fly(this.homeView);
  }

  flyTo(id: string) {
    if (id === 'news') return;
    this.selected = id;
    if (id === 'lounge') {
      this.ui.select(null);
      this.rig.fly({ x: 0, y: 0.9, z: 0.4, distance: 31, tilt: 0.65 });
    } else if (id === 'meeting') {
      this.ui.select(null);
      this.rig.fly({ x: this.meeting.origin[0], y: 1.3, z: this.meeting.origin[1] - 0.6, distance: 24, tilt: 0.52, turn: 0 });
    } else if (id === 'visitors') {
      this.ui.select({ kind: 'room', id });
      this.rig.fly(this.fitRoom(this.visitors.outline));
    } else {
      const e = this.rooms.get(id);
      if (!e) return;
      this.ui.select({ kind: 'room', id });
      this.rig.fly(this.fitRoom(e.room.outline));
    }
  }

  selectSession(id: string) {
    const w = this.director.workers.get(id);
    this.selected = id;
    this.ui.select({ kind: 'session', id });
    if (w?.actor) this.rig.fly({ x: w.actor.x, y: 1.1, z: w.actor.z, distance: 13, tilt: Math.min(this.rig.goal.tilt, 0.62) });
  }

  // --- pointer --------------------------------------------------------------------------------------------------------

  private listen(canvas: HTMLElement) {
    this.rig.keysOn = () => !this.ui.covers;
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.ui.settings.isOpen) this.ui.settings.close();
      else if (this.ui.mapOpen) this.ui.closeMap();
      else this.overview();
    });
    addEventListener('resize', () => {
      this.fitWindow();
      if (this.selected === null && !this.rig.moved) this.overview();
    });
    canvas.addEventListener('pointermove', (e) => (this.pointer = { x: e.clientX, y: e.clientY }));
    canvas.addEventListener('pointerleave', () => (this.pointer = null));
    canvas.addEventListener('click', (e) => {
      if (this.rig.dragged) return;
      const hit = this.pick(e.clientX, e.clientY);
      if (!hit) return;
      if (hit.kind === 'worker') this.selectSession(hit.worker.session.id);
      else if (hit.kind === 'room') this.flyTo(hit.id);
    });
  }

  private pick(x: number, y: number): { kind: 'worker'; worker: WorkerView; helper?: string } | { kind: 'room'; id: string } | { kind: 'mini'; mini: Mini } | null {
    let best: ReturnType<Studio['pick']> = null;
    let bestD = 1;
    const test = (actor: Actor, found: NonNullable<ReturnType<Studio['pick']>>) => {
      const s = actor.agent.scale;
      V.set(actor.x, (this.nav.height(actor.x, actor.z) + 0.85 * s), actor.z);
      const away = V.distanceTo(this.stage.camera.position);
      V.project(this.stage.camera);
      const px = this.pixels(away);
      const dx = (((V.x + 1) / 2) * innerWidth - x) / Math.max(9, 0.62 * s * px);
      const dy = (((1 - V.y) / 2) * innerHeight - y) / Math.max(11, 0.9 * s * px);
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = found;
      }
    };
    for (const w of this.director.workers.values()) {
      if (w.actor) test(w.actor, { kind: 'worker', worker: w });
      for (const [id, h] of w.helpers) test(h.actor, { kind: 'worker', worker: w, helper: id });
    }
    if (best) return best;
    for (const m of this.minis.values()) {
      V.copy(m.at).add(V2.set(0, 0.3, 0));
      const px = this.pixels(V.distanceTo(this.stage.camera.position));
      V.project(this.stage.camera);
      if (Math.hypot(((V.x + 1) / 2) * innerWidth - x, ((1 - V.y) / 2) * innerHeight - y) < 0.36 * px) return { kind: 'mini', mini: m };
    }
    const f = this.rig.floorAt(x, y, 0.3);
    const id = f && this.nav.areaAt(f.x, f.z);
    return id ? { kind: 'room', id } : null;
  }

  /** Pixels per metre at this distance. */
  private pixels(away: number): number {
    return innerHeight / (2 * away * Math.tan(THREE.MathUtils.degToRad(this.stage.camera.fov / 2)));
  }

  private hover() {
    const p = this.pointer;
    if (!p || this.ui.covers) {
      this.ui.hover(0, 0, null);
      return;
    }
    const hit = this.pick(p.x, p.y);
    this.stage.canvas.style.cursor = hit && hit.kind !== 'mini' ? 'pointer' : 'grab';
    if (hit?.kind === 'worker') {
      const { session: s, home } = hit.worker;
      const h = hit.helper ? hit.worker.helpers.get(hit.helper)?.state : null;
      const now = Date.now();
      this.ui.hover(p.x, p.y, {
        title: h ? h.label || 'Helper' : s.title,
        lines: h ? [`Helper of “${s.title}”`, `${DOING[h.activity]} for ${span(now - h.since)}`] : [`${DOING[s.activity]} for ${span(now - s.since)}`, ...(s.helpers.length ? [plural(s.helpers.length, 'helper')] : [])],
        color: home.color,
      });
    } else if (hit?.kind === 'mini') this.ui.hover(p.x, p.y, { title: hit.mini.project.name, lines: ['Archived. It unpacks when work starts again.'], color: hit.mini.project.color });
    else this.ui.hover(0, 0, null);
  }

  // --- every frame -------------------------------------------------------------------------------------------------------

  private updateSigns() {
    const list: SignData[] = [];
    for (const { project: p, room } of this.rooms.values()) {
      const { busy, resting } = this.director.busyIn(p.id);
      const detail = p.status === 'quiet' ? 'quiet' : [busy && `${busy} working`, resting && `${resting} resting`].filter(Boolean).join(', ');
      list.push({ id: p.id, title: p.name, detail, color: p.color, x: room.sign.x, z: room.sign.z, y: 0, edge: room.outline, kind: 'room', dim: p.status === 'quiet' || (!busy && !resting) });
    }
    const [mx, mz] = this.meeting.origin;
    const [vx, vz] = this.visitors.origin;
    list.push({ id: 'lounge', title: 'Lounge', detail: '', color: '#ffb060', x: 0, z: 0, y: 0, edge: this.lounge.outline, kind: 'place', dim: false });
    list.push({ id: 'meeting', title: 'Meeting room', detail: '', color: '#ff8f7a', x: mx, z: mz, y: 0, edge: this.meeting.outline, kind: 'place', dim: false });
    list.push({ id: 'visitors', title: 'Visitors', detail: '', color: '#c9c3d6', x: vx, z: vz, y: 0, edge: this.visitors.outline, kind: 'place', dim: false });
    const folders = new Map<string, Point[]>();
    for (const w of this.director.workers.values()) {
      if (w.more && w.actor) list.push({ id: `more-${w.session.id}`, title: `+${w.more}`, detail: '', color: '#fff', x: w.actor.x, z: w.actor.z, y: 2.5, kind: 'small', dim: false });
      if (w.home.id !== 'visitors' || !w.actor || w.resting === 'lounge') continue;
      folders.set(w.session.folder, [...(folders.get(w.session.folder) ?? []), [w.actor.x, w.actor.z]]);
    }
    for (const [name, at] of folders) {
      list.push({ id: `folder-${name}`, title: name, detail: '', color: '#c9c3d6', x: at.reduce((s, p) => s + p[0], 0) / at.length, z: at.reduce((s, p) => s + p[1], 0) / at.length, y: 2.45, kind: 'small', dim: false });
    }
    this.signs.set(list);
  }

  private wasNear = false;

  private frame(dt: number, time: number) {
    const w = this.selected ? this.director.workers.get(this.selected) : null;
    if (w?.actor && w.actor.walking && !this.rig.moved) Object.assign(this.rig.goal, { x: w.actor.x, z: w.actor.z });
    this.rig.update(dt);
    this.stage.moving = this.rig.moving;
    const { turn, distance } = this.rig.view;
    this.stage.shadowRange = Math.min(this.hall.half + 3, Math.max(13, distance * 0.52));
    this.hall.update(dt, turn);
    this.director.update(dt, turn);
    this.news.update(dt, turn);
    const live = distance < 60 ? 1 : 0.6;
    this.lounge.builder.update(dt, time, this.effects, live);
    this.visitors.update(dt);
    for (const { room, project } of this.rooms.values()) {
      const { busy, resting } = this.director.busyIn(project.id);
      const goal = busy ? 0.7 + Math.min(0.3, busy * 0.1) : resting ? 0.3 : 0.08;
      room.activity += (goal - room.activity) * Math.min(1, dt * 1.6);
      const awake = project.status === 'quiet' ? 0 : 1;
      if (room.awake !== awake) room.awake = Math.abs(awake - room.awake) < 0.01 ? awake : room.awake + (awake - room.awake) * Math.min(1, dt * 1.5);
      room.update(dt, time, this.effects);
    }
    for (const r of this.packing) r.update(dt, time, this.effects);
    this.effects.update(dt);
    this.signAge += dt;
    if (this.signAge > 0.5) {
      this.signAge = 0;
      this.updateSigns();
    }
    const near = distance < 58;
    if (near !== this.wasNear) {
      this.wasNear = near;
      this.signs.measure();
    }
    this.signs.focus = this.selected;
    if (this.stage.frames % 15 === 0) this.signs.covered = this.ui.covered();
    if (document.body.dataset.at !== (this.selected ?? '')) document.body.dataset.at = this.selected ?? '';
    this.signs.update(this.stage.camera, turn, distance, innerWidth, innerHeight, dt);
    const home = this.homeView;
    const zoomed = distance < (home.distance ?? 100) * 0.72;
    const away = Math.abs(turn - (home.turn ?? 0)) > 0.3 || Math.hypot(this.rig.view.x - (home.x ?? 0), this.rig.view.z - (home.z ?? 0)) > 9;
    this.ui.setZoomed(zoomed, zoomed || away);
    this.hoverAge += dt;
    if (this.hoverAge > 0.08) {
      this.hoverAge = 0;
      this.hover();
    }
  }
}

const same = (a: ProjectState, b: ProjectState) => a.cells.map(cellKey).join('|') === b.cells.map(cellKey).join('|');
const has = (s: StudioState, id: string) => s.projects.some((p) => p.id === id) || s.sessions.some((x) => x.id === id);
const V = new THREE.Vector3();
const V2 = new THREE.Vector3();

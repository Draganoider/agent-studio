/** The meeting: one agent of each project tells what happened since the last visit. */
import * as THREE from 'three';
import type { Report, ReportItem } from '../../../shared/types.ts';
import { Agent, lookOf, type HeldModels } from '../core/agent.ts';
import type { Model } from '../core/assets.ts';
import type { Effects } from '../core/effects.ts';
import { Actor } from './actor.ts';
import type { Nav } from './nav.ts';
import type { Meeting } from './places.ts';
import { el, fill, plural, span } from './words.ts';

const TALK = 8;
/** How many projects a meeting tells about. */
export const SPEAKERS = 9;

export function facts(i: ReportItem): string {
  return [i.sessions && `${plural(i.sessions, 'session')}`, i.minutes >= 1 && `${span(i.minutes * 60000)} of work`, i.commits && plural(i.commits, 'commit')].filter(Boolean).join(', ') || 'Got started';
}

interface Speaker {
  item: ReportItem;
  actor: Actor;
  seat: Meeting['seats'][number];
}

export class News {
  private canvas = document.createElement('canvas');
  private texture: THREE.CanvasTexture;
  private speakers: Speaker[] = [];
  private leaving: Actor[] = [];
  private turn = -1;
  private clock = 0;
  private phase: 'idle' | 'gather' | 'talk' | 'clap' | 'done' = 'idle';
  private report: Report | null = null;
  private card = el('section.news', { ariaLabel: 'What happened while you were away' });
  private drawn = '';

  constructor(
    private meeting: Meeting,
    private nav: Nav,
    private effects: Effects,
    private scene: THREE.Scene,
    private held: HeldModels,
    root: HTMLElement,
    private onWatch: () => void,
  ) {
    this.canvas.width = 1120;
    this.canvas.height = 580;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    meeting.screen.material.map = this.texture;
    meeting.screen.material.needsUpdate = true;
    root.append(this.card);
    this.draw();
  }

  /** Starts the meeting. `look` gives the outfit of a project. */
  begin(report: Report, look: (project: string) => { workers: Model[]; color: string; key: string } | null, placed: boolean) {
    this.end();
    const items = report.items.slice(0, SPEAKERS);
    if (!items.length) return;
    this.report = report;
    items.forEach((item, i) => {
      const l = look(item.project);
      const seat = this.meeting.seats.find((s) => !s.user);
      if (!l || !seat) return;
      seat.user = item.project;
      const seed = (i * 0.37) % 1;
      const n = lookOf(l.workers, seed);
      const agent = new Agent({ model: l.workers[n]!, tool: 'claude', project: l.color, scale: 1 }, `${l.key}/worker${n}/claude`, this.held, seed);
      this.scene.add(agent.root);
      const actor = new Actor(agent, this.nav);
      // The first speaker is already at the lectern.
      const first = this.speakers.length === 0;
      if (placed) actor.place(first ? this.meeting.stageStation : seat);
      else if (first) actor.walkTo(this.meeting.stageStation);
      this.speakers.push({ item, actor, seat });
    });
    this.phase = 'gather';
    this.clock = 0;
    this.turn = -1;
    this.showCard();
    this.draw();
  }

  get running(): boolean {
    return this.phase !== 'idle';
  }

  end() {
    for (const s of this.speakers) {
      s.seat.user = null;
      s.actor.vanish();
      this.leaving.push(s.actor);
      this.effects.emit('dust', new THREE.Vector3(s.actor.x, 0.6, s.actor.z), undefined, 5);
    }
    this.speakers = [];
    this.phase = 'idle';
    this.report = null;
    this.card.classList.remove('on');
    this.draw();
  }

  private showCard() {
    const r = this.report;
    if (!r) return;
    this.card.classList.add('on');
    fill(
      this.card,
      el('button.close', { type: 'button', ariaLabel: 'Close', onclick: () => this.end() }, '×'),
      el('h2', {}, `While you were away for ${span(r.until - r.since)}`),
      el('ul', {}, ...r.items.slice(0, SPEAKERS).map((i) => el('li', { style: `--c:${i.color}`, className: this.speakers[this.turn]?.item === i ? 'now' : '' }, el('i'), el('span', {}, i.name, el('em', {}, facts(i)))))),
      el('div.actions', {}, el('button', { type: 'button', onclick: () => this.onWatch() }, 'Watch the meeting')),
    );
  }

  update(dt: number, turn: number) {
    for (const s of this.speakers) s.actor.update(dt, turn);
    for (const a of this.leaving) {
      a.update(dt, turn);
      if (a.gone) a.dispose();
    }
    this.leaving = this.leaving.filter((a) => !a.gone);
    if (this.phase === 'idle') return;
    this.clock += dt;
    const now = this.speakers[this.turn];
    if (this.phase === 'gather' && this.clock > 2.5) this.next();
    else if (this.phase === 'talk' && now && !now.actor.walking && now.actor.settled > TALK) {
      this.phase = 'clap';
      this.clock = 0;
      for (const s of this.speakers) if (s !== now && !s.actor.walking) s.actor.pose('clap');
      this.effects.emit('confetti', new THREE.Vector3(now.actor.x, 2, now.actor.z), now.item.color, 26);
    } else if (this.phase === 'clap' && this.clock > 2) {
      for (const s of this.speakers) if (s !== now && !s.actor.walking) s.actor.pose('listen');
      if (now) now.actor.walkTo(now.seat);
      this.next();
    } else if (this.phase === 'done' && this.clock > 14) this.end();
  }

  private next() {
    this.turn++;
    this.clock = 0;
    const s = this.speakers[this.turn];
    if (s) {
      this.phase = 'talk';
      s.actor.walkTo(this.meeting.stageStation);
    } else this.phase = 'done';
    this.showCard();
    this.draw();
  }

  // --- the big screen --------------------------------------------------------------------------------

  private draw() {
    const g = this.canvas.getContext('2d')!;
    const { width: w, height: h } = this.canvas;
    const item = this.speakers[this.turn]?.item;
    const key = item ? item.project : this.phase;
    if (key === this.drawn) return;
    this.drawn = key;
    const own = new THREE.Color(item?.color ?? '#6a5a9c');
    const shade = (light: number) => `#${own.clone().multiplyScalar(light).getHexString()}`;
    const back = g.createLinearGradient(0, 0, w, h);
    back.addColorStop(0, shade(0.2));
    back.addColorStop(1, shade(0.07));
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    const font = (size: number, weight = 800) => (g.font = `${weight} ${size}px 'Nunito Variable', sans-serif`);
    const fit = (text: string, size: number, room: number, weight = 800) => {
      do font(size, weight);
      while (g.measureText(text).width > room && (size -= 4) > 20);
    };
    const bright = `#${own.clone().lerp(new THREE.Color('#ffffff'), 0.25).getHexString()}`;
    g.textBaseline = 'alphabetic';
    if (item) {
      g.fillStyle = bright;
      g.fillRect(0, h - 26, w, 26);
      fit(item.name, 118, w - 110);
      g.fillStyle = '#fff6ea';
      g.fillText(item.name, 56, 138);
      // Three numbers, as large as they fit: this is read from the other end of the hall.
      const whole = Math.max(1, Math.round(item.minutes));
      const parts: [string, string][][] = [
        [[String(item.sessions), item.sessions === 1 ? 'session' : 'sessions']],
        whole < 60 ? [[String(whole), 'min of work']] : [[String(Math.floor(whole / 60)), 'h'], [String(whole % 60), 'min']],
        [[String(item.commits), item.commits === 1 ? 'commit' : 'commits']],
      ];
      const shown = parts.filter((_, i) => [item.sessions, item.minutes >= 1, item.commits][i]);
      let size = 190;
      const width = () => shown.reduce((sum, p) => sum + p.reduce((n, [a, b]) => n + (font(size), g.measureText(a).width) + (font(size * 0.28, 700), g.measureText(b).width) + size * 0.16, 0), 0) + (shown.length - 1) * 40;
      while (width() > w - 112 && size > 60) size -= 4;
      let x = 56;
      for (const p of shown) {
        for (const [n, unit] of p) {
          font(size);
          g.fillStyle = bright;
          g.fillText(n, x, 346);
          x += g.measureText(n).width + size * 0.05;
          font(size * 0.28, 700);
          g.fillStyle = '#e6dcee';
          g.fillText(unit, x, 346);
          x += g.measureText(unit).width + size * 0.11;
        }
        x += 40;
      }
      g.fillStyle = '#fff6ea';
      item.titles.slice(0, 2).forEach((t, i) => {
        font(44, 650);
        let s = t;
        while (g.measureText(s).width > w - 130 && s.length > 4) s = s.slice(0, -2);
        g.fillText(s === t ? t : s.trimEnd() + '…', 56, 444 + i * 62);
      });
    } else {
      g.textAlign = 'center';
      g.fillStyle = '#fff6ea';
      font(116);
      g.fillText(this.phase === 'gather' ? 'What happened' : this.phase === 'done' ? 'That was all' : 'Agent Studio', w / 2, h / 2 + 6);
      g.fillStyle = '#d3c8de';
      font(52, 700);
      g.fillText(this.phase === 'gather' && this.report ? `in the last ${span(this.report.until - this.report.since)}` : this.phase === 'done' ? 'Back to work' : 'Nothing new to tell', w / 2, h / 2 + 88);
      g.textAlign = 'left';
    }
    this.texture.needsUpdate = true;
  }

  /** Only as bright as a screen should be at this time of day. */
  setLight(lamp: number) {
    this.meeting.screen.material.color.setScalar(1.25 - 0.25 * lamp);
  }
}

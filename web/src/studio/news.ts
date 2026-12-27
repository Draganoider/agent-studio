/** The meeting: one agent of each project tells what happened since the last visit. */
import * as THREE from 'three';
import type { Report, ReportItem } from '../../../shared/types.ts';
import { Agent, type HeldModels } from '../core/agent.ts';
import type { Model } from '../core/assets.ts';
import type { Effects } from '../core/effects.ts';
import { Actor } from './actor.ts';
import type { Nav } from './nav.ts';
import type { Meeting } from './places.ts';
import { el, fill, plural, span } from './words.ts';

const TALK = 8;
const LIMIT = 9;

const hours = (minutes: number) => (minutes < 90 ? `${Math.round(minutes)} min` : `${(minutes / 60).toFixed(minutes < 600 ? 1 : 0)} h`);

export function facts(i: ReportItem): string {
  return [i.sessions && `${plural(i.sessions, 'session')} finished`, i.minutes >= 1 && `${hours(i.minutes)} of work`, i.commits && plural(i.commits, 'commit')].filter(Boolean).join(', ') || 'Got started';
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
  begin(report: Report, look: (project: string) => { worker: Model; color: string; key: string } | null, placed: boolean) {
    this.end();
    const items = report.items.slice(0, LIMIT);
    if (!items.length) return;
    this.report = report;
    items.forEach((item, i) => {
      const l = look(item.project);
      const seat = this.meeting.seats.find((s) => !s.user);
      if (!l || !seat) return;
      seat.user = item.project;
      const agent = new Agent({ model: l.worker, tool: 'claude', project: l.color, scale: 1 }, `${l.key}/worker/claude`, this.held, (i * 0.37) % 1);
      this.scene.add(agent.root);
      const actor = new Actor(agent, this.nav);
      if (placed) actor.place(seat);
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
      el('ul', {}, ...r.items.slice(0, LIMIT).map((i) => el('li', { style: `--c:${i.color}`, className: this.speakers[this.turn]?.item === i ? 'now' : '' }, el('i'), el('span', {}, i.name, el('em', {}, facts(i)))))),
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
    const back = g.createLinearGradient(0, 0, w, h);
    back.addColorStop(0, '#1d2740');
    back.addColorStop(1, '#3a2a4d');
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    const font = (size: number, weight = 800) => (g.font = `${weight} ${size}px 'Nunito Variable', sans-serif`);
    const fit = (text: string, size: number, room: number, weight = 800) => {
      do font(size, weight);
      while (g.measureText(text).width > room && (size -= 4) > 20);
    };
    g.textBaseline = 'alphabetic';
    if (item) {
      g.fillStyle = item.color;
      g.fillRect(0, 0, 22, h);
      g.fillStyle = '#fff6ea';
      fit(item.name, 92, w - 130);
      g.fillText(item.name, 72, 132);
      const numbers: [string, string][] = [
        [String(item.sessions), item.sessions === 1 ? 'session' : 'sessions'],
        [hours(item.minutes), 'of work'],
        [String(item.commits), item.commits === 1 ? 'commit' : 'commits'],
      ];
      numbers.forEach(([n, label], i) => {
        const x = 72 + i * 345;
        g.fillStyle = item.color;
        font(92);
        g.fillText(n, x, 292);
        g.fillStyle = '#d3c8de';
        font(38, 700);
        g.fillText(label, x, 344);
      });
      g.fillStyle = '#fff6ea';
      item.titles.slice(0, 3).forEach((t, i) => {
        font(36, 600);
        let s = t;
        while (g.measureText('· ' + s).width > w - 150 && s.length > 4) s = s.slice(0, -2);
        g.fillText('· ' + (s === t ? t : s.trimEnd() + '…'), 72, 428 + i * 52);
      });
    } else {
      g.textAlign = 'center';
      g.fillStyle = '#fff6ea';
      font(76);
      g.fillText(this.phase === 'gather' ? 'What happened' : this.phase === 'done' ? 'That was all' : 'Agent Studio', w / 2, h / 2 - 6);
      g.fillStyle = '#b9aecb';
      font(38, 700);
      g.fillText(this.phase === 'gather' && this.report ? `in the last ${span(this.report.until - this.report.since)}` : this.phase === 'done' ? 'Back to work' : 'Nothing new to tell', w / 2, h / 2 + 58);
      g.textAlign = 'left';
    }
    this.texture.needsUpdate = true;
  }

  /** Only as bright as a screen should be at this time of day. */
  setLight(lamp: number) {
    this.meeting.screen.material.color.setScalar(1.25 - 0.25 * lamp);
  }
}

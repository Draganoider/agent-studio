/**
 * Name signs of the rooms: always upright, readable from any distance, never on top of each other. Each hangs on
 * the edge of its platform that faces the viewer, like a nameplate, so it covers nobody and it is clear whose it is.
 */
import * as THREE from 'three';
import type { Point } from '../../../shared/hex.ts';
import { el } from './words.ts';

export interface SignData {
  id: string;
  title: string;
  /** Shown from close by. */
  detail: string;
  color: string;
  /** Where a small tag floats. For the others: what the sign stays near to, such as the room's prop. */
  x: number;
  y: number;
  z: number;
  /** The platform's outline; the sign hangs on the corner nearest to the viewer. */
  edge?: Point[];
  kind: 'room' | 'place' | 'small';
  dim: boolean;
}

interface Sign {
  data: SignData;
  root: HTMLElement;
  title: HTMLElement;
  detail: HTMLElement;
  shown: string;
  width: number;
  height: number;
  corner: Point | null;
  at: Point | null;
}

const V = new THREE.Vector3();

export class Signs {
  private signs = new Map<string, Sign>();
  /** The sign of this room stays in view, even when the room fills the screen. */
  focus: string | null = null;

  constructor(
    private layer: HTMLElement,
    private onClick: (id: string) => void,
  ) {}

  set(list: SignData[]) {
    const seen = new Set<string>();
    for (const data of list) {
      seen.add(data.id);
      let s = this.signs.get(data.id);
      if (!s) {
        const title = el('b');
        const detail = el('span');
        const root = el('button.sign', { type: 'button', onclick: () => this.onClick(data.id) }, el('i'), title, detail);
        this.layer.append(root);
        s = { data, root, title, detail, shown: '', width: 0, height: 0, corner: null, at: null };
        this.signs.set(data.id, s);
      }
      s.data = data;
      const key = `${data.title}|${data.detail}|${data.color}|${data.dim}|${data.kind}`;
      if (key !== s.shown) {
        s.shown = key;
        s.title.textContent = data.title;
        s.detail.textContent = data.detail;
        s.root.className = `sign ${data.kind}${data.dim ? ' dim' : ''}`;
        s.root.style.setProperty('--c', data.color);
        s.width = 0;
      }
    }
    for (const [id, s] of this.signs) {
      if (seen.has(id)) continue;
      s.root.remove();
      this.signs.delete(id);
    }
  }

  /** The corner of the platform that faces the viewer. The sign glides there when the hall is turned. */
  private hang(s: Sign, turn: number, dt: number): Point {
    const { x, z, edge } = s.data;
    if (!edge?.length) return [x, z];
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    // Of two corners that are just as near, the one closer to the prop. The current one keeps a small bonus.
    const score = (p: Point) => p[0] * sin + p[1] * cos - 0.06 * Math.hypot(p[0] - x, p[1] - z) + (s.corner && p[0] === s.corner[0] && p[1] === s.corner[1] ? 0.7 : 0);
    let best = edge[0]!;
    for (const p of edge) if (score(p) > score(best)) best = p;
    s.corner = best;
    const k = s.at ? 1 - Math.exp(-dt * 7) : 1;
    s.at = s.at ? [s.at[0] + (best[0] - s.at[0]) * k, s.at[1] + (best[1] - s.at[1]) * k] : [best[0], best[1]];
    return s.at;
  }

  /** Parts of the window that hide what is behind them; a sign that reaches in there is left out. */
  covered: DOMRect[] = [];

  update(camera: THREE.PerspectiveCamera, turn: number, distance: number, width: number, height: number, dt: number) {
    const near = distance < 58;
    this.layer.classList.toggle('near', near);
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const list = [...this.signs.values()]
      .map((s) => {
        const d = s.data;
        const [ax, az] = this.hang(s, turn, dt);
        V.set(ax, d.edge ? 0.35 : d.y, az);
        const away = V.distanceTo(camera.position);
        V.project(camera);
        return { s, away, x: ((V.x + 1) / 2) * width, y: ((1 - V.y) / 2) * height, behind: V.z > 1 };
      })
      .sort((a, b) => (a.s.data.kind === 'small' ? 1 : 0) - (b.s.data.kind === 'small' ? 1 : 0) || a.away - b.away);
    for (const { s, away, x, y, behind } of list) {
      const out = behind || x < -60 || x > width + 60 || ((y < -30 || y > height + 60) && s.data.id !== this.focus) || (s.data.kind === 'small' && !near) || (s.data.kind === 'place' && s.data.id === this.focus);
      if (out) {
        if (s.root.style.visibility !== 'hidden') s.root.style.visibility = 'hidden';
        continue;
      }
      // Larger on a large window, where everything else is larger too.
      const size = Math.max(0.82, Math.min(1.25, 62 / away)) * Math.max(0.95, Math.min(1.5, height / 900));
      if (!s.width) {
        s.width = s.root.offsetWidth;
        s.height = s.root.offsetHeight;
      }
      const w = s.width * size;
      const h = s.height * size;
      let top = s.data.edge ? y - h * 0.4 : y - h;
      if (s.data.id === this.focus) top = Math.min(Math.max(top, 66), height - h - 12);
      for (let i = 0; i < 6; i++) {
        const hit = placed.find((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 2 && top < p.y + p.h + 2 && top + h > p.y - 2);
        if (!hit) break;
        top = hit.y - h - 3;
      }
      if (s.data.id !== this.focus && this.covered.some((c) => x + w / 2 > c.left && x - w / 2 < c.right && top + h > c.top && top < c.bottom)) {
        s.root.style.visibility = 'hidden';
        continue;
      }
      placed.push({ x, y: top, w, h });
      s.root.style.visibility = 'visible';
      s.root.style.transform = `translate(${(x - s.width / 2).toFixed(1)}px, ${(top + h / 2 - s.height / 2).toFixed(1)}px) scale(${size.toFixed(3)})`;
    }
  }

  /** Sizes change when the details appear or disappear. */
  measure() {
    for (const s of this.signs.values()) s.width = 0;
  }
}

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
  /** The platform's outline; the sign hangs on its front, below the middle. */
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
  at: Point | null;
}

const V = new THREE.Vector3();

const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** The convex outline of some points, always in the same direction. */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && cross(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

const inside = (outline: Point[], x: number, y: number) => outline.every((p, i) => cross(p, outline[(i + 1) % outline.length]!, [x, y]) >= 0);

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
        s = { data, root, title, detail, shown: '', width: 0, height: 0, at: null };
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

  /** The point of the platform's front edge below its middle, as the viewer sees it. */
  private hang(s: Sign, turn: number, dt: number): Point {
    const { x, z, edge } = s.data;
    if (!edge?.length) return [x, z];
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    // Seen from here: how far to the right a point is, and how near to the viewer.
    const seen = edge.map(([px, pz]) => [px * cos - pz * sin, px * sin + pz * cos] as const);
    const right = seen.map((p) => p[0]);
    const middle = (Math.min(...right) + Math.max(...right)) / 2;
    let front = -Infinity;
    seen.forEach((a, i) => {
      const b = seen[(i + 1) % seen.length]!;
      if (Math.min(a[0], b[0]) > middle + 0.01 || Math.max(a[0], b[0]) < middle - 0.01) return;
      const k = Math.abs(b[0] - a[0]) < 0.001 ? 0 : Math.max(0, Math.min(1, (middle - a[0]) / (b[0] - a[0])));
      front = Math.max(front, a[1] + (b[1] - a[1]) * k);
    });
    // The room you look at keeps its floor free: its sign hangs in front of the whole platform.
    if (s.data.id === this.focus) front = Math.max(...seen.map((p) => p[1]));
    const to: Point = [middle * cos + front * sin, front * cos - middle * sin];
    const k = s.at ? 1 - Math.exp(-dt * 7) : 1;
    s.at = s.at ? [s.at[0] + (to[0] - s.at[0]) * k, s.at[1] + (to[1] - s.at[1]) * k] : to;
    return s.at;
  }

  /** Parts of the window that hide what is behind them; a sign that reaches in there is left out. */
  covered: DOMRect[] = [];

  update(camera: THREE.PerspectiveCamera, turn: number, distance: number, width: number, height: number, dt: number) {
    const near = distance < 58;
    this.layer.classList.toggle('near', near);
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const open = this.outlineOnScreen(camera, width, height);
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
      // Signs of other rooms never cover the room you look at.
      if (s.data.id !== this.focus && open && open.left < x + w / 2 && open.right > x - w / 2 && [-0.5, 0, 0.5].some((k) => [0, 0.5, 1].some((l) => inside(open.points, x + k * w, top + l * h)))) {
        s.root.style.visibility = 'hidden';
        continue;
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

  /** What the room you look at covers in the window, furniture included: the hull of its edge at two heights. */
  private outlineOnScreen(camera: THREE.PerspectiveCamera, width: number, height: number): { points: Point[]; left: number; right: number } | null {
    const edge = this.focus ? this.signs.get(this.focus)?.data.edge : undefined;
    if (!edge?.length) return null;
    const all = edge.flatMap(([x, z]) => [0.3, 2.6].map((y): Point => {
      V.set(x, y, z).project(camera);
      return [((V.x + 1) / 2) * width, ((1 - V.y) / 2) * height];
    }));
    const points = hull(all);
    return { points, left: Math.min(...points.map((p) => p[0])), right: Math.max(...points.map((p) => p[0])) };
  }

  /** Sizes change when the details appear or disappear. */
  measure() {
    for (const s of this.signs.values()) s.width = 0;
  }
}

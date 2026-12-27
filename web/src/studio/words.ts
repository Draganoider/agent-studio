/** Short words for what sessions do and how long they have been doing it. */
import type { Activity } from '../../../shared/types.ts';

export const DOING: Record<Activity, string> = {
  edit: 'Editing files',
  read: 'Reading',
  run: 'Running a command',
  web: 'Browsing the web',
  think: 'Thinking',
  delegate: 'Working with helpers',
  compact: 'Making room in its memory',
  error: 'A step failed',
  ask: 'Waiting for an answer',
  idle: 'Resting',
};

export function span(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 && h < 10 ? `${h} h ${m % 60} min` : `${h} h`;
  return `${Math.floor(h / 24)} days`;
}

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

type Child = Node | string | null | undefined | false;

/** A small helper for building elements: el('div.panel', { title: 'x' }, child, 'text'). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K | `${K}.${string}`, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const [name, ...classes] = tag.split('.');
  const e = document.createElement(name!) as HTMLElementTagNameMap[K];
  if (classes.length) e.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style') e.setAttribute('style', String(v));
    else if (k in e && k !== 'list') (e as unknown as Record<string, unknown>)[k] = v;
    else e.setAttribute(k, String(v));
  }
  e.append(...(children.filter((c) => c !== null && c !== undefined && c !== false) as (Node | string)[]));
  return e;
}

/** Replaces everything in an element, leaving out what is missing. */
export function fill(e: HTMLElement, ...children: Child[]) {
  e.replaceChildren(...(children.filter((c) => c !== null && c !== undefined && c !== false) as (Node | string)[]));
}

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag: string, props: Record<string, unknown> = {}, ...children: Child[]): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else e.setAttribute(k, String(v));
  }
  e.append(...(children.filter((c) => c !== null && c !== undefined && c !== false) as (Node | string)[]));
  return e;
}

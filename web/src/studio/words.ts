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
type Handlers = Record<string, EventListener | undefined>;

/** What each element does on a click and so on. Kept apart from the element, so that a redraw can replace it. */
const handlers = new WeakMap<Element, Handlers>();

function listen(e: Element, name: string, run: EventListener | undefined) {
  let h = handlers.get(e);
  if (!h) handlers.set(e, (h = {}));
  if (!(name in h)) e.addEventListener(name, (event) => handlers.get(e)![name]?.(event));
  h[name] = run;
}

/**
 * A small helper for building elements: el('div.panel', { title: 'x' }, child, 'text'). Things in a list that can
 * change its order need a `key`.
 */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K | `${K}.${string}`, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const [name, ...classes] = tag.split('.');
  const e = document.createElement(name!) as HTMLElementTagNameMap[K];
  if (classes.length) e.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) listen(e, k.slice(2), v as EventListener);
    else if (k === 'key') e.setAttribute('data-key', String(v));
    else if (k === 'style') e.setAttribute('style', String(v));
    else if (k in e && k !== 'list') (e as unknown as Record<string, unknown>)[k] = v;
    else e.setAttribute(k, String(v));
  }
  e.append(...(children.filter((c) => c !== null && c !== undefined && c !== false) as (Node | string)[]));
  return e;
}

/**
 * Shows these children in an element, leaving out what is missing. Elements that are there already stay and only
 * take over what is new. Replacing them would lose a click between press and release, the keyboard's place, and
 * what someone is typing.
 */
export function fill(e: Element, ...children: Child[]) {
  const next = (children.filter((c) => c !== null && c !== undefined && c !== false) as (Node | string)[]).map((c) => (typeof c === 'string' ? document.createTextNode(c) : c));
  const old = new Set<Node>(e.childNodes);
  let at: ChildNode | null = e.firstChild;
  for (const n of next) {
    let same: Node | undefined;
    for (const o of old) {
      if (!alike(o, n)) continue;
      same = o;
      break;
    }
    if (same) {
      old.delete(same);
      if (same !== n) take(same, n);
    }
    const shown = (same ?? n) as ChildNode;
    if (shown === at) at = at.nextSibling;
    else e.insertBefore(shown, at);
  }
  for (const o of old) (o as ChildNode).remove();
}

const keyOf = (n: Node) => (n instanceof Element ? n.getAttribute('data-key') : null);
const alike = (a: Node, b: Node) => a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

/** Makes an old element look and behave like a new one. */
function take(old: Node, next: Node) {
  if (!(old instanceof Element) || !(next instanceof Element)) {
    if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue;
    return;
  }
  for (const a of [...old.attributes]) if (!next.hasAttribute(a.name)) old.removeAttribute(a.name);
  for (const a of next.attributes) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
  if (old instanceof HTMLInputElement && next instanceof HTMLInputElement && old.value !== next.value) old.value = next.value;
  const now = handlers.get(next) ?? {};
  for (const name of new Set([...Object.keys(handlers.get(old) ?? {}), ...Object.keys(now)])) listen(old, name, now[name]);
  fill(old, ...next.childNodes);
}

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag: string, props: Record<string, unknown> = {}, ...children: Child[]): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) listen(e, k.slice(2), v as EventListener);
    else if (k === 'key') e.setAttribute('data-key', String(v));
    else e.setAttribute(k, String(v));
  }
  e.append(...(children.filter((c) => c !== null && c !== undefined && c !== false) as (Node | string)[]));
  return e;
}

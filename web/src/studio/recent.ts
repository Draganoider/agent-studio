/** The filter in the top strip: draws only what was active lately. It decides what is shown and changes nothing else. */
import type { SessionState, StudioState } from '../../../shared/types.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const midnight = (now: number) => new Date(now).setHours(0, 0, 0, 0);

/** From when on something has to have been active to be shown. Only "today" follows the calendar, the others count back from now. */
export const RECENT = {
  all: { label: 'Any time', from: () => -Infinity },
  hour: { label: 'Last hour', from: (now: number) => now - HOUR },
  '3hours': { label: 'Last 3 hours', from: (now: number) => now - 3 * HOUR },
  today: { label: 'Today', from: midnight },
  '3days': { label: 'Last 3 days', from: (now: number) => now - 3 * DAY },
  week: { label: 'Last week', from: (now: number) => now - 7 * DAY },
  month: { label: 'Last month', from: (now: number) => now - 30 * DAY },
  year: { label: 'Last year', from: (now: number) => now - 365 * DAY },
};
export type Recent = keyof typeof RECENT;

export const isRecent = (v: unknown): v is Recent => typeof v === 'string' && Object.hasOwn(RECENT, v);

/** When a session last did something. One that rests or waits for an answer has done nothing since then. */
export function activeAt(s: SessionState, now: number): number {
  return s.activity === 'idle' || s.activity === 'ask' ? s.since : now;
}

/**
 * The state with only the sessions and rooms that were active in this time. A room stays while one of its sessions
 * does, or when it is in `keep`. Archived projects stay too: they are on the shelf and not in a room.
 */
export function onlyRecent(state: StudioState, recent: Recent, keep: ReadonlySet<string> = new Set()): StudioState {
  if (recent === 'all') return state;
  const from = RECENT[recent].from(state.now);
  const sessions = state.sessions.filter((s) => activeAt(s, state.now) >= from);
  const busy = new Set(sessions.map((s) => s.project));
  return { ...state, sessions, projects: state.projects.filter((p) => p.status === 'archived' || p.lastWorkAt >= from || busy.has(p.id) || keep.has(p.id)) };
}

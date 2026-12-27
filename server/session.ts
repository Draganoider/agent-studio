/** What both readers give back, before it is matched with the user's projects. */
import type { HelperState, SessionState } from '../shared/types.ts';

export interface RawSession extends Omit<SessionState, 'project' | 'folder'> {
  cwd: string;
  /** Time of its newest record. */
  lastAt: number;
  helpers: HelperState[];
}

export const text = (v: unknown): string => (typeof v === 'string' ? v : '');
export const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
export const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
export const time = (v: unknown): number => {
  const t = Date.parse(text(v));
  return Number.isFinite(t) ? t : 0;
};

/** One short line that is safe to show on a sign. */
export function short(v: unknown, limit = 80): string {
  const s = text(v).replace(/\s+/g, ' ').trim();
  return s.length > limit ? s.slice(0, limit - 1).trimEnd() + '…' : s;
}

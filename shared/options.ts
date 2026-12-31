/** The times and the limit on the settings page. The server keeps and checks them, the page offers them and acts on them. */
export interface Options {
  /** Minutes without work until an agent goes from its room to the lounge. */
  loungeAfter: number;
  /** Minutes it stays in the lounge before it goes home. Null: as long as its session is open. */
  loungeFor: number | null;
  /** Days without work until a room is covered with sheets. Null: never. */
  quietAfter: number | null;
  /** Days without work until a room moves to the shelf. Null: never. */
  shelfAfter: number | null;
  /** How many rooms the hall holds before those with the oldest work move to the shelf. Null: no limit. */
  maxRooms: number | null;
  /** Minutes the user has to be away for a meeting. Null: there is none. */
  meetingAfter: number | null;
}

interface Choice {
  /** Null: switched off. */
  standard: number | null;
  unit: 'minute' | 'day' | 'room';
  /** What the page offers. A value written into the file by hand may lie anywhere between the first and the last. */
  values: number[];
  /** Whether it can be switched off. */
  never: boolean;
}

export const CHOICES: Record<keyof Options, Choice> = {
  loungeAfter: { standard: 10, unit: 'minute', values: [1, 2, 5, 10, 15, 20, 30, 45, 60, 120], never: false },
  loungeFor: { standard: 60, unit: 'minute', values: [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720, 1440], never: true },
  quietAfter: { standard: 7, unit: 'day', values: [1, 2, 3, 5, 7, 10, 14, 21, 30], never: true },
  shelfAfter: { standard: 30, unit: 'day', values: [7, 14, 21, 30, 45, 60, 90, 180, 365], never: true },
  maxRooms: { standard: null, unit: 'room', values: [3, 5, 8, 10, 12, 15, 20, 25, 30, 40, 50], never: true },
  meetingAfter: { standard: 45, unit: 'minute', values: [15, 30, 45, 60, 90, 120, 240, 480, 720, 1440], never: true },
};

const NAMES = Object.keys(CHOICES) as (keyof Options)[];

export const STANDARD = Object.fromEntries(NAMES.map((k) => [k, CHOICES[k].standard])) as unknown as Options;

function fits(name: keyof Options, v: unknown): boolean {
  const { values, never } = CHOICES[name];
  return v === null ? never : typeof v === 'number' && v >= values[0]! && v <= values.at(-1)!;
}

/** These options with some of them changed, or null when a change makes no sense. */
export function change(options: Options, changes: unknown): Options | null {
  if (!changes || typeof changes !== 'object') return null;
  const list = Object.entries(changes);
  return list.every(([k, v]) => Object.hasOwn(CHOICES, k) && fits(k as keyof Options, v)) ? { ...options, ...Object.fromEntries(list) } : null;
}

/** What is in the settings file, with the standard for everything that is missing or makes no sense. */
export function cleanOptions(raw: unknown): Options {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(NAMES.map((k) => [k, fits(k, o[k]) ? o[k] : STANDARD[k]])) as unknown as Options;
}

/** Milliseconds without work until an agent goes home. */
export const homeAfter = (o: Options) => (o.loungeFor === null ? Infinity : (o.loungeAfter + o.loungeFor) * 60_000);

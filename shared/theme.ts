/** The settings file of a room, room.json, and where things stand in it. */
import plansJson from '../kit/floor-plans.json' with { type: 'json' };

export type CellPlanName = 'compact' | 'show' | 'work' | 'work2';

export interface Place {
  at: [x: number, z: number];
  rot: number;
  scale?: number;
}

export interface CellPlan {
  prop?: Place;
  special?: Place;
  whiteboard?: Place;
  cabinet?: Place;
  machine?: Place;
  sofa?: Place;
  desks: Place[];
  helpers: Place[];
  free?: { at: [number, number]; size: [number, number] }[];
}

export const PLANS = plansJson.plans as unknown as Record<CellPlanName, CellPlan>;
export const SIZE_PLANS = plansJson.sizes as unknown as Record<'1' | '2' | '3', CellPlanName[]>;

export interface DecorPlace {
  model: string;
  at: [number, number];
  rot?: number;
  scale?: number;
  /** Height above the floor, for things that hang or stand on something. */
  y?: number;
}

export interface Scatter {
  model: string;
  /** How many per cell. */
  count: number;
  scale?: [number, number];
  /** Keep this far from the edge, default 0.4. */
  edge?: number;
}

export interface RoomFile {
  /** Name of the theme, for lists. */
  name: string;
  about?: string;
  floor: {
    pattern: string;
    colors: [string, string, string];
    scale?: number;
    gloss?: number;
    border?: string;
  };
  /** Colour of the platform's side. */
  side?: string;
  /** Main colour of the code on the screens. */
  screen?: string;
  /** Colour of the room's lamps at night. */
  light?: string;
  /** The effect around working agents. */
  effect?: { kind: string; color?: string; rate?: number };
  /** Extra models, listed for each kind of cell. "any" stands in every cell. */
  decor?: Partial<Record<CellPlanName | 'any', DecorPlace[]>>;
  scatter?: Scatter[];
  /** More workers beside the model "worker", so that not everybody looks the same. */
  workers?: string[];
  /** Commits (or sessions, or hours) at which the special place reaches stages 1 to 5. */
  stages?: number[];
}

export const DEFAULT_STAGES = [1, 10, 50, 200, 1000];

export function stageFor(count: number, stages: number[] = DEFAULT_STAGES): number {
  let s = 1;
  stages.forEach((n, i) => {
    if (count >= n) s = i + 1;
  });
  return Math.min(5, s);
}

export function deskCount(size: 1 | 2 | 3): number {
  return SIZE_PLANS[String(size) as '1'].reduce((n, p) => n + PLANS[p].desks.length, 0);
}

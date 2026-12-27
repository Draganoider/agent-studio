/** Where an agent stands or sits at each kind of spot, and what it does there. */
import type { AnimationName } from './poses.ts';
import { Room, type Spot } from './room.ts';

export interface Station {
  x: number;
  z: number;
  /** Direction the agent looks in. */
  rot: number;
  animation: AnimationName;
  seat?: number;
  keys?: [number, number];
}

const at = (s: Spot, right: number, front: number) => {
  const [x, z] = Room.stand(s, right, front);
  return { x, z };
};

export function deskStation(s: Spot, animation: AnimationName = 'type'): Station {
  if (s.kind === 'helper') return { ...at(s, 0, 0.35), rot: s.rot + Math.PI, animation, seat: 0.27, keys: [0.45, 0.48] };
  return { ...at(s, 0, 0.8), rot: s.rot + Math.PI, animation, seat: 0.46, keys: [0.785, 0.55] };
}

export function spotStation(s: Spot, slot: number, animation?: AnimationName): Station {
  switch (s.kind) {
    case 'cabinet':
      return { ...at(s, 0.2, 0.92), rot: s.rot + Math.PI, animation: animation ?? 'dig' };
    case 'machine':
      return animation === 'coffee'
        ? { ...at(s, -0.35, 1.3), rot: s.rot + Math.PI + 0.35, animation }
        : { ...at(s, 0.3, 1.15), rot: s.rot + Math.PI, animation: animation ?? 'lever' };
    case 'whiteboard':
      return { ...at(s, slot === 0 ? 0.5 : -0.65, 0.74), rot: s.rot + Math.PI, animation: animation ?? 'board' };
    case 'sofa':
      return animation === 'nap'
        ? { ...at(s, 0, 0.02), rot: s.rot, animation, seat: 0.42 }
        : { ...at(s, slot === 0 ? -0.55 : 0.55, 0.02), rot: s.rot + (slot === 0 ? 0.12 : -0.12), animation: animation ?? 'lounge', seat: 0.42 };
    default:
      return deskStation(s, animation);
  }
}

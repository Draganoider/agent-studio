/** What stands in the way of agents, as rectangles on the floor. */

export interface Obstacle {
  x: number;
  z: number;
  /** Half the width and depth. */
  w: number;
  d: number;
  rot: number;
}

interface Flat {
  x: number;
  z: number;
}

/** The floor that a placed model covers. */
export function blockOf(s: { x: number; z: number; rot: number; scale: number }, model: { bounds: { min: Flat; max: Flat } }): Obstacle {
  const b = model.bounds;
  const cx = ((b.min.x + b.max.x) / 2) * s.scale;
  const cz = ((b.min.z + b.max.z) / 2) * s.scale;
  return {
    x: s.x + cx * Math.cos(s.rot) + cz * Math.sin(s.rot),
    z: s.z - cx * Math.sin(s.rot) + cz * Math.cos(s.rot),
    w: ((b.max.x - b.min.x) / 2) * s.scale,
    d: ((b.max.z - b.min.z) / 2) * s.scale,
    rot: s.rot,
  };
}

export function insideRect(x: number, z: number, o: Obstacle, margin: number): boolean {
  const dx = x - o.x;
  const dz = z - o.z;
  const lx = dx * Math.cos(o.rot) - dz * Math.sin(o.rot);
  const lz = dx * Math.sin(o.rot) + dz * Math.cos(o.rot);
  return Math.abs(lx) < o.w + margin && Math.abs(lz) < o.d + margin;
}

/** The building: floor, walls that step aside for the camera, the front door and the outside. */
import * as THREE from 'three';
import { cellCenter, insidePolygon, ringCells, SPACING, type Cell, type Point } from '../../../shared/hex.ts';
import { assemble, loadModel, type Model, type Placed } from '../core/assets.ts';
import { Builder, placeMatrix, type PanelFactory, type StageLike } from '../core/builder.ts';
import type { Daylight } from '../core/daylight.ts';
import type { Lamp } from '../core/lightfield.ts';
import { hallFloorMaterial, matte } from '../core/materials.ts';
import type { Obstacle } from '../core/room.ts';

export const HALL_MODELS = '/rooms/hall/models/';
export const LOUNGE_RADIUS = 6.3;

const WALL_WIDTH = 4.6;

interface Side {
  a: Point;
  b: Point;
  /** Direction pointing out of the hall. */
  out: Point;
  segments: { at: Point; stretch: number; door: boolean }[];
  up: number;
}

export class Hall {
  readonly group = new THREE.Group();
  outline: Point[] = [];
  half = 40;
  rings = 2;
  door: Point = [0, 30];
  readonly obstacles: Obstacle[] = [];
  private sides: Side[] = [];
  private models!: Record<'wall' | 'wall_low' | 'column' | 'column_low' | 'wall_lamp' | 'door' | 'lamp_post' | 'bench' | 'plant_big' | 'plant_tree' | 'tree_out' | 'pine_out' | 'bush', Model>;
  private walls!: THREE.InstancedMesh;
  private windows!: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private lamps!: THREE.InstancedMesh;
  private columns!: THREE.InstancedMesh;
  private lampLights: { lamp: Lamp; side: number }[] = [];
  private decor: Builder | null = null;
  private free: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private floor: THREE.Mesh | null = null;
  private outside: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private windowColor = new THREE.Color('#ffd9a0');
  private windowPower = 1;

  constructor(
    private stage: StageLike,
    private makers: PanelFactory,
  ) {
    stage.scene.add(this.group);
    this.outside = new THREE.Mesh(
      new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uNear: { value: new THREE.Color() }, uHall: { value: 0.5 } },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `varying vec2 vP; uniform vec3 uNear; uniform float uHall;
          float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            float d = length(vP) / uHall;
            float patches = n(vP * 34.0) * 0.6 + n(vP * 90.0) * 0.4;
            vec3 c = uNear * (0.86 + 0.26 * patches);
            // A soft shadow where the building stands on the grass.
            c *= mix(0.55, 1.0, smoothstep(0.9, 1.12, d));
            gl_FragColor = vec4(c, 1.0 - smoothstep(1.45, 2.9, d));
          }`,
      }),
    );
    this.outside.position.y = -0.12;
    this.outside.renderOrder = -5;
    this.group.add(this.outside);
  }

  async load() {
    const names = ['wall', 'wall_low', 'column', 'column_low', 'wall_lamp', 'door', 'lamp_post', 'bench', 'plant_big', 'plant_tree', 'tree_out', 'pine_out', 'bush'] as const;
    const list = await Promise.all(names.map((n) => loadModel(`${HALL_MODELS}${n}.glb`)));
    this.models = Object.fromEntries(names.map((n, i) => [n, list[i]])) as typeof this.models;
  }

  /** Builds the hall for this many rings of the honeycomb. */
  build(rings: number, used: Set<string>, rooms: Point[][] = []) {
    this.rings = rings;
    this.clear();
    // Six long sides along the honeycomb's edges and six short ones that cut its corners.
    const long = (Math.sqrt(3) / 2) * SPACING * rings + SPACING * 0.5774 + 3.1;
    const cut = SPACING * rings + SPACING / 2 + 2.6;
    const planes = Array.from({ length: 12 }, (_, i) => ({ angle: (i * Math.PI) / 6, distance: i % 2 ? long : cut }));
    // Corner i lies between plane i and plane i + 1. Angles run clockwise on screen from the east.
    const corners = planes.map((p, i) => {
      const q = planes[(i + 1) % 12]!;
      const det = Math.cos(p.angle) * Math.sin(q.angle) - Math.sin(p.angle) * Math.cos(q.angle);
      return [(p.distance * Math.sin(q.angle) - q.distance * Math.sin(p.angle)) / det, (q.distance * Math.cos(p.angle) - p.distance * Math.cos(q.angle)) / det] as Point;
    });
    this.outline = corners;
    this.half = Math.ceil(Math.max(...corners.map((c) => Math.hypot(...c))) + 1);
    this.door = [0, long];
    this.sides = corners.map((_, i) => {
      const a = corners[(i + 11) % 12]!;
      const b = corners[i]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let count = Math.max(1, Math.round(len / WALL_WIDTH));
      const front = i === 3;
      if (front && count % 2 === 0) count++;
      const segments = Array.from({ length: count }, (_, k) => {
        const t = (k + 0.5) / count;
        return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as Point, stretch: len / count / WALL_WIDTH, door: front && k === (count - 1) / 2 };
      });
      return { a, b, out: [Math.cos(planes[i]!.angle), Math.sin(planes[i]!.angle)] as Point, segments, up: 1 };
    });
    this.buildFloor();
    this.buildWalls();
    this.buildDecor(rooms);
    this.buildFree(used);
    this.stage.field.setArea(this.half + 4);
    this.outside.scale.setScalar(this.half * 4.2);
    this.outside.material.uniforms.uHall!.value = 1 / 4.2;
    this.showWindows();
  }

  inside = (x: number, z: number) => insidePolygon(x, z, this.outline) && !this.nearWall(x, z);

  private nearWall(x: number, z: number): boolean {
    return this.sides.some((s) => (x - s.a[0]) * s.out[0] + (z - s.a[1]) * s.out[1] > -0.55);
  }

  private clear() {
    for (const m of [this.walls, this.windows, this.lamps, this.columns, this.floor, this.free]) {
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
    }
    for (const l of this.lampLights) this.stage.field.remove(l.lamp);
    this.lampLights = [];
    this.decor?.dispose();
    this.decor = null;
    this.obstacles.length = 0;
  }

  private buildFloor() {
    const shape = new THREE.Shape(this.outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.5, 0);
    this.floor = new THREE.Mesh(g, hallFloorMaterial(SPACING, LOUNGE_RADIUS));
    this.floor.receiveShadow = true;
    this.group.add(this.floor);
  }

  private buildWalls() {
    const geometry = (m: Model, node?: string) => assemble([{ baked: (node ? m.nodes.get(node)!.part : m.root).opaque!, matrix: node ? new THREE.Matrix4().makeTranslation(m.nodes.get(node)!.pivot) : undefined }])!;
    const count = this.sides.reduce((s, x) => s + x.segments.length, 0);
    const instanced = (g: THREE.BufferGeometry, n: number, material: THREE.Material) => {
      const m = new THREE.InstancedMesh(g, material, n);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.walls = instanced(geometry(this.models.wall), count, matte());
    this.columns = instanced(geometry(this.models.column), 12, matte());
    this.lamps = instanced(geometry(this.models.wall_lamp), count * 2, matte());
    this.windows = instanced(geometry(this.models.wall, 'window'), count, new THREE.MeshBasicMaterial()) as typeof this.windows;
    this.windows.castShadow = this.windows.receiveShadow = false;
    // The low wall never moves, so it is one plain mesh together with the door.
    const b = new Builder({ stage: this.stage, makers: this.makers, origin: [0, 0], color: '#ffb45e' });
    const lowWalls: Placed[] = [];
    this.sides.forEach((s) => {
      const rot = Math.atan2(-s.out[0], -s.out[1]);
      for (const g of s.segments) {
        if (g.door) b.put(this.models.door, g.at[0], 0, g.at[1], rot);
        else {
          const matrix = placeMatrix(g.at[0], 0, g.at[1], rot).scale(new THREE.Vector3(g.stretch, 1, 1));
          lowWalls.push({ baked: this.models.wall_low.root.opaque!, matrix });
        }
      }
      b.put(this.models.column_low, s.b[0], 0, s.b[1], rot);
    });
    const low = assemble(lowWalls)!;
    const lowMesh = new THREE.Mesh(low, b.own(matte()));
    lowMesh.castShadow = lowMesh.receiveShadow = true;
    b.group.add(lowMesh);
    this.decor = b;
    // Lamps between the windows.
    this.sides.forEach((s, side) => {
      s.segments.forEach((g, k) => {
        if (k === 0) return;
        const p = s.segments[k - 1]!;
        if (g.door || p.door) return;
        const x = (g.at[0] + p.at[0]) / 2 - s.out[0] * 0.9;
        const z = (g.at[1] + p.at[1]) / 2 - s.out[1] * 0.9;
        this.lampLights.push({ lamp: this.stage.field.add({ x, z, radius: 4.4, color: new THREE.Color('#ffae55'), power: 0.8 }), side });
      });
    });
    this.sides.forEach((s) => (s.up = 1));
    this.placeWalls();
  }

  private placeWalls() {
    let i = 0;
    let lamp = 0;
    const m = new THREE.Matrix4();
    this.sides.forEach((s, index) => {
      const rot = Math.atan2(-s.out[0], -s.out[1]);
      const y = Math.max(0.001, s.up);
      s.segments.forEach((g, k) => {
        const h = g.door ? 0 : y;
        m.copy(placeMatrix(g.at[0], 0, g.at[1], rot)).scale(new THREE.Vector3(h ? g.stretch : 0, h, h ? 1 : 0));
        this.walls.setMatrixAt(i, m);
        this.windows.setMatrixAt(i, m);
        i++;
        const p = s.segments[k - 1];
        if (p && !g.door && !p.door) {
          const at: Point = [(g.at[0] + p.at[0]) / 2 - s.out[0] * 0.16, (g.at[1] + p.at[1]) / 2 - s.out[1] * 0.16];
          m.copy(placeMatrix(at[0], 0, at[1], rot)).scale(new THREE.Vector3(y > 0.6 ? 1 : 0, y, y > 0.6 ? 1 : 0));
          this.lamps.setMatrixAt(lamp++, m);
        }
      });
      const n = this.sides[(index + 1) % 12]!;
      const c = Math.max(s.up, n.up);
      this.columns.setMatrixAt(index, m.copy(placeMatrix(s.b[0], 0, s.b[1], rot)).scale(new THREE.Vector3(1, Math.max(0.001, c), 1)));
    });
    this.lamps.count = lamp;
    for (const w of [this.walls, this.windows, this.lamps, this.columns]) w.instanceMatrix.needsUpdate = true;
    for (const l of this.lampLights) l.lamp.power = 0.8 * this.sides[l.side]!.up;
    this.stage.field.touch();
  }

  /** Lamp posts, plants and benches where the carpets meet, and trees outside. */
  private buildDecor(rooms: Point[][]) {
    const builder = this.decor!;
    const post = this.models.lamp_post;
    const corners = new Map<string, { at: Point; cells: number }>();
    for (let r = 0; r <= this.rings; r++) {
      for (const c of ringCells(r)) {
        const [x, z] = cellCenter(c);
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 6 + (i * Math.PI) / 3;
          const R = SPACING / Math.sqrt(3);
          const at: Point = [x + Math.cos(a) * R, z + Math.sin(a) * R];
          const key = at.map((v) => Math.round(v * 10)).join();
          const e = corners.get(key) ?? { at, cells: 0 };
          e.cells++;
          corners.set(key, e);
        }
      }
    }
    let n = 0;
    for (const { at, cells } of corners.values()) {
      if (cells < 3) continue;
      // Three walkways meet here. Every second crossing gets a lamp in one of the platform corners.
      if (n++ % 2) continue;
      // Not where a large room covers the crossing.
      if (rooms.some((r) => insidePolygon(at[0], at[1], r))) continue;
      builder.put(post, at[0] + 0.95, 0, at[1] - 0.55, 0.6 + n);
      this.obstacles.push({ x: at[0] + 0.95, z: at[1] - 0.55, w: 0.18, d: 0.18, rot: 0 });
    }
    // Plants and benches along the walls.
    this.sides.forEach((s, side) => {
      const inward: Point = [-s.out[0], -s.out[1]];
      const along: Point = [(s.b[0] - s.a[0]) / Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), (s.b[1] - s.a[1]) / Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])];
      s.segments.forEach((g, k) => {
        if (g.door || (side === 3 && Math.abs(k - (s.segments.length - 1) / 2) < 1.5)) return;
        const rot = Math.atan2(inward[0], inward[1]);
        const edge: Point = [g.at[0] + inward[0] * 0.95 + along[0] * 2.05, g.at[1] + inward[1] * 0.95 + along[1] * 2.05];
        const kind = (k + side * 2) % 4;
        const model = kind === 1 ? this.models.plant_tree : this.models.plant_big;
        if (kind !== 3) {
          builder.put(model, edge[0], 0, edge[1], k + side, 0.8 + 0.12 * (kind % 2));
          this.obstacles.push({ x: edge[0], z: edge[1], w: 0.45, d: 0.45, rot: 0 });
        }
        if ((k + side) % 3 === 1) {
          const at: Point = [g.at[0] + inward[0] * 0.75, g.at[1] + inward[1] * 0.75];
          builder.put(this.models.bench, at[0], 0, at[1], rot);
          this.obstacles.push({ x: at[0], z: at[1], w: 0.95, d: 0.4, rot });
        }
      });
    });
    // Outside: a loose ring of trees and bushes.
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647), seed / 2147483647);
    for (let i = 0; i < 150; i++) {
      const a = (i / 150) * Math.PI * 2 + rnd() * 0.05;
      const wall = Math.min(...this.sides.map((s) => {
        const k = Math.cos(a) * s.out[0] + Math.sin(a) * s.out[1];
        return k > 0.05 ? (s.a[0] * s.out[0] + s.a[1] * s.out[1]) / k : Infinity;
      }));
      if (Math.abs(Math.cos(a)) * wall < 5 && Math.sin(a) > 0) continue;
      const near = Math.sin(a) > 0.1;
      const d = wall + 2.2 + rnd() * rnd() * (near ? 16 : 20);
      const pick = rnd();
      // Only low bushes in front, so that nothing stands in the way of the camera.
      const model = near ? this.models.bush : pick < 0.4 ? this.models.tree_out : pick < 0.72 ? this.models.pine_out : this.models.bush;
      builder.put(model, Math.cos(a) * d, -0.12, Math.sin(a) * d, rnd() * 6, 0.75 + rnd() * 0.5);
    }
    builder.finish();
  }

  /** Dashed outlines where a room could still go. */
  private buildFree(used: Set<string>) {
    const positions: number[] = [];
    const index: number[] = [];
    const R = 3.3;
    for (let r = 1; r <= this.rings; r++) {
      for (const c of ringCells(r)) {
        if (used.has(`${c[0]},${c[1]}`)) continue;
        const [x, z] = cellCenter(c as Cell);
        for (let i = 0; i < 6; i++) {
          const a0 = Math.PI / 6 + (i * Math.PI) / 3;
          const a1 = a0 + Math.PI / 3;
          const p: Point = [x + Math.cos(a0) * R, z + Math.sin(a0) * R];
          const q: Point = [x + Math.cos(a1) * R, z + Math.sin(a1) * R];
          const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const u: Point = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
          for (let k = 0; k < 6; k++) {
            const s = ((k + 0.22) / 6) * l;
            const e = ((k + 0.78) / 6) * l;
            const first = positions.length / 3;
            for (const [t, w] of [[s, -0.045], [e, -0.045], [e, 0.045], [s, 0.045]] as const) positions.push(p[0] + u[0] * t - u[1] * w, 0.012, p[1] + u[1] * t + u[0] * w);
            index.push(first, first + 3, first + 1, first + 1, first + 3, first + 2);
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(index);
    this.free = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#d9b48a', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
    this.free.renderOrder = 1;
    this.group.add(this.free);
  }

  setLight(l: Daylight) {
    this.windowColor.copy(l.window);
    this.windowPower = l.windowPower;
    this.showWindows();
    this.outside.material.uniforms.uNear!.value.set('#8a9c66').lerp(new THREE.Color('#1a2434'), Math.max(0, l.lamp - 0.12) * 1.08);
  }

  private showWindows() {
    this.windows?.material.color.copy(this.windowColor).multiplyScalar(this.windowPower);
  }

  /** The walls on the camera's side fold down. `turn` is where the camera is, 0 = at the door. */
  update(dt: number, turn: number) {
    const cx = Math.sin(turn);
    const cz = Math.cos(turn);
    let changed = false;
    for (const s of this.sides) {
      const want = s.out[0] * cx + s.out[1] * cz > 0.3 ? 0 : 1;
      if (s.up === want) continue;
      const d = want - s.up;
      s.up = Math.abs(d) < 0.01 ? want : s.up + d * Math.min(1, dt * 5);
      changed = true;
    }
    if (changed) this.placeWalls();
  }
}

/** The building: floor, walls that step aside for the camera, the front door and the outside. */
import * as THREE from 'three';
import { cellCenter, cellKey, insidePolygon, ringCells, SPACING, type Cell, type Point } from '../../../shared/hex.ts';
import { assemble, loadModel, type Model, type Placed } from '../core/assets.ts';
import { Builder, placeMatrix, type PanelFactory, type StageLike } from '../core/builder.ts';
import type { Daylight } from '../core/daylight.ts';
import type { Lamp } from '../core/lightfield.ts';
import { hallFloorMaterial, matte, shared, type MatteMaterial } from '../core/materials.ts';
import type { Obstacle } from '../core/obstacles.ts';
import type { Rest } from './places.ts';

export const HALL_MODELS = '/rooms/hall/models/';
export const LOUNGE_RADIUS = 6.3;

const WALL_WIDTH = 4.6;
/** Metres between the outer wall and the middle of the garden path. */
const PATH = 3.4;

interface Side {
  a: Point;
  b: Point;
  /** Direction pointing out of the hall. */
  out: Point;
  segments: { at: Point; stretch: number; door: boolean }[];
  up: number;
}

/** What stands on the free spots. A fourth of them stays empty. */
const SPOTS = ['spot_carpets', 'spot_paint', 'spot_plan'] as const;

/** Street lamps and the like are off by day: 0, and 1 from dusk on. */
export const lampsOn = (l: Daylight) => Math.min(1, Math.max(0, (l.lamp - 0.2) / 0.3));

export class Hall {
  readonly group = new THREE.Group();
  outline: Point[] = [];
  half = 40;
  rings = 2;
  door: Point = [0, 30];
  /** Seats on the benches along the walls, for a little walk. */
  readonly benches: Rest[] = [];
  readonly obstacles: Obstacle[] = [];
  private sides: Side[] = [];
  private models!: Record<'wall' | 'wall_low' | 'column' | 'column_low' | 'wall_lamp' | 'door' | 'lamp_post' | 'bench' | 'plant_big' | 'plant_tree' | 'tree_out' | 'pine_out' | 'bush' | 'flowers' | 'stones' | 'lantern_out' | (typeof SPOTS)[number] | 'doormat' | 'reception' | 'coat_rack', Model>;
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
  /** Where shadows on the grass come from: metres sideways per metre of height. */
  private sunSide = new THREE.Vector2();
  private light: Daylight | null = null;
  private shade: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;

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
        uniforms: {
          uNear: { value: new THREE.Color() },
          uPath: { value: new THREE.Color() },
          uWater: { value: new THREE.Color() },
          uWaterTop: { value: new THREE.Color() },
          uWalls: { value: new THREE.Vector2(30, 30) },
          uPonds: { value: [new THREE.Vector3(), new THREE.Vector3()] },
          uSun: { value: this.sunSide },
          uShade: { value: 0.3 },
          uScale: { value: 1 },
          uTime: shared.uTime,
          uLamp: shared.uLamp,
          uField: shared.uField,
          uFieldArea: shared.uFieldArea,
        },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `varying vec2 vP; uniform vec3 uNear, uPath, uWater, uWaterTop; uniform vec2 uWalls, uSun; uniform vec3 uPonds[2]; uniform float uScale, uTime, uLamp, uShade;
          uniform sampler2D uField; uniform vec4 uFieldArea;
          float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          // Metres to the outer wall, negative inside the hall.
          float wall(vec2 p) {
            float d = -1e3;
            for (int i = 0; i < 12; i++) {
              float a = float(i) * 0.5235988;
              d = max(d, dot(p, vec2(cos(a), sin(a))) - (i % 2 == 1 ? uWalls.x : uWalls.y));
            }
            return d;
          }
          void main() {
            vec2 p = vP * uScale;
            float d = wall(p);
            if (d < -0.6) discard;
            float soft = n(p * 0.22) * 0.6 + n(p * 0.6) * 0.4;
            vec3 c = uNear * (0.84 + 0.3 * soft);
            c *= 0.95 + 0.1 * step(0.5, n(p * 2.6));
            // The garden path: around the hall and away from the front door.
            float wobble = (n(p * 0.35) - 0.5) * 0.9;
            float ring = abs(d - ${PATH.toFixed(1)} + wobble * 0.5) - 0.62;
            float way = max(abs(p.x + wobble * smoothstep(0.0, 9.0, d) * 1.6) - 1.0, uWalls.x - p.y);
            float path = min(ring, way);
            float edge = fwidth(path);
            vec3 gravel = uPath * (0.86 + 0.2 * h(floor(p * 7.0)) + 0.1 * soft);
            c = mix(c, uPath * 0.62, 1.0 - smoothstep(0.1 - edge, 0.1 + edge, path));
            c = mix(c, gravel, 1.0 - smoothstep(-edge, edge, path));
            // Two ponds.
            for (int i = 0; i < 2; i++) {
              vec2 q = (p - uPonds[i].xy) / vec2(1.35, 0.9);
              float r = length(q) + (n(p * 0.5 + 7.0) - 0.5) * 1.3 - uPonds[i].z;
              float e = fwidth(r);
              c = mix(c, uPath * 0.8, 1.0 - smoothstep(0.42 - e, 0.42 + e, r));
              float ripple = smoothstep(0.62, 0.7, n(p * vec2(1.2, 2.6) + vec2(uTime * 0.12, uTime * 0.25)));
              vec3 water = mix(uWater, uWaterTop, 0.25 + 0.3 * smoothstep(-2.0, 0.0, r) + 0.28 * ripple);
              c = mix(c, water, 1.0 - smoothstep(-e, e, r));
            }
            // Shade: close to the walls, and on the side away from the sun.
            c *= mix(0.62, 1.0, smoothstep(-0.2, 1.6, d));
            c *= 1.0 - uShade * (1.0 - smoothstep(-0.4, 0.4, wall(p + uSun * 3.4)));
            c += texture2D(uField, (p - uFieldArea.xy) * uFieldArea.zw).rgb * uLamp * (c * 1.5 + 0.02);
            gl_FragColor = vec4(c, 1.0 - smoothstep(20.0, 52.0, d));
          }`,
      }),
    );
    this.outside.position.y = -0.12;
    this.outside.renderOrder = -5;
    this.group.add(this.outside);
  }

  async load() {
    const names = ['wall', 'wall_low', 'column', 'column_low', 'wall_lamp', 'door', 'lamp_post', 'bench', 'plant_big', 'plant_tree', 'tree_out', 'pine_out', 'bush', 'flowers', 'stones', 'lantern_out', ...SPOTS, 'doormat', 'reception', 'coat_rack'] as const;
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
    this.buildDecor(rooms, used);
    this.buildFree(used);
    this.stage.field.setArea(this.half + 9);
    this.outside.scale.setScalar(this.half * 4.2);
    this.outside.material.uniforms.uScale!.value = this.half * 4.2;
    (this.outside.material.uniforms.uWalls!.value as THREE.Vector2).set(long, cut);
    if (this.light) this.setLight(this.light);
    this.showWindows();
  }

  inside = (x: number, z: number) => insidePolygon(x, z, this.outline) && !this.nearWall(x, z);

  private nearWall(x: number, z: number): boolean {
    return this.sides.some((s) => (x - s.a[0]) * s.out[0] + (z - s.a[1]) * s.out[1] > -0.55);
  }

  private clear() {
    for (const m of [this.walls, this.windows, this.lamps, this.columns, this.floor, this.free, this.shade]) {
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
    this.benches.length = 0;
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
  private buildDecor(rooms: Point[][], used: Set<string>) {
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
          const seat = 0.5 * (k % 2 ? 1 : -1);
          this.benches.push({ x: at[0] + Math.cos(rot) * seat, z: at[1] - Math.sin(rot) * seat, rot, animation: 'listen', seat: 0.48, kind: 'bench', place: `bench${side}-${k}`, user: null });
        }
      });
    });
    const stand = (model: Model, x: number, z: number, rot: number, w: number, d: number, scale = 1) => {
      builder.put(model, x, 0, z, rot, scale);
      this.obstacles.push({ x, z, w, d, rot });
    };
    // Things that wait for the next room, on some of the free spots.
    for (let r = 1; r <= this.rings; r++) {
      for (const c of ringCells(r)) {
        if (used.has(cellKey(c))) continue;
        const pick = (((c[0] * 3 + c[1] * 5) % 4) + 4) % 4;
        const name = SPOTS[pick];
        if (!name) continue;
        const [x, z] = cellCenter(c);
        stand(this.models[name], x + (pick - 1) * 0.6, z + 0.4, [0.35, -0.3, 0.1][pick]!, 2.5, 1.2);
      }
    }
    builder.put(this.models.doormat, 0, 0, this.door[1] - 1.75, 0);
    stand(this.models.reception, -4.9, this.door[1] - 2.2, 0.35, 1.5, 0.9);
    stand(this.models.coat_rack, 3.6, this.door[1] - 1.35, 0.3, 0.35, 0.35);
    this.buildGarden(builder);
    builder.finish();
  }

  /** Metres from the middle to the outer wall in this direction. */
  private wallAt(angle: number): number {
    return Math.min(...this.sides.map((s) => {
      const k = Math.cos(angle) * s.out[0] + Math.sin(angle) * s.out[1];
      return k > 0.05 ? (s.a[0] * s.out[0] + s.a[1] * s.out[1]) / k : Infinity;
    }));
  }

  /** Outside: trees and bushes, a path with lanterns, flowers and two ponds. */
  private buildGarden(builder: Builder) {
    const m = this.models;
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647), seed / 2147483647);
    const shades: { x: number; z: number; r: number; h: number }[] = [];
    const taken: { x: number; z: number; r: number }[] = [];
    const free = (x: number, z: number, r: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r);
    const ponds = this.outside.material.uniforms.uPonds!.value as THREE.Vector3[];
    [[Math.PI * 1.09, 9.6, 2.7], [-0.36, 9.2, 2.2]].forEach(([a, d, r], i) => {
      const far = this.wallAt(a!) + d!;
      const [x, z] = [Math.cos(a!) * far, Math.sin(a!) * far];
      ponds[i]!.set(x, z, r!);
      taken.push({ x, z, r: r! * 1.5 });
      for (let k = 0; k < 7; k++) {
        const b = k * 0.93 + i;
        builder.put(k % 3 ? m.stones : m.flowers, x + Math.cos(b) * (r! * 1.35 + 0.75), -0.12, z + Math.sin(b) * (r! * 0.9 + 0.75), b * 2, 0.75 + rnd() * 0.5);
      }
    });
    // Lanterns stand on the hall's side of the path, and two pairs lead away from the door.
    const lanterns = Math.round(this.half * 0.75);
    for (let i = 0; i < lanterns; i++) {
      const a = ((i + 0.5) / lanterns) * Math.PI * 2 + Math.PI / 2;
      const d = this.wallAt(a) + PATH + 1.15;
      builder.put(m.lantern_out, Math.cos(a) * d, -0.12, Math.sin(a) * d, a);
      taken.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.4 });
    }
    for (const [x, z] of [[-1.7, 6.6], [1.7, 6.6], [-1.7, 11], [1.7, 11]] as const) builder.put(m.lantern_out, x, -0.12, this.door[1] + z);
    for (let i = 0; i < 150; i++) {
      const a = (i / 150) * Math.PI * 2 + rnd() * 0.05;
      const near = Math.sin(a) > 0.1;
      const d = this.wallAt(a) + PATH + 2.1 + rnd() * rnd() * (near ? 15 : 19);
      const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
      const pick = rnd();
      // Only low bushes in front, so that nothing stands in the way of the camera.
      const model = near ? m.bush : pick < 0.4 ? m.tree_out : pick < 0.72 ? m.pine_out : m.bush;
      const size = 0.75 + rnd() * 0.5;
      const turn = rnd() * 6;
      if ((Math.abs(x) < 3.4 && z > 0) || !free(x, z, 1.1)) continue;
      taken.push({ x, z, r: 0.9 });
      builder.put(model, x, -0.12, z, turn, size);
      shades.push(model === m.tree_out ? { x, z, r: 1.55 * size, h: 2.6 * size } : model === m.pine_out ? { x, z, r: 1.15 * size, h: 1.3 * size } : { x, z, r: 1.0 * size, h: 0.45 * size });
    }
    // A wood behind the hall, thicker with every step, so that the picture does not end in empty haze.
    for (let i = 0; i < 260; i++) {
      const a = -Math.PI * (rnd() * 1.16 - 0.08);
      const d = this.wallAt(a) + PATH + 11 + Math.sqrt(rnd()) * 30;
      const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
      const size = 0.95 + rnd() * 0.65;
      if (!free(x, z, 1.25)) continue;
      taken.push({ x, z, r: 1.1 });
      const pine = rnd() < 0.58;
      builder.put(pine ? m.pine_out : m.tree_out, x, -0.12, z, rnd() * 6, size);
      shades.push(pine ? { x, z, r: 1.15 * size, h: 1.3 * size } : { x, z, r: 1.55 * size, h: 2.6 * size });
    }
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2;
      const d = this.wallAt(a) + (rnd() < 0.3 ? 0.9 + rnd() * 1.1 : PATH + 1.4 + rnd() * 13);
      const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
      if ((Math.abs(x) < 1.9 && z > 0) || !free(x, z, 0.3)) continue;
      builder.put(rnd() < 0.82 ? m.flowers : m.stones, x, -0.12, z, rnd() * 6, 0.7 + rnd() * 0.5);
    }
    this.buildShade(shades);
  }

  /** Round soft shadows under everything that grows outside: the real ones only reach the walls. */
  private buildShade(list: { x: number; z: number; r: number; h: number }[]) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const data = new Float32Array(list.length * 4);
    list.forEach((s, i) => data.set([s.x, s.z, s.r, s.h], i * 4));
    g.setAttribute('at', new THREE.InstancedBufferAttribute(data, 4));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uSun: { value: this.sunSide }, uShade: this.outside.material.uniforms.uShade! },
      vertexShader: 'attribute vec4 at; uniform vec2 uSun; varying vec2 vP; void main() { vP = position.xz; vec2 p = at.xy + position.xz * at.z * 1.25 - uSun * at.w; gl_Position = projectionMatrix * viewMatrix * vec4(p.x, -0.115, p.y, 1.0); }',
      fragmentShader: 'uniform float uShade; varying vec2 vP; void main() { gl_FragColor = vec4(0.05, 0.05, 0.12, uShade * 1.15 * (1.0 - smoothstep(0.55, 1.0, length(vP)))); }',
    });
    this.shade = new THREE.InstancedMesh(g, material, list.length);
    this.shade.frustumCulled = false;
    this.shade.renderOrder = -4;
    this.group.add(this.shade);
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
    this.free = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffdcae', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    this.free.renderOrder = 1;
    this.group.add(this.free);
  }

  setLight(l: Daylight) {
    const lit = lampsOn(l);
    this.decor?.setLit(lit);
    if (this.lamps) (this.lamps.material as MatteMaterial).own.uLit.value = lit;
    this.light = l;
    this.windowColor.copy(l.window);
    this.windowPower = l.windowPower;
    this.showWindows();
    const dark = Math.min(1, Math.max(0, l.lamp - 0.12) * 1.08);
    const u = this.outside.material.uniforms;
    u.uNear!.value.set('#8fae5c').lerp(new THREE.Color('#1a2a34'), dark);
    u.uPath!.value.set('#dcc39a').lerp(new THREE.Color('#40384c'), dark);
    u.uWater!.value.set('#3f8fa8').lerp(new THREE.Color('#141d38'), dark);
    u.uWaterTop!.value.set('#a9dbe4').lerp(new THREE.Color('#46508a'), dark);
    u.uShade!.value = 0.34 * (1 - dark) + 0.16 * dark;
    const s = l.sunDirection;
    this.sunSide.set(s.x, s.z).multiplyScalar(1 / Math.max(0.35, s.y));
    shared.uSunSide.value.copy(this.sunSide);
    shared.uSunPatch.value.copy(l.sun).multiplyScalar(1.5 * (1 - lit) * (l.sunPower / 2.75));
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

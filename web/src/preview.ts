/**
 * Shows one room, its agents or a single model without the rest of the studio. The kit uses it.
 *
 * ?room=<id>  &show=room | agents | <model>  &size=1..3  &hour=0..24  &stage=1..5  &color=<hex>
 * &turn, &tilt, &distance, &x, &z set the camera, &quiet=1 covers the room, &clean=1 hides the text and the buttons, &empty=1 leaves agents out.
 */
import '@fontsource-variable/nunito';
import * as THREE from 'three';
import type { Cell } from '../../shared/hex.ts';
import { PLATFORM_HEIGHT } from '../../shared/hex.ts';
import type { RoomFile } from '../../shared/theme.ts';
import { Agent, type HeldModels } from './core/agent.ts';
import { assemble, loadModel, type Model } from './core/assets.ts';
import { CameraRig } from './core/camera.ts';
import { Effects, type EffectKind } from './core/effects.ts';
import { matte } from './core/materials.ts';
import { animations, leverAngle, type AnimationName, type Held } from './core/poses.ts';
import { Room } from './core/room.ts';
import { makeBoards, makeScreens, SCREEN } from './core/screens.ts';
import { Stage } from './core/stage.ts';
import { deskStation, spotStation, type Station } from './core/stations.ts';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const id = q.get('room') ?? 'plain';
const show = q.get('show') ?? 'room';
const size = Math.max(1, Math.min(3, num('size', 1))) as 1 | 2 | 3;
const color = '#' + (q.get('color') ?? '6fa8ff');

const stage = new Stage(document.getElementById('view') as HTMLCanvasElement);
stage.hour = q.has('hour') ? num('hour', 12) : 14;
stage.field.setArea(28);
const screens = makeScreens();
const boards = makeBoards();
const effects = new Effects();
stage.scene.add(screens.mesh, boards.mesh, effects.mesh);

const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7d5a45', roughness: 0.95 }));
ground.receiveShadow = true;
stage.scene.add(ground);

export async function loadHeld(base: string): Promise<HeldModels> {
  const names: Held[] = ['mug', 'phone', 'folder', 'sign', 'marker', 'book', 'box', 'paddle'];
  const out: HeldModels = {};
  await Promise.all(
    names.map(async (n) => {
      try {
        out[n] = await loadModel(`${base}held_${n}.glb`);
      } catch {
        // The preview also works without the shared things.
      }
    }),
  );
  return out;
}

const base = `/rooms/${id}/`;
const theme = (await (await fetch(`${base}room.json`)).json()) as RoomFile;
const held = await loadHeld('/rooms/hall/models/');
const agents: Agent[] = [];
const info = document.getElementById('info')!;
const bar = document.getElementById('bar')!;
if (q.has('clean')) info.style.display = bar.style.display = 'none';
let rig!: CameraRig;

function addAgent(model: Model, helper: boolean, station: Station, tool: 'claude' | 'codex', y = PLATFORM_HEIGHT): Agent {
  const a = new Agent({ model, tool, project: color, scale: helper ? 0.65 : 1 }, `${id}/${model.name}/${tool}`, held, (agents.length * 0.37 + 0.11) % 1);
  a.root.position.set(station.x, y, station.z);
  a.root.rotation.y = station.rot;
  a.play(station.animation, { seat: station.seat, keys: station.keys });
  a.update(1);
  stage.scene.add(a.root);
  agents.push(a);
  return a;
}

function start(view: { distance: number; y?: number; tilt?: number; turn?: number; x?: number; z?: number }) {
  rig = new CameraRig(
    stage.camera,
    stage.canvas,
    { x: num('x', view.x ?? 0), y: num('y', view.y ?? 0.8), z: num('z', view.z ?? 0), distance: num('distance', view.distance), tilt: num('tilt', view.tilt ?? 0.75), turn: num('turn', view.turn ?? 0) },
    stage.focus,
  );
  rig.minDistance = 2;
  rig.minTilt = 0.02;
  stage.shadowRange = Math.min(24, Math.max(4, view.distance * 0.45));
}

if (show === 'room') {
  const cells: Cell[] = size === 1 ? [[0, 0]] : size === 2 ? [[0, 0], [1, 0]] : [[0, 0], [1, 0], [0, 1]];
  const room = await Room.load({ id, title: q.get('title') ?? theme.name, color, cells, theme, base, fallback: '/rooms/plain/', special: num('stage', 3) }, stage, { screens, boards });
  room.activity = 1;
  if (q.has('quiet')) {
    room.awake = 0;
    room.activity = 0;
    room.cover(true);
  }
  if (!q.has('empty') && !q.has('quiet')) {
    const desks = room.spots.filter((s) => s.kind === 'desk');
    const styles: [AnimationName, number][] = [['type', SCREEN.code], ['deskThink', SCREEN.docs], ['deskRead', SCREEN.docs], ['deskWatch', SCREEN.terminal], ['ask', SCREEN.dots], ['oops', SCREEN.error], ['pack', SCREEN.code]];
    desks.forEach((d, i) => {
      if (size > 1 && i === 1) return;
      const [animation, mode] = styles[i % styles.length]!;
      d.screen?.set(mode);
      const s = deskStation(d, animation);
      addAgent(room.workers[agents.length % room.workers.length]!, false, animation === 'ask' ? { ...s, rot: 0.2 } : s, i % 3 === 2 ? 'codex' : 'claude');
    });
    for (const s of room.spots) {
      if (s.kind === 'cabinet') {
        s.drawer?.(1);
        addAgent(room.workers[agents.length % room.workers.length]!, false, spotStation(s, 0), 'claude');
      }
      if (s.kind === 'machine') {
        const a = addAgent(room.workers[agents.length % room.workers.length]!, false, spotStation(s, 0), 'codex');
        stage.onFrame.push(() => s.lever?.(leverAngle(a.context.t)));
      }
      if (s.kind === 'whiteboard') addAgent(room.workers[agents.length % room.workers.length]!, false, spotStation(s, 0), 'claude');
      if (s.kind === 'sofa') addAgent(room.workers[agents.length % room.workers.length]!, false, spotStation(s, 0, 'nap'), 'codex');
    }
    const kinds: AnimationName[] = ['type', 'deskRead', 'deskThink'];
    room.helperSeats.slice(0, num('helpers', 3)).forEach((s, i) => {
      room.showHelperDesk(s, true);
      s.screen?.set(SCREEN.code);
      addAgent(room.helper, true, deskStation(s, kinds[i % 3]), 'claude');
    });
  }
  Object.assign(window, { room });
  // The sheets take a moment to come down, and a picture would catch them on the way.
  if (q.has('quiet')) room.update(2, 0, effects);
  stage.onFrame.push((dt, t) => room.update(dt, t, effects));
  info.textContent = `${theme.name}\n${room.triangles.toLocaleString('en')} triangles`;
  start({ distance: size === 1 ? 31 : 48, x: size === 1 ? 0 : 7, z: size === 3 ? 5 : 0, y: 0.6, tilt: 0.86 });
  if (theme.effect) {
    const at = new THREE.Vector3();
    stage.onFrame.push((dt) => agents.forEach((a, i) => i % 4 === 0 && effects.stream(theme.effect!.kind as EffectKind, a.head(at), dt, (theme.effect!.rate ?? 1) * 0.4, theme.effect!.color)));
  }
} else if (show === 'agents') {
  const names: AnimationName[] = (q.get('play')?.split(',') as AnimationName[] | undefined) ?? ['stand', 'walk', 'type', 'lounge', 'nap', 'ask', 'lever', 'cheer'];
  const [helper, ...workers] = await Promise.all(['helper', 'worker', ...(theme.workers ?? [])].map((n) => loadModel(`${base}models/${n}.glb`)));
  const gap = 2.7;
  names.forEach((animation, i) => {
    const x = (i - (names.length - 1) / 2) * gap;
    const seat = { lounge: 0.42, nap: 0.42, type: 0.46 }[animation as string];
    const s = { x, z: 0, rot: num('face', 0), animation, seat, keys: [0.785, 0.55] as [number, number] };
    const a = addAgent(workers[i % workers.length]!, false, s, i % 2 ? 'codex' : 'claude', 0);
    const b = addAgent(helper!, true, { ...s, x: x + 1.15, z: 0.9 }, i % 2 ? 'codex' : 'claude', 0);
    if (animation === 'walk' || animation === 'carry') stage.onFrame.push((dt) => [a, b].forEach((o) => (o.context.walked += dt * 1.6)));
  });
  for (const name of Object.keys(animations)) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => agents.forEach((a) => a.play(name as AnimationName, { restart: true }));
    bar.append(b);
  }
  info.textContent = `${theme.name}: worker ${workers.map((w) => w.triangles.toLocaleString('en')).join(', ')} and helper ${helper!.triangles.toLocaleString('en')} triangles`;
  start({ distance: names.length * 3.1 + 4, tilt: 0.2, y: 0.8, x: 0.4, z: 0.4 });
} else {
  const models = await Promise.all(show.split(',').map((n) => loadModel(`${base}models/${n}.glb`)));
  let x = 0;
  const widths = models.map((m) => m.bounds.max.x - m.bounds.min.x + 0.7);
  const total = widths.reduce((a, b) => a + b, 0);
  let tall = 0;
  models.forEach((m, i) => {
    const px = -total / 2 + x + widths[i]! / 2 - (m.bounds.max.x + m.bounds.min.x) / 2;
    x += widths[i]!;
    tall = Math.max(tall, m.bounds.max.y);
    const g = new THREE.Group();
    g.position.x = px;
    const parts = [{ part: m.root, at: new THREE.Vector3() }];
    const nodeAt = (name: string): THREE.Vector3 => {
      const n = m.nodes.get(name)!;
      return n.parent ? nodeAt(n.parent).clone().add(n.pivot) : n.pivot.clone();
    };
    for (const n of m.nodes.values()) parts.push({ part: n.part, at: nodeAt(n.name) });
    for (const { part, at } of parts) {
      const matrix = new THREE.Matrix4().makeTranslation(at.x, at.y, at.z);
      const solid = part.opaque && assemble([{ baked: part.opaque, matrix }], { project: color });
      if (solid) {
        const mesh = new THREE.Mesh(solid, matte());
        mesh.castShadow = mesh.receiveShadow = true;
        g.add(mesh);
      }
      const glass = part.glass && assemble([{ baked: part.glass, matrix }], { project: color });
      if (glass) g.add(new THREE.Mesh(glass, matte({ glass: true })));
      const world = new THREE.Matrix4().makeTranslation(px + at.x, at.y, at.z);
      for (const s of part.screens) screens.add(world.clone().multiply(s.matrix), s.width, s.height, 0.3).set(SCREEN.code, theme.screen);
      for (const s of part.boards) boards.add(world.clone().multiply(s.matrix), s.width, s.height, 0.3).set(1);
      for (const l of part.lamps) stage.field.add({ x: px + at.x + l.at.x, z: at.z + l.at.z, radius: l.radius, power: l.power, color: new THREE.Color(l.color) });
      for (const e of part.effects) {
        const p = e.at.clone().add(at).add(new THREE.Vector3(px, 0, 0));
        stage.onFrame.push((dt) => effects.stream(e.kind as EffectKind, p, dt, e.rate, e.color));
      }
    }
    stage.scene.add(g);
  });
  info.textContent = models.map((m) => `${m.name}: ${m.triangles.toLocaleString('en')} triangles, ${(m.bounds.max.x - m.bounds.min.x).toFixed(2)} × ${m.bounds.max.y.toFixed(2)} × ${(m.bounds.max.z - m.bounds.min.z).toFixed(2)}`).join('\n');
  start({ distance: Math.max(total * 1.55, tall * 3.4, 4), tilt: 0.42, turn: 0.4, y: tall * 0.45 });
}

if (q.has('clean')) info.style.display = bar.style.display = 'none';
stage.onFrame.push((dt) => {
  rig.update(dt);
  for (const a of agents) {
    a.faceViewer(rig.view.turn);
    a.update(dt);
  }
  effects.update(dt);
});
stage.updateLight();
stage.start();
Object.assign(window, { stage, rig, agents, THREE });
setTimeout(() => ((window as unknown as { ready: boolean }).ready = true), 1200);

/** What the light looks like at each hour of a day on which the sun rises at 7 and sets at 18. `sun.ts` fits it to the real day. */
import * as THREE from 'three';

interface Key {
  hour: number;
  sun: string;
  sunPower: number;
  sky: string;
  ground: string;
  ambient: number;
  lamp: number;
  top: string;
  bottom: string;
  exposure: number;
  window: string;
  windowPower: number;
}

const night: Omit<Key, 'hour'> = {
  sun: '#a3b0ff', sunPower: 0.7, sky: '#7478b8', ground: '#7a5148', ambient: 0.85, lamp: 1,
  top: '#141026', bottom: '#2a1f42', exposure: 1.15, window: '#ff9a3e', windowPower: 1.15,
};
const day: Omit<Key, 'hour'> = {
  sun: '#fff1d6', sunPower: 2.75, sky: '#e6ecff', ground: '#cfae95', ambient: 1.45, lamp: 0.12,
  top: '#a9cfe8', bottom: '#f3e2c8', exposure: 1.0, window: '#dff1ff', windowPower: 0.9,
};

const keys: Key[] = [
  { hour: 0, ...night },
  { hour: 5.5, ...night },
  { hour: 7, sun: '#ffb37a', sunPower: 1.7, sky: '#b9a7d8', ground: '#a36a55', ambient: 0.8, lamp: 0.6, top: '#6f7fb8', bottom: '#f7b48c', exposure: 1.05, window: '#ffd0a0', windowPower: 1.1 },
  { hour: 9, ...day, sunPower: 2.8, sun: '#ffe6c0' },
  { hour: 13, ...day },
  { hour: 16, ...day, sunPower: 2.7, sun: '#ffe0b0', bottom: '#f6d9ac' },
  { hour: 18, sun: '#ffb47c', sunPower: 2.0, sky: '#b592c4', ground: '#a5614a', ambient: 0.82, lamp: 0.5, top: '#5a5a98', bottom: '#f59a6c', exposure: 1.05, window: '#ffc27a', windowPower: 1.2 },
  { hour: 19.7, ...night, ambient: 0.68, top: '#1c1a3c', bottom: '#4a2f50' },
  { hour: 21, ...night },
  { hour: 24, ...night },
];

export interface Daylight {
  sun: THREE.Color;
  sunPower: number;
  sunDirection: THREE.Vector3;
  sky: THREE.Color;
  ground: THREE.Color;
  ambient: number;
  lamp: number;
  top: THREE.Color;
  bottom: THREE.Color;
  exposure: number;
  window: THREE.Color;
  windowPower: number;
}

const mixColor = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function daylightAt(hour: number): Daylight {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1]!.hour <= h) i++;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  let t = (h - a.hour) / (b.hour - a.hour);
  t = t * t * (3 - 2 * t);
  // The sun goes from left to right on the viewer's side of the hall, so that it lights the faces.
  const up = h > 5.5 && h < 19.7 ? (h - 5.5) / 14.2 : 0.35;
  const swing = (up - 0.5) * 2;
  const height = h > 5.5 && h < 19.7 ? 0.62 + 0.75 * Math.sin(up * Math.PI) : 1.35;
  const sunDirection = new THREE.Vector3(swing * 0.85 + (up < 0.5 ? -0.25 : 0.25) * (1 - Math.abs(swing)) - 0.12, height, 0.5).normalize();
  return {
    sun: mixColor(a.sun, b.sun, t),
    sunPower: mix(a.sunPower, b.sunPower, t),
    sunDirection,
    sky: mixColor(a.sky, b.sky, t),
    ground: mixColor(a.ground, b.ground, t),
    ambient: mix(a.ambient, b.ambient, t),
    lamp: mix(a.lamp, b.lamp, t),
    top: mixColor(a.top, b.top, t),
    bottom: mixColor(a.bottom, b.bottom, t),
    exposure: mix(a.exposure, b.exposure, t),
    window: mixColor(a.window, b.window, t),
    windowPower: mix(a.windowPower, b.windowPower, t),
  };
}

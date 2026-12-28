/** When the sun rises and sets for the user. Nobody is asked where they are: the time zone is near enough. */
import { ZONES } from './zones.ts';

/** Latitude and longitude in degrees. */
export type Place = [number, number];

/** The city that a time zone is named after. For zones without a city: the middle of the zone, as far north as most people live. */
export function placeOf(zone: string, offset: number): Place {
  const i = zone.indexOf('/');
  const city = ZONES[zone.slice(0, i)]?.split(',').find((c) => c.startsWith(`${zone.slice(i + 1)} `))?.split(' ');
  return city ? [Number(city[1]), Number(city[2])] : [40, offset * 15];
}

const RAD = Math.PI / 180;

/**
 * The hour of the sun's highest point on the user's clock, and how many hours before and after it the sun stands at a height.
 * Where it never gets there it is 0, and 12 where it never goes down so far. Exact to a few minutes.
 */
export function sunOn(day: number, offset: number, [lat, lon]: Place) {
  const b = ((day - 81) / 365) * 2 * Math.PI;
  const noon = 12 + offset - lon / 15 - (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
  const tilt = -23.44 * RAD * Math.cos(((day + 10) / 365) * 2 * Math.PI);
  const hours = (height: number) => {
    const x = (Math.sin(height * RAD) - Math.sin(lat * RAD) * Math.sin(tilt)) / (Math.cos(lat * RAD) * Math.cos(tilt));
    return Math.acos(Math.min(1, Math.max(-1, x))) / RAD / 15;
  };
  return { noon, hours };
}

/**
 * Turns the hour on the clock into an hour of the day that `daylight.ts` describes, where the sun rises at 7, sets at 18,
 * and it is night from 21 to 5:30. So a winter evening is dark at five, and a summer evening light at eight.
 */
export function lightHour(hour: number, day: number, offset: number, place: Place): number {
  const { noon, hours } = sunOn(day, offset, place);
  const [night, dusk, edge, high] = [hours(-14), hours(-7), hours(-0.8), hours(12)];
  const steps: [number, number][] = [[-12, 0], [-dusk, 5.5], [-edge, 7], [-high, 9], [0, 12.5], [high, 16], [edge, 18], [dusk, 19.7], [night, 21], [12, 24]];
  const t = ((((hour - noon + 12) % 24) + 24) % 24) - 12;
  const i = Math.max(1, steps.findIndex(([at]) => t < at));
  const [[a, from], [b, to]] = [steps[i - 1]!, steps[i]!];
  return b > a ? from + ((to - from) * (t - a)) / (b - a) : to;
}

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';

/** The hour of light here and now. */
export function lightNow(now = new Date()): number {
  const day = (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86_400_000;
  const offset = -now.getTimezoneOffset() / 60;
  return lightHour(now.getHours() + now.getMinutes() / 60, day, offset, placeOf(zone, offset));
}

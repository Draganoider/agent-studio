import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lightHour, placeOf, sunOn } from '../web/src/core/sun.ts';

const JUNE = 172;
const DECEMBER = 361;

/** Rise and set as almanacs give them, on the clock of that place. */
const ALMANAC: [string, number, number, number, number][] = [
  ['America/Los_Angeles', DECEMBER, -8, 6.95, 16.85],
  ['America/Los_Angeles', JUNE, -7, 5.7, 20.13],
  ['Europe/London', DECEMBER, 0, 8.1, 15.95],
  ['Europe/London', JUNE, 1, 4.72, 21.35],
  ['Australia/Sydney', DECEMBER, 11, 5.75, 20.13],
  ['Asia/Singapore', JUNE, 8, 7.0, 19.2],
  ['Asia/Tokyo', DECEMBER, 9, 6.82, 16.55],
];

test('the sun rises and sets when it really does, to ten minutes', () => {
  for (const [zone, day, offset, rise, set] of ALMANAC) {
    const { noon, hours } = sunOn(day, offset, placeOf(zone, offset));
    const half = hours(-0.8);
    assert.ok(Math.abs(noon - half - rise) < 0.17, `${zone} on day ${day} rises at ${(noon - half).toFixed(2)}, not ${rise}`);
    assert.ok(Math.abs(noon + half - set) < 0.17, `${zone} on day ${day} sets at ${(noon + half).toFixed(2)}, not ${set}`);
  }
});

test('a winter evening in California is dark, a summer evening is not', () => {
  const la = placeOf('America/Los_Angeles', -8);
  assert.ok(lightHour(18.4, DECEMBER, -8, la) >= 21, 'dark at 18:24 in December');
  assert.ok(lightHour(12, DECEMBER, -8, la) > 9 && lightHour(12, DECEMBER, -8, la) < 16);
  assert.ok(lightHour(18.4, JUNE, -7, la) < 16.5, 'bright at 18:24 in June');
  assert.ok(lightHour(23, JUNE, -7, la) >= 21);
  assert.ok(lightHour(3, JUNE, -7, la) <= 5.5);
});

test('time never jumps back, and only polar days have a jump at all', () => {
  for (const [zone, offset] of [['America/Los_Angeles', -8], ['Europe/London', 0], ['Asia/Singapore', 8], ['Australia/Sydney', 11], ['Europe/Oslo', 1], ['Arctic/Longyearbyen', 1], ['Antarctica/McMurdo', 13], ['Etc/UTC', 0], ['', 5.5]] as [string, number][]) {
    const place = placeOf(zone, offset);
    for (let day = 1; day <= 365; day += 13) {
      const { noon } = sunOn(day, offset, place);
      let last = 0;
      for (let m = 0; m < 1440; m++) {
        const h = lightHour(noon - 12 + (m + 0.5) / 60, day, offset, place);
        assert.ok(h >= last - 1e-9 && h <= 24, `${zone}, day ${day}: ${last} to ${h}`);
        if (Math.abs(place[0]) < 55) assert.ok(h - last < 0.2 || m === 0, `${zone}, day ${day}: jumps from ${last} to ${h}`);
        last = h;
      }
    }
  }
});

test('every time zone that a browser can name has a place', () => {
  for (const zone of Intl.supportedValuesOf('timeZone')) {
    const [lat, lon] = placeOf(zone, 99);
    assert.ok(Math.abs(lat) <= 90 && Math.abs(lon) <= 180, zone);
  }
});

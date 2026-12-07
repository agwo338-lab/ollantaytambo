import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calendarFromJd, jdFromGregorianCalendar, jdFromJulianCalendar, juneSolsticeJd, sunAtApparentSolarTime,
} from '../src/shared/sun.js';

test('Julian and Gregorian calendars agree at the 1582 reform', () => {
  // 4 October 1582 (Julian) was followed by 15 October 1582 (Gregorian).
  assert.equal(jdFromJulianCalendar(1582, 10, 4) + 1, jdFromGregorianCalendar(1582, 10, 15));
});

test('June solstice 2024 matches the published instant (20 June, 20:51 UT)', () => {
  const d = calendarFromJd(juneSolsticeJd(2024), 'gregorian');
  assert.equal(d.month, 6);
  const minutes = (d.day - 20) * 1440;
  assert.ok(Math.abs(minutes - (20 * 60 + 51)) < 15, `got ${minutes} min`);
});

test('June solstice 1536 falls on 11 June (Julian)', () => {
  const d = calendarFromJd(juneSolsticeJd(1536), 'julian');
  assert.equal(d.month, 6);
  assert.equal(Math.floor(d.day), 11);
});

test('solstice noon at Ollantaytambo: sun due north at ~53 deg', () => {
  const s = sunAtApparentSolarTime({ jd0: jdFromJulianCalendar(1536, 6, 11), solarHours: 12, lat: -13.2581, lon: -72.2633 });
  // 90 - (23.5 + 13.26)
  assert.ok(Math.abs(s.altitude - 53.24) < 0.1);
  assert.ok(Math.min(s.azimuth, 360 - s.azimuth) < 0.1);
  // Scene frame: north is -z.
  assert.ok(s.direction[2] < 0);
  assert.ok(Math.abs(Math.hypot(...s.direction) - 1) < 1e-9);
});

test('morning sun is in the east (+x)', () => {
  const s = sunAtApparentSolarTime({ jd0: jdFromJulianCalendar(1536, 6, 11), solarHours: 9, lat: -13.2581, lon: -72.2633 });
  assert.ok(s.direction[0] > 0);
  assert.ok(s.azimuth > 0 && s.azimuth < 90);
});

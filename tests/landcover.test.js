import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COVER, classifyInca, tintRatio } from '../tools/bake/landcover.mjs';
import { lonLatToUtm } from '../tools/lib/utm.mjs';

test('modern land cover maps to the Inca-period cover', () => {
  // WorldCover codes: 10 tree, 20 shrub, 30 grass, 40 crop, 50 built, 60 bare, 80 water.
  assert.equal(classifyInca(80, 2790, 0, 0), COVER.WATER);
  assert.equal(classifyInca(50, 2850, 3, 300), COVER.FIELD, 'the modern town becomes fields');
  assert.equal(classifyInca(40, 2800, 2, 200), COVER.FIELD);
  assert.equal(classifyInca(40, 3000, 25, 200), COVER.TERRACE);
  assert.equal(classifyInca(10, 3500, 30, 400), COVER.WOOD, 'slope plantations become native woodland');
  assert.equal(classifyInca(10, 2800, 2, 20), COVER.RIPARIAN);
  assert.equal(classifyInca(10, 2800, 2, 300), COVER.FIELD, 'floor tree rows become fields');
  assert.equal(classifyInca(20, 3200, 30, 10), COVER.RIPARIAN);
  assert.equal(classifyInca(20, 3200, 30, 500), COVER.SHRUB);
  assert.equal(classifyInca(60, 4500, 40, 900), COVER.ROCK);
  assert.equal(classifyInca(30, 3600, 30, 900), COVER.GRASS);
});

test('imagery tint is relative to the class median and clamped', () => {
  const m = [0.07, 0.06, 0.04];
  assert.deepEqual(tintRatio(m, m).map((v) => +v.toFixed(6)), [1, 1, 1]);
  assert.ok(tintRatio(m.map((v) => v * 5), m).every((v) => Math.abs(v - 1.6) < 1e-9), 'luminance capped');
  const green = tintRatio([0.02, 0.12, 0.02], m);
  assert.ok(green[1] / green[0] <= 1.15 / 0.85 + 1e-9, 'hue shifts are limited');
});

test('UTM conversion matches PROJ', () => {
  // Reference values from pyproj (EPSG:4326 -> EPSG:32718).
  const cases = [
    [-72.2633, -13.2581, 796563.402, 8532696.471],
    [-75, -10, 500000.0, 8894587.509],
    [-69.5, -14.9, 1092360.079, 8345407.417],
  ];
  for (const [lon, lat, e, nn] of cases) {
    const u = lonLatToUtm(lon, lat, 18, true);
    assert.ok(Math.abs(u.easting - e) < 0.01, `easting ${u.easting} vs ${e}`);
    assert.ok(Math.abs(u.northing - nn) < 0.01, `northing ${u.northing} vs ${nn}`);
  }
});

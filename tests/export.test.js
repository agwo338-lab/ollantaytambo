import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packRGBE, quantize, tileMesh, unpackRGBE } from '../tools/bake/export.mjs';

// A 4×1 strip of quads along x, 1 m apart, with colours = vertex id.
function strip(n) {
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= n; i++) {
    pos.push(i, 0, 0, i, 0, 1);
    col.push(i * 2, 0, 0, i * 2 + 1, 0, 0);
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  return [new Float32Array(pos), new Uint16Array(col), new Uint32Array(idx)];
}

test('tiling keeps every triangle and its vertex data', () => {
  const [pos, col, idx] = strip(4);
  const tiles = tileMesh(pos, { COLOR_0: col }, idx, 2);
  assert.equal(tiles.length, 2);
  assert.equal(tiles.reduce((s, t) => s + t.index.length, 0), idx.length);
  for (const t of tiles) {
    for (const v of t.index) {
      const x = t.positions[v * 3], z = t.positions[v * 3 + 2];
      assert.equal(t.attributes.COLOR_0[v * 3], x * 2 + z, 'attributes travel with their vertex');
    }
  }
});

test('quantization puts a shared vertex on the same grid point in every tile', () => {
  const step = [0.02, 0.02, 0.02];
  const shared = [123.456, 2851.237, -98.765];
  const a = quantize(new Float32Array([...shared, 100, 2840, -120]), step);
  const b = quantize(new Float32Array([...shared, 160, 2870, -60]), step);
  const decode = (q, i) => [0, 1, 2].map((k) => q.array[i * 3 + k] * q.scale[k] + q.translation[k]);
  assert.deepEqual(decode(a, 0), decode(b, 0));
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(decode(a, 0)[k] - shared[k]) <= 0.01 + 1e-9);
});

test('quantization refuses ranges wider than 16 bits', () => {
  assert.equal(quantize(new Float32Array([0, 0, 0, 2000, 0, 0]), [0.02, 0.02, 0.02]), null);
});

test('shared-exponent light keeps 1% of the brightest channel from dark rooms to full sun', () => {
  const rgb = [1, 0.8, 0.5, 0.0004, 0.0003, 0.0002, 0.37, 0.002, 0, 0, 0, 0, 0.9999, 0.9999, 0.9999];
  const packed = packRGBE(rgb);
  for (let i = 0; i < rgb.length / 3; i++) {
    const d = unpackRGBE(packed, i), max = Math.max(...rgb.slice(i * 3, i * 3 + 3));
    for (let c = 0; c < 3; c++) assert.ok(Math.abs(d[c] - rgb[i * 3 + c]) <= max * 0.01, `vertex ${i} channel ${c}`);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHorizon } from '../src/render/horizon.js';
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

test('the light cache retraces what a change can shade or reach, and nothing else', async () => {
  const { cellTable, diffCells, dirtyTester } = await import('../tools/bake/dirty.mjs');
  const box = (x, h) => {
    // One upright quad, 1 m wide and h tall, at x (z = 0).
    const pos = new Float32Array([x, 0, 0, x + 1, 0, 0, x + 1, h, 0, x, h, 0]);
    return { name: 'box', geometry: { attributes: { position: { array: pos } }, index: { array: [0, 1, 2, 0, 2, 3] } }, albedo: new Float32Array(12).fill(0.5) };
  };
  const ground = { name: 'ground', geometry: { attributes: { position: { array: new Float32Array([-50, 0, -50, 50, 0, -50, 50, 0, 50]) } }, index: { array: [0, 1, 2] } }, albedo: new Float32Array(9).fill(0.3) };
  const before = cellTable([ground, box(0, 2)]);
  assert.equal(diffCells(before, cellTable([ground, box(0, 2)])).length, 0, 'unchanged geometry changes no cell');
  const changed = diffCells(before, cellTable([ground, box(0, 3)]));
  assert.equal(changed.length, 1, 'only the changed part’s cell');
  // Sun from the east (+x), 15° up: the 3 m quad's shadow falls 11 m west,
  // beyond its 7 m reach.
  const a = (15 * Math.PI) / 180;
  const t = dirtyTester(changed, [Math.cos(a), Math.sin(a), 0]);
  assert.ok(t.point(-9, 0, 0), 'in its shadow');
  assert.ok(!t.point(-14, 0, 0), 'past its shadow');
  assert.ok(t.point(2, 0, 3), 'within its reach');
  assert.ok(!t.point(30, 0, 0), 'towards the sun, out of reach');
  assert.ok(!t.point(-6, 0, 20), 'beside its shadow, out of reach');
});

// Terrain v2 (src/shared/terrain2.js): the clipmap's rings meet without
// cracks only if a ring's vertices, fully morphed to the next ring's
// surface, lie on that surface everywhere between them too, and the morph
// is complete at the ring's outer edge and absent at its inner one wherever
// the eye sits within the centres' snapping.
test('a fully morphed clipmap ring lies on the next ring\'s triangles', async () => {
  const { triangleHeight, morphWeight, ringCentre, RING, MORPH } = await import('../src/shared/terrain2.js');
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const coarse = new Map();
  const C = (i, j) => { const k = `${i},${j}`; if (!coarse.has(k)) coarse.set(k, rand() * 50); return coarse.get(k); };
  const morphed = (i, j) => triangleHeight(C, i / 2, j / 2); // a fine node (1 m) on the coarse (2 m) surface
  for (let n = 0; n < 2000; n++) {
    const x = rand() * 40, z = rand() * 40;
    assert.ok(Math.abs(triangleHeight(morphed, x, z) - triangleHeight(C, x / 2, z / 2)) < 1e-9);
  }
  for (let L = 0; L < 6; L++) {
    const t = 2 ** L;
    for (let n = 0; n < 200; n++) {
      const eye = (rand() - 0.5) * 5000;
      const c = ringCentre(eye, L), inner = ringCentre(eye, L - 1);
      // The ring's outer edge, and the finer ring's edge (this ring's hole).
      for (const side of [-1, 1]) {
        assert.equal(morphWeight(Math.abs(c + side * (RING / 2) * t - eye), L), 1);
        assert.equal(morphWeight(Math.abs(inner + side * (RING / 4) * t - eye), L), 0);
      }
    }
  }
  assert.ok(MORPH < RING / 2 - RING / 4 - 2);
});

test('terrain v2 tiles keep heights to their step and bytes exactly', async () => {
  const { TILE, encodeHeights, decodeHeights, encodeBytes, decodeBytes, encodeLayerBytes, decodeLayerBytes } = await import('../src/shared/terrain2.js');
  const h = new Float32Array(TILE * TILE), b = new Uint8Array(TILE * TILE * 7);
  // Smooth ground, noise, and cliffs of most of the 16-bit range (the
  // zigzagged differences wrap).
  for (let i = 0; i < h.length; i++) h[i] = 2400 + 300 * Math.sin(i * 0.013) + (i % 97) * 0.01 + (i % 300 < 3 ? 280 : 0);
  for (let i = 0; i < b.length; i++) b[i] = (i * 37) & 255;
  const e = encodeHeights(h), back = decodeHeights(e.planes, e.base, e.step);
  for (let i = 0; i < h.length; i++) assert.ok(Math.abs(back[i] - h[i]) <= e.step / 2 + 1e-4);
  assert.deepEqual(decodeBytes(encodeBytes(b, 7), 7), b);
  for (const [layer, ch] of [['m', 7], ['l', 4], ['s', 1]]) {
    const v = b.subarray(0, TILE * TILE * ch);
    assert.deepEqual(decodeLayerBytes(layer, encodeLayerBytes(layer, v)), v);
  }
});

test('tree placement is the same whether a stretch is placed whole or in chunks', async () => {
  // The viewer places trees per chunk; the bake will place them over larger areas (crown shadows).
  const { placeTrees, VEG } = await import('../src/shared/terrain2/forest.js');
  const { MP_VEGETATION } = await import('../src/shared/params/sites/machu-picchu/terrain2/vegetation.js');
  const { values } = await import('../src/shared/params/schema.js');
  const V = values(MP_VEGETATION);
  const at = (x, z) => ({ cls: x + z > 40 ? VEG.FOREST : VEG.EDGE, cover: 0.5 + 0.4 * Math.sin(x / 30) * Math.cos(z / 20), height: 12 + (x % 7) });
  const key = (t) => { const k = []; for (let i = 0; i < t.length; i += 8) k.push(t.slice(i, i + 8).map((v) => v.toFixed(4)).join(',')); return k.sort(); };
  const whole = placeTrees(-100, -60, 156, 196, at, V);
  const parts = [];
  for (const [x0, z0] of [[-100, -60], [28, -60], [-100, 68], [28, 68]]) parts.push(...placeTrees(x0, z0, x0 + 128, z0 + 128, at, V));
  assert.ok(whole.length > 8 * 500);
  assert.deepEqual(key(parts), key(whole));
});

test('the far level\'s instance ranges never overlap and are given back whole', async () => {
  // Chunks keep their range of the far level's buffer while drawn (src/terrain2/vegetation/slots.js);
  // a range handed out twice would draw one chunk's trees over another's.
  const { createSlots } = await import('../src/terrain2/vegetation/slots.js');
  const S = createSlots(1000), owner = new Int32Array(1 << 20).fill(-1), held = new Map();
  let seed = 7;
  const rand = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  for (let step = 0; step < 20000; step++) {
    const r = rand();
    if (r < 0.5 || held.size === 0) {
      const n = 1 + Math.floor(rand() * 120);
      let start = S.alloc(n);
      if (start < 0) { S.grow(n + 200); start = S.alloc(n); }
      assert.ok(start >= 0 && start + n <= S.capacity);
      for (let k = start; k < start + n; k++) { assert.equal(owner[k], -1, `instance ${k} handed out twice`); owner[k] = step; }
      held.set(step, [start, n]);
    } else {
      const keys = [...held.keys()], id = keys[Math.floor(rand() * keys.length)], [start, n] = held.get(id);
      // Sometimes only the tail (a chunk drawn with fewer trees), else the whole range.
      const keep = r < 0.6 ? Math.floor(rand() * n) : 0;
      S.free(start + keep, n - keep);
      for (let k = start + keep; k < start + n; k++) owner[k] = -1;
      if (keep) held.set(id, [start, keep]); else held.delete(id);
    }
    let used = 0, end = 0;
    for (const [start, n] of held.values()) { used += n; end = Math.max(end, start + n); }
    assert.equal(S.used, used);
    assert.equal(S.end, end);
  }
  assert.throws(() => { const [start] = held.values().next().value; S.free(start, 1); S.free(start, 1); });
});

test('the horizon never hides ground that the eye can see', () => {
  // Rough ground on a 50 m grid; every tile's vertices are checked by
  // walking the line of sight over the same surface.
  const n = 121, step = 50, k = 6.8e-8;
  const h = (x, z) => 300 * Math.sin(x / 700) * Math.cos(z / 900) + 120 * Math.sin(x / 170 + z / 310) + 25 * Math.sin(x / 61) * Math.sin(z / 53);
  const height = Array.from({ length: n * n }, (_, i) => h((i % n) * step, Math.floor(i / n) * step));
  const surface = (x, z) => { // the drawn triangles, split along c + r
    const c = Math.min(n - 2, Math.floor(x / step)), r = Math.min(n - 2, Math.floor(z / step)), u = x / step - c, v = z / step - r, i = r * n + c;
    return u + v <= 1 ? height[i] + u * (height[i + 1] - height[i]) + v * (height[i + n] - height[i])
      : height[i + n + 1] + (1 - u) * (height[i + n] - height[i + n + 1]) + (1 - v) * (height[i + 1] - height[i + n + 1]);
  };
  const horizon = createHorizon({ x0: 0, x1: n * step, z0: 0, z1: n * step }, k);
  horizon.add(Float32Array.from(height.flatMap((y, i) => [(i % n) * step, y, Math.floor(i / n) * step])), 3, { x: 1, y: 1, z: 1 }, { x: 0, y: 0, z: 0 }, step);
  let hidden = 0;
  for (const [ex, ez, up] of [[3010, 2990, 1.6], [820, 5130, 1.6], [4400, 1210, 60]]) {
    const ey = surface(ex, ez) + up;
    horizon.update(ex, ey, ez, 0);
    for (let r = 0; r < n - 1; r += 6) for (let c = 0; c < n - 1; c += 6) {
      const at = [];
      for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) at.push([(c + i) * step, height[(r + j) * n + c + i], (r + j) * step]);
      if (!horizon.hides({ x0: c * step, x1: (c + 6) * step, z0: r * step, z1: (r + 6) * step, top: Math.max(...at.map((p) => p[1])) })) continue;
      hidden++;
      for (const [x, y, z] of at) {
        const d = Math.hypot(x - ex, z - ez), to = y - d * d * k - ey;
        let seen = true;
        for (let s = 5; s < d - 5 && seen; s += 5) seen = surface(ex + ((x - ex) * s) / d, ez + ((z - ez) * s) / d) - s * s * k - ey <= (to * s) / d;
        assert.ok(!seen, `hid a visible point at ${x}, ${z}`);
      }
    }
  }
  assert.ok(hidden > 200, `${hidden} tiles hidden`);
});

// Of a clipmap ring only the quads on the bearings in view are drawn
// (src/terrain2/rings.js): none that shows may be missing, whichever way
// the camera looks and wherever in its cell it stands.
test('the drawn arc of a clipmap ring holds every quad in view', async () => {
  const { ringIndices, viewArc, arcRange } = await import('../src/terrain2/rings.js');
  const { RING } = await import('../src/shared/terrain2.js');
  const THREE = await import('three');
  const { indices, holed } = ringIndices(), G = RING + 1, p = new THREE.Vector3();
  let drawn = 0, all = 0;
  for (let t = 0; t < 60; t++) {
    const list = holed[t % 9], camera = new THREE.PerspectiveCamera(70, 1.78, 0.1, 1e5);
    const ex = Math.sin(t * 7.1), ez = Math.cos(t * 3.3), yaw = t * 0.71, pitch = ((t % 7) - 3) * 0.3;
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.position.set(ex, 30, ez);
    camera.updateMatrixWorld();
    const [start, count] = arcRange(list, viewArc(camera)), kept = new Set();
    for (let i = start; i < start + count; i += 3) kept.add(indices.slice(i, i + 3).join());
    drawn += count; all += list.count;
    for (let i = list.start; i < list.start + list.count; i += 3) {
      const tri = indices.slice(i, i + 3);
      if (kept.has(tri.join())) continue;
      for (const v of tri) for (const y of [-400, 0, 30, 60, 500]) {
        p.set((v % G) - RING / 2, y, Math.floor(v / G) - RING / 2).project(camera);
        const front = camera.worldToLocal(new THREE.Vector3((v % G) - RING / 2, y, Math.floor(v / G) - RING / 2)).z < 0;
        assert.ok(!(front && Math.abs(p.x) < 1 && Math.abs(p.y) < 1), `view ${t}: a quad in view is left out`);
      }
    }
  }
  assert.ok(drawn < 0.6 * all, `${(drawn / all).toFixed(2)} of the rings drawn`);
});

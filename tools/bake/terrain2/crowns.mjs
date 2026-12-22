// Terrain v2's crown shadows (prototype): the forest's trees, placed as the
// viewer places them, drawn into the sun field of the ground under them.
//
// The bake decodes the vegetation and height tiles it has just written (the
// files the viewer downloads), places the trees on them with the viewer's
// own function (src/shared/terrain2/forest.js, placeTrees on vegetationAt,
// each tree standing on the finest heights at its foot) and gives each its
// crown's envelope (src/shared/terrain2/crown.js, crownOf). For every
// sample of the ground, every half metre over the detail box, the sun's ray
// from the ground is followed through the envelopes it meets, and their
// optical depth summed (the envelope's mean extinction times the chord);
// the sample is lit where a threshold drawn from a fixed noise lies below
// the transmittance (exp(−depth)), so the lit share of a stand is the
// light its crowns let through, gathered into flecks about `fleck` m
// across. The lit and unlit samples become a signed distance field
// (../shadowfield.mjs) on layer c's level 0 (1 m nodes), in the sun
// layer's units (a 2 m texel is 31.875 steps; ±8 m): the crowns' shadows
// alone. The viewer's finest rings take the lesser of it and the ground's
// own sun field for the forest floor (src/render/terrainMaterial.js), and
// the built parts near the forest (the roads, the llaqta) take it, cast
// along the sun from where they stand, as their crowns' shade
// (src/render/bakedMaterial.js); the sun layer itself stays the ground's,
// which the far canopy and the trees' own sun read.
//
// Level 0 is stored only where crowns fall (with 20 m to spare, so that a
// stored tile meets an absent one, which reads as unshaded, where neither
// has crowns). The mean lit share under closed canopy (cover ≥ 0.85) is
// measured as the field is drawn and handed to the viewer as the canopy's
// optical depth, for the floor's light where the crowns are not drawn
// (beyond the finest rings, outside the box) and its sky everywhere.
//
// Each tile is cached (./cache.mjs) under a key of what it reads: this
// module's code, the sun, the trees whose shadows can reach it and the
// height tiles under it. A change of the vegetation's parameters redraws
// only the tiles whose trees changed.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { createStore, decodeTile, readHeader, sampleLevel, spacing, TILE } from '../../../src/shared/terrain2.js';
import { chordLength, crownEnvelope, crownOf, FORMS } from '../../../src/shared/terrain2/crown.js';
import { CHUNK, hash3, placeTrees, TREE_STRIDE, vegetationAt } from '../../../src/shared/terrain2/forest.js';
import { LIT, shadowField, UNLIT } from '../shadowfield.mjs';
import { createBuildCache, importGraph } from './cache.mjs';

export const CROWN_LEVEL = 0; // layer c's one level (1 m nodes)
const K = 2; // samples per node a side (every half metre)
const RANGE = 8; // the field's range in nodes: 8 m either side, the level 1 field's units
const MARGIN = 10; // m of samples round a tile (the field's range and a little)
const KEEP = 20; // m: a tile is stored where crowns fall within this of it
const PERIOD = 256; // samples a side of the noise's tile (128 m)

/** Decodes the tile files of `layers` ({ layer: { k: [[tx, tz]] } }) in `dir` into a store. */
function readTiles(dir, layers, filter = () => true) {
  const store = createStore();
  for (const [layer, levels] of Object.entries(layers)) {
    for (const [k, list] of Object.entries(levels)) {
      for (const [tx, tz] of list) {
        if (!filter(layer, +k, tx, tz)) continue;
        const buf = readFileSync(`${dir}/${layer}${k}_${tx}_${tz}.bin`);
        store.set(layer, +k, tx, tz, decodeTile(readHeader(buf), inflateRawSync(buf.subarray(16))));
      }
    }
  }
  return store;
}

/**
 * The threshold the samples' transmittance is compared with, as an optical
 * depth (−ln U, U uniform on (0, 1)): value noise of two octaves (`fleck`
 * and a third of it) on a lattice of hashes, made uniform by its own
 * distribution, tiled every PERIOD samples.
 */
function thresholds(fleck) {
  const n = PERIOD, step = 1 / K, out = new Float32Array(n * n);
  const lat = (period, seed) => {
    const m = Math.max(1, Math.round((n * step) / period));
    const q = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    return (x, z) => {
      const fx = (x / (n * step)) * m, fz = (z / (n * step)) * m, i = Math.floor(fx), j = Math.floor(fz), u = q(fx - i), v = q(fz - j);
      const h = (a, b) => hash3(((i + a) % m + m) % m, ((j + b) % m + m) % m, seed);
      return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
    };
  };
  const a = lat(fleck, 71), b = lat(fleck / 3, 73);
  const raw = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) raw[j * n + i] = (a((i + 0.5) * step, (j + 0.5) * step) + 0.35 * b((i + 0.5) * step, (j + 0.5) * step)) / 1.35;
  // Ranks: the noise's own distribution made uniform.
  const order = Array.from(raw.keys()).sort((p, q) => raw[p] - raw[q]);
  order.forEach((p, r) => { out[p] = -Math.log((r + 0.5) / (n * n)); });
  return out;
}

/**
 * @param store the bake's tiles, into which layer c's are set
 * @param dir the folder the h and v tiles were written to
 * @param tiles { h, v } lists; levels the stored levels (LEVELS)
 * @param D the detail box; S the sun's direction; V the vegetation's parameters
 * @param cacheDir the build cache; id the moment
 * @returns { tiles: [[tx, tz]] of layer c's level 0 (set in `store`), tau (the canopy's vertical optical depth at full cover), stats }
 */
export function crownField({ store, dir, tiles, levels, D, S, V, cacheDir, id }) {
  const t0 = Date.now();
  const sigma = V.light.extinction, env = FORMS.map((_, f) => crownEnvelope(f));
  // The viewer's inputs: the tiles as written, over the box and the shadows' reach.
  const reach = 80, box = { x0: D.x0 - reach, x1: D.x1 + reach, z0: D.z0 - reach, z1: D.z1 + reach };
  const meets = (k, tx, tz) => { const w = TILE * spacing(k); return (tx + 1) * w >= box.x0 && tx * w <= box.x1 && (tz + 1) * w >= box.z0 && tz * w <= box.z1; };
  const vs = readTiles(dir, { h: tiles.h, v: tiles.v }, (layer, k, tx, tz) => meets(k, tx, tz));
  const finest = (layer, ks, x, z) => { for (const k of ks) { const v = sampleLevel(vs, layer, k, x, z); if (v !== undefined) return v; } return undefined; };
  const at = (x, z) => vegetationAt(vs, levels.v, x, z);
  // The ground under the shadows: the finest heights stored, bilinear.
  const groundAt = (x, z) => {
    for (const k of levels.h) {
      const s = spacing(k), fx = x / s, fz = z / s, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      const a = vs.node('h', k, i, j), b = vs.node('h', k, i + 1, j), c = vs.node('h', k, i, j + 1), d = vs.node('h', k, i + 1, j + 1);
      if (a === undefined || b === undefined || c === undefined || d === undefined) continue;
      return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    }
    return NaN;
  };

  // --- The trees, chunk by chunk as the viewer places them, over the box and a
  // margin up-sun (crowns there shade the box's edge).
  const tPlace = Date.now();
  const list = [];
  const sx = S[0] / S[1], sz = S[2] / S[1]; // horizontal run per metre of rise
  const ux = S[0], uy = S[1], uz = S[2];
  const up = { x0: D.x0 - (sx < 0 ? 60 : 8), x1: D.x1 + (sx > 0 ? 60 : 8), z0: D.z0 - (sz < 0 ? 60 : 8), z1: D.z1 + (sz > 0 ? 60 : 8) };
  for (let cz = Math.floor(up.z0 / CHUNK); cz <= Math.floor(up.z1 / CHUNK); cz++) {
    for (let cx = Math.floor(up.x0 / CHUNK); cx <= Math.floor(up.x1 / CHUNK); cx++) placeTrees(cx * CHUNK, cz * CHUNK, (cx + 1) * CHUNK, (cz + 1) * CHUNK, at, V, list);
  }
  const trees = Float64Array.from(list), n = trees.length / TREE_STRIDE;
  const crowns = new Float64Array(n * 5), feet = new Float64Array(n);
  const tmp = new Float64Array(5);
  for (let i = 0; i < n; i++) {
    const o = i * TREE_STRIDE;
    feet[i] = finest('h', levels.h, trees[o], trees[o + 1]) ?? NaN;
    crowns.set(crownOf(trees, o, feet[i], undefined, tmp), i * 5);
  }
  const placeMs = Date.now() - tPlace;

  // --- Where each crown's shadow falls: on a plane fitted to the ground
  // where its centre's shadow lands (found from the plane at its foot),
  // each row of samples spans the roots of a quadratic (the sun's ray from
  // the plane meets the envelope grown by PAD); the samples in the spans
  // are then tested against the envelope itself from the ground's own
  // heights. A plane steeper away from the sun than SLANT (the shadow's run
  // over its drop) is taken at SLANT: the ground there is in its own
  // shadow or at grazing sun.
  const tBin = Date.now();
  const PAD = 1, SLANT = 0.35;
  const plane = new Float64Array(n * 4); // per tree: height at its shadow's centre, the slopes, that centre's z
  const rows = new Float32Array(n * 2); // z range of its shadow (m)
  const byTile = new Map();
  const tileKey = (tx, tz) => (tx + 32768) * 65536 + tz + 32768;
  const slopes = (x, z) => {
    let gx = (groundAt(x + 4, z) - groundAt(x - 4, z)) / 8, gz = (groundAt(x, z + 4) - groundAt(x, z - 4)) / 8;
    const d = 1 - gx * sx - gz * sz;
    if (!(d >= SLANT)) { const f = (1 - SLANT) / Math.max(1e-6, gx * sx + gz * sz); gx *= f; gz *= f; }
    return [Number.isFinite(gx) ? gx : 0, Number.isFinite(gz) ? gz : 0];
  };
  const xSpan = new Float64Array(2);
  /** The x span (into xSpan) of tree i's grown envelope's shadow on its plane in row z; false if none. */
  const span = (i, z) => {
    const c = i * 5, a = crowns[c + 3] + PAD, k = a / (crowns[c + 4] + PAD);
    // The plane through its shadow's centre (xs, hc, zs): in this row, y = h0 + gx x.
    const hc = plane[i * 4], gx = plane[i * 4 + 1], gz = plane[i * 4 + 2], zs = plane[i * 4 + 3];
    const h0 = hc - gx * planeX[i] + gz * (z - zs);
    const p0 = -crowns[c], q1 = k * gx, q0 = k * (h0 - crowns[c + 1]), pz = z - crowns[c + 2], qy = k * uy;
    const A = ux * ux + qy * qy + uz * uz, b1 = ux + q1 * qy, b0 = p0 * ux + q0 * qy + pz * uz;
    const c2 = 1 + q1 * q1, c1 = 2 * (p0 + q1 * q0), c0 = p0 * p0 + q0 * q0 + pz * pz - a * a;
    const D2 = b1 * b1 - A * c2, D1 = 2 * b1 * b0 - A * c1, D0 = b0 * b0 - A * c0;
    if (D2 >= -1e-9) return false;
    const disc = D1 * D1 - 4 * D2 * D0;
    if (disc <= 0) return false;
    const r = Math.sqrt(disc);
    xSpan[0] = (-D1 + r) / (2 * D2); xSpan[1] = (-D1 - r) / (2 * D2);
    return true;
  };
  const planeX = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const c = i * 5, x = crowns[c], y = crowns[c + 1], z = crowns[c + 2], a = crowns[c + 3], b = crowns[c + 4];
    rows[i * 2] = 1; rows[i * 2 + 1] = 0;
    if (!Number.isFinite(y)) continue;
    // The centre's shadow on the plane at the foot, then the plane there.
    const fx = trees[i * TREE_STRIDE], fz = trees[i * TREE_STRIDE + 1];
    let [gx, gz] = slopes(fx, fz);
    let t = (y - feet[i]) / (1 - gx * sx - gz * sz);
    const xs = x - t * sx, zs = z - t * sz, hs = groundAt(xs, zs);
    if (Number.isFinite(hs)) [gx, gz] = slopes(xs, zs);
    const hc = Number.isFinite(hs) ? hs : feet[i] + gx * (xs - fx) + gz * (zs - fz);
    plane.set([hc, gx, gz, zs], i * 4);
    planeX[i] = xs;
    // Its rows: the grown envelope's extremes cast onto the plane.
    let z0 = Infinity, z1 = -Infinity;
    const A = a + PAD, B = b + PAD;
    for (const [px, py, pz] of [[A, 0, 0], [-A, 0, 0], [0, 0, A], [0, 0, -A], [0, B, 0], [0, -B, 0], [0.7 * A, 0.7 * B, 0], [-0.7 * A, -0.7 * B, 0], [0.7 * A, -0.7 * B, 0], [-0.7 * A, 0.7 * B, 0], [0, 0.7 * B, 0.7 * A], [0, -0.7 * B, -0.7 * A], [0, -0.7 * B, 0.7 * A], [0, 0.7 * B, -0.7 * A]]) {
      const qx = x + px, qy = y + py, qz = z + pz;
      t = (qy - hc - gx * (qx - xs) - gz * (qz - zs)) / (1 - gx * sx - gz * sz);
      const ez = qz - t * sz;
      z0 = Math.min(z0, ez); z1 = Math.max(z1, ez);
    }
    rows[i * 2] = z0; rows[i * 2 + 1] = z1;
    let x0 = Infinity, x1 = -Infinity;
    for (let zz = z0; zz <= z1 + 1; zz += 2) if (span(i, Math.min(zz, z1))) { x0 = Math.min(x0, xSpan[0]); x1 = Math.max(x1, xSpan[1]); }
    if (!(x0 <= x1)) { rows[i * 2] = 1; rows[i * 2 + 1] = 0; continue; }
    const w = TILE * spacing(CROWN_LEVEL);
    for (let tz = Math.floor((z0 - KEEP) / w); tz <= Math.floor((z1 + KEEP) / w); tz++) {
      for (let tx = Math.floor((x0 - 2 - KEEP) / w); tx <= Math.floor((x1 + 2 + KEEP) / w); tx++) {
        const k = tileKey(tx, tz);
        let l = byTile.get(k);
        if (!l) byTile.set(k, (l = []));
        l.push(i);
      }
    }
  }
  const binMs = Date.now() - tBin;

  // --- The cache: this module's code (and what it imports), the sun, the
  // field's settings; per tile, its trees and the height tiles under it.
  const global = createHash('sha256');
  for (const f of importGraph([fileURLToPath(import.meta.url)])) global.update(relative(process.cwd(), f)).update('\0').update(readFileSync(f));
  global.update(JSON.stringify({ S, sigma, fleck: V.light.fleck, env, K, RANGE, MARGIN, D }));
  const cache = createBuildCache(`${cacheDir}/crowns-${id}`, global.digest('hex'));
  const hHash = new Map();
  const heightTileHash = (k, tx, tz) => {
    const key = `${k},${tx},${tz}`;
    if (!hHash.has(key)) {
      const t = vs.get('h', k, tx, tz);
      hHash.set(key, t ? createHash('sha256').update(new Uint8Array(t.buffer, t.byteOffset, t.byteLength)).digest('hex').slice(0, 16) : '-');
    }
    return hHash.get(key);
  };

  // --- Per tile: the samples' optical depth, lit or not, the field.
  const tau0 = thresholds(V.light.fleck);
  const W = TILE + 2 * MARGIN, NS = W * K, inD = (x, z) => x >= D.x0 && x <= D.x1 && z >= D.z0 && z <= D.z1;
  const out = [];
  let lit = 0, closed = 0, coverSum = 0, computed = 0, kept = 0, pairs = 0, rasterMs = 0, fieldMs = 0;
  const tiles0 = [...byTile.keys()].map((k) => [Math.floor(k / 65536) - 32768, (k % 65536) - 32768]).sort((p, q) => p[1] - q[1] || p[0] - q[0]);
  for (const [tx, tz] of tiles0) {
    const ids = byTile.get(tileKey(tx, tz));
    const X0 = tx * TILE - MARGIN, Z0 = tz * TILE - MARGIN; // the window's corner (1 m nodes: texel centres on whole metres)
    // Only crowns that fall in the box are drawn.
    if (X0 + W <= D.x0 || X0 >= D.x1 || Z0 + W <= D.z0 || Z0 >= D.z1) continue;
    const h = createHash('sha256');
    for (const i of ids) h.update(new Uint8Array(trees.buffer, i * TREE_STRIDE * 8, TREE_STRIDE * 8)).update(new Uint8Array(feet.buffer, i * 8, 8));
    for (const k of [0, 1, 2]) {
      const w = TILE * spacing(k);
      for (let a = Math.floor(Z0 / w); a <= Math.floor((Z0 + W) / w); a++) for (let b = Math.floor(X0 / w); b <= Math.floor((X0 + W) / w); b++) h.update(heightTileHash(k, b, a));
    }
    const key = cache.key('crowns', tx, tz, h.digest('hex'));
    let got = cache.get(key);
    if (!got) {
      const r0 = Date.now();
      // Ground heights every metre over the window (finest level, bilinear), then the samples.
      const G = new Float32Array((W + 1) * (W + 1));
      for (let j = 0; j <= W; j++) for (let i = 0; i <= W; i++) G[j * (W + 1) + i] = groundAt(X0 - 0.5 + i, Z0 - 0.5 + j);
      const tau = new Float32Array(NS * NS);
      for (const i of ids) {
        const c = i * 5;
        const bz0 = Math.max(0, Math.ceil((rows[i * 2] - (Z0 - 0.5)) * K - 0.5)), bz1 = Math.min(NS - 1, Math.floor((rows[i * 2 + 1] - (Z0 - 0.5)) * K - 0.5));
        for (let sj = bz0; sj <= bz1; sj++) {
          const z = Z0 - 0.5 + (sj + 0.5) / K, gj = Math.min(W - 1, Math.floor(z - (Z0 - 0.5))), v = z - (Z0 - 0.5) - gj;
          if (!span(i, z)) continue;
          const bx0 = Math.max(0, Math.ceil((xSpan[0] - (X0 - 0.5)) * K - 0.5)), bx1 = Math.min(NS - 1, Math.floor((xSpan[1] - (X0 - 0.5)) * K - 0.5));
          for (let si = bx0; si <= bx1; si++) {
            const x = X0 - 0.5 + (si + 0.5) / K, gi = Math.min(W - 1, Math.floor(x - (X0 - 0.5))), u = x - (X0 - 0.5) - gi;
            const o = gj * (W + 1) + gi;
            const y = (G[o] * (1 - u) + G[o + 1] * u) * (1 - v) + (G[o + W + 1] * (1 - u) + G[o + W + 2] * u) * v;
            const l = chordLength(x, y, z, ux, uy, uz, crowns, c);
            pairs++;
            if (l > 0) tau[sj * NS + si] += sigma * l;
          }
        }
      }
      const samples = new Uint8Array(NS * NS);
      let tLit = 0, tClosed = 0, tCover = 0;
      for (let sj = 0; sj < NS; sj++) {
        const z = Z0 - 0.5 + (sj + 0.5) / K, pz = ((Math.round((z + 0.5) * K - 0.5) % PERIOD) + PERIOD) % PERIOD;
        for (let si = 0; si < NS; si++) {
          const x = X0 - 0.5 + (si + 0.5) / K, px = ((Math.round((x + 0.5) * K - 0.5) % PERIOD) + PERIOD) % PERIOD;
          const s = sj * NS + si;
          const on = !inD(x, z) || tau[s] <= tau0[pz * PERIOD + px];
          samples[s] = on ? LIT : UNLIT;
          // The lit share under closed canopy, within the tile itself.
          if (si >= MARGIN * K && si < (MARGIN + TILE) * K && sj >= MARGIN * K && sj < (MARGIN + TILE) * K && (si & 1) === 0 && (sj & 1) === 0 && inD(x, z)) {
            const cover = vs.node('v', levels.v[0], Math.round(x / spacing(levels.v[0])), Math.round(z / spacing(levels.v[0])), 1);
            if (cover !== undefined && cover >= 0.85 * 255) { tClosed++; tCover += cover / 255; if (on) tLit++; }
          }
        }
      }
      const r1 = Date.now();
      rasterMs += r1 - r0;
      const field = shadowField(samples, W, W, K, RANGE);
      const sdf = new Uint8Array(TILE * TILE);
      for (let j = 0; j < TILE; j++) sdf.set(field.subarray((j + MARGIN) * W + MARGIN, (j + MARGIN) * W + MARGIN + TILE), j * TILE);
      fieldMs += Date.now() - r1;
      got = { sdf, stats: Float64Array.of(tLit, tClosed, tCover) };
      cache.put(key, got);
      computed++;
    } else kept++;
    lit += got.stats[0]; closed += got.stats[1]; coverSum += got.stats[2];
    // Stored where crowns fall within KEEP m of the tile (its trees were binned so).
    let any = ids.length > 0;
    if (!any) continue;
    store.set('c', CROWN_LEVEL, tx, tz, got.sdf.slice());
    out.push([tx, tz]);
  }
  const removed = cache.prune();
  // The canopy's vertical optical depth per unit of cover, from the lit
  // share under closed canopy along the sun's slant path (a turbid medium:
  // depth along the path = vertical depth / sin(altitude)).
  const share = closed ? lit / closed : 1, tau = (-Math.log(Math.max(1e-3, share)) * S[1]) / (closed ? coverSum / closed : 1);
  const stats = { trees: n, tiles: out.length, share, tau, placeMs, binMs, rasterMs, fieldMs, pairs, computed, kept, removed, ms: Date.now() - t0 };
  console.log(`Terrain v2: crowns of ${n} trees in ${out.length} tiles; under closed canopy ${(100 * share).toFixed(1)} % in sun (vertical optical depth ${tau.toFixed(2)} at full cover); placed in ${(placeMs / 1000).toFixed(1)} s, binned in ${(binMs / 1000).toFixed(1)} s, drawn in ${(rasterMs / 1000).toFixed(1)} s (${(pairs / 1e6).toFixed(0)}M samples tested), fields in ${(fieldMs / 1000).toFixed(1)} s; ${((Date.now() - t0) / 1000).toFixed(1)} s in all (cache: ${kept} kept, ${computed} computed, ${removed} removed)`);
  return { tiles: out, tau, stats };
}


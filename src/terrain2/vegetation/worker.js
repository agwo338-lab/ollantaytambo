// Terrain v2's forest, placed off the main thread (./index.js asks for
// chunks of CHUNK m). For each chunk the worker fetches the image tiles it
// needs (the vegetation at every level stored there, so the placement does
// not depend on what happens to be loaded; heights, light and sun), places
// the trees (src/shared/terrain2/forest.js) and returns one record per tree,
// sorted by rank (so a distant chunk can be drawn thinned by taking its
// first trees):
//   x, y, z, rotation | crown width, height, tint, rank |
//   sky and bounce r, g, b (/ irradianceScale), sun | canopy height, cover, lean, neighbours' shade
// y is the ground at the trunk: the finest heights stored for chunks near
// the camera (`fine`), those every 8 m or coarser beyond; likewise the sun
// field (2 m near, 8 m beyond; never the crown level, which holds the
// crowns' own shadows). The light is the ground's at the foot; the sun is
// the ground's shadow field where the crown's sun ray meets the ground (the
// foot moved down-sun by the crown's height over the sun's tangent), as
// visibility 0–1. The neighbours' shade: the transmittance of the crowns
// round the tree (their envelopes, src/shared/terrain2/crown.js, with the
// extinction the bake draws their shadows with) along the sun's ray from
// two points of its crown's axis, its own crown left out (the model's
// occlusion has it): 1 + T(upper) · 255 + 256 · T(lower) · 255, both
// rounded; 0 for none, which the far chunks (not `fine`) take: their trees
// lose sun below the canopy's top by its mean (./material.js). The trees
// round a tree are placed as the chunk's are, over the chunk widened
// towards the sun.
import { createStore, decodeTileCompact, readHeader, sampleLevel, spacing, TILE } from '../../shared/terrain2.js';
import { CHUNK, placeTrees, TREE_STRIDE, vegetationAt } from '../../shared/terrain2/forest.js';
import { chordLength, CROWN_AXIS as AXIS, crownEnvelope, crownOf } from '../../shared/terrain2/crown.js';

export const STRIDE = 16;
const store = createStore();
const catalogue = new Map(); // `${layer}${k}_${tx}_${tz}` → { url, state, promise, layer, k, tx, tz }
let levels = null, V = null, sun = null, crownLevel = null, env = null;
const REACH = 48, SIDE = 8; // m the neighbourhood reaches beyond the chunk towards the sun, and to the other sides

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function load(t) {
  if (!t.promise) {
    t.promise = (async () => {
      const buf = new Uint8Array(await (await fetch(t.url)).arrayBuffer());
      const head = readHeader(buf);
      store.set(t.layer, t.k, t.tx, t.tz, decodeTileCompact(head, await inflate(buf.subarray(16))));
      t.state = 'loaded';
      bytes += buf.length;
    })().catch((e) => { console.warn('vegetation: tile', t.url, e); t.state = 'failed'; });
  }
  return t.promise;
}
let bytes = 0;

/** Loads the stored tiles of `layer` at levels `ks` that meet the rectangle (widened by two nodes). */
function ensure(layer, ks, x0, x1, z0, z1) {
  const out = [];
  for (const k of ks) {
    const s = spacing(k), w = TILE * s;
    for (let tz = Math.floor((z0 - 2 * s) / w); tz <= Math.floor((z1 + 2 * s) / w); tz++) {
      for (let tx = Math.floor((x0 - 2 * s) / w); tx <= Math.floor((x1 + 2 * s) / w); tx++) {
        const t = catalogue.get(`${layer}${k}_${tx}_${tz}`);
        if (t && t.state !== 'failed') { t.used = performance.now(); out.push(load(t)); }
      }
    }
  }
  return Promise.all(out);
}

/** The value of `layer` channel c at (x, z) from the finest of levels `ks` (ascending) that has it. */
function finest(layer, ks, x, z, c = 0) {
  for (const k of ks) {
    const v = sampleLevel(store, layer, k, x, z, c);
    if (v !== undefined) return v;
  }
  return undefined;
}

/**
 * The neighbourhood's crowns: envelopes [x, y, z, a, b] of the trees placed
 * over the rectangle, binned by cell of CELL m by their centres (a cell's
 * crowns are ids[start[c]] … ids[start[c + 1] − 1]).
 */
const CELL = 8;
function neighbourhood(x0, z0, x1, z1, hks) {
  const trees = placeTrees(x0, z0, x1, z1, (x, z) => vegetationAt(store, levels.v, x, z), V);
  const n = trees.length / TREE_STRIDE, e = new Float64Array(n * 5), tmp = new Float64Array(5);
  const gx0 = Math.floor(x0 / CELL) - 1, gz0 = Math.floor(z0 / CELL) - 1, gw = Math.ceil(x1 / CELL) + 2 - gx0, gh = Math.ceil(z1 / CELL) + 2 - gz0;
  const cellOf = new Int32Array(n).fill(-1), start = new Int32Array(gw * gh + 1);
  let top = -Infinity;
  for (let i = 0; i < n; i++) {
    const o = i * TREE_STRIDE, foot = finest('h', hks, trees[o], trees[o + 1]);
    if (foot === undefined) { e[i * 5 + 1] = NaN; continue; }
    e.set(crownOf(trees, o, foot, env, tmp), i * 5);
    top = Math.max(top, e[i * 5 + 1] + e[i * 5 + 4]);
    const ci = Math.floor(e[i * 5] / CELL) - gx0, cj = Math.floor(e[i * 5 + 2] / CELL) - gz0;
    if (ci < 0 || cj < 0 || ci >= gw || cj >= gh) continue;
    cellOf[i] = cj * gw + ci;
    start[cellOf[i] + 1]++;
  }
  for (let c = 0; c < gw * gh; c++) start[c + 1] += start[c];
  const ids = new Int32Array(start[gw * gh]), fill = start.slice(0, gw * gh);
  for (let i = 0; i < n; i++) if (cellOf[i] >= 0) ids[fill[cellOf[i]]++] = i;
  return { e, ids, start, gx0, gz0, gw, gh, top, stamp: new Int32Array(n).fill(-1) };
}

/** The transmittance of the neighbourhood's crowns along the sun's ray from (x, y, z), crown `own` left out. */
function shade(N, x, y, z, own, ray) {
  const [sx, sy, sz] = sun, h = Math.hypot(sx, sz), hl = (h * Math.max(0, N.top - y)) / Math.max(0.05, sy);
  let tau = 0;
  // Cells along the ray's horizontal run, and those either side (crowns are narrower than a cell).
  for (let d = 0; d <= hl + CELL; d += CELL / 2) {
    const t = Math.min(d, hl) / Math.max(1e-6, h);
    const ci = Math.floor((x + sx * t) / CELL) - N.gx0, cj = Math.floor((z + sz * t) / CELL) - N.gz0;
    for (let b = Math.max(0, cj - 1); b <= Math.min(N.gh - 1, cj + 1); b++) {
      for (let a = Math.max(0, ci - 1); a <= Math.min(N.gw - 1, ci + 1); a++) {
        const c = b * N.gw + a;
        for (let k = N.start[c]; k < N.start[c + 1]; k++) {
          const i = N.ids[k];
          if (i === own || N.stamp[i] === ray) continue;
          N.stamp[i] = ray;
          tau += chordLength(x, y, z, sx, sy, sz, N.e, i * 5);
        }
      }
    }
  }
  return Math.exp(-V.light.extinction * tau);
}
let rays = 0;

async function chunk({ id, cx, cz, fine }) {
  const x0 = cx * CHUNK, z0 = cz * CHUNK, x1 = x0 + CHUNK, z1 = z0 + CHUNK, m = 40; // crowns reach the sun's ray this far
  const hks = fine ? levels.h : levels.h.filter((k) => k >= 3), sks = levels.s.filter((k) => k !== crownLevel && (fine || k >= 3));
  // The neighbourhood: the chunk widened towards the sun.
  const [ux, , uz] = sun;
  const nx0 = x0 - (ux < 0 ? REACH : SIDE), nx1 = x1 + (ux > 0 ? REACH : SIDE), nz0 = z0 - (uz < 0 ? REACH : SIDE), nz1 = z1 + (uz > 0 ? REACH : SIDE);
  await Promise.all([ensure('v', levels.v, ...(fine ? [nx0, nx1, nz0, nz1] : [x0, x1, z0, z1])), ensure('h', hks, ...(fine ? [nx0, nx1, nz0, nz1] : [x0, x1, z0, z1])), ensure('l', levels.l, x0, x1, z0, z1), ensure('s', sks, x0 - m, x1 + m, z0 - m, z1 + m)]);
  const t0 = performance.now();
  const trees = placeTrees(x0, z0, x1, z1, (x, z) => vegetationAt(store, levels.v, x, z), V);
  // Near the camera, the neighbours' shade (the far trees take the canopy's mean from their tops).
  const N = fine ? neighbourhood(nx0, nz0, nx1, nz1, hks) : null;
  // The chunk's own trees among the neighbourhood's (the same cells give the same trees): by place.
  const index = new Map();
  if (N) for (let i = 0; i < N.e.length / 5; i++) index.set(`${N.e[i * 5]},${N.e[i * 5 + 2]}`, i);
  const n = trees.length / TREE_STRIDE;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => trees[a * TREE_STRIDE + 5] - trees[b * TREE_STRIDE + 5]);
  let canopy = 0; // the canopy trees come first (rank < 1), then the understory
  while (canopy < n && trees[order[canopy] * TREE_STRIDE + 5] < 1) canopy++;
  const out = new Float32Array(n * STRIDE);
  let ymin = Infinity, ymax = -Infinity;
  const [sx, sy, sz] = sun;
  for (let o = 0; o < n; o++) {
    const i = order[o] * TREE_STRIDE, r = o * STRIDE;
    const x = trees[i], z = trees[i + 1], h = trees[i + 2];
    const y = finest('h', hks, x, z) ?? NaN;
    const veg = vegetationAt(store, levels.v, x, z);
    // The crown's centre, about 0.7 of the height up; its sun ray meets the ground here.
    const reach = (0.7 * h) / Math.max(0.1, sy), qx = x - sx * reach, qz = z - sz * reach;
    const s = finest('s', sks, qx, qz);
    // The field is 128 on the shadow's edge and 31.9 a texel either side: visibility over about a texel.
    const vis = s === undefined ? 1 : Math.min(1, Math.max(0, (s - 128) / 32 + 0.5));
    out[r] = x; out[r + 1] = y; out[r + 2] = z; out[r + 3] = trees[i + 4];
    out[r + 4] = trees[i + 3]; out[r + 5] = h; out[r + 6] = trees[i + 6]; out[r + 7] = trees[i + 5];
    for (let c = 0; c < 3; c++) out[r + 8 + c] = finest('l', levels.l, x, z, c) ?? 0;
    out[r + 11] = vis;
    // The neighbours' shade at two points of the crown's axis.
    let packed = 0;
    if (N && Number.isFinite(y)) {
      const c = crownOf(trees, i, y, env), own = index.get(`${c[0]},${c[2]}`) ?? -1;
      const up = shade(N, c[0], c[1] + AXIS * c[4], c[2], own, rays++), low = shade(N, c[0], c[1] - AXIS * c[4], c[2], own, rays++);
      packed = 1 + Math.round(up * 255) + 256 * Math.round(low * 255);
    }
    out[r + 12] = veg?.height ?? h; out[r + 13] = veg?.cover ?? 0; out[r + 14] = trees[i + 7]; out[r + 15] = packed;
    if (y < ymin) ymin = y;
    if (y + h > ymax) ymax = y + h;
  }
  self.postMessage({ type: 'chunk', id, cx, cz, fine, data: out, count: n, canopy, ymin, ymax, bytes, ms: performance.now() - t0 }, [out.buffer]);
}

/** Lets go of tiles not used for a while and far from the camera. */
function evict(eye) {
  const now = performance.now();
  for (const t of catalogue.values()) {
    if (t.state !== 'loaded' || now - t.used < 10000) continue;
    const w = TILE * spacing(t.k);
    const d = Math.max(t.tx * w - eye.x, eye.x - (t.tx + 1) * w, t.tz * w - eye.z, eye.z - (t.tz + 1) * w, 0);
    if (d > 4000) { store.delete(t.layer, t.k, t.tx, t.tz); t.state = 'idle'; t.promise = null; }
  }
}

self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    ({ levels, params: V, sun } = data);
    crownLevel = data.crowns?.level ?? null;
    env = crownEnvelope();
    for (const t of data.tiles) catalogue.set(`${t.layer}${t.k}_${t.tx}_${t.tz}`, { ...t, state: 'idle', promise: null, used: 0 });
    return;
  }
  if (data.type === 'chunks') {
    // Each as soon as its tiles are in (the placing itself is synchronous).
    for (const c of data.list) chunk(c).catch((e) => { console.warn('vegetation: chunk', e); self.postMessage({ type: 'chunk', id: c.id, cx: c.cx, cz: c.cz, fine: c.fine, data: new Float32Array(0), count: 0, canopy: 0, ymin: 0, ymax: 0, bytes }); });
    evict(data.eye);
  }
};

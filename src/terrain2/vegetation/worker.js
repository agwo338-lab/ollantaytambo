// Terrain v2's forest, placed off the main thread (./index.js says which
// chunks of CHUNK m it wants, in order). For each chunk the worker fetches
// the image tiles it needs (the vegetation at every level stored there, so
// the placement does not depend on what happens to be loaded; heights, light
// and sun), places the trees (src/shared/terrain2/forest.js) and returns one
// record per tree, sorted by rank (so a distant chunk can be drawn thinned
// by taking its first trees):
//   x, y, z, rotation | crown width, height, tint, rank |
//   sky and bounce r, g, b (/ irradianceScale), sun | canopy height, cover, lean, neighbours' shade
// Chunks far from the camera (not `fine`) hold their canopy trees only (the
// far level draws no understory).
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
// occlusion has it; ./shade.js): 1 + T(upper) · 255 + 256 · T(lower) · 255,
// both rounded; 0 for none, which the far chunks (not `fine`) take: their
// trees lose sun below the canopy's top by its mean (./material.js). The
// trees round a tree are placed as the chunk's are, over the chunk widened
// towards the sun.
//
// The queue: each `want` message replaces the list of chunks wanted, nearest
// first; the worker works down it, ACTIVE chunks at a time (their tiles
// load meanwhile), and lets go of a chunk no longer on the list when its
// tiles are in (answering `dropped`), so a chunk the camera has left costs
// nothing more.
import { createStore, decodeTileCompact, readHeader, sampleLevel, spacing, TILE } from '../../shared/terrain2.js';
import { CHUNK, hash3, placeTrees, TREE_STRIDE, vegetationAt } from '../../shared/terrain2/forest.js';
import { CROWN_AXIS as AXIS, crownOf, FORMS } from '../../shared/terrain2/crown.js';
import { binBySun, sunTransmittance } from './shade.js';
import { buildTree } from './tree.js';
import { finishAtlas } from './atlasMaps.js';

export const STRIDE = 16;
const store = createStore();
const catalogue = new Map(); // `${layer}${k}_${tx}_${tz}` → { url, state, promise, layer, k, tx, tz }
let levels = null, V = null, sun = null, crownLevel = null;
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
 * A chunk's trees placed on the finest heights, with what the neighbourhoods
 * round it need, kept for the chunks round the camera (PLACED of them): the
 * trees (placeTrees' records, in its order), each one's cell (i, j), its
 * foot's height (NaN where no height is stored), the vegetation there, and
 * its crown's envelope [x, y, z, a, b]. The trees reach up to 1.35 cells
 * beyond the chunk, so their tiles are loaded over the chunk widened by
 * MARGIN m.
 */
const PLACED = 96, MARGIN = 10, J = 0.8; // J: placeTrees' jitter (src/shared/terrain2/forest.js)
const placed = new Map();
let placeMs = 0; // time spent placing chunks for neighbourhoods (for the viewer's stats)
function placedChunk(cx, cz) {
  const key = (cx + 32768) * 65536 + (cz + 32768);
  let p = placed.get(key);
  if (p) { p.used = performance.now(); return p.promise; }
  const x0 = cx * CHUNK, z0 = cz * CHUNK, x1 = x0 + CHUNK, z1 = z0 + CHUNK;
  p = { used: performance.now() };
  p.promise = Promise.all([ensure('v', levels.v, x0 - MARGIN, x1 + MARGIN, z0 - MARGIN, z1 + MARGIN), ensure('h', levels.h, x0 - MARGIN, x1 + MARGIN, z0 - MARGIN, z1 + MARGIN)]).then(() => {
    const t0 = performance.now();
    const trees = placeTrees(x0, z0, x1, z1, (x, z) => vegetationAt(store, levels.v, x, z), V);
    const n = trees.length / TREE_STRIDE, cells = new Int32Array(2 * n), foot = new Float64Array(n), veg = new Float64Array(2 * n), e = new Float64Array(5 * n), tmp = new Float64Array(5);
    for (let t = 0; t < n; t++) {
      const o = t * TREE_STRIDE, x = trees[o], z = trees[o + 1];
      const c = cellOf(x, z, trees[o + 5]);
      cells[2 * t] = c[0]; cells[2 * t + 1] = c[1];
      const y = finest('h', levels.h, x, z), v = vegetationAt(store, levels.v, x, z);
      foot[t] = y ?? NaN;
      veg[2 * t] = v ? v.height : NaN; veg[2 * t + 1] = v ? v.cover : NaN;
      if (y === undefined) e[5 * t + 1] = NaN;
      else e.set(crownOf(trees, o, y, undefined, tmp), 5 * t);
    }
    placeMs += performance.now() - t0;
    return { cx, cz, trees, n, cells, foot, veg, e };
  });
  placed.set(key, p);
  if (placed.size > PLACED) {
    const old = [...placed.entries()].sort((a, b) => a[1].used - b[1].used).slice(0, placed.size - PLACED);
    for (const [k] of old) placed.delete(k);
  }
  return p.promise;
}

/** The cell (i, j) whose candidate a placed tree is (placeTrees: a canopy tree lies within 0.4 cells of its cell's centre, an understory one within 0.85). */
function cellOf(x, z, rank) {
  const s = V.trees.spacing, i0 = Math.round(x / s - 0.5), j0 = Math.round(z / s - 0.5);
  if (rank < 1) return [i0, j0];
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const i = i0 + di, j = j0 + dj;
      // As placeTrees places the understory candidate, to the bit.
      const a = hash3(i, j, 11) * Math.PI * 2, r = 0.3 + 0.15 * hash3(i, j, 12);
      if ((i + 0.5 + J * (hash3(i, j, 1) - 0.5) + r * Math.cos(a)) * s === x && (j + 0.5 + J * (hash3(i, j, 2) - 0.5) + r * Math.sin(a)) * s === z) return [i, j];
    }
  }
  throw new Error(`vegetation: no cell places a tree at ${x}, ${z}`);
}

/**
 * The neighbourhood's crowns: envelopes [x, y, z, a, b] of the trees whose
 * cells' corners lie in the rectangle (the trees placeTrees would place over
 * it, taken from the placed chunks), those on a known ground and centred
 * within CELL m of it binned by their silhouettes from the sun (./shade.js);
 * and where the trees of chunk `own` begin among them.
 */
const CELL = 8;
async function neighbourhood(x0, z0, x1, z1, own) {
  const s = V.trees.spacing;
  const i0 = Math.ceil(x0 / s - 1e-9), i1 = Math.ceil(x1 / s - 1e-9), j0 = Math.ceil(z0 / s - 1e-9), j1 = Math.ceil(z1 / s - 1e-9);
  const list = [];
  for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor(z1 / CHUNK); cz++) for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) list.push(placedChunk(cx, cz));
  const parts = await Promise.all(list);
  const t0 = performance.now();
  let n = 0;
  for (const P of parts) n += P.n;
  const e = new Float64Array(n * 5), use = new Uint8Array(n);
  const gx0 = Math.floor(x0 / CELL) - 1, gz0 = Math.floor(z0 / CELL) - 1, gw = Math.ceil(x1 / CELL) + 2 - gx0, gh = Math.ceil(z1 / CELL) + 2 - gz0;
  let m = 0, ownAt = -1;
  for (const P of parts) {
    if (P === own) ownAt = m;
    for (let t = 0; t < P.n; t++) {
      const i = P.cells[2 * t], j = P.cells[2 * t + 1];
      if (P !== own && (i < i0 || i >= i1 || j < j0 || j >= j1)) continue;
      e.set(P.e.subarray(5 * t, 5 * t + 5), 5 * m);
      if (Number.isFinite(e[5 * m + 1])) {
        const ci = Math.floor(e[5 * m] / CELL) - gx0, cj = Math.floor(e[5 * m + 2] / CELL) - gz0;
        use[m] = ci >= 0 && cj >= 0 && ci < gw && cj < gh ? 1 : 0;
      }
      m++;
    }
  }
  const bins = binBySun(e.subarray(0, 5 * m), use.subarray(0, m), sun);
  return { bins, ownAt, ms: performance.now() - t0 };
}

async function chunk({ id, cx, cz, fine }) {
  const x0 = cx * CHUNK, z0 = cz * CHUNK, x1 = x0 + CHUNK, z1 = z0 + CHUNK, m = 40; // crowns reach the sun's ray this far
  const hks = fine ? levels.h : levels.h.filter((k) => k >= 3), sks = levels.s.filter((k) => k !== crownLevel && (fine || k >= 3));
  // The neighbourhood: the chunk widened towards the sun.
  const [ux, , uz] = sun;
  const nx0 = x0 - (ux < 0 ? REACH : SIDE), nx1 = x1 + (ux > 0 ? REACH : SIDE), nz0 = z0 - (uz < 0 ? REACH : SIDE), nz1 = z1 + (uz > 0 ? REACH : SIDE);
  await Promise.all([ensure('l', levels.l, x0, x1, z0, z1), ensure('s', sks, x0 - m, x1 + m, z0 - m, z1 + m),
    ...(fine ? [] : [ensure('v', levels.v, x0, x1, z0, z1), ensure('h', hks, x0, x1, z0, z1)])]);
  // Near the camera, the chunk's trees placed on the finest heights, and the neighbours' shade (the far trees take the canopy's mean from their tops).
  const P = fine ? await placedChunk(cx, cz) : null, N = fine ? await neighbourhood(nx0, nz0, nx1, nz1, P) : null;
  if (!wanted.has(id)) return false;
  const t0 = performance.now();
  let trees;
  if (fine) trees = P.trees;
  else {
    // The canopy only (rank below 1): the far level draws no understory.
    trees = [];
    const all = placeTrees(x0, z0, x1, z1, (x, z) => vegetationAt(store, levels.v, x, z), V);
    for (let o = 0; o < all.length; o += TREE_STRIDE) if (all[o + 5] < 1) for (let k = 0; k < TREE_STRIDE; k++) trees.push(all[o + k]);
  }
  const n = trees.length / TREE_STRIDE;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => trees[a * TREE_STRIDE + 5] - trees[b * TREE_STRIDE + 5]);
  let canopy = 0; // the canopy trees come first (rank < 1), then the understory
  while (canopy < n && trees[order[canopy] * TREE_STRIDE + 5] < 1) canopy++;
  const out = new Float32Array(n * STRIDE);
  let ymin = Infinity, ymax = -Infinity;
  const [sx, sy, sz] = sun, sigma = V.light.extinction;
  for (let o = 0; o < n; o++) {
    const t = order[o], i = t * TREE_STRIDE, r = o * STRIDE;
    const x = trees[i], z = trees[i + 1], h = trees[i + 2];
    let y, height, cover;
    if (P) { y = P.foot[t]; height = P.veg[2 * t]; cover = P.veg[2 * t + 1]; }
    else {
      y = finest('h', hks, x, z) ?? NaN;
      const veg = vegetationAt(store, levels.v, x, z);
      height = veg ? veg.height : NaN; cover = veg ? veg.cover : NaN;
    }
    // The crown's centre, about 0.7 of the height up; its sun ray meets the ground here.
    const reach = (0.7 * h) / Math.max(0.1, sy), qx = x - sx * reach, qz = z - sz * reach;
    const s = finest('s', sks, qx, qz);
    // The field is 128 on the shadow's edge and 31.9 a texel either side: visibility over about a texel.
    const vis = s === undefined ? 1 : Math.min(1, Math.max(0, (s - 128) / 32 + 0.5));
    out[r] = x; out[r + 1] = y; out[r + 2] = z; out[r + 3] = trees[i + 4];
    out[r + 4] = trees[i + 3]; out[r + 5] = h; out[r + 6] = trees[i + 6]; out[r + 7] = trees[i + 5];
    for (let c = 0; c < 3; c++) out[r + 8 + c] = finest('l', levels.l, x, z, c) ?? 0;
    out[r + 11] = vis;
    // The neighbours' shade at two points of the crown's axis (the crown's envelope as placed; the tree's own is N.ownAt + t).
    let packed = 0;
    if (N && Number.isFinite(y)) {
      const c = P.e, k = 5 * t, own = N.ownAt + t;
      const up = sunTransmittance(N.bins, c[k], c[k + 1] + AXIS * c[k + 4], c[k + 2], own, sigma), low = sunTransmittance(N.bins, c[k], c[k + 1] - AXIS * c[k + 4], c[k + 2], own, sigma);
      packed = 1 + Math.round(up * 255) + 256 * Math.round(low * 255);
    }
    out[r + 12] = Number.isNaN(height) ? h : height; out[r + 13] = Number.isNaN(cover) ? 0 : cover; out[r + 14] = trees[i + 7]; out[r + 15] = packed;
    if (y < ymin) ymin = y;
    if (y + h > ymax) ymax = y + h;
  }
  self.postMessage({ type: 'chunk', id, cx, cz, fine, data: out, count: n, canopy, ymin, ymax, bytes, storeBytes: storeBytes(), ms: performance.now() - t0 + (N ? N.ms : 0), placeMs }, [out.buffer]);
  return true;
}

/** The decoded tiles held, bytes (for the viewer's stats). */
const storeBytes = () => { let b = 0; for (const t of store.tiles.values()) b += t.byteLength ?? 0; return b; };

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

// --- The queue ---------------------------------------------------------------------
const ACTIVE = 12; // chunks whose tiles load at once
let queue = [], next = 0; // the latest list: [{ id, cx, cz, fine }], nearest first; the next to start
const wanted = new Set(); // ids on it
const active = new Set();
function pump() {
  while (active.size < ACTIVE && next < queue.length) {
    const c = queue[next++];
    if (active.has(c.id) || done.has(c.id)) continue;
    active.add(c.id);
    chunk(c)
      .then((made) => { if (!made) self.postMessage({ type: 'dropped', id: c.id, cx: c.cx, cz: c.cz }); })
      .catch((e) => { console.warn('vegetation: chunk', e); self.postMessage({ type: 'chunk', id: c.id, cx: c.cx, cz: c.cz, fine: c.fine, data: new Float32Array(0), count: 0, canopy: 0, ymin: 0, ymax: 0, bytes }); })
      .finally(() => { active.delete(c.id); done.add(c.id); pump(); });
  }
}
const done = new Set(); // ids answered (the main thread asks for a chunk again under a new id)

self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    ({ levels, params: V, sun } = data);
    crownLevel = data.crowns?.level ?? null;
    for (const t of data.tiles) catalogue.set(`${t.layer}${t.k}_${t.tx}_${t.tz}`, { ...t, state: 'idle', promise: null, used: 0 });
    // The trees' models, their occlusion marched here rather than on the main thread.
    const models = FORMS.map((_, form) => buildTree({ form, leaf: V.trees.leaf, bark: V.trees.bark, sigma: V.light.extinction, sunAltitude: data.sunAltitude }));
    self.postMessage({ type: 'models', models }, models.flatMap((m) => [m.near, m.mid].flatMap((g) => [g.index.buffer, ...Object.values(g.attributes).map((a) => a.buffer)])));
    return;
  }
  if (data.type === 'atlas') {
    const { layers, levels } = finishAtlas(data.px, data.W, data.H);
    self.postMessage({ type: 'atlas', layers, levels }, [...layers.slice(1), ...levels.map((l) => l.data)].map((a) => a.buffer));
    return;
  }
  if (data.type === 'want') {
    // id, cx, cz, fine for each chunk, nearest first.
    const L = data.list;
    queue = [];
    wanted.clear();
    for (let i = 0; i < L.length; i += 4) {
      queue.push({ id: L[i], cx: L[i + 1], cz: L[i + 2], fine: L[i + 3] === 1 });
      wanted.add(L[i]);
    }
    next = 0;
    if (done.size > 4096) done.clear();
    pump();
    evict(data.eye);
  }
};

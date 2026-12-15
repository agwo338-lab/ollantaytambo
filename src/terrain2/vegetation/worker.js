// Terrain v2's forest, placed off the main thread (./index.js asks for
// chunks of CHUNK m). For each chunk the worker fetches the image tiles it
// needs (the vegetation at every level stored there, so the placement does
// not depend on what happens to be loaded; heights, light and sun), places
// the trees (src/shared/terrain2/forest.js) and returns one record per tree,
// sorted by rank (so a distant chunk can be drawn thinned by taking its
// first trees):
//   x, y, z, rotation | crown width, height, tint, rank |
//   sky and bounce r, g, b (/ irradianceScale), sun | canopy height, cover, lean, 0
// y is the ground at the trunk: the finest heights stored for chunks near
// the camera (`fine`), those every 8 m or coarser beyond; likewise the sun
// field (2 m near, 8 m beyond). The light is the
// ground's at the foot; the sun is the ground's shadow field where the
// crown's sun ray meets the ground (the foot moved down-sun by the crown's
// height over the sun's tangent), as visibility 0–1.
import { createStore, decodeTileCompact, readHeader, sampleLevel, spacing, TILE } from '../../shared/terrain2.js';
import { CHUNK, placeTrees, TREE_STRIDE, vegetationAt } from '../../shared/terrain2/forest.js';

export const STRIDE = 16;
const store = createStore();
const catalogue = new Map(); // `${layer}${k}_${tx}_${tz}` → { url, state, promise, layer, k, tx, tz }
let levels = null, V = null, sun = null;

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

async function chunk({ id, cx, cz, fine }) {
  const x0 = cx * CHUNK, z0 = cz * CHUNK, x1 = x0 + CHUNK, z1 = z0 + CHUNK, m = 40; // crowns reach the sun's ray this far
  const hks = fine ? levels.h : levels.h.filter((k) => k >= 3), sks = fine ? levels.s : levels.s.filter((k) => k >= 3);
  await Promise.all([ensure('v', levels.v, x0, x1, z0, z1), ensure('h', hks, x0, x1, z0, z1), ensure('l', levels.l, x0, x1, z0, z1), ensure('s', sks, x0 - m, x1 + m, z0 - m, z1 + m)]);
  const trees = placeTrees(x0, z0, x1, z1, (x, z) => vegetationAt(store, levels.v, x, z), V);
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
    out[r + 12] = veg?.height ?? h; out[r + 13] = veg?.cover ?? 0; out[r + 14] = trees[i + 7]; out[r + 15] = 0;
    if (y < ymin) ymin = y;
    if (y + h > ymax) ymax = y + h;
  }
  self.postMessage({ type: 'chunk', id, cx, cz, fine, data: out, count: n, canopy, ymin, ymax, bytes }, [out.buffer]);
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
    for (const t of data.tiles) catalogue.set(`${t.layer}${t.k}_${t.tx}_${t.tz}`, { ...t, state: 'idle', promise: null, used: 0 });
    return;
  }
  if (data.type === 'chunks') {
    // Each as soon as its tiles are in (the placing itself is synchronous).
    for (const c of data.list) chunk(c).catch((e) => { console.warn('vegetation: chunk', e); self.postMessage({ type: 'chunk', id: c.id, cx: c.cx, cz: c.cz, fine: c.fine, data: new Float32Array(0), count: 0, canopy: 0, ymin: 0, ymax: 0, bytes }); });
    evict(data.eye);
  }
};

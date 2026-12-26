// Where the scene changed since the last bake, and which receivers that can
// light differently. The bake caches traced light per part (bake.mjs); a part
// whose own geometry is unchanged keeps its light except where changed
// geometry elsewhere could alter it:
//
// - its sun: a receiver whose ray to the sun passes over a changed cell at a
//   height the changed geometry spans;
// - its sky and bounce: a receiver within a changed cell's reach, twice the
//   height of the geometry in it plus its triangles' extent (a 1.6 m figure
//   reaches about 4 m, a 3 m wall about 8 m).
//
// Geometry is compared by cell: every triangle adds a hash of its quantized
// corners (and, separately, of its albedo) to the 4 m cell its centroid lies
// in. Sums do not depend on triangle order, so a part rebuilt with the same
// triangles in another order is unchanged. What lies beyond a cell's reach
// (the sky a far-off change hides) is left as cached: small by construction,
// and gone with the next full trace (--relight).

export const CELL = 4; // m
export const CELLS_VERSION = 2; // bump when the cell table's layout or hashing changes
const REACH_MAX = 30; // m
// Changes over more ground than this (triangles kilometres long: the plain
// ground under a region's members) are tested one by one, not indexed by cell:
// a few dozen of them filled 4 GB and stopped a bake.
const WIDE = 500; // m

const mix = (h, v) => {
  h = Math.imul(h ^ v, 0x9e3779b1);
  return (h ^ (h >>> 15)) >>> 0;
};
const keyOf = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
// Cells are kept per part (the part's name, hashed, above the cell's key), so
// a change carries the height and extent of what changed, not of everything
// that shares its cell.
export const partId = (name) => { let h = 0x811c9dc5; for (const ch of name) h = mix(h, ch.codePointAt(0)); return h & 0xffff; };
const PART = 2 ** 32;
// A part may take coarser cells (`cells`, m; terrain v2's occluders, kilometres
// of ground whose cells would fill the table): its entries then go under the
// id of its name with the cell size, so they never compare with those of
// another size. Parts with 4 m cells keep the table as it was.
export const cellOf = (p) => p.cells ?? CELL;
export const cellPartId = (p) => partId(cellOf(p) === CELL ? p.name : `${p.name}@${cellOf(p)}`);

/**
 * One entry per part and occupied cell, sorted by key: geometry hashes (two, so that
 * collisions are out of reach), an albedo hash, the height range and the
 * largest triangle half-extent (x/z) of what lies in it.
 */
export function cellTable(parts) {
  const map = new Map();
  for (const p of parts) {
    const pos = p.geometry.attributes.position.array, idx = p.geometry.index.array, alb = p.albedo;
    const base = cellPartId(p) * PART, size = cellOf(p);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const cx = Math.floor((pos[a] + pos[b] + pos[c]) / 3 / size), cz = Math.floor((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 / size);
      let h1 = 0x811c9dc5, h2 = 0x2545f491, ha = 0x6a09e667;
      for (const v of [a, b, c]) {
        for (let k = 0; k < 3; k++) {
          const q = Math.round(pos[v + k] * 1000) | 0;
          h1 = mix(h1, q); h2 = mix(h2, q ^ 0x5bd1e995);
          ha = mix(ha, Math.round(alb[v + k] * 4096) | 0);
        }
      }
      const key = base + keyOf(cx, cz);
      let e = map.get(key);
      if (!e) map.set(key, (e = { h1: 0, h2: 0, ha: 0, y0: Infinity, y1: -Infinity, ext: 0 }));
      e.h1 = (e.h1 + h1) >>> 0; e.h2 = (e.h2 + h2) >>> 0; e.ha = (e.ha + ha) >>> 0;
      e.y0 = Math.min(e.y0, pos[a + 1], pos[b + 1], pos[c + 1]);
      e.y1 = Math.max(e.y1, pos[a + 1], pos[b + 1], pos[c + 1]);
      e.ext = Math.max(e.ext,
        (Math.max(pos[a], pos[b], pos[c]) - Math.min(pos[a], pos[b], pos[c])) / 2,
        (Math.max(pos[a + 2], pos[b + 2], pos[c + 2]) - Math.min(pos[a + 2], pos[b + 2], pos[c + 2])) / 2);
    }
  }
  const keys = Float64Array.from(map.keys()).sort();
  const n = keys.length;
  const hashes = new Uint32Array(n * 3), ranges = new Float32Array(n * 3);
  keys.forEach((k, i) => {
    const e = map.get(k);
    hashes.set([e.h1, e.h2, e.ha], i * 3);
    ranges.set([e.y0, e.y1, e.ext], i * 3);
  });
  return { keys, hashes, ranges };
}

/** The table as bytes for the cache, and back. */
export function packCells({ keys, hashes, ranges }) {
  const head = new Uint32Array([keys.length, 0]); // 8 bytes, so the keys align
  return Buffer.concat([head, keys, hashes, ranges].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
}
export function unpackCells(buf) {
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const n = new Uint32Array(ab, 0, 1)[0];
  return { keys: new Float64Array(ab, 8, n), hashes: new Uint32Array(ab, 8 + n * 8, n * 3), ranges: new Float32Array(ab, 8 + n * 20, n * 3) };
}

/**
 * Cells whose geometry (and, with `albedo`, whose albedo) differs between two
 * tables, each with its part's id and the union of its old and new height
 * range and extent: [{ part, cx, cz, y0, y1, ext, cell }]; `sizes` maps the
 * ids of parts with coarser cells to their size (m). A change of albedo alone
 * is marked `skyOnly`. A change marked
 * `sunOnly` (by the caller) alters only the sun of what it shades; one
 * marked `skyOnly` only the sky and bounce within its reach (the caller
 * tests its shadows another way).
 */
export function diffCells(old, cur, { albedo = false, sizes = new Map() } = {}) {
  const out = [];
  let i = 0, j = 0;
  const push = (k, ra, rb, tint = false) => {
    const cell = k % PART, part = Math.floor(k / PART);
    const cx = Math.floor(cell / 65536) - 32768, cz = (cell % 65536) - 32768;
    const y0 = Math.min(ra?.[0] ?? Infinity, rb?.[0] ?? Infinity), y1 = Math.max(ra?.[1] ?? -Infinity, rb?.[1] ?? -Infinity);
    out.push({ part, cx, cz, y0, y1, ext: Math.max(ra?.[2] ?? 0, rb?.[2] ?? 0), cell: sizes.get(part) ?? CELL, ...(tint ? { skyOnly: true } : {}) });
  };
  const r = (t, n) => t.ranges.subarray(n * 3, n * 3 + 3);
  while (i < old.keys.length || j < cur.keys.length) {
    const a = i < old.keys.length ? old.keys[i] : Infinity, b = j < cur.keys.length ? cur.keys[j] : Infinity;
    if (a < b) { push(a, r(old, i), null); i++; continue; }
    if (b < a) { push(b, null, r(cur, j)); j++; continue; }
    const same = old.hashes[i * 3] === cur.hashes[j * 3] && old.hashes[i * 3 + 1] === cur.hashes[j * 3 + 1];
    if (!same) push(a, r(old, i), r(cur, j));
    // A new colour alone changes the light it throws back, never a shadow.
    else if (albedo && old.hashes[i * 3 + 2] !== cur.hashes[j * 3 + 2]) push(a, r(old, i), r(cur, j), true);
    i++; j++;
  }
  return out;
}

/**
 * The lowest point of the parts' surfaces in and next to each 4 m square, as
 * a function of the square ((cx, cz) => y, Infinity where nothing stands):
 * where a shadow has nothing left to fall on.
 */
export function receiverFloor(parts) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of parts) {
    const a = p.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); z0 = Math.min(z0, a[i + 2]); z1 = Math.max(z1, a[i + 2]); }
  }
  const at = (v) => Math.floor(v / CELL), X = at(x0) - 1, Z = at(z0) - 1, w = at(x1) - X + 2, h = at(z1) - Z + 2;
  const low = new Float32Array(w * h).fill(Infinity);
  for (const p of parts) {
    const a = p.geometry.attributes.position.array, idx = p.geometry.index.array;
    for (let t = 0; t < idx.length; t += 3) {
      const i = idx[t] * 3, j = idx[t + 1] * 3, k = idx[t + 2] * 3, y = Math.min(a[i + 1], a[j + 1], a[k + 1]) - 0.01;
      const cx1 = at(Math.max(a[i], a[j], a[k])) + 1, cz1 = at(Math.max(a[i + 2], a[j + 2], a[k + 2])) + 1;
      for (let cz = at(Math.min(a[i + 2], a[j + 2], a[k + 2])) - 1; cz <= cz1; cz++) {
        for (let cx = at(Math.min(a[i], a[j], a[k])) - 1, o = (cz - Z) * w + cx - X; cx <= cx1; cx++, o++) if (y < low[o]) low[o] = y;
      }
    }
  }
  return (cx, cz) => (cx < X || cz < Z || cx >= X + w || cz >= Z + h ? Infinity : low[(cz - Z) * w + cx - X]);
}

/**
 * Tests for receivers against a set of changed cells and the direction to
 * the sun S. `point(x, y, z, r)` is true when light at a point (or anywhere
 * within r of it) may differ; `column(x, z, y0, y1, r)` the same for any
 * height between y0 and y1. `floor`: the lowest receiver of all; `lowest`:
 * the lowest in a square (receiverFloor), which spares the index the squares
 * a shadow passes over.
 */
export function dirtyTester(dirty, S, { floor = 0, rMax = 2, lowest = null } = {}) {
  // Each change as a box: its cell grown by its triangles' extent, over its
  // height range, with the reach of its effect on sky and bounce. Two
  // spatial indexes find the boxes near a point: by reach (sky and bounce)
  // and by shadow (the ground a sun ray from the box can come down to, as
  // low as `floor`, for receivers up to `rMax` in radius).
  const boxes = dirty.map((d, _, __, c = d.cell ?? CELL) => ({
    x0: d.cx * c - d.ext, x1: (d.cx + 1) * c + d.ext,
    z0: d.cz * c - d.ext, z1: (d.cz + 1) * c + d.ext,
    y0: d.y0, y1: d.y1,
    reach: d.sunOnly ? -Infinity : Math.min(REACH_MAX, 2 * (d.y1 - d.y0) + 1),
    skyOnly: !!d.skyOnly,
  }));
  const h = Math.hypot(S[0], S[2]) || 1;
  const sx = S[0] / h, sz = S[2] / h, rise = S[1] / h; // per metre across the ground
  const put = (index, i, cx, cz) => {
    const k = keyOf(cx, cz), list = index.get(k);
    if (!list) index.set(k, [i]); else if (list[list.length - 1] !== i) list.push(i);
  };
  const add = (index, i, x0, x1, z0, z1) => {
    for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) put(index, i, cx, cz);
  };
  const near = new Map(), shade = new Map(), wide = [], NONE = [];
  boxes.forEach((b, i) => {
    if (Math.max(b.x1 - b.x0, b.z1 - b.z0) > WIDE) { wide.push(i); return; }
    const g = Math.max(0, b.reach) + rMax;
    add(near, i, b.x0 - g, b.x1 + g, b.z0 - g, b.z1 + g);
    if (rise <= 0 || b.skyOnly) return;
    // Sweep the box's footprint away from the sun, in half-cell steps.
    const far = Math.max(0, (b.y1 + rMax - floor) / rise);
    for (let d = 0; ; d = Math.min(far, d + CELL / 2)) {
      const ox = -sx * d, oz = -sz * d, top = b.y1 + 2 * rMax - rise * (d - 2 * CELL);
      const cx0 = Math.floor((b.x0 + ox - rMax) / CELL), cx1 = Math.floor((b.x1 + ox + rMax) / CELL), cz1 = Math.floor((b.z1 + oz + rMax) / CELL);
      for (let cz = Math.floor((b.z0 + oz - rMax) / CELL); cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) if (!lowest || top >= lowest(cx, cz)) put(shade, i, cx, cz);
      if (d >= far) break;
    }
  });
  // Distance from a point (or a vertical span) to a box, in 3D.
  const gap = (b, x, z, y0, y1) => Math.hypot(
    Math.max(0, b.x0 - x, x - b.x1), Math.max(0, b.z0 - z, z - b.z1), Math.max(0, b.y0 - y1, y0 - b.y1));
  // Whether a sun ray from any point of the span passes within r of a box
  // (the box grown by r): the ray's horizontal interval inside the box, then
  // its height over that interval.
  const sunHits = (b, x, z, y0, y1, r) => {
    let t0 = 0, t1 = Infinity;
    for (const [p, s, lo, hi] of [[x, sx, b.x0 - r, b.x1 + r], [z, sz, b.z0 - r, b.z1 + r]]) {
      if (Math.abs(s) < 1e-12) { if (p < lo || p > hi) return false; continue; }
      const a = (lo - p) / s, c = (hi - p) / s;
      t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
    }
    if (t0 > t1) return false;
    return y0 + rise * t0 <= b.y1 + r && y1 + rise * t1 >= b.y0 - r;
  };

  function column(x, z, y0, y1, r = 0) {
    if (!boxes.length) return false;
    const k = keyOf(Math.floor(x / CELL), Math.floor(z / CELL));
    // Sky and bounce: within a change's reach.
    for (const list of [near.get(k) ?? NONE, wide]) for (const i of list) {
      if (gap(boxes[i], x, z, y0, y1) <= boxes[i].reach + r) return true;
    }
    if (rise <= 0) return false;
    // Sun: the ray towards the sun passes a change.
    for (const list of [shade.get(k) ?? NONE, wide]) for (const i of list) {
      if (!boxes[i].skyOnly && sunHits(boxes[i], x, z, y0, y1, r)) return true;
    }
    return false;
  }
  return { point: (x, y, z, r = 0) => column(x, z, y, y, r), column, size: dirty.length };
}


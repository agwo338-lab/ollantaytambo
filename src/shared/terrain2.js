// Terrain v2 (a prototype over Machu Picchu's tile, ?terrain=v2): the open
// ground as images in a pyramid of tiles rather than as a baked mesh. Shared
// by the bake (tools/bake/terrain2/), which writes the tiles, and the viewer
// (src/terrain2/), which streams them, fills its clipmap's textures from them
// and reads the same heights for walking on.
//
// Level k of the pyramid has nodes every 2^k m on a grid through the site's
// origin (node (i, j) at x = i·2^k, z = j·2^k, site coordinates); a tile of
// level k holds TILE × TILE nodes, nodes TILE·tx ... TILE·tx + TILE − 1 in x.
// Each layer has its own levels, stored only where they are needed (the
// manifest's `terrain2.levels`); a level a tile lacks is filled from the
// next coarser level present there, interpolated as `sampleLevel` does, which
// the bake also uses to feather each level's border into the coarser one
// (so the two agree where one ends).
//
// Layers (channels, per node):
// - h: height, m (Float32): road benches and the llaqta's edge built in
// - m: material, 8 bits each: albedo (sRGB r, g, b), code (index into
//   `terrain2.codes`, the feature table's entries), wet, hollow, rock
//   (the soil pattern's cover, tools/bake/parts/terrain.mjs groundCover)
// - l: sky and bounce irradiance (r, g, b, / irradianceScale; stored RGBE)
// - s: the sun's shadow as a signed distance field (8 bits, 128 on the
//   edge, more in sun; tools/bake/shadowfield.mjs)

export const TILE = 128;
export const LAYERS = {
  h: { channels: 1, interp: 'cubic' },
  m: { channels: 7, interp: 'linear' },
  l: { channels: 3, interp: 'linear' },
  s: { channels: 1, interp: 'linear' },
};
export const MAGIC = 0x3254; // 'T2'

export const spacing = (k) => 2 ** k;
export const tileKey = (layer, k, tx, tz) => `${layer}${k}_${tx}_${tz}`;
const floorDiv = (a, b) => Math.floor(a / b);

// --- Codec ----------------------------------------------------------------
// A tile file: a 16-byte header (magic, layer, level, tx, tz as int16, then
// two float32: a height tile's base and step, else 0), then the payload
// compressed with raw deflate (the bake's zlib, the browser's
// DecompressionStream). Payloads are planar and predicted: heights as 16-bit
// steps of `step` above `base`, each node less the plane through its west,
// north and north-west neighbours, high bytes then low; 8-bit channels and
// RGBE light the same way, the plane's prediction clamped to 0..255.

export function header(layer, k, tx, tz, a = 0, b = 0) {
  const buf = new ArrayBuffer(16), v = new DataView(buf);
  v.setUint16(0, MAGIC, true);
  v.setUint8(2, layer.charCodeAt(0));
  v.setUint8(3, k);
  v.setInt16(4, tx, true);
  v.setInt16(6, tz, true);
  v.setFloat32(8, a, true);
  v.setFloat32(12, b, true);
  return new Uint8Array(buf);
}

export function readHeader(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, 16);
  if (v.getUint16(0, true) !== MAGIC) throw new Error('terrain2: not a tile');
  return { layer: String.fromCharCode(v.getUint8(2)), k: v.getUint8(3), tx: v.getInt16(4, true), tz: v.getInt16(6, true), a: v.getFloat32(8, true), b: v.getFloat32(12, true) };
}

/** Heights of level k (Float32Array, TILE²) to { base, step, planes }. */
export function encodeHeights(h, k = 0) {
  let lo = Infinity, hi = -Infinity;
  for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
  // A centimetre up to level 2 (4 m), doubling with each level beyond, and
  // never finer than 2^-16 of the range.
  const step = Math.fround(Math.max(0.01 * Math.max(1, 2 ** k / 4), (hi - lo) / 65000)), base = Math.fround(lo);
  const n = TILE, q = new Int32Array(n * n);
  for (let i = 0; i < n * n; i++) q[i] = Math.round((h[i] - base) / step);
  const out = new Uint8Array(n * n * 2);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c;
    const w = c ? q[i - 1] : 0, nn = r ? q[i - n] : 0, nw = c && r ? q[i - n - 1] : 0;
    const p = c && r ? w + nn - nw : c ? w : nn;
    const d = (q[i] - p) & 0xffff;
    out[i] = d >> 8; out[n * n + i] = d & 0xff;
  }
  return { base, step, planes: out };
}

export function decodeHeights(planes, base, step) {
  const n = TILE, q = new Int32Array(n * n), h = new Float32Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c;
    const w = c ? q[i - 1] : 0, nn = r ? q[i - n] : 0, nw = c && r ? q[i - n - 1] : 0;
    const p = c && r ? w + nn - nw : c ? w : nn;
    const d = (planes[i] << 8) | planes[n * n + i];
    q[i] = (p + d) & 0xffff;
    h[i] = base + q[i] * step;
  }
  return h;
}

// The prediction of node (x, r) of channel c from its west, north and
// north-west neighbours in `v` (interleaved, ch channels).
function predict(v, ch, c, x, r) {
  const n = TILE, i = r * n + x;
  if (!x && !r) return 0;
  if (!r) return v[(i - 1) * ch + c];
  if (!x) return v[(i - n) * ch + c];
  return Math.min(255, Math.max(0, v[(i - 1) * ch + c] + v[(i - n) * ch + c] - v[(i - n - 1) * ch + c]));
}

/** Interleaved 8-bit channels (TILE² × ch) to planar residuals. */
export function encodeBytes(data, ch) {
  const n = TILE, out = new Uint8Array(n * n * ch);
  for (let c = 0; c < ch; c++) for (let r = 0; r < n; r++) for (let x = 0; x < n; x++) {
    const i = r * n + x;
    out[c * n * n + i] = (data[i * ch + c] - predict(data, ch, c, x, r)) & 0xff;
  }
  return out;
}

export function decodeBytes(planes, ch) {
  const n = TILE, out = new Uint8Array(n * n * ch);
  for (let c = 0; c < ch; c++) for (let r = 0; r < n; r++) for (let x = 0; x < n; x++) {
    const i = r * n + x;
    out[i * ch + c] = (predict(out, ch, c, x, r) + planes[c * n * n + i]) & 0xff;
  }
  return out;
}

/** A decoded tile's values: Float32Array (h: 1, l: 3 channels) or Uint8Array (m: 7, s: 1). */
export function decodeTile(head, planes) {
  const { layer, a, b } = head;
  if (layer === 'h') return decodeHeights(planes, a, b);
  if (layer === 'l') {
    const rgbe = decodeBytes(planes, 4), n = TILE * TILE, out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const e = rgbe[i * 4 + 3];
      if (!e) continue;
      const f = (1 / 256) * 2 ** (e - 128);
      out[i * 3] = rgbe[i * 4] * f; out[i * 3 + 1] = rgbe[i * 4 + 1] * f; out[i * 3 + 2] = rgbe[i * 4 + 2] * f;
    }
    return out;
  }
  return decodeBytes(planes, LAYERS[layer].channels);
}

// --- Sampling ---------------------------------------------------------------

/**
 * A set of loaded tiles: get(layer, k, tx, tz) → values or undefined.
 * `node(layer, k, i, j, c)` reads one node's channel, undefined where its
 * tile is not loaded.
 */
export function createStore() {
  const tiles = new Map();
  let lastKey = null, lastVal = null;
  const get = (layer, k, tx, tz) => {
    const key = tileKey(layer, k, tx, tz);
    if (key === lastKey) return lastVal;
    lastKey = key; lastVal = tiles.get(key);
    return lastVal;
  };
  return {
    tiles,
    get,
    set(layer, k, tx, tz, values) { tiles.set(tileKey(layer, k, tx, tz), values); lastKey = null; },
    delete(layer, k, tx, tz) { tiles.delete(tileKey(layer, k, tx, tz)); lastKey = null; },
    has(layer, k, tx, tz) { return tiles.has(tileKey(layer, k, tx, tz)); },
    node(layer, k, i, j, c = 0) {
      const t = get(layer, k, floorDiv(i, TILE), floorDiv(j, TILE));
      if (!t) return undefined;
      const ch = LAYERS[layer].channels;
      return t[((j - floorDiv(j, TILE) * TILE) * TILE + (i - floorDiv(i, TILE) * TILE)) * ch + c];
    },
  };
}

/** Catmull-Rom through p0..p3 at t in [0, 1] (between p1 and p2). */
export const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));

/**
 * The value of `layer` (channel c) at level k's surface at (x, z): Catmull-Rom
 * through the nodes for heights, bilinear for the rest; undefined where a
 * node it needs is not in `store`.
 */
export function sampleLevel(store, layer, k, x, z, c = 0) {
  const s = spacing(k), fx = x / s, fz = z / s;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  if (LAYERS[layer].interp === 'cubic') {
    // On a node row or column the cubic needs only that row or column.
    const rows = v === 0 ? [0] : [-1, 0, 1, 2], cols = u === 0 ? [0] : [-1, 0, 1, 2];
    const at = (a, b) => store.node(layer, k, i + a, j + b, c);
    const row = (b) => {
      if (cols.length === 1) return at(0, b);
      const p0 = at(-1, b), p1 = at(0, b), p2 = at(1, b), p3 = at(2, b);
      return p0 === undefined || p1 === undefined || p2 === undefined || p3 === undefined ? undefined : cr(p0, p1, p2, p3, u);
    };
    if (rows.length === 1) return row(0);
    const r0 = row(-1), r1 = row(0), r2 = row(1), r3 = row(2);
    return r0 === undefined || r1 === undefined || r2 === undefined || r3 === undefined ? undefined : cr(r0, r1, r2, r3, v);
  }
  const a = store.node(layer, k, i, j, c);
  if (u === 0 && v === 0) return a;
  const b = store.node(layer, k, i + 1, j, c), d = store.node(layer, k, i, j + 1, c), e = store.node(layer, k, i + 1, j + 1, c);
  if (a === undefined || b === undefined || d === undefined || e === undefined) return undefined;
  return (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v;
}

/**
 * The value a clipmap level of spacing 2^L takes at its node (i, j): the
 * layer's own level L where loaded, else a finer stored level read at the
 * node, else the nearest coarser level interpolated (`levels`: the layer's
 * stored levels, ascending). Undefined where nothing is loaded.
 */
export function fillNode(store, layer, levels, L, i, j, c = 0) {
  const x = i * spacing(L), z = j * spacing(L);
  for (let n = levels.length - 1; n >= 0; n--) {
    const k = levels[n];
    if (k > L) continue;
    const v = store.node(layer, k, i << (L - k), j << (L - k), c);
    if (v !== undefined) return v;
  }
  for (const k of levels) {
    if (k <= L) continue;
    const v = sampleLevel(store, layer, k, x, z, c);
    if (v !== undefined) return v;
  }
  return undefined;
}

/**
 * The ground the player stands on at (x, z): the finest clipmap ring's
 * surface (1 m nodes, `fill(i, j)`), split into triangles along the
 * anti-diagonal of each cell as the GPU draws it.
 */
export function triangleHeight(fill, x, z, s = 1) {
  const fx = x / s, fz = z / s, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  if (u + v <= 1) {
    const a = fill(i, j), b = fill(i + 1, j), d = fill(i, j + 1);
    return a + u * (b - a) + v * (d - a);
  }
  const e = fill(i + 1, j + 1), b = fill(i + 1, j), d = fill(i, j + 1);
  return e + (1 - u) * (d - e) + (1 - v) * (b - e);
}

// --- Clipmap ------------------------------------------------------------------
// Ring L has vertices every 2^L m, RING quads a side, about a centre snapped
// to 2^(L+1) m; ring L > Lmin leaves a hole of RING/2 quads where ring L − 1
// lies. Near its outer edge a ring's vertices morph to the next ring's
// surface (MORPH quads wide), so the two meet without cracks.
export const RING = 160;
export const MORPH = 16;

/** Ring L's centre (m, a multiple of 2^(L+1)) for the clipmap's centre p. */
export const ringCentre = (p, L) => Math.round(p / spacing(L + 1)) * spacing(L + 1);

/** The morph weight of a vertex at Chebyshev distance d (m) from the clipmap's centre, in ring L. */
export function morphWeight(d, L) {
  const t = spacing(L);
  return Math.min(1, Math.max(0, (d / t - (RING / 2 - 1 - MORPH)) / MORPH));
}

// Writes the baked scene as a compact glTF binary:
//
// - Each part is cut into square tiles, one mesh per tile, so the renderer
//   can frustum-cull them and later stages can stream or LOD them.
// - Positions are stored as 16-bit integers on a global grid
//   (KHR_mesh_quantization): a vertex shared by two tiles or two parts lands
//   on the same integer, so seams stay closed. A tile whose range does not
//   fit falls back to floats.
// - Buffers are reordered for locality and compressed with meshopt
//   (EXT_meshopt_compression), losslessly on top of the quantization.
// - Parts with `lod` get simplified index buffers per tile, written as extra
//   nodes that share the tile's vertex buffers; the viewer draws them in
//   place of the tile beyond their distance. Collision and picking keep the
//   full tile.

import { renameSync, writeFileSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMaterialsUnlit, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { SITE } from '../../src/shared/config.js';
import { cellOfTile, FAR } from './far.mjs';

const DEFAULT_TILE = 100; // m

/** Linear reflectance to the sRGB transfer curve (stored 8-bit). */
export const linearToSrgb = (x) => {
  const v = Math.min(1, Math.max(0, x));
  return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
};

/**
 * Packs RGB triples (divided by `scale`, so at most 1) as 8-bit mantissas
 * with a shared exponent: value = m / 256 · 2^(e − 128). The dominant
 * channel keeps 8 bits whatever its size.
 */
export function packRGBE(rgb, scale = 1) {
  const n = rgb.length / 3, out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3] / scale, g = rgb[i * 3 + 1] / scale, b = rgb[i * 3 + 2] / scale;
    const max = Math.max(r, g, b);
    if (!(max > 1e-30)) continue;
    let e = Math.ceil(Math.log2(max));
    if (Math.round((max / 2 ** e) * 256) > 255) e++;
    const k = 256 / 2 ** e;
    out[i * 4] = Math.round(Math.max(0, r) * k);
    out[i * 4 + 1] = Math.round(Math.max(0, g) * k);
    out[i * 4 + 2] = Math.round(Math.max(0, b) * k);
    out[i * 4 + 3] = e + 128;
  }
  return out;
}

/** Inverse of packRGBE for one vertex: [r, g, b] (times `scale`). */
export const unpackRGBE = (a, i, scale = 1) => {
  const f = a[i * 4 + 3] ? (2 ** (a[i * 4 + 3] - 128) / 256) * scale : 0;
  return [a[i * 4] * f, a[i * 4 + 1] * f, a[i * 4 + 2] * f];
};
const DEFAULT_STEP = 0.01; // m, quantization step

/**
 * Splits indexed triangles into tiles by centroid. `attributes` maps names to
 * per-vertex arrays (any typed array, any component count). Returns
 * [{ key, positions (Float32Array), attributes, index }].
 */
export function tileMesh(positions, attributes, index, tile) {
  const groups = new Map();
  for (let t = 0; t < index.length; t += 3) {
    let cx = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += positions[index[t + k] * 3]; cz += positions[index[t + k] * 3 + 2]; }
    const key = `${Math.floor(cx / 3 / tile)},${Math.floor(cz / 3 / tile)}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = []));
    g.push(t);
  }
  const remap = new Int32Array(positions.length / 3).fill(-1);
  const tiles = [];
  for (const [key, tris] of groups) {
    const used = [];
    const idx = new Uint32Array(tris.length * 3);
    tris.forEach((t, j) => {
      for (let k = 0; k < 3; k++) {
        const v = index[t + k];
        if (remap[v] < 0) { remap[v] = used.length; used.push(v); }
        idx[j * 3 + k] = remap[v];
      }
    });
    const vertexCount = positions.length / 3;
    const pick = (src) => {
      const n = src.length / vertexCount;
      const out = new src.constructor(used.length * n);
      used.forEach((v, i) => { for (let k = 0; k < n; k++) out[i * n + k] = src[v * n + k]; });
      return out;
    };
    const tileAttributes = Object.fromEntries(Object.entries(attributes).map(([name, a]) => [name, a.array ? { ...a, array: pick(a.array) } : pick(a)]));
    tiles.push({ key, positions: pick(positions), attributes: tileAttributes, index: idx });
    for (const v of used) remap[v] = -1;
  }
  return tiles;
}

/**
 * Quantizes positions to integers on the global grid `step`, relative to the
 * tile's centre. Returns { array: Int16Array, translation, scale } or null
 * if the tile spans more than 16 bits.
 */
export function quantize(positions, step) {
  const n = positions.length / 3;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const q = new Int32Array(positions.length);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const v = Math.round(positions[i * 3 + k] / step[k]);
      q[i * 3 + k] = v;
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  const origin = [0, 1, 2].map((k) => Math.round((min[k] + max[k]) / 2));
  if ([0, 1, 2].some((k) => max[k] - origin[k] > 32767 || min[k] - origin[k] < -32767)) return null;
  const array = new Int16Array(positions.length);
  for (let i = 0; i < q.length; i++) array[i] = q[i] - origin[i % 3];
  return { array, translation: origin.map((o, k) => o * step[k]), scale: [...step] };
}


/**
 * Reorders a tile's vertices and triangles for the GPU's vertex cache and
 * for compression (in place of gltf-transform's reorder, which would split
 * the vertex buffers a tile shares with its simplified levels).
 */
function reorderTile(t) {
  const index = Uint32Array.from(t.index);
  const [remap, unique] = MeshoptEncoder.reorderMesh(index, true, true);
  // `remap` ends at the last vertex used, which need not be the last one.
  const count = t.positions.length / 3;
  const permute = (src) => {
    const n = src.length / count;
    const out = new src.constructor(unique * n);
    for (let v = 0; v < remap.length; v++) {
      const r = remap[v];
      if (r === 0xffffffff) continue;
      for (let k = 0; k < n; k++) out[r * n + k] = src[v * n + k];
    }
    return out;
  };
  return {
    key: t.key,
    index,
    positions: permute(t.positions),
    attributes: Object.fromEntries(Object.entries(t.attributes).map(([name, a]) => [name, a.array ? { ...a, array: permute(a.array) } : permute(a)])),
  };
}

/**
 * One simplification for close views: `error` metres off the surface at most,
 * with the light held to about `light` × 4 stops (0.01: 3 %) and the albedo
 * to `albedo`. The light counts in stops, so that dark interiors, which the
 * viewer's eye adapts to, keep their gradients as sunlit walls do.
 */
function simplifyNear(t, { error, light, albedo = light * 2 }, lockBorder) {
  const n = t.positions.length / 3, attrs = new Float32Array(n * 6);
  const c = t.attributes.COLOR_0, k = c.length / n, max = c instanceof Uint8Array ? 255 : 65535;
  for (let v = 0; v < n; v++) {
    const d = unpackRGBE(t.attributes._IRRADIANCE, v);
    for (let j = 0; j < 3; j++) { attrs[v * 6 + j] = c[v * k + j] / max; attrs[v * 6 + 3 + j] = Math.log2(d[j] + 0.002) / 4; }
  }
  const w = [1, 1, 1].fill(error / albedo).concat([1, 1, 1].fill(error / light));
  const flags = ['ErrorAbsolute', ...(error > 0.005 ? ['Prune'] : []), ...(lockBorder ? ['LockBorder'] : [])];
  return MeshoptSimplifier.simplifyWithAttributes(t.index, t.positions, 3, attrs, 6, w, null, 0, error, flags)[0];
}

/** A block's mesh (`block`, writeScene): simplified as a level is, its edge kept so that it meets the tiles beside it. */
const blockMesh = (t, error) => (error ? lodLevels(t, [{ far: 1, error, any: true }], !t.attributes.lock, t.attributes.lock ?? null)[0]?.index : null) ?? Uint32Array.from(t.index);

// From this distance on (m) corners may close over a seam (overSeams).
const SEAMS = { far: 40, shadow: 0.15, frame: 0.05, feature: 0.5 };

/**
 * A level whose corners may also close over the seams where vertices are
 * doubled (every edge of a wall has two or three, a shadow chart each), at
 * which the simplifier otherwise stops: a house stays at a thousand triangles
 * however far off. What the seams part goes in as attributes to be kept: the
 * place on the shadow texture (`shadow`: a metre off there counts as so many
 * metres of error), the pattern's frame, and the feature. Within a plane those
 * run evenly and cost nothing; a corner that took another chart's place would
 * be metres off, and is refused.
 */
function overSeams(t, attrs, stride, weights, error, lockBorder, lock) {
  const n = t.positions.length / 3, more = [];
  const uv = t.attributes._SUNUV, P = t.positions;
  if (uv) {
    // Metres a unit of the texture: the middle over the faces that lie on it.
    const r = [];
    for (let i = 0; i < t.index.length; i += 3) {
      const [a, b, c] = [t.index[i], t.index[i + 1], t.index[i + 2]], d = (p, q, k) => P[p * 3 + k] - P[q * 3 + k], u = (p, q, k) => (uv[p * 2 + k] - uv[q * 2 + k]) / 65535;
      const x = d(b, a, 1) * d(c, a, 2) - d(b, a, 2) * d(c, a, 1), y = d(b, a, 2) * d(c, a, 0) - d(b, a, 0) * d(c, a, 2), z = d(b, a, 0) * d(c, a, 1) - d(b, a, 1) * d(c, a, 0);
      const s = Math.abs(u(b, a, 0) * u(c, a, 1) - u(c, a, 0) * u(b, a, 1)), A = Math.hypot(x, y, z);
      if (s > 1e-10 && A > 1e-3) r.push(A / s);
    }
    r.sort((a, b) => a - b);
    more.push({ a: uv, c: 2, k: 1 / 65535, w: SEAMS.shadow * Math.sqrt(r[r.length >> 1] ?? 0) });
  }
  for (const name of ['_FACING', '_SLOPE', '_COVER']) {
    const a = t.attributes[name]?.array ?? t.attributes[name];
    if (a) more.push({ a, c: a.length / n, k: a instanceof Uint8Array ? 1 / 255 : 1 / 65535, w: SEAMS.frame });
  }
  const id = t.attributes._FEATURE?.array ?? t.attributes._FEATURE;
  if (id) more.push({ a: Float32Array.from(id, (v) => (v * 0.618034) % 1), c: 1, k: 1, w: SEAMS.feature });
  const width = stride + more.reduce((s, m) => s + m.c, 0), all = new Float32Array(n * width);
  for (let v = 0; v < n; v++) {
    let o = v * width;
    for (let j = 0; j < stride; j++) all[o++] = attrs[v * stride + j];
    for (const m of more) for (let j = 0; j < m.c; j++) all[o++] = m.a[v * m.c + j] * m.k;
  }
  return MeshoptSimplifier.simplifyWithAttributes(t.index, P, 3, all, width, [...weights, ...more.flatMap((m) => Array(m.c).fill(m.w))], lock, 0, error,
    ['ErrorAbsolute', 'Prune', 'Permissive', ...(lockBorder ? ['LockBorder'] : [])])[0];
}

/** The triangles of a share `keep` of the separate things in a tile (joined by shared corners), the same ones at every share: fewer are a part of more. */
function keepSome(t, keep) {
  const n = t.positions.length / 3, up = Uint32Array.from({ length: n }, (_, i) => i), P = t.positions, at = new Map();
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 500)},${Math.round(P[i * 3 + 1] * 500)},${Math.round(P[i * 3 + 2] * 500)}`, j = at.get(k); if (j === undefined) at.set(k, i); else up[root(i)] = root(j); }
  for (let i = 0; i < t.index.length; i += 3) { up[root(t.index[i])] = root(t.index[i + 1]); up[root(t.index[i + 1])] = root(t.index[i + 2]); }
  // The thing's own number, from where it stands.
  const share = new Map(), of = (r) => { let v = share.get(r); if (v === undefined) { v = Math.abs(Math.sin(P[r * 3] * 127.1 + P[r * 3 + 2] * 311.7) * 43758.5453) % 1; share.set(r, v); } return v; };
  const out = [];
  for (let i = 0; i < t.index.length; i += 3) if (of(root(t.index[i])) < keep) out.push(t.index[i], t.index[i + 1], t.index[i + 2]);
  return Uint32Array.from(out);
}

/**
 * The blocks of parts that make one surface between them (`join`: a
 * village's ground, its open part and its worked one) as one part. Drawn
 * apart, each would have to keep every point of the seam between them; and
 * the ground's steps, before which walls stand, would keep all their edges
 * too. Here corners at one place are one, and all may move but those on the
 * patch's sides (`patch`: a box, or `onRim(x, z)`) and between one block and the next.
 * @param parts writeScene's, with COLOR_0, _IRRADIANCE, _FEATURE and, on soil, _COVER
 */
export function joinBlocks(parts) {
  const A = parts[0], { patch, block: { size } } = A, at = new Map(), pos = [], col = [], irr = [], id = [], cover = [], seen = [], index = [];
  for (const p of parts) {
    const P = p.geometry.attributes.position.array, N = p.geometry.attributes.normal.array, a = p.attributes, get = (k) => a[k]?.array ?? a[k], C = get('COLOR_0'), I = get('_IRRADIANCE'), F = get('_FEATURE'), K = get('_COVER'), map = new Uint32Array(P.length / 3);
    for (let i = 0; i < map.length; i++) {
      const key = `${Math.round(P[i * 3] * 50)},${Math.round(P[i * 3 + 1] * 50)},${Math.round(P[i * 3 + 2] * 50)}`;
      let v = at.get(key);
      if (v === undefined) {
        at.set(key, (v = pos.length / 3));
        pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); irr.push(...I.subarray(i * 4, i * 4 + 4)); id.push(F[i]); seen.push(0); col.push(0, 0, 0, 0);
        cover.push(...(K ? K.subarray(i * 4, i * 4 + 4) : [Math.round(255 * Math.max(0, N[i * 3 + 1])), 0, 128, 0]));
      }
      for (let k = 0; k < 4; k++) col[v * 4 + k] += C[i * 4 + k];
      seen[v]++; map[i] = v;
    }
    for (const i of p.geometry.index.array) index.push(map[i]);
  }
  const n = pos.length / 3, lock = new Uint8Array(n), cell = new Array(n), kept = [];
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i], index[i + 1], index[i + 2]];
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    kept.push(...t);
    const c = [0, 2].map((k) => Math.floor(t.reduce((s, v) => s + pos[v * 3 + k], 0) / 3 / size)).join();
    for (const v of t) if (cell[v] === undefined) cell[v] = c; else if (cell[v] !== c) lock[v] = 1;
  }
  for (let i = 0; i < n; i++) { const x = pos[i * 3], z = pos[i * 3 + 2]; if (patch.onRim ? patch.onRim(x, z) : Math.min(Math.abs(x - patch.x0), Math.abs(x - patch.x1), Math.abs(z - patch.z0), Math.abs(z - patch.z1)) < 0.05) lock[i] = 1; }
  const T = A.attributes.COLOR_0.constructor, geometry = { attributes: { position: { array: Float32Array.from(pos) } }, index: { array: Uint32Array.from(kept) } };
  return { ...A, name: A.join, surface: 'soil', geometry, lock, attributes: { COLOR_0: T.from(col, (v, i) => v / seen[i >> 2]), _IRRADIANCE: Uint8Array.from(irr), _FEATURE: { array: Uint16Array.from(id), normalized: false }, _COVER: Uint8Array.from(cover) } };
}

/**
 * Simplified index buffers for a tile: one per level { far, error } (error in
 * metres), skipped when a level saves less than three tenths of the triangles
 * of the one before. Albedo and irradiance weigh in, so shadow edges and colour
 * boundaries hold. A level with `light` is one for close views (simplifyNear);
 * one with `keep` leaves out things whole (keepSome).
 */
function lodLevels(t, levels, lockBorder, lock = null) {
  const n = t.positions.length / 3;
  const weights = { COLOR_0: 0.3, _IRRADIANCE: 0.15 };
  const names = Object.keys(weights).filter((k) => t.attributes[k]);
  const stride = names.reduce((s, k) => s + (t.attributes[k].array ?? t.attributes[k]).length / n, 0);
  const attrs = new Float32Array(n * stride);
  const w = [];
  let o = 0;
  for (const k of names) {
    const a = t.attributes[k].array ?? t.attributes[k];
    const c = a.length / n;
    const scale = a instanceof Uint16Array ? 1 / 65535 : a instanceof Uint8Array ? 1 / 255 : 1;
    // Shared-exponent light is compared decoded (A then carries nothing).
    const rgbe = k === '_IRRADIANCE' && a instanceof Uint8Array;
    for (let v = 0; v < n; v++) {
      if (rgbe) { const d = unpackRGBE(a, v); for (let j = 0; j < 3; j++) attrs[v * stride + o + j] = d[j]; continue; }
      for (let j = 0; j < c; j++) attrs[v * stride + o + j] = a[v * c + j] * scale;
    }
    for (let j = 0; j < c; j++) w.push(weights[k]);
    o += c;
  }
  const out = [];
  let last = t.index.length;
  for (const level of levels) {
    const { far, error } = level;
    if (far === 0) continue; // the tile itself (writeScene)
    if (level.keep) {
      // Many small things, each a few triangles: a share of them stays.
      const index = keepSome(t, level.keep);
      if (index.length && index.length <= last * 0.8) { out.push({ far, index }); last = index.length; }
      continue;
    }
    const flags = ['ErrorAbsolute', 'Prune', ...(lockBorder ? ['LockBorder'] : []), ...(level.permissive ? ['Permissive'] : [])];
    let index = level.light ? simplifyNear(t, level, lockBorder)
      : MeshoptSimplifier.simplifyWithAttributes(t.index, t.positions, 3, attrs, stride, w, lock, 0, error, flags)[0];
    if (!level.light && !level.permissive && far >= SEAMS.far) {
      const over = overSeams(t, attrs, stride, w, error, lockBorder, lock);
      if (over.length < index.length) index = over;
    }
    if ((index.length > last * 0.7 && !level.any) || index.length === 0) continue;
    out.push({ far, index });
    last = index.length;
  }
  return out;
}

/**
 * @param parts [{ name, label, article, geometry, collide, evidence, attributes, sunMap?, tile?, step? }]
 *   label, article: what the viewer names the part and the encyclopedia
 *   article (slug) it links to.
 *   attributes: glTF attribute name -> Uint16Array or Uint8Array (stored normalized; the
 *   component count follows from the length), e.g. COLOR_0 (albedo, VEC4)
 *   and _IRRADIANCE (VEC4), or -> { array, normalized: false } for integers
 *   such as _FEATURE (index into the scene's feature table).
 *   surface: a surface pattern the viewer's shader draws ('plaster', 'thatch').
 *   decal: drawn a little nearer the camera (a strip draped on the terrain).
 *   sunMap: { png, bounds: [x0, z0, width, height] } — a top-down shadow
 *   texture, attached as the part's material texture.
 *   step: quantization step [x, y, z] in metres; parts that meet at seams
 *   must use the same step.
 *   lod: [{ far, error }] simplified levels, drawn beyond `far` metres from
 *   the tile's bounds; error is the simplifier's bound in metres. With
 *   `light`, a level for close views (simplifyNear); one at far 0 replaces
 *   the tile's own mesh, whose unused vertices go. With `permissive`, corners
 *   may close over a seam between two colours (tools/bake/far.mjs).
 *   block: { size, far, error, lod?, step?, own? } — besides its tiles, the part once more in
 *   blocks of `size` metres (a multiple of the tile), one mesh each, which the
 *   viewer draws in place of the block's tiles beyond `far`: fewer draws.
 *   join: parts of the same name here have their blocks in one (joinBlocks).
 *   With `own` they are left out here, and come with `only: group`, where the
 *   part is given again for them alone (the file of the far shapes).
 *   far: the far shapes (farOf) that stand in for the part's tiles in the same way.
 *   lock: 1 for vertices the simplified levels may not move. Each tile's extras name what stands
 *   in for it (`cell`), and that names itself (`stands`).
 */
export async function writeScene(file, parts, extras) {
  // file: path of the .glb to write.
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  const doc = new Document();
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const unlit = doc.createExtension(KHRMaterialsUnlit).setRequired(true);
  const buffer = doc.createBuffer();
  const material = doc.createMaterial('baked')
    .setExtension('KHR_materials_unlit', unlit.createUnlit())
    .setBaseColorFactor([1, 1, 1, 1]);
  const scene = doc.createScene(SITE.id);
  const stats = { tiles: 0, floatTiles: 0, triangles: 0, lodTriangles: 0 };

  const TYPES = { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' };
  for (const part of parts) {
    const g = part.geometry;
    let partMaterial = material;
    if (part.sunMap) {
      const texture = doc.createTexture(`${part.name}-sun`).setImage(part.sunMap.png).setMimeType('image/png');
      partMaterial = doc.createMaterial(`baked-${part.name}`)
        .setExtension('KHR_materials_unlit', unlit.createUnlit())
        .setBaseColorTexture(texture);
    }
    const step = part.step ?? [DEFAULT_STEP, DEFAULT_STEP, DEFAULT_STEP];
    const size = part.tile ?? DEFAULT_TILE, { block = null, far = null } = part, ownCell = block ? `${part.only ?? extras.group}/${part.join ?? part.name}` : far, cell = block?.size ?? (far ? FAR.cell : null);
    const tiles = part.only ? [] : tileMesh(g.attributes.position.array, part.lock ? { ...part.attributes, lock: part.lock } : part.attributes, g.index.array, size);
    if (block && !block.own === !part.only) tiles.push(...tileMesh(g.attributes.position.array, part.join ? { ...part.attributes, lock: part.lock } : part.attributes, g.index.array, block.size).map((t) => ({ ...t, block })));
    for (const raw of tiles) {
      // The tile's own mesh, less what no one can see (far 0). Where little
      // would be left, its things are no larger than the error: they stay whole.
      const base = part.lod?.find((l) => l.far === 0), whole = Uint32Array.from(raw.index);
      const less = raw.block ? blockMesh(raw, raw.block.error) : base ? simplifyNear({ ...raw, index: whole }, base, part.collide === 'ground') : whole;
      const t = reorderTile({ ...raw, index: !raw.block && less.length < whole.length / 4 ? whole : less });
      const lock = t.attributes.lock ?? null;
      delete t.attributes.lock;
      const extras = {
        collide: part.collide && !raw.block ? part.collide : false, part: part.name, tile: t.key, label: part.label ?? part.name, article: part.article ?? null,
        evidence: part.evidence ?? null, sunMap: part.sunMap?.bounds ?? null, sunTexel: part.sunMap?.texel ?? null, surface: part.surface ?? null,
        ...(part.decal ? { decal: true } : {}),
        ...(raw.block ? { tile: `block ${t.key}`, far: raw.block.far, stands: `${ownCell}/${t.key}` } : cell ? { cell: `${ownCell}/${cellOfTile(t.key, size, cell)}` } : {}),
        ...(part.extras ?? {}),
      };
      const node = doc.createNode(`${part.name}:${extras.tile}`).setExtras(extras);
      const grid = raw.block?.step ?? step, q = quantize(t.positions, grid);
      const position = doc.createAccessor().setType('VEC3').setBuffer(buffer);
      if (q) {
        position.setArray(q.array);
        node.setTranslation(q.translation).setScale(q.scale);
      } else {
        position.setArray(t.positions);
        stats.floatTiles++;
      }
      const vertexCount = t.positions.length / 3;
      const prim = doc.createPrimitive()
        .setMaterial(partMaterial)
        .setAttribute('POSITION', position);
      for (const [name, a] of Object.entries(t.attributes)) {
        const { array, normalized = true } = a.array ? a : { array: a };
        const type = TYPES[array.length / vertexCount];
        prim.setAttribute(name, doc.createAccessor().setType(type).setBuffer(buffer).setArray(array).setNormalized(normalized));
      }
      const indices = (index) => doc.createAccessor().setType('SCALAR').setBuffer(buffer)
        .setArray(vertexCount <= 65535 ? Uint16Array.from(index) : index);
      prim.setIndices(indices(t.index));
      node.setMesh(doc.createMesh(node.getName()).addPrimitive(prim));
      scene.addChild(node);
      stats.tiles++;
      stats.triangles += t.index.length / 3;
      // Simplified levels share the tile's vertex buffers.
      const lod = raw.block ? raw.block.lod : part.lod, levels = lod ? lodLevels(t, lod, raw.block ? !lock : part.collide === 'ground', lock) : [];
      levels.forEach(({ far, index }, i) => {
        const lodNode = doc.createNode(`${part.name}:${extras.tile}:lod${i + 1}`)
          .setExtras({ ...extras, collide: false, lod: i + 1, far });
        if (q) lodNode.setTranslation(q.translation).setScale(q.scale);
        const lodPrim = doc.createPrimitive().setMaterial(partMaterial);
        for (const name of prim.listSemantics()) lodPrim.setAttribute(name, prim.getAttribute(name));
        lodPrim.setIndices(indices(index));
        lodNode.setMesh(doc.createMesh(lodNode.getName()).addPrimitive(lodPrim));
        scene.addChild(lodNode);
        stats.lodTriangles += index.length / 3;
      });
    }
  }
  scene.setExtras(extras);
  const bytes = await new NodeIO()
    .registerExtensions([KHRMaterialsUnlit, KHRMeshQuantization, EXTMeshoptCompression])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
    .writeBinary(doc);
  // Write beside the target and rename, so a failed bake never leaves a
  // half-written scene behind.
  writeFileSync(`${file}.tmp`, bytes);
  renameSync(`${file}.tmp`, file);
  return stats;
}

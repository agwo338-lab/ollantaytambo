// The Inca Trail where the ground is drawn at 30 or 45 m (Machu Picchu's
// coarse terrain, the Urubamba corridor): too coarse for a bench, a wall or
// a step, so only the road's line, width and surface are shown. It is a
// strip draped on the terrain's own triangles: a tread of the road's width
// in its paving or earth, and a verge each side whose colour fades into the
// ground's (ROADS.verge), so that from the air it reads as a worn thread
// along the slope and close to it as a path in the grass, never as a band
// laid on top.
//
// Heights are the terrain's triangles' (the grid's heightAt, which follows
// the mesh's diagonals) at every vertex, and the centreline takes a vertex
// wherever it crosses a grid line or diagonal, so the strip follows each
// facet. Its light is the terrain's own, interpolated with the same
// barycentric weights (tools/bake.mjs, copyLight with weights): the strip
// is not traced and is not in the traced scene (`decal`), so adding it
// changes no other part's light and costs no trace. The viewer draws decal
// parts a little nearer the camera than they are (src/render/bakedMaterial.js,
// DECAL), so the strip stays on top where the terrain's simplified levels
// lie a few metres off the full mesh, and widens it where it would be
// narrower than about a pixel and a half, so that far off it stays a thread
// rather than breaking into dashes.
//
// In cloud forest the elevation model is the canopy's top, not the ground
// (research/empire/2026-12-10-urubamba-slopes-surface.md): the strip is
// drawn on the canopy there, as the gap the cleared road leaves in it, its
// colour mostly the forest's.

import * as THREE from 'three';

// Its simplified levels: about 0.4 of a pixel off the line and the ground (720 lines). `frame`: the
// offset across is kept, by which the viewer widens it (tools/bake/export.mjs, overSeams).
export const STRIP_LOD = [{ far: 500, error: 0.4, frame: 6 }, { far: 1300, error: 1, frame: 8 }, { far: 3500, error: 2.6, frame: 12 }, { far: 9000, error: 6, frame: 20 }];

const lerp3 = (a, b, t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);

/** Resamples a polyline ({x, z}) about every `step` m, and smooths it (ends held). */
function resample(points, step, passes = 2) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(l / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  let q = out;
  for (let p = 0; p < passes; p++) {
    q = q.map((v, i) => (i === 0 || i === q.length - 1 ? v : { x: (q[i - 1].x + 2 * v.x + q[i + 1].x) / 4, z: (q[i - 1].z + 2 * v.z + q[i + 1].z) / 4 }));
  }
  return q;
}

/**
 * Adds the points where the segment a-b crosses the grid's lines (x and z
 * every `s` from x0, z0) and diagonals (x + z constant), in order.
 */
function crossings(a, b, grid) {
  const { x0, z0, s } = grid;
  const ts = [];
  const along = (f) => { // f(p) = value whose integer crossings are wanted
    const fa = f(a), fb = f(b);
    if (fa === fb) return;
    const lo = Math.min(fa, fb), hi = Math.max(fa, fb);
    for (let k = Math.ceil(lo + 1e-9); k < hi - 1e-9; k++) ts.push((k - fa) / (fb - fa));
  };
  along((p) => (p.x - x0) / s);
  along((p) => (p.z - z0) / s);
  along((p) => (p.x - x0) / s + (p.z - z0) / s);
  return ts.sort((u, v) => u - v).map((t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }));
}

/**
 * @param lines [{ points: [{x, z}], hw (m, half the tread), verge (m), tread: RGB albedo, entry (feature entry) }]
 * @param grid { x0, z0, s, heightAt(x, z), locate(x, z) -> { ids: [3], w: [3], y? } | null (null: no ground of
 *   this part; y: the height where it is not the grid's) }
 * @param vertexAlbedo, vertexNormal (Float32Array, per vertex of the light's part)
 * @param canopy (x, z) -> 0..1, how far the ground there is the forest's canopy
 * @param lift m above the facets
 * @param step m between cross-sections (besides the grid crossings), a line's own  before it
 * @returns { geometry, albedo, features, copyLight: { index, weight } } or null if nothing lies on the grid
 */
export function drape({ lines, grid, vertexAlbedo, vertexNormal, canopy = () => 0, lift = 0.05, step = 4 }) {
  const pos = [], nor = [], alb = [], ids = [], index = [], cIndex = [], cWeight = [], acr = [];
  const keys = [];
  const keyId = new Map();
  const idOf = (e) => { if (!keyId.has(e.key)) { keyId.set(e.key, keys.length); keys.push(e); } return keyId.get(e.key); };
  let strips = 0;
  for (const line of lines) {
    const id = idOf(line.entry);
    const base = resample(line.points, line.step ?? step);
    // The centreline with every crossing of the grid's edges.
    const pts = [base[0]];
    for (let i = 1; i < base.length; i++) { pts.push(...crossings(base[i - 1], base[i], grid)); pts.push(base[i]); }
    // Offsets across, left to right, and how much of the tread's colour each takes.
    const w = line.hw + line.verge;
    const across = [[-w, 0], [-line.hw, 0.85], [0, 1], [line.hw, 0.85], [w, 0]];
    let prev = null; // vertex indices of the last cross-section, or null after a gap
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const dl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = -(b.z - a.z) / dl, nz = (b.x - a.x) / dl;
      const p = pts[i];
      const section = [];
      for (const [o, t] of across) {
        const x = p.x + nx * o, z = p.z + nz * o;
        const L = grid.locate(x, z);
        if (!L) { section.length = 0; break; }
        const ground = [0, 0, 0], n = [0, 0, 0];
        for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { ground[c] += L.w[k] * vertexAlbedo[L.ids[k] * 3 + c]; n[c] += L.w[k] * vertexNormal[L.ids[k] * 3 + c]; }
        const nl = Math.hypot(...n) || 1;
        // In forest the strip is mostly the canopy's colour: the gap a cleared road leaves.
        const k = t * (1 - 0.55 * canopy(x, z));
        section.push({ x, y: (L.y ?? grid.heightAt(x, z)) + lift, z, n: n.map((c) => c / nl), a: lerp3(ground, line.tread, k), L, ac: [nx * o / w, nz * o / w] });
      }
      if (section.length !== across.length) { prev = null; continue; }
      const cur = section.map((v) => {
        pos.push(v.x, v.y, v.z); nor.push(...v.n); alb.push(...v.a); ids.push(id); acr.push(...v.ac);
        cIndex.push(...v.L.ids); cWeight.push(...v.L.w);
        return pos.length / 3 - 1;
      });
      if (prev) {
        for (let j = 0; j + 1 < cur.length; j++) index.push(prev[j], prev[j + 1], cur[j], cur[j], prev[j + 1], cur[j + 1]);
      } else strips++;
      prev = cur;
    }
  }
  if (!index.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  // Triangles wound so that they face up.
  const P = g.attributes.position.array, I = g.index.array;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const ny = (P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]);
    if (ny < 0) { const s = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = s; }
  }
  return {
    geometry: g, albedo: new Float32Array(alb), features: { keys, ids: Uint16Array.from(ids) },
    copyLight: { index: Uint32Array.from(cIndex), weight: Float32Array.from(cWeight) }, strips,
    // Each vertex's offset from the centreline over the strip's half width
    // (hw + verge), as a vector: the viewer widens the strip along it far
    // off (src/render/bakedMaterial.js, DECAL).
    across: Float32Array.from(acr),
  };
}

/**
 * locate() for a grid of n columns drawn as tools/bake/parts/terrain.mjs and
 * tools/bake/corridor.mjs draw theirs (triangles (c, r)(c, r+1)(c+1, r) and
 * (c+1, r)(c, r+1)(c+1, r+1)), the vertex of (c, r) being vertexOf(c, r)
 * (negative where the part has none).
 */
export function gridLocator(hf, vertexOf) {
  return (x, z) => {
    const { col: c, row: r, u, v } = hf.cell(x, z);
    const tri = u + v <= 1
      ? [[c, r, 1 - u - v], [c + 1, r, u], [c, r + 1, v]]
      : [[c + 1, r + 1, u + v - 1], [c, r + 1, 1 - u], [c + 1, r, 1 - v]];
    const ids = tri.map(([cc, rr]) => vertexOf(cc, rr));
    if (ids.some((i) => i < 0)) return null;
    return { ids, w: tri.map((t) => Math.max(0, t[2])) };
  };
}

// A ground patch for built works on a hillside (the Pumatallis terraces, the
// storehouse platforms on Pinkuylluna): the near terrain's cells within
// `margin` of the works are cut out (`holes`, ./parts/terrain.mjs) and
// replaced by a finer grid that takes the designed levels where the works
// define them, banks from them towards the hillside, and meets the near
// mesh at its border in height and normal (a skirt hides cracks).
//
// A step between designed levels smears over one grid diagonal, so steps
// must lie inside walls at least two grid steps thick.

import * as THREE from 'three';
import { inRing, ringDistance } from './features.mjs';
import { nearNormalAt } from './parts/temple.mjs';
import { NEAR, nearHeightAt } from './parts/terrain.mjs';

const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * rings: [[{x, z}]] outlines of the works (scene x/z).
 * designed(x, z): { y, ... } the designed level, or null (hillside).
 * natural(x, z): the hillside the banks run out to (default: the terrain's ground).
 * rough(x, z, L): offset added to a designed level (default 0).
 * colour(x, z, L, w): { albedo: [r, g, b], id } where w (0..1) is the blend
 *   from the near mesh at the border to the patch inside.
 * skip(x, z): true for cells another mesh covers (left out of the patch).
 * rim(x, z): { height, normal } of the mesh the border meets there, where
 *   that is not the near terrain (default: the near terrain everywhere).
 * reach(x, z, cut): how far a bank runs out from the designed ground, or
 *   null for the default (about 40°, at most 10 m).
 * relax: smoothing passes over the banks (default 4).
 * Returns { holes, geometry, albedo, ids }.
 */
export function groundPatch({ terrain, rings, margin = 8, step = 0.5, edge = 6, designed, natural = null, rough = () => 0, colour, skip = null, rim = null, reach: reachAt = null, relax = 4 }) {
  const N = natural ?? ((x, z) => terrain.ground.heightAt(x, z));
  // skip(x, z): cells left to another mesh. rim(x, z): where the patch's
  // border meets a mesh other than the near terrain, { height, normal } of
  // that mesh there, or null.
  const cellIn = (x, z) => !skip?.(x, z) && rings.some((r) => inRing(r, x, z) || ringDistance(r, x, z) < margin);
  const bx = rings.flat().map((q) => q.x), bz = rings.flat().map((q) => q.z);
  const snap = (v, o, up) => o + (up ? Math.ceil((v - o) / NEAR.step) : Math.floor((v - o) / NEAR.step)) * NEAR.step;
  const BOX = { x0: snap(Math.min(...bx) - margin, NEAR.x0, false), x1: snap(Math.max(...bx) + margin, NEAR.x0, true),
    z0: snap(Math.min(...bz) - margin, NEAR.z0, false), z1: snap(Math.max(...bz) + margin, NEAR.z0, true) };
  const ncx = Math.round((BOX.x1 - BOX.x0) / NEAR.step), ncz = Math.round((BOX.z1 - BOX.z0) / NEAR.step);
  const mask = new Uint8Array(ncx * ncz);
  for (let r = 0; r < ncz; r++) for (let c = 0; c < ncx; c++) mask[r * ncx + c] = cellIn(BOX.x0 + (c + 0.5) * NEAR.step, BOX.z0 + (r + 0.5) * NEAR.step) ? 1 : 0;
  // Holes for the near mesh: runs of cells per row.
  const holes = [];
  for (let r = 0; r < ncz; r++) {
    for (let c = 0; c < ncx;) {
      if (!mask[r * ncx + c]) { c++; continue; }
      let e = c;
      while (e < ncx && mask[r * ncx + e]) e++;
      holes.push({ x0: BOX.x0 + c * NEAR.step, x1: BOX.x0 + e * NEAR.step, z0: BOX.z0 + r * NEAR.step, z1: BOX.z0 + (r + 1) * NEAR.step });
      c = e;
    }
  }
  const sub = Math.round(NEAR.step / step);
  const nx = ncx * sub + 1, nz = ncz * sub + 1;
  const cellOf = (i, j) => { const c = Math.floor(i / sub), r = Math.floor(j / sub); return c >= 0 && r >= 0 && c < ncx && r < ncz && mask[r * ncx + c]; };
  // A vertex is used if any cell round it is in the mask; it lies on the
  // patch's border if any is not.
  const used = new Uint8Array(nx * nz), border = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const cs = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].map(([a, b]) => cellOf(a, b));
      if (cs.some(Boolean)) used[j * nx + i] = 1;
      if (cs.some(Boolean) && !cs.every(Boolean)) border[j * nx + i] = 1;
    }
  }
  // Distance (m) to the border and to the designed ground, by chamfer passes.
  const chamfer = (src, carry = null) => {
    const d = new Float32Array(nx * nz).fill(1e9);
    for (let k = 0; k < d.length; k++) if (src(k)) d[k] = 0;
    const D = step, Dd = step * Math.SQRT2;
    const pass = (j0, j1, dj, i0, i1, di) => {
      for (let j = j0; j !== j1; j += dj) {
        for (let i = i0; i !== i1; i += di) {
          const k = j * nx + i;
          for (const [a, b, w] of [[-di, 0, D], [0, -dj, D], [-di, -dj, Dd], [di, -dj, Dd]]) {
            const ii = i + a, jj = j + b;
            if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
            const q = jj * nx + ii;
            if (d[q] + w < d[k]) { d[k] = d[q] + w; if (carry) carry[k] = carry[q]; }
          }
        }
      }
    };
    pass(0, nz, 1, 0, nx, 1); pass(nz - 1, -1, -1, nx - 1, -1, -1);
    return d;
  };
  const edgeD = chamfer((k) => border[k] || !used[k]);
  const X = (i) => (i === nx - 1 ? BOX.x1 : BOX.x0 + i * step), Z = (j) => (j === nz - 1 ? BOX.z1 : BOX.z0 + j * step);
  // Designed levels at every used vertex.
  const lv = new Float32Array(nx * nz).fill(NaN);
  const info = new Array(nx * nz).fill(null);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (!used[k]) continue;
      const L = designed(X(i), Z(j));
      if (L) { lv[k] = L.y; info[k] = L; }
    }
  }
  // Banks: off the designed ground, the hillside turns towards the nearest
  // designed level over a distance that keeps the bank at about 40°.
  const near = new Float32Array(lv);
  const bankD = chamfer((k) => !Number.isNaN(lv[k]), near);
  const H = new Float32Array(nx * nz), bank = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (!used[k]) continue;
      const x = X(i), z = Z(j);
      const nat = N(x, z);
      if (!Number.isNaN(lv[k])) { H[k] = lv[k] + rough(x, z, info[k]); continue; }
      const t = near[k], dist = bankD[k];
      const reach = reachAt?.(x, z, t - nat) ?? Math.min(10, Math.max(2, Math.abs(t - nat) * 1.2));
      H[k] = Number.isNaN(t) ? nat : lerp(t, nat, smooth(dist / reach));
      bank[k] = !Number.isNaN(t) && dist < reach + step ? 1 : 0;
    }
  }
  // The chamfer distance steps from cell to cell, which on a steep bank shows
  // as stripes down it: the banks are relaxed a few times (designed ground and
  // the open hillside stay as they are).
  for (let it = 0; it < relax; it++) {
    const prev = H.slice();
    for (let j = 1; j < nz - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i;
        if (!bank[k]) continue;
        let s = 0, n = 0;
        for (const q of [k - 1, k + 1, k - nx, k + nx]) if (used[q]) { s += prev[q]; n++; }
        if (n) H[k] = 0.5 * prev[k] + (0.5 * s) / n;
      }
    }
  }
  const pos = [], alb = [], ids = [], index = new Int32Array(nx * nz).fill(-1);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (!used[k]) continue;
      const x = X(i), z = Z(j);
      let h = H[k];
      const w = smooth(edgeD[k] / edge);
      if (w < 1) h = lerp(rim?.(x, z)?.height ?? nearHeightAt(x, z), h, w);
      index[k] = pos.length / 3;
      pos.push(x, h, z);
      const c = colour(x, z, info[k], w);
      alb.push(...c.albedo);
      ids.push(c.id);
    }
  }
  const tri = [];
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      if (!cellOf(i, j)) continue;
      const a = index[j * nx + i], b = index[j * nx + i + 1], c = index[(j + 1) * nx + i], d = index[(j + 1) * nx + i + 1];
      tri.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(tri), 1));
  g.computeVertexNormals();
  // Towards the border the normals turn into the near mesh's.
  const p = g.attributes.position.array, nor = g.attributes.normal.array;
  for (let k = 0; k < nx * nz; k++) {
    if (!used[k]) continue;
    const w = smooth(edgeD[k] / edge);
    if (w >= 1) continue;
    const q = index[k], m = rim?.(p[q * 3], p[q * 3 + 2])?.normal ?? nearNormalAt(terrain, p[q * 3], p[q * 3 + 2]);
    const n = [0, 1, 2].map((c) => lerp(m[c], nor[q * 3 + c], w));
    const l = Math.hypot(...n);
    nor.set(n.map((c) => c / l), q * 3);
  }
  return { holes, ...skirtBorder(g, new Float32Array(alb), Uint16Array.from(ids), (x, z) => rim?.(x, z)?.height ?? nearHeightAt(x, z)) };
}

/**
 * Adds a 0.5 m skirt below the border edges of an indexed mesh (edges used
 * by one triangle), and an underlay reaching 0.3 m out from them just below
 * the neighbouring mesh (`below(x, z)`, its height). The patch's 0.5 m
 * border meets coarser meshes in T-junctions, which leave pixel cracks: the
 * skirt fills them seen from outside, the underlay seen from the patch.
 */
function skirtBorder(g, alb, ids, below) {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array, index = Array.from(g.index.array);
  const count = new Map();
  const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const k = key(index[t + e], index[t + (e + 1) % 3]);
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  }
  const edges = [];
  const outward = new Map(); // border vertex -> summed outward direction (x, z)
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = index[t + e], b = index[t + (e + 1) % 3], c = index[t + (e + 2) % 3];
      if (count.get(key(a, b)) !== 1) continue;
      edges.push([a, b]); // in the triangle's winding
      const ex = pos[b * 3] - pos[a * 3], ez = pos[b * 3 + 2] - pos[a * 3 + 2], l = Math.hypot(ex, ez) || 1;
      let ox = -ez / l, oz = ex / l;
      if (ox * (pos[c * 3] - pos[a * 3]) + oz * (pos[c * 3 + 2] - pos[a * 3 + 2]) > 0) { ox = -ox; oz = -oz; }
      for (const v of [a, b]) { const o = outward.get(v) ?? [0, 0]; o[0] += ox; o[1] += oz; outward.set(v, o); }
    }
  }
  const n0 = pos.length / 3;
  const extra = new Map();
  const P2 = Array.from(pos), N2 = Array.from(nor), A2 = Array.from(alb), I2 = Array.from(ids);
  const low = (v) => {
    if (!extra.has(v)) {
      extra.set(v, n0 + extra.size);
      P2.push(pos[v * 3], pos[v * 3 + 1] - 0.5, pos[v * 3 + 2]); N2.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
      A2.push(alb[v * 3], alb[v * 3 + 1], alb[v * 3 + 2]); I2.push(ids[v]);
    }
    return extra.get(v);
  };
  const under = new Map();
  const out = (v) => {
    if (!under.has(v)) {
      under.set(v, n0 + extra.size + under.size);
      const o = outward.get(v), l = Math.hypot(o[0], o[1]) || 1;
      const x = pos[v * 3] + (o[0] / l) * 0.3, z = pos[v * 3 + 2] + (o[1] / l) * 0.3;
      P2.push(x, Math.min(pos[v * 3 + 1], below(x, z)) - 0.03, z); N2.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
      A2.push(alb[v * 3], alb[v * 3 + 1], alb[v * 3 + 2]); I2.push(ids[v]);
    }
    return under.get(v);
  };
  for (const [a, b] of edges) { const la = low(a), lb = low(b); index.push(b, a, la, b, la, lb); }
  // The skirt's vertices come first, so the underlay's are numbered after them all.
  for (const [a, b] of edges) { const oa = out(a), ob = out(b); index.push(b, a, oa, b, oa, ob); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P2), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N2), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  return { geometry: geo, albedo: new Float32Array(A2), ids: Uint16Array.from(I2) };
}

// The frame of the masonry pattern on walls (patterns terrace, house and
// fitted; src/render/bakedMaterial.js), written per vertex in the place of the
// facing direction those faces do not need. Each wall face is unrolled: s runs
// along it through bends and from piece to piece (so the stones neither jump
// nor shear where it turns a few degrees), v is the height above its foot, and
// at a free outer corner the distance to it, along which the corner stones are
// laid. A face stops being the same wall where it turns more than SHARP.
//
// Per vertex, VEC4 uint16: s / S_UNIT (from an offset of the wall's own),
// v in cm (under 327 m: a wall that climbs with a stair is one face), or, where
// data/sites/<site>/masonry.json has fitted blocks at its foot, FIT + v + 1600 k,
// which reach k / 4 m up (at most 5 m; v at most 16 m); the distances to the
// corner at the wall's start and end (/ S_UNIT; far where there is none).

import { existsSync, readFileSync } from 'node:fs';
import { FIT, S_UNIT } from '../../src/shared/masonry.js';

export const MASONRY_PATTERNS = ['terrace', 'house', 'fitted'];
const SHARP = Math.cos((35 * Math.PI) / 180);
const CORNER = Math.cos((50 * Math.PI) / 180);
const DEPTH = 0.6; // m the other face must run back behind this one
const LEVEL = 0.7; // |n.y| above which a face takes plan coordinates, as the shader

/** The site's areas of fitted masonry: [{ ring: [[x, z]], top (m a.s.l.), evidence, source, ref }]. */
export function masonryAreas(site) {
  const file = `data/sites/${site}/masonry.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).areas : [];
}

const inRing = (ring, x, z) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};

/**
 * @param geometry indexed, with normals
 * @param isMasonry (vertex index) => whether its feature is drawn as masonry
 * @param isStep (vertex index) => whether its feature is drawn as stair steps
 * @param facing Uint16Array(n × 2): the facing direction of the other vertices
 * @returns Uint16Array(n × 4)
 */
export function wallCoords(geometry, isMasonry, facing, areas = [], isStep = () => false) {
  const pos = geometry.attributes.position.array, nor = geometry.attributes.normal.array, index = geometry.index.array;
  const n = pos.length / 3, tris = index.length / 3;
  const out = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) { out[i * 4] = facing[i * 2]; out[i * 4 + 1] = facing[i * 2 + 1]; }

  // Vertices at one place (to 1 cm) are one point of the wall.
  const ids = new Map(), weld = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[i * 3] * 100)},${Math.round(pos[i * 3 + 1] * 100)},${Math.round(pos[i * 3 + 2] * 100)}`;
    let w = ids.get(k);
    if (w === undefined) ids.set(k, (w = ids.size));
    weld[i] = w;
  }
  // Upright masonry triangles, their horizontal outward directions and the triangles at each point.
  const dir = new Float32Array(tris * 2), use = new Uint8Array(tris), at = new Map();
  for (let t = 0; t < tris; t++) {
    const a = index[t * 3], b = index[t * 3 + 1], c = index[t * 3 + 2];
    if (!isMasonry(a)) continue;
    const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), v = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]);
    const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    const l = Math.hypot(nx, ny, nz), h = Math.hypot(nx, nz);
    if (l < 1e-8 || Math.abs(ny / l) > LEVEL) continue;
    // Outward as the vertex normals say (the winding may be either).
    const sg = nx * nor[a * 3] + ny * nor[a * 3 + 1] + nz * nor[a * 3 + 2] < 0 ? -1 : 1;
    dir[t * 2] = (sg * nx) / h; dir[t * 2 + 1] = (sg * nz) / h;
    use[t] = 1;
    for (const q of [a, b, c]) {
      let list = at.get(weld[q]);
      if (!list) at.set(weld[q], (list = []));
      list.push(t);
    }
  }

  // Unroll each wall from a triangle of it.
  const patchOf = new Int32Array(tris).fill(-1);
  const patches = [];
  for (let seed = 0; seed < tris; seed++) {
    if (!use[seed] || patchOf[seed] >= 0) continue;
    const id = patches.length, s = new Map(), list = [seed];
    patchOf[seed] = id;
    for (let h = 0; h < list.length; h++) {
      const t = list[h], tx = -dir[t * 2 + 1], tz = dir[t * 2];
      const v = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]];
      const known = v.find((q) => s.has(weld[q])) ?? v[0];
      if (!s.has(weld[known])) s.set(weld[known], pos[known * 3] * tx + pos[known * 3 + 2] * tz);
      for (const q of v) {
        if (!s.has(weld[q])) s.set(weld[q], s.get(weld[known]) + (pos[q * 3] - pos[known * 3]) * tx + (pos[q * 3 + 2] - pos[known * 3 + 2]) * tz);
        for (const o of at.get(weld[q])) {
          if (patchOf[o] >= 0 || dir[t * 2] * dir[o * 2] + dir[t * 2 + 1] * dir[o * 2 + 1] < SHARP) continue;
          patchOf[o] = id;
          list.push(o);
        }
      }
    }
    patches.push({ s, list });
  }

  // Whether a wall turns back far enough behind a point for a corner: a jog or
  // a set-back of a few decimetres takes no corner stones.
  const reaches = (other, q, mx, mz) => {
    for (const t of patches[other].list) {
      for (let k = 0; k < 3; k++) {
        const r = index[t * 3 + k], dx = pos[r * 3] - pos[q * 3], dz = pos[r * 3 + 2] - pos[q * 3 + 2];
        if (dx * mx + dz * mz < -DEPTH && dx * dx + dz * dz < 9) return true;
      }
    }
    return false;
  };

  patches.forEach((P, id) => {
    let s0 = Infinity, s1 = -Infinity, y0 = Infinity, nx = 0, nz = 0, cx = 0, cz = 0;
    const verts = new Set();
    for (const t of P.list) for (let k = 0; k < 3; k++) verts.add(index[t * 3 + k]);
    for (const q of verts) {
      const s = P.s.get(weld[q]);
      s0 = Math.min(s0, s); s1 = Math.max(s1, s); y0 = Math.min(y0, pos[q * 3 + 1]);
      cx += pos[q * 3]; cz += pos[q * 3 + 2];
    }
    cx /= verts.size; cz /= verts.size;
    for (const t of P.list) { nx += dir[t * 2]; nz += dir[t * 2 + 1]; }
    // Whether the wall's end at `end` is an outer corner: another face turns
    // sharply away behind this one there.
    const corner = (end) => {
      if (s1 - s0 < 1.5) return false;
      for (const q of verts) {
        if (Math.abs(P.s.get(weld[q]) - end) > 0.03) continue;
        for (const o of at.get(weld[q])) {
          if (patchOf[o] === id) continue;
          // This face's direction at this end, from its triangles here.
          const mine = at.get(weld[q]).find((t) => patchOf[t] === id);
          if (mine === undefined) continue;
          const mx = dir[mine * 2], mz = dir[mine * 2 + 1];
          if (mx * dir[o * 2] + mz * dir[o * 2 + 1] > CORNER) continue;
          if (reaches(patchOf[o], q, mx, mz)) return true;
        }
      }
      return false;
    };
    const atStart = corner(s0), atEnd = corner(s1);
    // Fitted blocks, where the areas name them: asked just before the face.
    const l = Math.hypot(nx, nz) || 1;
    const area = areas.find((a) => inRing(a.ring, cx + (0.2 * nx) / l, cz + (0.2 * nz) / l) || inRing(a.ring, cx, cz));
    const fit = area ? Math.max(0, Math.min(20, Math.round((area.top - y0) * 4))) : 0;
    // Each wall starts the map at its own place.
    const offset = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1 * 9.6;
    const q16 = (m) => Math.min(65535, Math.max(0, Math.round(m / S_UNIT)));
    for (const q of verts) {
      const s = P.s.get(weld[q]);
      out[q * 4] = q16(s - s0 + offset);
      const v = Math.round((pos[q * 3 + 1] - y0) * 100);
      out[q * 4 + 1] = fit ? FIT + Math.min(1599, v) + 1600 * (fit - 1) : Math.min(FIT - 1, v);
      out[q * 4 + 2] = atStart ? q16(s - s0) : 65535;
      out[q * 4 + 3] = atEnd ? q16(s1 - s) : 65535;
    }
  });
  stepCoords(geometry, isStep, weld, out);
  return out;
}

/**
 * The frame of a stair's steps (pattern steps), each step a block of its own
 * in the geometry: along the step (from an offset of its own, which also
 * seeds its stones); on a tread the distance behind its nosing, on a riser the
 * depth under it; and 1 m plus the distance to the foot of the next riser, or
 * of this one, where the light is least. All / S_UNIT.
 */
function stepCoords(geometry, isStep, weld, out) {
  const pos = geometry.attributes.position.array, nor = geometry.attributes.normal.array, index = geometry.index.array;
  const up = new Map(); // union of the welded points
  const root = (a) => { while (up.has(a) && up.get(a) !== a) a = up.get(a); return a; };
  const verts = new Set();
  for (let t = 0; t < index.length; t += 3) {
    if (!isStep(index[t])) continue;
    for (let k = 0; k < 3; k++) {
      verts.add(index[t + k]);
      const a = root(weld[index[t]]), b = root(weld[index[t + k]]);
      if (a !== b) up.set(b, a);
    }
  }
  const steps = new Map();
  for (const v of verts) { const r = root(weld[v]); let s = steps.get(r); if (!s) steps.set(r, (s = { v: [] })); s.v.push(v); }
  const list = [...steps.values()], cells = new Map(), cell = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
  for (const s of list) {
    s.top = Math.max(...s.v.map((v) => pos[v * 3 + 1]));
    const head = s.v.filter((v) => pos[v * 3 + 1] > s.top - 0.02);
    s.x = head.reduce((a, v) => a + pos[v * 3], 0) / head.length; s.z = head.reduce((a, v) => a + pos[v * 3 + 2], 0) / head.length;
    const k = cell(s.x, s.z); cells.get(k)?.push(s) ?? cells.set(k, [s]);
  }
  for (const s of list) {
    // The way up, from the steps next above and below.
    let ux = 0, uz = 0, rise = Infinity;
    const [ci, cj] = cell(s.x, s.z).split(',').map(Number);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(`${ci + i},${cj + j}`) ?? []) {
      const dy = o.top - s.top, dx = o.x - s.x, dz = o.z - s.z, l = Math.hypot(dx, dz);
      if (o === s || Math.abs(dy) < 0.02 || Math.abs(dy) > 0.65 || l > 1.6 || l < 0.02) continue;
      const w = Math.sign(dy) / (l * l * l);
      ux += dx * w; uz += dz * w; rise = Math.min(rise, Math.abs(dy));
    }
    let l = Math.hypot(ux, uz);
    if (l < 1e-6) { ux = 1; l = 1; }
    ux /= l; uz /= l;
    if (!Number.isFinite(rise)) rise = 0.2;
    // Square to the step: the riser's own direction nearest to it.
    let best = 0.7, fx = ux, fz = uz;
    for (const v of s.v) { const d = -(nor[v * 3] * ux + nor[v * 3 + 2] * uz); if (d > best) { best = d; fx = -nor[v * 3]; fz = -nor[v * 3 + 2]; } }
    const fl = Math.hypot(fx, fz); ux = fx / fl; uz = fz / fl;
    let d0 = Infinity, d1 = -Infinity;
    const along = (v) => (pos[v * 3] - s.x) * -uz + (pos[v * 3 + 2] - s.z) * ux, deep = (v) => (pos[v * 3] - s.x) * ux + (pos[v * 3 + 2] - s.z) * uz;
    for (const v of s.v) { d0 = Math.min(d0, deep(v)); d1 = Math.max(d1, deep(v)); }
    const offset = 20 + (Math.abs(Math.sin(s.x * 12.9898 + s.top * 37.719 + s.z * 78.233) * 43758.5453) % 1) * 200;
    const q16 = (m) => Math.min(65535, Math.max(0, Math.round(m / S_UNIT)));
    for (const v of s.v) {
      const level = Math.abs(nor[v * 3 + 1]) > LEVEL, below = s.top - pos[v * 3 + 1];
      out[v * 4] = q16(along(v) + offset);
      out[v * 4 + 1] = q16(level ? deep(v) - d0 : below);
      out[v * 4 + 2] = q16(1 + (level ? d1 - 0.04 - deep(v) : rise - below)); // (the next step stands 4 cm over this one's back)
      out[v * 4 + 3] = 65535;
    }
  }
}

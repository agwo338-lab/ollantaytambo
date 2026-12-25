// The far shapes: what stands in a group (the houses, walls and ground of a
// town, a stop on the trail) as one mesh a cell, drawn in place of all its
// tiles from about a kilometre off, and before they have been loaded. From
// there a pixel covers a metre or two; the tiles' own simplified levels stop at
// the seams of their shadow charts, long before that.
//
// The faces are split to a few metres, their corners gathered on a grid (one
// place for all the corners in a cube of it, so that no gap opens), and each
// face's light, its sun read from the part's shadow texture, is averaged into
// the corners of the faces that look the same way. What a pixel would show of
// joints, reveals and shadows is so in the vertices' colour, and the mesh
// needs no texture. Then the simplifier takes out what lies flat.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';

export const FAR = {
  cell: 250, // m, one mesh
  grid: 1.25, // m, the grid the corners are gathered on
  split: 4, // m, the longest edge of a face before that
  // What is built, and the ground it stands on, which keeps its own tiles longer: they carry the land's
  // relief and cover pixel by pixel (landscape.js), and few triangles. `far`: m from the cell, at 720
  // lines (a pixel is 1.9 m at 1 km); `error`: m; `colour`: a difference in the picture's tone
  // (0 … 1) that counts as much as the error.
  built: { far: 1000, error: 0.8, colour: 0.12, levels: [{ far: 3000, error: 2.5 }, { far: 8000, error: 6 }] },
  ground: { far: 3000, error: 1.5, colour: 0.05, levels: [{ far: 5500, error: 3 }, { far: 9000, error: 6 }] },
};
// Under a pixel from there, or hidden by what is over it.
const LEFT_OUT = /-(fringe|timber|cords|poles|fixtures|kantu|water|logs)$|^canal-/;
// The long roads are lines, not places: the strip draped on the land carries them (drape.mjs).
const ROADS = /(^|-)road-(paving|walls|logs)$|^canal-/;

/** The far shapes a part's tiles give way to (`town`, `town-ground`, …), or null. */
export const farOf = (p) => ((/^town/.test(p.group) || p.group === 'roads') && !ROADS.test(p.name) && !p.block && !p.thin ? `${p.group}${p.collide === 'ground' ? '-ground' : ''}` : null);

/** The cell a tile belongs to: that of its middle. */
export const cellOfTile = (key, tile, cell) => key.split(',').map((k) => Math.floor(((+k + 0.5) * tile) / cell)).join(',');

/** Nine ways a face can look: flat, four slopes, four walls. Null for undersides. */
function look(nx, ny, nz) {
  if (ny < -0.3) return -1;
  if (ny > 0.94) return 0;
  const quarter = Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 0 : 1) : nz > 0 ? 2 : 3;
  return (ny > 0.35 ? 1 : 5) + quarter;
}

/**
 * The open edges of a mesh: rim(a, b, c, wa, wb, wc) says whether a point of the
 * triangle a, b, c with those weights lies on one (2: at its end, 1: along it).
 */
function rimOf(pos, index) {
  const ids = new Map(), no = new Uint32Array(pos.length / 3), edges = new Map();
  for (let i = 0; i < no.length; i++) {
    const key = (Math.round(pos[i * 3] * 50) + 2 ** 21) * 2 ** 31 + (Math.round(pos[i * 3 + 2] * 50) + 2 ** 21) * 2 ** 9 + (Math.round(pos[i * 3 + 1] * 20) & 511);
    let id = ids.get(key);
    if (id === undefined) ids.set(key, (id = ids.size));
    no[i] = id;
  }
  const edge = (i, j) => Math.min(no[i], no[j]) * 2 ** 26 + Math.max(no[i], no[j]);
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) {
    const k = edge(index[t + e], index[t + (e + 1) % 3]);
    edges.set(k, (edges.get(k) ?? 0) + 1);
  }
  const ends = new Uint8Array(ids.size);
  for (const [k, n] of edges) if (n === 1) { ends[Math.floor(k / 2 ** 26)] = 1; ends[k % 2 ** 26] = 1; }
  return (a, b, c, wa, wb, wc) => {
    if (wa === 1) return ends[no[a]] * 2;
    if (wb === 1) return ends[no[b]] * 2;
    if (wc === 1) return ends[no[c]] * 2;
    return +((wc === 0 && edges.get(edge(a, b)) === 1) || (wa === 0 && edges.get(edge(b, c)) === 1) || (wb === 0 && edges.get(edge(c, a)) === 1));
  };
}

/**
 * @param members [{ part, rgb, sun, uv, map, width, height, feature }]: a group's
 *   parts; per vertex the light without the texture's sun (`rgb`), the n·S of
 *   the sun the texture decides (`sun`, 0 where it does not), its place on the
 *   texture (`uv`, texels) and its feature.
 * @param sunRadiance, exposure as the scene's
 * @param name the far shapes' (farOf)
 * @returns parts for writeScene, one a cell: { name, geometry, albedo, light, feature, ... }
 */
export function farParts(members, { name, sunRadiance, exposure }) {
  const K = name.endsWith('-ground') ? FAR.ground : FAR.built;
  const cells = new Map(), corners = new Map(); // corners: over all the cells, so that they meet
  const { grid, split } = FAR;
  for (const { part, rgb, sun, uv, map, width, height, feature } of members) {
    if (farOf(part) !== name || LEFT_OUT.test(part.name)) continue;
    const pos = part.geometry.attributes.position.array, index = part.geometry.index.array, tile = part.tile ?? 100, alb = part.albedo;
    const seen = new Map(), rim = K === FAR.ground ? rimOf(pos, index) : null;
    const A = new Float64Array(3), B = new Float64Array(3), C = new Float64Array(3);
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t], b = index[t + 1], c = index[t + 2];
      for (let k = 0; k < 3; k++) { A[k] = pos[a * 3 + k]; B[k] = pos[b * 3 + k]; C[k] = pos[c * 3 + k]; }
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
      if (!(len > 1e-9)) continue;
      const way = look(nx / len, ny / len, nz / len);
      if (way < 0) continue;
      const key = `${Math.floor((A[0] + B[0] + C[0]) / 3 / tile)},${Math.floor((A[2] + B[2] + C[2]) / 3 / tile)}`;
      let into = seen.get(key);
      if (!into) {
        const id = cellOfTile(key, tile, FAR.cell);
        if (!cells.has(id)) cells.set(id, { id, tris: [] });
        seen.set(key, (into = cells.get(id)));
      }
      const textured = map && (sun[a] > 0 || sun[b] > 0 || sun[c] > 0);
      const corner = (wa, wb, wc) => {
        const x = wa * A[0] + wb * B[0] + wc * C[0], y = wa * A[1] + wb * B[1] + wc * C[1], z = wa * A[2] + wb * B[2] + wc * C[2];
        const id = (Math.floor(x / grid) + 65536) * 2 ** 34 + (Math.floor(z / grid) + 65536) * 2 ** 17 + Math.floor(y / grid);
        let k = corners.get(id);
        if (!k) corners.set(id, (k = { no: corners.size, n: 0, x: 0, y: 0, z: 0, ways: new Array(9).fill(null), cell: into, lock: 0, rim: 0 }));
        if (k.cell !== into) k.lock = 1; // two cells share it
        // The ground's edge stays on the edge: the land beside it starts there.
        const r = rim ? rim(a, b, c, wa, wb, wc) : 0;
        if (r > k.rim) { k.rim = r; k.n = k.x = k.y = k.z = 0; }
        if (r < k.rim || (r === 2 && k.n)) return k;
        k.n++; k.x += x; k.y += y; k.z += z;
        return k;
      };
      // Halves the edges longer than `split`: by the edge alone, so that the faces on both sides of it agree.
      const cut = (p, q, r, depth) => {
        const at = (w, k) => w[0] * A[k] + w[1] * B[k] + w[2] * C[k];
        const long = (m, n) => (at(m, 0) - at(n, 0)) ** 2 + (at(m, 1) - at(n, 1)) ** 2 + (at(m, 2) - at(n, 2)) ** 2 > split * split;
        const mid = (m, n) => [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2, (m[2] + n[2]) / 2];
        const l = [long(p, q), long(q, r), long(r, p)], n = l[0] + l[1] + l[2];
        if (n && depth < 8) {
          const d = depth + 1;
          if (n === 3) { const x = mid(p, q), y = mid(q, r), z = mid(r, p); cut(p, x, z, d); cut(x, q, y, d); cut(z, y, r, d); cut(x, y, z, d); return; }
          const s = l.map((on, i) => (on ? (n === 1 || !l[(i + 2) % 3]) : false)).indexOf(true), [P, Q, R] = s === 0 ? [p, q, r] : s === 1 ? [q, r, p] : [r, p, q];
          const x = mid(P, Q);
          if (n === 1) { cut(P, x, R, d); cut(x, Q, R, d); return; }
          const y = mid(Q, R); cut(P, x, y, d); cut(x, Q, y, d); cut(P, y, R, d);
          return;
        }
        let E0 = 0, E1 = 0, E2 = 0, a0 = 0, a1 = 0, a2 = 0;
        const steps = textured ? 4 : 1;
        for (let s = 0; s < steps; s++) {
          const wp = s === 1 ? 2 / 3 : s ? 1 / 6 : 1 / 3, wq = s === 2 ? 2 / 3 : s ? 1 / 6 : 1 / 3, wr = 1 - wp - wq;
          const wa = wp * p[0] + wq * q[0] + wr * r[0], wb = wp * p[1] + wq * q[1] + wr * r[1], wc = 1 - wa - wb;
          let lit = 0;
          if (textured) {
            const u = Math.floor(wa * uv[a * 2] + wb * uv[b * 2] + wc * uv[c * 2]), v = Math.floor(wa * uv[a * 2 + 1] + wb * uv[b * 2 + 1] + wc * uv[c * 2 + 1]);
            if (u >= 0 && v >= 0 && u < width && v < height && map[v * width + u] >= 128) lit = wa * sun[a] + wb * sun[b] + wc * sun[c];
          }
          const mix = (arr, k) => wa * arr[a * 3 + k] + wb * arr[b * 3 + k] + wc * arr[c * 3 + k];
          const e0 = mix(rgb, 0) + sunRadiance[0] * lit, e1 = mix(rgb, 1) + sunRadiance[1] * lit, e2 = mix(rgb, 2) + sunRadiance[2] * lit;
          const b0 = mix(alb, 0), b1 = mix(alb, 1), b2 = mix(alb, 2);
          E0 += e0 * b0; E1 += e1 * b1; E2 += e2 * b2; a0 += b0; a1 += b1; a2 += b2;
        }
        const ks = [corner(...p), corner(...q), corner(...r)];
        const area = Math.sqrt(((at(q, 0) - at(p, 0)) ** 2 + (at(q, 1) - at(p, 1)) ** 2 + (at(q, 2) - at(p, 2)) ** 2) * ((at(r, 0) - at(p, 0)) ** 2 + (at(r, 1) - at(p, 1)) ** 2 + (at(r, 2) - at(p, 2)) ** 2)) + 1e-6;
        const w = area / steps;
        for (const k of ks) {
          const s = (k.ways[way] ??= { w: 0, E: [0, 0, 0], a: [0, 0, 0], f: feature[a], most: 0, i: -1, cell: null });
          s.w += area; s.E[0] += E0 * w; s.E[1] += E1 * w; s.E[2] += E2 * w; s.a[0] += a0 * w; s.a[1] += a1 * w; s.a[2] += a2 * w;
          if (area > s.most) { s.most = area; s.f = feature[a]; }
        }
        if (ks[0] !== ks[1] && ks[1] !== ks[2] && ks[2] !== ks[0]) into.tris.push(...ks, way);
      };
      cut([1, 0, 0], [0, 1, 0], [0, 0, 1], 0);
    }
  }
  // The ground's outer edge meets the land beside it: it stays where it is, too.
  if (K === FAR.ground) {
    const edges = new Map();
    for (const { tris } of cells.values()) for (let t = 0; t < tris.length; t += 4) for (let e = 0; e < 3; e++) {
      const p = tris[t + e], q = tris[t + (e + 1) % 3], key = Math.min(p.no, q.no) * 2 ** 26 + Math.max(p.no, q.no);
      edges.set(key, edges.has(key) ? null : [p, q]);
    }
    for (const e of edges.values()) if (e) e[0].lock = e[1].lock = 1;
  }
  const out = [];
  for (const [id, cell] of [...cells].sort()) {
    // A corner once for each way its faces look; a face once.
    const position = [], albedo = [], light = [], feature = [], tone = [], lock = [], index = [], had = new Set();
    const vertex = (k, way) => {
      const s = k.ways[way];
      if (s.cell !== cell) {
        s.cell = cell; s.i = feature.length; lock.push(k.lock);
        position.push(k.x / k.n, k.y / k.n, k.z / k.n); feature.push(s.f);
        for (let c = 0; c < 3; c++) {
          const a = s.a[c] / s.w, E = s.E[c] / Math.max(1e-9, s.a[c]);
          albedo.push(a); light.push(E);
          const x = a * E * exposure / Math.PI; tone.push(Math.sqrt(x / (1 + x)));
        }
      }
      return s.i;
    };
    for (let t = 0; t < cell.tris.length; t += 4) {
      const way = cell.tris[t + 3], v = [vertex(cell.tris[t], way), vertex(cell.tris[t + 1], way), vertex(cell.tris[t + 2], way)];
      const m = v.indexOf(Math.min(...v)), key = `${v[m]},${v[(m + 1) % 3]},${v[(m + 2) % 3]}`;
      if (had.has(key)) continue;
      had.add(key); index.push(...v);
    }
    if (!index.length) continue;
    const w = K.error / K.colour;
    const less = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(index), Float32Array.from(position), 3, Float32Array.from(tone), 3, [w, w, w], Uint8Array.from(lock), 0, K.error,
      ['ErrorAbsolute', 'Prune', 'Permissive'])[0];
    if (!less.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(position), 3));
    geometry.setIndex(new THREE.BufferAttribute(less, 1));
    out.push({ name: `far-${name}`, lock: Uint8Array.from(lock), geometry, albedo: Float32Array.from(albedo), light: Float32Array.from(light), feature: Uint16Array.from(feature), collide: false, step: [0.05, 0.05, 0.05], tile: Infinity,
      lod: K.levels.map((l) => ({ ...l, permissive: true })), extras: { tile: id, far: K.far, stands: `${name}/${id}` } });
  }
  return out;
}

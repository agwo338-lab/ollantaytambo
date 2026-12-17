// The cloud forest's canopy tree (prototype; one species), built in the
// browser from a seed: nothing is downloaded. A crooked, mossed trunk forks
// at about half its height into limbs that carry the crown as clumps of
// foliage: a broad, flat-topped, uneven crown of the montane forest's
// canopy trees (Meliosma, Hieronyma, Weinmannia), not a ball on a stick.
//
// Levels of detail, all drawn from the same crown:
// - near: ~2k triangles, about 30 lobed clumps, trunk, limbs, epiphytes;
// - mid: ~180 triangles, the clumps merged into 8 coarse ones;
// - far: an impostor (./impostor.js) rendered from the near mesh.
// Each vertex carries its albedo, its sky visibility and its sun visibility
// for eight sun azimuths about the tree (the moment's sun altitude), worked
// out once per model by marching rays through a voxel grid of the crown's
// leaf volume (Beer–Lambert): the crown shades itself, deeper foliage and
// the trunk under it are darker. `sigma` is the extinction per m averaged
// over the crown's envelope (src/shared/terrain2/crown.js), the same that
// the crowns' shadows and the neighbours' shade are drawn with; within the
// clumps, which fill about a fifth of it, it is sigma / fill. Instances turn
// about the vertical, so the shader picks the sun visibility for the sun's
// azimuth relative to each tree.
//
// Model frame: metres, base at the origin, y up, height H0 to the crown's
// top and crown width W0; instances scale it to their own height and width.
// The crown's layout and leaf volume are src/shared/terrain2/crown.js's.
import * as THREE from 'three';
import { crownEnvelope, densityGrid, H0, layout, mulberry32, W0 } from '../../shared/terrain2/crown.js';

export { H0, W0 };

export const SUN_AZIMUTHS = 8;

// An icosahedron, subdivided `sub` times, on the unit sphere: { pos: [x, y, z ...], idx }.
function icosphere(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  let pos = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map((v) => { const l = Math.hypot(...v); return v.map((c) => c / l); });
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) {
    const mid = new Map(), next = [];
    const m = (a, b) => {
      const k = a < b ? `${a},${b}` : `${b},${a}`;
      if (!mid.has(k)) { const v = pos[a].map((c, i) => c + pos[b][i]); const l = Math.hypot(...v); pos.push(v.map((c) => c / l)); mid.set(k, pos.length - 1); }
      return mid.get(k);
    };
    for (const [a, b, c] of faces) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    faces = next;
  }
  return { pos, faces };
}

/** Accumulates triangles: positions, normals, albedo, and the part (0 foliage, 1 wood). */
function createBuilder() {
  const pos = [], nor = [], col = [], idx = [];
  return {
    pos, nor, col, idx,
    vertex(p, n, c) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; },
    tri(a, b, c) { idx.push(a, b, c); },
  };
}

/** A clump of foliage: a displaced icosphere, its normals half radial, half the surface's. */
function addClump(B, c, r, sub, rand, albedo, squash = 0.8) {
  const { pos, faces } = icosphere(sub);
  const lumps = Array.from({ length: 6 }, () => { const a = rand() * 2 - 1, b = rand() * 2 - 1, d = rand() * 2 - 1, l = Math.hypot(a, b, d) || 1; return [a / l, b / l, d / l, 0.5 + rand()]; });
  const pts = pos.map((v) => {
    // Lobes: the clump bulges towards a few directions and is pinched between them.
    let k = 0.78 + (rand() - 0.5) * 0.3;
    for (const [a, b, d, w] of lumps) k += 0.3 * w * Math.max(0, v[0] * a + v[1] * b + v[2] * d) ** 3;
    // Flatter below: foliage faces the light.
    const y = v[1] < 0 ? v[1] * 0.85 : v[1];
    return [c[0] + v[0] * r * k, c[1] + y * r * k * squash, c[2] + v[2] * r * k];
  });
  // Surface normals by face accumulation.
  const sn = pts.map(() => [0, 0, 0]);
  for (const [a, b, d] of faces) {
    const u = pts[b].map((x, i) => x - pts[a][i]), w = pts[d].map((x, i) => x - pts[a][i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const q of [a, b, d]) for (let i = 0; i < 3; i++) sn[q][i] += n[i];
  }
  const base = pts.map((p, i) => {
    const s = sn[i], ls = Math.hypot(...s) || 1, v = pos[i];
    const n = [0.5 * s[0] / ls + 0.5 * v[0], 0.5 * s[1] / ls + 0.5 * v[1], 0.5 * s[2] / ls + 0.5 * v[2]];
    const l = Math.hypot(...n) || 1;
    return B.vertex(p, n.map((x) => x / l), albedo);
  });
  for (const [a, b, d] of faces) B.tri(base[a], base[b], base[d]);
}

/** A tapered tube along a polyline of points (each { p, r }), `sides` round. */
function addTube(B, line, sides, albedo, capTop = false) {
  const rings = [];
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)].p, b = line[Math.min(line.length - 1, i + 1)].p;
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(d).normalize() : new THREE.Vector3(1, 0, 0).cross(d).normalize();
    const v = d.clone().cross(u);
    const ring = [];
    for (let s = 0; s < sides; s++) {
      const t = (s / sides) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
      const n = [u.x * c + v.x * sn, u.y * c + v.y * sn, u.z * c + v.z * sn];
      const { p, r } = line[i];
      ring.push(B.vertex([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, albedo));
    }
    rings.push(ring);
  }
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let s = 0; s < sides; s++) {
      const a = rings[i][s], b = rings[i][(s + 1) % sides], c = rings[i + 1][s], d = rings[i + 1][(s + 1) % sides];
      B.tri(a, b, c); B.tri(b, d, c);
    }
  }
  if (capTop) { const top = line[line.length - 1].p, n = B.vertex(top, [0, 1, 0], albedo), r = rings[rings.length - 1]; for (let s = 0; s < sides; s++) B.tri(r[s], r[(s + 1) % sides], n); }
}

/** The models of one tree: { near, mid } as BufferGeometry (position, normal, albedo, sky, sun0, sun1), and the crown's clumps. */
export function buildTree({ seed = 7, leaf, bark, sigma, sunAltitude }) {
  const L = layout(seed), rand = mulberry32(seed + 99);
  // Each clump's foliage a little lighter or darker, greener or yellower;
  // epiphytes greener (moss) or reddish (bromeliads).
  const shade = (k) => {
    if (k.kind === 1) return rand() < 0.5 ? [bark[0] * 0.8, bark[1] * 1.25, bark[2] * 0.7] : [leaf[0] * 1.6, leaf[1] * 0.9, leaf[2] * 0.8];
    const b = 0.82 + 0.36 * rand(), h = (rand() - 0.5) * 0.16;
    return [leaf[0] * b * (1 + h), leaf[1] * b, leaf[2] * b * (1 - h)];
  };
  const near = createBuilder();
  L.wood.forEach((w, i) => addTube(near, w, i === 0 ? 7 : 5, bark, i === 0));
  for (const k of L.clumps) addClump(near, k.c, k.r, k.r > 0.6 ? 1 : 0, rand, shade(k), k.kind ? 1 : 0.95);
  // Mid: the trunk and the clumps merged by nearness into eight coarse ones.
  const mid = createBuilder();
  addTube(mid, [L.wood[0][0], L.wood[0][L.wood[0].length - 1]], 5, bark);
  for (const k of mergeClumps(L.clumps.filter((q) => q.kind === 0), 8)) addClump(mid, k.c, k.r, 0, rand, leaf, 0.8);
  const grid = densityGrid(L.clumps.filter((q) => q.kind === 0));
  const geometry = (B) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
    g.setAttribute('albedo', new THREE.Float32BufferAttribute(B.col, 3));
    g.setIndex(B.idx);
    const { sky, sun } = occlusion(grid, B.pos, B.nor, sigma / crownEnvelope(seed).fill, sunAltitude);
    g.setAttribute('sky', new THREE.Float32BufferAttribute(sky, 1));
    g.setAttribute('sun0', new THREE.Float32BufferAttribute(sun.filter((_, i) => i % 8 < 4), 4));
    g.setAttribute('sun1', new THREE.Float32BufferAttribute(sun.filter((_, i) => i % 8 >= 4), 4));
    g.computeBoundingSphere();
    return g;
  };
  return { near: geometry(near), mid: geometry(mid), clumps: L.clumps, grid };
}

/** n clumps from many: greedy merging of the closest pair, each the volume-weighted union's bounding size. */
function mergeClumps(clumps, n) {
  let list = clumps.map((k) => ({ c: [...k.c], r: k.r, v: k.r ** 3 }));
  while (list.length > n) {
    let best = null;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const d = Math.hypot(list[i].c[0] - list[j].c[0], list[i].c[1] - list[j].c[1], list[i].c[2] - list[j].c[2]);
      if (!best || d < best.d) best = { i, j, d };
    }
    const a = list[best.i], b = list[best.j], v = a.v + b.v;
    const c = a.c.map((x, k) => (x * a.v + b.c[k] * b.v) / v);
    const r = Math.max(...[a, b].map((q) => Math.hypot(q.c[0] - c[0], q.c[1] - c[1], q.c[2] - c[2]) * 0.6 + q.r));
    list = list.filter((_, k) => k !== best.i && k !== best.j);
    list.push({ c, r: Math.min(r, Math.cbrt(v) * 1.35), v });
  }
  return list;
}

/**
 * Sky visibility (cosine-weighted over the upper hemisphere, 1 for open
 * ground facing up) and sun transmittance for SUN_AZIMUTHS azimuths at
 * `sunAltitude` (degrees), per vertex.
 */
export function occlusion(grid, pos, nor, sigma, sunAltitude) {
  const { d, cell, x0, y0, z0, nx, ny, nz } = grid;
  const at = (x, y, z) => {
    const i = Math.floor((x - x0) / cell), j = Math.floor((y - y0) / cell), l = Math.floor((z - z0) / cell);
    return i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz ? -1 : d[(l * ny + j) * nx + i];
  };
  const step = cell;
  const march = (x, y, z, dx, dy, dz) => {
    let tau = 0;
    for (let s = 0; s < 120; s++) {
      x += dx * step; y += dy * step; z += dz * step;
      const v = at(x, y, z);
      if (v < 0) break;
      tau += v;
    }
    return Math.exp(-sigma * tau * step);
  };
  // Uniform directions over the upper hemisphere (Fibonacci).
  const NS = 32, dirs = [];
  for (let i = 0; i < NS; i++) {
    const y = 1 - (i + 0.5) / NS, r = Math.sqrt(1 - y * y), a = i * 2.39996323;
    dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const alt = (sunAltitude * Math.PI) / 180, suns = [];
  for (let k = 0; k < SUN_AZIMUTHS; k++) { const a = (k / SUN_AZIMUTHS) * Math.PI * 2; suns.push([Math.cos(alt) * Math.sin(a), Math.sin(alt), -Math.cos(alt) * Math.cos(a)]); }
  const n = pos.length / 3, sky = new Float32Array(n), sun = new Float32Array(n * SUN_AZIMUTHS);
  for (let v = 0; v < n; v++) {
    const nx_ = nor[v * 3], ny_ = nor[v * 3 + 1], nz_ = nor[v * 3 + 2];
    const px = pos[v * 3] + nx_ * 0.25, py = pos[v * 3 + 1] + ny_ * 0.25, pz = pos[v * 3 + 2] + nz_ * 0.25;
    let s = 0;
    for (const [a, b, c] of dirs) {
      const cos = a * nx_ + b * ny_ + c * nz_;
      if (cos > 0) s += cos * march(px, py, pz, a, b, c);
    }
    sky[v] = (2 * s) / NS;
    for (let k = 0; k < SUN_AZIMUTHS; k++) sun[v * SUN_AZIMUTHS + k] = march(px, py, pz, ...suns[k]);
  }
  return { sky, sun };
}

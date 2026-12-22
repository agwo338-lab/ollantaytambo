// Bridges of the Inca roads (features of structure `bridge`,
// data/**/features/inca-bridges.geojson; parameters ROADS.bridge): the line's
// ends are the faces of the abutments, points between them piers in the river.
// - `suspension`: cables of plaited fibre from abutment to abutment (over a
//   pier where the line has one), sagging, a floor of sticks and matting laid
//   on them, a thinner cable each side at hand height, laced down to the
//   floor (Squier 1877, pp. 505, 545; Protzen 2014, ch. 1).
// - `logs`: a short span of logs side by side on two abutments (Hyslop's
//   commonest kind).
// The masonry goes into a RoadMesh (./road.mjs), the fibre and wood into
// pieces for gather().

import * as THREE from 'three';
import { MP_TERRACES, ROADS, values } from '../../src/shared/params/index.js';
import { scale3 } from './terraces.mjs';

const B = values(ROADS).bridge;
const GRANITE = values(MP_TERRACES).albedo.granite;
const TIMBER = [0.11, 0.075, 0.045], ROPE = [0.2, 0.155, 0.095];

/** A four-sided block of masonry about (x, z), its half lengths along `d` and across it at the head, battered. */
function block(M, { x, z }, d, hl, hw, y1, y0, colour, entry, batter = 0.05) {
  const e = (y1 - y0) * batter, id = M.id(entry), at = (a, b, y, g) => [x + d.x * a * (hl + g) - d.z * b * (hw + g), y, z + d.z * a * (hl + g) + d.x * b * (hw + g)];
  const ring = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  const v0 = Math.floor(y0 / 3.2) * 3.2, cm = (y) => Math.min(1599, Math.max(0, Math.round((y - v0) * 100)));
  let u = 4 + 3 * Math.abs(Math.sin(x * 3.7 + z));
  ring.forEach(([a, b], i) => {
    const [a2, b2] = ring[(i + 1) % 4], n = [d.x * (a + a2) / 2 - d.z * (b + b2) / 2, batter, d.z * (a + a2) / 2 + d.x * (b + b2) / 2], w = a === a2 ? 2 * hw : 2 * hl;
    const f = (s, y) => [Math.round(s / 0.004), cm(y), 65535, 65535];
    M.quad(M.vert(at(a, b, y1, 0), n, colour, id, f(u, y1)), M.vert(at(a2, b2, y1, 0), n, colour, id, f(u + w, y1)), M.vert(at(a2, b2, y0, e), n, colour, id, f(u + w, y0)), M.vert(at(a, b, y0, e), n, colour, id, f(u, y0)));
    u += w;
  });
  M.quad(...ring.map(([a, b]) => M.vert(at(a, b, y1, 0), [0, 1, 0], colour, id, [32767, 0, 65535, 65535])));
}

/** Collects quads and tubes of wood and fibre: { g, colour } for gather(). */
function soft() {
  const pos = [], nor = [], col = [], idx = [];
  const vert = (p, n, c) => { pos.push(...p); nor.push(...n); col.push(...c); return pos.length / 3 - 1; };
  return {
    vert,
    quad: (a, b, c, d) => idx.push(a, b, c, a, c, d),
    /** A round rope or log through `pts`, six-sided, radius r. */
    tube(pts, r, colour, sides = 5) {
      let prev = null;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        const s = new THREE.Vector3(-t.z, 0, t.x).normalize(), up = new THREE.Vector3().crossVectors(s, t);
        const ring = Array.from({ length: sides }, (_, k) => {
          const w = (k / sides) * 2 * Math.PI, n = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(up, Math.sin(w));
          return vert([p[0] + n.x * r, p[1] + n.y * r, p[2] + n.z * r], [n.x, n.y, n.z], colour);
        });
        if (prev) for (let k = 0; k < sides; k++) { const l = (k + 1) % sides; idx.push(prev[k], ring[k], prev[l], prev[l], ring[k], ring[l]); }
        prev = ring;
      });
    },
    done(entry) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
      // Every triangle turned to its vertices' normals.
      for (let t = 0; t < idx.length; t += 3) {
        const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
        const u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
        if ((u[1] * v[2] - u[2] * v[1]) * nor[a] + (u[2] * v[0] - u[0] * v[2]) * nor[a + 1] + (u[0] * v[1] - u[1] * v[0]) * nor[a + 2] < 0) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; }
      }
      g.setIndex(idx);
      return { g, colour: (x, y, z, k) => col.slice(k * 3, k * 3 + 3), entry };
    },
  };
}

/**
 * The bridge of feature `f` (points: abutment faces and piers) with its floor
 * at `deck[0]` and `deck[1]` at its ends, on ground nat(x, z). M: the RoadMesh
 * that takes its masonry; entry(kind, key). rand() in 0..1.
 * Returns { timber: pieces for gather() }.
 */
export function buildBridge(f, { deck, nat, M, entry, rand }) {
  const P = f.points, kind = f.attr('bridge') ?? 'logs', w = B.width / 2, S = soft();
  const L = P.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - P[i].x, p.z - P[i].z), 0);
  const stone = () => scale3(GRANITE, 0.82 + 0.12 * rand()), wall = entry('wall', f.key);
  let s0 = 0;
  const low = (x, z, r) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => nat(x + a, z + b)));
  // The abutments: the road's end carried out on masonry, with two posts the cables pass over.
  for (const [e, o] of [[0, 1], [P.length - 1, P.length - 2]]) {
    const p = P[e], q = P[o], l = Math.hypot(q.x - p.x, q.z - p.z), d = { x: (q.x - p.x) / l, z: (q.z - p.z) / l }, y = deck[e ? 1 : 0] - 0.02;
    const hl = kind === 'logs' ? 1.1 : 2.2, c = { x: p.x - d.x * hl, z: p.z - d.z * hl };
    block(M, c, d, hl, w + 0.75, y, low(c.x, c.z, 3) - 0.6, stone(), wall);
    if (kind === 'suspension') for (const g of [1, -1]) {
      const k = { x: p.x - d.x * 0.7 - d.z * g * (w + 0.4), z: p.z - d.z * 0.7 + d.x * g * (w + 0.4) };
      block(M, k, d, 0.45, 0.32, y + B.rail + 0.15, y - 0.3, stone(), wall, 0.02);
    }
  }
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i], b = P[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), d = { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
    const ya = deck[0] + ((deck[1] - deck[0]) * s0) / L, yb = deck[0] + ((deck[1] - deck[0]) * (s0 + l)) / L;
    s0 += l;
    if (i + 2 < P.length) block(M, b, d, 1.5, w + 1.6, yb - 0.05, low(b.x, b.z, 3) - 1, stone(), entry('pier', f.key), 0.08);
    if (kind === 'logs') {
      const n = 5;
      for (let k = 0; k < n; k++) {
        const o = -w + 0.14 + ((2 * w - 0.28) * k) / (n - 1), at = (t, y) => [a.x + d.x * t - d.z * o, y, a.z + d.z * t + d.x * o];
        S.tube([at(-0.9, ya - 0.13), at(l / 2, (ya + yb) / 2 - 0.13 + 0.02 * rand()), at(l + 0.9, yb - 0.13)], 0.125 + 0.02 * rand(), scale3(TIMBER, 0.85 + 0.4 * rand()), 6);
      }
      continue;
    }
    // A hanging span: a parabola of the given sag, its floor a row of sticks under matting.
    const sag = B.sag * l, y = (t) => ya + ((yb - ya) * t) / l - 4 * sag * (t / l) * (1 - t / l);
    const slope = (t) => (yb - ya) / l - (4 * sag * (1 - (2 * t) / l)) / l;
    const at = (t, o, yy) => [a.x + d.x * t - d.z * o, yy, a.z + d.z * t + d.x * o];
    const n = Math.ceil(l / 0.4);
    for (const [dy, face] of [[0, 1], [-0.09, -1]]) {
      let prev = null;
      for (let k = 0; k <= n; k++) {
        const t = (l * k) / n, g = slope(t), h = Math.hypot(g, 1), nn = [(-g * d.x * face) / h, face / h, (-g * d.z * face) / h], c = scale3(ROPE, 0.6 + 0.6 * rand());
        const row = [w + 0.05 * rand(), 0, -w - 0.05 * rand()].map((o) => S.vert(at(t, o, y(t) + dy + (o ? 0 : -0.03)), nn, c));
        if (prev) { S.quad(prev[0], prev[1], row[1], row[0]); S.quad(prev[1], prev[2], row[2], row[1]); }
        prev = row;
      }
    }
    const m = Math.max(8, Math.ceil(l / 1.6)), T = Array.from({ length: m + 1 }, (_, k) => (l * k) / m);
    for (const g of [1, -1]) {
      S.tube(T.map((t) => at(t, g * (w - 0.05), y(t) - 0.12)), 0.07, scale3(ROPE, 0.8));
      // The hand cable, tauter than the floor, and its lacing.
      const rail = (t) => y(t) + B.rail;
      S.tube([at(-0.7, g * (w + 0.4), rail(0) + 0.1), ...T.slice(1, -1).map((t) => at(t, g * (w + 0.22), rail(t))), at(l + 0.7, g * (w + 0.4), rail(l) + 0.1)], 0.045, scale3(ROPE, 0.95));
      const p = Math.ceil(l / 0.7);
      for (let k = 1; k < p; k++) { const t = (l * k) / p, u = t + (k % 2 ? 0.35 : -0.35); S.tube([at(t, g * (w + 0.22), rail(t)), at(u, g * w, y(u) - 0.08)], 0.014, scale3(ROPE, 0.8), 3); }
    }
  }
  return { timber: [S.done(entry('bridge', f.key))], deck: kind === 'logs' ? 'logs' : 'fibre' };
}

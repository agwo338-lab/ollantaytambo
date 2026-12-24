// The last pass over the llaqta's stone and ground: no edge left open to the air.
//
// Each builder draws the surfaces it is asked for: a terrace its tread and
// its wall, a flight its steps, a rock the faces the scan saw. Where a
// neighbour does not come up to such a surface, its edge hangs over a gap and
// one looks in behind it: a flight over lower ground without a flank, the
// head of a wall whose fill lies lower, a tread that ends short of the rock.
// This pass finds those edges on the built geometry, whatever made them, and
// lets a face of masonry down from each to what lies below.
//
// An edge is free when one face alone holds it. It hangs when a plumb line
// just outside it meets the ground, or a tread, lower down, and nothing stands
// in the plane between: no wall within REACH behind the line at the quarter
// heights. (A wall's head hangs over nothing: the plumb line slides on to the
// wall's own leaning face.)

import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const OUT = 0.015; // m outside the edge the plumb line falls
const REACH = 0.3; // m a wall may stand back under its head, a riser under its tread
const LEAST = 0.05; // m: less is a joint
const MOST = 14; // m
const FOOT = 0.12; // m the face goes on below what it stands on
const NEAR = 1.2; // m: over a void, how far off a face's foot is taken
const PIECE = 0.3; // m of edge judged at once
const DEEP = 0.7; // m a wall's end is closed back at most
const WELD = 0.004; // m

/**
 * @param parts [{ geometry, features?: { keys, ids }, open?: whether its own edges are judged }]
 * @returns { quads: [{ a, b, c, d, n, part, id }], … }: faces to add, from the edge a-b ([x, y, z]) down (or, at a wall's end, back) to d-c, seen from the side n points to; part, id: whose edge it is.
 */
export function openEdges(parts) {
  let count = 0;
  for (const p of parts) count += (p.geometry.index?.count ?? p.geometry.getAttribute('position').count) / 3;
  const P = new Float32Array(count * 9), part = new Uint8Array(count), id = new Int32Array(count);
  let t = 0;
  parts.forEach((p, k) => {
    const pos = p.geometry.getAttribute('position').array, I = p.geometry.index?.array, m = (I?.length ?? pos.length / 3) / 3;
    for (let q = 0; q < m; q++, t++) {
      for (let c = 0; c < 3; c++) { const v = I ? I[q * 3 + c] : q * 3 + c; P[t * 9 + c * 3] = pos[v * 3]; P[t * 9 + c * 3 + 1] = pos[v * 3 + 1]; P[t * 9 + c * 3 + 2] = pos[v * 3 + 2]; }
      part[t] = k; id[t] = p.features?.ids ? p.features.ids[I ? I[q * 3] : q * 3] : -1;
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const bvh = new MeshBVH(geometry, { indirect: true });
  const ray = new THREE.Ray(), normal = new Float32Array(count * 3);
  for (let q = 0; q < count; q++) {
    const o = q * 9, ax = P[o + 3] - P[o], ay = P[o + 4] - P[o + 1], az = P[o + 5] - P[o + 2], bx = P[o + 6] - P[o], by = P[o + 7] - P[o + 1], bz = P[o + 8] - P[o + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1;
    normal[q * 3] = x / l; normal[q * 3 + 1] = y / l; normal[q * 3 + 2] = z / l;
  }
  // First face along a ray, whichever way it faces: its distance, its normal's rise, and whether it is met from the front.
  const cast = (x, y, z, dx, dy, dz, far) => {
    ray.origin.set(x, y, z); ray.direction.set(dx, dy, dz);
    const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far);
    if (!h) return null;
    const f = h.faceIndex, n = normal[f * 3] * dx + normal[f * 3 + 1] * dy + normal[f * 3 + 2] * dz;
    return { d: h.distance, up: normal[f * 3 + 1], front: n < 0, f };
  };

  // Underground, or within a wall: going up one comes out of more faces than one goes into.
  const buried = (x, y, z) => {
    for (let k = 0, depth = 0; k < 12; k++) {
      const h = cast(x, y, z, 0, 1, 0, 60);
      if (!h) return false;
      depth += h.front ? 1 : -1;
      if (depth < 0) return true;
      y += h.d + 0.002;
    }
    return false;
  };

  // Edges by their welded ends; a face's own way round tells its outside.
  const ids = new Map(), at = (x, y, z) => { const k = `${Math.round(x / WELD)},${Math.round(y / WELD)},${Math.round(z / WELD)}`; let v = ids.get(k); if (v === undefined) ids.set(k, (v = ids.size)); return v; };
  const edges = new Map(), W = new Int32Array(3);
  for (let q = 0; q < count; q++) {
    if (parts[part[q]].open === false) continue;
    // The underside of a stair's step is no floor or ceiling: what shows under it is a flight without a flank.
    if (normal[q * 3 + 1] < -0.7 && parts[part[q]].features?.keys?.[id[q]]?.pattern === 'steps') continue;
    for (let c = 0; c < 3; c++) W[c] = at(P[q * 9 + c * 3], P[q * 9 + c * 3 + 1], P[q * 9 + c * 3 + 2]);
    if (W[0] === W[1] || W[1] === W[2] || W[0] === W[2]) continue;
    for (let c = 0; c < 3; c++) {
      const a = W[c], b = W[(c + 1) % 3], k = a < b ? a * 0x4000000 + b : b * 0x4000000 + a, e = edges.get(k);
      if (e === undefined) edges.set(k, q * 3 + c); else if (e >= 0) edges.set(k, -1);
    }
  }
  const quads = [], voids = [];
  let free = 0;
  // An upright edge of an upright face: a wall's end. Where one looks in behind the face there, a return closes it,
  // back to what it meets, at most DEEP.
  const end = (q, a, b, third) => {
    if (Math.abs(normal[q * 3 + 1]) > 0.5) return;
    let nx = normal[q * 3], nz = normal[q * 3 + 2]; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
    let ex = -nz, ez = nx; if ((third[0] - (a[0] + b[0]) / 2) * ex + (third[2] - (a[2] + b[2]) / 2) * ez > 0) { ex = -ex; ez = -ez; }
    const m = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) / 0.4));
    for (let i = 0; i < m; i++) {
      const p = (f) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f), lo = p(i / m), hi = p((i + 1) / m), mid = p((i + 0.5) / m);
      const x = mid[0] + ex * OUT - nx * 0.06, y = mid[1], z = mid[2] + ez * OUT - nz * 0.06;
      if (buried(x, y, z)) continue;
      const g = cast(x, y, z, -ex, 0, -ez, REACH);
      if (g?.front) continue; // the end is built
      const f = cast(mid[0] + ex * OUT, y, mid[2] + ez * OUT, nx, 0, nz, 0.25);
      if (f) continue; // something stands against the face here: no end one sees
      const back = cast(x, y, z, -nx, 0, -nz, DEEP), d = back ? back.d + 0.06 : DEEP;
      if (d < 0.08) continue;
      const w = (v) => [v[0] - nx * d, v[1], v[2] - nz * d];
      quads.push({ a: lo, b: hi, c: w(hi), d: w(lo), n: [ex, ez], part: part[q], id: id[q], drop: d, end: true });
    }
  };
  for (const e of edges.values()) {
    if (e < 0) continue;
    free++;
    const q = Math.floor(e / 3), c = e % 3, o = q * 9, a = [0, 1, 2].map((i) => P[o + c * 3 + i]), b = [0, 1, 2].map((i) => P[o + ((c + 1) % 3) * 3 + i]), third = [0, 1, 2].map((i) => P[o + ((c + 2) % 3) * 3 + i]);
    const ex = b[0] - a[0], ez = b[2] - a[2], flat = Math.hypot(ex, ez), len = Math.hypot(flat, b[1] - a[1]);
    if (Math.abs(b[1] - a[1]) > 4 * flat) { end(q, a, b, third); continue; }
    if (flat < 0.03) continue;
    const up = normal[q * 3 + 1];
    if (up < -0.3) continue; // a ceiling
    // The side the edge looks to: away from its face (a tread), or the way the face itself looks (a wall's foot).
    let nx, nz;
    if (up > 0.5) { nx = -ez / flat; nz = ex / flat; if ((third[0] - a[0]) * nx + (third[2] - a[2]) * nz > 0) { nx = -nx; nz = -nz; } } else {
      // A wall's top: the face lies under its edge, judged where the face's third corner stands (an edge may run steeply).
      const along = ((third[0] - a[0]) * ex + (third[2] - a[2]) * ez) / (flat * flat);
      if (third[1] < a[1] + (b[1] - a[1]) * along) continue;
      nx = normal[q * 3]; nz = normal[q * 3 + 2]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    }
    const m = Math.max(1, Math.ceil(len / PIECE));
    for (let i = 0; i < m; i++) {
      const p = (f) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f), f0 = i / m, f1 = (i + 1) / m, mid = p((f0 + f1) / 2);
      const x = mid[0] + nx * OUT, z = mid[2] + nz * OUT;
      if (buried(x, mid[1] + 0.01, z)) continue;
      const h = cast(x, mid[1] + 0.01, z, 0, -1, 0, MOST);
      // Nothing under it at all: a hole right through, closed as deep as the faces beside it (closeEdges).
      if (!h) { if (Math.abs(third[1] - mid[1]) < 3 && !/hillside|banks|outcrop|ways/.test(parts[part[q]].features?.keys?.[id[q]]?.key ?? '')) voids.push({ a: p(f0), b: p(f1), n: [nx, nz], part: part[q], id: id[q], up }); continue; }
      if (!h.front) continue;
      const drop = h.d - 0.01;
      if (drop < LEAST) continue;
      // Down the plane under the edge: where nothing stands behind it, from the edge to below the lowest such place.
      const levels = [0.06, 0.2, ...(drop > 0.5 ? [0.15, 0.4, 0.65, 0.9] : [0.35, 0.75]).map((s) => drop * s)].filter((v) => v < drop).sort((u, v) => u - v);
      let foot = 0;
      levels.forEach((v, k) => { const g = cast(x, mid[1] - v, z, -nx, 0, -nz, REACH + OUT); if (!g || !g.front) foot = k + 1 < levels.length ? levels[k + 1] : drop; });
      if (!foot) continue;
      if (Math.abs(b[1] - a[1]) > flat) foot = drop; // the slanting end of a wall: what is open there widens downwards
      const low = mid[1] - foot;
      quads.push({ a: p(f0), b: p(f1), c: [p(f1)[0], low, p(f1)[2]], d: [p(f0)[0], low, p(f0)[2]], n: [nx, nz], part: part[q], id: id[q], up, drop: foot, below: h.f });
    }
  }
  return { quads, voids, free, count, cast, of: (f) => ({ part: part[f], id: id[f] }) };
}

/** What a face let down under a rim is made of: rock under rock, masonry under the rest. */
const isRock = (key) => /outcrop|rock|boulder/.test(key ?? '');
const ROW = 0.5; // m between a face's rows of vertices

/**
 * The faces that close the open edges of `parts` (openEdges; twice, for a
 * face may leave an end open), as one part's geometry: indexed quads with
 * flat normals, `rock` per vertex.
 */
export function closeEdges(parts) {
  const all = [];
  for (let round = 0; round < 2; round++) {
    const got = openEdges(round ? [...parts, { geometry: quadGeometry(all).geometry, open: false }] : parts);
    // Over a void, down to the foot of the nearest face within NEAR; those beside no other are left (the works' own outline).
    const known = got.quads.filter((q) => !q.end).map((q) => ({ x: (q.a[0] + q.b[0]) / 2, z: (q.a[2] + q.b[2]) / 2, y: q.a[1], foot: q.d[1] }));
    for (let left = got.voids, more = true; more;) {
      more = false;
      const next = [], add = [];
      for (const v of left) {
        const x = (v.a[0] + v.b[0]) / 2, z = (v.a[2] + v.b[2]) / 2;
        let best = null, d = NEAR;
        for (const k of known) { const e = Math.hypot(k.x - x, k.z - z); if (e < d && k.foot < Math.min(v.a[1], v.b[1]) - LEAST) { d = e; best = k; } }
        if (!best) { next.push(v); continue; }
        got.quads.push({ ...v, c: [v.b[0], best.foot, v.b[2]], d: [v.a[0], best.foot, v.a[2]], drop: v.a[1] - best.foot });
        add.push({ x, z, y: v.a[1], foot: best.foot });
      }
      if (add.length) { known.push(...add); left = next; more = true; }
    }
    // Neighbouring pieces come down to one level where they share an end.
    const foot = new Map(), at = (v, n) => `${v.map((k) => Math.round(k * 100)).join()},${Math.round(Math.atan2(n[1], n[0]) * 3)}`;
    for (const q of got.quads) if (!q.end) for (const [v, w] of [[q.a, q.d], [q.b, q.c]]) { const k = at(v, q.n); foot.set(k, Math.min(foot.get(k) ?? Infinity, w[1])); }
    for (const q of got.quads) {
      if (!q.end) { q.d[1] = foot.get(at(q.a, q.n)) - FOOT; q.c[1] = foot.get(at(q.b, q.n)) - FOOT; }
      q.key = parts[q.part].features?.keys?.[q.id]?.key ?? parts[q.part].features?.keys?.[q.id];
      all.push(q);
    }
  }
  return { ...quadGeometry(all), quads: all };
}

function quadGeometry(quads) {
  const pos = [], nor = [], rock = [], idx = [];
  for (const q of quads) {
    const m = Math.max(1, Math.ceil(Math.max(q.a[1] - q.d[1], q.b[1] - q.c[1]) / ROW)), base = pos.length / 3, is = isRock(q.key) ? 1 : 0;
    const u = q.b.map((v, i) => v - q.a[i]), w = q.d.map((v, i) => v - q.a[i]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1;
    const s = N[0] * q.n[0] + N[2] * q.n[1] >= 0 ? 1 : -1;
    for (let r = 0; r <= m; r++) for (const [t, f] of [[q.a, q.d], [q.b, q.c]]) { pos.push(...t.map((v, i) => v + ((f[i] - v) * r) / m)); nor.push(...N.map((v) => (v * s) / l)); rock.push(is); }
    for (let r = 0; r < m; r++) { const a = base + r * 2, b = a + 1, c = a + 3, d = a + 2; idx.push(...(s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c])); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  geometry.setIndex(idx);
  return { geometry, rock };
}

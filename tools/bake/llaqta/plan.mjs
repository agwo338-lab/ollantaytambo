// Frozen plans of the llaqta's areas (data/sites/<site>/plan/*.json): inside
// an area's ring the bake builds what its plan says and decides nothing. A
// plan is drawn on the laser scan (tools/cast/plan/, README there) in scene
// metres: the ring and lines of its walls, a level for each face between
// them, its houses, free-standing walls and stairs.
//
// The rest of the llaqta is still built from the traced lines by the rules of
// ./network.mjs. splicePlans() joins the two: the rules' network is cut away
// inside the rings; a line of it running along a ring within SNAP (the same
// wall traced twice) moves onto the ring; loose ends near a ring run on to
// it; then the plan's own lines go in as they are.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { SITE_DATA } from '../../../src/shared/config.js';
import { inRing } from '../features.mjs';
import { loadLinks } from './links.mjs';
import { jointed, rockMesh, smax, weathered } from '../rock.mjs';
import { closestOnSeg, faces as polygonize, intersect, nodeLines, rayHit } from './planar.mjs';

const SNAP = 1.2; // m: a traced line this near a ring, and along it, is the ring's own wall
const REACH = 2.5; // m: a loose end this near a ring runs on to it
const COS = Math.cos((20 * Math.PI) / 180);
const PLANNED = new Set(['plan', 'seam', 'open']);
const xz = ([x, z]) => ({ x, z });
const dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

/** The site's plans; keys are `plan:<sector>/<name>`. The ways between their levels (./links.mjs) join them: `stairs`, and `flying`. */
export function loadPlans(dir = `${SITE_DATA}/plan`) {
  if (!existsSync(dir)) return [];
  const links = loadLinks();
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((file) => {
    const d = JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')), key = (n) => `plan:${d.sector}/${n}`;
    const line = (name, l, closed) => {
      const pts = l.points.map(xz);
      if (closed) pts.push({ ...pts[0] });
      return { key: key(name), pts, seen: l.seen, open: l.open ?? [], batter: l.batter ?? null };
    };
    return {
      sector: d.sector, label: d.label, source: d.source, evidence: d.evidence, basis: d.basis, // (the last two: a plan of ground the scan does not see)
      ring: d.ring.points.map(xz),
      lines: [line('ring', d.ring, true), ...Object.entries(d.lines).map(([n, l]) => line(n, l, false))],
      levels: d.levels.map((l) => ({ ...l, key: key(l.name), at: xz(l.at) })),
      houses: (d.houses ?? []).map((h) => ({ ...h, key: key(h.id), ring: h.ring.map(xz) })),
      free: (d.free ?? []).map((w) => ({ ...w, key: key(w.name), points: w.points.map(xz) })),
      rocks: (d.rocks ?? []).map((r) => ({ ...r, key: key(r.name) })),
      boulders: (d.boulders ?? []).map((b) => ({ ...b, key: key(b.name) })),
      stairs: [...(d.stairs ?? []).map((s) => ({ ...s, key: key(s.name), points: s.points.map(xz) })), ...links.filter((l) => l.area === d.sector && l.form === 'flight')],
      flying: links.filter((l) => l.area === d.sector && l.form === 'flying'),
    };
  });
}

export const inPlans = (plans, x, z) => plans.some((p) => inRing(p.ring, x, z));

/** The stretches of a polyline outside every ring (at least `min` long). */
export function outsidePlans(plans, pts, min = 0.5) {
  let runs = [pts];
  for (const p of plans) runs = runs.flatMap((r) => cutRing(r, p.ring));
  return runs.filter((r) => { let L = 0; for (let i = 1; i < r.length; i++) L += dist(r[i - 1], r[i]); return L >= min; });
}

/** On the ring itself (a line of a neighbouring plan that shares it): neither cut away nor moved. */
const onRing = (ring, p) => ring.some((a, k) => closestOnSeg(p, a, ring[(k + 1) % ring.length]).d < 0.05);

function cutRing(pts, ring) {
  const out = [];
  let run = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], ts = [0, 1];
    for (let k = 0; k < ring.length; k++) { const h = intersect(a, b, ring[k], ring[(k + 1) % ring.length]); if (h && h.t > 0 && h.t < 1) ts.push(h.t); }
    ts.sort((p, q) => p - q);
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - ts[k - 1] < 1e-7) continue;
      const at = (t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }), p = at(ts[k - 1]), q = at(ts[k]), m = at((ts[k - 1] + ts[k]) / 2);
      if (inRing(ring, m.x, m.z) && !onRing(ring, m)) { run = null; continue; }
      if (run) run.push(q); else out.push((run = [p, q]));
    }
  }
  return out;
}

/** The rules' network N with the plans in place of what it drew inside their rings. */
export function splicePlans(N, plans) {
  if (!plans.length) return N;
  let { V, E } = N;
  for (const plan of plans) {
    const R = plan.lines[0].pts; // closed
    const S = [0]; for (let k = 1; k < R.length; k++) S.push(S[k - 1] + dist(R[k - 1], R[k]));
    const near = (p) => {
      let best = null;
      for (let k = 1; k < R.length; k++) { const c = closestOnSeg(p, R[k - 1], R[k]); if (!best || c.d < best.d) best = { ...c, k, s: S[k - 1] + c.t * (S[k] - S[k - 1]) }; }
      return best;
    };
    // The pieces of each edge outside the ring, one per tag, in the tag's direction.
    const pieces = [];
    for (const e of E) for (const [a, b] of cutRing([V[e.a], V[e.b]], plan.ring).flatMap((r) => r.slice(1).map((q, i) => [r[i], q]))) pieces.push({ a, b, tags: e.tags });
    // Vertices of pieces running along the ring move onto it.
    const id = (p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`, snap = new Map();
    for (const p of pieces) {
      if (p.tags.some((t) => PLANNED.has(t.tag.cls))) continue; // another plan's line stays where it was fitted
      const na = near(p.a), nb = near(p.b), L = dist(p.a, p.b) || 1;
      if (na.d > SNAP || nb.d > SNAP) continue;
      const mid = near({ x: (p.a.x + p.b.x) / 2, z: (p.a.z + p.b.z) / 2 }), u = R[mid.k - 1], v = R[mid.k], l = dist(u, v);
      p.along = L < 0.4 || Math.abs(((v.x - u.x) * (p.b.x - p.a.x) + (v.z - u.z) * (p.b.z - p.a.z)) / (l * L)) >= COS;
      if (p.along) { snap.set(id(p.a), na); snap.set(id(p.b), nb); }
    }
    const at = (p) => { const n = snap.get(id(p)); if (!n) return p; const u = R[n.k - 1], v = R[n.k]; return { x: u.x + (v.x - u.x) * n.t, z: u.z + (v.z - u.z) * n.t, s: n.s }; };
    const total = S.at(-1), lines = [];
    const push = (pts, tags) => { for (const t of tags) lines.push({ pts: t.fwd ? pts : pts.slice().reverse(), tag: t.tag }); };
    for (const p of pieces) {
      const a = at(p.a), b = at(p.b);
      if (!p.along) { push([a, b], p.tags); continue; }
      // Along the ring, through its corners, the short way round.
      let d = b.s - a.s; if (d > total / 2) d -= total; if (d < -total / 2) d += total;
      const mids = [];
      for (let k = 1; k < R.length; k++) for (const w of [-total, 0, total]) { const o = (S[k] + w - a.s) / (d || 1); if (o > 1e-6 && o < 1 - 1e-6) mids.push([o, R[k]]); }
      push([a, ...mids.sort((x, y) => x[0] - y[0]).map((m) => m[1]), b], p.tags);
    }
    // Loose ends near the ring run on to it (along their line, else straight across).
    let G = nodeLines(lines, 0.02);
    const deg = new Int32Array(G.V.length); for (const e of G.E) { deg[e.a]++; deg[e.b]++; }
    const extra = [];
    for (const e of G.E) for (const [i, j] of [[e.a, e.b], [e.b, e.a]]) {
      if (deg[i] !== 1 || e.tags.some((t) => PLANNED.has(t.tag.cls))) continue;
      const p = G.V[i], q = G.V[j], n = near(p);
      if (n.d < 0.02 || n.d > REACH) continue;
      const l = dist(p, q) || 1, dir = { x: (p.x - q.x) / l, z: (p.z - q.z) / l };
      let hit = null;
      for (let k = 1; k < R.length; k++) { const t = rayHit(p, dir, R[k - 1], R[k]); if (t !== null && t !== undefined && t > 0 && t <= 1.5 * REACH && (hit === null || t < hit)) hit = t; }
      const to = hit !== null ? { x: p.x + dir.x * hit, z: p.z + dir.z * hit } : { x: R[n.k - 1].x + (R[n.k].x - R[n.k - 1].x) * n.t, z: R[n.k - 1].z + (R[n.k].z - R[n.k - 1].z) * n.t };
      for (const t of e.tags) extra.push({ pts: (t.fwd ? e.b : e.a) === i ? [p, to] : [to, p], tag: t.tag });
    }
    // The plan's lines, segment by segment: 'plan' where a wall stands, 'seam' where the scan shows none,
    // 'open' where none may be built though the levels differ (a monument's rock stands there, with a cave under it).
    const own = plan.lines.flatMap((l) => l.pts.slice(1).map((q, i) => ({ pts: [l.pts[i], q], tag: { key: l.key, cls: l.open.includes(i) ? 'open' : l.seen[i] == null ? 'seam' : 'plan', batter: l.batter?.[i] ?? null } })));
    G = nodeLines([...lines, ...extra, ...own], 0.02);
    ({ V, E } = G);
  }
  return { ...N, V, E, F: polygonize({ V, E }) };
}

/**
 * The level of a plan's face at a point: its plane where the scan shows it tilted; or, for a terrace, the head of the
 * wall that holds it (`along`: polylines of x, z, y) at the nearest point of that wall, rising by `tilt` away from it;
 * or, for a slope strewn with boulders, the ground between them (`rough`: heights on a grid).
 */
export const planeAt = (l) => (l.rough ? gridAt(l.rough) : l.along ? alongAt(l) : l.plane ? (x, z) => l.plane.y + l.plane.gx * (x - l.plane.x) + l.plane.gz * (z - l.plane.z) : () => l.y);

function gridAt({ box, step, h }) {
  const nx = h[0].length, nz = h.length;
  return (x, z) => {
    const fx = Math.min(nx - 1.000001, Math.max(0, (x - box[0]) / step)), fz = Math.min(nz - 1.000001, Math.max(0, (z - box[1]) / step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    return (h[j][i] * (1 - u) + h[j][i + 1] * u) * (1 - v) + (h[j + 1][i] * (1 - u) + h[j + 1][i + 1] * u) * v;
  };
}

function alongAt({ along, tilt = 0 }) {
  // (Between the heads of two walls the tread slopes from the one to the other: the nearer weighs more, and at a wall
  // its own head holds. The same rule as tools/cast/plan/fit.py, level_along.)
  const lines = along.map((q) => q.slice(1).map((b, i) => [xz([q[i][0], q[i][1]]), xz([b[0], b[1]]), q[i][2], b[2]]));
  return (x, z) => {
    let D = Infinity, W = 0, Y = 0;
    for (const segs of lines) {
      let d = Infinity, y = 0;
      for (const [a, b, ya, yb] of segs) { const c = closestOnSeg({ x, z }, a, b); if (c.d < d) { d = c.d; y = ya + (yb - ya) * c.t; } }
      const w = 1 / (d + 0.3) ** 3;
      W += w; Y += w * y; D = Math.min(D, d);
    }
    return Y / W + tilt * D;
  };
}

/** How far along n from p, on the stair `path`, a line of the plan stands beside it (not one the stair crosses), or Infinity. */
export function planLineBeside(plan, p, n, path) {
  let best = Infinity;
  for (const l of plan.lines) for (let i = 1; i < l.pts.length; i++) {
    const t = rayHit(p, n, l.pts[i - 1], l.pts[i]);
    if (t !== null && t !== undefined && t > 0 && t < best && !path.some((q, k) => k && intersect(path[k - 1], q, l.pts[i - 1], l.pts[i]))) best = t;
  }
  return best;
}

/**
 * A plan's bare rock ({ origin, u, n, s, o, y }: the scan's surface on a grid
 * along a line) as a mesh: broken a little between the measured points as
 * granite is, its edges run down out of sight into the ground, the stair and
 * the wall round it. `box` with `h` is a wide face on the scene's own grid,
 * null outside its outline.
 */
export function rockGeometry(r, { noise, groundAt }) {
  if (r.wrap) return wrappedRock(r, groundAt);
  if (r.box) return rockFace(r, { noise, groundAt });
  const S = subdivide(r.s), O = subdivide(r.o), at = (i, j) => {
    const [i0, fi] = S[i], [j0, fj] = O[j], g = (a, b) => r.y[Math.min(a, r.s.length - 1)][Math.min(b, r.o.length - 1)];
    const s = lerp(r.s[i0], r.s[Math.min(i0 + 1, r.s.length - 1)], fi), o = lerp(r.o[j0], r.o[Math.min(j0 + 1, r.o.length - 1)], fj);
    const y = lerp(lerp(g(i0, j0), g(i0, j0 + 1), fj), lerp(g(i0 + 1, j0), g(i0 + 1, j0 + 1), fj), fi);
    return { x: r.origin[0] + r.u[0] * s + r.n[0] * o, y, z: r.origin[1] + r.u[1] * s + r.n[1] * o };
  };
  const ni = S.length, nj = O.length, P = [];
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    const p = at(i, j), k = 0.22 * (noise(p.x * 1.7, p.z * 1.7 + p.y, 71) - 0.5);
    p.y += k;
    if (i === 0 || i === ni - 1 || j === 0 || j === nj - 1) p.y = Math.min(p.y, groundAt(p.x, p.z)) - 0.5;
    P.push(p);
  }
  const idx = [], tri = (a, b, c) => idx.push(a, b, c);
  // Up: u × n points down or up with the grid's hand.
  const flip = r.u[1] * (r.n[0] * (r.o.at(-1) - r.o[0])) - r.u[0] * (r.n[1] * (r.o.at(-1) - r.o[0])) < 0;
  for (let i = 0; i + 1 < ni; i++) for (let j = 0; j + 1 < nj; j++) {
    const a = i * nj + j, b = a + nj, c = b + 1, d = a + 1;
    if (flip) { tri(a, c, b); tri(a, d, c); } else { tri(a, b, c); tri(a, c, d); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.y, p.z]), 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}
/**
 * A rock whose faces were read from the side (tools/cast/plan/wrap.py): `wrap`
 * holds how far they stand from an upright axis, by bearing and height, so
 * that they may overhang; its head is the grid `h` seen from above, under
 * `cap` (by bearing) and `head` where masonry stands on it.
 */
function wrappedRock({ box, step, h, wrap: { axis, a, y, r, cap, head = Infinity, back = 1.5 }, name }, groundAt) {
  const at = (v, n) => Math.max(0, Math.min(n - 1, v)), deg = 180 / Math.PI;
  const rows = (j, i) => r[at(j, y[2])][at(i, a[2])];
  // The head beyond what was seen of it: as beside it.
  const head_ = h.map((q) => [...q]);
  for (let more = true, pass = 0; more && pass < 60; pass++) { more = false; const was = head_.map((q) => [...q]); was.forEach((q, j) => q.forEach((v, i) => {
    if (v !== null) return; const near = [q[i - 1], q[i + 1], was[j - 1]?.[i], was[j + 1]?.[i]].filter((x) => x !== null && x !== undefined);
    if (near.length) head_[j][i] = near.reduce((x, w) => x + w, 0) / near.length; else more = true;
  })); }
  const grid = (j, i) => head_[at(j, h.length)][at(i, h[0].length)];
  const mixed = (f, u, v) => { const j = Math.floor(u), i = Math.floor(v), s = u - j, t = v - i; return lerp(lerp(f(j, i), f(j, i + 1), t), lerp(f(j + 1, i), f(j + 1, i + 1), t), s); };
  const grain = weathered(0.07, name.length), most = Math.max(...r.flat());
  // Broad flakes come away along the joints; between them the face keeps the scan's shape.
  const flakes = jointed({ dir: 0.5, size: [2.6, 2.2, 2.1], tilt: [0.5, -0.4], step: 0.16, open: [0.1, 0.3], arris: 0.16, seed: 80 + name.length });
  const field = (px, py, pz) => {
    const dx = px - axis[0], dz = pz - axis[1], rho = Math.hypot(dx, dz), b = (((Math.atan2(dz, dx) * deg - a[0]) % 360) + 360) % 360, n = b / a[1];
    // Beyond the arc it goes `back` metres behind the axis, under what stands there.
    const out = n > a[2] - 1 ? rho - back : rho - mixed(rows, (py - y[0]) / y[1], n);
    const over = Math.min(out < -0.95 ? head : Infinity, cap ? along(cap, n <= a[2] - 1 ? b + a[0] : Infinity) : head);
    const top = mixed(grid, (pz - box[1]) / step, (px - box[0]) / step);
    return smax(out * 0.9, (py - Math.min(top, over)) * 0.8, 0.25) + flakes(px, py, pz) + grain(px, py, pz);
  };
  const R = most + 0.5, y0 = Math.min(y[0], groundAt(axis[0], axis[1])) - 0.9;
  return rockMesh({ box: { x0: axis[0] - R, x1: axis[0] + R, z0: axis[1] - R, z1: axis[1] + R, y0, y1: y[0] + y[1] * (y[2] - 1) + 1.2 }, cell: 0.17, field, keep: (px, py, pz) => py > groundAt(px, pz) - 0.5 });
}
const along = (list, u) => { let i = 1; while (i < list.length - 1 && u > list[i][0]) i++; const [p, q] = [list[i - 1], list[i]]; return lerp(p[1], q[1], Math.max(0, Math.min(1, (u - p[0]) / (q[0] - p[0])))); };
function rockFace({ box, step, h }, { noise, groundAt }) {
  const nz = h.length, nx = h[0].length, id = new Map(), P = [], idx = [], known = (i, j) => (h[j]?.[i] ?? null) !== null;
  // Quads whose four corners are known; each split across the diagonal that bends less.
  const cell = (i, j) => known(i, j) && known(i + 1, j) && known(i, j + 1) && known(i + 1, j + 1);
  const point = (i, j) => {
    const key = j * nx + i;
    if (id.has(key)) return id.get(key);
    const x = box[0] + i * step, z = box[1] + j * step, rim = !(cell(i, j) && cell(i - 1, j) && cell(i, j - 1) && cell(i - 1, j - 1));
    let y = h[j][i] + 0.12 * (noise(x * 1.7, z * 1.7 + h[j][i], 71) - 0.5);
    if (rim) y = Math.min(y, groundAt(x, z)) - 0.5;
    P.push(x, y, z); id.set(key, P.length / 3 - 1);
    return P.length / 3 - 1;
  };
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    if (!cell(i, j)) continue;
    const a = point(i, j), b = point(i, j + 1), c = point(i + 1, j + 1), d = point(i + 1, j);
    if (Math.abs(h[j][i] - h[j + 1][i + 1]) < Math.abs(h[j + 1][i] - h[j][i + 1])) idx.push(a, b, c, a, c, d);
    else idx.push(a, b, d, b, c, d);
  }
  // The outline follows the grid in steps; hung to the ground they would stand as ribs, so it is rounded.
  let V = [], T = [];
  for (let i = 0; i < P.length; i += 3) V.push([P[i], P[i + 1], P[i + 2]]);
  for (let i = 0; i < idx.length; i += 3) T.push([idx[i], idx[i + 1], idx[i + 2]]);
  const uses = new Map(), edge = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  for (const t of T) for (let k = 0; k < 3; k++) { const e = edge(t[k], t[(k + 1) % 3]); uses.set(e, (uses.get(e) ?? 0) + 1); }
  const beside = V.map(() => []);
  for (const [e, c] of uses) if (c === 1) { const [a, b] = e.split(',').map(Number); beside[a].push(b); beside[b].push(a); }
  for (let pass = 0; pass < 16; pass++) V = V.map((q, i) => (beside[i].length === 2 ? [0, 1, 2].map((c) => q[c] / 2 + (V[beside[i][0]][c] + V[beside[i][1]][c]) / 4) : q));
  // The stations just inside follow it, or the steps would show in them.
  const near = V.map(() => new Set()), ring = beside.map((l) => (l.length ? 0 : 9));
  for (const [a, b, c] of T) { near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); }
  for (let r = 1; r < 4; r++) for (let i = 0; i < V.length; i++) if (ring[i] === 9 && [...near[i]].some((j) => ring[j] === r - 1)) ring[i] = r;
  for (let pass = 0; pass < 8; pass++) V = V.map((q, i) => {
    if (!ring[i] || ring[i] === 9) return q;
    let x = 0, z = 0, y = 0, n = 0; for (const j of near[i]) { x += V[j][0]; z += V[j][2]; if (ring[j]) { y += V[j][1]; n++; } }
    return [(q[0] + x / near[i].size) / 2, n && pass < 4 ? (q[1] + y / n) / 2 : q[1], (q[2] + z / near[i].size) / 2];
  });
  // The tall faces between two stations are divided and broken along their normals: broad bulges and clefts, then grain.
  T = refine(V, T, 0.6);
  const N = V.map(() => [0, 0, 0]);
  for (const [a, b, c] of T) {
    const u = V[b].map((v, k) => v - V[a][k]), w = V[c].map((v, k) => v - V[a][k]);
    const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q][k] += m[k];
  }
  const at3 = (q, f, seed) => (noise(q[0] * f + q[1] * f * 0.8, q[2] * f - q[1] * f * 0.6, seed) + noise(q[0] * f - q[2] * f, q[1] * f, seed + 1)) / 2;
  V = V.map((q, i) => {
    const l = Math.hypot(...N[i]) || 1, steep = 1 - Math.abs(N[i][1]) / l;
    const cleft = 1 - Math.min(1, Math.abs(at3(q, 0.55, 91) - 0.5) * 9);
    const d = (0.15 + 0.85 * steep) * (1.1 * (at3(q, 0.45, 93) - 0.5) - 0.3 * cleft + 0.3 * (at3(q, 1.6, 95) - 0.5));
    return q.map((v, k) => v + (N[i][k] / l) * d);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(V.flat(), 3));
  geometry.setIndex(T.flat());
  geometry.computeVertexNormals();
  return geometry;
}
const lerp = (a, b, t) => a + (b - a) * t;
/** The grid's stations and one between each two: [index, fraction]. */
const subdivide = (a) => a.flatMap((_, i) => (i + 1 < a.length ? [[i, 0], [i, 0.5]] : [[i, 0]]));

/** Triangles T over the points V (added to), their edges halved until none is longer than `cell`. */
function refine(V, T, cell) {
  // Longest edges first, on both sides of each at once, so that no crack opens.
  const len = (a, b) => Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1], V[a][2] - V[b][2]);
  for (let pass = 0; pass < 6; pass++) {
    const mid = new Map(), next = [], m = (a, b) => {
      if (len(a, b) <= cell) return -1;
      const k = a < b ? a * 1e5 + b : b * 1e5 + a;
      if (!mid.has(k)) { mid.set(k, V.length); V.push([0, 1, 2].map((c) => (V[a][c] + V[b][c]) / 2)); }
      return mid.get(k);
    };
    for (const [a, b, c] of T) {
      const e = [m(a, b), m(b, c), m(c, a)], n = e.filter((q) => q >= 0).length;
      if (!n) { next.push([a, b, c]); continue; }
      if (n === 3) { next.push([a, e[0], e[2]], [e[0], b, e[1]], [e[2], e[1], c], [e[0], e[1], e[2]]); continue; }
      const P = [a, b, c], r = n === 1 ? e.findIndex((q) => q >= 0) : (e.findIndex((q) => q < 0) + 1) % 3, [u, v, w] = [P[r], P[(r + 1) % 3], P[(r + 2) % 3]];
      if (n === 1) next.push([u, e[r], w], [e[r], v, w]);
      else { const f = e[r], g = e[(r + 1) % 3]; next.push([f, v, g], [u, f, g], [u, g, w]); }
    }
    T = next;
    if (!mid.size) break;
  }
  return T;
}

/**
 * A plan's boulder (`p`: the corners of a convex block, flat x, y, z) as a mesh: its faces divided to about `cell` metres,
 * the edges worn round and the faces a little uneven, as granite weathers; what lies under the ground left out.
 */
export function boulderGeometry({ p }, { noise, groundAt, cell = 0.7 }) {
  const pts = [];
  for (let i = 0; i < p.length; i += 3) pts.push(new THREE.Vector3(p[i], p[i + 1], p[i + 2]));
  const hull = new ConvexGeometry(pts).getAttribute('position').array, id = new Map(), V = [];
  const vert = (x, y, z) => { const k = `${Math.round(x * 200)},${Math.round(y * 200)},${Math.round(z * 200)}`; if (!id.has(k)) { id.set(k, V.length); V.push([x, y, z]); } return id.get(k); };
  let T = [];
  for (let i = 0; i < hull.length; i += 9) T.push([0, 3, 6].map((k) => vert(hull[i + k], hull[i + k + 1], hull[i + k + 2])));
  T = refine(V, T, cell);
  const near = V.map(() => new Set());
  for (const [a, b, c] of T) { near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); }
  // Edges rounded twice, then roughened at two sizes.
  let W = V;
  for (let k = 0; k < 2; k++) W = W.map((q, i) => { const s = [0, 0, 0]; for (const j of near[i]) for (let c = 0; c < 3; c++) s[c] += W[j][c] / near[i].size; return q.map((v, c) => v + 0.4 * (s[c] - v)); });
  W = W.map((q) => {
    return q.map((v, c) => v + 0.18 * (noise(q[0] * 1.3 + 17 * c, q[2] * 1.3 + q[1] * 1.1, 81 + c) - 0.5));
  });
  const low = W.map(([x, y, z]) => y < groundAt(x, z) - 0.12), index = T.filter((t) => !t.every((i) => low[i])).flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(W.flat(), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

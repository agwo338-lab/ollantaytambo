// The Urubamba and the Kusichaka through whatever ground they cross: a channel
// cut to a level that only falls, its gravel shores, its water and the boulders in it.
//
// The course and the level are one line for the whole region
// (data/regions/<region>/river.json, tools/river-levels.mjs), so that the
// water passes from the corridor into a site's tile without a step; where the
// region beside continues a line, the two are joined. The
// ground about the river is held between a bank rising from the channel's
// edge and a fill under it (river(), as a lift over the model). Its meshes
// and images are too coarse for a shore, so in the channel the ground lies
// SUNK under strips of gravel laid along the line (riverParts), whose edge
// with the water is as fine as their rows.
// Parameters: src/shared/params/river.js.

import * as THREE from 'three';
import { existsSync, readFileSync } from 'node:fs';
import { IS_REGION, joinedRegions, regionOf, SITE, siteFrame, tileHalf } from '../../src/shared/config.js';
import { values } from '../../src/shared/params/index.js';
import { RIVER } from '../../src/shared/params/river.js';
import { collector } from './parts/temple.mjs';

const P = values(RIVER), C = P.channel;
const REACH = 110; // m from the line within which the ground is shaped
const SUNK = 0.8; // m: how far the ground lies under the gravel strips
const DEAD = 0.25; // m: a change of the ground less than this is left out, so that away from the river it stays the model's own to the bit
const CELL = 64;
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** The rivers' lines in the active frame, their points 6 m apart, `pad` m beyond the box: [{ id, label, points: [{ x, z, y, half, wet }] }]. */
function lines(box, pad) {
  const region = IS_REGION ? SITE : regionOf(SITE.id), all = new Map();
  for (const r of joinedRegions(region)) {
    const file = `data/regions/${r.id}/river.json`;
    if (!existsSync(file)) throw new Error(`${file} is missing: run node tools/river-levels.mjs ${r.id}`);
    for (const l of JSON.parse(readFileSync(file, 'utf8')).lines) {
      const had = all.get(l.id);
      // Of two pieces of one river, the one that ends where the other begins comes first.
      if (!had) all.set(l.id, l);
      else { const [a, b] = l.points.at(-1)[2] > had.points[0][2] - 1e-6 ? [l, had] : [had, l]; all.set(l.id, { ...had, points: [...a.points.slice(0, -1), ...b.points] }); }
    }
  }
  const f = IS_REGION ? { x: 0, z: 0, scaleX: 1 } : siteFrame(SITE.id, region);
  const near = (p) => p.x > box.x0 - pad && p.x < box.x1 + pad && p.z > box.z0 - pad && p.z < box.z1 + pad;
  return [...all.values()].map(({ id, label, points }) => {
    const all = points.map(([x, z, y, half, wet]) => ({ x: (x - f.x) / f.scaleX, z: z - f.z, y, half, wet }));
    const pts = all.slice(all.findIndex(near), all.findLastIndex(near) + 1);
    const mid = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, (a[k] + b[k]) / 2]));
    return { id, label, side: id !== 'urubamba', points: all.some(near) ? pts.flatMap((p, i) => (i ? [mid(pts[i - 1], p), p] : [p])) : [] };
  }).filter((l) => l.points.length > 2);
}

/** Rises over the water across the bed: under it at d < wet, on the bar beyond. */
const bedOver = (d, half, wet, bar) => (d < wet ? -C.depth * 2 * wet * (1 - (d / wet) ** 2) : bar * smooth((d - wet) / (half - wet)));

/**
 * @param base (x, z) → the model's ground
 * @param box the ground's extent, { x0, x1, z0, z1 }
 * @returns { lines, at(x, z) → [{ d, y, half, wet, bar }] (each river within REACH, the side rivers first), clear(x, z) (m from the nearest channel's edge),
 *   lift(x, z), face(x, z) (how far a cut bank stands bare), bed(x, z) (its gravel's weight), box, boxes, extent, key }
 */
export function river(base, extent = tile()) {
  const L = lines(extent, 200).sort((a, b) => b.side - a.side);
  const cells = new Map(), key = (i, j) => (i + 4096) * 8192 + j + 4096;
  const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  L.forEach(({ points: line, side }, q) => {
    const n = line.length;
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      p.nx = -(b.z - a.z) / l; p.nz = (b.x - a.x) / l; p.bar = C.bar[side ? 1 : 0];
      const c = Math.max(0, i - 8), e = Math.min(n - 1, i + 8);
      p.fall = (line[c].y - line[e].y) / ((e - c) * 6);
    });
    for (let i = 0; i + 1 < n; i++) {
      const a = line[i], b = line[i + 1];
      for (let u = Math.floor((Math.min(a.x, b.x) - REACH) / CELL); u <= Math.floor((Math.max(a.x, b.x) + REACH) / CELL); u++) for (let v = Math.floor((Math.min(a.z, b.z) - REACH) / CELL); v <= Math.floor((Math.max(a.z, b.z) + REACH) / CELL); v++) {
        const k = key(u, v); if (!cells.has(k)) cells.set(k, L.map(() => []));
        cells.get(k)[q].push(i);
      }
      box.x0 = Math.min(box.x0, a.x - REACH); box.x1 = Math.max(box.x1, a.x + REACH); box.z0 = Math.min(box.z0, a.z - REACH); box.z1 = Math.max(box.z1, a.z + REACH);
    }
  });
  const NONE = [];
  const at = (x, z) => {
    const lists = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!lists) return NONE;
    const out = [];
    lists.forEach((list, q) => {
      const line = L[q].points;
      let e2 = REACH * REACH, hit = null;
      for (const i of list) {
        const a = line[i], b = line[i + 1], ex = b.x - a.x, ez = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))), dx = x - a.x - ex * t, dz = z - a.z - ez * t, e = dx * dx + dz * dz;
        if (e < e2) { e2 = e; hit = [a, b, t]; }
      }
      if (!hit) return;
      const [a, b, t] = hit, m = (k) => a[k] + (b[k] - a[k]) * t;
      out.push({ d: Math.sqrt(e2), y: m('y'), half: m('half'), wet: m('wet'), bar: a.bar });
    });
    return out;
  };
  /** The shaped ground over the model's h. */
  const shaped = (Q, h) => {
    let y = h, channel = Infinity;
    for (const { d, y: w, half, wet, bar } of Q) {
      if (d < half) { channel = Math.min(channel, w + bedOver(d, half, wet, bar) - SUNK); continue; }
      const e = d - half, top = w + bar + C.bank * e - SUNK * (1 - smooth(e / 3)), foot = w + bar - C.fill * e - SUNK * (1 - smooth(e / 3));
      y += smooth((REACH - d) / 25) * (Math.max(foot, Math.min(top, y)) - y);
    }
    return channel < Infinity ? channel : y; // (where two channels meet, the deeper)
  };
  const lift = (x, z) => {
    if (!(x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1)) return 0;
    const Q = at(x, z);
    if (!Q.length) return 0;
    const h = base(x, z), l = shaped(Q, h) - h;
    return Math.sign(l) * Math.max(0, Math.abs(l) - DEAD);
  };
  const clear = (x, z) => at(x, z).reduce((m, q) => Math.min(m, q.d - q.half), Infinity);
  const face = (x, z) => { const e = clear(x, z); return e < -2 || e === Infinity ? 0 : 0.85 * smooth((-lift(x, z) - 1.5) / 5); };
  /** The bed and its bars: gravel (weight, 0 .. 1), up to where the floods reach on the banks. */
  const bed = Object.assign((x, z) => { const e = clear(x, z); return e === Infinity ? 0 : 1 - smooth((e - 0.5) / 3); }, { albedo: P.albedo.gravel });
  /** … for the corners of coarse triangles: short of the channel's edge, where the gravel strips show, and a triangle would carry it up the bank. */
  const coarseBed = (x, z) => { const e = clear(x, z); return e === Infinity ? 0 : 1 - smooth((e + 5) / 4); };
  // Boxes of about 500 m along it, for what is sampled over the shaped ground only.
  const boxes = [];
  for (const { points, side } of L) for (let i = 0; i < points.length; i += 80) { const s = points.slice(i, i + 82), X = s.map((p) => p.x), Z = s.map((p) => p.z); boxes.push({ side, x0: Math.min(...X) - REACH, x1: Math.max(...X) + REACH, z0: Math.min(...Z) - REACH, z1: Math.max(...Z) + REACH }); }
  for (const { label, points } of L) console.log(`${label}: ${((points.length * 6) / 1000).toFixed(1)} km, from ${points[0].y.toFixed(0)} to ${points.at(-1).y.toFixed(0)} m`);
  return { lines: L, at, clear, lift, face, bed, coarseBed, box, boxes, extent, key: P };
}
/** The ground `g` with lifts ({ box, lift }) added to it. */
export function raised(g, lifts) {
  const within = ({ box: b }, x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
  const inside = (x, z) => lifts.some((l) => within(l, x, z));
  const heightAt = (x, z) => { let h = g.heightAt(x, z); for (const l of lifts) if (within(l, x, z)) h += l.lift(x, z); return h; };
  const normalAt = (x, z) => {
    if (!inside(x, z)) return g.normalAt(x, z);
    const e = 1.5;
    const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  };
  return { ...g, heightAt, normalAt, touches: (x, z) => g.touches(x, z) || inside(x, z) };
}

/** The heights `at` as triangles between the corners of a grid of k m from (x0, z0) draw them. */
export const meshed = (at, x0, z0, k) => (x, z) => {
  const i = Math.floor((x - x0) / k), j = Math.floor((z - z0) / k), u = (x - x0) / k - i, v = (z - z0) / k - j, H = (p, q) => at(x0 + p * k, z0 + q * k);
  return u + v <= 1 ? H(i, j) * (1 - u - v) + H(i + 1, j) * u + H(i, j + 1) * v : H(i + 1, j + 1) * (u + v - 1) + H(i, j + 1) * (1 - u) + H(i + 1, j) * (1 - v);
};

/** The active site's tile. */
const tile = () => { const h = tileHalf(SITE); return { x0: -h, x1: h, z0: -h, z1: h }; };

/** The colour of coarse ground about the river: the ground's own `a`, mixed with the bed's gravel. */
export const gravelled = (R, a, x, z) => { const w = R.coarseBed(x, z); return w > 0 ? a.map((v, k) => v + (P.albedo.gravel[k] - v) * w) : a; };

/** How far (x, z) lies from the ground the river keeps free of trees, m (≤ 0 on it). */
export const riverClear = (R) => (x, z) => (R ? R.clear(x, z) - C.clear : Infinity);

const entry = (key, label, evidence, source, ref, extra = {}) => ({ key: `river:${key}`, label, kind: 'part', evidence, source, ref, article: 'inca-trail', ...extra });
const SOURCE = 'osm';
const WATER = (id, label) => entry(`water:${id}`, label, 'inferred', SOURCE, 'The course is OpenStreetMap\'s; the level is the falling line through the low points of the elevation model, the width a choice for May', { pattern: 'river' });
const SHORE = entry('shore', 'Gravel shore of the river', 'choice', undefined, 'The bed beside the water in May: gravel and sand, its edge drawn by noise');
const BOULDER = entry('boulders', 'Boulders of the river', 'choice', undefined, 'Granite blocks fill the bed of the gorge; how many, their places and sizes are a choice', { kind: 'stone', pattern: 'boulder' });

/** Smooth noise along a line, −1 .. 1. */
const wander = (i, seed) => 0.6 * Math.sin(i * 0.31 + seed) * Math.sin(i * 0.083 + 2.1 * seed) + 0.4 * Math.sin(i * 0.73 + 3.7 * seed);

/**
 * The rivers' water, gravel shores and boulders as parts.
 * @param R river()'s result
 * @param groundAt (x, z) → the finished ground, as its triangles draw it
 * @param albedoAt (x, z) → the ground's colour there, into which the shores fade
 * @param keepOut (x, z, r) → true where no boulder may lie (a bridge's ends)
 * @param mine (x, z) → true where this scene draws them (the corridor: outside its members' tiles)
 */
export function riverParts(R, { groundAt, albedoAt, keepOut = () => false, mine = (x, z) => x > R.extent.x0 && x < R.extent.x1 && z > R.extent.z0 && z < R.extent.z1 }) {
  let seed = 104729;
  const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const B = P.boulders;
  const [small, median, great] = B.size, ball = new THREE.IcosahedronGeometry(1, 1);
  const unit = (() => { // the ball's corners once each
    const p = ball.attributes.position.array, id = new Map(), V = [], T = [];
    for (let i = 0; i < p.length; i += 3) { const k = `${Math.round(p[i] * 1e4)},${Math.round(p[i + 1] * 1e4)},${Math.round(p[i + 2] * 1e4)}`; if (!id.has(k)) { id.set(k, V.length); V.push([p[i], p[i + 1], p[i + 2]]); } T.push(id.get(k)); }
    return { V, T };
  })();
  const inside = (p, i, L) => { const q = L[i + 1]; return !!q && mine((p.x + q.x) / 2, (p.z + q.z) / 2); };
  // (Beyond the stretch the roads of Machu Picchu follow, where hardly anybody comes near it, rows twice as far apart and one boulder in five.)
  const [[x0, x1], [z0, z1]] = B.stretch, seen = (p) => SITE.id === 'machu-picchu' && p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1;
  const steep = (p) => smooth((p.fall - 0.012) / 0.04);

  // --- Boulders: rounded blocks, sunk a third, more of them at the edges and where the river falls fastest ---
  const stones = collector(), wakes = [];
  for (const { points: L, side } of R.lines) for (let i = 0, due = 0; i + 1 < L.length; i++) {
    const p = L[i], { half, wet } = p;
    if (!inside(p, i, L)) continue;
    const share = (seen(p) ? 1 : 0.2) * (B.valley + (1 - B.valley) * smooth((p.fall - 0.006) / 0.01));
    for (due += (6 * share) / (B.each[0] + (B.each[1] - B.each[0]) * steep(p)); due >= 1; due--) {
      const size = Math.min(side ? great / 3 : great, small + (median - small) * Math.exp(0.85 * Math.sqrt(-2 * Math.log(1 - rand() * 0.9999)) * Math.cos(2 * Math.PI * rand()))) / 2;
      const v = (rand() < 0.5 ? -1 : 1) * (rand() < 0.62 ? wet + (half - wet + 1) * (rand() - 0.25) : wet * Math.sqrt(rand()));
      const s = 6 * rand(), ux = p.nz, uz = -p.nx, x = p.x + ux * s + p.nx * v, z = p.z + uz * s + p.nz * v;
      if (keepOut(x, z, size)) continue;
      const foot = p.y + Math.min(0.5, bedOver(Math.abs(v), half, wet, p.bar)), a = rand() * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
      const r = [size, size * (0.55 + 0.25 * rand()), size * (0.65 + 0.3 * rand())], o = [rand() * 50, rand() * 50, rand() * 50];
      const bump = (q) => 1 + B.round * (Math.sin(q[0] * 2.3 + o[0]) * Math.sin(q[1] * 2.9 + o[1]) + Math.sin(q[2] * 2.7 + o[2]) * Math.sin(q[0] * 3.7 + o[1]));
      const y0 = foot + r[1] * (0.25 + 0.3 * rand()), pos = [];
      for (const q of unit.V) { const k = bump(q), X = q[0] * r[0] * k, Z = q[2] * r[2] * k; pos.push(x + X * ca - Z * sa, y0 + q[1] * r[1] * k, z + X * sa + Z * ca); }
      const T = [];
      for (let t = 0; t < unit.T.length; t += 3) { const tri = [unit.T[t], unit.T[t + 1], unit.T[t + 2]]; if (tri.some((k) => pos[k * 3 + 1] > foot - 0.5)) T.push(...tri); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(T); g.computeVertexNormals();
      const shade = 0.8 + 0.3 * rand(), water = p.y;
      // Dark to the splash line, pale above.
      stones.add(g, (X, Y) => { const k = shade * (0.42 + 0.58 * smooth((Y - water - 0.15) / 0.5)); return P.albedo.boulder.map((c) => c * k); }, BOULDER);
      if (Math.abs(v) < wet && size > 0.8) wakes.push({ x, z, r: size, ux, uz });
    }
  }

  // --- The water: a ribbon, its rows across the line; how broken it is and which way it runs go with each corner ---
  const wake = new Map();
  for (const w of wakes) { const k = `${Math.floor(w.x / 16)},${Math.floor(w.z / 16)}`; if (!wake.has(k)) wake.set(k, []); wake.get(k).push(w); }
  const broken = (x, z, p) => {
    let k = 0.62 * steep(p) + 0.12 * smooth((p.fall - 0.002) / 0.01);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const w of wake.get(`${Math.floor(x / 16) + i},${Math.floor(z / 16) + j}`) ?? []) {
      const dx = x - w.x, dz = z - w.z, s = dx * w.ux + dz * w.uz, v = Math.abs(dx * w.uz - dz * w.ux);
      const e = s < 0 ? Math.hypot(s, v) / (w.r * 1.5) : Math.hypot(s / 4.5, v) / (w.r * 1.3);
      k = Math.max(k, 1 - 0.6 * e);
    }
    return Math.min(1, k);
  };
  const u16 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535);
  const water = { pos: [], alb: [], fac: [], ids: [], idx: [] }, shore = { pos: [], alb: [], idx: [] }, keys = [null];
  /** Joins two rows of n + 1 corners, every triangle face up whichever way the line runs. */
  const band = (M, a, b, n) => {
    const up = (i, j, k) => { const [A, E, F] = [i, j, k].map((q) => [M.pos[q * 3], M.pos[q * 3 + 2]]); if ((E[1] - A[1]) * (F[0] - A[0]) - (E[0] - A[0]) * (F[1] - A[1]) < 0) M.idx.push(i, k, j); else M.idx.push(i, j, k); };
    for (let k = 0; k < n; k++) { up(a + k, b + k, a + k + 1); up(a + k + 1, b + k, b + k + 1); }
  };
  for (const { id, label, points: L, side } of R.lines) {
    keys.push(WATER(id, label));
    const across = side ? 4 : 10;
    let row = null;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], live = inside(p, i, L) || (i > 0 && inside(L[i - 1], i - 1, L));
      if (!live) { row = null; continue; }
      if (row && i % 2 && !seen(p) && inside(p, i, L) && i + 1 < L.length) continue;
      const next = { w: water.pos.length / 3, s: [] }, W = p.wet + C.shore + 0.4;
      for (let k = 0; k <= across; k++) {
        const v = W * ((2 * k) / across - 1), x = p.x + p.nx * v, z = p.z + p.nz * v;
        water.pos.push(x, p.y, z); water.alb.push(...P.albedo.water); water.ids.push(keys.length - 1);
        water.fac.push(u16(p.nz * 0.5 + 0.5), u16(-p.nx * 0.5 + 0.5), u16(broken(x, z, p)), 0);
      }
      // The shores: from under the water over the bar to the bank, and down into the ground.
      for (const [q, s] of [[0, -1], [1, 1]]) {
        next.s[q] = shore.pos.length / 3;
        const e = Math.max(p.wet * 0.7, p.wet + C.shore * (side ? 0.5 : 1) * wander(i, q * 5 + (side ? 11 : 1))), h = p.half;
        const top = p.y + p.bar, lie = (v) => groundAt(p.x + p.nx * s * v, p.z + p.nz * s * v);
        // (Beyond the channel's edge it goes under the ground's own triangles.)
        const over = [[e - 2.2, p.y - 0.55, 0.45], [e - 0.35, p.y - 0.07, 0.5], [e + 0.45, p.y + 0.09, 0.7], [e + (h - e) * 0.45, p.y + p.bar * 0.42, 1], [h, top + 0.05, 1.05, 0.35], [h + 1.8, Math.min(top + 1.2, lie(h + 1.8) + 0.05), 1, 0.9], [h + 5, Math.min(top + 3, lie(h + 5)) - 1.2, 1, 1]];
        for (const [v, y, k, w = 0] of over) { const x = p.x + p.nx * s * v, z = p.z + p.nz * s * v, a = w ? albedoAt(x, z) : P.albedo.gravel; shore.pos.push(x, y, z); shore.alb.push(...P.albedo.gravel.map((c, q) => c * k * (1 - w) + a[q] * w)); }
      }
      if (row) { band(water, row.w, next.w, across); for (const q of [0, 1]) band(shore, row.s[q], next.s[q], 6); }
      row = next;
    }
  }
  const mesh = (M) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(M.pos, 3)); g.setIndex(M.idx); g.computeVertexNormals(); return g; };
  const w = mesh(water), s = mesh(shore), n = s.attributes.normal, built = stones.build();
  for (let i = 0; i < w.attributes.normal.count; i++) w.attributes.normal.setXYZ(i, 0, 1, 0);
  const cover = new Float32Array(n.count * 4); // [up, wet, hollow, rock]
  for (let i = 0; i < n.count; i++) { if (n.getY(i) < 0) n.setXYZ(i, 0, 1, 0); cover.set([n.getY(i), 0, 0.5, 0], i * 4); }
  console.log(`Rivers: ${water.idx.length / 3} triangles of water, ${shore.idx.length / 3} of shore, ${built.geometry.index.count / 3} of boulders`);
  const common = { article: 'inca-trail', evidence: 'inferred', bias: 0.05 };
  return [
    { ...common, name: 'river-water', label: 'Río Urubamba', geometry: w, albedo: new Float32Array(water.alb), facing: Uint16Array.from(water.fac), features: { keys, ids: Uint16Array.from(water.ids) },
      surface: 'stone', collide: false, footprint: 0.5, sky: 0.5 },
    { ...common, name: 'river-shore', label: 'Gravel shore of the river', evidence: 'choice', geometry: s, albedo: new Float32Array(shore.alb), features: { keys: [null, SHORE], ids: new Uint16Array(n.count).fill(1) },
      surface: 'soil', cover, collide: 'ground', footprint: 1.5, sky: 0.5 },
    { ...common, name: 'river-boulders', label: 'Boulders of the river', ...built, surface: 'stone', collide: 'solid', footprint: 0.2, sky: 0.25 },
  ];
}

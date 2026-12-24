// Qolqampata, the terraces, palace and great hall at the foot of Saqsaywaman's
// hill, the terraced slope over them and the way up to the fortress
// (data/sites/cusco/plan/qolqampata.json). Its place comes from the church and
// the road round it, the front from photographs and Markham's measures; the
// levels are fitted to the 30 m model.

import { readFileSync } from 'node:fs';
import { SITE_DATA } from '../../../src/shared/config.js';
import { CU_SAQSAYWAMAN, TOWN, values } from '../../../src/shared/params/index.js';
import { inRing, ringDistance } from '../features.mjs';
import { heap, strands } from '../llaqta/strands.mjs';
import { rnd } from '../llaqta/ashlar.mjs';

export const QOLQAMPATA = JSON.parse(readFileSync(`${SITE_DATA}/plan/qolqampata.json`, 'utf8'));
const P = values(CU_SAQSAYWAMAN), Q = P.qolqampata, T = P.terrace;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

const [O, W1] = [QOLQAMPATA.origin, QOLQAMPATA.east], LONG = Math.hypot(W1[0] - O[0], W1[1] - O[1]);
const EAST = [(W1[0] - O[0]) / LONG, (W1[1] - O[1]) / LONG], HILL = [EAST[1], -EAST[0]]; // along the front, and into the hill
const at = (a, b) => [O[0] + EAST[0] * a + HILL[0] * b, O[1] + EAST[1] * a + HILL[1] * b];
const local = (x, z) => { const p = x - O[0], q = z - O[1]; return [p * EAST[0] + q * EAST[1], p * HILL[0] + q * HILL[1]]; };
const ringOf = (r) => r.map(([x, z]) => ({ x, z }));
const STRIPS = QOLQAMPATA.strips, SLOPE = ringOf(QOLQAMPATA.slope.ring), RISE = QOLQAMPATA.slope.rise;

const entry = (key, label, evidence, ref, extra = {}) => ({ key: `qolqampata:${key}`, label, kind: 'wall', evidence, source: 'markham1912', ref, ...extra });

/** Where the way runs: metres from its middle line (Infinity beyond 6 m), over all ways. */
const LEGS = QOLQAMPATA.ways.flatMap((w) => w.points.slice(1).map((b, i) => ({ a: w.points[i], b, half: w.width / 2 })));
export function wayAt(x, z) {
  let best = Infinity;
  for (const { a, b, half } of LEGS) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], t = Math.min(l, Math.max(0, (x - a[0]) * u[0] + (z - a[1]) * u[1]));
    best = Math.min(best, Math.hypot(x - a[0] - u[0] * t, z - a[1] - u[1] * t) - half);
  }
  return best;
}

/** The designed ground: { y, use, strip } within its reach, or null. `natural(x, z)`: the hillside. */
export function qolqampataGround(natural, taken = () => false) {
  const memo = new Map();
  const even = (x, z) => { // the hillside over some 12 m
    const key = `${Math.round(x * 4)},${Math.round(z * 4)}`;
    if (!memo.has(key)) { let s = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) s += natural(x + i * 4, z + j * 4); memo.set(key, s / 25); }
    return memo.get(key);
  };
  const inside = (x, z) => inRing(SLOPE, x, z) && !taken(x, z);
  const levelOf = (x, z, set = 0.9) => {
    const [a, b] = local(x, z);
    if (a < -40 || a > LONG + 40 || b < -80 || b > 95) { if (!inside(x, z)) return null; }
    for (let i = STRIPS.length - 1; i >= 0; i--) { const s = STRIPS[i]; if (b >= s.b[0] + set && b < s.b[1] + set && a > s.a[0] + set && a < s.a[1] - set) return { y: s.y, use: s.use, strip: s }; }
    let y = natural(x, z), use = null;
    if (inside(x, z)) {
      const h = even(x, z), k = Math.floor(h / RISE), t = h / RISE - k, w = smooth(ringDistance(SLOPE, x, z) / 7);
      y = lerp(y, k * RISE + 0.3 * RISE + 0.14 * RISE * t, w); use = w > 0.5 ? 'field' : null;
    }
    // Where the hill stands over a terrace beside it, a bank.
    for (const s of STRIPS) { const da = Math.max(s.a[0] - a, a - s.a[1], 0), db = Math.max(s.b[0] - b, b - s.b[1], 0); if (da < 9 && db < 1) y = Math.min(y, s.y + Math.max(0, da - 0.4) * 0.75 + db * 2); }
    return { y, use };
  };
  return { levelOf, even, inside };
}

/** The walls on the slope's contours, as the plan's: { id, points, foot, held }, the open air on the left. */
function contours({ even, inside }) {
  const S = 2.5, xs = SLOPE.map((p) => p.x), zs = SLOPE.map((p) => p.z), x0 = Math.min(...xs), z0 = Math.min(...zs), nx = Math.ceil((Math.max(...xs) - x0) / S) + 1, nz = Math.ceil((Math.max(...zs) - z0) / S) + 1;
  const H = Array.from({ length: nz }, (_, j) => Array.from({ length: nx }, (_, i) => (inside(x0 + i * S, z0 + j * S) ? even(x0 + i * S, z0 + j * S) : NaN)));
  const all = H.flat().filter(Number.isFinite), out = [];
  for (let k = Math.ceil(Math.min(...all) / RISE); k * RISE < Math.max(...all); k++) {
    const lv = k * RISE, next = new Map(), heads = new Set();
    for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [x0 + a * S, z0 + b * S, H[b][a], `${a},${b}`]);
      if (c.some((q) => !Number.isFinite(q[2]))) continue;
      const cut = [];
      c.forEach((p, e) => { const q = c[(e + 1) % 4]; if ((p[2] < lv) === (q[2] < lv)) return; const f = (lv - p[2]) / (q[2] - p[2]); cut.push({ p: [lerp(p[0], q[0], f), lerp(p[1], q[1], f)], key: [p[3], q[3]].sort().join('|'), up: p[2] < lv }); });
      if (cut.length !== 2) continue;
      // Walking the cell's edges with the sun (x east, z south): from the edge where the ground falls to the one where it rises the high ground is on the right.
      const [s, t] = cut[0].up ? [cut[0], cut[1]] : [cut[1], cut[0]];
      next.set(s.key, { from: s.p, to: t.p, end: t.key }); heads.add(t.key);
    }
    for (const start of [...next.keys()].filter((q) => !heads.has(q))) {
      const line = [next.get(start).from]; let q = start;
      while (next.has(q)) { const e = next.get(q); next.delete(q); line.push(e.to); q = e.end; }
      // Evened, and a corner every 9 m.
      let L = line; for (let r = 0; r < 4; r++) L = L.map((p, i) => (i && i < L.length - 1 ? [(L[i - 1][0] + 2 * p[0] + L[i + 1][0]) / 4, (L[i - 1][1] + 2 * p[1] + L[i + 1][1]) / 4] : p));
      const pts = [L[0]]; for (const p of L) if (Math.hypot(p[0] - pts.at(-1)[0], p[1] - pts.at(-1)[1]) > 9) pts.push(p);
      if (Math.hypot(L.at(-1)[0] - pts.at(-1)[0], L.at(-1)[1] - pts.at(-1)[1]) > 3) pts.push(L.at(-1)); else pts[pts.length - 1] = L.at(-1);
      const mid = pts[pts.length >> 1], m2 = pts[(pts.length >> 1) - 1] ?? pts[0], u = [mid[0] - m2[0], mid[1] - m2[1]], l = Math.hypot(...u) || 1, c = [(mid[0] + m2[0]) / 2, (mid[1] + m2[1]) / 2];
      if (even(c[0] - (u[1] / l) * 3, c[1] + (u[0] / l) * 3) < lv) pts.reverse();
      if (pts.length > 2) out.push({ id: `qolqampata-slope-${k}-${out.length}`, points: pts, foot: pts.map(() => lv - 0.56 * RISE), held: pts.map(() => lv + 0.3 * RISE) });
    }
  }
  return out;
}

/** Its walls, laid with `m` (../dry-stone.mjs); returns the slope's walls and the sunk ways ({ mid, u, n, half, d0, len, floor, held }). */
export function qolqampataWalls(m, ground) {
  const colour = Q.stone, corridors = [], fit = entry('wall', 'Terrace walls of Qolqampata', 'inferred', 'Order of the terraces after photographs and Markham; levels fitted to the ground', { pattern: 'carved' });
  const keys = {
    ledge: entry('front', 'Lower front wall of Qolqampata', 'sourced', 'Large rounded blocks closely fitted, before a narrow ledge (photographs); height by eye', { pattern: 'carved' }),
    garden: entry('niches', 'Niched wall of Qolqampata', 'sourced', '67.7 m long and 4.9 m high, with eight openings, the third from the west a doorway to a stair, the others blind (Markham 1912); double jambs of dressed stone (photographs)', { pattern: 'carved' }),
  };
  const slope = entry('slope', 'Terraces between Qolqampata and Saqsaywaman', 'inferred', 'Terraces covered the hill down to Qolqampata (Mar and Beltrán-Caballero 2014); lines drawn by rule along the slope', { pattern: 'carved', source: 'marBeltran2014' });
  for (const s of STRIPS) {
    const side = (a, from, to) => { const n = Math.max(1, Math.round(Math.abs(to - from) / 4)); return Array.from({ length: n + 1 }, (_, i) => [a, lerp(from, to, i / n)]); };
    const line = [...side(s.a[1], s.b[1] + 0.8, s.b[0]), ...side(s.a[0], s.b[0], s.b[1] + 0.8)];
    const C = line.map(([a, b], i) => {
      const o = 0.5, corner = b === s.b[0], out = [a === s.a[1] ? a + o : a - o, corner ? b - o : b];
      let y = ground.levelOf(...at(...out))?.y ?? s.y;
      if (corner) y = Math.min(y, ground.levelOf(...at(lerp(s.a[0], s.a[1], 0.5), s.b[0] - o))?.y ?? s.y);
      return { p: at(a, b), foot: Math.min(y, s.y - 0.2), held: s.y, i };
    });
    const front = C.findIndex((c) => c.p[0] === at(s.a[1], s.b[0])[0]), high = s.y - C[front].foot, stone = s.stone ?? 0.95;
    const run = { thick: 1.1, lean: T.lean, courses: Math.max(2, Math.round((high + 0.6) / stone)), grade: 0.93, breast: T.breast, bury: 0.35, back: false, key: keys[s.id] ?? fit, colour, great: 0.18, plain: s.id !== 'ledge' };
    if (!s.niches) { m.wall(`qolqampata|${s.id}`, C, run); continue; }
    let before = 0; for (let i = 0; i < front; i++) before += Math.hypot(C[i + 1].p[0] - C[i].p[0], C[i + 1].p[1] - C[i].p[1]);
    const N = Q.niche, len = s.a[1] - s.a[0];
    const openings = Array.from({ length: s.niches.count }, (_, i) => { const door = i === s.niches.door - 1; return { s: before + len - ((i + 0.5) * len) / s.niches.count, width: door ? Q.door.width : N.width, height: door ? Q.door.height : N.height, sill: door ? 0.1 : N.sill, depth: N.depth, double: true, frame: N.frame, door }; });
    for (const d of m.pierced(`qolqampata|${s.id}`, C, run, openings, { colour: colour.map((v) => v * 1.04), key: keys.garden })) {
      // The steep narrow stair behind the doorway.
      const up = s.y - d.foot, n = Math.round(up / 0.29), tread = 0.31, d0 = run.thick + 0.25, l = n * tread, w = Q.door.width[0] + 0.1, way = (a, b) => [d.at[0] + d.u[0] * a + d.n[0] * b, d.at[1] + d.u[1] * a + d.n[1] * b];
      for (let i = 0; i < n; i++) m.step(way(0, d0 + (i + 0.5) * tread), d.n, d.u, w, tread, d.foot + ((i + 1) * up) / n, d.foot - 0.4, colour, keys.garden);
      for (const k of [-1, 1]) m.wall(`qolqampata|door|${k}`, [{ p: way(k * w / 2, run.thick - 0.1), foot: d.foot, held: s.y }, { p: way(k * w / 2, d0 + l + 0.5), foot: d.foot + 0.3, held: s.y }][k > 0 ? 'reverse' : 'slice'](), { ...run, thick: 0.8, lean: 0.02, courses: 7, bury: 0.3 });
      corridors.push({ mid: d.at, u: d.u, n: d.n, half: w / 2 + 0.4, d0, len: l, floor: d.foot, held: s.y });
    }
  }
  const lines = contours(ground);
  for (const w of lines) m.wall(w.id, w.points.map((p, i) => ({ p, foot: w.foot[i], held: w.held[i] })), { thick: 1.2, lean: T.lean, courses: Math.round(3.4 / T.far), grade: 0.92, breast: 0.15, bury: 0.35, back: false, key: slope, great: 0.2, plain: true });
  const strips = STRIPS.map((s) => ({ id: `qolqampata-${s.id}`, points: [at(s.a[1], s.b[1]), at(s.a[1], s.b[0]), at(s.a[0], s.b[0]), at(s.a[0], s.b[1])], foot: [s.y - 2, s.y - 2, s.y - 2, s.y - 2], held: [s.y, s.y, s.y, s.y] }));
  return { lines, strips, corridors };
}

/** Flights of steps where the ways cross the terrace walls. */
export function wayFlights(m, walls, groundAt) {
  const key = entry('way', 'Steps on the way up to Saqsaywaman', 'inferred', 'A zigzag road rose from Qolqampata "ascending in places by stone steps" (Squier 1877); its line is a choice', { source: 'squier1877', kind: 'stairs', pattern: 'carved' });
  let n = 0;
  for (const way of QOLQAMPATA.ways) for (let i = 0; i + 1 < way.points.length; i++) {
    const [p, q] = [way.points[i], way.points[i + 1]];
    for (const w of walls) for (let k = 0; k + 1 < w.points.length; k++) {
      const [a, b] = [w.points[k], w.points[k + 1]], d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]);
      if (Math.abs(d) < 1e-6) continue;
      const s = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d, t = ((a[0] - p[0]) * (q[1] - p[1]) - (a[1] - p[1]) * (q[0] - p[0])) / d;
      if (s < 0 || s > 1 || t < 0 || t > 1) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], along = u[0] * (q[0] - p[0]) + u[1] * (q[1] - p[1]) >= 0 ? 1 : -1;
      const top = [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s], held = lerp(w.held[k], w.held[k + 1], t), wide = Q.way.steps;
      const foot = Math.min(lerp(w.foot[k], w.foot[k + 1], t), groundAt(top[0] + u[1] * 1.2, top[1] - u[0] * 1.2));
      m.flight({ top, run: [u[0] * along, u[1] * along], n: [-u[1], u[0]], foot, head: held + 0.12, width: wide, tread: Q.way.stair[0], riser: Q.way.stair[1], key, groundAt }); n++;
    }
  }
  return n;
}

/** The great hall and the palace for ./saqsaywaman-hilltop.mjs: their frame, [u east, v towards the city]. */
export const qolqampataHalls = { X: (u, v) => at(u, -v), turn: 0, halls: QOLQAMPATA.halls };

/** Ground the stand-in city leaves to Qolqampata. */
export const aroundQolqampata = (x, z) => { const [a, b] = local(x, z); return a > -28 && a < LONG + 26 && b > -72 && b < 150; };

/** Stooks of maize stalks on the cut fields: a grid with gaps. `field(x, z)`: true on open stubble. */
export function stooks(box, field, groundAt, out) {
  const STRAW = values(TOWN).albedo.thatch[1], S = Q.stook, keyOf = entry('stooks', 'Stalks of maize set up to dry', 'choice', 'The Sun\'s maize grew on the terraces of Qolqampata (Garcilaso V, 2); Cobo has the maize brought in in May, Garcilaso cut in March', { source: 'garcilaso1609', kind: 'object' });
  const st = strands(); let n = 0;
  for (let x = box[0]; x < box[2]; x += S.apart) for (let z = box[1]; z < box[3]; z += S.apart) {
    const id = `${Math.round(x)}|${Math.round(z)}`, x0 = x + (rnd(`${id}a`) - 0.5) * S.apart * 0.6, z0 = z + (rnd(`${id}b`) - 0.5) * S.apart * 0.6;
    if (rnd(`${id}c`) > S.share || ![[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].every(([a, b]) => field(x0 + a, z0 + b))) continue;
    const y = groundAt(x0, z0), h = S.height * (0.88 + 0.24 * rnd(`${id}h`)), r = S.foot / 2; n++;
    for (let i = 0; i < 26; i++) { const R = (k) => rnd(`${id}|${i}|${k}`), a = (i / 26) * 6.283 + 0.3 * (R(1) - 0.5), f = r * (0.75 + 0.35 * R(2)), e = 0.1 + 0.22 * R(3), H = h * (0.85 + 0.25 * R(4)), c = Math.cos(a), s = Math.sin(a);
      st.stalk([[x0 + c * f, y - 0.03, z0 + s * f], [x0 + c * 0.12, y + 0.66 * h, z0 + s * 0.12], [x0 - c * e, y + H, z0 - s * e]], [0.022, 0.018, 0.008]); }
    out.add(heap({ at: [x0, z0], a: r, b: r, step: 0.22, groundAt, h: (u, v) => { const d = Math.hypot(u, v); return d < r * 0.86 ? 0.66 * h * (1 - d / (r * 0.86)) ** 0.85 : -1; } }), STRAW.map((v) => v * (0.45 + 0.25 * rnd(`${id}t`))), keyOf);
  }
  const g = st.geometry(); if (g) out.add(g, STRAW.map((v) => v * 0.8), keyOf);
  return n;
}

// Lays out the villages of common people between the upper Urubamba valley and
// Cusco and writes their plans (data/regions/chinchero/villages/*.json):
//
//     node tools/villages/valley.mjs
//
// KNOWN are places that surveys, excavations or early documents name; what
// their sources say of kind, size and number is kept, the single houses are
// laid out by rule on the elevation model. HAMLETS fill the land between them
// by rule alone (slope, water, height, distance from each other) and are
// marked as a choice. Paths follow the easiest way over the slope to the Inca
// road. Coordinates are metres of the region's frame (x east, z south).
// Sources and rules: research/empire/2026-12-24-common-people-of-the-valley-and-cusco.md.

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { lonLatToFrame, memberTile, regionBox, REGIONS } from '../../src/shared/config.js';
import { HeightField } from '../../src/shared/heightfield.js';
import { values } from '../../src/shared/params/index.js';
import { RURAL } from '../../src/shared/params/rural.js';
import { inRing, walk } from '../bake/village/ground.mjs';
import { padOf } from '../bake/village/houses.mjs';
import { corners, toLine } from '../bake/village/plan.mjs';
import { readHeights } from '../bake/region.mjs';
import { bendRound, dist, gapped, leadRound, lerp, random, round, strew } from './kit.mjs';

const REGION = REGIONS.chinchero, DIR = 'data/regions/chinchero', OUT = `${DIR}/villages`, R = values(RURAL), BOX = regionBox(REGION), ARTICLE = 'villages-of-common-people';
const { meta, heights } = readHeights(DIR), hf = new HeightField(heights, meta), S = meta.spacing, X0 = meta.originX, Z0 = meta.originZ;
const read = (f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')), at = (lat, lon) => { const p = lonLatToFrame(REGION.origin, lon, lat); return [p.x, p.z]; };
const tile = memberTile('cusco', REGION);

// --- The land ----------------------------------------------------------------------------------------------------------
/** Lines gathered in cells, for the distance to the nearest within `reach`. */
function near(lines, reach) {
  const size = 100, m = new Map(), key = (u, v) => (u + 4096) * 16384 + v + 4096;
  for (const l of lines) for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]];
    for (let u = Math.floor((Math.min(a[0], b[0]) - reach) / size); u <= Math.floor((Math.max(a[0], b[0]) + reach) / size); u++) for (let v = Math.floor((Math.min(a[1], b[1]) - reach) / size); v <= Math.floor((Math.max(a[1], b[1]) + reach) / size); v++) { const k = key(u, v); if (!m.has(k)) m.set(k, []); m.get(k).push([a, b]); }
  }
  return (x, z) => { let d = Infinity; for (const s of m.get(key(Math.floor(x / size), Math.floor(z / size))) ?? []) d = Math.min(d, toLine(s, x, z)); return d; };
}
const roadLines = read('features/inca-roads.geojson').features.map((f) => f.geometry.coordinates.map(([lon, lat]) => at(lat, lon))), lakes = read('osm/lakes.json').lakes.map((l) => l.ring.map(([lat, lon]) => at(lat, lon)));
const toRoad = near(roadLines, 60), toStream = near(read('osm/waterways.json').ways.filter((w) => w.tags.waterway === 'stream').map((w) => w.coords.map(([lat, lon]) => at(lat, lon))), 300), toRiver = near(read('river.json').lines.map((l) => l.points.map((p) => [p[0], p[1]])), 260), toLake = near(lakes.map((r) => [...r, r[0]]), 300);
const rims = lakes.map((r) => ({ r, x0: Math.min(...r.map((p) => p[0])), x1: Math.max(...r.map((p) => p[0])), z0: Math.min(...r.map((p) => p[1])), z1: Math.max(...r.map((p) => p[1])) })), inLake = (x, z) => rims.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inRing(b.r, x, z)), H = (x, z) => hf.heightAt(x, z);
/** The hill's broad form, and its fall: the way up and m a metre. */
const smoothed = new HeightField(Float32Array.from(heights, (h, i) => { const n = meta.width, u = i % n, v = Math.floor(i / n); let t = 0, w = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (u + a >= 0 && u + a < n && v + b >= 0 && v + b < meta.height) { const k = (2 - Math.abs(a)) * (2 - Math.abs(b)); t += k * heights[i + a + b * n]; w += k; } return t / w; }), meta), broad = (x, z) => smoothed.heightAt(x, z);
const fall = (x, z) => { const u = (broad(x + 20, z) - broad(x - 20, z)) / 40, v = (broad(x, z + 20) - broad(x, z - 20)) / 40, s = Math.hypot(u, v) || 1e-6; return { up: [u / s, v / s], s }; };
const inLand = (x, z, m) => x > BOX.x0 + m && x < BOX.x1 - m && z > BOX.z0 + m && z < BOX.z1 - m && !(x > tile.x0 - m && x < tile.x1 + m && z > tile.z0 - m && z < tile.z1 + m);
const dry = (x, z) => toStream(x, z) > 12 && toRoad(x, z) > 12 && toLake(x, z) > 40 && !inLake(x, z);

/** A line along the contour from p, `len` m to each side: points every metre, its middle first index `mid`. */
function contour(p, len, step = 2) {
  const half = (sign) => { const out = []; let q = p, d = null; for (let l = 0; l < len; l += step) { const { up } = fall(...q); let e = [-up[1] * sign, up[0] * sign]; if (d) { e = [e[0] + 3 * d[0], e[1] + 3 * d[1]]; const n = Math.hypot(...e); e = [e[0] / n, e[1] / n]; } d = e; q = [q[0] + e[0] * step, q[1] + e[1] * step]; out.push(q); } return out; };
  const a = half(-1).reverse(), b = half(1);
  return { line: [...a, p, ...b], mid: a.length, step };
}
/** Up (or, negative, down) the slope from p by m on the ground. */
const climb = (p, m) => { let q = p; const n = Math.max(1, Math.round(Math.abs(m) / 4)); for (let i = 0; i < n; i++) { const { up } = fall(...q); q = [q[0] + (up[0] * m) / n, q[1] + (up[1] * m) / n]; } return q; };
const turnOf = (e) => ((Math.atan2(e[0], -e[1]) * 180) / Math.PI + 360) % 360;

// --- What a village is made of -------------------------------------------------------------------------------------------
const blank = () => ({ houses: [], buildings: [], ways: [], fields: [], courts: [], walls: [], trees: [] });
const taken = (V, ring, more = 0) => ring.some(([x, z]) => V.buildings.some((b) => inRing(corners(b, 2.2 + more), x, z)) || V.houses.some((h) => Math.hypot(h.at[0] - x, h.at[1] - z) < h.r + 2 + more));
const count = (V) => V.houses.length + V.buildings.length;
const [LEN, WID] = R.house.long.size;

/** Rectangular houses in rows along the contour, their fronts down the slope, one way up through the middle. */
function rows(V, c, { rows: n, each, rand, store = false, size = null, pitch = 15.5, lane = true }) {
  const heads = [];
  for (let k = 0; k < n; k++) {
    const p = climb(c, (k - (n - 1) / 2) * pitch), { line, mid, step } = contour(p, each * 8 + 30), done = [];
    for (const side of [1, -1]) {
      let d = 3 + 1.5 * rand(), put = 0, run = 0;
      const want = Math.round(each / 2 + (rand() - 0.5) * 1.6);
      while (put < want && d < (mid - 6) * step) {
        const small = !size && rand() < 0.22, l = size ? lerp(...size[0], rand()) : small ? lerp(5, 7, rand()) : lerp(...LEN, rand()), w = size ? lerp(...size[1], rand()) : small ? lerp(3.6, 4.4, rand()) : lerp(...WID, rand());
        const i = mid + side * Math.round((d + l / 2) / step), q = line[i], a = line[i - 2], b = line[i + 2], j = 1.1 * (rand() - 0.5), { up } = fall(...q);
        const e = [b[0] - a[0], b[1] - a[1]], E = e[0] * -up[1] + e[1] * up[0] > 0 ? e : [-e[0], -e[1]]; // (its right hand looks down the slope)
        const B = { id: `${store ? 's' : 'b'}${V.buildings.length + 1}`, c: [q[0] + up[0] * j, q[1] + up[1] * j].map(round), l: round(l), w: round(w), turn: round(turnOf(E) + 4 * (rand() - 0.5)), height: round(size ? 2.4 : lerp(...R.house.long.wall, rand())), thick: R.house.long.thick, doors: l > 13 ? [['front', 0.26], ['front', 0.74]] : [['front', round(0.5 + 0.16 * (rand() - 0.5))]], apron: 1.2, ...(store ? { store: true } : {}) };
        const f = corners(B, 0).slice(0, 2);
        if ((f[0][0] + f[1][0]) / 2 * up[0] + (f[0][1] + f[1][1]) / 2 * up[1] > q[0] * up[0] + q[1] * up[1]) B.turn = round((B.turn + 180) % 360);
        const ring = walk(corners(B, 1), 2, true);
        if (fall(...q).s < 0.42 && !taken(V, ring) && ring.every((r) => dry(...r) && inLand(...r, 120))) { V.buildings.push(B); done.push(i); put++; run++; }
        d += l + lerp(2, 6, rand()) + (run > 2 ? ((run = 0), 5 * rand()) : 0);
        if (rand() < 0.12) d += 9;
      }
    }
    heads.push(p);
    if (lane && done.length > 2) { const lo = Math.min(...done), hi = Math.max(...done); V.ways.push({ id: `row${V.ways.length + 1}`, width: 1.5, line: line.slice(lo, hi + 1).filter((_, i, a) => i % 4 === 0 || i === a.length - 1).map((q) => climb(q, -5.8)).map((q) => q.map(round)) }); }
  }
  if (lane) V.ways.push({ id: 'main', width: 1.9, line: [climb(heads[0], -9), ...heads, climb(heads.at(-1), 9)].map((q) => q.map(round)) });
  return heads;
}

/** Houses round yards, the yards strewn over the slope: as old villages and hamlets stand. `long`: the share of rectangular ones. */
function yards(V, c, { count: n, reach, rand, long = 0, back = 0, apart = 27, r = R.house.diameter }) {
  const within = (p, m = 0) => { const { up } = fall(...c), d = [p[0] - c[0], p[1] - c[1]], u = d[0] * up[0] + d[1] * up[1], v = d[0] * -up[1] + d[1] * up[0]; return Math.hypot(u / reach[1], v / reach[0]) < 1 + m; };
  const most = Math.max(...reach), mids = strew({ box: [c[0] - most, c[1] - most, c[0] + most, c[1] + most], apart: () => apart, count: 400, rand, ok: (p) => within(p) && fall(...p).s < 0.4 && dry(...p) && !taken(V, [p], 7) });
  mids.sort((a, b) => dist(a, c) - dist(b, c));
  const used = [];
  let left = n;
  for (const m of mids) {
    if (left <= 0) break;
    const many = Math.min(left, 2 + Math.floor(rand() * 4)), first = rand() * 360, gap = 360 / (many + 1), wide = many > 3 ? 8.2 : 6.8;
    const first0 = [V.houses.length, V.buildings.length];
    let put = 0;
    for (let k = 0; k < many; k++) {
      const t = ((first + gap * k + 14 * (rand() - 0.5)) * Math.PI) / 180, o = [Math.sin(t), -Math.cos(t)];
      if (rand() < long) {
        const l = lerp(5.5, 9, rand()), w = lerp(3.6, 4.8, rand()), q = [m[0] + o[0] * (wide + w / 2), m[1] + o[1] * (wide + w / 2)], B = { id: `b${V.buildings.length + 1}`, c: q.map(round), l: round(l), w: round(w), turn: round((turnOf([-o[0], -o[1]]) + 270) % 360), height: round(lerp(...R.house.long.wall, rand()) - 0.2), thick: 0.6, doors: [['front', round(0.5 + 0.2 * (rand() - 0.5))]], apron: 1.1 }, ring = walk(corners(B, 1), 2, true);
        if (fall(...q).s < 0.4 && !taken(V, ring) && ring.every((p) => dry(...p) && inLand(...p, 120))) { V.buildings.push(B); put++; }
      } else {
        const h = { id: `h${V.houses.length + 1}`, at: [m[0] + o[0] * (wide + 0.5), m[1] + o[1] * (wide + 0.5)].map(round), r: round(lerp(...r, rand() ** 1.3) / 2), door: round((turnOf([-o[0], -o[1]]) + 24 * (rand() - 0.5) + 360) % 360), ...(rand() < back ? { back: round(lerp(0.35, 0.6, rand())) } : {}) }, ring = padOf(h);
        if (fall(...h.at).s < 0.45 && !taken(V, ring, 0.3) && ring.every((p) => dry(...p) && inLand(...p, 120))) { V.houses.push(h); put++; }
      }
    }
    // A low wall closes some of the gaps between two houses of a yard.
    if (put) {
      used.push(m); left -= put;
      const round1 = [...V.houses.slice(first0[0]).map((h) => ({ p: h.at, r: h.r + 0.2 })), ...V.buildings.slice(first0[1]).map((b) => ({ p: b.c, r: b.w / 2 }))].sort((a, b) => Math.atan2(a.p[1] - m[1], a.p[0] - m[0]) - Math.atan2(b.p[1] - m[1], b.p[0] - m[0]));
      round1.forEach((a, i) => {
        const b = round1[(i + 1) % round1.length], d = dist(a.p, b.p);
        if (round1.length < 2 || (round1.length === 2 && i) || d > 17 || rand() > 0.5) return;
        const line = Array.from({ length: 7 }, (_, k) => { const t = lerp(a.r / d, 1 - b.r / d, k / 6), q = [lerp(a.p[0], b.p[0], t), lerp(a.p[1], b.p[1], t)], o = [q[0] - m[0], q[1] - m[1]], l = Math.hypot(...o) || 1, bow = 1.4 * Math.sin((Math.PI * k) / 6); return [q[0] + (o[0] / l) * bow, q[1] + (o[1] / l) * bow].map(round); });
        if (line.slice(1, -1).every((q) => dry(...q) && !V.houses.some((h) => dist(h.at, q) < h.r + 0.1) && !V.buildings.some((c) => inRing(corners(c, 0.2), ...q)))) V.walls.push({ id: `yard${V.walls.length + 1}`, line, height: round(lerp(0.7, 1.1, rand())), thick: 0.45 });
      });
    }
  }
  // Paths from yard to yard: each to the nearest already joined.
  const joined = [used[0]];
  for (const m of used.slice(1)) { const q = joined.reduce((a, b) => (dist(a, m) < dist(b, m) ? a : b)); if (dist(q, m) < 70) V.ways.push({ id: `yard${V.ways.length + 1}`, width: round(lerp(0.8, 1.2, rand())), line: [m, q].map((p) => p.map(round)) }); joined.push(m); }
  return used;
}

/** Ploughed land along the contour from `from` to `to` m down the slope of c: terraces, or plots where it lies flat or too high for maize. */
function land(V, c, { from, to, half, rand, shift = 0 }) {
  const start = shift ? contour(c, Math.abs(shift) + 4).line.at(shift > 0 ? -1 : 0) : c, y = H(...climb(start, -(from + to) / 2)), high = y > R.field.maize;
  const top = contour(climb(start, -from), half).line.filter((_, i) => i % 6 === 0), low = top.map((p) => climb(p, -(to - from))), mean = low.reduce((s, p, i) => s + (H(...top[i]) - H(...p)), 0) / low.length / (to - from);
  const free = (p) => toRoad(...p) > 6 && toLake(...p) > 25 && !inLake(...p) && inLand(...p, 120);
  if (!high && mean > 0.09) {
    const outline = [...top, ...low.reverse()].map((p) => p.map(round));
    if (!outline.every(free)) return false;
    V.fields.push({ id: `terraces${V.fields.length + 1}`, outline, riser: round(Math.min(2.1, Math.max(1.1, mean * 9))), states: ['stooked', 'stubble', 'stubble', 'fallow', 'stooked', 'stubble'].sort(() => rand() - 0.5) });
    return true;
  }
  // Plots: strips up and down the slope with grass balks between, some whole tiers left out.
  const kinds = high ? ['dug', 'fallow', 'quinoa', 'dug', 'fallow'] : ['stooked', 'stubble', 'stubble', 'fallow'], tiers = Math.max(1, Math.round((to - from) / 42));
  let any = false;
  for (let t = 0; t < tiers; t++) for (let i = 0; i + 1 < top.length;) {
    const n = Math.min(top.length - 1 - i, 2 + Math.floor(rand() * 3)), P = (k, u) => { const a = top[k], b = low[k]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; }, u0 = (t + 0.03) / tiers, u1 = (t + 0.96) / tiers;
    const ring = [...Array.from({ length: n + 1 }, (_, k) => P(i + k, u0)), ...Array.from({ length: n + 1 }, (_, k) => P(i + n - k, u1))], m = [0, 1].map((k) => ring.reduce((s, p) => s + p[k] / ring.length, 0));
    const O = ring.map((p) => { const d = dist(p, m); return p.map((v, k) => round(m[k] + ((v - m[k]) * (d - 0.8 - 1.4 * rand())) / d)); });
    if (rand() > 0.16 && walk(O, 5, true).every((p) => free(p) && toStream(...p) > 5) && fall(...m).s < 0.42 && !taken(V, walk(O, 4, true), 1)) { V.fields.push({ id: `plot${V.fields.length + 1}`, plot: true, outline: O, states: [kinds[Math.floor(rand() * kinds.length)]] }); any = true; }
    i += n;
  }
  return any;
}

/** A corral of rough stones: a ring open on one side. */
function corral(V, c, r, rand) {
  const { up } = fall(...c), a0 = Math.atan2(-up[1], -up[0]), n = 18, line = Array.from({ length: n - 1 }, (_, k) => { const t = a0 + 0.22 + ((2 * Math.PI - 0.44) * k) / (n - 2), q = r * (0.9 + 0.2 * rand()); return [c[0] + q * Math.cos(t), c[1] + q * Math.sin(t)].map(round); });
  if (!line.every((p) => dry(...p) && fall(...p).s < 0.4) || taken(V, line, 1) || V.fields.some((f) => line.some((p) => inRing(f.outline, ...p)))) return;
  V.courts.push({ id: `corral${V.courts.length + 1}`, outline: line, sloping: true, ground: 'open' });
  V.walls.push({ id: `corral${V.walls.length + 1}`, line, height: 1.25, thick: 0.6 });
}

/** Steps from the door down to the ground below, where a house stands out from the slope. */
function doorsteps(V) {
  for (const b of V.buildings) for (const [side, k] of b.doors) {
    if (b.store || side !== 'front' || fall(...b.c).s < 0.11) continue;
    const [A, B] = corners(b), d = [[A, B]].map(([p, q]) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)])[0], o = [d[0] - lerp(corners(b)[3][0], corners(b)[2][0], k), d[1] - lerp(corners(b)[3][1], corners(b)[2][1], k)], l = Math.hypot(...o);
    V.ways.push({ id: `door${V.ways.length + 1}`, width: 1.1, line: [0.5, 3.4].map((t) => [d[0] + (o[0] / l) * t, d[1] + (o[1] / l) * t].map(round)) });
  }
  for (const h of V.houses) { if (fall(...h.at).s < 0.17) continue; const t = (h.door * Math.PI) / 180, o = [Math.sin(t), -Math.cos(t)]; V.ways.push({ id: `door${V.ways.length + 1}`, width: 0.9, line: [0.7, 3.2].map((k) => [h.at[0] + o[0] * (h.r + k), h.at[1] + o[1] * (h.r + k)].map(round)) }); }
}

/** Trees by the houses and along the fields, of the kinds that grow at that height. */
function trees(V, share, rand) {
  const homes = [...V.houses.map((h) => h.at), ...V.buildings.filter((b) => !b.store).map((b) => b.c)], edge = V.fields.flatMap((f) => f.outline), n = Math.max(2, Math.round(homes.length * share));
  for (let k = 0; k < 900 && V.trees.length < n; k++) {
    const by = rand() < 0.72 || !edge.length ? homes[Math.floor(rand() * homes.length)] : edge[Math.floor(rand() * edge.length)], a = rand() * 2 * Math.PI, d = lerp(5, 15, rand()), q = [by[0] + Math.cos(a) * d, by[1] + Math.sin(a) * d], y = H(...q);
    const species = y < 3150 ? (rand() < 0.5 ? 'molle' : rand() < 0.5 ? 'willow' : 'kiswar') : y < 3650 ? (rand() < 0.7 ? 'kiswar' : 'alder') : rand() < 0.45 ? 'kiswar' : 'polylepis', wide = { molle: 4.5, willow: 2.5, alder: 2.8, kiswar: 2.2, polylepis: 2.4 }[species];
    if (!dry(...q) || taken(V, [q], wide - 1.6) || V.trees.some((t) => dist(t.at, q) < 5) || V.fields.some((f) => inRing(f.outline, ...q)) || V.ways.some((w) => toLine(w.line, ...q) < w.width / 2 + 0.9) || V.walls.some((w) => toLine(w.line, ...q) < 1)) continue;
    V.trees.push({ at: q.map(round), species, scale: round(lerp(0.7, 1.15, rand())) });
  }
}

/** The whole cells of the elevation model under a village. */
function patchOf(V) {
  const pts = [...V.houses.flatMap((h) => padOf(h)), ...V.buildings.flatMap((b) => corners(b, 2)), ...V.fields.flatMap((f) => f.outline), ...V.ways.flatMap((w) => w.line), ...V.walls.flatMap((w) => w.line)], m = 9;
  const X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]), lo = (v, o) => o + Math.floor((v - m - o) / S) * S, hi = (v, o) => o + Math.ceil((v + m - o) / S) * S;
  return { x0: lo(Math.min(...X), X0), x1: hi(Math.max(...X), X0), z0: lo(Math.min(...Z), Z0), z1: hi(Math.max(...Z), Z0) };
}
const patches = [];
const clearPatch = (g) => {
  for (const q of patches) if (g.x0 < q.x1 + 2 * S && g.x1 > q.x0 - 2 * S && g.z0 < q.z1 + 2 * S && g.z1 > q.z0 - 2 * S) return 'another';
  if (!inLand(g.x0, g.z0, 100) || !inLand(g.x1, g.z1, 100) || !inLand(g.x0, g.z1, 100) || !inLand(g.x1, g.z0, 100)) return 'edge';
  for (let x = g.x0 - S; x <= g.x1 + S; x += 15) for (let z = g.z0 - S; z <= g.z1 + S; z += 15) { if (toRiver(x, z) < 112) return 'river'; if (x > g.x0 - 8 && x < g.x1 + 8 && z > g.z0 - 8 && z < g.z1 + 8 && toRoad(x, z) < 8) return 'road'; if (inLake(x, z)) return 'lake'; }
  return null;
};

// --- Known places ----------------------------------------------------------------------------------------------------------
const estate = (n, each, field = { from: 0, to: 110, half: 130 }, most = Infinity) => (V, c, rand) => { rows(V, climb(c, 24), { rows: n, each, rand }); V.buildings.length = Math.min(V.buildings.length, most); return land(V, climb(c, 24 - (n * 15.5) / 2 - 12), { ...field, rand }); };
const DOCS = 'covey2025', SPOT = 'the position is the modern village\'s, moved to the nearest fit slope above the fields';
const KNOWN = [
  { id: 'yucay', name: 'Yucay', p: [-13.3211, -72.0848], find: 1300, slope: 0.17, source: 'covey2025', seed: 1501, make: estate(6, 9, { from: 0, to: 126, half: 170 }),
    notes: { houses: `Huayna Capac's estate held about 2,000 retainer households (documents of the Yucay valley); where their villages stood is not known: ${SPOT}. Rows and sizes after the excavated farm villages of San Jerónimo.` } },
  { id: 'huayllabamba-valle', name: 'Huayllabamba', p: [-13.3383, -72.0651], find: 1300, slope: 0.17, source: 'covey2025', seed: 1502, make: estate(4, 7),
    notes: { houses: `A village of the Yucay estate in early documents; ${SPOT}. Rows and sizes after the farm villages of San Jerónimo.` } },
  { id: 'urquillos', name: 'Urquillos', p: [-13.3372, -72.0475], find: 1300, slope: 0.17, source: 'heffernan1989', seed: 1503, make: estate(4, 8),
    notes: { houses: `An estate village at the foot of the road from Chinchero (Villanueva 1970, through Heffernan 1989); ${SPOT}. Rows and sizes after the farm villages of San Jerónimo.` } },
  { id: 'cheqoq', name: 'Cheqoq', p: [-13.3462, -72.1504], find: 260, slope: 0.12, source: 'huQuave2020', seed: 1504,
    make: (V, c, rand) => { rows(V, climb(c, 62), { rows: 3, each: 7, rand, store: true, size: [[11, 14], [4.2, 4.8]], pitch: 14, lane: false }); yards(V, climb(c, -8), { count: 24, reach: [105, 34], rand, long: 0.55 }); return land(V, climb(c, -52), { from: 0, to: 84, half: 110, rand }); },
    notes: { houses: 'Retainers of a royal estate, farmers and potters, lived beside the storehouses (excavated by Quave). Numbers and places of the houses are inferred.', stores: 'Rows of rectangular storehouses above the settlement; their number and size here are inferred.' } },
  { id: 'machuqolqa', name: 'Machuqolqa', p: [-13.3640, -72.0636], find: 420, slope: 0.2, source: 'covey2025', seed: 1505,
    make: (V, c, rand) => { rows(V, climb(c, 52), { rows: 2, each: 6, rand, store: true, size: [[9, 13], [4, 4.6]], pitch: 14, lane: false }); yards(V, c, { count: 20, reach: [100, 34], rand, long: 0.3, back: 0.3 }); return land(V, climb(c, -44), { from: 0, to: 84, half: 100, rand }); },
    notes: { houses: 'A small dispersed village that became a storage centre in the fifteenth century (Delgado et al. 2024). Numbers and places are inferred.', stores: 'Storehouses of the fifteenth century on; their number and size here are inferred.' } },
  { id: 'umasbamba', name: 'Umasbamba', p: [-13.4217, -72.0082], find: 900, slope: 0.12, source: 'covey2025', seed: 1506,
    make: (V, c, rand) => { yards(V, c, { count: 38, reach: [135, 52], rand, long: 0.5, apart: 29 }); corral(V, climb(contour(c, 60).line[0], 74), 9, rand); return land(V, climb(c, -62), { from: 0, to: 126, half: 150, rand }); },
    notes: { houses: `A village (ayllu) on the road from Chinchero to Cusco in colonial documents (Alcina Franch 1970); ${SPOT}. Its houses are inferred.` } },
  { id: 'raqaraqayniyoq', name: 'Raqaraqayniyoq', p: [-13.5295, -71.8779], find: 220, slope: 0.25, source: 'garciaLuna2020', seed: 1507, make: estate(6, 8, { from: 0, to: 84, half: 110 }, 47),
    notes: { houses: 'A planned village of farm workers: 47 enclosures, rectangles 9.9–10.7 by 5.0–6.3 m in rows of one to three that step up the slope. Sizes and rows are the surveyors\', the place of each house is laid out by rule.' } },
  { id: 'chimaraqay', name: 'Chimaraqay', p: [-13.5330, -71.8754], find: 260, slope: 0.25, source: 'garciaLuna2020', seed: 1508, make: estate(3, 6, { from: 0, to: 70, half: 80 }, 17),
    notes: { houses: 'A small village of farm workers: 17 enclosures. Sizes and rows are the surveyors\', the place of each house is laid out by rule.' } },
  { id: 'ankasmarka', name: 'Ankasmarka', p: [-13.2366, -71.9068], find: 220, slope: 0.22, source: 'covey2025', seed: 1509,
    make: (V, c, rand) => { yards(V, c, { count: 120, reach: [125, 62], rand, apart: 20, r: [2.8, 4.8] }); return land(V, climb(c, -76), { from: 0, to: 84, half: 120, rand }); },
    notes: { houses: 'A hill village of round houses and storehouses, said to number hundreds; older than the Inca and used under them (Kendall 1985, through Covey et al.). A part of them is built here, each placed by rule.' } },
  { id: 'qhapaqkancha', name: 'Qhapaqkancha', p: [-13.4057, -71.9176], find: 260, slope: 0.16, source: 'bauerCovey2002', seed: 1510,
    make: (V, c, rand) => { yards(V, c, { count: 78, reach: [150, 58], rand, apart: 25, back: 0.85, r: [3.4, 5.4] }); corral(V, climb(c, 78), 10, rand); corral(V, climb(contour(c, 50).line[0], 80), 8, rand); return land(V, climb(c, -70), { from: 0, to: 84, half: 120, rand }); },
    notes: { houses: 'Over 4 ha of semicircular houses on a ridge at about 4,000 m (Bauer and Covey 2002, p. 856). Each is placed by rule; how many were still lived in by 1520 is not known.' } },
];

const plans = [], report = [];
const score = (p, want) => { const s = [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60], [45, 45], [-45, -45], [45, -45], [-45, 45]].map(([a, b]) => fall(p[0] + a, p[1] + b).s); return s.reduce((t, v) => t + Math.abs(v - want) + (v > 0.4 ? 1 : 0) + (v < 0.04 ? 0.2 : 0), 0) / s.length; };
const finish = (V, share, rand) => { for (const w of V.ways) w.line = leadRound(bendRound(w.line, w.width, V), w.width, V); doorsteps(V); trees(V, share, rand); };

for (const k of KNOWN) {
  const o = at(...k.p), sites = [];
  for (let i = -k.find; i <= k.find; i += 60) for (let j = -k.find; j <= k.find; j += 60) { const p = [o[0] + i, o[1] + j]; if (Math.hypot(i, j) <= k.find && dry(...p) && inLand(...p, 200) && toRiver(...p) > 200) sites.push({ p, v: score(p, k.slope) * 3 + Math.hypot(i, j) / 1500 }); }
  sites.sort((a, b) => a.v - b.v);
  let best = null, why = {};
  for (const { p } of sites.slice(0, 160)) {
    const V = blank();
    const ok = k.make(V, p, random(k.seed)), g = patchOf(V), no = ok ? clearPatch(g) : 'fields';
    if (no) { why[no] = (why[no] ?? 0) + 1; continue; }
    if (!best || count(V) > count(best.V) * 1.12) best = { V, g, p };
    if (++best.tried > 14) break;
    best.tried ??= 1;
  }
  if (!best) { console.log(`${k.name}: no place`, why); continue; }
  finish(best.V, k.id === 'ankasmarka' || k.id === 'qhapaqkancha' ? 0.12 : 0.4, random(k.seed + 7)); patches.push(best.g);
  plans.push({ id: k.id, name: k.name, article: ARTICLE, source: k.source, evidence: 'inferred', middle: best.p, ground: [best.g], notes: { ...k.notes, fields: 'What grew where, and which are cut, is a choice' }, ...best.V });
  report.push(`${k.name}: ${best.V.houses.length} round, ${best.V.buildings.length} rectangular, ${best.V.fields.length} fields, ${Math.round(dist(best.p, o))} m from its point, ${Math.round(H(...best.p))} m, slope ${fall(...best.p).s.toFixed(2)}`);
}

// --- Hamlets between them ----------------------------------------------------------------------------------------------------
{
  const rand = random(1520), spots = [], mids = [];
  const wanted = (p) => Math.min(...[...roadLines].map((l) => { let d = Infinity; for (let i = 0; i < l.length; i += 6) d = Math.min(d, dist(l[i], p)); return d; }));
  for (let k = 0; k < 60000; k++) {
    const p = [lerp(BOX.x0 + 300, BOX.x1 - 300, rand()), lerp(BOX.z0 + 300, BOX.z1 - 300, rand())], y = H(...p);
    if (y > 3950 || !inLand(...p, 300) || !dry(...p) || toRiver(...p) < 230 || Math.min(toStream(...p), toLake(...p)) > 300) continue;
    const s = fall(...p).s; if (s < 0.06 || s > 0.34) continue;
    const d = wanted(p); if (d > 2600) continue;
    spots.push({ p, v: score(p, 0.16) + 0.12 * rand() + (d < 900 ? 0 : 0.05) });
  }
  spots.sort((a, b) => a.v - b.v);
  for (const { p } of spots) {
    if (mids.length >= 34) break;
    const y = H(...p), apart = y > 3500 ? 1700 : 1150;
    if (mids.some((m) => dist(m.p, p) < apart) || plans.some((v) => dist(v.middle, p) < 1100)) continue;
    const V = blank(), own = random(2000 + mids.length), n = 3 + Math.floor(own() * 6);
    yards(V, p, { count: n, reach: [34, 17], rand: own, long: 0.45, apart: 25 });
    if (count(V) < 3) continue;
    const ok = land(V, climb(p, -28), { from: 0, to: 42 + 42 * Math.round(own()), half: 48 + 30 * own(), rand: own });
    if (own() < 0.45) corral(V, climb(p, 32), 5 + 2.5 * own(), own);
    const g = patchOf(V);
    if (!ok || clearPatch(g)) continue;
    finish(V, 0.7, own); patches.push(g); mids.push({ p, V, g });
  }
  // Neighbours go into one file: from the west on, up to four within 4 km.
  const left = [...mids].sort((a, b) => a.p[0] - b.p[0]);
  for (let n = 1; left.length; n++) {
    const a = left.shift(), group = [a, ...left.filter((q) => dist(q.p, a.p) < 4000).sort((x, z) => dist(x.p, a.p) - dist(z.p, a.p)).slice(0, 3)], V = blank();
    for (const q of group.slice(1)) left.splice(left.indexOf(q), 1);
    group.forEach((q, i) => { const t = (o) => ({ ...o, id: `${'abcd'[i]}-${o.id}` }); for (const k of Object.keys(V)) V[k].push(...q.V[k].map(t)); });
    plans.push({ id: `hamlets-${n}`, name: 'Hamlet', article: ARTICLE, source: null, evidence: 'choice', middle: a.p, gates: group.map((q) => q.p), ground: group.map((q) => q.g), notes: { houses: 'Invented: no source records a hamlet here. It is placed by rule, on a gentle slope near water between known villages, and stands for the many small settlements that surveys have counted', fields: 'A choice, by height: maize below, tubers and quinoa above' }, ...V });
  }
  report.push(`${mids.length} hamlets of ${spots.length} spots, ${mids.reduce((s, m) => s + count(m.V), 0)} houses`);
}

// --- Paths: the easiest way from each to the Inca road ---------------------------------------------------------------------------
{
  const nx = meta.width, nz = meta.height, cost = new Float64Array(nx * nz).fill(Infinity), from = new Int32Array(nx * nz).fill(-1), P = (i) => [X0 + (i % nx) * S, Z0 + Math.floor(i / nx) * S];
  const rough = new Float32Array(nx * nz);
  for (let i = 0; i < rough.length; i++) { const p = P(i); rough[i] = !inLand(...p, 20) || inLake(...p) ? Infinity : toRiver(...p) < 62 ? Infinity : toStream(...p) < 25 ? 1.5 : 0; }
  const heap = [], push = (c, i) => { heap.push([c, i]); for (let k = heap.length - 1; k;) { const u = (k - 1) >> 1; if (heap[u][0] <= heap[k][0]) break; [heap[u], heap[k]] = [heap[k], heap[u]]; k = u; } };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; for (let k = 0; ;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const cell = ([x, z]) => Math.round((z - Z0) / S) * nx + Math.round((x - X0) / S);
  for (const l of roadLines) for (const p of walk(l, 20)) { const i = cell(p); if (cost[i] > 0 && inLand(...p, 20)) { cost[i] = 0; push(0, i); } }
  const steps = [[1, 0], [0, 1], [1, 1], [1, -1], [2, 1], [1, 2], [2, -1], [1, -2]].flatMap(([a, b]) => [[a, b], [-a, -b]]);
  // No path wades the great river: the road's bridge is the way over.
  const over = (i, j) => { const a = P(i), b = P(j); if (toRiver(...a) > 170) return false; return [0.1, 0.3, 0.5, 0.7, 0.9].some((t) => toRiver(lerp(a[0], b[0], t), lerp(a[1], b[1], t)) < 24); };
  while (heap.length) {
    const [c, i] = pop(); if (c > cost[i]) continue;
    const u = i % nx, v = Math.floor(i / nx);
    for (const [a, b] of steps) { const x = u + a, z = v + b; if (x < 0 || z < 0 || x >= nx || z >= nz) continue; const j = z * nx + x, d = Math.hypot(a, b) * S, s = Math.abs(heights[j] - heights[i]) / d, w = c + d * (1 + (s / 0.16) ** 2 + rough[j]); if (w < cost[j] && !over(i, j)) { cost[j] = w; from[j] = i; push(w, j); } }
  }
  const used = new Uint8Array(nx * nz), patchAt = ([x, z]) => patches.findIndex((g) => x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1), ownerOf = new Map(plans.flatMap((v) => v.ground.map((g) => [patches.indexOf(g), v])));
  let total = 0;
  for (const v of plans) v.paths = [];
  const starts = plans.flatMap((v) => (v.gates ?? [v.middle]).map((p) => ({ v, p }))).sort((a, b) => cost[cell(a.p)] - cost[cell(b.p)]);
  for (const { v, p } of starts) {
    let line = [p], i = cell(p);
    if (!(cost[i] < Infinity)) { console.log(`${v.id}: no way to the road`); continue; }
    for (; from[i] >= 0 && !used[i]; i = from[i]) { used[i] = 1; line.push(P(i)); }
    line.push(P(i));
    if (from[i] < 0) { const q = P(i); let e = null, d = Infinity; for (const l of roadLines) for (const r of walk(l, 5)) if (dist(r, q) < d) { d = dist(r, q); e = r; } line.push(e); }
    line = walk(line, 15);
    for (let k = 0; k < 14; k++) line = line.map((q, n) => (n && n < line.length - 1 ? [0, 1].map((c) => (line[n - 1][c] + 2 * q[c] + line[n + 1][c]) / 4) : q));
    line = walk(line, 6);
    // Within a village's own ground it is worn into that; outside, draped on the hillside.
    let run = [line[0]], where = patchAt(line[0]);
    const close = () => {
      if (run.length > 1) { const L = run.map((q) => q.map(round)), o = ownerOf.get(where); if (where >= 0) { if (o) o.ways.push({ id: `road${o.ways.length + 1}`, width: 1.3, line: leadRound(bendRound(L, 1.3, o), 1.3, o) }); } else { v.paths.push({ width: 1.2, line: L.filter((_, n) => n % 2 === 0 || n === L.length - 1) }); for (let n = 1; n < L.length; n++) total += dist(L[n - 1], L[n]); } }
    };
    for (const q of line.slice(1)) { const w = patchAt(q); run.push(q); if (w !== where) { close(); run = [run.at(-2), q]; where = w; } }
    close();
  }
  report.push(`${(total / 1000).toFixed(1)} km of paths`);
}

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.json')) rmSync(`${OUT}/${f}`);
for (const { middle, gates, ...v } of plans) {
  v.walls = v.walls.flatMap((w) => (/(^|-)yard/.test(w.id) ? gapped([w], v.ways) : [w]));
  const plan = { id: v.id, name: v.name, article: v.article, source: v.source, evidence: v.evidence, frame: 'chinchero', light: true, area: v.id, at: middle.map(round), ground: v.ground, notes: v.notes };
  for (const k of ['houses', 'buildings', 'courts', 'walls', 'ways', 'paths', 'fields', 'trees']) plan[k] = v[k];
  writeFileSync(`${OUT}/${v.id}.json`, `{\n${Object.entries(plan).map(([k, x]) => `${JSON.stringify(k)}: ${Array.isArray(x) && typeof x[0] === 'object' ? `[\n${x.map((e) => ` ${JSON.stringify(e)}`).join(',\n')}\n]` : JSON.stringify(x)}`).join(',\n')}\n}\n`);
}
console.log(report.join('\n'));

// The rules the villages of common people are laid out by: houses in rows or
// round yards, ploughed land, corrals, doorsteps, trees. They work on any
// land given as functions (valley.mjs: the region between Ollantaytambo and
// Cusco; ../cusco/outskirts.mjs: the country round the city).

import { values } from '../../src/shared/params/index.js';
import { RURAL } from '../../src/shared/params/rural.js';
import { inRing, walk } from '../bake/village/ground.mjs';
import { padOf } from '../bake/village/houses.mjs';
import { corners, toLine } from '../bake/village/plan.mjs';
import { dist, lerp, round, strew } from './kit.mjs';

const R = values(RURAL);

/**
 * @param o.H (x, z) → m above the sea @param o.fall (x, z) → { up: the way up the hill's broad form, s: m a metre }
 * @param o.dry (x, z) → whether a house may stand there (off roads, streams, lakes) @param o.inLand (x, z, m) → m inside the land laid out
 * @param o.toRoad, o.toLake, o.toStream (x, z) → m @param o.inLake (x, z)
 * @param o.S, o.X0, o.Z0 the cells of the mesh the villages are let into: size and origin
 */
export function villageRules({ H, fall, dry, inLand, toRoad, toLake, toStream, inLake, S, X0, Z0 }) {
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

  return { contour, climb, turnOf, blank, taken, count, rows, yards, land, corral, doorsteps, trees, patchOf };
}

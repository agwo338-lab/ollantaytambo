// Saqsaywaman, the hill above Cusco: the ground of its open laser survey, the
// three zigzag walls and the hill's terrace walls laid stone by stone on the
// surveyed lines (../megalith.mjs), the gates and their stairs, the carved rock
// of Suchuna, the round basin, and the way down to Qolqampata (./qolqampata.mjs).
// Data: data/sites/cusco/plan/saqsaywaman.json and terrain/{survey,works}.*
// (tools/saqsaywaman/plan.py); parameters: params/sites/cusco/saqsaywaman.js.

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SITE_DATA } from '../../../src/shared/config.js';
import { CU_SAQSAYWAMAN, LANDCOVER, TOWN, values } from '../../../src/shared/params/index.js';
import { block, mason, placed } from '../dry-stone.mjs';
import { inRing, ringDistance } from '../features.mjs';
import { megaliths, wallTop } from '../megalith.mjs';
import { groundPatch } from '../patch.mjs';
import { surveyGrid } from '../survey.mjs';
import { collector } from './temple.mjs';
import { HILLTOP, hilltopLevel, hilltopParts } from './saqsaywaman-hilltop.mjs';
import { QOLQAMPATA, qolqampataGround, qolqampataHalls, qolqampataWalls, stooks, wayAt, wayFlights } from './qolqampata.mjs';
import { loadTerrain } from './terrain.mjs';

const P = values(CU_SAQSAYWAMAN), Z = P.zigzag, T = P.terrace, G = P.gate, SOIL = values(LANDCOVER).albedo.bareSoil;
const ARTICLE = 'saqsaywaman';
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const scale3 = (a, k) => a.map((v) => v * k);
const nearLine = (a, b, x, z) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (l * l))); return Math.hypot(x - lerp(a[0], b[0], t), z - lerp(a[1], b[1], t)); };
const mix3 = (a, b, t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t));
function noise(a, b, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(a), j = Math.floor(b), u = smooth(a - i), v = smooth(b - j);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}

export const PLAN = JSON.parse(readFileSync(`${SITE_DATA}/plan/saqsaywaman.json`, 'utf8'));
// Scan metres to scene metres (tools/saqsaywaman/survey.py, AX and AZ).
const FRAME = { ax: [0.998828272, -0.0121492488, -934.08498], az: [0.0121484426, 0.998486416, -1516.90121] };
const EDGE = 40; // m over which the survey hands over to the 30 m model at its border
const DET = FRAME.ax[0] * FRAME.az[1] - FRAME.ax[1] * FRAME.az[0];
const toScan = (x, z) => { const a = x - FRAME.ax[2], b = z - FRAME.az[2]; return [(a * FRAME.az[1] - b * FRAME.ax[1]) / DET, (b * FRAME.ax[0] - a * FRAME.az[0]) / DET]; };
export const toScene = (X, Y) => [FRAME.ax[0] * X + FRAME.ax[1] * Y + FRAME.ax[2], FRAME.az[0] * X + FRAME.az[1] * Y + FRAME.az[2]];

const inside = (ring, x, y) => { let r = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, ay] = ring[i], [bx, by] = ring[j]; if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) r = !r; } return r; };
let grids = null;
const survey = () => (grids ??= { all: surveyGrid('survey', FRAME), works: surveyGrid('works', FRAME) });

/** The 30 m model as it was before the survey: { h, meta }. */
let model = null;
const modelAt = (x, z) => { const { h, meta: m } = model, u = Math.min(m.size - 1.001, Math.max(0, (x - m.originX) / m.spacing)), v = Math.min(m.size - 1.001, Math.max(0, (z - m.originZ) / m.spacing)), i = Math.floor(u), j = Math.floor(v), k = j * m.size + i; return lerp(lerp(h[k], h[k + 1], u - i), lerp(h[k + m.size], h[k + m.size + 1], u - i), v - j); };
/** Clumps of trees the survey's cleaning left: the 30 m model lies on the tree tops, so ground hardly ever stands over it; what does is let down to it. */
const bare = (y, top) => (y > top + 1 ? top + 1 + 2 * (1 - Math.exp(-(y - top - 1) / 2)) : y);

/** The 30 m heights with the survey's ground in them. */
export function surveyedHeights(h, meta) {
  const { all } = survey(), out = new Float32Array(h);
  model = { h: new Float32Array(h), meta };
  for (let r = 0, k = 0; r < meta.size; r++) for (let c = 0; c < meta.size; c++, k++) {
    const x = meta.originX + c * meta.spacing, z = meta.originZ + r * meta.spacing, w = smooth(all.inside(x, z) / EDGE);
    if (!w) continue;
    let s = 0, n = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const y = all.at(x + a * 5, z + b * 5); if (y !== null) { s += y; n++; } }
    if (n) out[k] = lerp(h[k], bare(s / n, h[k]), w);
  }
  return out;
}

/** The ground with the survey in it, evened over the near mesh's cells; within the walls' area as surveyed (`exact`). */
export function surveyedGround(g) {
  const { all, works } = survey(), memo = new Map();
  const wide = (x, z) => {
    const key = `${x},${z}`;
    if (!memo.has(key)) {
      const v = [];
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const y = all.at(x + a * 1.8, z + b * 1.8); if (y !== null) v.push(y); }
      v.sort((a, b) => a - b); // without the bushes the survey's cleaning left: the middle half
      const m = v.slice(v.length >> 2, Math.max(1, v.length - (v.length >> 2)));
      const y = m.length ? m.reduce((a, b) => a + b, 0) / m.length : null;
      memo.set(key, y !== null && model ? bare(y, modelAt(x, z)) : y);
    }
    return memo.get(key);
  };
  const heightAt = (x, z) => {
    const w = smooth(all.inside(x, z) / EDGE);
    if (!w) return g.heightAt(x, z);
    const y = wide(x, z);
    return y === null ? g.heightAt(x, z) : w === 1 ? y : lerp(g.heightAt(x, z), y, w);
  };
  const touches = (x, z) => g.touches(x, z) || all.inside(x, z) > 0;
  const normalAt = (x, z) => {
    if (!(all.inside(x, z) > 0)) return g.normalAt(x, z);
    const e = 4, dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  };
  return { ...g, heightAt, normalAt, touches, exact: (x, z) => works.at(x, z) ?? heightAt(x, z) };
}
/** Metres outside the survey (negative inside), for what the site keeps as measured. */
export const outside = (x, z) => 20 - survey().all.inside(x, z);

const entry = (key, label, evidence, ref, extra = {}) => ({ key: `saqsaywaman:${key}`, label, kind: 'wall', evidence, source: 'abate2026', ref, ...extra });
const E = {
  zigzag: [1, 2, 3].map((n) => entry(`zigzag-${n}`, `${['First', 'Second', 'Third'][n - 1]} zigzag wall of Saqsaywaman`, 'measured',
    'Line, corners and levels from the 2024 laser survey (16 cm); the joints between its stones are drawn by rule, not surveyed', { pattern: 'carved' })),
  terrace: entry('terrace-wall', 'Terrace walls of Saqsaywaman', 'measured', 'Lines and levels from the 2024 laser survey; stones drawn by rule', { pattern: 'carved' }),
  top: entry('wall-top', 'Top of the wall', 'inferred', 'Breastwork over the terrace after Garcilaso VII, 28; the survey has its worn remains', { pattern: 'carved' }),
  gate: entry('gate', 'Gate through the zigzag walls', 'inferred', 'The opening is in the survey; lintel, jambs and the stair behind are drawn after Mar and Beltrán-Caballero 2014 and Garcilaso', { kind: 'gate', source: 'marBeltran2014', pattern: 'carved' }),
  rock: entry('suchuna', 'Suchuna, the grooved rock', 'measured', 'The 2024 laser survey', { kind: 'rock', pattern: 'polished' }),
  ground: entry('ground', 'Ground of Saqsaywaman', 'measured', 'The 2024 laser survey, without trees, roads, stands and shelters', { kind: 'ground', pattern: 'sward' }),
  slope: entry('slope-wall', 'Terraces on the slope below Saqsaywaman', 'inferred', 'Terraces covered the hill down to Qolqampata (Mar and Beltrán-Caballero 2014); lines drawn by rule along the surveyed slope', { source: 'marBeltran2014', pattern: 'carved' }),
  basin: entry('basin-wall', 'Wall of the round basin', 'measured', 'Line and level from the 2024 laser survey; niches are reported on the south side, their number and size are a choice', { pattern: 'carved' }),
  basinRest: entry('basin-wall-rest', 'Wall of the round basin', 'inferred', 'Here the survey shows only a bank of earth; the round is closed with a wall like the one that stands elsewhere', { pattern: 'carved' }),
  water: entry('basin-water', 'Water in the round basin', 'choice', 'Read as a reservoir by most writers; how high the water stood is not known', { kind: 'water', pattern: 'river', source: null }),
  silt: entry('basin-floor', 'Floor of the round basin', 'measured', 'About 94 m across in the 2024 laser survey, level to a decimetre', { kind: 'ground', pattern: 'trodden' }),
  field: entry('fields', 'Terraced fields after the harvest', 'inferred', 'The terraces of Qolqampata bore the Sun\'s maize (Garcilaso V, 2)', { kind: 'field', source: 'garcilaso1609', pattern: 'stubble' }),
  court: entry('court', 'Courts of Qolqampata', 'choice', 'Packed earth', { kind: 'ground', source: null, pattern: 'trodden' }),
  way: entry('way', 'Way from Qolqampata up to Saqsaywaman', 'inferred', 'A zigzag road from the terraces of Qolqampata to the headland (Squier 1877); its line is a choice', { kind: 'road', source: 'squier1877', pattern: 'trodden' }),
};
const ringOf = (r) => r.map(([x, z]) => ({ x, z }));
const AREAS = { rock: PLAN.areas.rock.map(ringOf), basin: ringOf(PLAN.areas.basin), fields: PLAN.areas.fields.map(ringOf) };

/** A wall's chains between its gates, with each gate's opening. */
function chainsOf(w, gates) {
  const pts = w.points.map((p, i) => ({ p, foot: w.foot[i], held: w.held[i], s: i })), cuts = [];
  for (const g of gates) {
    let best = null;
    for (let i = 0; i + 1 < w.points.length; i++) {
      const [a, b] = [w.points[i], w.points[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const t = (g.at[0] - a[0]) * u[0] + (g.at[1] - a[1]) * u[1], d = Math.abs((g.at[1] - a[1]) * u[0] - (g.at[0] - a[0]) * u[1]);
      if (t > 0 && t < L && (!best || d < best.d)) best = { d, i, t, L, u };
    }
    if (best && best.d < 2) cuts.push({ ...best, g });
  }
  cuts.sort((a, b) => a.i - b.i || a.t - b.t);
  const chains = [], doors = [];
  let from = 0, start = [];
  for (const c of cuts) {
    const at = (t) => { const f = t / c.L, a = pts[c.i], b = pts[c.i + 1]; return { p: [a.p[0] + c.u[0] * t, a.p[1] + c.u[1] * t], foot: lerp(a.foot, b.foot, f), held: lerp(a.held, b.held, f) }; };
    const l = at(c.t - c.g.width / 2), r = at(c.t + c.g.width / 2), n = [-c.u[1], c.u[0]], floor = Math.min(l.foot, r.foot), held = Math.max(l.held, r.held);
    chains.push([...start, ...pts.slice(from, c.i + 1), l, 'jamb']);
    doors.push({ l, r, n, u: c.u, floor, held, width: c.g.width });
    start = ['jamb', r]; from = c.i + 1;
  }
  chains.push([...start, ...pts.slice(from)]);
  return { chains, doors };
}

/** How far the way behind a gate must turn (radians) for a strip `half` wide on each side and `len` long to pass clear of the zigzag walls' backs. */
function turned(d, from, half, len) {
  const near = PLAN.walls.filter((w) => w.tier).flatMap((w) => w.points.slice(1).map((b, i) => [w.points[i], b])).filter(([a, b]) => Math.hypot((a[0] + b[0]) / 2 - from[0], (a[1] + b[1]) / 2 - from[1]) < 25);
  const clear = (x, z) => near.every(([a, b]) => { // (a wall's stone lies between its face and `thick` behind it)
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], t = (x - a[0]) * u[0] + (z - a[1]) * u[1], k = -(x - a[0]) * u[1] + (z - a[1]) * u[0];
    return t < -0.3 || t > l + 0.3 || k < -0.2 || k > Z.thick; });
  let best = [Infinity, 0];
  for (let q = 0; q <= 60; q += 3) for (const s of q ? [-1, 1] : [1]) {
    const w = (s * q * Math.PI) / 180, n = [d.n[0] * Math.cos(w) - d.n[1] * Math.sin(w), d.n[0] * Math.sin(w) + d.n[1] * Math.cos(w)];
    let bad = 0;
    for (let b = 1; b <= len; b += 0.4) for (const a of [-half, 0, half]) if (!clear(from[0] + n[0] * b + n[1] * a, from[1] + n[1] * b - n[0] * a)) bad++;
    if (bad < best[0]) best = [bad, w];
  }
  return best[1];
}

// The survey's ground and the many plain stones are trimmed a little closer than the town's walls.
const GROUND_LOD = [{ far: 0, error: 0.04, light: 0.08 }, { far: 90, error: 0.08 }, { far: 180, error: 0.14 }, { far: 650, error: 0.5 }];
const WALL_LOD = [{ far: 0, error: 0.006, light: 0.03 }, { far: 20, error: 0.016, light: 0.05 }, { far: 50, error: 0.04 }, { far: 180, error: 0.14 }, { far: 650, error: 0.5 }];

export function saqsaywamanParts() {
  const terrain = loadTerrain(), stones = collector(), col = P.stone, M = mason(stones, { colour: col, tone: P.tone, joint: Z.joint, swell: Z.swell }), { lay } = M;
  const wall = (id, all, opts) => M.wall(id, all, { topKey: E.top, ...opts });
  const corridors = [];
  for (const w of PLAN.walls) {
    if (w.tier) {
      const { chains, doors } = chainsOf(w, PLAN.gates.filter((g) => g.wall === w.id)), key = E.zigzag[w.tier - 1];
      const run = { thick: Z.thick, lean: Z.lean, courses: Z.courses, grade: Z.grade, breast: Z.breast[w.tier - 1], bury: Z.bury, back: true, key };
      chains.forEach((c, k) => {
        // The jambs: the wall turns in at a gate by its own thickness.
        const inn = (q, d) => ({ ...q, jamb: true, p: [q.p[0] + d.n[0] * Z.thick, q.p[1] + d.n[1] * Z.thick] });
        const C = c.at(-1) === 'jamb' ? [...c.slice(0, -1), inn(c.at(-2), doors[k])] : [...c];
        if (C[0] === 'jamb') C[0] = inn(C[1], doors[k - 1]);
        wall(`${w.id}|${k}`, C, run);
      });
      doors.forEach((d, k) => {
        const id = `${w.id}|gate|${k}`, W = d.width, up = d.held - d.floor, n = Math.max(3, Math.round(up / G.stair[1])), len = n * G.stair[0], d0 = Z.thick + 0.15; // (the stair begins behind the wall, clear of the lintel)
        const at = (q, a) => [q.p[0] + d.n[0] * a, q.p[1] + d.n[1] * a];
        // The way behind: straight in, or turned as far as it must to pass beside the zigzag's next side.
        const e = Z.thick - 0.1, m0 = [(d.l.p[0] + d.r.p[0]) / 2 + d.n[0] * e, (d.l.p[1] + d.r.p[1]) / 2 + d.n[1] * e], turnTo = turned(d, m0, W / 2 + 0.55, d0 - e + len + 1.6);
        const n2 = [d.n[0] * Math.cos(turnTo) - d.n[1] * Math.sin(turnTo), d.n[0] * Math.sin(turnTo) + d.n[1] * Math.cos(turnTo)], u2 = [d.u[0] * Math.cos(turnTo) - d.u[1] * Math.sin(turnTo), d.u[0] * Math.sin(turnTo) + d.u[1] * Math.cos(turnTo)];
        const way = (a, b) => [m0[0] + u2[0] * a + n2[0] * b, m0[1] + u2[1] * a + n2[1] * b], far = d0 - e + len + 0.6;
        const near = (m) => -Math.max(0, m * Math.sin(turnTo)) * W; // (on the outside of the bend the side starts earlier)
        const side = (m, order) => wall(`${id}|${order}`, [{ p: way(m * W / 2, near(m)), foot: d.floor, held: d.held, head: d.held + 0.12 }, { p: way(m * W / 2, far), foot: d.held - 0.3, held: d.held, head: d.held + 0.12 }][order ? 'reverse' : 'slice'](),
          { thick: 1.3, lean: 0.03, courses: 4, grade: 0.85, breast: 0, bury: 0.4, back: false, key: E.gate });
        side(-1, 0); side(1, 1);
        // The lintel, and the wall over it.
        const y = d.floor + G.height, top = y + G.lintel[0], mid = [(d.l.p[0] + d.r.p[0]) / 2, (d.l.p[1] + d.r.p[1]) / 2];
        const place = (g, a, b, h) => { // local x along the opening, z into the wall
          const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(d.u[0], 0, d.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(d.n[0], 0, d.n[1]));
          m.setPosition(mid[0] + d.u[0] * a + d.n[0] * b, h, mid[1] + d.u[1] * a + d.n[1] * b); g.applyMatrix4(m); return g; };
        const step = (g, b, h) => { const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(u2[0], 0, u2[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n2[0], 0, n2[1])), [x, z] = way(0, b); m.setPosition(x, h, z); g.applyMatrix4(m); return g; };
        // Behind the leaning jambs the way's own upright sides, so that nothing looks past them.
        for (const m of [-1, 1]) stones.add(place(block(0.9, d.held - d.floor + 0.3, e - 0.9, 0.05), m * (W / 2 + 0.47), 0.95 + (e - 0.9) / 2, (d.held + d.floor - 0.3) / 2), col.map((v) => v * 0.97), E.gate);
        const lean = Z.lean * (y - d.floor + Z.bury), wide = W + 2 * (lean + G.lintel[1]); // (the jambs lean apart; the lintel lies on them)
        stones.add(place(block(wide, G.lintel[0], Z.thick - lean + 0.06, 0.07), 0, lean + (Z.thick - lean) / 2, y + G.lintel[0] / 2), col.map((v) => v * 1.03), E.gate);
        const head = d.held + Z.breast[w.tier - 1];
        if (head - top > 0.5) { const o = Z.lean * (top - d.floor + Z.bury), more = Z.lean * (head - d.floor + Z.bury) + 0.04, q = (p, s) => ({ p: [at(p, o)[0] + d.u[0] * s * more, at(p, o)[1] + d.u[1] * s * more], foot: top, held: d.held, head });
          const C = [q(d.l, -1), q(d.r, 1)];
          lay(megaliths({ id: `${id}|over`, points: C.map((c) => c.p), foot: C.map((c) => c.foot), head: C.map((c) => c.head), lean: Z.lean, courses: 1, joint: Z.joint, swell: Z.swell }), key);
          const B = [[at(d.l, Z.thick), -1], [at(d.r, Z.thick), 1]].map(([p, s]) => [p[0] + d.u[0] * s * more, p[1] + d.u[1] * s * more]).reverse();
          lay(megaliths({ id: `${id}|overback`, points: B, foot: [top, top], head: [head, head], lean: 0.02, courses: 1, joint: 0.06, swell: 0.04 }), key);
          lay(wallTop({ id: `${id}|top`, points: C.map((c) => c.p), foot: C.map((c) => c.foot), head: C.map((c) => c.head), lean: Z.lean, thick: Z.thick - o }), E.top); }
        for (let i = 0; i < n; i++) { const h = up / n; stones.add(step(block(W - 0.02, h + 0.25, G.stair[0] + 0.1, 0.03), d0 - e + (i + 0.5) * G.stair[0] + 0.05, d.floor + (i + 1) * h - (h + 0.25) / 2), col.map((v) => v * (0.86 + 0.12 * noise(i * 1.7, k * 3.1, 5))), E.gate); }
        corridors.push({ mid, u: d.u, n: d.n, half: W / 2 + 0.45, d0: Z.thick + 0.3, len: 0.01, floor: d.floor, held: d.held }, { mid: m0, u: u2, n: n2, half: W / 2 + 0.45, d0: d0 - e, len, floor: d.floor, held: d.held });
      });
    } else {
      const C = w.points.map((p, i) => ({ p, foot: w.foot[i], held: w.held[i] })), h = C.reduce((s, c) => s + Math.max(0.3, c.held - c.foot), 0) / C.length + T.breast + 0.35;
      const key = w.id.startsWith('qocha-rest') ? E.basinRest : w.inferred ? E.slope : w.id.startsWith('qocha') ? E.basin : E.terrace;
      const run = { thick: T.thick, lean: T.lean, courses: Math.max(2, Math.round(h / (w.inferred ? T.far : w.thick === 1.4 && !/^(south|hill|top|west)/.test(w.id) ? T.outer : T.stone))), grade: 0.9, breast: T.breast, bury: 0.35, back: false, key, topKey: key, great: 0.2, plain: true };
      if (!w.niches) { wall(w.id, C, run); continue; }
      // Niches where the wall stands high enough for them.
      const [w0, w1, height, sill, depth] = P.basin.niche, openings = [];
      let from = 0;
      for (let i = 0; i + 1 < C.length; i++) {
        const L = Math.hypot(C[i + 1].p[0] - C[i].p[0], C[i + 1].p[1] - C[i].p[1]), n = Math.floor(L / P.basin.apart);
        if (Math.min(C[i].held - C[i].foot, C[i + 1].held - C[i + 1].foot) > sill + height + 0.3) for (let k = 0; k < n; k++) openings.push({ s: from + ((k + 0.5) * L) / n, width: [w0, w1], height, sill, depth, frame: 0.34 });
        from += L;
      }
      M.pierced(w.id, C, run, openings, { colour: col.map((v) => v * 1.03), key });
      console.log(`Round basin: ${openings.length} niches`);
    }
  }
  const gates = corridors.length / 2, laid = M.count, works = terrain.ground;
  const lower = qolqampataGround((x, z) => works.exact(x, z), (x, z) => inRing(AREAS.fields[0], x, z));
  const city = qolqampataWalls(M, lower);
  corridors.push(...city.corridors);

  // The ground: the survey's, stepping inside the walls, sunk in the gates' ways, and below the survey Qolqampata's terraces.
  const g = terrain.ground;
  const ring = [[442, 266], [812, 266], [812, 700], [832, 720], [862, 880], [900, 960], [950, 1010], [935, 1160], [780, 1185], [730, 1080], [690, 960], [660, 960], [660, 770], [575, 770], [575, 722], [376, 720], [376, 541], [442, 541]]
    .map(([a, b]) => { const [x, z] = toScene(a, b); return { x, z }; });
  const { water, depth, shore } = P.basin;
  // Along the terrace walls the ground stands clear of the stones: at the foot before them, at the head behind.
  const near = new Map(), CELL = 8;
  for (const w of [...PLAN.walls.filter((q) => !q.tier), ...city.lines]) for (let i = 0; i + 1 < w.points.length; i++) {
    const [a, b] = [w.points[i], w.points[i + 1]], q = { a, b, f0: w.foot[i], f1: w.foot[i + 1], h0: w.held[i], h1: w.held[i + 1], drawn: !!w.inferred || w.id.startsWith('qolq'), l: Math.hypot(b[0] - a[0], b[1] - a[1]) };
    for (let X = Math.floor((Math.min(a[0], b[0]) - 3) / CELL); X <= Math.floor((Math.max(a[0], b[0]) + 3) / CELL); X++) for (let Y = Math.floor((Math.min(a[1], b[1]) - 3) / CELL); Y <= Math.floor((Math.max(a[1], b[1]) + 3) / CELL); Y++) { const k = `${X},${Y}`; if (!near.has(k)) near.set(k, []); near.get(k).push(q); }
  }
  const beside = (x, z, y) => {
    let low = Infinity, high = -Infinity;
    for (const q of near.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const u = [(q.b[0] - q.a[0]) / q.l, (q.b[1] - q.a[1]) / q.l], t = (x - q.a[0]) * u[0] + (z - q.a[1]) * u[1], k = -(x - q.a[0]) * u[1] + (z - q.a[1]) * u[0], f = t / q.l;
      if (t < -0.4 || t > q.l + 0.4) continue;
      if (k > -2.6 && k < 0.8) low = Math.min(low, lerp(q.f0, q.f1, f) + Math.max(0, -k - 0.5) * 0.7);
      else if (q.drawn && k >= 0.8 && k < 2.4) high = Math.max(high, lerp(q.h0, q.h1, f) - 0.05);
    }
    return Math.min(low, Math.max(high, y));
  };
  const level = (x, z) => {
    let y = hilltopLevel(...toScan(x, z)) ?? beside(x, z, lower.levelOf(x, z)?.y ?? g.exact(x, z));
    if (inRing(AREAS.basin, x, z)) y = Math.min(y, lerp(water + 0.12, water - depth, smooth((ringDistance(AREAS.basin, x, z) - 0.8) / (shore * 2))));
    for (const c of corridors) {
      const a = (x - c.mid[0]) * c.u[0] + (z - c.mid[1]) * c.u[1], b = (x - c.mid[0]) * c.n[0] + (z - c.mid[1]) * c.n[1];
      if (Math.abs(a) > c.half || b < -0.5 || b > c.d0 + c.len + 0.2) continue;
      y = Math.min(y, lerp(c.floor, c.held, Math.min(1, Math.max(0, (b - c.d0) / c.len))) - (b > c.d0 - 0.4 ? 0.12 : 0));
    }
    return y;
  };
  const keys = [null, E.ground, E.rock, E.field, E.silt, E.court, E.way], ID = { ground: 1, rock: 2, field: 3, silt: 4, court: 5, way: 6 };
  const LC = values(LANDCOVER).albedo, STRAW = values(TOWN).albedo.thatch[1];
  const steep = (x, z) => Math.hypot(g.exact(x + 0.7, z) - g.exact(x - 0.7, z), g.exact(x, z + 0.7) - g.exact(x, z - 0.7)) / 1.4;
  const bare = (x, z) => AREAS.rock.some((r) => inRing(r, x, z));
  const wallLines = [...PLAN.walls.filter((w) => !w.tier), ...city.lines, ...city.strips];
  const isField = (x, z) => (lower.levelOf(x, z)?.use === 'field' || AREAS.fields.some((r) => inRing(r, x, z))) && wayAt(x, z) > 0.4;
  const patch = groundPatch({ terrain, rings: [ring], margin: 6, step: 0.625, edge: 6, designed: (x, z) => ({ y: level(x, z) }),
    colour: (x, z) => {
      const base = terrain.albedoAt(x, z, 7.5, true), n = noise(x / 9, z / 9, 3) * 0.6 + noise(x / 2.3, z / 2.3, 4) * 0.4, fine = noise(x * 0.8, z * 0.8, 8), [Xs, Ys] = toScan(x, z);
      const way = 1 - smooth((wayAt(x, z) + 0.3) / 0.7);
      let albedo, id = ID.ground;
      if (inRing(AREAS.basin, x, z)) { albedo = scale3(mix3(SOIL, base, 0.25 * n), lerp(0.55, 0.95, smooth((level(x, z) - water + 0.1) / 0.25))); id = ID.silt; }
      else if (bare(x, z)) {
        // Bare rock, with soil and grass in its hollows.
        const s = steep(x, z), rocky = smooth((s + 0.55 * noise(x / 3.1, z / 3.1, 9) + 0.25 * fine - 0.42) / 0.16);
        albedo = mix3(base, scale3(P.rock, 0.86 + 0.28 * n), rocky); if (rocky > 0.5) id = ID.rock;
      } else if (isField(x, z)) { albedo = mix3(scale3(mix3(LC.bareSoil, STRAW, 0.18 + 0.12 * fine), 0.72 * (0.9 + 0.2 * n)), base, 0.45 * smooth((n - 0.5) / 0.2)); id = ID.field; }
      else if (lower.levelOf(x, z)?.use === 'court') { albedo = mix3(base, SOIL, 0.6 + 0.35 * n); id = ID.court; }
      else if (HILLTOP.levels.some((l) => inside(l.ring, Xs, Ys))) albedo = mix3(base, SOIL, P.plaza * (0.7 + 0.5 * n));
      else { // trodden on the esplanade and between the walls
        const w = Ys > 541 && Ys < 725 ? lerp(P.worn[0], P.worn[1], smooth((Ys - 575) / 25)) * smooth((Ys - 541) / 14) : P.worn[1] * 0.5;
        albedo = mix3(base, SOIL, Math.min(0.9, w * 2 * n * n));
      }
      if (way > 0) { albedo = mix3(albedo, scale3(SOIL, 0.94 + 0.12 * fine), way); if (way > 0.5) id = ID.way; }
      return { albedo, id };
    } });
  // The ways' steps, the stooks on the fields, the seats cut into the rock.
  const flights = wayFlights(M, wallLines, level), extras = collector();
  const set = [[-262, -690, -60, -540], [-200, -580, -50, -340]].reduce((n, box) => n + stooks(box, (x, z) => isField(x, z) && !wallLines.some((w) => w.points.some((p, i) => i && nearLine(w.points[i - 1], p, x, z) < 1.8)) && !(box[1] > -600 && inRing(AREAS.fields[0], x, z)), level, extras), 0);
  for (const s of QOLQAMPATA.seats) {
    const [cx, cz] = toScene(...s.at), a = (s.facing * Math.PI) / 180, f = [Math.cos(a), Math.sin(a)], u = [f[1], -f[0]], [tread, rise] = P.seat.step, high = level(cx, cz) + s.tiers * 0.26; // facing out of the rock, the steps going down before it and to both sides
    for (let k = 0; k < s.tiers; k++) {
      const w = P.seat.wide + 2 * k * tread, d = 0.75 + k * tread, y = high - k * rise, low = Math.min(...[-1, 0, 1].map((m) => level(cx + f[0] * d + (u[0] * m * w) / 2, cz + f[1] * d + (u[1] * m * w) / 2)), y - rise) - 0.4;
      stones.add(placed(block(w, y - low, d + 0.6, 0.05), [cx + f[0] * (d / 2 - 0.3), cz + f[1] * (d / 2 - 0.3)], u, [-f[0], -f[1]], (y + low) / 2), P.rock.map((v) => v * (1.02 - 0.03 * k)), { key: `saqsaywaman:${s.id}`, label: s.label, kind: 'rock', evidence: 'inferred', source: 'squier1877', ref: 'Broad seats rising one above the other in front and to the sides, like a stairway (Squier 1877); place from OpenStreetMap, sizes a choice', pattern: 'polished' });
    }
    if (s.tiers > 3) { const back = 0.45; stones.add(placed(block(P.seat.wide + 0.5, 2.2, 0.9, 0.12), [cx - f[0] * back, cz - f[1] * back], u, [-f[0], -f[1]], high - 0.6), P.rock.slice(), { key: `saqsaywaman:${s.id}-back`, label: s.label, kind: 'rock', evidence: 'choice', source: null, ref: 'A low back to the seat', pattern: 'polished' }); }
  }
  // The bare rock is a part of its own, with the stone's surface.
  const split = (rocky) => {
    const src = patch.geometry, I = src.index.array, map = new Map(), idx = [], pos = [], nor = [], alb = [], ids = [];
    const take = (v) => { if (!map.has(v)) { map.set(v, map.size); for (let k = 0; k < 3; k++) { pos.push(src.attributes.position.array[v * 3 + k]); nor.push(src.attributes.normal.array[v * 3 + k]); alb.push(patch.albedo[v * 3 + k]); } ids.push(rocky ? ID.rock : patch.ids[v] === ID.rock ? ID.ground : patch.ids[v]); } return map.get(v); };
    for (let t = 0; t < I.length; t += 3) if (((patch.ids[I[t]] === ID.rock) + (patch.ids[I[t + 1]] === ID.rock) + (patch.ids[I[t + 2]] === ID.rock) >= 2) === rocky) idx.push(take(I[t]), take(I[t + 1]), take(I[t + 2]));
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setIndex(idx);
    return { geometry: q, albedo: new Float32Array(alb), features: { keys, ids: Uint16Array.from(ids) } };
  };
  const rock = split(true), soil = split(false);
  // The basin's water.
  const rim = AREAS.basin.map((p) => new THREE.Vector2(p.x, p.z)), tris = THREE.ShapeUtils.triangulateShape(rim, []), pool = new THREE.BufferGeometry();
  pool.setAttribute('position', new THREE.Float32BufferAttribute(rim.flatMap((p) => [p.x, water, p.y]), 3)); pool.setAttribute('normal', new THREE.Float32BufferAttribute(rim.flatMap(() => [0, 1, 0]), 3));
  pool.setIndex(tris.flatMap(([a, b, c]) => { const [A, B, C] = [a, b, c].map((i) => rim[i]); return (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0 ? [a, b, c] : [a, c, b]; }));
  console.log(`Saqsaywaman: ${laid} stones, ${gates} gates; Qolqampata ${M.count - laid}, ${city.lines.length} walls on the slope, ${flights} flights of steps, ${set} stooks`);
  const common = { article: ARTICLE, evidence: 'measured' };
  return {
    holes: patch.holes,
    parts: [
      { name: 'suchuna-rock', label: 'Suchuna', ...common, ...rock, collide: 'ground', footprint: 0.3, bias: 0.05, surface: 'stone', sky: 0.5, sunTexture: { texel: 0.25, k: 2, up: 0.6 }, lod: GROUND_LOD },
      { name: 'saqsaywaman-ground', tile: 200, label: 'Saqsaywaman', ...common, ...soil, lod: GROUND_LOD,
        collide: 'ground', footprint: 0.3, bias: 0.05, surface: 'earth', sky: 0.5, sunTexture: { texel: 0.25, k: 2, up: 0.6 } },
      { name: 'qocha-water', label: 'Water in the round basin', ...common, evidence: 'choice', geometry: pool, albedo: new Float32Array(rim.flatMap(() => P.basin.colour)), facing: Uint16Array.from(rim.flatMap(() => [65535, 32768, 0, 65535])), features: { keys: [null, E.water], ids: new Uint16Array(rim.length).fill(1) },
        surface: 'stone', collide: false, footprint: 0.5, sky: 0.5 },
      { name: 'terrace-stooks', label: 'Stalks of maize set up to dry', ...common, evidence: 'choice', ...extras.build(), collide: false, footprint: 0.05, bias: 0.02, sky: 0.3, minor: true },
      { name: 'saqsaywaman-walls', label: 'Walls of Saqsaywaman', ...common, ...stones.build(), surface: 'stone', collide: 'solid', footprint: 0.12, bias: 0.015, sky: 0.4, lod: WALL_LOD },
      ...hilltopParts(toScene, { ...common, evidence: 'inferred' }, [qolqampataHalls]),
    ],
  };
}

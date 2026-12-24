// Saqsaywaman, the hill above Cusco: the ground of its open laser survey, the
// three zigzag walls and the hill's terrace walls laid stone by stone on the
// surveyed lines (../megalith.mjs), the gates and their stairs.
// Data: data/sites/cusco/plan/saqsaywaman.json and terrain/{survey,works}.*
// (tools/saqsaywaman/plan.py); parameters: params/sites/cusco/saqsaywaman.js.

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SITE_DATA } from '../../../src/shared/config.js';
import { CU_SAQSAYWAMAN, LANDCOVER, values } from '../../../src/shared/params/index.js';
import { inward, megaliths, wallTop } from '../megalith.mjs';
import { groundPatch } from '../patch.mjs';
import { surveyGrid } from '../survey.mjs';
import { collector } from './temple.mjs';
import { HILLTOP, hilltopLevel, hilltopParts } from './saqsaywaman-hilltop.mjs';
import { loadTerrain } from './terrain.mjs';
import { roundedBox } from '../temple/stone.mjs';

/** A stone with worn edges about its own middle. */
function block(w, h, d, r) { const g = roundedBox(w, h, d, r, { step: 0.6 }); g.translate(-w / 2, -h / 2, -d / 2); g.computeVertexNormals(); return g; }

const P = values(CU_SAQSAYWAMAN), Z = P.zigzag, T = P.terrace, G = P.gate, SOIL = values(LANDCOVER).albedo.bareSoil;
const ARTICLE = 'saqsaywaman';
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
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

/** The 30 m heights with the survey's ground in them. */
export function surveyedHeights(h, meta) {
  const { all } = survey(), out = new Float32Array(h);
  for (let r = 0, k = 0; r < meta.size; r++) for (let c = 0; c < meta.size; c++, k++) {
    const x = meta.originX + c * meta.spacing, z = meta.originZ + r * meta.spacing, w = smooth(all.inside(x, z) / EDGE);
    if (!w) continue;
    let s = 0, n = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const y = all.at(x + a * 5, z + b * 5); if (y !== null) { s += y; n++; } }
    if (n) out[k] = lerp(h[k], s / n, w);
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
      memo.set(key, m.length ? m.reduce((a, b) => a + b, 0) / m.length : null);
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
  rock: entry('suchuna', 'Suchuna, the grooved rock', 'measured', 'The 2024 laser survey; its slides and carved seats are finer than the grid', { kind: 'rock', pattern: 'outcrop' }),
  ground: entry('ground', 'Ground of Saqsaywaman', 'measured', 'The 2024 laser survey, without trees, roads, stands and shelters', { kind: 'ground', pattern: 'sward' }),
};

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

export function saqsaywamanParts() {
  const terrain = loadTerrain(), stones = collector(), col = P.stone;
  let count = 0;
  const lay = (list, key) => { for (const s of list) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
    g.setIndex(s.idx);
    const t = lerp(P.tone[0], P.tone[1], s.tone), warm = ((s.tone * 7.3) % 1) - 0.5;
    stones.add(g, [col[0] * t * (1 + 0.05 * warm), col[1] * t, col[2] * t * (1 - 0.07 * warm)], key); count++;
  } };
  /** A free-standing length: its two faces and its top. */
  const wall = (id, all, { thick, lean, courses, grade, breast, bury, back, key, ...rest }) => {
    const C = all.filter((c, i) => !i || Math.hypot(c.p[0] - all[i - 1].p[0], c.p[1] - all[i - 1].p[1]) > 0.15);
    if (C.length < 2) return;
    const points = C.map((c) => c.p), foot = C.map((c) => c.foot - bury), head = C.map((c) => c.head ?? c.held + breast);
    lay(megaliths({ id, points, foot, head, lean, courses, grade, joint: Z.joint, swell: Z.swell, ...rest }), key);
    // Top and back run from jamb to jamb, square to the wall.
    const B = C.filter((c) => !c.jamb), bp = B.map((c) => c.p), top = B.map((c) => c.head ?? c.held + breast);
    if (B.length < 2) return;
    lay(wallTop({ id, points: bp, foot: B.map((c) => c.foot - bury), head: top, lean, thick }), E.top);
    if (back) lay(megaliths({ id: `${id}|back`, points: inward(bp, thick).reverse(), foot: B.map((c) => c.held - 0.4).reverse(), head: top.reverse(), lean: 0.02, courses: 3, grade: 0.85, joint: 0.06, swell: 0.04, great: 0.15, plain: true }), key);
  };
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
      wall(w.id, C, { thick: T.thick, lean: T.lean, courses: Math.max(2, Math.round(h / T.stone)), grade: 0.9, breast: T.breast, bury: 0.35, back: false, key: E.terrace, great: 0.2, plain: true });
    }
  }
  console.log(`Saqsaywaman: ${count} stones, ${corridors.length / 2} gates`);

  // The ground: the survey's, stepping inside the walls, sunk in the gates' ways.
  const g = terrain.ground, X0 = 376, X1 = 802, Y0 = 541, Y1 = 720;
  const ring = [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]].map(([a, b]) => { const [x, z] = toScene(a, b); return { x, z }; });
  const level = (x, z) => {
    let y = hilltopLevel(...toScan(x, z)) ?? g.exact(x, z);
    for (const c of corridors) {
      const a = (x - c.mid[0]) * c.u[0] + (z - c.mid[1]) * c.u[1], b = (x - c.mid[0]) * c.n[0] + (z - c.mid[1]) * c.n[1];
      if (Math.abs(a) > c.half || b < -0.5 || b > c.d0 + c.len + 0.2) continue;
      y = Math.min(y, lerp(c.floor, c.held, Math.min(1, Math.max(0, (b - c.d0) / c.len))) - (b > c.d0 - 0.4 ? 0.12 : 0));
    }
    return y;
  };
  const patch = groundPatch({ terrain, rings: [ring], margin: 6, step: 0.625, edge: 6, designed: (x, z) => ({ y: level(x, z) }),
    colour: (x, z) => {
      const base = terrain.albedoAt(x, z, 7.5, true), n = noise(x / 9, z / 9, 3) * 0.6 + noise(x / 2.3, z / 2.3, 4) * 0.4;
      const [, Yy] = [0, (z - FRAME.az[2]) / FRAME.az[1]], w = lerp(P.worn[0], P.worn[1], smooth((Yy - 575) / 25)) * smooth((Yy - 541) / 14);
      if (HILLTOP.levels.some((l) => inside(l.ring, ...toScan(x, z)))) return { albedo: mix3(base, SOIL, P.plaza * (0.7 + 0.5 * n)), id: 1 };
      return { albedo: mix3(base, SOIL, Math.min(0.9, w * 2 * n * n)), id: 1 };
    } });
  // Suchuna, the rock across the esplanade, and the round basin behind it, as surveyed.
  const all = survey().all, box = [[400, 262], [712, 262], [712, 522], [400, 522]].map(([a, b]) => { const [x, z] = toScene(a, b); return { x, z }; });
  const steep = (x, z) => { const h = (a, b) => all.at(x + a, z + b) ?? g.heightAt(x + a, z + b); return Math.hypot(h(1.2, 0) - h(-1.2, 0), h(0, 1.2) - h(0, -1.2)) / 2.4; };
  const suchuna = groundPatch({ terrain, rings: [box], margin: 8, step: 1.25, edge: 8, designed: (x, z) => ({ y: all.at(x, z) ?? g.heightAt(x, z) }),
    colour: (x, z) => { const s = steep(x, z), n = noise(x / 6, z / 6, 9), rocky = smooth((s - 0.42 + 0.25 * (n - 0.5)) / 0.12); return { albedo: mix3(terrain.albedoAt(x, z, 7.5, true), P.rock.map((v) => v * (0.85 + 0.3 * n)), rocky), id: rocky > 0.5 ? 2 : 1 }; } });
  const common = { article: ARTICLE, evidence: 'measured' };
  return {
    holes: [...patch.holes, ...suchuna.holes],
    parts: [
      { name: 'saqsaywaman-ground', label: 'Saqsaywaman', ...common, geometry: patch.geometry, albedo: patch.albedo, features: { keys: [null, E.ground], ids: patch.ids },
        collide: 'ground', footprint: 0.3, bias: 0.05, surface: 'earth', sky: 0.5, sunTexture: { texel: 0.25, k: 2, up: 0.6 } },
      { name: 'suchuna-ground', label: 'Suchuna', ...common, geometry: suchuna.geometry, albedo: suchuna.albedo, features: { keys: [null, E.ground, E.rock], ids: suchuna.ids },
        collide: 'ground', footprint: 0.6, bias: 0.06, surface: 'earth', sky: 0.5, sunTexture: { texel: 0.4, k: 2, up: 0.6 } },
      { name: 'saqsaywaman-walls', label: 'Walls of Saqsaywaman', ...common, ...stones.build(), surface: 'stone', collide: 'solid', footprint: 0.12, bias: 0.015, sky: 0.4 },
      ...hilltopParts(toScene, { ...common, evidence: 'inferred' }),
    ],
  };
}

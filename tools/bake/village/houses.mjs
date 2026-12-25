// The houses of common people: one round or D-shaped room of rough stones laid
// in mud, one low door, a thick cone of thatch whose eaves come down over the
// door's head; and the small round tombs beside the villages.
// Measures: src/shared/params/rural.js.

import * as THREE from 'three';
import { TOWN, values } from '../../../src/shared/params/index.js';
import { RURAL } from '../../../src/shared/params/rural.js';
import { noise, scale3 } from '../terraces.mjs';
import { CUT } from '../town/thatch.mjs';
import { inRing, sheets } from './ground.mjs';

const R = values(RURAL).house, { thatch: [, THATCH] } = values(TOWN).albedo, TAU = 2 * Math.PI;
const SOOT = [0.028, 0.021, 0.015], COURSE = 0.5; // m: straw laid in courses up the slope
const lerp = (a, b, t) => a + (b - a) * t;
/** Compass bearing → the way it points, [x, z]. */
export const toward = (b) => [Math.sin((b * Math.PI) / 180), -Math.cos((b * Math.PI) / 180)];

/** The middle of the wall about a house: ρ(φ), φ clockwise seen from above from its door. A D has its back flat. */
export const shapeOf = (h) => (phi) => { const c = -Math.cos(phi); return h.back ? Math.min(h.r, (h.r * h.back) / Math.max(1e-3, c)) : h.r; };

/**
 * The platform a house stands on: its own ring where it is let into the slope,
 * and a yard before the door.
 */
export function padOf(h, yard = R.yard) {
  const f = toward(h.door), s = [-f[1], f[0]], rho = shapeOf(h), pts = [], P = (u, v) => [h.at[0] + f[0] * u + s[0] * v, h.at[1] + f[1] * u + s[1] * v];
  for (let k = 0; k < 14; k++) { const phi = (k / 14) * TAU; pts.push([Math.cos(phi) * rho(phi), Math.sin(phi) * rho(phi)]); }
  const reach = h.r + yard[0], w = (h.r + 0.2) * yard[1];
  pts.push([reach - 0.5, -w], [reach, -w * 0.6], [reach + 0.15, w * 0.1], [reach - 0.1, w * 0.7], [reach - 0.7, w]);
  // Their convex hull.
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l) => { const o = []; for (const p of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
  return [...half(pts), ...half([...pts].reverse())].map(([u, v]) => P(u, v));
}

/**
 * One house.
 * @param h { at, r, door (bearing), back?, high?, tomb? } @param floor its floor's level
 * @param ground (x, z) → the ground outside @param rand
 * @returns { stone: geometry, slabs: [quads…], roof: { pos, idx, slope, tint, soot }, top }
 */
export function roundHouse(h, floor, ground, rand) {
  const f = toward(h.door), s = [-f[1], f[0]], rho = shapeOf(h), t = h.tomb ? 0.32 : R.thick, N = Math.max(10, Math.round((TAU * h.r) / 0.75));
  const at = (phi, r, y) => [h.at[0] + (f[0] * Math.cos(phi) + s[0] * Math.sin(phi)) * r, y, h.at[1] + (f[1] * Math.cos(phi) + s[1] * Math.sin(phi)) * r];
  const outer = (phi) => rho(phi) + t / 2, gap = Math.asin(Math.min(0.9, (h.tomb ? 0.24 : R.door[0] / 2) / h.r)), doorTop = h.tomb ? 0.5 : R.door[1];
  // It stands clear of the slope behind it.
  let back = -Infinity;
  for (let k = 0; k < 12; k++) { const p = at((k / 12) * TAU, outer(0) + 0.35, 0); back = Math.max(back, ground(p[0], p[2])); }
  const high = Math.max(h.high ?? lerp(...R.wall, rand()), Math.min(2.3, back - floor + 0.55)), top = floor + high, quads = [];
  const lean = (y) => (y - floor) * 0.04, phis = Array.from({ length: N + 1 }, (_, k) => gap + ((TAU - 2 * gap) * k) / N);
  const foot = (phi) => { const p = at(phi, outer(phi) + 0.2, 0); return Math.min(floor, ground(p[0], p[2])) - 0.3; };
  const radial = (phi, k = 1) => { const p = at(phi, 1, 0); return [(p[0] - h.at[0]) * k, 0, (p[2] - h.at[1]) * k]; };
  for (let k = 0; k < N; k++) {
    const [a, b] = [phis[k], phis[k + 1]], m = (a + b) / 2, O = (p, y) => at(p, outer(p) - lean(y), y), I = (p, y) => at(p, rho(p) - t / 2, y);
    quads.push([[O(a, foot(a)), O(b, foot(b)), O(b, top), O(a, top)], radial(m)], [[I(a, floor - 0.1), I(b, floor - 0.1), I(b, top), I(a, top)], radial(m, -1)], [[O(a, top), O(b, top), I(b, top), I(a, top)], [0, 1, 0]]);
  }
  for (const [p, k] of [[gap, -1], [-gap, 1]]) { const w = [(s[0]) * k, 0, s[1] * k], q = outer(p), i = rho(p) - t / 2; quads.push([[at(p, q, foot(p)), at(p, i, floor - 0.1), at(p, i, top), at(p, q, top)], w]); }
  // Over the door: a long stone, and what is left of the wall.
  if (high > doorTop + 0.1) {
    const y0 = floor + doorTop, q = outer(0) - 0.02, i = rho(0) - t / 2 + 0.02, L = gap * 1.02, C = (p, r, y) => at(p, r, y);
    quads.push([[C(-L, q, y0), C(L, q, y0), C(L, q, top), C(-L, q, top)], radial(0)], [[C(-L, i, y0), C(L, i, y0), C(L, i, top), C(-L, i, top)], radial(0, -1)], [[C(-L, q, y0), C(L, q, y0), C(L, i, y0), C(-L, i, y0)], [0, -1, 0]], [[C(-L, q, top), C(L, q, top), C(L, i, top), C(-L, i, top)], [0, 1, 0]]);
  }
  return { stone: sheets(quads), top, N, roof: cone({ h, rho: (p) => rho(p) + t / 2, top, at, rand, door: h.tomb ? null : { head: floor + doorTop, gap } }) };
}

/**
 * The cone of thatch over a wall ρ at the level `top`: on a tomb, of clay and
 * turf, low and thin. It is made of gores, each its own vertices, since the
 * thatch pattern runs along one fall line a face (src/render/bakedMaterial.js);
 * `sheet` says which vertices at one place share a normal (0 the outside, 1 the
 * cut eave, 2 the underside). Over the door the eave is trimmed back until it
 * clears the door's head.
 */
function cone({ h, rho, top, at, rand, door }) {
  const tomb = h.tomb, over = tomb ? 0.12 : R.eave * lerp(0.8, 1.15, rand()), tan = tomb ? 0.55 : Math.tan((lerp(...R.pitch, rand()) * Math.PI) / 180), thick = tomb ? 0.12 : lerp(...R.thatch, rand()), M = tomb ? 9 : Math.max(24, Math.round((TAU * (h.r + 0.6)) / 0.32));
  const sin = tan / Math.hypot(1, tan), rise = (rho(0) + over) * tan, y0 = top - over * tan, seed = rand() * 50, wear = lerp(0.15, 0.95, rand()), tone = lerp(1.12, 0.62, wear) * lerp(0.9, 1.08, rand()), grey = 0.25 * wear;
  const pos = [], slope = [], tint = [], dark = [], sheet = [], idx = [], fall = (p) => { const q = at(p, 1, 0); return [(q[0] - h.at[0]) * sin, (q[2] - h.at[1]) * sin]; };
  const V = (p, r, y, f, c, k, kind) => { pos.push(...at(p, r, y)); slope.push(...f, wear, c); tint.push(tone * k * (1 - 0.5 * grey), tone * k * (1 - 0.15 * grey), tone * k * (1 + 0.55 * grey)); dark.push(kind === 2 ? 1 : 0); sheet.push(kind); return pos.length / 3 - 1; };
  const nz = (p, k, w, s) => noise(Math.cos(p) * w + seed, Math.sin(p) * w + k * 1.7 + seed, s) - 0.5, rough = tomb ? 0.3 : 1;
  // Courses from the eave to the tip, bulged and settled, a shaggy eave; at the tip the straw is bound and flares.
  const rows = tomb ? 2 : Math.max(4, Math.ceil((rho(0) * Math.hypot(1, tan)) / 0.7)), eave = (p) => (rho(p) + over) * (1 + 0.05 * rough * nz(p, 9, 3, 94)), hang = (p) => rough * (0.16 * nz(p, 1, 2.4, 91) + 0.1 * nz(p, 2, 7, 92));
  // Bundles of straw a hand or two wide lie side by side, each its own height.
  const bundle = (p, k) => (tomb ? 0 : 0.09 * (noise((Math.round((p / TAU) * M) % M) * 1.37 + seed, k * 0.8, 96) - 0.5));
  // How far over the door (1 there, 0 away from it), and the share of the slope cut away.
  const near = (p) => { if (!door) return 0; const t = Math.min(1, Math.max(0, (Math.min(p, TAU - p) - door.gap - 0.1) / 0.4)); return 1 - t * t * (3 - 2 * t); };
  const most = door ? Math.min(over / (rho(0) + over), Math.max(0, (door.head + 0.12 - y0) / rise)) : 0, cut = (p) => most * near(p), calm = (p) => 1 - 0.8 * near(p);
  const row = (p, k) => { const g = cut(p) + (1 - cut(p)) * (k / rows); return [eave(p) * (1 - g) + 0.1 * g - (k ? 0 : 0.05 * rough), y0 + thick + g * rise + rough * (0.16 * Math.sin(Math.PI * g) + 0.14 * nz(p, 3 + k, 2.6, 93)) + bundle(p, k) + (k ? 0 : hang(p) * calm(p))]; };
  const tuft = tomb ? [] : [[0.1, 0.02], [0.17, 0.2], [0.02, 0.3]].map(([r, y]) => [r, y0 + thick + rise + y]);
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d); // (a, b the lower, d, c the upper)
  for (let i = 0; i < M; i++) {
    const p = (i / M) * TAU, q = ((i + 1) / M) * TAU, f = fall((p + q) / 2), c0 = cut((p + q) / 2), course = (k) => ((c0 + (1 - c0) * (k / rows)) * rise) / sin / COURSE + 0.35, shade = (e, k) => 0.86 + 0.28 * noise(((e === p ? i : i + 1) % M) * 0.9 + seed, k * 1.1, 95);
    const G = Array.from({ length: rows }, (_, k) => [p, q].map((e) => V(e, ...row(e, k), f, course(k), shade(e, k), 0)));
    if (tuft.length) for (const [r, y] of tuft) G.push([p, q].map((e) => V(e, r, y, f, course(rows), 0.8, 0)));
    else G.push([p, q].map((e) => V(e, 0.02, y0 + thick + rise, f, course(rows), 0.8, 0)));
    for (let k = 0; k + 1 < G.length; k++) quad(G[k][1], G[k][0], G[k + 1][0], G[k + 1][1]);
    // The eave, rounded over and drawn in below, straws hanging from it, and the underside, black with soot.
    const low = (e) => [eave(e) * (1 - cut(e)) - 0.045 * rough, y0 + cut(e) * rise + (0.5 * hang(e) + 2.2 * bundle(e, 7)) * calm(e)] /* (nearly upright: the pattern of cut straw) */, belly = (e) => { const [r, y] = row(e, 0), [s, b] = low(e); return [r + 0.045 * rough, lerp(y, b, 0.38)]; }, L = [p, q].flatMap((e) => [V(e, ...belly(e), f, CUT, 0.95, 0), V(e, ...low(e), f, CUT, 0.62, 1)]), U = [p, q].flatMap((e) => [V(e, ...low(e), f, 0, 0.5, 2), V(e, rho(e) * 0.35, top + rho(e) * 0.65 * tan, f, 4, 0.5, 2)]), apex = V(p, 0, y0 + rise, f, 8, 0.5, 2);
    quad(G[0][1], L[2], L[0], G[0][0]); quad(L[2], L[3], L[1], L[0]); quad(U[0], U[2], U[3], U[1]); idx.push(U[1], U[3], apex);
    if (!tomb) { const e = lerp(p, q, 0.2 + 0.6 * noise(i * 3.7 + seed, 5, 98)), [r, y] = low(p); idx.push(L[3], V(e, r + 0.01, y - 0.02 - 0.06 * noise(i * 5.3 + seed, 2, 98), f, CUT, 0.7, 1), L[1]); }
  }
  return { pos, slope, tint, dark, sheet, idx, tomb };
}

/**
 * A rectangular house of common people (or a storehouse): four walls of rough
 * stone, one or two low doors, a gabled roof of thatch in gores as the cones'.
 * @param b { c, l, w, turn (./plan.mjs, corners), height, thick, doors: [['front', 0..1]], door?: [width, height], pitch? }
 * @param floor its floor's level @param ground (x, z) → the ground outside
 */
export function longHouse(b, floor, ground, rand) {
  const e = toward(b.turn), d = [-e[1], e[0]], L = b.l / 2, W = b.w / 2, t = b.thick, top = floor + b.height, [dw, dh] = b.door ?? R.long.door, tan = Math.tan(((b.pitch ?? lerp(...R.pitch, rand())) * Math.PI) / 180), quads = [];
  const at = (u, v, y) => [b.c[0] + e[0] * u + d[0] * v, y, b.c[1] + e[1] * u + d[1] * v], way = (u, v) => [e[0] * u + d[0] * v, 0, e[1] * u + d[1] * v];
  const lean = (y) => 1 - Math.max(0, y - floor) * 0.03 / W, foot = (u, v) => { const p = at(u * 1.03, v * 1.06, 0); return Math.min(floor, ground(p[0], p[2])) - 0.3; };
  // One side: from (u0, v0) to (u1, v1) on the outer face, `n` the way it looks; openings as shares of its length.
  const side = ([u0, v0], [u1, v1], n, doors) => {
    const len = Math.hypot(u1 - u0, v1 - v0), N = way(...n), I = way(-n[0], -n[1]), q = (s) => [u0 + ((u1 - u0) * s) / len, v0 + ((v1 - v0) * s) / len];
    const O = (s, y) => { const [u, v] = q(s), k = lean(y); return at(u - n[0] * (1 - k) * W, v - n[1] * (1 - k) * W, y); }, S = (s, y) => { const [u, v] = q(Math.min(len - t, Math.max(t, s))); return at(u - n[0] * t, v - n[1] * t, y); };
    const cuts = [0, len, ...doors.flatMap((k) => [k * len - dw / 2, k * len + dw / 2])].sort((x, y) => x - y);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], c = cuts[i + 1], open = doors.some((k) => Math.abs((a + c) / 2 - k * len) < 0.1), m = open ? 1 : Math.max(1, Math.round((c - a) / 1.3));
      for (let j = 0; j < m; j++) {
        const x = a + ((c - a) * j) / m, y = a + ((c - a) * (j + 1)) / m, head = floor + dh;
        if (open) quads.push([[O(x, head), O(y, head), O(y, top), O(x, top)], N], [[S(x, head), S(y, head), S(y, top), S(x, top)], I], [[O(x, head), O(y, head), S(y, head), S(x, head)], [0, -1, 0]], ...[[x, 1], [y, -1]].map(([s, k]) => [[O(s, foot(...q(s))), S(s, floor - 0.1), S(s, head), O(s, head)], way(((u1 - u0) / len) * k, ((v1 - v0) / len) * k)]));
        else quads.push([[O(x, foot(...q(x))), O(y, foot(...q(y))), O(y, top), O(x, top)], N], [[S(x, floor - 0.1), S(y, floor - 0.1), S(y, top), S(x, top)], I]);
        quads.push([[O(x, top), O(y, top), S(y, top), S(x, top)], [0, 1, 0]]);
      }
    }
  };
  side([-L, W], [L, W], [0, 1], b.doors.filter(([s]) => s === 'front').map(([, k]) => k));
  side([L, -W], [-L, -W], [0, -1], b.doors.filter(([s]) => s === 'back').map(([, k]) => 1 - k));
  side([L, W], [L, -W], [1, 0], []); side([-L, -W], [-L, W], [-1, 0], []);
  const k = lean(top), peak = top + W * k * tan;
  for (const s of [1, -1]) { const u = s * (L - (1 - k) * W); quads.push([[at(u, -W * k, top), at(u, W * k, top), at(u, 0, peak)], way(s, 0)], [[at(u - s * t, -W * k, top), at(u - s * t, W * k, top), at(u - s * t, 0, peak)], way(-s, 0)]); }
  return { stone: sheets(quads), top, roof: gabled({ b, L, W: W * k, top, tan, at, way, rand }) };
}

/** The gabled thatch of a long house: two slopes in gores, cut eaves and verges, a cap along the ridge (vertices as the cones'). */
function gabled({ L, W, top, tan, at, way, rand }) {
  const over = R.long.eave * lerp(0.85, 1.1, rand()), thick = lerp(...R.thatch, rand()), sin = tan / Math.hypot(1, tan), run = W + over, rise = run * tan, y0 = top - over * tan, X = L + 0.32, M = Math.max(12, Math.round((2 * X) / 0.42)), rows = Math.max(3, Math.ceil((run * Math.hypot(1, tan)) / 0.95));
  const seed = rand() * 50, wear = lerp(0.15, 0.95, rand()), tone = lerp(1.12, 0.62, wear) * lerp(0.9, 1.08, rand()), grey = 0.25 * wear, pos = [], slope = [], tint = [], dark = [], sheet = [], idx = [];
  const V = (u, v, y, f, c, s, kind) => { pos.push(...at(u, v, y)); slope.push(...f, wear, c); tint.push(tone * s * (1 - 0.5 * grey), tone * s * (1 - 0.15 * grey), tone * s * (1 + 0.55 * grey)); dark.push(kind === 2 ? 1 : 0); sheet.push(kind); return pos.length / 3 - 1; };
  const quad = (a, b, c, d, turn) => (turn ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d)), u = (i) => -X + (2 * X * i) / M;
  const sag = (i) => -0.12 * Math.sin((Math.PI * i) / M) + 0.1 * (noise(i * 0.31 + seed, 3, 97) - 0.5);
  for (const s of [1, -1]) {
    const f = way(0, s * sin), F = [f[0], f[2]], turn = s < 0;
    const bundle = (i, g) => 0.08 * (noise(i * 1.37 + seed + s, g * 3, 96) - 0.5), hang = (i) => 0.14 * (noise(i * 0.45 + seed, s * 2, 91) - 0.5);
    // The slope ends at the cap's edge: a point hidden under the cap would carry its light down onto the straw in view.
    const up = 1 - 0.4 / run, P = (i, k) => { const g = (up * k) / rows; return [u(i), s * (run * (1 - g) + (k ? 0 : 0.5 * hang(i) - 0.05)), y0 + thick + g * rise + 0.09 * Math.sin(Math.PI * g) + bundle(i, g) + sag(i) * g + (k ? 0 : hang(i))]; };
    const low = (i) => [u(i), s * (run - 0.045), y0 + 0.5 * hang(i)], course = (k) => ((up * k) / rows) * rise / sin / COURSE + 0.35;
    for (let i = 0; i < M; i++) {
      const shade = (j, k) => 0.86 + 0.28 * noise(j * 0.9 + seed, k * 1.1 + s, 95), G = Array.from({ length: rows + 1 }, (_, k) => [i, i + 1].map((j) => V(...P(j, k), F, course(k), shade(j, k), 0)));
      for (let k = 0; k < rows; k++) quad(G[k][0], G[k][1], G[k + 1][1], G[k + 1][0], turn);
      const E = [i, i + 1].map((j) => { const [, v, y] = P(j, 0), [, , b] = low(j); return [V(u(j), v + s * 0.045, lerp(y, b, 0.38), F, CUT, 0.95, 0), V(...low(j), F, CUT, 0.62, 1)]; }), U = [i, i + 1].map((j) => [V(...low(j), F, 0, 0.5, 2), V(u(j), 0, y0 + rise, F, 4, 0.5, 2)]);
      quad(E[0][1], E[1][1], E[1][0], E[0][0], turn); quad(E[0][0], E[1][0], G[0][1], G[0][0], turn); quad(U[0][0], U[0][1], U[1][1], U[1][0], turn);
      { const [, v, y] = low(i), a = noise(i * 3.7 + seed, 5 + s, 98), t = V(u(i + 0.2 + 0.6 * a), v + s * 0.01, y - 0.02 - 0.06 * noise(i * 5.3 + seed, 2 + s, 98), F, CUT, 0.7, 1); if (turn) idx.push(E[0][1], E[1][1], t); else idx.push(E[0][1], t, E[1][1]); }
      // Straw folded over the ridge, its edge sinking into the slope.
      const C = (j, v, y) => [u(j), s * v, y0 + thick + rise + sag(j) - v * tan + y], K = [i, i + 1].map((j) => [V(...C(j, 0.46, -0.03), F, 0.5, 0.85, 0), V(...C(j, 0.2, 0.05 + 0.5 * bundle(j, 5)), F, 0.5, 1, 0), V(...C(j, 0, 0.0), F, 0.5, 1, 0)]);
      quad(K[0][0], K[1][0], K[1][1], K[0][1], turn); quad(K[0][1], K[1][1], K[1][2], K[0][2], turn);
    }
    // The verges.
    for (const i of [0, M]) for (let k = 0; k < rows; k++) { const a = P(i, k), c = P(i, k + 1), g = [k, k + 1].map((q) => [u(i), s * run * (1 - (up * q) / rows), y0 + ((up * q) / rows) * rise]); quad(V(...a, F, 0, 0.8, 1), V(...c, F, 0, 0.8, 1), V(...g[1], F, 0, 0.6, 1), V(...g[0], F, 0, 0.6, 1), turn !== (i > 0)); }
    // The cap's ends, down to the underside.
    for (const i of [0, M]) { const y = y0 + thick + rise + sag(i); const a = V(u(i), s * 0.2, y - 0.2 * tan + 0.05 + 0.5 * bundle(i, 5), F, 0, 0.8, 1), b = V(u(i), s * 0.42, y0 + rise - 0.42 * tan, F, 0, 0.6, 1), c = V(u(i), s * 0.46, y - 0.46 * tan - 0.03, F, 0, 0.8, 1); quad(a, V(u(i), 0, y, F, 0, 0.8, 1), V(u(i), 0, y0 + rise, F, 0, 0.6, 1), b, turn !== (i > 0)); if (turn !== (i > 0)) idx.push(c, b, a); else idx.push(c, a, b); }
  }
  return { pos, slope, tint, dark, sheet, idx };
}

/** Roofs gathered into one geometry, with the thatch pattern's frame. */
export function roofs() {
  const pos = [], slope = [], alb = [], idx = [], ids = [], sheet = [], keys = [null], at = new Map();
  return {
    get count() { return idx.length / 3; },
    add(r, key, colour = THATCH) {
      if (!at.has(key.key)) { at.set(key.key, keys.length); keys.push(key); }
      const o = pos.length / 3, id = at.get(key.key);
      for (const v of r.pos) pos.push(v);
      for (const v of r.slope) slope.push(v);
      for (const v of r.sheet) sheet.push(v);
      for (let i = 0; i < r.dark.length; i++) { alb.push(...(r.dark[i] ? SOOT : colour.map((c, k) => c * r.tint[i * 3 + k]))); ids.push(id); }
      for (const i of r.idx) idx.push(i + o);
    },
    build() {
      if (!idx.length) return {};
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(new THREE.Uint32BufferAttribute(idx, 1)); g.computeVertexNormals(); joined(g.attributes, sheet);
      return { geometry: g, albedo: new Float32Array(alb), slope: new Float32Array(slope), features: { keys, ids: Uint16Array.from(ids) } };
    },
  };
}

/** One normal for the vertices of a sheet that lie at one place. */
function joined({ position: P, normal: N }, sheet) {
  const sum = new Map(), key = (i) => `${sheet[i]},${Math.round(P.getX(i) * 200)},${Math.round(P.getY(i) * 200)},${Math.round(P.getZ(i) * 200)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), n = sum.get(k) ?? [0, 0, 0]; n[0] += N.getX(i); n[1] += N.getY(i); n[2] += N.getZ(i); sum.set(k, n); }
  for (let i = 0; i < P.count; i++) { const n = sum.get(key(i)), l = Math.hypot(...n) || 1; N.setXYZ(i, n[0] / l, n[1] / l, n[2] / l); }
}

/** Rough stones in mud: brown-grey, no two alike, darker near the ground. */
export const rubble = (stone, seed) => (x, y, z) => scale3(stone, 0.8 + 0.3 * noise(x * 0.8 + y * 0.6, z * 0.8 - y * 0.5, seed) + 0.12 * (noise(x * 3.1, z * 3.1 + y * 2.3, seed + 1) - 0.5));
export { inRing };

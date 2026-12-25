// The Pumatallis: the flight of terraces below Temple Hill that faces the
// town across Manyaraki (encyclopedia/temple-hill.md), with its two stairs,
// the side walls that hold them, five small fountains in the lowest walls,
// unfinished andesite blocks on the top terrace, and the maize stubble and
// stooks of June on the treads (src/shared/params/sites/ollantaytambo/storehouses.js, PUMATALLIS).
// Walls and stairs come from the feature layer data/sites/ollantaytambo/features/pumatallis.geojson
// (traced by OpenStreetMap); tread levels are fitted to the elevation model.
//
// Frame: u metres along the walls (bearing 39°, towards the north-east), v
// metres up the flight (bearing 309°). Each flight (north and south of the
// central stair) is a list of walls, each a polyline v = v_k(u) over its
// traced extent; the tread above wall k is level at T_k up to the next wall.
//
// The flight stands on its own ground patch at 0.5 m, cut into the near
// terrain (`holes`, ./terrain.mjs). A step in a 0.5 m grid smears over up to
// 0.7 m; every step lies inside a wall at least 1.4 m thick, whose front half
// takes the lower level and back half the upper, so the smear stays inside
// the stone. Terrace walls show a stone head 0.6 m wide; the rest of their
// thickness is buried under the tread.

import { EAVE_LIGHT } from '../town/thatch.mjs';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LANDCOVER, PUMATALLIS, TOWN, values } from '../../../src/shared/params/index.js';
import { loadFeatures } from '../features.mjs';
import { groundPatch } from '../patch.mjs';
import { orientOutward, place, prism, roundedBox } from '../temple/stone.mjs';
import { collector } from './temple.mjs';
import { addBuilding, Collector, SCENE_FRAME } from './town.mjs';
import { loadTerrain, NEAR } from './terrain.mjs';

/** The feature layer this part builds (the surveyed structures leave it alone). */
export const PUMATALLIS_LAYER = 'pumatallis';

const P = values(PUMATALLIS);
const LC = values(LANDCOVER).albedo;
const ARTICLE = 'temple-hill';
const RAD = Math.PI / 180;
const STEP = 0.5; // ground patch spacing (m)
const MARGIN = 8; // m of patch round the flight, over which it meets the near mesh
const EDGE = 6;
const TOP_TREAD = 4; // m: the top tread of each flight
const SIDE = 0.75; // half the thickness of the side walls
const INTO = 1.5; // m a wall that ends at a flank runs on into its rock
const MAX_TREAD = 10; // m: deeper than this a tread gives way to the hillside (where walls above stop short)
const [HEAD, BODY] = P.walls.top;
const TAN_B = Math.tan(P.walls.batter * RAD);
const U = { x: Math.sin(39 * RAD), z: -Math.cos(39 * RAD) };
const V = { x: Math.sin(309 * RAD), z: -Math.cos(309 * RAD) };
const uvOf = (x, z) => ({ u: x * U.x + z * U.z, v: x * V.x + z * V.z });
const xzOf = (u, v) => ({ x: u * U.x + v * V.x, z: u * U.z + v * V.z });

const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t));
const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function noise(a, b, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(a), j = Math.floor(b), fa = a - i, fb = b - j;
  const sa = fa * fa * (3 - 2 * fa), sb = fb * fb * (3 - 2 * fb);
  return lerp(lerp(h(i, j), h(i + 1, j), sa), lerp(h(i, j + 1), h(i + 1, j + 1), sa), sb);
}
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

/** Piecewise-linear y(x) through points [[x, y]] sorted by x, extended along the end segments. */
function polyline(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0]);
  return Object.assign((x) => {
    let i = 0;
    while (i < p.length - 2 && x > p[i + 1][0]) i++;
    const [a, b] = [p[i], p[i + 1]];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }, { knots: p.slice(1, -1).map((q) => q[0]) });
}
/** Least-squares quadratic through [[x, y]]. */
function fitQuadratic(pts) {
  const n = pts.length, mx = pts.reduce((s, [x]) => s + x, 0) / n;
  const S = [0, 0, 0, 0, 0], R = [0, 0, 0];
  for (const [x0, y] of pts) {
    const x = x0 - mx;
    for (let k = 0; k < 5; k++) S[k] += x ** k;
    for (let k = 0; k < 3; k++) R[k] += y * x ** k;
  }
  const M = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(M);
  const c = [0, 1, 2].map((k) => det(M.map((row, i) => row.map((v, j) => (j === k ? R[i] : v)))) / d);
  return (x) => c[0] + c[1] * (x - mx) + c[2] * (x - mx) ** 2;
}

const entry = (key, label, evidence, ref, extra = {}) => ({ key: `pumatallis:${key}`, label, kind: 'part', evidence, source: 'protzen2014', ref, ...extra });

export function pumatallisParts() {
  const terrain = loadTerrain();
  const F = loadFeatures();
  const mine = F.features.filter((f) => f.layer === PUMATALLIS_LAYER);
  const feat = (id) => {
    const f = mine.find((x) => x.id === id);
    if (!f) throw new Error(`pumatallis: feature ${PUMATALLIS_LAYER}:${id} missing`);
    return f;
  };
  const N = (x, z) => terrain.ground.heightAt(x, z);
  const NUV = (u, v) => { const p = xzOf(u, v); return N(p.x, p.z); };

  // --- Lines in the flight frame -------------------------------------------
  const uvLine = (f) => f.points.map((q) => uvOf(q.x, q.z));
  // Side walls run up the flight: u as a function of v.
  const sideLine = (id) => {
    const pts = uvLine(feat(id));
    return { u: polyline(pts.map((q) => [q.v, q.u])), v0: Math.min(...pts.map((q) => q.v)), v1: Math.max(...pts.map((q) => q.v)), key: feat(id).key };
  };
  const s730 = sideLine('w679960730'), s749 = sideLine('w679960749'), s755 = sideLine('w679960755'), s720 = sideLine('w679960720');
  const stairOf = (id, w) => {
    const pts = uvLine(feat(id));
    return { key: feat(id).key, v0: Math.min(...pts.map((q) => q.v)), v1: Math.max(...pts.map((q) => q.v)), width: w };
  };
  const [wSouth, wCentral] = P.stairs.width;
  // The central stair runs along the south face of its north side wall
  // (way 679960730); the southern one between ways 679960755 and 679960749.
  const central = { ...stairOf('s110079378', wCentral), lo: (v) => s730.u(v) - SIDE - wCentral, hi: (v) => s730.u(v) - SIDE, knots: s730.u.knots };
  const southern = { ...stairOf('s679960714', wSouth), lo: (v) => s755.u(v) + SIDE, hi: (v) => s749.u(v) - SIDE, knots: [...s755.u.knots, ...s749.u.knots] };
  const stairs = [southern, central];

  // Flights: limits in u as functions of v (side walls' inner faces).
  const flights = [
    { name: 'north', lo: (v) => (v <= s730.v1 ? s730.u(v) + SIDE : -Infinity), hi: (v) => (v <= s720.v1 + 1 ? s720.u(v) - SIDE : Infinity) },
    { name: 'south', lo: (v) => (v <= s749.v1 ? s749.u(v) + SIDE : -Infinity),
      hi: (v) => (v <= central.v1 ? central.lo(v) - 2 * SIDE : v <= s730.v1 ? s730.u(v) - SIDE : Infinity) },
  ];
  // Walls, by flight (mean u north or south of the central stair).
  const walls = mine.filter((f) => f.kind === 'terrace').map((f) => {
    const pts = uvLine(f);
    const us = pts.map((q) => q.u), mean = pts.reduce((s, q) => s + q.u, 0) / pts.length;
    return { f, key: f.key, vAt: polyline(pts.map((q) => [q.u, q.v])), a: Math.min(...us), b: Math.max(...us), mean, vMean: pts.reduce((s, q) => s + q.v, 0) / pts.length };
  });
  for (const fl of flights) {
    fl.walls = walls.filter((w) => (fl.name === 'north' ? w.mean > 3 : w.mean <= 3)).sort((p, q) => p.vMean - q.vMean);
    // Walls that end within 3 m of a side wall run on to it.
    for (const w of fl.walls) {
      const lo = fl.lo(w.vMean), hi = fl.hi(w.vMean);
      if (Number.isFinite(lo) && w.a - lo < 3) w.a = lo - 1;
      else if (!Number.isFinite(lo)) w.a -= INTO;
      if (Number.isFinite(hi) && hi - w.b < 3) w.b = hi + 1;
      else if (!Number.isFinite(hi)) w.b += INTO;
    }
  }
  const covers = (w, u) => u >= w.a - 0.3 && u <= w.b + 0.3;

  // --- Tread levels: a smooth fit of the elevation model along each flight --
  for (const fl of flights) {
    const ws = fl.walls;
    const samples = [];
    ws.forEach((w, k) => {
      const next = ws.slice(k + 1).find((o) => Math.max(o.a, w.a, -60) < Math.min(o.b, w.b, 80));
      const width = next ? next.vMean - w.vMean : TOP_TREAD;
      const a = Math.max(w.a, fl.lo(w.vMean), -60), b = Math.min(w.b, fl.hi(w.vMean), 80);
      let s = 0, n = 0;
      for (let u = a + 1; u <= b - 1; u += 2) { s += NUV(u, w.vAt(u) + width / 2); n++; }
      w.mid = w.vMean + width / 2;
      samples.push([w.mid, s / Math.max(1, n)]);
    });
    const fit = fitQuadratic(samples);
    let prev = -Infinity;
    ws.forEach((w, k) => {
      const a = Math.max(w.a, fl.lo(w.vMean), -60), b = Math.min(w.b, fl.hi(w.vMean), 80);
      w.uFrom = a; w.uTo = b;
      let s = 0, n = 0;
      for (let u = a + 1; u <= b - 1; u += 2) { s += NUV(u, w.vAt(u) - 2); n++; }
      w.foot = s / Math.max(1, n); // the hillside at its foot, where no tread lies below
      if (k === 0) prev = w.foot;
    });
    // Equal risers from the fitted bottom tread to the fitted top, which is
    // held 3 m under the surface model's crest (a 30 m cell on a ridge reads high).
    const n = ws.length;
    const T0 = Math.max(fit(ws[0].mid), prev + P.walls.riserMin), T1 = Math.max(T0 + (n - 1) * P.walls.riserMin, fit(ws[n - 1].mid) - 3);
    // Each tread on the fitted profile at its middle: a flight's mean line runs
    // through the middle of every tread, so the treads follow the hillside
    // whatever their depth (the traced treads narrow from 8–9 m low in the
    // flight to 4–5 m near the top), then the risers are evened out a little
    // and held to the least riser.
    ws.forEach((w) => { w.T = fit(w.mid); });
    const R = ws.slice(1).map((w, k) => w.T - ws[k].T);
    const Rs = R.map((r, k) => (2 * r + (R[k - 1] ?? r) + (R[k + 1] ?? r)) / 4);
    ws[0].T = Math.max(T0, ws[0].T);
    for (let k = 1; k < n; k++) ws[k].T = ws[k - 1].T + Math.max(P.walls.riserMin, Rs[k - 1]);
    void T1;
    console.log(`pumatallis ${fl.name}: ${ws.length} walls, treads ${ws[0].T.toFixed(1)}–${ws.at(-1).T.toFixed(1)} m, risers ${ws.slice(1).map((w, k) => (w.T - ws[k].T).toFixed(1)).join(' ')}`);
  }

  /** Tread level in a flight at (u, v) as the walls lie (no step offset), or null. */
  const treadAt = (fl, u, v) => {
    if (u < fl.lo(v) || u > fl.hi(v)) return null;
    let best = null, above = Infinity, level = -Infinity;
    for (const w of fl.walls) {
      if (!covers(w, u)) continue;
      const vk = w.vAt(u);
      if (vk <= v) { if (!best || vk > best.vk) best = { w, vk }; level = Math.max(level, w.T); } else above = Math.min(above, vk);
    }
    if (!best) {
      // Just below the lowest wall: an apron at the hillside's level at its foot.
      const w = fl.walls.find((o) => covers(o, u) && o.vAt(u) > v && o.vAt(u) - v < 3);
      return w ? { y: w.foot, w: null, apron: true } : null;
    }
    if (above === Infinity && v > best.vk + TOP_TREAD) return null;
    if (v > best.vk + MAX_TREAD) return null;
    return { y: level, w: best.w };
  };
  // Stairs: a straight ramp from the ground at the foot to the tread at the head.
  for (const st of stairs) {
    const mid = (v) => (st.lo(v) + st.hi(v)) / 2;
    st.y0 = NUV(mid(st.v0), st.v0 - 1.5);
    const tops = flights.map((fl) => treadAt(fl, mid(st.v1) + (fl.name === 'north' ? 1 : -1) * (st.width / 2 + 2 * SIDE + 0.5), st.v1 + 0.5)).filter(Boolean);
    st.y1 = tops.length ? Math.max(...tops.map((t) => t.y)) : NUV(mid(st.v1), st.v1 + 1);
    st.ramp = (v) => st.y0 + (st.y1 - st.y0) * Math.min(1, Math.max(0, (v - st.v0) / (st.v1 - st.v0)));
    st.inside = (u, v) => v >= st.v0 - 0.2 && v <= st.v1 + 0.2 && u >= st.lo(v) && u <= st.hi(v);
    console.log(`pumatallis stair ${st.key}: ${(st.v1 - st.v0).toFixed(0)} m, ${st.y0.toFixed(1)} to ${st.y1.toFixed(1)} m`);
  }

  // --- The head (P.head): the stair into the Sector Medio, Building N on its
  // platform, the short stair to the Sector Funerario --------------------------
  const H = P.head;
  const FLOOR = flights[1].walls.at(-1).T + H.floorAbove;
  // The main stair runs on from the fork up the outer face of the flight's
  // south side wall, after a landing, at the gradient of the stair below.
  const grad = (southern.y1 - southern.y0) / (southern.v1 - southern.v0);
  const medio = {
    key: entry('stair-medio', 'Stair to the Sector Medio', 'inferred', 'Protzen 2014, ch. 3 and Fig. 3.12: at the fork the main stair turns up into the Sector Medio and ends at Building N'),
    width: wSouth, hi: (v) => s749.u(v) - SIDE, lo: (v) => s749.u(v) - SIDE - wSouth, knots: s749.u.knots,
    v0: southern.v1 + H.landing, y0: southern.y1, y1: FLOOR, from: southern.v1, top: 1.5,
  };
  medio.v1 = medio.v0 + (FLOOR - medio.y0) / grad;
  // Building N: its frame in the flight frame, e along its length, d out of
  // its front; the forecourt's edge meets the head of the stair.
  const [NL, ND] = H.building;
  const [PM, PB, APRON] = H.platform;
  const tr = H.turn * RAD;
  const eN = { u: Math.cos(tr), v: -Math.sin(tr) }, dN = { u: -Math.sin(tr), v: -Math.cos(tr) };
  const S0 = { u: (medio.lo(medio.v1) + medio.hi(medio.v1)) / 2, v: medio.v1 };
  // The stair comes up at the south-west end of the forecourt, and the way
  // turns along it to the door in the middle of the front.
  const ARRIVE = wSouth / 2 - PM + 0.6;
  const O = { u: S0.u - eN.u * ARRIVE - dN.u * (ND + APRON), v: S0.v - eN.v * ARRIVE - dN.v * (ND + APRON) };
  const nFrame = (u, v) => ({ x: (u - O.u) * eN.u + (v - O.v) * eN.v, z: (u - O.u) * dN.u + (v - O.v) * dN.v });
  const nPoint = (x, z) => ({ u: O.u + eN.u * x + dN.u * z, v: O.v + eN.v * x + dN.v * z });
  const PLAT = { x0: -PM, x1: NL + PM, z0: -PB, z1: ND + APRON };
  const onPlatform = (u, v) => { const q = nFrame(u, v); return q.x >= PLAT.x0 && q.x <= PLAT.x1 && q.z >= PLAT.z0 && q.z <= PLAT.z1; };
  // The stair ends where its band meets the forecourt.
  medio.inside = (u, v) => v >= medio.from - 0.2 && v <= medio.v1 + medio.top && u >= medio.lo(v) && u <= medio.hi(v);
  // The short stair at the north end of the last wall, up to the Sector Funerario.
  const topN = flights[0].walls.at(-1);
  const [wF, lenF] = H.funerario;
  const uF = Math.min(topN.uTo, 80) - 2.5 - wF / 2;
  const fun = {
    key: entry('stair-funerario', 'Stair to the Sector Funerario', 'inferred', 'Protzen 2014, Fig. 3.2: a short stair at the north end of the last wall of the flight'),
    width: wF, lo: () => uF - wF / 2, hi: () => uF + wF / 2, knots: [],
    v0: topN.vAt(uF) + TOP_TREAD - 0.6, y0: topN.T, top: 2,
  };
  fun.from = fun.v0;
  fun.v1 = fun.v0 + lenF;
  // Rise to the hillside at its head, but no steeper than the main stair.
  fun.y1 = fun.y0 + Math.min(Math.max(1, NUV(uF, fun.v1 + fun.top) - fun.y0), grad * lenF);
  fun.inside = (u, v) => v >= fun.from - 0.2 && v <= fun.v1 + fun.top && u >= fun.lo(v) && u <= fun.hi(v);
  for (const st of [medio, fun]) {
    st.ramp = (v) => st.y0 + (st.y1 - st.y0) * Math.min(1, Math.max(0, (v - st.v0) / (st.v1 - st.v0)));
    st.flat = (v) => v < st.v0 || v > st.v1;
    stairs.push(st);
    console.log(`pumatallis stair ${st.key.key}: ${(st.v1 - st.v0).toFixed(0)} m, ${st.y0.toFixed(1)} to ${st.y1.toFixed(1)} m`);
  }
  console.log(`pumatallis Building N: floor ${FLOOR.toFixed(1)} m, hillside ${NUV(nPoint(NL / 2, ND / 2).u, nPoint(NL / 2, ND / 2).v).toFixed(1)} m at its middle`);
  // Round the platform, stone walls: below its edges where it stands on fill
  // (the hillside runs to the wall's foot), and above them where it is cut
  // into the hill, up to H.cutWall (the hill's slope goes on above the wall's head).
  const CUT_WALL = H.cutWall;
  const platformFoot = (u, v) => {
    const q = nFrame(u, v);
    const dx = Math.max(PLAT.x0 - q.x, q.x - PLAT.x1, 0), dz = Math.max(PLAT.z0 - q.z, q.z - PLAT.z1, 0);
    if (Math.max(dx, dz) > 1.2 || (dx === 0 && dz === 0)) return null;
    const n = NUV(u, v);
    if (n < FLOOR - 0.3) return { y: n - 0.05, foot: true };
    if (n > FLOOR + 0.3) return { y: Math.min(n, FLOOR + CUT_WALL), foot: true };
    return null;
  };

  /** The designed level at (u, v), or null where the hillside is left as it is. */
  const levelAt = (u, v) => {
    if (onPlatform(u, v)) return { y: FLOOR - 0.02, platform: true };
    for (const st of stairs) if (st.inside(u, v)) return st.flat?.(v) ? { y: st.ramp(v), stair: st } : { y: st.ramp(v) - 0.45, stair: st };
    const foot = platformFoot(u, v);
    if (foot) return foot;
    for (const fl of flights) { const t = treadAt(fl, u, v); if (t) return t; }
    return null;
  };

  // Footprints: a point inside a wall takes the level on its nearer side.
  const sideWalls = [];
  for (const st of [southern, central]) {
    sideWalls.push({ line: (v) => st.lo(v) - SIDE, v0: st.v0, v1: st.v1, key: st === southern ? s755.key : null, stair: st, knots: st.knots });
    sideWalls.push({ line: (v) => st.hi(v) + SIDE, v0: st.v0, v1: st.v1, key: st === southern ? s749.key : s730.key, stair: st, knots: st.knots });
  }
  // The new stairs: the main stair has the flight's side wall on its inner
  // side as far as it runs; both are walled against the hill.
  const headWall = entry('head-wall', 'Wall along a stair at the head of the Pumatallis', 'inferred', 'Protzen 2014, Fig. 3.2 draws the stairs walled on both sides', { pattern: 'rubble' });
  sideWalls.push({ line: (v) => medio.lo(v) - SIDE, v0: medio.from, v1: medio.v1 + medio.top, key: headWall, stair: medio, knots: medio.knots });
  sideWalls.push({ line: (v) => medio.hi(v) + SIDE, v0: s749.v1, v1: medio.v1 + medio.top, key: headWall, stair: medio, knots: medio.knots });
  for (const sgn of [-1, 1]) sideWalls.push({ line: () => uF + sgn * (wF / 2 + SIDE), v0: fun.from, v1: fun.v1 + fun.top, key: headWall, stair: fun, knots: [] });
  // The rest of the traced side walls, where no stair runs beside them.
  sideWalls.push({ line: s730.u, v0: central.v1, v1: s730.v1, key: s730.key, knots: s730.u.knots });
  sideWalls.push({ line: s749.u, v0: southern.v1, v1: s749.v1, key: s749.key, knots: s749.u.knots });
  sideWalls.push({ line: s720.u, v0: s720.v0, v1: s720.v1, key: s720.key, knots: s720.u.knots });
  const designed = (u, v) => {
    for (const sw of sideWalls) {
      if (v < sw.v0 - 0.3 || v > sw.v1 + 0.3) continue;
      const d = u - sw.line(v);
      if (Math.abs(d) <= SIDE) return levelAt(sw.line(v) + Math.sign(d || 1) * (SIDE + 0.05), v);
    }
    for (const fl of flights) {
      for (const w of fl.walls) {
        if (u < w.uFrom - 0.3 || u > w.uTo + 0.3) continue;
        const dv = v - w.vAt(u);
        if (dv > -1.5 && dv < BODY) return levelAt(u, w.vAt(u) + (dv < BODY / 2 ? -1.6 : BODY + 0.05));
      }
    }
    return levelAt(u, v);
  };

  // --- Ground patch (../patch.mjs) ------------------------------------------
  const platformKey = entry('platform-n', 'Platform of Building N', 'inferred', 'Protzen 2014, ch. 3: the buildings of the Sector Medio stand on platforms adapted to the slope');
  const groundKeys = [null, entry('treads', 'Pumatallis treads in the maize harvest', 'choice', 'Guaman Poma pp. [1153]–[1154], May: the maize cut, heaped and stooked; which treads are cut a choice'), platformKey, ...stairs.map((s) => s.key)];
  // The harvest of 20 May 1520, up each flight from its foot: treads cut and
  // cleared, treads of stooks, treads being cut (a front across the tread,
  // stubble on one side, standing maize on the other), then standing maize.
  const treadState = new Map(), fronts = new Map();
  {
    const [cleared, stooked, working] = P.cover.shares;
    for (const fl of flights) fl.walls.forEach((w, k) => {
      const t = (k + 0.5) / fl.walls.length;
      const st = t < cleared ? 'cleared' : t < cleared + stooked ? 'stooked' : t < cleared + stooked + working ? 'working' : 'standing';
      treadState.set(w.key, st);
      if (st === 'working') fronts.set(w.key, { u: w.uFrom + (0.3 + 0.4 * hash(w.key + '#front')) * (w.uTo - w.uFrom), low: hash(w.key + '#side') < 0.5 });
    });
  }
  const stateOf = (w) => treadState.get(w.key) ?? 'standing';
  /** Whether the maize at u on tread w is cut; `sideOf` +1 on the cut side of a front, -1 on the standing side. */
  const isCut = (w, u) => { const st = stateOf(w); if (st !== 'working') return st !== 'standing'; const c = fronts.get(w.key); return c.low ? u < c.u : u > c.u; };
  const colour = (x, z, L, blend) => {
    // Albedo: the hill's cover, and on the treads stubble, bare or turned earth.
    // The hillside as the near mesh colours it, so the patch does not show.
    const base = terrain.albedoAt(x, z, NEAR.step, true);
    if (L?.w) {
      const st = stateOf(L.w);
      const { u, v } = uvOf(x, z);
      // Stubble: earth flecked with straw (the stalk ends and fallen leaves,
      // modelled near by in the life layer); under standing maize the earth
      // is littered with dead leaves and shaded.
      const jit = 0.9 + 0.2 * noise(x * 1.7, z * 1.7, 7);
      let a = isCut(L.w, u) ? scale3(mix3(LC.bareSoil, P.cover.stalk, 0.18 + 0.12 * noise(x * 0.8, z * 0.8, 8)), 0.92 * jit)
        : scale3(mix3(LC.bareSoil, P.cover.stalk, 0.45 + 0.15 * noise(x * 0.8, z * 0.8, 8)), 0.6 * jit);
      void st;
      // Cured grass along the foot of the wall above.
      let dv = Infinity;
      for (const fl of flights) for (const o of fl.walls) if (covers(o, u)) { const d = o.vAt(u) - v; if (d > 0) dv = Math.min(dv, d); }
      if (dv < 1.2) a = mix3(a, LC.grass, 0.6 * (1 - dv / 1.2));
      return { albedo: mix3(base, a, blend), id: 1 };
    }
    if (L?.platform) {
      // Trodden earth, swept before the door.
      const a = scale3(LC.bareSoil, 0.85 + 0.2 * noise(x * 1.3, z * 1.3, 17));
      return { albedo: mix3(base, a, blend), id: 2 };
    }
    return { albedo: base, id: L?.stair ? 3 + stairs.indexOf(L.stair) : 0 };
  };
  const ringUV = (pts) => pts.map(([u, v]) => xzOf(u, v));
  const headRings = [
    // The open space, and the hillside above it that comes down to it.
    ringUV([[PLAT.x0 - 6, PLAT.z0 - 10], [PLAT.x1 + 6, PLAT.z0 - 10], [PLAT.x1 + 6, PLAT.z1], [PLAT.x0 - 6, PLAT.z1]].map(([x, z]) => { const p = nPoint(x, z); return [p.u, p.v]; })),
    ringUV([[medio.lo(medio.from) - 2, medio.from], [medio.hi(medio.from) + 2, medio.from], [medio.hi(medio.v1) + 2, medio.v1 + 2], [medio.lo(medio.v1) - 2, medio.v1 + 2]]),
    ringUV([[uF - 3, fun.from], [uF + 3, fun.from], [uF + 3, fun.v1 + fun.top + 1], [uF - 3, fun.v1 + fun.top + 1]]),
  ];
  const patch = groundPatch({ terrain, rings: [feat('flight').ring, ...headRings], margin: MARGIN, step: STEP, edge: EDGE,
    designed: (x, z) => { const { u, v } = uvOf(x, z); return designed(u, v); },
    rough: (x, z, L) => (L.stair ? 0 : 0.04 * (noise(x * 0.9, z * 0.9, 3) - 0.5)), colour });
  const holes = patch.holes;
  const rand = random(679960713);
  const groundPart = { name: 'pumatallis-ground', label: 'Pumatallis terraces', article: ARTICLE, evidence: 'inferred',
    geometry: patch.geometry, albedo: patch.albedo, features: { keys: groundKeys, ids: patch.ids },
    collide: 'ground', footprint: STEP * 0.4, bias: 0.05, surface: 'earth',
    // The cut banks are steep: a top-down texture stretched down them reads as streaks, so they take their sun per vertex.
    sunTexture: { texel: 0.2, k: 2, up: 0.75 } };

  // --- Rock flanks and head (P.rock) -----------------------------------------
  // Where the hillside stands above the treads (the flanks, the back of the
  // top terrace, the corners where the upper walls stop short) the patch's
  // bank is steep. It takes the rock's colour, and jointed outcrops are set
  // into it, half buried, so the walls end in rock rather than in a smooth cut.
  const rockC = collector();
  const RK = P.rock;
  const rockKey = entry('rock', 'Rock flank of the Pumatallis', 'sourced', 'Protzen 2014, ch. 3: "encerrados por flancos rocosos al norte y sur"; Fig. 3.2', { pattern: 'pecked' });
  {
    const g = patch.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array, alb = patch.albedo;
    const n = pos.length / 3;
    const cells = new Map(), cutOf = new Map(), r0 = random(1536);
    for (let i = 0; i < n; i++) {
      const ny = nor[i * 3 + 1];
      if (ny > 0.85) continue;
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const { u, v } = uvOf(x, z);
      const L = designed(u, v);
      if (L && Math.abs(L.y - y) < 0.4) continue; // a tread, a stair or under a wall
      // Only where the flight is cut into the hill: the natural slope round
      // it keeps its cover.
      const cut = N(x, z) - y;
      if (cut < (ny < 0.55 ? 0.05 : 0.3)) continue;
      // The cuttings of the stairs at the head and the slope round the open space stay earth.
      if ([medio, fun].some((st) => [-10, -6, -3, 3, 6, 10].some((du) => st.inside(u + du, v)))) continue;
      // Above Building N's platform the bank is rock in colour only: outcrops
      // over the building read as a cave mouth.
      const overN = (() => { const q = nFrame(u, v); return q.x > PLAT.x0 - 12 && q.x < PLAT.x1 + 12 && q.z > PLAT.z0 - 14 && q.z < PLAT.z1; })();
      // Steep bank: rock colour, mottled.
      const t = smooth((0.85 - ny) / 0.25) * Math.max(smooth(cut / 1.2), smooth((0.6 - ny) / 0.15)) * (0.75 + 0.25 * noise(x * 0.6, z * 0.6, 11));
      const tint = 0.85 + 0.3 * noise(x * 0.25, z * 0.25, 12);
      for (let k = 0; k < 3; k++) alb[i * 3 + k] = lerp(alb[i * 3 + k], RK.albedo[k] * tint, t);
      if (overN || ny > 0.8 || cut < (ny < 0.55 ? 0.1 : 0.6)) continue;
      const key = `${Math.floor(x / 1.7)}|${Math.floor(y / 1.7)}|${Math.floor(z / 1.7)}`;
      cutOf.set(i, cut);
      const c = cells.get(key);
      if (!c || r0() < 0.3) cells.set(key, { i, ny, x, y, z });
    }
    const r = random(3536);
    const [sMin, sMax] = RK.size;
    for (const c of cells.values()) {
      if (r() < 0.05) continue;
      const nx = nor[c.i * 3], nz = nor[c.i * 3 + 2], h = Math.hypot(nx, nz) || 1;
      const out = [nx / h, nz / h]; // horizontal, out of the bank
      // Size with the depth of the cut here.
      const cut = Math.max(cutOf.get(c.i), c.ny < 0.55 ? 2 : 0);
      const L0 = Math.min(sMax, Math.max(sMin, 1 + cut * 0.45)) * (0.7 + 0.6 * r());
      const g2 = outcrop(L0, L0 * (0.45 + 0.3 * r()), L0 * (0.55 + 0.3 * r()), r);
      // Long axis along the bank, short axis out of it, set into it by half its depth.
      const ang = Math.atan2(out[1], out[0]) + (r() - 0.5) * 0.5;
      const ca = Math.cos(ang), sa = Math.sin(ang), dip = (r() - 0.5) * 0.3;
      const p = g2.attributes.position.array;
      const depth = L0 * 0.12;
      for (let q = 0; q < p.length; q += 3) {
        const a = p[q], b = p[q + 1] + dip * p[q + 2], d = p[q + 2];
        // a: along the bank; d: out of it; b: up.
        p[q] = c.x + out[0] * (d - depth) - out[1] * a;
        p[q + 1] = c.y - 0.15 * L0 + b;
        p[q + 2] = c.z + out[1] * (d - depth) + out[0] * a;
      }
      g2.computeVertexNormals();
      orientOutward(g2); // the placement mirrors the hull
      const tint = 0.85 + 0.3 * r();
      rockC.add(g2, (x, y, z) => scale3(RK.albedo, tint * (0.9 + 0.2 * noise(x * 1.3, z * 1.3 + y, 13))), rockKey);
    }
  }

  /** Ground of the patch at (u, v), as built (for seating things on it). */
  const groundUV = (u, v) => { const L = designed(u, v); return L ? L.y : NUV(u, v); };

  // --- Walls -------------------------------------------------------------------
  const wallsC = collector();
  const stone = P.albedo.stone;
  const S3 = (u, y, v) => { const q = xzOf(u, v); return [q.x, y, q.z]; };
  const dirt = (c, foot) => (x, y) => scale3(c, 0.82 + 0.18 * smooth((y - foot) / 0.8));
  // Terrace walls, in runs between the stairs' side walls.
  const blocked = (u, v) => stairs.some((st) => v >= st.v0 - 0.5 && v <= st.v1 + 0.5 && u >= st.lo(v) - 2 * SIDE - 0.05 && u <= st.hi(v) + 2 * SIDE + 0.05);
  for (const fl of flights) {
    for (const [k, w] of fl.walls.entries()) {
      // Sample its extent; cut where a stair band crosses it.
      const runs = [];
      let run = null;
      for (let u = w.uFrom; u <= w.uTo + 1e-6; u += 0.25) {
        const v = w.vAt(u);
        if (blocked(u, v) || u < fl.lo(v) - SIDE || u > fl.hi(v) + SIDE) { run = null; continue; }
        if (!run) runs.push((run = [u, u]));
        run[1] = u;
      }
      const shade = 0.92 + 0.16 * hash(w.key);
      for (const [s0, s1] of runs) {
        if (s1 - s0 < 0.6) continue;
        const lower = (s) => Math.min(groundUV(s, w.vAt(s) - 2.2), groundUV(s, w.vAt(s) - 1.7));
        const foot = (s) => Math.min(lower(s), w.T - 0.5) - 0.45;
        const top = () => w.T + 0.03;
        const frame = (s, o, y) => S3(s, y, w.vAt(s) - o);
        const head = prism(s0, s1, { frame, foot, top, outer: (s, y) => (w.T - y) * TAN_B, inner: () => -HEAD, step: 0.6, rise: 0.8, breaks: w.vAt.knots });
        wallsC.add(head, dirt(scale3(stone, shade), lower((s0 + s1) / 2)), { ...entryOf(w.f), pattern: k === 0 ? 'ashlar' : 'rubble' });
        const body = prism(s0, s1, { frame, foot, top: () => w.T - 0.06, outer: () => -HEAD + 0.05, inner: () => -BODY, step: 1.5, rise: 1.5, breaks: w.vAt.knots });
        wallsC.add(body, scale3(stone, 0.8), { ...entryOf(w.f), pattern: k === 0 ? 'ashlar' : 'rubble' });
      }
    }
  }
  // Side walls: their head level with the higher side, a little proud.
  for (const sw of sideWalls) {
    const runs = [[sw.v0 - 0.3, sw.v1 + 0.3]];
    for (const [v0, v1] of runs) {
      const side = (v, sgn) => { const L = levelAt(sw.line(v) + sgn * (SIDE + 0.1), v); return L ? L.y + (L.stair && !L.stair.flat?.(v) ? 0.45 : 0) : NUV(sw.line(v) + sgn * (SIDE + 0.5), v); };
      const top = (v) => Math.max(side(v, 1), side(v, -1)) + 0.08;
      const foot = (v) => Math.min(side(v, 1), side(v, -1)) - 0.6;
      // s runs along v; o across, positive towards +u.
      const frame = (s, o, y) => S3(sw.line(s) + o, y, s);
      const g2 = prism(v0, v1, { frame, foot, top, outer: () => SIDE, inner: () => -SIDE, step: 0.35, rise: 0.5, breaks: sw.knots ?? [] });
      const key = sw.key ?? entry('stair-wall', 'Wall along the south side of the central stair', 'inferred', 'Fig. 3.2 draws the stairs walled on both sides; not traced', { pattern: 'ashlar' });
      wallsC.add(g2, scale3(stone, 0.95), typeof key === 'string' ? { ...entryOf(mine.find((f) => f.key === key)), pattern: 'rubble' } : key);
    }
  }
  // --- Building N on its platform ----------------------------------------------
  // Retaining walls where the platform stands on fill; the stair comes up
  // through the forecourt's edge.
  const platformWall = entry('platform-n-wall', 'Retaining wall of the platform of Building N', 'inferred',
    'Protzen 2014, ch. 3: the buildings of the Sector Medio stand on platforms adapted to the slope', { pattern: 'rubble' });
  for (const E of [
    { a: [PLAT.x0, PLAT.z1], dir: [1, 0], out: [0, 1], len: PLAT.x1 - PLAT.x0 },
    { a: [PLAT.x1, PLAT.z0], dir: [-1, 0], out: [0, -1], len: PLAT.x1 - PLAT.x0 },
    { a: [PLAT.x0, PLAT.z0], dir: [0, 1], out: [-1, 0], len: PLAT.z1 - PLAT.z0 },
    { a: [PLAT.x1, PLAT.z1], dir: [0, -1], out: [1, 0], len: PLAT.z1 - PLAT.z0 },
  ]) {
    const at = (s0, o) => nPoint(E.a[0] + E.dir[0] * s0 + E.out[0] * o, E.a[1] + E.dir[1] * s0 + E.out[1] * o);
    const outside = (s0, o) => { const p = at(s0, o); return NUV(p.u, p.v); };
    const inStair = (s0) => [0.1, 1].some((o) => { const p = at(s0, o); return stairs.some((st) => st.inside(p.u, p.v)); });
    // Runs of fill (wall below the edge) and of cut (wall above it).
    const kindAt = (s0) => (inStair(s0) ? null : outside(s0, 1) < FLOOR - 0.3 ? 'fill' : outside(s0, 1) > FLOOR + 0.3 ? 'cut' : null);
    const runs = [];
    let run = null;
    for (let s0 = 0; s0 <= E.len + 1e-6; s0 += 0.25) {
      const k = kindAt(s0);
      if (!k) { run = null; continue; }
      if (!run || run.k !== k) runs.push((run = { k, s0, s1: s0 }));
      run.s1 = s0;
    }
    const frame = (s1_, o, y) => { const p = at(s1_, o); return S3(p.u, y, p.v); };
    for (const { k, s0, s1 } of runs) {
      if (s1 - s0 < 0.6) continue;
      const a = Math.max(0, s0 - 0.25), b = Math.min(E.len, s1 + 0.25);
      const g2 = k === 'fill'
        ? prism(a, b, { frame, foot: (q) => Math.min(outside(q, 0.5), FLOOR) - 0.5, top: () => FLOOR + 0.06,
          outer: (q, y) => (FLOOR - y) * TAN_B, inner: () => -0.9, step: 0.6, rise: 0.8 })
        // Its face towards the platform, leaning back into the hill.
        : prism(a, b, { frame, foot: () => FLOOR - 0.4, top: (q) => Math.min(outside(q, 1), FLOOR + CUT_WALL) + 0.06,
          outer: () => 0.9, inner: (q, y) => Math.max(0, y - FLOOR) * TAN_B, step: 0.6, rise: 0.8 });
      wallsC.add(g2, dirt(scale3(stone, 0.95), FLOOR - 1), platformWall);
    }
  }
  const colN = new Collector(terrain.ground);
  {
    const TW = values(TOWN);
    const nKey = entry('building-n', 'Building N', 'sourced',
      'Protzen 2014, ch. 3: nearly square, 53 m² inside, the largest building on the hill, at the head of the stair; a single entrance and a hipped roof; uncut stone laid in clay');
    const toScene = (a) => ({ x: a.u * U.x + a.v * V.x, z: a.u * U.z + a.v * V.z });
    let eS = toScene(eN), origin = nPoint(0, 0);
    const dS = toScene(dN);
    // The building frame's z' runs along (-e.z, e.x): turn the frame round if that points to the back.
    if (-eS.z * dS.x + eS.x * dS.z < 0) { eS = { x: -eS.x, z: -eS.z }; origin = nPoint(NL, 0); }
    const o = xzOf(origin.u, origin.v);
    const t = 0.85;
    const spec = {
      L: NL, depth: ND, thickness: t, eave: H.eave, roof: 'hip', pitch: TW.roofPitch * RAD,
      front: [{ at: (NL - 2 * t) / 2, width: TW.door.width, topWidth: TW.door.topWidth, height: TW.door.height }],
      back: { doors: [] }, fit: { backNiches: 6, endNiches: 3, frontNiches: true, vents: true }, use: 'house',
    };
    addBuilding(colN, SCENE_FRAME, { theta: Math.atan2(-eS.z, eS.x), x: o.x, z: o.z }, spec, TW.albedo.plaster[0], nKey, FLOOR);
  }

  // Stairs: steps of P.stairs.riser on the ramp.
  for (const st of stairs) {
    const n = Math.max(2, Math.round((st.y1 - st.y0) / P.stairs.riser));
    const run = (st.v1 - st.v0) / n;
    const key = { ...(typeof st.key === 'string' ? entryOf(mine.find((f) => f.key === st.key)) : st.key), pattern: 'pecked' };
    for (let i = 0; i < n; i++) {
      const v0 = st.v0 + i * run, v1 = v0 + run + 0.02;
      const y = st.y0 + ((i + 1) * (st.y1 - st.y0)) / n;
      const frame = (s, o, yy) => S3(lerp(st.lo(s), st.hi(s), 0.5) + o, yy, s);
      const half = (s) => (st.hi(s) - st.lo(s)) / 2 + 0.05;
      const g2 = prism(v0, v1, { frame, foot: () => st.ramp(v0) - 0.75, top: () => y, outer: (s) => half(s), inner: (s) => -half(s), step: 2, rise: 2 });
      wallsC.add(g2, scale3(stone, 0.9 + 0.12 * rand()), key);
    }
  }

  // --- Fountains in the five lowest walls north of the central stair --------
  const details = collector();
  const [fw, fh, spoutH, bl, bw, bd] = P.fountains.form;
  const fountainKey = entry('fountains', 'Fountain in a Pumatallis terrace wall', 'inferred',
    'Protzen ch. 3: "varias fuentes dispuestas en los muros de los cinco andenes más inferiores"; one per wall beside the central stair; form after the Baño de la Ñusta', { pattern: 'ashlar' });
  const north = flights[0].walls.slice(0, P.fountains.count);
  const water = values(LANDCOVER).albedo.water;
  const wetKey = entry('fountain-water', 'Water of a Pumatallis fountain', 'inferred', 'Fountains ran in June 1536 (open question D20)');
  for (const w of north) {
    const u0 = s730.u(w.vMean) + SIDE + 2.2;
    const vk = w.vAt(u0), lowY = groundUV(u0, vk - 2.2);
    const face = (u, y, o) => S3(u, y, vk - (w.T - y) * TAN_B - o); // o out of the face
    // A dressed panel proud of the face, a spout, a slab basin on the tread below.
    let pnl = roundedBox(fw, fh, 0.2, 0.03, { step: 0.2 });
    pnl = place(pnl, (x, y, z) => face(u0 - fw / 2 + x, lowY - 0.1 + y, 0.12 - z));
    details.add(pnl, scale3(stone, 1.15), fountainKey);
    let sp = roundedBox(0.14, 0.1, 0.3, 0.02, { step: 0.1 });
    sp = place(sp, (x, y, z) => face(u0 - 0.07 + x, lowY + spoutH + y, 0.38 - z));
    details.add(sp, scale3(stone, 1.1), fountainKey);
    const by = lowY - 0.05;
    for (const [du, dv, l, wd] of [[0, -0.06, bl, 0.1], [0, -(bw - 0.04), bl, 0.1], [-(bl / 2 - 0.05), -bw / 2, 0.1, bw], [bl / 2 - 0.05, -bw / 2, 0.1, bw]]) {
      let b = roundedBox(l, bd, wd, 0.02, { step: 0.2 });
      b = place(b, (x, y, z) => S3(u0 + du - l / 2 + x, by + y, vk - (w.T - lowY) * TAN_B - 0.2 + dv + wd / 2 - z));
      details.add(b, scale3(stone, 1.05), fountainKey);
    }
    // Water: a sheet in the basin and a ribbon from the spout.
    const sheet = flat([S3(u0 - bl / 2 + 0.1, by + bd - 0.06, vk - (w.T - lowY) * TAN_B - 0.3), S3(u0 + bl / 2 - 0.1, by + bd - 0.06, vk - (w.T - lowY) * TAN_B - 0.3),
      S3(u0 + bl / 2 - 0.1, by + bd - 0.06, vk - (w.T - lowY) * TAN_B - 0.2 - bw + 0.1), S3(u0 - bl / 2 + 0.1, by + bd - 0.06, vk - (w.T - lowY) * TAN_B - 0.2 - bw + 0.1)]);
    details.add(sheet, water, wetKey);
    const o0 = 0.36, y0 = lowY + spoutH + 0.04, y1 = by + bd - 0.08;
    let rib = roundedBox(0.05, y0 - y1, 0.025, 0.01, { step: 0.3 });
    rib = place(rib, (x, y, z) => face(u0 - 0.025 + x, y1 + y, o0 + 0.1 * (1 - y / (y0 - y1)) - z));
    details.add(rib, scale3(water, 1.6), wetKey);
  }

  // --- Andesite blocks on the top tread of the northern flight --------------
  {
    const top = flights[0].walls.at(-1);
    const key = entry('andesite', 'Unfinished green andesite blocks', 'inferred',
      'Protzen ch. 3, after Llanos (1936: 131): dozens of finely worked blocks in rows of three and four on the upper terrace', { pattern: 'pecked' });
    const [L, W, H] = P.andesite.size;
    const rows = [3, 4, 4];
    const r = random(1936);
    const uStart = Math.max(top.uFrom, -60) + 4;
    rows.forEach((count, ri) => {
      const v = top.vAt(uStart) + 0.9 + ri * 1.05;
      for (let i = 0; i < count; i++) {
        const l = L * (0.8 + 0.4 * r()), w = W * (0.85 + 0.3 * r()), h = H * (0.8 + 0.4 * r());
        const u = uStart + i * 1.7 + ri * 0.4 + 0.3 * r();
        const y = groundUV(u, top.vAt(u) + 0.9 + ri * 1.05) - 0.08;
        let g2 = roundedBox(l, h, w, 0.04, { step: 0.25 });
        g2 = place(g2, (x, yy, z) => S3(u + x, y + yy, top.vAt(u) + 0.9 + ri * 1.05 - (v - v) + z - w / 2));
        details.add(g2, scale3(P.andesite.albedo, 0.9 + 0.2 * r()), key);
      }
    });
  }

  // --- Stooks on the stubble treads --------------------------------------------
  // Whole stalks stood on end in a cone, tied below the tassels, flaring above,
  // their dry leaves hanging; a dense core of stalks inside.
  const crop = collector();
  const [spacing, radius, height] = P.cover.stook;
  const stalk = P.cover.stalk;
  const stookKey = entry('stooks', 'Maize stooks', 'choice', 'Guaman Poma, May page (reaping and stooks)');
  const stooks = []; // { u, v } for the stubble to keep clear of
  for (const fl of flights) {
    fl.walls.forEach((w, k) => {
      const next = fl.walls.slice(k + 1).find((o) => o.uFrom < w.uTo && o.uTo > w.uFrom);
      const width = next ? next.vMean - w.vMean : TOP_TREAD;
      if (stateOf(w) !== 'stooked' || width < 3.2 || !next) return;
      const r = random(Math.floor(hash(w.key) * 1e9));
      for (let u = w.uFrom + 2 + r() * spacing; u < w.uTo - 2; u += spacing * (0.7 + 0.6 * r())) {
        const v = w.vAt(u) + BODY + (width - BODY) * (0.35 + 0.3 * r());
        if (blocked(u, v)) continue;
        const L = designed(u, v);
        if (!L || L.stair || L.w !== w) continue;
        stooks.push({ u, v });
        const S = stook(radius * (0.85 + 0.3 * r()), height * (0.85 + 0.3 * r()), r);
        const c = S3(u, L.y - 0.04, v);
        const ang = r() * Math.PI * 2, tilt = (r() - 0.5) * 0.1;
        const tone = 0.88 + 0.24 * r();
        for (const [g2, shade] of [[S.core, 0.5], [S.straw, 1], [S.leaves, 1.12]]) {
          const p = g2.attributes.position.array;
          for (let q = 0; q < p.length; q += 3) {
            const x0 = p[q], y0 = p[q + 1], z0 = p[q + 2];
            const xr = x0 * Math.cos(ang) - z0 * Math.sin(ang) + tilt * y0, zr = x0 * Math.sin(ang) + z0 * Math.cos(ang);
            p[q] = c[0] + xr; p[q + 1] = c[1] + y0; p[q + 2] = c[2] + zr;
          }
          g2.computeVertexNormals();
          crop.add(g2, (x, y, z) => scale3(stalk, tone * shade * (0.85 + 0.3 * noise(x * 9 + y * 5, z * 9, 23))), stookKey);
        }
      }
    });
  }

  // --- Stubble and standing maize; the harvest's work ---------------------------
  // Rows of hills along the wall. Where the maize is cut, each hill keeps the
  // cut ends of its stalks, dry leaves fallen between (near detail, in the
  // life layer). Where it stands, two or three dry stalks to a hill, leaves
  // hanging, the ear in its husk bent down (seen from afar, in the town
  // group). At a front, reapers, cut stalks laid in handfuls, and heaps of
  // ears on cloths being husked; carriers on the stairs; llamas at the foot.
  const [hillStep, rowStep, perHill, stumpH] = P.cover.stubble;
  const stubbleKey = entry('stubble', 'Maize stubble', 'choice', 'Cobo 1653, Bk. 14 ch. 8: maize sown in hills in rows; Guaman Poma, May page');
  const maizeKey = entry('maize', 'Ripe maize standing, dry on the stalk', 'choice', 'Guaman Poma p. [1154]: the reaper crouched in standing maize; sown in hills after Cobo 1653, Bk. 14 ch. 8; heights a choice');
  const laidKey = entry('laid', 'Cut maize laid in handfuls and ears heaped on cloths', 'inferred', 'Guaman Poma p. [1153]: cutting (kallchay), heaping (arkuy) and plucking (t\'ipiy) the ears');
  const hills = builder(), stumps = builder(), litter = builder(), laid = builder(), heaps = builder(), cloths = builder();
  const stems = builder(), blades = builder(), ears = builder();
  const [hRange, perStand, , ] = P.cover.standing;
  const crew = [];
  const dirUV = (du, dv) => { const a = xzOf(0, 0), b = xzOf(du, dv), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
  const person = (kind, pose, u, v, du, dv, feature, o = {}) => { const q = xzOf(u, v); crew.push({ kind, pose, x: q.x, z: q.z, y: groundUV(u, v), f: dirUV(du, dv), feature, ...o }); };
  const [nWork, nCarry, nLlama] = P.cover.crew;
  const workers = [];
  const soil = LC.bareSoil;
  for (const fl of flights) {
    fl.walls.forEach((w, k) => {
      const st = stateOf(w);
      const next = fl.walls.slice(k + 1).find((o) => o.uFrom < w.uTo && o.uTo > w.uFrom);
      const r = random(Math.floor(hash(w.key + '#stubble') * 1e9));
      const deep = next ? Math.min(MAX_TREAD, next.vAt((w.uFrom + w.uTo) / 2) - w.vAt((w.uFrom + w.uTo) / 2)) : TOP_TREAD;
      const onTread = (u, v) => { const L = designed(u, v); return L && !L.stair && L.w === w && !blocked(u, v) ? L : null; };
      for (let o = BODY + 0.55; o < deep - 0.45; o += rowStep * (0.92 + 0.16 * r())) {
        const shift = r() * hillStep;
        for (let u = w.uFrom + 0.5 + shift; u <= w.uTo - 0.5; u += hillStep * (0.85 + 0.3 * r())) {
          const v = w.vAt(u) + o + (r() - 0.5) * 0.12;
          const L = onTread(u, v);
          if (!L || stooks.some((q) => Math.hypot(q.u - u, q.v - v) < radius + 0.35)) continue;
          const c = S3(u, L.y, v);
          if (!isCut(w, u)) {
            // Standing: two or three stalks from the hill, leaning a little.
            hills.mound(c, 0.17 + 0.06 * r(), 0.08 + 0.04 * r(), r);
            const n = perStand[0] + Math.floor(r() * (perStand[1] - perStand[0] + 1));
            for (let i = 0; i < n; i++) {
              const a0 = r() * Math.PI * 2, d0 = 0.03 + 0.04 * r();
              const b = [c[0] + Math.cos(a0) * d0, c[1] + 0.06, c[2] + Math.sin(a0) * d0];
              const h = hRange[0] + (hRange[1] - hRange[0]) * r(), la = r() * Math.PI * 2, lean = 0.03 + 0.08 * r();
              const lx = Math.cos(la) * lean, lz = Math.sin(la) * lean;
              const at = (t) => [b[0] + lx * h * t * t, b[1] + h * t, b[2] + lz * h * t * t];
              stems.tube([at(0), at(0.5), at(1)], [0.014, 0.011, 0.004], 3);
              // Leaves, alternate, out and hanging.
              for (let j = 0; j < 4; j++) {
                const t = 0.22 + 0.16 * j + 0.05 * r(), p0 = at(t), a = a0 + j * Math.PI + (r() - 0.5) * 0.6;
                const out = [Math.cos(a), 0, Math.sin(a)], len = 0.45 + 0.25 * r();
                const pts = [[0, 0.02], [0.45, 0.06], [1, -0.55]].map(([o, dy]) => [p0[0] + out[0] * o * len, p0[1] + dy * len, p0[2] + out[2] * o * len]);
                blades.ribbon(pts, [0.06, 0.05, 0.012], [-out[2], 0, out[0]]);
              }
              // The ear in its husk, bent down from about the middle.
              if (r() < 0.85) {
                const p0 = at(0.5 + 0.08 * r()), a = r() * Math.PI * 2;
                ears.tube([p0, [p0[0] + Math.cos(a) * 0.12, p0[1] - 0.04, p0[2] + Math.sin(a) * 0.12], [p0[0] + Math.cos(a) * 0.2, p0[1] - 0.2, p0[2] + Math.sin(a) * 0.2]], [0.012, 0.03, 0.012], 3, true);
              }
            }
            continue;
          }
          // The hill: a low mound of earth heaped round the stalks.
          const hr = 0.16 + 0.07 * r(), hh = 0.05 + 0.05 * r();
          hills.mound(c, hr, hh, r);
          // Its stalk ends: cut, some broken over.
          const n = 1 + Math.floor(r() * perHill + 0.5);
          for (let i = 0; i < n; i++) {
            const a = r() * Math.PI * 2, d = 0.03 + 0.05 * r();
            const bx = c[0] + Math.cos(a) * d, bz = c[2] + Math.sin(a) * d, by = c[1] + hh * 0.6;
            const sh = stumpH * (0.35 + 0.65 * r());
            const lean = 0.05 + 0.12 * r(), la = r() * Math.PI * 2;
            const top = [bx + Math.cos(la) * lean * sh, by + sh, bz + Math.sin(la) * lean * sh];
            if (r() < 0.2) {
              // Broken: the upper part lies over.
              const mid = [bx + Math.cos(la) * lean * sh * 0.5, by + sh * 0.5, bz + Math.sin(la) * lean * sh * 0.5];
              const fa = r() * Math.PI * 2;
              stumps.tube([[bx, by - 0.04, bz], mid, [mid[0] + Math.cos(fa) * 0.3, c[1] + 0.03, mid[2] + Math.sin(fa) * 0.3]], [0.014, 0.012, 0.008], 3, true);
            } else stumps.tube([[bx, by - 0.04, bz], top], [0.015, 0.012], 3, true);
          }
          // Dry leaves on the ground.
          for (let j = r() < 0.4 ? 2 : 1; j > 0; j--) {
            const a = r() * Math.PI * 2, len = 0.3 + 0.35 * r();
            const p0 = [c[0] + (r() - 0.5) * 0.6, c[1] + 0.015, c[2] + (r() - 0.5) * 0.6];
            const dir = [Math.cos(a), 0, Math.sin(a)];
            const pts = [0, 0.5, 1].map((t) => [p0[0] + dir[0] * len * t, p0[1] + 0.02 * Math.sin(t * Math.PI), p0[2] + dir[2] * len * t]);
            litter.ribbon(pts, [0.045, 0.04, 0.01], [-dir[2], 0, dir[0]]);
          }
        }
      }
    });
  }

  // The fronts: reapers crouched at the standing maize, the cut stalks laid
  // in handfuls behind them, heaps of ears on cloths with people husking.
  for (const fl of flights) {
    fl.walls.forEach((w, k) => {
      if (stateOf(w) !== 'working') return;
      const next = fl.walls.slice(k + 1).find((o) => o.uFrom < w.uTo && o.uTo > w.uFrom);
      const deep = next ? Math.min(MAX_TREAD, next.vAt((w.uFrom + w.uTo) / 2) - w.vAt((w.uFrom + w.uTo) / 2)) : TOP_TREAD;
      const c = fronts.get(w.key), back = c.low ? -1 : 1; // +u is standing when the cut side is low
      const r = random(Math.floor(hash(w.key + '#work') * 1e9));
      const ok = (u, v) => { const L = designed(u, v); return L && !L.stair && L.w === w && !blocked(u, v) ? L : null; };
      for (let o = BODY + 0.7; o < deep - 0.5; o += 1.6 + 0.8 * r()) {
        const u = c.u - back * (0.45 + 0.2 * r()), v = w.vAt(u) + o;
        if (ok(u, v)) workers.push({ role: 'reap', u, v, du: back, dv: 0 });
      }
      // Handfuls laid in rows across the cut ground behind the reapers.
      for (let d = 1; d < 7; d += 0.9 + 0.5 * r()) {
        for (let o = BODY + 0.6; o < deep - 0.5; o += 1.1 + 0.5 * r()) {
          const u = c.u - back * d, v = w.vAt(u) + o, L = ok(u, v);
          if (!L || r() < 0.3) continue;
          const a = (r() - 0.5) * 0.5, dx = dirUV(Math.cos(a), Math.sin(a)), side = [-dx.z, 0, dx.x];
          const p = S3(u, L.y + 0.03, v);
          for (let i = 0, n = 5 + Math.floor(r() * 4); i < n; i++) {
            const off = (i - n / 2) * 0.035, len = 1.5 + 0.5 * r(), y = p[1] + 0.02 * (i % 2);
            const a0 = [p[0] + side[0] * off - dx.x * len * 0.3, y, p[2] + side[2] * off - dx.z * len * 0.3];
            laid.tube([a0, [a0[0] + dx.x * len, y + 0.02, a0[2] + dx.z * len]], [0.014, 0.006], 3);
          }
        }
      }
      // Heaps of ears on cloths, further back, with huskers round them.
      for (let i = 0; i < 2; i++) {
        const u = c.u - back * (8 + 5 * i + 2 * r()), v = w.vAt(u) + BODY + (deep - BODY) * (0.4 + 0.2 * r()), L = ok(u, v);
        if (!L) continue;
        const p = S3(u, L.y, v);
        cloths.mound(p, 0.75, 0.015, r);
        heaps.mound([p[0], p[1] + 0.01, p[2]], 0.5, 0.25 + 0.1 * r(), r);
        workers.push({ role: 'husk', u: u - 0.9, v, du: 1, dv: 0 }, { role: 'husk', u: u + 0.9, v, du: -1, dv: 0 }, { role: 'husk', u, v: v + 0.95, du: 0, dv: -1 });
      }
    });
  }
  // Cut the crew to its number: the reapers first, then the huskers.
  workers.sort((a, b) => (a.role === b.role ? 0 : a.role === 'reap' ? -1 : 1));
  const rw = random(1520);
  for (const q of workers.slice(0, nWork)) {
    if (!designed(q.u, q.v)) continue;
    if (q.role === 'reap') person(rw() < 0.45 ? 'woman' : 'man', rw() < 0.6 ? 'squat' : 'stoop', q.u, q.v, q.du, q.dv, 'harvesters', { hold: 'stalks' });
    else person(rw() < 0.6 ? 'woman' : rw() < 0.5 ? 'old' : 'man', rw() < 0.5 ? 'sit' : 'kneel', q.u, q.v, q.du, q.dv, 'huskers', { hold: 'cobs' });
  }
  // Carriers on the stairs, going down with back-loads; llamas at the foot.
  {
    const r = random(1153);
    for (let i = 0; i < nCarry; i++) {
      const st = stairs[i % stairs.length], v = st.v0 + 4 + (st.v1 - st.v0 - 8) * ((i >> 1) + 0.5 + 0.3 * (r() - 0.5)) / Math.ceil(nCarry / 2);
      const u = (st.lo(v) + st.hi(v)) / 2 + (r() - 0.5) * 0.3;
      person(r() < 0.6 ? 'woman' : 'boy', 'carry', u, v, 0, -1, 'carriers', { load: 'bundle' });
    }
    const st = central, v = st.v0 - 4;
    const u0 = (st.lo(st.v0) + st.hi(st.v0)) / 2;
    for (let i = 0; i < nLlama; i++) {
      const u = u0 - 4 + 2.4 * i + (r() - 0.5) * 0.6, vv = v - 1.5 * (i % 2) - r();
      const q = xzOf(u, vv);
      crew.push({ kind: 'llama', x: q.x, z: q.z, y: groundUV(u, vv), f: dirUV(1, (r() - 0.5) * 0.4), load: true, rest: r() < 0.5 });
    }
    person('man', 'stand', u0 + 6, v - 1, -1, 0, 'carriers');
  }
  const stubbleC = collector();
  const add = (bld, colour, key) => { const g2 = bld.geometry(); if (g2) stubbleC.add(g2, colour, key); };
  add(hills, (x, y, z) => scale3(soil, 0.8 + 0.2 * noise(x * 3, z * 3, 31)), stubbleKey);
  add(stumps, (x, y, z) => scale3(stalk, 0.9 + 0.3 * noise(x * 13, z * 13 + y * 7, 37)), stubbleKey);
  add(litter, (x, y, z) => scale3(stalk, 1.0 + 0.25 * noise(x * 7, z * 7, 41)), stubbleKey);
  add(laid, (x, y, z) => scale3(stalk, 1.05 + 0.25 * noise(x * 11, z * 11, 47)), laidKey);
  add(heaps, (x, y, z) => scale3([0.62, 0.45, 0.16], 0.85 + 0.3 * noise(x * 19, z * 19 + y * 9, 53)), laidKey);
  add(cloths, () => [0.36, 0.27, 0.19], laidKey);
  const maizeC = collector();
  const addM = (bld, colour) => { const g2 = bld.geometry(); if (g2) maizeC.add(g2, colour, maizeKey); };
  addM(stems, (x, y, z) => scale3(stalk, 0.85 + 0.25 * noise(x * 13, z * 13 + y * 3, 59)));
  addM(blades, (x, y, z) => scale3(stalk, 0.78 + 0.22 * noise(x * 7, z * 7 + y * 5, 61)));
  addM(ears, (x, y, z) => scale3(stalk, 1.2 + 0.15 * noise(x * 17, z * 17, 67)));

  const W = wallsC.build(), D = details.build(), C = crop.build(), K = rockC.build(), SB = stubbleC.build(), M = maizeC.build();
  const tally = {}; for (const x of treadState.values()) tally[x] = (tally[x] ?? 0) + 1;
  console.log(`pumatallis: treads ${Object.entries(tally).map(([k, n]) => `${n} ${k}`).join(', ')}; harvest crew ${crew.length}`);
  const NW = colN.build('walls'), NR = colN.build('roofs'), NF = colN.build('fringe'), NT = colN.build('timber');
  return {
    holes,
    crew,
    groundAt: (x, z) => { const { u, v } = uvOf(x, z); return groundUV(u, v); },
    parts: [
      groundPart,
      { name: 'pumatallis-walls', label: 'Pumatallis terrace walls', article: ARTICLE, evidence: 'sourced', ...W, surface: 'stone', collide: 'solid',
        footprint: 0.2, bias: 0.02, sky: 0.5, atlas: { texel: 0.1, k: 2 }, smooth: { radius: 3, vertical: 0.4 } },
      { name: 'pumatallis-details', label: 'Pumatallis fountains and blocks', article: ARTICLE, evidence: 'inferred', ...D, surface: 'stone', collide: 'solid',
        footprint: 0.05, bias: 0.01, sky: 1 / 3 },
      { name: 'pumatallis-rock', label: 'Rock flanks of the Pumatallis', article: ARTICLE, evidence: 'sourced', ...K, surface: 'stone', collide: 'solid',
        footprint: 0.2, bias: 0.02, sky: 1 / 3, atlas: { texel: 0.15, k: 2 } },
      { name: 'pumatallis-stooks', label: 'Maize stooks', article: ARTICLE, evidence: 'choice', ...C, collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 4 },
      { name: 'pumatallis-maize', label: 'Ripe maize standing', article: ARTICLE, evidence: 'choice', ...M, collide: false, footprint: 0.04, bias: 0.01, sky: 1 / 6 },
      { name: 'pumatallis-stubble', label: 'Maize stubble', article: ARTICLE, evidence: 'choice', ...SB, collide: false, footprint: 0.04, bias: 0.01, sky: 1 / 4,
        group: 'life', tile: 25, step: [0.002, 0.002, 0.002], minor: true },
      { name: 'pumatallis-n-walls', label: 'Building N', article: ARTICLE, evidence: 'sourced', ...NW, surface: 'plaster', collide: 'solid',
        footprint: 0.6, bias: 0.02, sky: 0.5, atlas: { texel: 0.1, k: 2, adopt: 0.06 }, smooth: { radius: 2.4, vertical: 0.4 }, skyFootprint: 0.5 },
      { name: 'pumatallis-n-roof', label: 'Building N', article: ARTICLE, evidence: 'inferred', ...NR, surface: 'thatch', collide: 'solid',
        footprint: 1.25, bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.12 }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
      NF && { name: 'pumatallis-n-fringe', label: 'Building N', article: ARTICLE, evidence: 'inferred', ...NF, surface: 'thatch', collide: false, smooth: EAVE_LIGHT,
        footprint: 0.05, bias: 0.01, sky: 1 / 4 },
      { name: 'pumatallis-n-timber', label: 'Building N: roof frame', article: ARTICLE, evidence: 'choice', ...NT, collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 4 },
    ].filter(Boolean),
  };

  function entryOf(f) {
    return { key: f.key, label: f.label, kind: f.kind, evidence: f.evidence, source: f.source, ref: f.ref };
  }
}

/** A flat quad (or two-sided strip) from four points. */
function flat(q, twoSided = false) {
  const pos = q.flat();
  const idx = [0, 1, 2, 0, 2, 3];
  if (twoSided) idx.push(0, 2, 1, 0, 3, 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  // Face up (or towards +y-ish); flip if the normal points down.
  g.computeVertexNormals();
  if (!twoSided && g.attributes.normal.array[1] < 0) { g.setIndex([0, 2, 1, 0, 3, 2]); g.computeVertexNormals(); }
  return g;
}

/**
 * A jointed outcrop: the convex hull of points on a box with bevelled,
 * jittered corners, so it shows a few large flat joint faces and smaller
 * facets; l along, h up, d deep (centred, d along z). Flat-shaded, indexed.
 */
function outcrop(l, h, d, r) {
  const pts = [];
  for (let i = 0; i < 26; i++) {
    // A point on the box surface, pulled in at the corners.
    const p = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
    const k = Math.floor(r() * 3);
    p[k] = Math.sign(p[k]) || 1;
    const corner = Math.abs(p[0]) * Math.abs(p[1]) * Math.abs(p[2]);
    const pull = 1 - 0.35 * corner;
    pts.push(new THREE.Vector3(p[0] * pull * l / 2, p[1] * pull * h / 2, p[2] * pull * d / 2));
  }
  let g = new ConvexGeometry(pts);
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  return g;
}

/**
 * A maize stook: { core, straw, leaves }, in its own frame (base at y = 0).
 * About thirty stalks run from a ring on the ground in to the tie, cross and
 * flare to their tassels; leaves hang from them; a cone inside stands for the
 * stalks hidden behind.
 */
function stook(radius, height, r) {
  const straw = builder(), leaves = builder();
  const n = 42, tieY = height * (0.58 + 0.08 * r()), tieR = radius * 0.2, twist = (r() - 0.5) * 0.6;
  const at = (a, rr, y) => [Math.cos(a) * rr, y, Math.sin(a) * rr];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (r() - 0.5) * 0.25;
    const rb = radius * (0.7 + 0.35 * r());
    const ta = a + twist, tr = tieR * (0.6 + 0.5 * r());
    const fa = a + 2 * twist + (r() - 0.5) * 0.5, fr = radius * (0.3 + 0.5 * r()), topY = height * (0.86 + 0.18 * r());
    const base = at(a, rb, -0.03), mid = at(a + twist / 2, (rb + tr) / 2 + 0.04, tieY * 0.5), tie = at(ta, tr, tieY);
    const top = at(fa, fr, topY), tip = at(fa, fr + 0.1, topY - 0.06 - 0.1 * r());
    straw.tube([base, mid, tie, top, tip], [0.017, 0.015, 0.012, 0.008, 0.004], 3);
  }
  // Leaves: ribbons hanging out and down from the stalks.
  for (let k = 0; k < 26; k++) {
    const a = r() * Math.PI * 2, y0 = height * (0.12 + 0.45 * r());
    const rr = radius * (1 - (y0 / tieY) * 0.75) + 0.02;
    const out = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)];
    const p0 = at(a, rr, y0), len = 0.45 + 0.35 * r();
    const pts = [[0, 0], [0.12, 0.04], [0.24, -0.2 * len], [0.3, -0.7 * len]].map(([o, dy]) => [p0[0] + out[0] * o, y0 + dy, p0[2] + out[2] * o]);
    leaves.ribbon(pts, [0.06, 0.065, 0.045, 0.01], side);
  }
  // The tie: a twisted band of leaf round the waist.
  const ring = [];
  for (let i = 0; i <= 10; i++) ring.push(at((i / 10) * Math.PI * 2, tieR + 0.035, tieY + 0.02 * Math.sin(i * 1.7)));
  straw.tube(ring, ring.map(() => 0.02), 4);
  // The core.
  const rings = [[radius * 0.75, 0], [radius * 0.6, height * 0.3], [tieR * 0.9, tieY], [radius * 0.3, height * 0.85], [0.03, height * 0.92]];
  const sides = 8;
  const pos = [], idx = [];
  rings.forEach(([rr, y]) => { for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); } });
  for (let j = 0; j + 1 < rings.length; j++) {
    for (let i = 0; i < sides; i++) {
      const a = j * sides + i, b = j * sides + (i + 1) % sides, c = (j + 1) * sides + i, d = (j + 1) * sides + (i + 1) % sides;
      idx.push(a, c, b, b, c, d);
    }
  }
  const core = new THREE.BufferGeometry();
  core.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  core.setIndex(idx);
  core.computeVertexNormals();
  return { core, straw: straw.geometry(), leaves: leaves.geometry() };
}

/**
 * Accumulates small indexed meshes: tubes along polylines, two-sided
 * ribbons, mounds and ridges. geometry() returns one BufferGeometry with
 * smooth normals (null if empty).
 */
function builder() {
  const pos = [], idx = [];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((c) => c / l); };
  const vert = (p) => { pos.push(p[0], p[1], p[2]); return pos.length / 3 - 1; };
  /** A triangle facing upwards (its winding is turned if not). */
  const up = (a, b, c) => {
    const n = cross(sub(pos.slice(b * 3, b * 3 + 3), pos.slice(a * 3, a * 3 + 3)), sub(pos.slice(c * 3, c * 3 + 3), pos.slice(a * 3, a * 3 + 3)));
    if (n[1] >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  return {
    /** A tube of `sides` round a polyline, radius per point; `cap` closes its end. */
    tube(pts, rad, sides = 3, cap = false) {
      const base = pos.length / 3;
      pts.forEach((p, i) => {
        const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
        const n1 = norm(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), n2 = cross(t, n1);
        for (let s = 0; s < sides; s++) {
          const a = (s / sides) * Math.PI * 2;
          vert([0, 1, 2].map((c) => p[c] + (n1[c] * Math.cos(a) + n2[c] * Math.sin(a)) * rad[i]));
        }
      });
      for (let i = 0; i + 1 < pts.length; i++) {
        for (let s = 0; s < sides; s++) {
          const a = base + i * sides + s, b = base + i * sides + (s + 1) % sides, c = a + sides, d = b + sides;
          idx.push(a, b, c, b, d, c);
        }
      }
      if (cap) { const e = base + (pts.length - 1) * sides; for (let s = 1; s + 1 < sides; s++) idx.push(e, e + s, e + s + 1); }
    },
    /** A ribbon through pts, width per point across `side`; both faces. */
    ribbon(pts, widths, side) {
      for (const flip of [false, true]) {
        const base = pos.length / 3;
        pts.forEach((p, i) => { for (const sg of [-1, 1]) vert([0, 1, 2].map((c) => p[c] + side[c] * sg * widths[i] / 2)); });
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
          if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
        }
      }
    },
    /** A low mound: a hexagonal cone of radius r and height h at c. */
    mound(c, r0, h, rnd) {
      const top = vert([c[0], c[1] + h, c[2]]), ring = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rnd() * 0.4, rr = r0 * (0.8 + 0.35 * rnd());
        ring.push(vert([c[0] + Math.cos(a) * rr, c[1] - 0.02, c[2] + Math.sin(a) * rr]));
      }
      for (let i = 0; i < 6; i++) up(top, ring[i], ring[(i + 1) % 6]);
    },
    /** A ridge from cross-sections [left, crest, right] along a row. */
    ridge(rows) {
      const ids = rows.map((q) => q.map(vert));
      for (let i = 0; i + 1 < ids.length; i++) {
        for (let j = 0; j < 2; j++) { up(ids[i][j], ids[i][j + 1], ids[i + 1][j]); up(ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]); }
      }
    },
    geometry() {
      if (!idx.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    },
  };
}

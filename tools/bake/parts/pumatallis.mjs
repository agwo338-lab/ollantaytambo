// The Pumatallis: the flight of terraces below Temple Hill that faces the
// town across Manyaraki (encyclopedia/temple-hill.md), with its two stairs,
// the side walls that hold them, five small fountains in the lowest walls,
// unfinished andesite blocks on the top terrace, and the maize stubble and
// stooks of June on the treads (src/shared/params/storehouses.js, PUMATALLIS).
// Walls and stairs come from the feature layer data/features/pumatallis.geojson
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

import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LANDCOVER, PUMATALLIS, values } from '../../../src/shared/params/index.js';
import { loadFeatures } from '../features.mjs';
import { groundPatch } from '../patch.mjs';
import { orientOutward, place, prism, roundedBox } from '../temple/stone.mjs';
import { collector } from './temple.mjs';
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

  /** The designed level at (u, v), or null where the hillside is left as it is. */
  const levelAt = (u, v) => {
    for (const st of stairs) if (st.inside(u, v)) return { y: st.ramp(v) - 0.45, stair: st };
    for (const fl of flights) { const t = treadAt(fl, u, v); if (t) return t; }
    return null;
  };

  // Footprints: a point inside a wall takes the level on its nearer side.
  const sideWalls = [];
  for (const st of stairs) {
    sideWalls.push({ line: (v) => st.lo(v) - SIDE, v0: st.v0, v1: st.v1, key: st === southern ? s755.key : null, stair: st, knots: st.knots });
    sideWalls.push({ line: (v) => st.hi(v) + SIDE, v0: st.v0, v1: st.v1, key: st === southern ? s749.key : s730.key, stair: st, knots: st.knots });
  }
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
  const groundKeys = [null, entry('treads', 'Pumatallis treads', 'choice', 'Maize stubble and stooks after the May–June harvest (Guaman Poma, May page); open question D24'), ...stairs.map((s) => s.key)];
  const treadState = new Map();
  const stateOf = (w) => {
    if (!treadState.has(w.key)) {
      const r = hash(w.key);
      const [bare, turned] = P.cover.shares;
      treadState.set(w.key, r < bare ? 'bare' : r < bare + turned ? 'turned' : 'stubble');
    }
    return treadState.get(w.key);
  };
  const colour = (x, z, L, blend) => {
    // Albedo: the hill's cover, and on the treads stubble, bare or turned earth.
    // The hillside as the near mesh colours it, so the patch does not show.
    const base = terrain.albedoAt(x, z, NEAR.step, true);
    if (L?.w) {
      const st = stateOf(L.w);
      const { u, v } = uvOf(x, z);
      // Rows of cut stalks along the tread, 0.8 m apart.
      const row = 0.5 + 0.5 * Math.cos(((v - L.w.vAt(u)) / 0.8) * 2 * Math.PI);
      const jit = 0.9 + 0.2 * noise(x * 1.7, z * 1.7, 7);
      let a = st === 'bare' ? scale3(LC.bareSoil, jit) : st === 'turned' ? scale3(LC.bareSoil, 0.72 * jit) : scale3(mix3(LC.bareSoil, LC.stubble, 0.55 + 0.35 * row), jit);
      // Cured grass along the foot of the wall above.
      let dv = Infinity;
      for (const fl of flights) for (const o of fl.walls) if (covers(o, u)) { const d = o.vAt(u) - v; if (d > 0) dv = Math.min(dv, d); }
      if (dv < 1.2) a = mix3(a, LC.grass, 0.6 * (1 - dv / 1.2));
      return { albedo: mix3(base, a, blend), id: 1 };
    }
    return { albedo: base, id: L?.stair ? 2 + stairs.indexOf(L.stair) : 0 };
  };
  const patch = groundPatch({ terrain, rings: [feat('flight').ring], margin: MARGIN, step: STEP, edge: EDGE,
    designed: (x, z) => { const { u, v } = uvOf(x, z); return designed(u, v); },
    rough: (x, z, L) => (L.stair ? 0 : 0.04 * (noise(x * 0.9, z * 0.9, 3) - 0.5)), colour });
  const holes = patch.holes;
  const rand = random(679960713);
  const groundPart = { name: 'pumatallis-ground', label: 'Pumatallis terraces', article: ARTICLE, evidence: 'inferred',
    geometry: patch.geometry, albedo: patch.albedo, features: { keys: groundKeys, ids: patch.ids },
    collide: 'ground', footprint: STEP * 0.4, bias: 0.05, sunTexture: { texel: 0.2, k: 2 }, surface: 'earth' };

  // --- Rock flanks and head (P.rock) -----------------------------------------
  // Where the hillside stands above the treads (the flanks, the back of the
  // top terrace, the corners where the upper walls stop short) the patch's
  // bank is steep. It takes the rock's colour, and jointed outcrops are set
  // into it, half buried, so the walls end in rock rather than in a smooth cut.
  const rockC = collector();
  const RK = P.rock;
  const rockKey = entry('rock', 'Rock flank of the Pumatallis', 'sourced', 'Protzen 2014, ch. 3: "encerrados por flancos rocosos al norte y sur"; Fig. 3.2; outcrop shapes a choice', { pattern: 'pecked' });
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
      // Steep bank: rock colour, mottled.
      const t = smooth((0.85 - ny) / 0.25) * Math.max(smooth(cut / 1.2), smooth((0.6 - ny) / 0.15)) * (0.75 + 0.25 * noise(x * 0.6, z * 0.6, 11));
      const tint = 0.85 + 0.3 * noise(x * 0.25, z * 0.25, 12);
      for (let k = 0; k < 3; k++) alb[i * 3 + k] = lerp(alb[i * 3 + k], RK.albedo[k] * tint, t);
      if (ny > 0.8 || cut < (ny < 0.55 ? 0.1 : 0.6)) continue;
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
        wallsC.add(head, dirt(scale3(stone, shade), lower((s0 + s1) / 2)), { ...entryOf(w.f), pattern: k === 0 ? 'ashlar' : 'fieldstone' });
        const body = prism(s0, s1, { frame, foot, top: () => w.T - 0.06, outer: () => -HEAD + 0.05, inner: () => -BODY, step: 1.5, rise: 1.5, breaks: w.vAt.knots });
        wallsC.add(body, scale3(stone, 0.8), { ...entryOf(w.f), pattern: k === 0 ? 'ashlar' : 'fieldstone' });
      }
    }
  }
  // Side walls: their head level with the higher side, a little proud.
  for (const sw of sideWalls) {
    const runs = [[sw.v0 - 0.3, sw.v1 + 0.3]];
    for (const [v0, v1] of runs) {
      const side = (v, sgn) => { const L = levelAt(sw.line(v) + sgn * (SIDE + 0.1), v); return L ? L.y + (L.stair ? 0.45 : 0) : NUV(sw.line(v) + sgn * (SIDE + 0.5), v); };
      const top = (v) => Math.max(side(v, 1), side(v, -1)) + 0.08;
      const foot = (v) => Math.min(side(v, 1), side(v, -1)) - 0.6;
      // s runs along v; o across, positive towards +u.
      const frame = (s, o, y) => S3(sw.line(s) + o, y, s);
      const g2 = prism(v0, v1, { frame, foot, top, outer: () => SIDE, inner: () => -SIDE, step: 0.35, rise: 0.5, breaks: sw.knots ?? [] });
      const key = sw.key ?? entry('stair-wall', 'Wall along the south side of the central stair', 'inferred', 'Fig. 3.2 draws the stairs walled on both sides; not traced', { pattern: 'ashlar' });
      wallsC.add(g2, scale3(stone, 0.95), typeof key === 'string' ? { ...entryOf(mine.find((f) => f.key === key)), pattern: 'fieldstone' } : key);
    }
  }
  // Stairs: steps of P.stairs.riser on the ramp.
  for (const st of stairs) {
    const n = Math.max(2, Math.round((st.y1 - st.y0) / P.stairs.riser));
    const run = (st.v1 - st.v0) / n;
    const key = { ...entryOf(mine.find((f) => f.key === st.key)), pattern: 'pecked' };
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
      'Protzen ch. 3, after Llanos (1936: 131): dozens of finely worked blocks in rows of three and four on the upper terrace; places a choice', { pattern: 'pecked' });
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
  const crop = collector();
  const [spacing, radius, height] = P.cover.stook;
  const stookKey = entry('stooks', 'Maize stooks', 'choice', 'Guaman Poma, May page (reaping and stooks); places a choice');
  for (const fl of flights) {
    fl.walls.forEach((w, k) => {
      const next = fl.walls.slice(k + 1).find((o) => o.uFrom < w.uTo && o.uTo > w.uFrom);
      const width = next ? next.vMean - w.vMean : TOP_TREAD;
      if (stateOf(w) !== 'stubble' || width < 3.2 || !next) return;
      const r = random(Math.floor(hash(w.key) * 1e9));
      for (let u = w.uFrom + 2 + r() * spacing; u < w.uTo - 2; u += spacing * (0.7 + 0.6 * r())) {
        const v = w.vAt(u) + BODY + (width - BODY) * (0.35 + 0.3 * r());
        if (blocked(u, v)) continue;
        const L = designed(u, v);
        if (!L || L.stair || L.w !== w) continue;
        const g2 = stook(radius * (0.85 + 0.3 * r()), height * (0.85 + 0.3 * r()), r);
        crop.add(g2, scale3(P.cover.stalk, 0.85 + 0.25 * r()), stookKey);
        const c = S3(u, L.y - 0.05, v);
        const ang = r() * Math.PI * 2, tilt = (r() - 0.5) * 0.12;
        const p = g2.attributes.position.array;
        for (let q = 0; q < p.length; q += 3) {
          const x0 = p[q], y0 = p[q + 1], z0 = p[q + 2];
          const xr = x0 * Math.cos(ang) - z0 * Math.sin(ang) + tilt * y0, zr = x0 * Math.sin(ang) + z0 * Math.cos(ang);
          p[q] = c[0] + xr; p[q + 1] = c[1] + y0; p[q + 2] = c[2] + zr;
        }
        g2.computeVertexNormals();
      }
    });
  }

  const W = wallsC.build(), D = details.build(), C = crop.build(), K = rockC.build();
  return {
    holes,
    groundAt: (x, z) => { const { u, v } = uvOf(x, z); return groundUV(u, v); },
    parts: [
      groundPart,
      { name: 'pumatallis-walls', label: 'Pumatallis terrace walls', article: ARTICLE, evidence: 'sourced', ...W, surface: 'stone', collide: 'solid',
        footprint: 0.2, bias: 0.02, sky: 0.5, atlas: { texel: 0.1, k: 2 }, smooth: { radius: 3, vertical: 0.4 } },
      { name: 'pumatallis-details', label: 'Pumatallis fountains and blocks', article: ARTICLE, evidence: 'inferred', ...D, surface: 'stone', collide: 'solid',
        footprint: 0.05, bias: 0.01, sky: 1 / 3 },
      { name: 'pumatallis-rock', label: 'Rock flanks of the Pumatallis', article: ARTICLE, evidence: 'sourced', ...K, surface: 'stone', collide: 'solid',
        footprint: 0.2, bias: 0.02, sky: 1 / 3, atlas: { texel: 0.15, k: 2 } },
      { name: 'pumatallis-stooks', label: 'Maize stooks', article: ARTICLE, evidence: 'choice', ...C, collide: false, footprint: 0.1, bias: 0.01, sky: 1 / 4 },
    ],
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

/** A maize stook: stalks stood in a cone, tied below the tassels, flaring above. */
function stook(radius, height, r) {
  const rings = [[radius, 0], [radius * 0.82, height * 0.35], [radius * 0.38, height * 0.72], [radius * 0.22, height * 0.78], [radius * 0.4, height * 0.92], [0.05, height]];
  const sides = 7;
  const pos = [], idx = [];
  rings.forEach(([rr, y], j) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + j * 0.3;
      const k = rr * (0.85 + 0.3 * r());
      pos.push(Math.cos(a) * k, y + (j ? 0.05 * (r() - 0.5) : 0), Math.sin(a) * k);
    }
  });
  for (let j = 0; j + 1 < rings.length; j++) {
    for (let i = 0; i < sides; i++) {
      const a = j * sides + i, b = j * sides + (i + 1) % sides, c = (j + 1) * sides + i, d = (j + 1) * sides + (i + 1) % sides;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

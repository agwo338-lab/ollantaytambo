// The country round Cusco under its fields: today's city taken off the
// elevation model, and the plots of the valley floor. The plots are one pure
// function of the place, so that the land's colours (parts/terrain.mjs,
// `paint`) and the fields drawn one by one in the suburbs
// (tools/cusco/outskirts.mjs) are the same.

import { CU_CITY, LANDCOVER, PUMATALLIS, values } from '../../src/shared/params/index.js';
import { RURAL } from '../../src/shared/params/rural.js';
import { readFileSync } from 'node:fs';
import { lonLatToScene, SITE_DATA } from '../../src/shared/config.js';
import { ALBEDO, COVER, coverage, loadWorldCover } from './landcover.mjs';

const P = values(CU_CITY), SOIL = values(LANDCOVER).albedo.bareSoil, STALK = values(PUMATALLIS).cover.stalk, DUG = values(RURAL).field.dug;
const lerp = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t)), scale3 = (a, k) => a.map((v) => v * k);
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const rnd = (i, j, k) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k | 0, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wave = (x, z, k) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j); return lerp(lerp(rnd(i, j, k), rnd(i + 1, j, k), u), lerp(rnd(i, j + 1, k), rnd(i + 1, j + 1, k), u), v) - 0.5; };

/**
 * The elevation model is one of surfaces: over the modern city it carries the
 * roofs, some metres up and down from one node to the next. Where the ground
 * beneath is nearly even, a mean over the nodes about takes their place; on
 * the hillsides, whose own shape is larger than the houses', nothing changes.
 */
export function evenCity(h, meta) {
  const n = meta.size, { meta: m, wc } = loadWorldCover(), W = m.size, R = 5, out = new Float32Array(h);
  const G = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * P.even.reach ** 2))), sum = G.reduce((a, b) => a + b, 0);
  const pass = (src, dx, dz) => { const o = new Float32Array(src.length); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { let s = 0; for (let k = -R; k <= R; k++) s += G[k + R] * src[Math.min(n - 1, Math.max(0, r + k * dz)) * n + Math.min(n - 1, Math.max(0, c + k * dx))]; o[r * n + c] = s / sum; } return o; };
  const broad = pass(pass(h, 1, 0), 0, 1), built = new Float32Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const x = Math.round((meta.originX + c * meta.spacing - m.originX) / m.spacing), z = Math.round((meta.originZ + r * meta.spacing - m.originZ) / m.spacing);
    let s = 0, k = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const u = x + a, v = z + b; if (u >= 0 && v >= 0 && u < W && v < W) { k++; s += wc[v * W + u] === 50; } }
    built[r * n + c] = s / Math.max(1, k);
  }
  const share = pass(pass(built, 1, 0), 0, 1);
  for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) {
    const i = r * n + c, slope = Math.hypot(broad[i + 1] - broad[i - 1], broad[i + n] - broad[i - n]) / (2 * meta.spacing), edge = Math.min(r, c, n - 1 - r, n - 1 - c) * meta.spacing;
    out[i] = lerp(h[i], broad[i], smooth((share[i] - 0.3) / 0.4) * (1 - smooth((slope - P.even.slope[0]) / (P.even.slope[1] - P.even.slope[0]))) * smooth((edge - 60) / 400));
  }
  return out;
}

// --- The plots -----------------------------------------------------------------------------------------------------------
const [LONG, WIDE] = P.plot.size, KINDS = Object.entries(P.plot.kinds), C = Math.cos(P.plot.turn * Math.PI / 180), S = Math.sin(P.plot.turn * Math.PI / 180);
/** The corner (i, j) of the plots: rows of strips, each a little askew, their grain bending over the valley. */
function node(i, j) {
  const u = (i + (j & 1 ? 0.09 : -0.09) + 0.44 * (rnd(i, j, 1) - 0.5)) * LONG, v = (j + 0.42 * (rnd(i, j, 2) - 0.5)) * WIDE, bend = 260;
  const x = C * u - S * v, z = S * u + C * v;
  return [x + bend * wave(x / 900, z / 900, 3), z + bend * wave(x / 900, z / 900, 4)];
}
const memo = new Map(), nodeAt = (i, j) => { const k = i * 65536 + j; let p = memo.get(k); if (!p) memo.set(k, (p = node(i, j))); return p; };
const kindOf = (i, j) => { let t = rnd(i, j, 7); for (const [k, share] of KINDS) if ((t -= share) < 0) return k; return KINDS[0][0]; };
/** The plot (i, j): { id, ring: four corners, kind }. */
export const plot = (i, j) => ({ id: `${i}_${j}`, i, j, ring: [nodeAt(i, j), nodeAt(i + 1, j), nodeAt(i + 1, j + 1), nodeAt(i, j + 1)], kind: kindOf(i, j) });
/** Where (x, z) lies in the plots' rows, about. */
const about = (x, z) => { let p = [x, z]; for (let k = 0; k < 3; k++) p = [x - 260 * wave(p[0] / 900, p[1] / 900, 3), z - 260 * wave(p[0] / 900, p[1] / 900, 4)]; return [Math.floor((C * p[0] + S * p[1]) / LONG), Math.floor((-S * p[0] + C * p[1]) / WIDE)]; };
/** How far (x, z) lies inside a ring of corners, m (negative outside, by its sides). */
function depth(ring, x, z) {
  let d = Infinity;
  for (let k = 0; k < 4; k++) { const [a, b] = ring[k], [c, e] = ring[(k + 1) % 4], l = Math.hypot(c - a, e - b) || 1; d = Math.min(d, ((c - a) * (z - b) - (e - b) * (x - a)) / l); }
  return d;
}
/** The plot (x, z) lies in and its distance from the nearest side, m. */
export function plotAt(x, z) {
  const [i, j] = about(x, z);
  let best = null;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const p = plot(i + a, j + b), d = depth(p.ring, x, z); if (!best || d > best.d) best = { ...p, d }; if (d > 4) return best; }
  return best;
}
/** The plots that touch a box. */
export function plotsIn({ x0, x1, z0, z1 }) {
  const seen = new Map();
  for (let x = x0; x <= x1 + 12; x += 12) for (let z = z0; z <= z1 + 12; z += 12) { const p = plotAt(x, z); if (!seen.has(p.id)) seen.set(p.id, p); }
  return [...seen.values()];
}

// --- The streams ---------------------------------------------------------------------------------------------------------
// Where a watercourse has gone under today's streets and the map does not carry it: from the end of each mapped stream to the walled channel.
const JOINS = [
  { name: 'Saphi', width: 9, line: [[-651, -622], [-560, -530], [-470, -445], [-405, -372], [-366, -330]] },
  { name: 'Chunchullmayo', width: 3, line: [[-1508, 632], [-1484, 624]] },
  { name: 'Watanay', width: 5.5, line: [[842, 1192], [905, 1290], [1000, 1430], [1110, 1610], [1230, 1790], [1355, 1920]] },
];
let drawn = null;
/** The natural beds of the city's rivers, [{ name, width, line }]: those of the map (OpenStreetMap) and the JOINS. */
export function streams() {
  if (drawn) return drawn;
  const near = ([x, z]) => Math.abs(x) < 7900 && Math.abs(z) < 7900, named = { Huatanay: ['Watanay', 5.5], 'Rio Saphi': ['Saphi', 3], 'Río Huancaro': ['Wankaru', 3], 'Río Cachimayo': ['Kachimayu', 3], 'Río Chacan': ['Chacan', 2.4] };
  const osm = JSON.parse(readFileSync(`${SITE_DATA}/osm/waterways.json`, 'utf8')).ways.filter((w) => named[w.tags.name] || (w.tags.waterway === 'stream' && w.coords.some(([la, lo]) => { const p = lonLatToScene(lo, la); return Math.hypot(p.x + 1508, p.z - 632) < 5; })));
  return (drawn = [...osm.map((w) => ({ name: named[w.tags.name]?.[0] ?? 'Chunchullmayo', width: named[w.tags.name]?.[1] ?? 3, line: w.coords.map(([la, lo]) => { const p = lonLatToScene(lo, la); return [p.x, p.z]; }).filter(near) })).filter((w) => w.line.length > 1), ...JOINS]);
}
/** (x, z) → { d, width }: the nearest join within 60 m or so. */
const joined = (x, z) => {
  let d = 60, width = 0;
  for (const j of JOINS) for (let i = 0; i + 1 < j.line.length; i++) { const [a, b] = j.line[i], [c, e] = j.line[i + 1], u = c - a, v = e - b, t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v))), q = Math.hypot(x - a - u * t, z - b - v * t); if (q < d) { d = q; width = j.width; } }
  return { d, width };
};

/** The land's colour with its plots: `a` as the land cover has it, `scale` m of ground to a sample. Only on ground that is field. */
export function paintPlots(half) {
  return (x, z, a, scale, cls) => {
    const s = joined(x, z), w = coverage(s.d, s.width, scale), c = plots(x, z, a, scale, cls);
    return w > 0 ? mix3(c, ALBEDO.water, w) : c;
  };
  function plots(x, z, a, scale, cls) {
    const near = smooth((half - Math.max(Math.abs(x), Math.abs(z)) - 60) / 600);
    if (cls !== COVER.FIELD || !near) return a;
    const p = plotAt(x, z), tone = 0.86 + 0.28 * rnd(p.i, p.j, 9), balk = Math.min(1, Math.max(0, (P.plot.balk - p.d) / scale + 0.5)) * Math.min(1, (2 * P.plot.balk) / scale);
    const c = p.kind === 'dug' ? mix3(DUG, a, 0.25) : p.kind === 'fallow' ? P.plot.grass : scale3(mix3(SOIL, STALK, 0.27), 0.74);
    return mix3(a, mix3(scale3(c, tone), scale3(P.plot.grass, 0.82), balk), near);
  }
}

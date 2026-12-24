// The Urubamba through Machu Picchu's tile: a level that only falls, a
// channel cut to it, its water and the boulders in it.
//
// The 30 m elevation model follows the crowns and walls of the gorge where
// it is narrow, so along the river it climbs and falls by tens of metres.
// The level here is the falling line through the model's low points
// (levels(), isotonic regression with unequal weights); the ground about the
// river is held between a bank rising from the channel's edge and a fill
// under it (river(), as a lift over the model, for the site's `shape`).
// Parameters: src/shared/params/sites/machu-picchu/river.js.

import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { lonLatToScene, SITE_DATA } from '../../src/shared/config.js';
import { values } from '../../src/shared/params/index.js';
import { MP_RIVER } from '../../src/shared/params/sites/machu-picchu/river.js';
import { collector } from './parts/temple.mjs';

const P = values(MP_RIVER), C = P.channel;
const HALF = C.width / 2, WET = C.water / 2;
const STEP = 6; // m between the points of the line
const REACH = 110; // m from the line within which the ground is shaped
const CELL = 64;
const NAME = 'Río Urubamba', SOURCE = 'osm';
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** The centreline of the map, its ways joined end to end, every STEP m within the tile and `pad` m round it: [{ x, z }]. */
function centreline(half, pad) {
  const ways = JSON.parse(readFileSync(`${SITE_DATA}/osm/waterways.json`, 'utf8')).ways.filter((w) => w.tags.name === NAME)
    .map((w) => w.coords.map(([lat, lon]) => lonLatToScene(lon, lat)));
  const same = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.5;
  const line = ways.splice(ways.findIndex((w) => !ways.some((o) => o !== w && same(o.at(-1), w[0]))), 1)[0];
  for (let i; (i = ways.findIndex((w) => same(w[0], line.at(-1)))) >= 0;) line.push(...ways.splice(i, 1)[0].slice(1));
  const out = [];
  let left = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
    for (; left < l; left += STEP) out.push({ x: a.x + ((b.x - a.x) * left) / l, z: a.z + ((b.z - a.z) * left) / l });
    left -= l;
  }
  const inTile = (p) => Math.max(Math.abs(p.x), Math.abs(p.z)) < half + pad;
  const first = out.findIndex(inTile), last = out.findLastIndex(inTile);
  // The map's corners rounded off.
  let pts = out.slice(first, last + 1);
  for (let k = 0; k < 3; k++) pts = pts.map((p, i) => (i && i + 1 < pts.length ? { x: (pts[i - 1].x + 2 * p.x + pts[i + 1].x) / 4, z: (pts[i - 1].z + 2 * p.z + pts[i + 1].z) / 4 } : p));
  return pts;
}

/** The falling line nearest to `h` in squares, what lies under it weighing (1 − low) and what lies over it `low`. */
function falling(h, low, ds) {
  const n = h.length, y = h.map((v, i) => v + P.level.fall * i * ds);
  let fit = y.slice();
  for (let it = 0; it < 40; it++) {
    const blocks = []; // pool adjacent violators
    for (let i = 0; i < n; i++) {
      const w = y[i] > fit[i] ? low : 1 - low;
      blocks.push([w * y[i], w, 1]);
      while (blocks.length > 1 && blocks.at(-1)[0] / blocks.at(-1)[1] > blocks.at(-2)[0] / blocks.at(-2)[1]) { const b = blocks.pop(), a = blocks.at(-1); for (const k of [0, 1, 2]) a[k] += b[k]; }
    }
    fit = blocks.flatMap(([s, w, m]) => new Array(m).fill(s / w));
  }
  // Evened by a running mean, twice: it still falls.
  const r = Math.round(P.level.ease / ds / 2);
  for (let k = 0; k < 2; k++) {
    const sum = [0]; for (const v of fit) sum.push(sum.at(-1) + v);
    fit = fit.map((_, i) => { const m = Math.min(r, i, n - 1 - i); return (sum[i + m + 1] - sum[i - m]) / (2 * m + 1); });
  }
  return fit.map((v, i) => v - P.level.fall * i * ds);
}

/**
 * @param base (x, z) → the model's ground
 * @param half half the tile's side, m: at its edge the ground goes back to the model's, which the corridor's mesh meets
 * @returns { line: [{ x, z, y, fall }] (y the water's level), at(x, z) → { d, y } (d the distance from the line, Infinity beyond REACH),
 *   lift(x, z), face(x, z) (how far a cut bank stands bare), box, boxes, key }
 */
export function river(base, half) {
  const line = centreline(half, 200), n = line.length;
  const low = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
    p.nx = nx; p.nz = nz;
    return Math.min(...[-16, -8, 0, 8, 16].map((d) => base(p.x + nx * d, p.z + nz * d)));
  });
  falling(low, P.level.low, STEP).forEach((y, i) => { line[i].y = y; });
  line.forEach((p, i) => { const a = line[Math.max(0, i - 8)], b = line[Math.min(n - 1, i + 8)]; p.fall = (a.y - b.y) / ((Math.min(n - 1, i + 8) - Math.max(0, i - 8)) * STEP); });

  const cells = new Map(), key = (i, j) => (i + 4096) * 8192 + j + 4096;
  const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i + 1 < n; i++) {
    const a = line[i], b = line[i + 1];
    for (let u = Math.floor((Math.min(a.x, b.x) - REACH) / CELL); u <= Math.floor((Math.max(a.x, b.x) + REACH) / CELL); u++) for (let v = Math.floor((Math.min(a.z, b.z) - REACH) / CELL); v <= Math.floor((Math.max(a.z, b.z) + REACH) / CELL); v++) {
      const k = key(u, v); if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(i);
    }
    box.x0 = Math.min(box.x0, a.x - REACH); box.x1 = Math.max(box.x1, a.x + REACH); box.z0 = Math.min(box.z0, a.z - REACH); box.z1 = Math.max(box.z1, a.z + REACH);
  }
  const FAR = { d: Infinity, y: 0 };
  const at = (x, z) => {
    const list = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return FAR;
    let q = REACH * REACH, y = 0, d = Infinity;
    for (const i of list) {
      const a = line[i], b = line[i + 1], ex = b.x - a.x, ez = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))), dx = x - a.x - ex * t, dz = z - a.z - ez * t, e = dx * dx + dz * dz;
      if (e < q) { q = e; d = Math.sqrt(e); y = a.y + (b.y - a.y) * t; }
    }
    return d < REACH ? { d, y } : FAR;
  };
  /** The shaped ground at a distance d from the line, the water at y, over the model's h. */
  const shaped = (d, y, h) => {
    if (d < HALF) return y + (d < WET ? -C.depth * (1 - (d / WET) ** 2) : C.bar * smooth((d - WET) / (HALF - WET)));
    const e = d - HALF, top = y + C.bar + C.bank * e, foot = y + C.bar - C.fill * e;
    return Math.max(foot, Math.min(top, h));
  };
  const weight = (x, z, d) => smooth((half - Math.max(Math.abs(x), Math.abs(z)) - 5) / 180) * smooth((REACH - d) / 25);
  const lift = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const { d, y } = at(x, z);
    if (d === Infinity) return 0;
    const h = base(x, z);
    return weight(x, z, d) * (shaped(d, y, h) - h);
  };
  const face = (x, z) => { const { d } = at(x, z); return d < HALF - 2 || d === Infinity ? 0 : 0.85 * smooth((-lift(x, z) - 1.5) / 5); };
  /** The bed and its bars: gravel (weight, 0 .. 1), up to where the floods reach on the banks. */
  const bed = Object.assign((x, z) => { const { d } = at(x, z); return d === Infinity ? 0 : 1 - smooth((d - HALF - 0.5) / 3); }, { albedo: P.albedo.gravel });
  // Boxes of about 500 m along it, for what is sampled over the shaped ground only.
  const boxes = [];
  for (let i = 0; i < n; i += 80) { const s = line.slice(i, i + 82), X = s.map((p) => p.x), Z = s.map((p) => p.z); boxes.push({ x0: Math.min(...X) - REACH, x1: Math.max(...X) + REACH, z0: Math.min(...Z) - REACH, z1: Math.max(...Z) + REACH }); }
  const cut = line.map((p, i) => low[i] - p.y);
  console.log(`River: ${((n * STEP) / 1000).toFixed(1)} km, from ${line[0].y.toFixed(0)} to ${line.at(-1).y.toFixed(0)} m; the model's low points stand up to ${Math.max(...cut).toFixed(0)} m over it and ${Math.max(0, -Math.min(...cut)).toFixed(0)} m under it`);
  return { line, at, lift, face, bed, box, boxes, half, key: P };
}

/** How far (x, z) lies from the ground the river keeps free of trees, m (≤ 0 on it). */
export const riverClear = (R) => (x, z) => R.at(x, z).d - HALF - C.clear;

const entry = (key, label, evidence, source, ref, extra = {}) => ({ key: `river:${key}`, label, kind: 'part', evidence, source, ref, article: 'inca-trail', ...extra });
const WATER = entry('water', 'Río Urubamba', 'inferred', SOURCE, 'The course is OpenStreetMap\'s; the level is the falling line through the low points of the elevation model, the width a choice for May', { pattern: 'river' });
const BOULDER = entry('boulders', 'Boulders of the Urubamba', 'choice', undefined, 'Granite blocks fill the bed of the gorge; how many, their places and sizes are a choice', { kind: 'stone', pattern: 'boulder' });

/**
 * The river's water and boulders as parts.
 * @param R river()'s result
 * @param groundAt (x, z) → the finished ground
 * @param keepOut (x, z) → true where no boulder may lie (a bridge's ends)
 */
export function riverParts(R, { groundAt, keepOut = () => false }) {
  let seed = 104729;
  const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const inside = (p) => Math.max(Math.abs(p.x), Math.abs(p.z)) < R.half - 60;
  const L = R.line, B = P.boulders;

  // --- Boulders: rounded blocks, sunk a third, more of them at the edges and where the river falls fastest ---
  const stones = collector(), wakes = [];
  const [small, median, great] = B.size, ball = new THREE.IcosahedronGeometry(1, 1);
  const unit = (() => { // the ball's corners once each
    const p = ball.attributes.position.array, id = new Map(), V = [], T = [];
    for (let i = 0; i < p.length; i += 3) { const k = `${Math.round(p[i] * 1e4)},${Math.round(p[i + 1] * 1e4)},${Math.round(p[i + 2] * 1e4)}`; if (!id.has(k)) { id.set(k, V.length); V.push([p[i], p[i + 1], p[i + 2]]); } T.push(id.get(k)); }
    return { V, T };
  })();
  // (Beyond the stretch the roads follow, where nobody comes near it, one in five.)
  const [[x0, x1], [z0, z1]] = B.stretch, seen = (p) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1;
  const steep = (p) => smooth((p.fall - 0.012) / 0.04);
  for (let i = 0, due = 0; i + 1 < L.length; i++) {
    const p = L[i];
    if (!inside(p)) continue;
    for (due += STEP / ((B.each[0] + (B.each[1] - B.each[0]) * steep(p)) * (seen(p) ? 1 : 5)); due >= 1; due--) {
      const size = Math.min(great, small + (median - small) * Math.exp(0.85 * Math.sqrt(-2 * Math.log(1 - rand() * 0.9999)) * Math.cos(2 * Math.PI * rand()))) / 2;
      const side = rand() < 0.5 ? -1 : 1, v = side * (rand() < 0.62 ? WET + (HALF - WET + 1) * (rand() - 0.25) : WET * Math.sqrt(rand()));
      const s = STEP * rand(), ux = p.nz, uz = -p.nx, x = p.x + ux * s + p.nx * v, z = p.z + uz * s + p.nz * v;
      if (keepOut(x, z, size)) continue;
      const bed = groundAt(x, z), foot = Math.min(bed, R.at(x, z).y + 0.5), a = rand() * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
      const r = [size, size * (0.55 + 0.25 * rand()), size * (0.65 + 0.3 * rand())], o = [rand() * 50, rand() * 50, rand() * 50];
      const bump = (q) => 1 + B.round * (Math.sin(q[0] * 2.3 + o[0]) * Math.sin(q[1] * 2.9 + o[1]) + Math.sin(q[2] * 2.7 + o[2]) * Math.sin(q[0] * 3.7 + o[1]));
      const y0 = foot + r[1] * (0.25 + 0.3 * rand()), pos = [];
      for (const q of unit.V) { const k = bump(q), X = q[0] * r[0] * k, Z = q[2] * r[2] * k; pos.push(x + X * ca - Z * sa, y0 + q[1] * r[1] * k, z + X * sa + Z * ca); }
      const T = [];
      for (let t = 0; t < unit.T.length; t += 3) { const tri = [unit.T[t], unit.T[t + 1], unit.T[t + 2]]; if (tri.some((k) => pos[k * 3 + 1] > foot - 0.5)) T.push(...tri); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(T); g.computeVertexNormals();
      const shade = 0.8 + 0.3 * rand(), wet = R.at(x, z).y;
      // Dark to the splash line, pale above.
      stones.add(g, (X, Y) => { const k = shade * (0.42 + 0.58 * smooth((Y - wet - 0.15) / 0.5)); return P.albedo.boulder.map((c) => c * k); }, BOULDER);
      if (Math.abs(v) < WET && size > 0.8) wakes.push({ x, z, r: size, ux, uz });
    }
  }

  // --- The water: a ribbon, its rows across the line; how broken it is and which way it runs go with each corner ---
  const wake = new Map();
  for (const w of wakes) { const k = `${Math.floor(w.x / 16)},${Math.floor(w.z / 16)}`; if (!wake.has(k)) wake.set(k, []); wake.get(k).push(w); }
  const broken = (x, z, p) => {
    let k = 0.12 + 0.62 * steep(p);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const w of wake.get(`${Math.floor(x / 16) + i},${Math.floor(z / 16) + j}`) ?? []) {
      const dx = x - w.x, dz = z - w.z, s = dx * w.ux + dz * w.uz, v = Math.abs(dx * w.uz - dz * w.ux);
      const e = s < 0 ? Math.hypot(s, v) / (w.r * 1.5) : Math.hypot(s / 4.5, v) / (w.r * 1.3);
      k = Math.max(k, 1 - 0.6 * e);
    }
    return Math.min(1, k);
  };
  const ACROSS = 10, EDGE = WET + 2, pos = [], nor = [], alb = [], fac = [], idx = [], u16 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535);
  let row = -1;
  for (let i = 0; i < L.length; i++) {
    const p = L[i];
    if (!inside(p)) { row = -1; continue; }
    const base = pos.length / 3;
    for (let k = 0; k <= ACROSS; k++) {
      const v = EDGE * ((2 * k) / ACROSS - 1), x = p.x + p.nx * v, z = p.z + p.nz * v;
      pos.push(x, p.y, z); nor.push(0, 1, 0); alb.push(...P.albedo.water);
      fac.push(u16(p.nz * 0.5 + 0.5), u16(-p.nx * 0.5 + 0.5), u16(broken(x, z, p)), 0);
    }
    if (row >= 0) for (let k = 0; k < ACROSS; k++) idx.push(row + k, base + k, row + k + 1, row + k + 1, base + k, base + k + 1);
    row = base;
  }
  // Every triangle faces up, whichever way the line runs.
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map((k) => [pos[k * 3], pos[k * 3 + 2]]); if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const built = stones.build();
  console.log(`River: ${idx.length / 3} triangles of water, ${built.geometry.index.count / 3} of boulders`);
  return [
    { name: 'river-water', label: NAME, article: 'inca-trail', evidence: 'inferred', geometry: g, albedo: new Float32Array(alb), facing: Uint16Array.from(fac), features: { keys: [null, WATER], ids: new Uint16Array(pos.length / 3).fill(1) },
      surface: 'stone', collide: false, footprint: 0.5, bias: 0.05, sky: 0.5 },
    { name: 'river-boulders', label: 'Boulders of the Urubamba', article: 'inca-trail', evidence: 'inferred', ...built, surface: 'stone', collide: 'solid', footprint: 0.2, bias: 0.05, sky: 0.25 },
  ];
}

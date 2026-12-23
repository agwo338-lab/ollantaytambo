// Building in progress on Machu Picchu's western side (places
// data/sites/machu-picchu/works.json; measures and evidence
// MP_TRAPPINGS.works): blocks roughed out in the quarry, propped for work,
// with their spalls, hammerstones and levers; an earth ramp through the gap
// of a retaining wall that is still going up; the stone-cutters' huts.
import { existsSync, readFileSync } from 'node:fs';
import { SITE_DATA } from '../../../src/shared/config.js';
import { LANDCOVER, MP_TERRACES, TERRAIN, values } from '../../../src/shared/params/index.js';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import { cord, fieldstone, log } from '../llaqta/fixtures.mjs';
import { shelter } from '../llaqta/shelter.mjs';
import { heap } from '../llaqta/strands.mjs';
import { mix3, noise, scale3 } from '../terraces.mjs';
import { collector } from './temple.mjs';
import * as THREE from 'three';

const FILE = `${SITE_DATA}/works.json`;
const V = values(MP_TRAPPINGS), W = V.works, GRANITE = values(MP_TERRACES).albedo.granite, ROCK = values(TERRAIN).cover.rockGranite;
const TROD = scale3(values(LANDCOVER).albedo.bareSoil, values(MP_TERRACES).cover.ways[3]);
const EARTH = [0.17, 0.135, 0.095], RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const entry = (key, label, evidence, ref, extra = {}) => ({ key: `works:${key}`, label, kind: 'part', evidence, source: 'astete2020', ref, ...extra });

/**
 * A block in work: a squared stone, its base at y, one end of it (`rough`, 0 to 1) still broken by the flakes struck
 * off it. Returns its geometry and the colour of each of its faces: `crust` the boulder's old skin, `fresh` a scar.
 */
function hewn({ x, y, z, turn, size: [a, h, b], rough, rand, crust, fresh }) {
  const planes = [], H = [a / 2, h / 2, b / 2], old = scale3(crust, 0.95), scar = () => scale3(mix3(fresh, crust, 0.3 * rand()), 0.85 + 0.25 * rand());
  for (let k = 0; k < 3; k++) for (const g of [1, -1]) { const n = [0, 0, 0].map(() => 0.05 * (rand() - 0.5) * (0.4 + rough)); n[k] = g; planes.push([n, H[k], rough > 0.5 && k === 0 && g > 0 ? old : scar()]); }
  // Arrises struck off all round, corners more, and at the raw end great scars.
  for (let i = 0; i < 8 + 12 * rough; i++) {
    const raw = i >= 8, n = [raw ? 0.5 + 0.5 * rand() : i & 1 ? 1 : -1, (i & 2 ? 1 : -1) * (raw ? 0.9 * rand() : 1), (i & 4 ? 1 : -1) * (raw ? 0.9 * rand() : 1)];
    const reach = Math.abs(n[0]) * H[0] + Math.abs(n[1]) * H[1] + Math.abs(n[2]) * H[2];
    planes.push([n, reach * (raw ? 0.76 + 0.17 * rand() : 0.9 + 0.06 * rand()), raw && rand() < 0.35 ? old : scar()]);
  }
  for (const [k, m] of [[0, 1], [0, 2], [1, 2]]) for (const g of [1, -1]) for (const f of [1, -1]) { const n = [0, 0, 0]; n[k] = g; n[m] = f * (0.8 + 0.4 * rand()); planes.push([n, H[k] + Math.abs(n[m]) * H[m] - (0.02 + 0.03 * rand()) * (1 + rough), scar()]); }
  return chunk(planes, { at: [x, y + h / 2, z], turn, cell: 0.13, wear: 0.006 + 0.012 * rough });
}

/** A field stone broken to lie in a wall: half sizes [along, up, across] about p. */
function broken(p, [a, h, b], turn, rand, colour) {
  const planes = [];
  for (let k = 0; k < 3; k++) for (const g of [1, -1]) { const n = [0, 0, 0].map(() => 0.16 * (rand() - 0.5)); n[k] = g; planes.push([n, [a, h, b][k], scale3(colour, 0.93 + 0.14 * rand())]); }
  for (let i = 0; i < 9; i++) { const n = [0, 1, 2].map(() => 2 * rand() - 1), r = Math.abs(n[0]) * a + Math.abs(n[1]) * h + Math.abs(n[2]) * b; planes.push([n, r * (0.74 + 0.16 * rand()), scale3(colour, 0.93 + 0.14 * rand())]); }
  return chunk(planes, { at: p, turn, cell: 0.3, wear: 0.008 });
}

/** The convex body inside planes [normal, distance, colour], turned about the upright and set at `at`, its faces cut to `cell` and roughened by `wear`. */
function chunk(planes, { at: [x, y, z], turn, cell, wear }) {
  const N = planes.map(([n, d]) => { const l = Math.hypot(...n); return [n[0] / l, n[1] / l, n[2] / l, d / l]; }), c = Math.cos(turn), s = Math.sin(turn), pos = [], nor = [], col = [], idx = [];
  const put = (p) => { // (the roughening depends on the place alone, so that neighbouring faces stay joined)
    const q = [0, 1, 2].map((k) => p[k] + wear * 2 * (noise(p[(k + 1) % 3] * 7 + x * 3 + k * 9, p[(k + 2) % 3] * 7 + p[k] * 5 + z, 101) - 0.5));
    return [x + q[0] * c - q[2] * s, y + q[1], z + q[0] * s + q[2] * c];
  };
  N.forEach(([nx, ny, nz, d], i) => {
    // The face: a great square on the plane, cut by every other plane.
    const n = [nx, ny, nz], u0 = Math.abs(ny) < 0.8 ? [0, 1, 0] : [1, 0, 0], u = [n[1] * u0[2] - n[2] * u0[1], n[2] * u0[0] - n[0] * u0[2], n[0] * u0[1] - n[1] * u0[0]], ul = Math.hypot(...u), U = u.map((v) => v / ul), W2 = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]];
    let ring = [[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([p, q]) => [0, 1, 2].map((k) => n[k] * d + U[k] * p + W2[k] * q));
    N.forEach(([a, b, e, f], j) => {
      if (j === i || !ring.length) return;
      const g = ring.map((p) => a * p[0] + b * p[1] + e * p[2] - f), out = [];
      ring.forEach((p, k) => { const m = (k + 1) % ring.length; if (g[k] <= 0) out.push(p); if ((g[k] < 0) !== (g[m] < 0) && g[k] !== g[m]) { const t = g[k] / (g[k] - g[m]); out.push(p.map((v, r) => v + (ring[m][r] - v) * t)); } });
      ring = out;
    });
    if (ring.length < 3) return;
    const mid = [0, 1, 2].map((k) => ring.reduce((t, p) => t + p[k], 0) / ring.length), wn = [n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c], vert = (p) => { pos.push(...put(p)); nor.push(...wn); col.push(...planes[i][2]); return pos.length / 3 - 1; };
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length];
      if (Math.hypot(...p.map((v, r) => v - q[r])) < 1e-4) return;
      // (Edges are cut by their own length alone, so that both faces cut them alike; within, rings towards the middle.)
      const e = Math.max(1, Math.ceil(Math.hypot(...p.map((v, r) => v - q[r])) / cell)), R = Math.max(1, Math.ceil(Math.hypot(...p.map((v, r) => v - mid[r])) / cell / 1.6));
      let prev = null;
      for (let r = 0; r < R; r++) { const row = Array.from({ length: e + 1 }, (_, m) => vert([0, 1, 2].map((w) => { const v = p[w] + (q[w] - p[w]) * m / e; return v + (mid[w] - v) * r / R; }))); if (prev) for (let m = 0; m < e; m++) idx.push(prev[m], prev[m + 1], row[m + 1], prev[m], row[m + 1], row[m]); prev = row; }
      const o = vert(mid); for (let m = 0; m < e; m++) idx.push(prev[m], prev[m + 1], o);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  let k = 0;
  return [g, () => col.slice(3 * k, 3 * ++k)];
}

/**
 * @param o.llaqta the built terraces (./llaqta.mjs)
 * @returns parts
 */
export function llaqtaWorks({ llaqta }) {
  if (!existsSync(FILE)) return [];
  const D = JSON.parse(readFileSync(FILE, 'utf8')), { groundAt } = llaqta, rand = random(1912), stone = collector(), soil = collector(), wood = collector();
  const BLOCK = entry('blocks', 'Block in work', 'inferred', 'Pp. 316–321: blocks left in the quarry in the course of being cut and roughed out by blows; their number and places here are a choice', { pattern: 'dressed' });
  const READY = entry('ready', 'Squared block, ready to be moved', 'inferred', 'Pp. 316–321: the stages from quarry to wall can be followed on the ground; its place is a choice', { pattern: 'dressed' });
  const SPALL = entry('spalls', 'Spalls struck off in dressing', 'inferred', 'Stone-working debris was found with the workshops; its places are a choice', { pattern: 'boulder' });
  const HAMMER = entry('hammers', 'Hammerstones', 'inferred', 'The blocks were cut by direct percussion (pp. 316–321), as with cobbles of harder stone at Ollantaytambo and Cusco');
  const RAMP = entry('ramp', 'Ramp for bringing up blocks', 'inferred', 'Pp. 316–321: the last western retaining walls were still being built, with inclined planes for moving blocks; the place of this one is the gap the scan shows in the wall');
  const WALL = entry('unfinished', 'Retaining wall under construction', 'inferred', 'Pp. 316–321: the last western retaining walls remained in the course of construction; how far this one had got is a choice', { pattern: 'boulder' });
  const STOCK = entry('stock', 'Stones brought up for the wall', 'choice', 'Fieldstone sorted beside the work', { pattern: 'boulder' });
  const LEVER = entry('levers', 'Levers and rollers', 'inferred', 'No timber survives; Bingham supposed poles as levers and round logs under the blocks (Lost City of the Incas)');
  const ROPE = entry('ropes', 'Hauling rope', 'choice', 'Blocks were hauled with ropes; nothing of them survives here');
  const HUT = entry('huts', "Stone-cutters' hut", 'inferred', "Pp. 193, 204: rustic semicircular lodgings of the stone-cutters beside the quarry; poles and thatch, their number and their places are inferred or chosen");

  const tone = (base, lo, hi) => { const k = lerp(lo, hi, rand()), w = 0.04 * (rand() - 0.5); return [base[0] * (k + w), base[1] * k, base[2] * (k - w)]; };
  const pole = (a, b, r, key, k = 1) => { const g = log(a, b, r, { seed: 100 * rand(), bend: 0.02 }), q = 40 * rand(); wood.add(g.bark, (x, y, z) => scale3(V.wood, k * (0.75 + 0.5 * noise((x + z) * 11 + q, y * 2, 92))), key); wood.add(g.ends, scale3(V.wood, 1.3 * k), key); };
  const flat = (x, z, dir, l, r) => { const c = Math.cos(dir) * l / 2, s = Math.sin(dir) * l / 2; return [[x - c, groundAt(x - c, z - s) + r, z - s], [x + c, groundAt(x + c, z + s) + r, z + s]]; };

  // --- The ramp ------------------------------------------------------------------------------------------------------
  const rampY = (() => {
    if (!D.ramp) return () => -Infinity;
    const [fx, fz] = D.ramp.foot, [hx, hz] = D.ramp.head, L = Math.hypot(hx - fx, hz - fz), dir = Math.atan2(hz - fz, hx - fx), c = Math.cos(dir), s = Math.sin(dir), [width, side] = W.ramp;
    const y0 = groundAt(fx, fz) - 0.02, y1 = groundAt(hx, hz) + 0.05;
    const top = (u, v) => lerp(y0, y1, Math.max(0, Math.min(1, u / L))) - Math.max(0, Math.abs(v) - width / 2) * side - 0.05 * Math.cos(Math.min(1, Math.abs(v) / (width / 2)) * Math.PI) * -0.5;
    const at = (x, z) => { const u = (x - fx) * c + (z - fz) * s, v = -(x - fx) * s + (z - fz) * c; return u < -0.2 || u > L + 0.4 ? -Infinity : top(u, v) + 0.07 * (noise(x * 2.1, z * 2.1, 93) - 0.5); };
    const g = heap({ at: [(fx + hx) / 2, (fz + hz) / 2], a: L / 2 + 0.3, b: width / 2 + 1.9, dir, step: 0.16, groundAt, h: (u, v, x, z) => at(x, z) - groundAt(x, z) });
    soil.add(g, (x, y, z) => { const t = noise(x * 0.9, z * 0.9, 94), f = noise(x * 6, z * 6, 95); return scale3(mix3(EARTH, scale3(ROCK, 0.8), 0.25 + 0.3 * f), 0.85 + 0.35 * t); }, RAMP);
    console.log(`llaqta works: ramp ${L.toFixed(1)} m, ${y0.toFixed(1)} to ${y1.toFixed(1)} m; over the ground ${[0.1, 0.3, 0.5, 0.7, 0.9].map((t) => { const x = lerp(fx, hx, t), z = lerp(fz, hz, t); return (at(x, z) - groundAt(x, z)).toFixed(2); }).join(', ')}`);
    // Rubble that holds its sides, and lies in it.
    for (let i = 0; i < 230; i++) {
      const edge = i < 150, u = L * rand(), v = edge ? (rand() < 0.5 ? -1 : 1) * (width / 2 + 0.1 + 0.95 * rand()) : (width - 0.3) * (rand() - 0.5), x = fx + c * u - s * v, z = fz + s * u + c * v, y = Math.max(at(x, z), groundAt(x, z));
      if (edge && at(x, z) < groundAt(x, z) + 0.04 && rand() < 0.75) continue;
      const l = edge ? lerp(0.14, 0.42, rand() ** 1.6) : lerp(0.05, 0.13, rand());
      stone.add(fieldstone([x, y + l * (edge ? 0.1 : -0.02), z], [l / 2, l * 0.32, l * 0.4], dir + (rand() - 0.5) * 1.4, rand, l > 0.25 ? 2 : 1), tone(mix3(GRANITE, ROCK, 0.5), 0.7, 1.05), RAMP);
    }
    return at;
  })();
  const onGround = (x, z) => Math.max(groundAt(x, z), rampY(x, z));

  // --- The wall's two ends, in courses that stop short one above another ------------------------------------------------
  for (const e of D.ends ?? []) {
    const l = Math.hypot(e.to[0] - e.at[0], e.to[1] - e.at[1]), dir = Math.atan2(e.to[1] - e.at[1], e.to[0] - e.at[0]), c = Math.cos(dir), s = Math.sin(dir), low = Math.min(groundAt(e.at[0] - 0.5, e.at[1]), groundAt(e.to[0] - 0.5, e.to[1]));
    for (let y = low - 0.1, k = 0; y < low + e.top; k++) {
      const h = 0.24 + 0.14 * rand(), reach = l * (1 - ((y - low) / e.top) ** 0.8) + 0.12;
      for (const face of [-0.2, 0.2]) for (let u = -0.35 - 0.2 * rand(); u < reach;) {
        const n = 0.26 + 0.3 * rand();
        stone.add(...broken([e.at[0] + c * (u + n / 2) - s * face, y + h / 2, e.at[1] + s * (u + n / 2) + c * face], [n / 2 + 0.01, h / 2 + 0.012, 0.21 + 0.03 * rand()], dir + 0.07 * (rand() - 0.5), rand, tone(GRANITE, 0.75, 1.08)), WALL);
        u += n;
      }
      y += h;
    }
  }

  // --- Blocks ------------------------------------------------------------------------------------------------------------
  D.blocks.forEach((b) => {
    const [x, z] = b.at, turn = b.turn * RAD, [lo, hi] = W.block, size = lo.map((v, k) => lerp(v, hi[k], b.size) * (0.94 + 0.12 * rand())), c = Math.cos(turn), s = Math.sin(turn), key = b.state === 'work' ? BLOCK : READY;
    const corner = (u, v) => [x + c * u * size[0] - s * v * size[2], z + s * u * size[0] + c * v * size[2]], feet = [[-0.32, -0.3], [0.32, -0.3], [0.3, 0.3], [-0.32, 0.3]].map(([u, v]) => corner(u, v));
    const rest = Math.max(...feet.map(([X, Z]) => onGround(X, Z)));
    let lift = 0.02;
    if (b.state === 'work') { // on small stones, so that its edges can be struck
      lift = 0.13;
      for (const [X, Z] of feet) { const y = onGround(X, Z), h = rest + lift - y + 0.04; stone.add(fieldstone([X, y + h / 2 - 0.02, Z], [0.13 + 0.05 * rand(), h / 2 + 0.02, 0.1 + 0.04 * rand()], 6.28 * rand(), rand, 2), tone(ROCK, 0.8, 1.1), key); }
    } else if (b.state === 'hauled') { // on rollers
      const [, , rl, rd] = W.lever; lift = rd;
      for (const u of [-0.36, -0.02, 0.33, 0.8]) { const [X, Z] = corner(u, 0), g = turn + Math.PI / 2 + 0.12 * (rand() - 0.5), dx = Math.cos(g) * rl / 2, dz = Math.sin(g) * rl / 2; pole([X - dx, (u > 0.5 ? onGround(X, Z) : rest) + rd / 2, Z - dz], [X + dx, (u > 0.5 ? onGround(X, Z) : rest) + rd / 2, Z + dz], [rd / 2, rd / 2 * 0.92], LEVER); }
      // The rope laid round it and out ahead.
      const r = W.rope / 2, y = rest + lift + size[1] * 0.45, u = 0.52, v = 0.54, loop = [[1.6, 0.12], [u, v], [-u, v], [-u, -v], [u, -v], [1.6, -0.05]].map(([U, Q]) => { const [X, Z] = corner(U, Q); return [X, U > 1 ? onGround(X, Z) + r : y, Z]; });
      const tail = Array.from({ length: 9 }, (_, k) => { const [X, Z] = corner(1.6 + 0.35 * k, 0.1 * Math.sin(k * 1.1)); return [X, onGround(X, Z) + r, Z]; });
      wood.add(cord([...loop, ...tail], r, 5), scale3([0.3, 0.24, 0.14], 0.9), ROPE);
    }
    stone.add(...hewn({ x, y: rest + lift, z, turn, size, rough: b.state === 'work' ? 1 : 0.15, rand, crust: ROCK, fresh: mix3(W.fresh, GRANITE, 0.3) }), key);
  });

  for (const p of D.spalls) {
    soil.add(heap({ at: p.at, a: p.r * 1.3, b: p.r * 1.3, step: 0.11, groundAt, h: (u, v, x, z) => 0.13 * p.r * (1 - (Math.hypot(u, v) / p.r) ** 1.3) + 0.07 * (noise(x * 8, z * 8, 97) - 0.5) }), (x, y, z) => { const q = Math.hypot(x - p.at[0], z - p.at[1]) / p.r + 0.3 * (noise(x * 3, z * 3, 100) - 0.5); return mix3(scale3(mix3(W.fresh, EARTH, 0.65 + 0.35 * noise(x * 13, z * 13, 98)), 0.8 + 0.3 * noise(x * 25, z * 25, 99)), TROD, Math.min(1, Math.max(0, (q - 0.35) / 0.5))); }, SPALL); // (its rim takes the colour of the trodden earth round it: ../llaqta/ways.mjs)
    for (let i = 0; i < 260 * p.r; i++) {
      const a = 6.283 * rand(), d = p.r * 1.7 * Math.sqrt(rand()) * (0.35 + 0.65 * rand()), x = p.at[0] + d * Math.cos(a), z = p.at[1] + d * Math.sin(a), l = lerp(...W.spall, rand() ** 2);
      stone.add(fieldstone([x, groundAt(x, z) + Math.max(0, 0.13 * p.r * (1 - (d / p.r) ** 1.3)) + l * 0.12, z], [l / 2, l * 0.16, l * 0.36], 6.283 * rand(), rand, 1), tone(W.fresh, 0.75, 1.1), SPALL);
    }
  }
  for (const q of D.stock) for (let i = 0; i < q.count; i++) {
    const a = 2.4 * i, d = q.r * Math.sqrt(i / q.count), x = q.at[0] + d * Math.cos(a), z = q.at[1] + d * Math.sin(a), l = lerp(0.22, 0.5, rand()), up = i < q.count * 0.25 ? 0.24 : 0;
    stone.add(...broken([x, onGround(x, z) + l * 0.24 + up, z], [l / 2, l * 0.3, l * 0.36], 6.283 * rand(), rand, tone(GRANITE, 0.72, 1.05)), STOCK);
  }
  for (const q of D.levers) for (let i = 0; i < q.n; i++) {
    const [l, d] = W.lever, g = q.turn * RAD + 0.25 * (rand() - 0.5), n = (i - (q.n - 1) / 2) * 0.17, x = q.at[0] - Math.sin(g) * n, z = q.at[1] + Math.cos(g) * n, [a, b] = flat(x, z, g, l * lerp(0.85, 1.15, rand()), d / 2);
    pole(a, b, [d / 2, d * 0.38], LEVER, 0.95);
  }
  for (const q of D.hammers) for (let i = 0; i < q.n; i++) {
    const a = 2.4 * i, d = 0.17 * Math.sqrt(i) + 0.05, x = q.at[0] + d * Math.cos(a) * 1.6, z = q.at[1] + d * Math.sin(a) * 1.6, r = lerp(0.045, 0.11, rand());
    stone.add(fieldstone([x, groundAt(x, z) + r * 0.7, z], [r * 1.15, r * 0.85, r], 6.28 * rand(), rand, 2), scale3([0.105, 0.1, 0.098], 0.8 + 0.5 * rand()), HAMMER);
  }
  for (const q of D.ropes) {
    const r = W.rope / 2, pts = [];
    for (let i = 0; i <= 78; i++) { const a = i * 0.5, R = 0.2 + 0.05 * Math.sin(i * 0.37) + 0.03 * (i % 13) / 13, x = q.at[0] + R * Math.cos(a), z = q.at[1] + R * Math.sin(a); pts.push([x, groundAt(x, z) + r + 0.028 * (a / 6.283), z]); }
    wood.add(cord(pts, r, 4), [0.27, 0.215, 0.125], ROPE);
  }
  for (const h of D.huts) {
    const g = shelter({ at: h.at, open: h.open * RAD, size: W.hut, groundAt, rand });
    for (const q of g.poles) { wood.add(q.bark, scale3(V.wood, 0.85), HUT); wood.add(q.ends, scale3(V.wood, 1.2), HUT); }
    for (const [q, k] of [[g.thatch, 0.62], [g.tufts, 0.75], [g.floor, 0.5]]) wood.add(q, (x, y, z) => scale3([0.225, 0.185, 0.12], k * (0.7 + 0.75 * noise((x - z) * 17, y * 2.5 + (x + z) * 3, 100))), HUT);
  }
  const common = { article: 'machu-picchu', evidence: 'inferred', bias: 0.01 };
  return [
    { name: 'llaqta-works', label: 'Stone-cutting in the quarry', ...common, ...stone.build(), surface: 'stone', collide: 'solid', footprint: 0.04, sky: 1 / 3 },
    { name: 'llaqta-works-earth', label: 'Ramp and heaps of the works', ...common, ...soil.build(), surface: 'earth', collide: 'ground', footprint: 0.06, sky: 1 / 2 },
    { name: 'llaqta-works-wood', label: 'Timber, rope and huts of the works', ...common, ...wood.build(), collide: false, footprint: 0.04, sky: 1 / 4, step: [0.002, 0.002, 0.002] },
  ];
}

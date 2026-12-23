// Building in progress on Machu Picchu's western side (places
// data/sites/machu-picchu/works.json; measures and evidence
// MP_TRAPPINGS.works): blocks roughed out in the quarry, propped for work,
// with their spalls, hammerstones and levers; an earth ramp through the gap
// of a retaining wall that is still going up; the stone-cutters' huts.
import { existsSync, readFileSync } from 'node:fs';
import { SITE_DATA } from '../../../src/shared/config.js';
import { MP_TERRACES, TERRAIN, values } from '../../../src/shared/params/index.js';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import { cord, fieldstone, log } from '../llaqta/fixtures.mjs';
import { shelter } from '../llaqta/shelter.mjs';
import { heap } from '../llaqta/strands.mjs';
import { rockMesh, smax, weathered } from '../rock.mjs';
import { mix3, noise, scale3, smooth } from '../terraces.mjs';
import { collector } from './temple.mjs';

const FILE = `${SITE_DATA}/works.json`;
const V = values(MP_TRAPPINGS), W = V.works, GRANITE = values(MP_TERRACES).albedo.granite, ROCK = values(TERRAIN).cover.rockGranite;
const EARTH = [0.17, 0.135, 0.095], RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const entry = (key, label, evidence, ref, extra = {}) => ({ key: `works:${key}`, label, kind: 'part', evidence, source: 'astete2020', ref, ...extra });

/** A block in work: a squared stone, `rough` how far its faces still are from flat; its base at y. */
function hewn({ x, y, z, turn, size: [a, h, b], rough, seed }) {
  const c = Math.cos(turn), s = Math.sin(turn), coarse = weathered(0.05 * rough, seed), pits = weathered(0.012 + 0.012 * rough, seed + 3), R = Math.hypot(a, b) / 2 + 0.12;
  const field = (X, Y, Z) => {
    const u = (X - x) * c + (Z - z) * s, v = -(X - x) * s + (Z - z) * c, w = Y - y - h / 2;
    // (Its lee end is still the boulder's: the squaring goes from one end to the other.)
    const raw = rough * smooth((u / a + 0.1) / 0.5), r = 0.03 + 0.09 * raw;
    const d = smax(smax(Math.abs(u) - a / 2 + 0.06 * raw * Math.abs(v / b), Math.abs(v) - b / 2 + 0.12 * raw * (u / a), r), Math.abs(w) - h / 2 + 0.1 * raw * Math.max(0, w / h), r);
    return d + (0.35 + 1.4 * raw) * coarse(X, Y, Z) + pits(X * 3, Y * 3, Z * 3);
  };
  return rockMesh({ box: { x0: x - R, x1: x + R, z0: z - R, z1: z + R, y0: y - 0.1, y1: y + h + 0.12 }, cell: Math.max(0.05, 0.055 * Math.cbrt(a * h * b / 0.2)), field });
}

/**
 * @param o.llaqta the built terraces (./llaqta.mjs)
 * @returns parts
 */
export function llaqtaWorks({ llaqta }) {
  if (!existsSync(FILE)) return [];
  const D = JSON.parse(readFileSync(FILE, 'utf8')), { groundAt } = llaqta, rand = random(1912), stone = collector(), soil = collector(), wood = collector();
  const BLOCK = entry('blocks', 'Block in work', 'inferred', 'Pp. 316–321: blocks left in the quarry in the course of being cut and roughed out by blows; their number and places here are a choice', { pattern: 'pecked' });
  const READY = entry('ready', 'Squared block, ready to be moved', 'inferred', 'Pp. 316–321: the stages from quarry to wall can be followed on the ground; its place is a choice', { pattern: 'pecked' });
  const SPALL = entry('spalls', 'Spalls struck off in dressing', 'inferred', 'Stone-working debris was found with the workshops; its places are a choice', { pattern: 'boulder' });
  const HAMMER = entry('hammers', 'Hammerstones', 'inferred', 'The blocks were cut by direct percussion (pp. 316–321), as with cobbles of harder stone at Ollantaytambo and Cusco');
  const RAMP = entry('ramp', 'Ramp for bringing up blocks', 'inferred', 'Pp. 316–321: the last western retaining walls were still being built, with inclined planes for moving blocks; the place of this one is the gap the scan shows in the wall');
  const WALL = entry('unfinished', 'Retaining wall under construction', 'inferred', 'Pp. 316–321: the last western retaining walls remained in the course of construction; how far this one had got is a choice', { pattern: 'boulder' });
  const STOCK = entry('stock', 'Stones brought up for the wall', 'choice', 'Fieldstone sorted beside the work', { pattern: 'boulder' });
  const LEVER = entry('levers', 'Levers and rollers', 'inferred', 'No timber survives; Bingham supposed poles as levers and round logs under the blocks (Lost City of the Incas)');
  const ROPE = entry('ropes', 'Hauling rope', 'choice', 'Blocks were hauled with ropes; nothing of them survives here');
  const HUT = entry('huts', "Stone-cutters' hut", 'inferred', "Pp. 193, 204: rustic semicircular lodgings of the stone-cutters beside the quarry; poles and thatch, their number and their places are inferred or chosen");

  const tone = (base, lo, hi) => { const k = lerp(lo, hi, rand()), w = 0.04 * (rand() - 0.5); return [base[0] * (k + w), base[1] * k, base[2] * (k - w)]; };
  const paleAt = (seed) => (x, y, z) => mix3(scale3(ROCK, 1), W.fresh, smooth((noise((x + z) * 1.9 + seed, y * 2.2 - x, 91) - 0.3) / 0.35) * 0.85);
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
        stone.add(fieldstone([e.at[0] + c * (u + n / 2) - s * face, y + h / 2, e.at[1] + s * (u + n / 2) + c * face], [n / 2 + 0.012, h / 2 + 0.015, 0.2 + 0.04 * rand()], dir + 0.1 * (rand() - 0.5), rand, 2), tone(GRANITE, 0.78, 1.08), WALL);
        u += n;
      }
      y += h;
    }
  }

  // --- Blocks ------------------------------------------------------------------------------------------------------------
  D.blocks.forEach((b, i) => {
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
    stone.add(hewn({ x, y: rest + lift, z, turn, size, rough: b.state === 'work' ? 1 : 0.25, seed: 40 + 7 * i }), b.state === 'work' ? paleAt(i * 3.1) : mixTone(W.fresh, GRANITE, i), key);
  });
  function mixTone(a, b, i) { const t = 0.35 + 0.4 * ((i * 0.37) % 1); return (x, y, z) => scale3(mix3(a, b, t), 0.9 + 0.16 * noise(x * 3 + y, z * 3, 96)); }

  for (const p of D.spalls) {
    soil.add(heap({ at: p.at, a: p.r * 1.3, b: p.r * 1.3, step: 0.11, groundAt, h: (u, v, x, z) => 0.24 * p.r * (1 - (Math.hypot(u, v) / p.r) ** 1.3) + 0.07 * (noise(x * 8, z * 8, 97) - 0.5) }), (x, y, z) => scale3(mix3(W.fresh, EARTH, 0.3 + 0.3 * noise(x * 13, z * 13, 98)), 0.8 + 0.3 * noise(x * 25, z * 25, 99)), SPALL);
    for (let i = 0; i < 130 * p.r; i++) {
      const a = 6.283 * rand(), d = p.r * 1.7 * Math.sqrt(rand()) * (0.35 + 0.65 * rand()), x = p.at[0] + d * Math.cos(a), z = p.at[1] + d * Math.sin(a), l = lerp(...W.spall, rand() ** 2);
      stone.add(fieldstone([x, groundAt(x, z) + Math.max(0, 0.24 * p.r * (1 - (d / p.r) ** 1.3)) + l * 0.12, z], [l / 2, l * 0.16, l * 0.36], 6.283 * rand(), rand, 1), tone(W.fresh, 0.75, 1.1), SPALL);
    }
  }
  for (const q of D.stock) for (let i = 0; i < q.count; i++) {
    const a = 2.4 * i, d = q.r * Math.sqrt(i / q.count), x = q.at[0] + d * Math.cos(a), z = q.at[1] + d * Math.sin(a), l = lerp(0.22, 0.5, rand()), up = i < q.count * 0.25 ? 0.24 : 0;
    stone.add(fieldstone([x, onGround(x, z) + l * 0.24 + up, z], [l / 2, l * 0.3, l * 0.36], 6.283 * rand(), rand, 2), tone(GRANITE, 0.75, 1.05), STOCK);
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
    for (const [q, k] of [[g.thatch, 0.62], [g.tufts, 0.75], [g.floor, 0.8]]) wood.add(q, (x, y, z) => scale3([0.33, 0.27, 0.165], k * (0.6 + 0.75 * noise((x - z) * 17, y * 2.5 + (x + z) * 3, 100))), HUT);
  }
  const common = { article: 'machu-picchu', evidence: 'inferred', bias: 0.01 };
  return [
    { name: 'llaqta-works', label: 'Stone-cutting in the quarry', ...common, ...stone.build(), surface: 'stone', collide: 'solid', footprint: 0.04, sky: 1 / 3 },
    { name: 'llaqta-works-earth', label: 'Ramp and heaps of the works', ...common, ...soil.build(), surface: 'earth', collide: 'ground', footprint: 0.06, sky: 1 / 2 },
    { name: 'llaqta-works-wood', label: 'Timber, rope and huts of the works', ...common, ...wood.build(), collide: false, footprint: 0.04, sky: 1 / 4, step: [0.002, 0.002, 0.002] },
  ];
}

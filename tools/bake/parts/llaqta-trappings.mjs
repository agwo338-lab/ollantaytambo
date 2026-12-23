// What stood out of doors in Machu Picchu's llaqta and has gone
// (data/sites/machu-picchu/trappings.json; measures and evidence in
// src/shared/params/sites/machu-picchu/trappings.js;
// research/machu-picchu/2026-12-22-lost-trappings.md): the standing stone of
// the Main Plaza in its rustic enclosure, the leaf, bars, ring stone and
// bar-holds of the main gate, the bars beside the compounds' entrances and
// the sticks across the doorways of houses whose people are out. The roofs'
// ties are the houses' (../llaqta/gables.mjs).

import { existsSync, readFileSync } from 'node:fs';
import { SITE_DATA } from '../../../src/shared/config.js';
import { MP_BUILDINGS, MP_TERRACES, TERRAIN, TOWN, values } from '../../../src/shared/params/index.js';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import { cord, cylinder, fieldstone, log, piercedSlab, turns } from '../llaqta/fixtures.mjs';
import { rockMesh, smax, weathered } from '../rock.mjs';
import { mix3, noise, scale3, smooth } from '../terraces.mjs';
import { collector } from './temple.mjs';

const FILE = `${SITE_DATA}/trappings.json`;
const T = values(MP_TRAPPINGS), B = values(MP_BUILDINGS);
const GRANITE = values(MP_TERRACES).albedo.granite, ROCK = values(TERRAIN).cover.rockGranite;
const { thatch: [CORD] } = values(TOWN).albedo, WOOD = T.wood;
const ARTICLE = 'machu-picchu';
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
const random = (seed) => { let a = Math.floor(seed * 4294967296) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const entry = (key, label, evidence, source, ref, extra = {}) => ({ key: `trapping:${key}`, label, kind: 'part', evidence, source, ref, ...extra });

/** The standing stone: a slab on end, broad side across `axis`, narrowing upwards, its head falling to one side as in the photograph of 1961. */
function monolith({ at: [x0, z0], axis: [ux, uz] }, y0, [h, foot, head, thick]) {
  const grain = weathered(0.035, 21), fine = weathered(0.012, 22), deep = 0.35;
  const field = (x, y, z) => {
    const s = (x - x0) * ux + (z - z0) * uz, o = -(x - x0) * uz + (z - z0) * ux, t = (y - y0) / h;
    // Its left side nearly upright, the right one leaning in and stepped in at the shoulder.
    const left = -s - lerp(foot / 2, head * 0.62, Math.max(0, t)), right = s - lerp(foot / 2, head * 0.5, Math.max(0, t) ** 1.25) - 0.05 * smooth(Math.max(0, Math.min(1, (0.62 - t) / 0.12)));
    const face = o - thick / 2 * (1 - 0.18 * t), rear = -o - thick / 2 * (1.08 - 0.42 * t);
    const top = (y - y0 - h + 0.16 * Math.abs(s + 0.08) / (head / 2) * (s > -0.08 ? 1 : 0.35) + 0.08 * Math.max(0, -o)) * 0.9;
    return smax(smax(smax(left, right, 0.1) * 0.97, smax(face, rear, 0.1), 0.13), top, 0.12) + grain(x, y, z) + fine(x * 2, y * 2, z * 2);
  };
  const m = foot / 2 + 0.25;
  return rockMesh({ box: { x0: x0 - m, x1: x0 + m, z0: z0 - m, z1: z0 + m, y0: y0 - deep, y1: y0 + h + 0.15 }, cell: 0.06, field });
}

/**
 * @param o.groundAt (x, z) -> the built ground
 * @param o.houses the houses as built (./llaqta-houses.mjs report.houses)
 */
export function llaqtaTrappings({ groundAt, houses = [] }) {
  if (!existsSync(FILE)) return [];
  const D = JSON.parse(readFileSync(FILE, 'utf8')), stone = collector(), rough = collector(), wood = collector(), rope = collector();

  // --- The standing stone of the Main Plaza -------------------------------------------------------------------------
  {
    const S = D.stone, [cx, cz] = S.at, y0 = groundAt(cx, cz), [KL, KW, KH] = T.stone.kerb, [ex, ez] = S.kerb, rand = random(0.731);
    const MONOLITH = entry('standing-stone', 'Standing stone of the Main Plaza', 'inferred', 'bastanteFernandez2020',
      `Pp. 279–285: leaning in photographs of 1928–1950, set upright by 1958, laid down in 1978 for a helicopter to land; once larger and with marks of carving. ${S.note} Its size is scaled from a photograph of 1961`, { kind: 'rock', pattern: 'boulder' });
    const KERB = entry('stone-enclosure', 'Rustic enclosure of the standing stone', 'inferred', 'bastanteFernandez2020',
      'P. 281: a segment and a corner of wall and many stones round the monolith, read as a rustic rectangular structure, perhaps the first ushnu. Whether it stood in 1520 is not known', { kind: 'rock', pattern: 'boulder' });
    const lichen = (x, y, z) => { const c = smooth((noise((x + z) * 1.7, y * 1.3, 64) * 0.6 + noise((x - z) * 5, y * 4, 65) * 0.4 - 0.38) / 0.4); return mix3(scale3(GRANITE, 0.86), scale3(ROCK, 0.95), c); };
    rough.add(monolith(S, y0, T.stone.size), lichen, MONOLITH);
    const at = (u, v) => [cx + ex * u - ez * v, cz + ez * u + ex * v], dir = Math.atan2(ez, ex);
    const tone = () => { const k = 0.78 + 0.3 * rand(), w = 0.04 * (rand() - 0.5); return [GRANITE[0] * (k + w), GRANITE[1] * k, GRANITE[2] * (k - w)]; };
    // One course of unworked stones round it, their feet in the ground.
    for (const [a, b, turn] of [[[-KL / 2, -KW / 2], [KL / 2, -KW / 2], 0], [[KL / 2, -KW / 2], [KL / 2, KW / 2], Math.PI / 2], [[KL / 2, KW / 2], [-KL / 2, KW / 2], 0], [[-KL / 2, KW / 2], [-KL / 2, -KW / 2], Math.PI / 2]]) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L - 0.15;) {
        const l = Math.min(L - s, 0.34 + 0.42 * rand()), t = (s + l / 2) / L, [x, z] = at(lerp(a[0], b[0], t) + 0.07 * (rand() - 0.5), lerp(a[1], b[1], t) + 0.07 * (rand() - 0.5)), h = KH * (0.75 + 0.4 * rand());
        rough.add(fieldstone([x, groundAt(x, z) + h / 2 - 0.09, z], [l / 2 + 0.02, h / 2 + 0.09, 0.17 + 0.06 * rand()], dir + turn + 0.14 * (rand() - 0.5), rand), tone(), KERB);
        s += l;
      }
    }
    // Packing within, heaped a little to the stone's foot.
    const [f0, f1] = T.stone.fill;
    for (let i = 0, put = 0; i < 700 && put < 210; i++) {
      const u = (KL / 2 - 0.24) * (2 * rand() - 1), v = (KW / 2 - 0.24) * (2 * rand() - 1), [x, z] = at(u, v), l = lerp(f0, f1, rand() ** 1.8), near = 1 - Math.min(1, Math.hypot(u / 1.6, v / 0.95));
      rough.add(fieldstone([x, groundAt(x, z) + 0.03 + 0.16 * near + 0.05 * rand(), z], [l / 2, l * (0.26 + 0.14 * rand()), l * (0.34 + 0.14 * rand())], 6.28 * rand(), rand, 1), tone(), KERB);
      put++;
    }
  }

  const colourOf = (seed) => { const k = 0.72 + 0.4 * hash(`pole${seed}`); return (x, y, z) => scale3(WOOD, k * (0.7 + 0.6 * noise((x + z) * 11 + seed * 7, y * 1.6, 66))); };
  const pole = (a, b, r, seed, key, bend = 0.012, into = wood) => { const g = log(a, b, r, { seed, bend }); into.add(g.bark, colourOf(seed), key); into.add(g.ends, scale3(WOOD, 1.25), key); };

  // --- The main gate -----------------------------------------------------------------------------------------------
  {
    const G = D.gate, [[ax, az], [bx, bz]] = G.in, l = Math.hypot(bx - ax, bz - az), u = [(bx - ax) / l, (bz - az) / l], n = [-u[1], u[0]]; // u to the right of who leaves, n into the city
    const HOLD = entry('gate-holds', 'Bar-hold of the main gate: a stone cylinder in its lock-hole', 'sourced', 'bingham1913', 'Pp. 464–467: the cross-bar was lashed to stone cylinders set in the door-posts; the holes as in photograph MG2');
    const RING = entry('gate-ring', 'Ring stone over the lintel of the main gate', 'inferred', 'bingham1913', 'P. 464: the upright bar was tied to a ring stone projecting over the lintel; its place and size from photograph MG2, its eye after the text', { pattern: 'dressed' });
    const LEAF = entry('gate-leaf', 'Leaf of the main gate, set aside for the day', 'inferred', 'bingham1913', 'P. 464 and Bingham 1948, p. 200: nothing of it survives; probably a screen of heavy logs lashed together. Where it stood when open is not known (MP388)');
    const BARS = entry('gate-bars', 'Bars of the main gate', 'inferred', 'bingham1913', 'P. 464: two bars crossed at right angles, the upright set in a hole in the ground and tied to the ring stone, the other lashed to the bar-holds');
    const TIE = entry('gate-cords', 'Cords of the main gate', 'inferred', 'bingham1913', 'The gate was closed by lashing');
    for (const [i, [x, z, y]] of G.holds.entries()) {
      const [h, d] = T.gate.hold, q = [x - n[0] * 0.07, z - n[1] * 0.07];
      stone.add(cylinder([q[0], y, q[1]], h, d / 2), scale3(GRANITE, 0.95), HOLD);
      // The lashing left on it, its ends hanging.
      const r = d / 2 + 0.008, w = (s, o, dy) => [q[0] + u[0] * s + n[0] * o, y + h / 2 + dy, q[1] + u[1] * s + n[1] * o];
      rope.add(turns([q[0], y + h / 2, q[1]], [0, 1, 0], d / 2, 0.05), CORD, TIE);
      for (const s of [-1, 1]) rope.add(cord([w(0.02 * s, r, 0), w(0.03 * s, 0.085, -0.02), w(0.045 * s, 0.1, -0.14), w((0.04 + 0.02 * i) * s, 0.095, -0.34 - 0.1 * (s > 0 ? 1 : i))], 0.009, 4), CORD, TIE);
    }
    {
      const [w, h, out, eye] = T.gate.ring, [x, z, y] = G.ring;
      const at = (a, b, c) => [x + n[0] * a + u[0] * c, y + b, z + n[1] * a + u[1] * c];
      const outline = [[-0.12, 0], [out - 0.05, 0.02], [out, 0.09], [out - 0.01, h - 0.07], [out - 0.07, h], [-0.12, h]];
      // (a out of the wall, b up, c along it: right-handed when u is n × up.)
      const right = n[1] * u[0] - n[0] * u[1] < 0;
      stone.add(piercedSlab({ at: right ? at : (a, b, c) => at(a, b, -c), outline, hole: { a: out - 0.11, b: h * 0.52, r: eye / 2 }, c: [-w / 2, w / 2] }), scale3(GRANITE, 0.98), RING);
      // The cord for the upright bar, looped through the eye.
      const p = (a, b, c) => at(out - 0.11 + a, h * 0.52 + b, c), hang = -0.62;
      rope.add(cord([p(0.015, hang, -w / 2 - 0.02), p(0.01, -0.2, -w / 2 - 0.035), p(0, 0, -w / 2 - 0.012), p(0, 0.005, 0), p(0, 0, w / 2 + 0.012), p(0.01, -0.22, w / 2 + 0.03), p(-0.01, hang + 0.15, w / 2 + 0.005)], 0.011, 4), CORD, TIE);
    }
    {
      const [count, len, dia] = T.gate.leaf, [[x0, z0], [x1, z1]] = G.leaf.foot, L = Math.hypot(x1 - x0, z1 - z0), e = [(x1 - x0) / L, (z1 - z0) / L], back = [-e[1], e[0]]; // towards the wall
      const s = G.leaf.side, b = back.map((v) => v * s), tilt = Math.sqrt(len * len - G.leaf.lean ** 2) / len, k = G.leaf.lean / len;
      const y0 = Math.min(groundAt(x0, z0), groundAt(x1, z1)) + 0.02, at = (w, up, o) => [x0 + e[0] * w + b[0] * (up * k - o * tilt), y0 + up * tilt + o * k, z0 + e[1] * w + b[1] * (up * k - o * tilt)]; // o: out of the leaf, towards the lane
      const rand = random(0.417), xs = Array.from({ length: count }, (_, i) => ((i + 0.5) * L) / count);
      for (const [i, w] of xs.entries()) { const r = (dia / 2) * (0.88 + 0.2 * rand()), up = len * (0.965 + 0.06 * rand()); pole(at(w + 0.01 * (rand() - 0.5), 0.02 * rand(), 0), at(w + 0.02 * (rand() - 0.5), up, 0), [r * 1.05, r * 0.92], i + 3, LEAF, 0.008); }
      for (const [j, up] of [0.32, 1.22, 2.1].entries()) {
        const o = dia / 2 + 0.035, d = [e[0], 0, e[1]];
        pole(at(-0.06, up, o), at(L + 0.05, up + 0.03 * (rand() - 0.5), o), [0.04, 0.036], 20 + j, LEAF, 0.006);
        for (const [i, w] of xs.entries()) {
          rope.add(turns(at(w, up, o), d, 0.04, 0.045, 0.01, 6), scale3(CORD, 0.9 + 0.15 * rand()), TIE);
          const q = 0.045 * (i % 2 ? 1 : -1); // each crossing bound slantwise round the pole behind
          rope.add(cord([at(w - 0.066, up - q, -0.01), at(w - 0.035, up - q * 0.9, o - 0.005), at(w + 0.035, up + q * 0.9, o - 0.005), at(w + 0.066, up + q, -0.01)], 0.011, 4), CORD, TIE);
        }
      }
    }
    // The bars lie along the foot of the wall: the cross-bar, then the upright (their lengths T.gate.bars').
    const r = T.gate.bars[2] / 2;
    for (const [i, { lying: [p, q] }] of G.bars.entries()) pole([p[0], groundAt(...p) + r * 0.9, p[1]], [q[0], groundAt(...q) + r * 0.9, q[1]], [r, r * 0.88], 31 + i, BARS);
  }

  /** A bar leaning on a wall: its foot on the ground, its head at `head` in plan. */
  function lean({ foot: [x, z], head: [hx, hz] }, length, r, seed, key) {
    const run = Math.hypot(hx - x, hz - z), y = groundAt(x, z) + r * 0.3;
    pole([x, y, z], [hx, y + Math.sqrt(length * length - run * run), hz], [r, r * 0.88], seed, key);
  }

  // --- The compounds' entrances, and the houses whose people are out ------------------------------------------------
  const BAR = entry('entrance-bars', 'Bar for the entrance of a compound, set aside for the day', 'inferred', 'bingham1948', 'P. 33: the entrances of the compounds had the means of fastening a bar across the inside. Which kept their bar-holds is not published (MP375)');
  for (const [i, e] of D.entrances.entries()) lean(e, e.length, T.entrance.bar / 2, 41 + i, { ...BAR, key: `trapping:bar-${e.id}`, label: `${e.label}: bar set aside for the day` });
  const STICK = entry('door-stick', 'Stick across a doorway: the people of the house are out', 'choice', 'bingham1948', 'P. 33: "a little stick across the door as the sign that the master was out and nobody went in", from the will of a conquistador; at which doors is a choice');
  let sticks = 0, where = '';
  const batter = Math.tan((B.wall.batter.outer * Math.PI) / 180);
  for (const h of houses) {
    if (h.kind !== 'house' || hash(`${h.id}|out`) >= T.entrance.stick) continue;
    for (const [i, d] of h.doors.entries()) {
      const r = T.entrance.stickSize / 2, s = hash(`${h.id}|${i}`) < 0.5 ? 1 : -1, a = [d.out.z * s, -d.out.x * s], w = B.door.width / 2, up = 1.05;
      const g = Math.max(h.y, groundAt(d.x + d.out.x * 0.2, d.z + d.out.z * 0.2));
      if (g > h.y + 0.4) continue; // (steps down into the house: the stick would hang over them)
      pole([d.x + a[0] * (w - 0.04) + d.out.x * 0.13, g + r * 0.5, d.z + a[1] * (w - 0.04) + d.out.z * 0.13],
        [d.x - a[0] * (w + 0.1) + d.out.x * (0.06 - batter * up), h.y + up, d.z - a[1] * (w + 0.1) + d.out.z * (0.06 - batter * up)], [r, r * 0.8], 60 + sticks, STICK, 0.01, rope); // (among the cords, which nobody is stopped by)
      sticks++; where += ` (${d.x.toFixed(0)}, ${d.z.toFixed(0)})`;
    }
  }
  console.log(`llaqta trappings: the standing stone, the main gate's leaf and bars, ${D.entrances.length} entrance bars, ${sticks} door sticks:${where}`);

  const common = { article: ARTICLE, evidence: 'inferred', bias: 0.008 };
  return [
    { name: 'llaqta-standing-stone', label: 'Standing stone of the Main Plaza', ...common, ...rough.build(), surface: 'stone', collide: 'solid', footprint: 0.05, bias: 0.012 },
    { name: 'llaqta-fixtures', label: 'Stone fixtures of the gate', ...common, ...stone.build(), surface: 'stone', collide: 'solid', footprint: 0.03, step: [0.002, 0.002, 0.002] },
    { name: 'llaqta-poles', label: 'Leaf and bars', ...common, ...wood.build(), collide: 'solid', footprint: 0.03, step: [0.004, 0.004, 0.004], minor: true },
    { name: 'llaqta-cords', label: 'Cords and door sticks', ...common, ...rope.build(), collide: false, footprint: 0.02, step: [0.002, 0.002, 0.002], minor: true },
  ];
}

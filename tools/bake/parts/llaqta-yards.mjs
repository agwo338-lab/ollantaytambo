// Work and offerings out of doors at Machu Picchu, and what a household keeps
// by its door (data/sites/machu-picchu/yards.json; measures and evidence
// MP_TRAPPINGS.yards; research/machu-picchu/2026-12-22-lost-trappings.md):
// the metalworkers' yard, the makers of schist ornaments, looms, jars and
// cloth before the rocks, firewood and jars beside the doorways, kantu in the
// gardens. The ground under the yards is trodden bare by ../llaqta/ways.mjs.
import { existsSync, readFileSync } from 'node:fs';
import { SITE_DATA } from '../../../src/shared/config.js';
import { LANDCOVER, LIFE, MP_TERRACES, values } from '../../../src/shared/params/index.js';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import { dungStack, firewood } from '../life/decor.mjs';
import * as objects from '../life/objects.mjs';
import { basket, broom, fuelAtHand } from '../life/tasks.mjs';
import { kantu, loom, metalYard, offering, ornamentYard } from '../llaqta/kits.mjs';
import { heap } from '../llaqta/strands.mjs';
import { mix3, noise, scale3 } from '../terraces.mjs';
import { collector } from './temple.mjs';

const FILE = `${SITE_DATA}/yards.json`;
const Y = values(MP_TRAPPINGS).yards, L = values(LIFE), P = values(MP_TERRACES);
const TROD = scale3(values(LANDCOVER).albedo.bareSoil, P.cover.ways[3]), ASH = [0.125, 0.112, 0.095], HIDE = [0.085, 0.058, 0.038];
const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };
const lerp = (a, b, t) => a + (b - a) * t;
const entry = (key, label, evidence, source, ref) => ({ key: `yard:${key}`, label, kind: 'part', evidence, source, ref });

/**
 * @param o.llaqta the built terraces (./llaqta.mjs)
 * @param o.houses the houses as built (./llaqta-houses.mjs report.houses)
 */
export function llaqtaYards({ llaqta, houses }) {
  if (!existsSync(FILE)) return [];
  const D = JSON.parse(readFileSync(FILE, 'utf8')), { groundAt, wayAt } = llaqta, designed = llaqta.debug.designed, yards = collector(), shrubs = collector(), warned = [];
  // Sets a kit down: each thing on the ground under its own middle.
  const set = (col, list, [x0, z0], turn, key, sink = 0) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    for (const g of list) {
      const p = g.attributes.position, n = g.attributes.normal, k = g.attributes.color;
      g.computeBoundingBox(); const b = g.boundingBox, mx = (b.min.x + b.max.x) / 2, mz = (b.min.z + b.max.z) / 2;
      const y = groundAt(x0 + mx * c - mz * s, z0 + mx * s + mz * c) - sink;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), u = n.getX(i), v = n.getZ(i); p.setXYZ(i, x0 + x * c - z * s, p.getY(i) + y, z0 + x * s + z * c); n.setXYZ(i, u * c - v * s, n.getY(i), u * s + v * c); }
      let i = 0; col.add(g, () => [k.getX(i), k.getY(i), k.getZ(i++)], key);
    }
  };
  const rad = (q) => ((q.turn ?? 0) * Math.PI) / 180;
  const level = (what, [x, z], r) => { const ys = [0, 1, 2, 3, 4, 5].map((k) => groundAt(x + r * Math.cos(k * 1.047), z + r * Math.sin(k * 1.047))); const d = Math.max(...ys) - Math.min(...ys); if (d > 0.25) warned.push(`${what} (${x}, ${z}) ${d.toFixed(2)} m`); };
  // A stain or a hide on the ground: its rim takes the trodden earth's colour.
  const stain = (at, r, thick, colour, key, seed) => yards.add(heap({ at, a: r * 1.15, b: r * 1.15, step: 0.09, groundAt, h: (u, v, x, z) => thick * (1 - (Math.hypot(u, v) / (r * (0.75 + 0.5 * noise(x * 2.2, z * 2.2, seed)))) ** 3) }),
    (x, y, z) => { const q = Math.hypot(x - at[0], z - at[1]) / (r * (0.75 + 0.5 * noise(x * 2.2, z * 2.2, seed))); return mix3(scale3(colour, 0.9 + 0.2 * noise(x * 14, z * 14, seed + 1)), TROD, Math.min(1, Math.max(0, (q - 0.45) / 0.5))); }, key);

  // --- The metalworkers ----------------------------------------------------------------------------------------------
  const METAL = entry('metal', 'Metalworkers\' yard', 'inferred', 'bastanteFernandez2020', 'Pp. 282–283: slag, lumps of clay probably from crucibles and a mould, and no fixed furnace, so portable ones are inferred. Bronze was alloyed and worked here for local use (Burger, Tomo I pp. 93–95). The braziers after Bingham 1948, pp. 50–51; the place is a choice');
  {
    const t = rad(D.metal), c = Math.cos(t), s = Math.sin(t), w = (x, z) => [D.metal.at[0] + x * c - z * s, D.metal.at[1] + x * s + z * c];
    level('metal', D.metal.at, 1.5);
    stain(w(-0.95, -0.4), 0.75, 0.012, mix3(ASH, [0.03, 0.03, 0.03], 0.35), METAL, 121);
    stain(w(0.1, 0), 0.5, 0.01, ASH, METAL, 123);
    set(yards, metalYard(random(8201)), D.metal.at, t, METAL);
  }
  // --- The ornament makers -------------------------------------------------------------------------------------------
  const ORNAMENT = entry('ornament', 'Place of the ornament makers', 'inferred', 'bastante2020', 'Tomo I pp. 175–206: schist discs, beads, rings, pendants and small figures "in process" in the rooms and open patios of the gate group and others. The kit and its places are a choice');
  D.ornament.forEach((q, i) => {
    const rand = random(8301 + i), t = rad(q), c = Math.cos(t), s = Math.sin(t); level('ornament', q.at, 1.1);
    const hide = [q.at[0] + 0.25 * c - 0.05 * s, q.at[1] + 0.25 * s + 0.05 * c];
    yards.add(heap({ at: hide, a: 0.75, b: 0.6, dir: t, step: 0.06, groundAt, h: (u, v) => { const a = Math.atan2(v * 1.35, u), r = 0.52 * (1 + 0.16 * Math.cos(4 * a + 0.8) + 0.07 * Math.cos(7 * a)); return 0.016 + 0.008 * noise(u * 7, v * 7, 125) - 0.05 * Math.max(0, Math.hypot(u, v * 1.35) - r) / 0.06; } }), (x, y, z) => scale3(HIDE, 0.75 + 0.5 * noise(x * 4, z * 4, 126)), ORNAMENT);
    set(yards, ornamentYard(rand), q.at, t, ORNAMENT);
  });
  // --- Looms ---------------------------------------------------------------------------------------------------------
  const LOOM = entry('loom', 'Ground loom', 'inferred', 'cobo1895', 'Bk. 14 ch. 11: two beams on four stakes, set up in the patios while weaving. Whorls, bone weaving tools and spindles were found in many houses of Machu Picchu (Bastante and others, Tomo I); no loom survives, and the places are a choice');
  D.looms.forEach((q, i) => { level('loom', q.at, 1.2); set(yards, loom(random(8401 + i)), q.at, rad(q), LOOM); });
  // --- Offerings -----------------------------------------------------------------------------------------------------
  for (const q of D.offerings) {
    level(q.id, q.at, 0.7);
    set(yards, offering(random(seedOf(q.id)), q), q.at, rad(q), entry(`offering-${q.id}`, q.label, 'choice', 'cobo1895', 'Bk. 13 ch. 22: cloth, food and drink were laid before idols and rocks. Three aríbalos were found in the platform of the Mortars group, and shawl pins with cloth still on them (Bastante and Fernández, Tomo I pp. 279–282). That anything stood here that morning is a choice'));
  }
  // --- By the doors --------------------------------------------------------------------------------------------------
  const DOOR = entry('door', 'Household things beside the door', 'choice', 'cobo1895', 'What a household of the valley keeps by its door: firewood, dried dung for the hearth, water jars, a broom and a basket. None is recorded at Machu Picchu');
  const rects = houses.map((h) => h.frame && { o: h.frame.origin, e: h.frame.e, d: h.frame.d, L: h.L, D: h.depth });
  const housed = (x, z, m) => rects.some((r) => { const u = (x - r.o.x) * r.e.x + (z - r.o.z) * r.e.z, v = (x - r.o.x) * r.d.x + (z - r.o.z) * r.d.z; return u > -m && u < r.L + m && v > -m && v < r.D + m; });
  const KITS = {
    wood: (r) => [...firewood(r).map((g) => g.rotateX(-0.2)), ...firewood(r).map((g) => g.rotateX(-0.22).rotateZ(0.07).translate(0.24, 0, 0.02))],
    dung: (r) => dungStack(r).map((g) => g.scale(0.8, 0.85, 0.75).translate(0, 0, 0.16)),
    jars: (r) => [...objects.urpu(0.62, r, 14).map((g) => g.rotateX(-0.1).translate(0, -0.03, 0.1)), ...objects.olla(0.34, r, true, 12).map((g) => g.translate(0.42, 0, 0.14))],
    broom: (r) => [...broom(r).map((g) => g.rotateX(-0.22)), ...basket(r, 'cobs').map((g) => g.translate(0.36, 0, 0.2))],
    cook: (r) => [...objects.batan(r).map((g) => g.scale(0.85, 1, 0.85).translate(0, 0, 0.3)), ...fuelAtHand(r).map((g) => g.translate(0.62, 0, 0.2))],
  };
  const names = Object.keys(KITS), used = {};
  houses.forEach((h) => {
    if (h.kind !== 'house' || (D.bare ?? []).some((a) => h.id.startsWith(a)) || /store/.test(h.id)) return;
    const rand = random(seedOf(`${h.id}|door`));
    if (rand() > Y.doors || !h.doors.length) return;
    for (const d of [...h.doors].sort(() => rand() - 0.5)) for (const side of rand() < 0.5 ? [1, -1] : [-1, 1]) {
      const a = [d.out.z, -d.out.x], x = d.x + a[0] * side * 1.05 + d.out.x * 0.3, z = d.z + a[1] * side * 1.05 + d.out.z * 0.3, y = groundAt(d.x + d.out.x * 0.6, d.z + d.out.z * 0.6);
      const clear = [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0.4, 0.45], [-0.4, 0.45]].every(([u, v]) => { const X = x + a[0] * u + d.out.x * v, Z = z + a[1] * u + d.out.z * v, G = designed(X, Z); return G && !G.stair && Math.abs(groundAt(X, Z) - y) < 0.12 && !housed(X, Z, 0.02) && wayAt(X, Z) < 0.7; });
      if (!clear || Math.abs(y - h.y) > 0.6) continue;
      const kit = names[Math.floor(rand() * names.length)];
      set(yards, KITS[kit](rand), [x, z], Math.atan2(-d.out.x, d.out.z), DOOR); used[kit] = (used[kit] ?? 0) + 1; if (process.env.YARDS_DEBUG) console.log('door', kit, h.id, x.toFixed(2), z.toFixed(2), d.out.x.toFixed(2), d.out.z.toFixed(2));
      return;
    }
  });
  // --- The gardens ---------------------------------------------------------------------------------------------------
  const KANTU = entry('kantu', 'Kantu', 'inferred', 'bastante2020', 'Pollen of kantu, fuchsia, floripondio and begonia came from the garden soils of Machu Picchu (Mormontoy 2002, in Tomo I p. 197); the Incas favoured the shrub (Cobo). Where they stood is a choice');
  D.kantu.forEach((q, i) => { const rand = random(8501 + i), k = lerp(...Y.kantu, rand()); level('kantu', q, 0.5); set(shrubs, kantu(rand).map((g) => g.scale(k, k, k)), q, 6.283 * rand(), KANTU, 0.03); });

  if (warned.length) console.warn(`llaqta yards: uneven ground under ${warned.join('; ')}`);
  console.log(`llaqta yards: metalworkers, ${D.ornament.length} of ornament makers, ${D.looms.length} looms, ${D.offerings.length} offerings, ${D.kantu.length} kantu; by the doors ${Object.entries(used).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  const common = { article: 'machu-picchu', evidence: 'choice', collide: false, bias: 0.008, step: [0.002, 0.002, 0.002], minor: true };
  return [
    { name: 'llaqta-yards', label: 'Work and offerings out of doors', ...common, ...yards.build(), footprint: 0.02, sky: 1, group: 'life', tile: 25 },
    { name: 'llaqta-kantu', label: 'Kantu', ...common, ...shrubs.build(), footprint: 0.04, sky: 1 / 6, tile: 25 },
  ];
}

// The walled terrace that carries the spring's canal of Machu Picchu across
// the mountainside, from the spring to the farm terraces
// (data/sites/machu-picchu/water.json, canal.outside, laid by
// tools/canal-route.mjs). It is built as the roads are (../road.mjs): planned
// as a road without steps whose level is the canal's, a wall on its downhill
// side. On terrain v2 its bed is written into the ground, cut into the slope
// on the uphill side; on v1 it stands on the slope.

import { buildRoads, planRoads } from '../road.mjs';

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * @param outside [[x, z, y], …] the canal's bed, down from the spring
 * @param width of the terrace's level top
 * @param nat the hillside (x, z) → y
 * @param rockAt (x, z) → 0..1, where the hillside is rock
 * @returns { plan, road, level(s) (the bed at s metres from the spring), build(ground, entry) → { paving, walls } }
 */
export function canalTerrace({ outside, width, nat, rockAt }) {
  const S = [0];
  for (let i = 1; i < outside.length; i++) S.push(S[i - 1] + Math.hypot(outside[i][0] - outside[i - 1][0], outside[i][1] - outside[i - 1][1]));
  const plan = planRoads({ nat, rockAt, roads: [{ name: 'canal', hw: width / 2, gmax: 0.2, passes: 2, paved: () => false, points: outside.map(([x, z]) => ({ x, z, key: 'canal' })) }] });
  const [road] = plan.roads, scale = S.at(-1) / road.L;
  const level = (s) => {
    const t = Math.min(S.at(-1), Math.max(0, s * scale));
    let i = 0;
    while (i < S.length - 2 && S[i + 1] < t) i++;
    return lerp(outside[i][2], outside[i + 1][2], (t - S[i]) / (S[i + 1] - S[i]));
  };
  // The uphill side, over 20 m: the terrace has one wall, on the other.
  const N = Math.ceil(road.L), lean = Array.from({ length: N + 1 }, (_, s) => { const a = road.xz(s, 2), b = road.xz(s, -2); return nat(a.x, a.z) - nat(b.x, b.z); });
  const ups = lean.map((_, s) => { let v = 0; for (let k = Math.max(0, s - 10); k <= Math.min(N, s + 10); k++) v += lean[k]; return v >= 0 ? 1 : -1; });
  const upAt = (s) => ups[Math.min(N, Math.max(0, Math.round(s)))];
  const TOP = 0.03; // the drawn surface stands this much over a road's level (../road.mjs)
  const bed = (s) => level(s) - TOP;
  // In pieces of some 25 m: the stone coordinates count within a piece and hold a few of the map's widths (../road.mjs).
  const n = Math.ceil(road.L / 25), ends = Array.from({ length: n + 1 }, (_, k) => (road.L * k) / n);
  const pieces = ends.slice(1).map((s1, k) => ({ type: 'bed', s0: ends[k], s1, y0: bed(ends[k]), y1: bed(s1), risers: [] }));
  road.profile = { ...road.profile, level: bed, tread: bed, upAt, pieces, pieceAt: (s) => pieces.find((p) => s <= p.s1) ?? pieces.at(-1), risers: [], corners: [], dips: [], hollows: [] };
  for (const sgn of [1, -1]) road.walls[sgn] = (s) => upAt(s) !== sgn;
  return {
    plan, road, level,
    /** The terrace's top and wall, seated on `ground`; entry(kind) names them ('tread', 'wall', 'culvert'). */
    build(ground, entry) {
      let seed = 749;
      const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      return buildRoads(plan, { ground, nat, rand, entry });
    },
  };
}

// Derives the Inca street grid of Ollantaytambo from OpenStreetMap street
// centrelines (data/sites/ollantaytambo/osm/town.json). The town's present streets follow the
// Inca ones (Protzen 2014, ch. 2), so they fix the block outlines.
//
// Frame: scene metres (x east, z south). `u` runs along the long streets
// (bearing ~20°, uphill to the north), `v` across them (bearing ~110°).

import { readFileSync } from 'node:fs';
import { lonLatToScene, SITE_DATA } from '../../../src/shared/config.js';
import { TOWN } from '../../../src/shared/params/index.js';

// Long streets, west to east, by Protzen's names, with OSM way ids.
export const LONG_STREETS = [
  { name: 'Pata Calle', ways: [23812357] },
  { name: 'Chaupi Calle', ways: [23803963] },
  { name: 'Horno Calle', ways: [23803959] }, // OSM: Calle del Costado
  { name: 'Laris Calle', ways: [23803960] },
];

// Cross streets, south to north, numbered as in Protzen (2014, ch. 2). The
// southern edge has no Inca street: Protzen puts it half a block north of the
// modern Plaza de Armas, which is the line of the present Pasaje Horno. With
// this numbering block 11 lies between streets 3 and 5 and the halls of blocks
// 15 and 16 face blocks 11 and 12, as Protzen describes; street 4 (Atoq
// K'iklla) crosses only the western column.
export const CROSS_STREETS = [
  { name: 'south edge (Pasaje Horno)', ways: [1562972862, 1562972863, 1386902938], edge: true },
  { name: 'Chachacomayoc', number: 1, ways: [23803969, 1562972861, 1562972860] },
  { name: 'Kiswar', number: 2, ways: [23803968, 1562972859, 1562972858] },
  { name: "T'ika K'iklla", number: 3, ways: [23803967, 1562972857, 1562972856] },
  { name: "Sipas K'iklla", number: 5, ways: [23803965, 23803964] },
  { name: "Q'oya Rumiyoq", number: 6, ways: [23803962, 1562972843, 1562972844] },
  { name: "Uma K'iklla", number: 7, ways: [23803961, 1562972845, 1562972846] },
];
// Street 4: splits the western block between streets 3 and 5.
export const PARTIAL_STREETS = [
  { name: "Atoq K'iklla", number: 4, ways: [345124737], row: 3, col: 0 },
];

export const STREET_WIDTH = TOWN.streetWidth.value;

const sub = (a, b) => ({ x: a.x - b.x, z: a.z - b.z });
const add = (a, b) => ({ x: a.x + b.x, z: a.z + b.z });
const mul = (a, s) => ({ x: a.x * s, z: a.z * s });
const cross2 = (a, b) => a.x * b.z - a.z * b.x;
const len = (a) => Math.hypot(a.x, a.z);
const norm = (a) => mul(a, 1 / len(a));

function loadWays() {
  const osm = JSON.parse(readFileSync(`${SITE_DATA}/osm/town.json`, 'utf8'));
  const byId = new Map(osm.ways.map((w) => [w.id, w]));
  return (ids) => ids.map((id) => {
    const w = byId.get(id);
    if (!w) throw new Error(`OSM way ${id} missing from data/sites/ollantaytambo/osm/town.json`);
    return w.coords.map(([lat, lon]) => lonLatToScene(lon, lat));
  });
}

/** Least-squares line through points: { p (centroid), d (unit direction) }. */
function fitLine(points, hint) {
  const c = points.reduce((a, p) => add(a, p), { x: 0, z: 0 });
  const m = mul(c, 1 / points.length);
  let sxx = 0, sxz = 0, szz = 0;
  for (const p of points) {
    const q = sub(p, m);
    sxx += q.x * q.x; sxz += q.x * q.z; szz += q.z * q.z;
  }
  const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  let d = { x: Math.cos(angle), z: Math.sin(angle) };
  if (hint && d.x * hint.x + d.z * hint.z < 0) d = mul(d, -1);
  return { p: m, d };
}

/** Intersection of an infinite line with a polyline (extended at its ends). */
function intersectPolyline(line, poly) {
  let best = null;
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1];
    const e = sub(b, a);
    const denom = cross2(line.d, e);
    if (Math.abs(denom) < 1e-9) continue;
    const t = cross2(sub(a, line.p), e) / denom; // along line
    const s = cross2(sub(a, line.p), line.d) / denom; // along segment
    const first = i === 0, last = i === poly.length - 2;
    if ((s >= 0 || first) && (s <= 1 || last)) {
      const pt = add(line.p, mul(line.d, t));
      const score = s < 0 ? -s : s > 1 ? s - 1 : 0; // prefer true hits
      if (!best || score < best.score) best = { pt, score };
    }
  }
  if (!best) throw new Error('Street lines do not intersect');
  return best.pt;
}

/**
 * Returns the grid: long-street polylines, cross-street lines, the axes, and
 * a flat list of blocks { row, col, part, corners } whose corners lie on the
 * street centrelines, ordered SW, SE, NE, NW.
 */
export function loadGrid() {
  const ways = loadWays();
  const longs = LONG_STREETS.map((s) => {
    const pts = ways(s.ways).flat();
    // Order south to north (decreasing z).
    if (pts[0].z < pts.at(-1).z) pts.reverse();
    return { ...s, poly: pts };
  });

  // Mean long-street direction, pointing north (u axis).
  const dirs = longs.map((s) => fitLine(s.poly, { x: 0, z: -1 }).d);
  const U = norm(dirs.reduce((a, d) => add(a, d), { x: 0, z: 0 }));
  const V = { x: -U.z, z: U.x }; // 90° clockwise from U: east-south-east

  const crosses = CROSS_STREETS.map((s) => ({ ...s, line: fitLine(ways(s.ways).flat(), V) }));

  const quad = (south, north, west, east) => [
    intersectPolyline(south, west.poly), intersectPolyline(south, east.poly),
    intersectPolyline(north, east.poly), intersectPolyline(north, west.poly),
  ];
  const blocks = [];
  for (let r = 0; r < crosses.length - 1; r++) {
    for (let c = 0; c < longs.length - 1; c++) {
      const base = { row: r, col: c, west: longs[c], east: longs[c + 1] };
      const split = PARTIAL_STREETS.find((p) => p.row === r && p.col === c);
      if (split) {
        const mid = fitLine(ways(split.ways).flat(), V);
        blocks.push({ ...base, part: 0, corners: quad(crosses[r].line, mid, longs[c], longs[c + 1]) });
        blocks.push({ ...base, part: 1, corners: quad(mid, crosses[r + 1].line, longs[c], longs[c + 1]) });
      } else {
        blocks.push({ ...base, part: 0, corners: quad(crosses[r].line, crosses[r + 1].line, longs[c], longs[c + 1]) });
      }
    }
  }
  return { longs, crosses, blocks, U, V };
}

/** Insets a quadrilateral's edges by the given distances [s, e, n, w] (metres). */
export function insetQuad(quad, [ds, de, dn, dw]) {
  const [sw, se, ne, nw] = quad;
  // Signed area decides which side of each edge is inside.
  const area = quad.reduce((acc, a, i) => { const b = quad[(i + 1) % 4]; return acc + a.x * b.z - b.x * a.z; }, 0);
  const sign = area > 0 ? 1 : -1;
  const edges = [[sw, se, ds], [se, ne, de], [ne, nw, dn], [nw, sw, dw]].map(([a, b, d]) => {
    const t = norm(sub(b, a));
    const n = { x: -t.z * sign, z: t.x * sign };
    return { p: add(a, mul(n, d)), d: t };
  });
  const meet = (l1, l2) => {
    const t = cross2(sub(l2.p, l1.p), l2.d) / cross2(l1.d, l2.d);
    return add(l1.p, mul(l1.d, t));
  };
  return [meet(edges[3], edges[0]), meet(edges[0], edges[1]), meet(edges[1], edges[2]), meet(edges[2], edges[3])];
}

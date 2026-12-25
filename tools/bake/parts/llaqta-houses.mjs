// The buildings of Machu Picchu's llaqta (stage 2 of
// research/machu-picchu/2026-12-10-build-scope.md): a house on every building
// outline OpenStreetMap traces (data/sites/machu-picchu/features/
// llaqta-buildings.geojson), standing on the level pad the terrace builder
// gives it (../llaqta/build.mjs, `floors`), with the shared building, roof and
// thatch code of Ollantaytambo's town (./town.mjs addBuilding). What differs
// here is in the parameters (src/shared/params/sites/machu-picchu/
// buildings.js): granite fieldstone walls 0.85 m thick, battered 4°, eaves
// at 2.5 m, a 55° thatched gable roof on roundwood at 1 m, stone pegs at
// 1.4 m up the gables (Puelles), the inner faces plastered (Gibaja).
//
// Each outline becomes the rectangle in the frame of its longest side,
// trimmed where it covers little of the outline. The rectangle is then
// cleared of the ground: where a traced terrace wall or another pad crosses
// it, or a terrace face rises over its eave just outside, it is shortened
// from the side that clears it with least loss, and neighbouring buildings
// are drawn apart to a gap. The doorways open on the long side with most
// level ground of its own pad before it (towards the other houses of the pad,
// a kancha's court, where it is shared), or on a gable end where no long
// side has any. The Guardhouse is a three-walled wayrana open on that side;
// the outline named the Mortars group takes Puelles's wayrana doble. The
// temples of the sacred core are built stone by stone (./llaqta-monuments.mjs),
// the Royal Residence and the Condor left for a later stage (STAGE3).
//
// Inside an area with a frozen plan (../llaqta/plan.mjs) the houses are the
// plan's instead: the rectangle, floor, doorways and open sides as measured
// on the laser scan, none of them moved, and the eave no lower than the
// walls the scan still finds standing.

import { EAVE_LIGHT } from '../town/thatch.mjs';
import { MP_BUILDINGS, MP_MASONRY, MP_TERRACES, TOWN, values } from '../../../src/shared/params/index.js';
import { existsSync, readFileSync } from 'node:fs';
import { SITE_DATA } from '../../../src/shared/config.js';
import { Vector3 } from 'three';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import { fromTriangles, place as setDown } from '../town/shapes.mjs';
import { inRing, loadFeatures } from '../features.mjs';
import { gableTies } from '../llaqta/gables.mjs';
import { monumentRoofs } from './llaqta-monuments.mjs';
import { addBuilding, Collector, SCENE_FRAME } from './town.mjs';

const B = values(MP_BUILDINGS);
const MS = values(MP_MASONRY);
const TW = values(TOWN);
const TIES = values(MP_TRAPPINGS).gable;
const GRANITE = values(MP_TERRACES).albedo.granite;
const TIMBER = TW.albedo.timber[0], CORD = TW.albedo.thatch[0], MP_WOOD = values(MP_TRAPPINGS).wood;
const DEG = Math.PI / 180;
const ARTICLE = 'machu-picchu';
const LAYER = 'llaqta-buildings';

// Outlines left for a later stage, of the hanan core's fine masonry (claim id ->
// what it is). Identified by the landmark nodes inside or beside them
// (src/landmarks.js) and the pads they share.
const STAGE3 = {
  b1436032058: 'Temple of the Condor (its outline takes in the carved rock)',
  b844863621: 'Royal Residence: the outline holding its landmark',
  b844863620: 'Royal Residence group (within 10 m of its landmark)',
  b844863622: 'Royal Residence group (within 10 m of its landmark)',
  b844863596: 'Royal Residence group (within 10 m of its landmark)',
};
const GUARDHOUSE = 'b1591393591';
const MORTARS = 'b844865413';

// The dimensions building() takes (town.mjs), Machu Picchu's where given.
const tan = (deg) => Math.tan(deg * DEG);
export const DIMS = {
  ...TW,
  inner: B.wall.thickness,
  batter: B.wall.batter,
  niche: { width: B.niche.width, topWidth: B.niche.width - 2 * B.niche.height * tan(90 - B.niche.jamb), height: B.niche.height, depth: B.niche.depth, sill: B.niche.sill },
  peg: { ...TW.peg, ...B.peg },
  roof: { ...TW.roof, rafterSpacing: B.roof.rafterSpacing },
};
export const DOOR = { width: B.door.width, topWidth: B.door.width - 2 * B.door.height * tan(90 - B.door.jamb), height: B.door.height };

const dot = (p, v) => p.x * v.x + p.z * v.z;
const add = (p, v, k = 1) => ({ x: p.x + v.x * k, z: p.z + v.z * k });
const hash = (s) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};

// Feature entries for the pieces (the bake's feature table).
const part = (key, label, evidence, source, ref, extra = {}) => ({ key: `llaqta:${key}`, label, kind: 'part', evidence, source, ref, ...extra });
export const ENTRIES = {
  roofs: part('roofs', 'Thatched gable roof', 'inferred', 'puelles2020',
    'Most of the buildings were thatched (Wright and Valencia, Tomo I p. 345); gables at 55° and roundwood rafters at about 1 m under ichu (Puelles, Tomo I pp. 429–432); the thatch laid as at Ollantaytambo'),
  timber: part('roof-frame', 'Roof frame of roundwood: rafters and ridge pole', 'sourced', 'puelles2020', 'Rafter pairs on a ridge pole and wall plates, roundwood at about 1 m (Puelles, Tomo I pp. 430–432)'),
  plate: part('wall-plate', 'Wall plate on the wall head', 'sourced', 'puelles2020', 'Plate beams under the rafters (Puelles, Tomo I p. 430)'),
  head: part('eave-head', 'Wall head rebated to a ledge, its outer half raised', 'inferred', 'protzen2014', 'As at Ollantaytambo (Protzen ch. 13, Fig. 13.15)', { pattern: 'house' }),
  packing: part('eave-packing', 'Stones and clay packed between the rafter feet', 'choice', null, 'Closes the joint between plate and mat', { pattern: 'house' }),
  lashing: part('roof-lashing', 'Cord lashings of the roof frame', 'inferred', 'cobo1895', 'Bk. 14 ch. 3: tied with cords, no nails'),
  cords: part('gable-cords', 'Cords tying the thatch to the gable pegs', 'inferred', 'puelles2020', 'The roof was lashed to stone pegs set in the gables (Puelles, Tomo I p. 430)'),
  purlins: part('purlins', 'Purlins over the gables', 'inferred', 'puelles2020', 'Cross-purlins of smaller roundwood under the thatch (Puelles, Tomo I p. 430), tied to the lashing stones of the gables (Bingham 1948, pp. 31–32)'),
  ties: part('purlin-ties', 'Cords tying the purlins to the lashing stones', 'inferred', 'bingham1948', 'P. 32: the purlins were fastened to the gables by being tied to the eye-bonders'),
  eyes: part('eye-stones', 'Lashing stone with a bored eye, let into the gable', 'sourced', 'bingham1948', 'Pp. 31–32; Bingham 1913, pp. 455–456: thin slabs set in the slope of the gable, usually four to a slope. Which gables keep theirs is not published', { pattern: 'dressed' }),
  capCords: part('cap-cords', 'Cords over the ridge cap', 'choice', 'commonsThatch2014', 'A minority of modern caps are tied; nothing Inca is recorded'),
};
// Jambs and lintels: dressed blocks standing a little proud of the outer
// face, narrow joints between them showing the wall behind.
export const DRESSED = part('door-stones', 'Jambs and lintels of dressed granite', 'inferred', 'commonsMasonry',
  'At every doorway jambs of large dressed blocks, two to four to the height, under one lintel stone 1.5–2 m long and 0.3–0.5 m deep, and small lintels over windows (photographs of the main gate and the Torreón group, MG2, MG3, TS2); the sizes of each a rule', { pattern: 'dressed' });

/**
 * The dressed stones of one wall's doorways and windows: `at` (s) the point
 * of the outer face's foot line `s` m along the wall, `out` its outward
 * direction, `lean` the face's recession per metre of height, `t0, t1` the
 * wall's ends along it. Returns [{ geometry, tone }] with heights above the
 * floor.
 */
export function dressedStones({ at, along, out, lean, t0, t1 }, doors, windows, seed) {
  const S = MS.door, stones = [];
  // A prism on the face: [s, y] corners of its outline, standing proud.
  const block = (q, tone) => {
    const P = ([s, y], c) => new Vector3(at.x + along.x * s + out.x * (c - lean * y), y, at.z + along.z * s + out.z * (c - lean * y));
    const front = q.map((v) => P(v, S.proud)), back = q.map((v) => P(v, -0.12)), tris = [];
    const quad = (a, b, c, d) => tris.push(a, b, c, a, c, d);
    quad(front[0], front[1], front[2], front[3]);
    for (let i = 0; i < 4; i++) quad(front[i], back[i], back[(i + 1) % 4], front[(i + 1) % 4]);
    stones.push({ geometry: fromTriangles(tris), tone });
  };
  const rand = (k) => hash(`${seed}|${k}`);
  doors.forEach((d, i) => {
    const top = d.topWidth ?? d.width * 0.85, h = d.height;
    const inner = (y) => (d.width + ((top - d.width) * y) / h) / 2 + 0.004; // half the opening at height y
    for (const side of [-1, 1]) {
      // Three blocks to the height, long and short in turn.
      const cut = [0, h * (0.36 + 0.08 * rand(`${i}${side}a`)), h * (0.66 + 0.06 * rand(`${i}${side}b`)), h];
      for (let k = 0; k < 3; k++) {
        const w = S.jamb[(k + (side > 0 ? 1 : 0)) % 2] * (0.88 + 0.24 * rand(`${i}${side}${k}`));
        const y0 = cut[k] + S.joint, y1 = cut[k + 1] - S.joint;
        const q = [[d.at + side * inner(y0), y0], [d.at + side * (inner(y0) + w), y0], [d.at + side * (inner(y1) + w), y1], [d.at + side * inner(y1), y1]];
        block(q.map(([x, y]) => [Math.min(t1, Math.max(t0, x)), y]), 0.92 + 0.16 * rand(`t${i}${side}${k}`));
      }
    }
    const half = Math.min(S.lintel[0] / 2, Math.max(top / 2 + 0.15, Math.min(d.at - t0, t1 - d.at))), deep = S.lintel[1];
    block([[d.at - half, h + S.joint], [d.at + half, h + S.joint], [d.at + half - 0.05 * rand(`l${i}`), h + deep], [d.at - half + 0.06 * rand(`m${i}`), h + deep]], 1.02);
  });
  windows.forEach((w, i) => {
    const y = w.bottom + w.height, half = (w.topWidth ?? w.width) / 2 + 0.11;
    block([[w.at - half, y], [w.at + half, y], [w.at + half - 0.02, y + S.small], [w.at - half + 0.03, y + S.small]], 0.95 + 0.1 * rand(`w${i}`));
  });
  return stones;
}
export const PLASTER = { entry: part('plaster', 'Clay plaster with an ochre-yellow finish, inside a house', 'inferred', 'gibaja2020',
  'Three coats, 2.5 cm, the finish of clay, fine sand and chopped straw: found under the niches of conjunto 14, room 17 (Gibaja, Tomo I p. 329)'), colour: B.wall.plaster };
const YARDS = `${SITE_DATA}/yards.json`;
// The rooms whose plaster is recorded in another colour (yards.json, `plaster`; MP_TRAPPINGS.plaster).
const TINTS = new Map(Object.entries(existsSync(YARDS) ? JSON.parse(readFileSync(YARDS, 'utf8')).plaster : {}).flatMap(([tone, { houses }]) => {
  const z = { entry: part(`plaster-${tone}`, tone === 'red' ? 'Red clay plaster, inside a house' : 'Pale ochre plaster, inside a hall', 'inferred', 'gibaja2020',
    tone === 'red' ? 'Two rooms of the Mortars group were painted red, and thick red clay plaster stood north of the Three Doorways in 1912 (Tomo I pp. 50–52, 329–330); which houses they are is inferred'
      : '3–5 cm of pale ochre plaster, its skin hardened by fire, in one of the halls by the Sacred Rock (Tomo I p. 329); which of the two is a choice'), colour: values(MP_TRAPPINGS).plaster[tone] };
  return houses.map((id) => [id, z]);
}));

/**
 * The plan of an outline: a rectangle in the frame of the side that gives
 * the least area, trimmed from its sides while their outermost strip covers
 * less than three quarters of the outline. { origin, e, d, L, depth } with
 * d = (-e.z, e.x) (the building frame's turn, town.mjs) and L >= depth.
 */
function planOf(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l < 0.5) continue;
    const e = { x: (b.x - a.x) / l, z: (b.z - a.z) / l }, d = { x: -e.z, z: e.x };
    const pe = ring.map((p) => dot(p, e)), pd = ring.map((p) => dot(p, d));
    const box = { u0: Math.min(...pe), u1: Math.max(...pe), v0: Math.min(...pd), v1: Math.max(...pd) };
    const area = (box.u1 - box.u0) * (box.v1 - box.v0);
    if (!best || area < best.area - 1e-6) best = { e, d, box, area };
  }
  const { e, d } = best;
  const box = { ...best.box };
  const S = 0.25;
  const at = (u, v) => ({ x: e.x * u + d.x * v, z: e.z * u + d.z * v });
  const cover = (side) => {
    const [fixedU, lo, hi, w] = side === 'u0' ? [true, box.v0, box.v1, box.u0 + S / 2] : side === 'u1' ? [true, box.v0, box.v1, box.u1 - S / 2]
      : side === 'v0' ? [false, box.u0, box.u1, box.v0 + S / 2] : [false, box.u0, box.u1, box.v1 - S / 2];
    let n = 0, k = 0;
    for (let t = lo + S / 2; t < hi; t += S, n++) { const p = fixedU ? at(w, t) : at(t, w); if (inRing(ring, p.x, p.z)) k++; }
    return n ? k / n : 1;
  };
  const L0 = best.box.u1 - best.box.u0, D0 = best.box.v1 - best.box.v0;
  for (let it = 0; it < 200; it++) {
    const sides = ['u0', 'u1', 'v0', 'v1'].filter((s) => (s[0] === 'u' ? box.u1 - box.u0 > 0.65 * L0 : box.v1 - box.v0 > 0.65 * D0))
      .map((s) => ({ s, c: cover(s) })).sort((p, q) => p.c - q.c);
    if (!sides.length || sides[0].c >= 0.75) break;
    box[sides[0].s] += sides[0].s.endsWith('0') ? S : -S;
  }
  return frame(e, d, box);
}
function frame(e, d, box) {
  let r = { e, d, u0: box.u0, u1: box.u1, v0: box.v0, v1: box.v1 };
  if (r.u1 - r.u0 < r.v1 - r.v0) {
    // The length runs along d: turn the frame a quarter.
    const e2 = d, d2 = { x: -e.x, z: -e.z };
    r = { e: e2, d: d2, u0: box.v0, u1: box.v1, v0: -box.u1, v1: -box.u0 };
  }
  return withSize(r);
}
const withSize = (r) => ({ ...r, origin: { x: r.e.x * r.u0 + r.d.x * r.v0, z: r.e.z * r.u0 + r.d.z * r.v0 }, L: r.u1 - r.u0, depth: r.v1 - r.v0 });
const corners = (r) => [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]].map(([u, v]) => ({ x: r.e.x * u + r.d.x * v, z: r.e.z * u + r.d.z * v }));
const local = (r, p) => ({ u: dot(p, r.e), v: dot(p, r.d) });
const world = (r, u, v) => ({ x: r.e.x * u + r.d.x * v, z: r.e.z * u + r.d.z * v });

/** Distance between two convex quads (0 where they overlap). */
function gapBetween(A, B) {
  const a = corners(A), b = corners(B);
  if (a.some((p) => inRing(b, p.x, p.z)) || b.some((p) => inRing(a, p.x, p.z))) return 0;
  const segD = (p, q, s) => { const vx = q.x - p.x, vz = q.z - p.z, l2 = vx * vx + vz * vz; const t = Math.max(0, Math.min(1, ((s.x - p.x) * vx + (s.z - p.z) * vz) / l2)); return Math.hypot(p.x + vx * t - s.x, p.z + vz * t - s.z); };
  const cross = (p, q, r, s) => { const o = (a1, b1, c1) => Math.sign((b1.x - a1.x) * (c1.z - a1.z) - (b1.z - a1.z) * (c1.x - a1.x)); return o(p, q, r) !== o(p, q, s) && o(r, s, p) !== o(r, s, q); };
  let m = Infinity;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const [p, q] = [a[i], a[(i + 1) % 4]], [r, s] = [b[j], b[(j + 1) % 4]];
    if (cross(p, q, r, s)) return 0;
    m = Math.min(m, segD(p, q, r), segD(r, s, p));
  }
  return m;
}

/**
 * @param floors Map claim key -> { y, pad, on, claims } (../llaqta/build.mjs)
 * @param plans the frozen plans (../llaqta/plan.mjs)
 * @param designed (x, z) -> { y, kind, ... } | null: the designed ground
 * @param groundAt (x, z) -> y: designed ground, else the surface model
 * @returns {{ parts, report }}
 */
export function llaqtaHouses({ floors, designed, groundAt, plans: areas = [] }) {
  const F = loadFeatures();
  const claims = F.features.filter((f) => f.layer === LAYER && f.kind === 'claim' && f.ring);
  const P = B.plan;
  const skipped = [];
  const level = (x, z) => designed(x, z)?.y ?? groundAt(x, z);

  // --- Plans ----------------------------------------------------------------
  const plans = [];
  for (const f of claims) {
    if (STAGE3[f.id]) { skipped.push({ id: f.id, why: `stage 3: ${STAGE3[f.id]}` }); continue; }
    const fl = floors.get(f.key);
    if (!fl) { skipped.push({ id: f.id, why: 'no pad' }); continue; }
    let r = planOf(f.ring);
    if (f.id === MORTARS) {
      // Puelles's wayrana doble, centred on the outline: its front (along
      // the ridge) across the outline's short side.
      const [front, side] = B.wayrana.morteros;
      const L = front + 2 * B.wall.thickness, D = side;
      const c = { u: (r.u0 + r.u1) / 2, v: (r.v0 + r.v1) / 2 };
      r = withSize({ e: r.d, d: { x: -r.e.x, z: -r.e.z }, u0: c.v - L / 2, u1: c.v + L / 2, v0: -c.u - D / 2, v1: -c.u + D / 2 });
    }
    plans.push({ f, fl, r, trimmed: 0, area0: r.L * r.depth });
  }

  // The frozen plans' houses, in the frame whose length is the longer side and
  // whose front holds the doorways where a long side has them.
  const fixed = areas.flatMap((a) => a.houses.map((h) => {
    const c = h.ring, len = (k) => Math.hypot(c[(k + 1) % 4].x - c[k % 4].x, c[(k + 1) % 4].z - c[k % 4].z);
    const long = len(0) + len(2) >= len(1) + len(3) ? [0, 2] : [1, 3], on = (k) => h.doors.filter((d) => d.side === k).length + ((h.open ?? []).includes(k) ? 1 : 0);
    const f = on(long[0]) > on(long[1]) ? long[0] : long[1], back = (f + 2) % 4; // the back runs along e, the front opposite to it
    const L = (len(back) + len(f)) / 2, depth = (len(back + 1) + len(f + 1)) / 2, o = c[back], q = c[(back + 1) % 4], l = len(back);
    const e = { x: (q.x - o.x) / l, z: (q.z - o.z) / l }, d = { x: -e.z, z: e.x }, u0 = dot(o, e), v0 = dot(o, d);
    const mid = (k) => { const g = h.tops?.[k]?.[0]; return Number.isFinite(g) ? g - h.y : 0; };
    return { fixed: h, area: a, fl: { y: h.y }, r: withSize({ e, d, u0, u1: u0 + L, v0, v1: v0 + depth }), side: { back, front: f, end0: (back + 3) % 4, end1: (back + 1) % 4 },
      // A sketch may give the eave, read off the gables' shoulders; else the walls' tops, no lower than the wall's own.
      eave: h.eave ?? Math.min(3.2, Math.max(B.wall.eave, mid(back), mid(f))) };
  }));

  // --- Clear the ground ----------------------------------------------------------
  // Conflicts: inside the walls, ground off the floor; within 0.7 m outside,
  // ground over the thatch's eave.
  const conflicts = (r, y) => {
    let n = 0;
    const S = 0.25;
    for (let u = r.u0 - 0.7; u <= r.u1 + 0.7; u += S) {
      for (let v = r.v0 - 0.7; v <= r.v1 + 0.7; v += S) {
        const inside = u > r.u0 + 0.1 && u < r.u1 - 0.1 && v > r.v0 + 0.1 && v < r.v1 - 0.1;
        const out = u < r.u0 || u > r.u1 || v < r.v0 || v > r.v1;
        if (!inside && !out) continue;
        const p = world(r, u, v), g = level(p.x, p.z);
        if (inside ? Math.abs(g - y) > P.clearance : g > y + B.wall.eave - 0.6) n++;
      }
    }
    return n;
  };
  const trim = (r, side, k) => withSize({ ...r, [side]: r[side] + (side.endsWith('0') ? k : -k) });
  const fits = (p, r) => r.L >= (1 - P.shrink) * p.L0 && r.depth >= (1 - P.shrink) * p.D0 && r.L >= 2.5 && r.depth >= 2.4;
  for (const p of plans) {
    p.L0 = p.r.L; p.D0 = p.r.depth;
    if (p.f.id === MORTARS) continue;
    let c = conflicts(p.r, p.fl.y);
    p.conflicts0 = c;
    while (c > 0) {
      let best = null;
      for (const s of ['u0', 'u1', 'v0', 'v1']) {
        const r2 = trim(p.r, s, 0.25);
        if (!fits(p, r2)) continue;
        const c2 = conflicts(r2, p.fl.y);
        const loss = s[0] === 'u' ? r2.depth : r2.L;
        if (!best || c2 < best.c || (c2 === best.c && loss < best.loss)) best = { r: r2, c: c2, loss };
      }
      if (!best || best.c >= c && best.c > 0 && p.trimmed > 8) break;
      p.r = best.r; c = best.c; p.trimmed++;
    }
    p.conflicts = c;
    if (c > 0) p.skip = `ground crosses it (${c} samples left after shortening by ${(1 - p.r.L * p.r.depth / p.area0) * 100 | 0} %)`;
  }

  // --- Neighbours apart ------------------------------------------------------------
  const live = () => plans.filter((p) => !p.skip);
  for (let pass = 0; pass < 3; pass++) {
    const L = live();
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const A = L[i], Bp = L[j];
      if (A.skip || Bp.skip || gapBetween(A.r, Bp.r) >= P.gap - 1e-3) continue;
      // Shorten the smaller from the side facing the other, as little as clears the gap.
      const [s, o] = A.r.L * A.r.depth < Bp.r.L * Bp.r.depth ? [A, Bp] : [Bp, A];
      let done = false;
      for (const who of [s, o]) {
        const other = who === s ? o : s;
        let best = null;
        for (const side of ['u0', 'u1', 'v0', 'v1']) {
          for (let k = 0.25; k <= 4; k += 0.25) {
            const r2 = trim(who.r, side, k);
            if (!fits(who, r2)) break;
            if (gapBetween(r2, other.r) >= P.gap - 1e-3 && conflicts(r2, who.fl.y) <= who.conflicts) { if (!best || k < best.k) best = { r: r2, k }; break; }
          }
        }
        if (best) { who.r = best.r; done = true; break; }
      }
      if (!done) s.skip = `overlaps ${o.f.id} and cannot be drawn ${P.gap} m apart`;
    }
  }

  // The rules' houses give way to the plans'.
  for (const p of live()) for (const q of fixed) {
    if (p.skip || gapBetween(p.r, q.r) >= P.gap - 1e-3) continue;
    let best = null;
    for (const side of ['u0', 'u1', 'v0', 'v1']) for (let k = 0.25; k <= 4; k += 0.25) {
      const r2 = trim(p.r, side, k);
      if (!fits(p, r2)) break;
      if (gapBetween(r2, q.r) >= P.gap - 1e-3) { if (!best || k < best.k) best = { r: r2, k }; break; }
    }
    if (best) { p.r = best.r; p.trimmed++; } else p.skip = `overlaps ${q.fixed.key}`;
  }

  // --- Doors --------------------------------------------------------------------------
  const inOther = (p, q) => [...live(), ...fixed].some((o) => o !== p && (() => { const l = local(o.r, q); return l.u > o.r.u0 - 0.3 && l.u < o.r.u1 + 0.3 && l.v > o.r.v0 - 0.3 && l.v < o.r.v1 + 0.3; })());
  const padCentre = new Map();
  for (const p of live()) {
    const c = add(p.r.origin, p.r.e, p.r.L / 2), m = add(c, p.r.d, p.r.depth / 2);
    const q = padCentre.get(p.fl.pad) ?? { x: 0, z: 0, n: 0 };
    padCentre.set(p.fl.pad, { x: q.x + m.x, z: q.z + m.z, n: q.n + 1 });
  }
  // How open the ground is before a side: level with the floor, not in another building.
  const sideOpen = (p, side, from, to) => {
    const r = p.r;
    const out = [];
    for (let t = from; t <= to + 1e-6; t += 0.5) {
      let ok = 0;
      for (const o of [0.6, 1.2]) {
        const [u, v] = side === 'front' ? [r.u0 + t, r.v1 + o] : side === 'back' ? [r.u0 + t, r.v0 - o] : side === 'end0' ? [r.u0 - o, r.v0 + t] : [r.u1 + o, r.v0 + t];
        const q = world(r, u, v);
        if (Math.abs(level(q.x, q.z) - p.fl.y) <= P.clearance && !inOther(p, q)) ok++;
      }
      out.push({ t, ok: ok / 2 });
    }
    return out;
  };
  const report = { built: { house: 0, hall: 0, wayrana: 0, 'wayrana-doble': 0 }, trimmed: [], doorless: [], endDoor: 0, doors: 0, houses: [] };
  const col = new Collector({ heightAt: groundAt }, () => false, () => Infinity, { foot: { height: B.wall.foot[0], colour: B.wall.foot[1] } });
  // The foundation goes down to the lowest ground round the walls.
  col.ground = (frm, pl, L, depth) => {
    const [c, s] = [Math.cos(pl.theta), Math.sin(pl.theta)];
    let min = Infinity;
    for (let x = 0; x <= L + 1e-6; x += 0.5) for (const z of [0, depth]) min = Math.min(min, groundAt(pl.x + x * c + z * s, pl.z - x * s + z * c));
    for (let z = 0; z <= depth + 1e-6; z += 0.5) for (const x of [0, L]) min = Math.min(min, groundAt(pl.x + x * c + z * s, pl.z - x * s + z * c));
    return { floor: 0, foundation: 0.3 - min };
  };

  for (const p of [...live(), ...fixed]) {
    const h = p.fixed ?? null, fl = p.fl, f = h ? { id: h.key, key: h.key } : p.f;
    let r = p.r;
    const id = f.id.slice(1);
    const t0 = h ? h.thickness : B.wall.thickness;
    const t = Math.max(B.wall.minThickness, Math.min(t0, (r.depth - B.wall.clearMin) / 2));
    const kind = h?.form === 'wayrana-doble' ? 'wayrana-doble' : h?.open?.length ? 'wayrana' : f.id === GUARDHOUSE ? 'wayrana' : f.id === MORTARS ? 'wayrana-doble' : r.L >= 18 ? 'hall' : 'house';
    // The side the doorways (or the open side) face.
    const run = r.L - 2 * t;
    const centre = padCentre.get(fl.pad);
    const mid = add(add(r.origin, r.e, r.L / 2), r.d, r.depth / 2);
    const others = centre && centre.n > 1 ? { x: (centre.x - mid.x) / (centre.n - 1), z: (centre.z - mid.z) / (centre.n - 1) } : null;
    const score = (side) => {
      const s = side === 'front' || side === 'back' ? sideOpen(p, side, t + 0.5, r.L - t - 0.5) : sideOpen(p, side, t + 0.5, r.depth - t - 0.5);
      const open = s.reduce((a, q) => a + q.ok, 0) / Math.max(1, s.length);
      const n = side === 'front' ? r.d : side === 'back' ? { x: -r.d.x, z: -r.d.z } : side === 'end0' ? { x: -r.e.x, z: -r.e.z } : r.e;
      const court = others ? Math.max(0, dot(n, others) / (Math.hypot(others.x, others.z) || 1)) : 0;
      return { side, s, open, value: (open + 0.25 * court) * (side.startsWith('end') ? 0.6 : 1) };
    };
    const sides = h ? [{ side: 'front', s: [], open: 1 }] : (kind === 'wayrana-doble' ? ['front'] : kind === 'wayrana' ? ['front', 'back'] : ['front', 'back', 'end0', 'end1']).map(score).sort((a, b) => b.value - a.value);
    let pick = sides[0];
    if (pick.side === 'back') {
      // Turn the frame half round so that the chosen side is the front.
      r = withSize({ e: { x: -r.e.x, z: -r.e.z }, d: { x: -r.d.x, z: -r.d.z }, u0: -r.u1, u1: -r.u0, v0: -r.v1, v1: -r.v0 });
      p.r = r;
      pick = { ...pick, side: 'front', s: pick.s.map((q) => ({ ...q, t: r.L - q.t })).reverse() };
    }
    // Doorways along the side, each moved to the nearest open stretch.
    const place = (count, s, length) => {
      const out = [];
      for (let i = 0; i < count; i++) {
        const want = (length * (i + 1)) / (count + 1);
        const good = s.filter((q) => q.ok >= 0.5 && q.t > t + DOOR.width / 2 + 0.2 && q.t < length - t - DOOR.width / 2 - 0.2
          && out.every((d) => Math.abs(d.at - q.t) > DOOR.width + 0.8));
        const q = good.sort((a, b) => Math.abs(a.t - want) - Math.abs(b.t - want))[0];
        out.push({ ...DOOR, at: q ? q.t : want });
      }
      return out.map((d) => ({ ...d, at: d.at - t })); // building() counts the front from the room's start
    };
    const [one, two, per] = B.door.count;
    const doorCount = run <= one ? 1 : run <= two ? 2 : Math.max(3, Math.round(run / per));
    let front = [];
    const endDoors = [[], []], backDoors = [];
    if (h) {
      // As measured: `s` runs along the side from its first corner, round the ring.
      for (const d of h.doors) {
        const D = { ...DOOR, ...(d.width ? { width: d.width, topWidth: DOOR.topWidth + d.width - DOOR.width } : {}) };
        const { back, front: f0, end0 } = p.side;
        if (d.side === back) backDoors.push({ ...D, at: d.s - t });
        else if (d.side === f0) front.push({ ...D, at: r.L - d.s - t });
        else if (d.side === end0) endDoors[0].push({ ...D, at: r.depth - d.s - t });
        else endDoors[1].push({ ...D, at: d.s - t });
      }
      report.doors += h.doors.length; report.endDoor += endDoors.flat().length ? 1 : 0;
    } else if (kind === 'house' || kind === 'hall') {
      if (pick.open < 0.15) report.doorless.push(f.id);
      if (pick.side === 'front') front = place(doorCount, pick.s, r.L);
      else {
        report.endDoor++;
        // Both end walls run along d from the back; their doorways count from the room's start, as on the front.
        endDoors[pick.side === 'end0' ? 0 : 1] = place(1, pick.s, r.depth);
      }
      report.doors += front.length + endDoors.flat().length;
    }
    // The plan's windows, in the side each is in, `at` as building() counts there.
    const holes = { front: [], back: [], ends: [[], []] };
    for (const w of h?.windows ?? []) {
      const o = { bottom: w.sill - fl.y, height: w.head - w.sill, width: w.width }, { back, front: f0, end0 } = p.side;
      if (w.side === back) holes.back.push({ ...o, at: w.s - t });
      else if (w.side === f0) holes.front.push({ ...o, at: r.L - w.s - t });
      else if (w.side === end0) holes.ends[0].push({ ...o, at: r.depth - w.s });
      else holes.ends[1].push({ ...o, at: w.s });
    }
    const spacing = B.niche.spacing;
    const fit = {
      backNiches: Math.max(1, Math.floor(run / spacing)), endNiches: r.depth - 2 * t > 4 ? 2 : 1, frontNiches: true, gablePegs: true, legs: false, endDoors, windows: holes,
      // A side the plan shares with a neighbour's gable wall has no wall of its own.
      noEnds: (h?.shared ?? []).map((k) => (k === p.side.end0 ? 0 : k === p.side.end1 ? 1 : null)),
    };
    const spec = { L: r.L, depth: r.depth, thickness: t, eave: h ? p.eave : B.wall.eave, roof: 'gable', pitch: (h?.pitch ?? B.roof.pitch) * DEG, front, back: { doors: backDoors }, fit, dims: DIMS, use: 'house' };
    if (kind === 'wayrana') { fit.open = ['front']; spec.front = []; }
    if (kind === 'wayrana-doble') {
      const [, side, rise] = B.wayrana.morteros;
      const [size] = B.wayrana.pillar;
      spec.pitch = h ? Math.atan(Math.max(1, Math.max(...[p.side.end0, p.side.end1].map((k) => h.tops[k]?.[1] ?? 0)) - fl.y - p.eave) / (r.depth / 2)) : Math.atan(rise / (side / 2));
      spec.frontBoth = true;
      spec.back = { doors: [] };
      spec.divider = { thickness: t };
      Object.assign(fit, { open: ['front', 'back'], pillars: [{ side: 'front', at: run / 2, size }, { side: 'back', at: run / 2, size }], backNiches: 2, endNiches: 1, frontNiches: false });
    }
    const label = {
      house: 'House (wasi)', hall: 'Hall (kallanka)',
      wayrana: 'Guardhouse (Casa del Guardián): a three-walled wayrana', 'wayrana-doble': 'Wayrana doble of the Mortars group',
    }[kind];
    const ref = h ? `${p.area.label}: walls${h.doors.some((d) => d.evidence === 'measured') ? ' and doorways' : ''} where the 2005 laser scan shows them (data/sites/machu-picchu/plan/${p.area.sector}.json)${h.doors.some((d) => d.evidence === 'inferred') ? ', a doorway inferred' : ''}${h.note ? `; ${h.note}` : ''}. Granite fieldstone in clay mortar battered 4° (Puelles, Tomo I pp. 418, 432); eaves at ${p.eave.toFixed(1)} m`
      : `OpenStreetMap way ${id}: the outline${p.trimmed ? ', shortened clear of the ground round it' : ''}. Granite fieldstone in clay mortar, ${t.toFixed(2)} m thick and battered 4°, eaves at ${B.wall.eave} m (Puelles, Tomo I pp. 418, 432)`
      + (kind === 'wayrana' ? '; three walls (Wright and Valencia, Tomo I p. 336)' : kind === 'wayrana-doble' ? '; measured by Puelles (Tomo I pp. 435–437)' : '');
    const walls = { key: f.key, label: h?.label ?? label, kind: 'building', evidence: h || kind === 'wayrana-doble' ? 'measured' : 'sourced', source: h ? p.area.source : kind === 'wayrana-doble' ? 'puelles2020' : 'osm', ref, pattern: 'house' };
    // The inner faces take the plaster: faces whose normal, followed half a
    // metre, enters the room (niche backs too, not their jambs).
    const room = { t, L: r.L, depth: r.depth, divider: spec.divider?.thickness ?? 0, open: new Set(fit.open ?? []) };
    const zones = {
      slices: [],
      classify(c, n) {
        if (Math.abs(n.y) > 0.7) return null;
        const q = local(r, c), u = q.u - r.u0, v = q.v - r.v0;
        const h = Math.hypot(n.x, n.z) || 1, nu = (n.x * r.e.x + n.z * r.e.z) / h, nv = (n.x * r.d.x + n.z * r.d.z) / h;
        const inRoom = (a, b, m) => a > room.t + m && a < room.L - room.t - m && b > (room.open.has('back') ? -1 : room.t) + m && b < (room.open.has('front') ? room.depth + 1 : room.depth - room.t) - m
          && !(room.divider && Math.abs(b - room.depth / 2) < room.divider / 2 + m);
        if (inRoom(u, v, 0.05)) return null; // pegs and pillars standing in the room
        return inRoom(u + 0.5 * nu, v + 0.5 * nv, 0) ? TINTS.get(f.id) ?? PLASTER : null;
      },
    };
    const pl = { theta: Math.atan2(-r.e.z, r.e.x), x: r.origin.x, z: r.origin.z };
    const colour = GRANITE.map((c) => c * (0.92 + 0.16 * hash(f.key)));
    addBuilding(col, SCENE_FRAME, pl, { ...spec, entries: { ...ENTRIES, walls }, zones }, colour, f.key, fl.y);
    // The purlins and the pierced stones they are tied to (../llaqta/gables.mjs).
    const ties = gableTies({ L: r.L, depth: r.depth, eave: spec.eave, pitch: spec.pitch, t, batter: Math.tan(B.wall.batter.outer * DEG), ends: [0, 1].map((k) => !fit.noEnds.includes(k)),
      roof: DIMS.roof, peg: B.peg.gableSpacing, seed: Math.round(hash(f.key) * 997) }, TIES);
    const bare = (list) => list.map((g) => setDown(g.toNonIndexed(), pl));
    col.add('timber', SCENE_FRAME, bare(ties.purlins), TIMBER.map((c) => c * (0.9 + 0.2 * hash(`${f.key}p`))), fl.y, ENTRIES.purlins);
    col.add('timber', SCENE_FRAME, bare(ties.ends), TIMBER.map((c, i) => (c + MP_WOOD[i]) / 2), fl.y, ENTRIES.purlins);
    col.add('timber', SCENE_FRAME, bare(ties.cords), CORD, fl.y, ENTRIES.ties);
    col.add('walls', SCENE_FRAME, bare(ties.eyes), colour.map((c) => c * 1.06), fl.y, ENTRIES.eyes);
    // The dressed stones of the openings, on each wall's outer face.
    const neg = (v) => ({ x: -v.x, z: -v.z });
    const lean = Math.tan(B.wall.batter.outer * DEG);
    const shift = (list) => list.map((o) => ({ ...o, at: o.at + t }));
    const faces = [
      [{ at: add(r.origin, r.d, r.depth), along: r.e, out: r.d, t0: 0.1, t1: r.L - 0.1 }, shift(spec.front), shift(holes.front)],
      [{ at: r.origin, along: r.e, out: neg(r.d), t0: 0.1, t1: r.L - 0.1 }, shift(spec.back.doors ?? []), shift(holes.back)],
      [{ at: r.origin, along: r.d, out: neg(r.e), t0: 0.1, t1: r.depth - 0.1 }, shift(endDoors[0]), []],
      [{ at: add(r.origin, r.e, r.L), along: r.d, out: r.e, t0: 0.1, t1: r.depth - 0.1 }, shift(endDoors[1]), []],
    ];
    for (const [face, doors, windows] of faces) {
      for (const st of dressedStones({ ...face, lean }, doors, windows, `${f.key}|${face.out.x.toFixed(2)}`)) {
        col.add('walls', SCENE_FRAME, st.geometry, colour.map((c) => c * st.tone), fl.y, DRESSED);
      }
    }
    report.built[kind]++;
    // Where each doorway is (scene x, z, the way out), for checks and the life layer.
    report.houses.push({ id: f.id, kind, y: fl.y, L: r.L, depth: r.depth, frame: { origin: r.origin, e: r.e, d: r.d }, doors: [
      ...front.map((d) => ({ ...add(add(r.origin, r.e, t + d.at), r.d, r.depth), out: { ...r.d } })),
      ...backDoors.map((d) => ({ ...add(r.origin, r.e, t + d.at), out: { x: -r.d.x, z: -r.d.z } })),
      ...endDoors.flatMap((ds, k) => ds.map((d) => ({ ...add(add(r.origin, r.d, t + d.at), r.e, k ? r.L : 0), out: k ? { ...r.e } : { x: -r.e.x, z: -r.e.z } }))),
    ] });
    if (p.trimmed) report.trimmed.push(`${f.id} ${p.L0.toFixed(1)}×${p.D0.toFixed(1)} → ${r.L.toFixed(1)}×${r.depth.toFixed(1)} m`);
  }
  monumentRoofs(col, ENTRIES);
  for (const p of plans) if (p.skip) skipped.push({ id: p.f.id, why: p.skip });
  const summary = `llaqta houses: ${Object.entries(report.built).map(([k, n]) => `${n} ${k}`).join(', ')}; ${report.doors} doorways (${report.endDoor} in a gable end); `
    + `${report.trimmed.length} shortened; ${skipped.length} left out: ${skipped.map((s) => `${s.id} (${s.why})`).join('; ')}`
    + (report.doorless.length ? `; doorways onto little level ground: ${report.doorless.join(', ')}` : '');
  console.log(summary);
  if (report.trimmed.length) console.log(`llaqta houses shortened: ${report.trimmed.join('; ')}`);

  const W = col.build('walls'), R = col.build('roofs'), Tm = col.build('timber'), Fr = col.build('fringe');
  return {
    report: { ...report, skipped },
    parts: [
      W && { name: 'llaqta-houses', label: 'Houses of Machu Picchu', article: ARTICLE, evidence: 'sourced', ...W, surface: 'plaster', collide: 'solid',
        footprint: 0.6, bias: 0.02, sky: 0.5, atlas: { texel: 0.1, k: 2 }, smooth: { radius: 2.4, vertical: 0.4 }, skyFootprint: 0.5 },
      R && { name: 'llaqta-roofs', label: 'Thatched roofs of Machu Picchu', article: ARTICLE, evidence: 'inferred', ...R, surface: 'thatch', collide: 'solid', footprint: 1.25,
        bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.12 }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
      Fr && { name: 'llaqta-fringe', label: 'Thatched roofs of Machu Picchu', article: ARTICLE, evidence: 'inferred', ...Fr, surface: 'thatch', collide: false, smooth: EAVE_LIGHT, footprint: 0.05,
        bias: 0.01, sky: 1 / 3 },
      Tm && { name: 'llaqta-timber', label: 'Roof frames of Machu Picchu', article: ARTICLE, evidence: 'sourced', ...Tm, collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
    ].filter(Boolean),
  };
}

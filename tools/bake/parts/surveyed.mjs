// Structures from the feature layers (data/sites/<site>/features/, stage 3 of the order
// in its README): walls, buildings and their openings, built on the edited
// ground. Dimensions a feature gives are used as given; the rest come from
// the parameter registry (src/shared/params/town.js), as in the typological
// town. Every vertex carries the key of the feature it builds, so the viewer
// can name the feature and show its own evidence.
//
// How traced pieces fit together, following Protzen's plans of block 7
// (Fig. 2.13): a building whose long side runs along a traced compound wall
// uses that wall as its back wall; a wall running through a building's middle
// (house C over the party wall) becomes its divider; walls lean towards the
// kancha they enclose. What the tracing does not record (niches, vents,
// windows, pegs, rings) follows the pattern Protzen describes for each
// building type, as in the typology, and counts as inferred.
//
// Kinds the bake does not build yet are counted and reported, not dropped
// silently.

import { EAVE_LIGHT } from '../town/thatch.mjs';
import { TOWN, values } from '../../../src/shared/params/index.js';
import { inRing, loadFeatures } from '../features.mjs';
import { wall } from '../town/shapes.mjs';
import { addBuilding, ARRIS, baseHeight, Collector, nicheRow, SCENE_FRAME, streetFaces } from './town.mjs';
import { loadTerrain } from './terrain.mjs';
import { TEMPLE_LAYER } from './temple.mjs';
import { WATER_LAYER } from './water.mjs';
import { PUMATALLIS_LAYER } from './pumatallis.mjs';
import { STOREHOUSE_LAYER } from './storehouses.mjs';

const T = values(TOWN);
const DEG = Math.PI / 180;
const LEAN = Math.tan(T.batter.outer * DEG);
// Kinds handled elsewhere: claims and kanchas keep the generators out,
// surfaces edit the ground, openings are cut into walls and buildings.
const ELSEWHERE = new Set(['claim', 'kancha', 'surface', 'opening']);
const BUILT = new Set(['wall', 'building']);
// Layers another part builds whole: the Temple of the Sun (./temple.mjs), the
// water works (./water.mjs), the Pumatallis (./pumatallis.mjs) and the
// storehouses on Pinkuylluna (./storehouses.mjs).
const OWN_PART = new Set([TEMPLE_LAYER, WATER_LAYER, PUMATALLIS_LAYER, STOREHOUSE_LAYER]);
const SNAP = 1.5; // m: an opening further than this from any wall is not placed

const hash = (s) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const plaster = (key) => T.albedo.plaster[hash(key) < 0.5 ? 0 : 1]; // the two clays of the town
const dot = (p, v) => p.x * v.x + p.z * v.z;
const add = (p, v, k = 1) => ({ x: p.x + v.x * k, z: p.z + v.z * k });

/** Door spec for shapes.wall from an opening feature, `at` metres along its wall. */
function doorSpec(o, at) {
  const type = o.attr('type', 'door');
  const base = type === 'gate' || type === 'double-jamb' ? T.gate : T.door;
  const width = o.attr('width', base.width);
  // Wide openings (the open fronts of halls A) rise to 2.5 m, as in the typology.
  const height = o.attr('height', width > 2 ? 2.5 : base.height);
  return { at, width, topWidth: o.attr('topWidth', width > 2 ? width * 0.95 : Math.min(base.topWidth ?? Infinity, width * 0.85)), height, doubleJamb: type === 'double-jamb' };
}

/**
 * Oriented bounding rectangle of a ring, aligned with its longest edge:
 * { origin, e (unit, along the length), d (unit, across), L, depth }, with
 * d = (-e.z, e.x) so that it matches the building frame's rotation.
 */
function rectangle(ring) {
  let e = null, best = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l > best) { best = l; e = { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; }
  }
  return frameRect(ring, e);
}
function frameRect(ring, e) {
  const d = { x: -e.z, z: e.x };
  const pe = ring.map((p) => dot(p, e)), pd = ring.map((p) => dot(p, d));
  const [e0, e1, d0, d1] = [Math.min(...pe), Math.max(...pe), Math.min(...pd), Math.max(...pd)];
  return { origin: { x: e.x * e0 + d.x * d0, z: e.z * e0 + d.z * d0 }, e, d, L: e1 - e0, depth: d1 - d0 };
}
const flip = (r) => frameRect([r.origin, add(r.origin, r.e, r.L), add(add(r.origin, r.e, r.L), r.d, r.depth), add(r.origin, r.d, r.depth)],
  { x: -r.e.x, z: -r.e.z });

/**
 * `anchors`, if given, receives the houses and courtyards built here, for the
 * life layer (./life.mjs).
 */
export function surveyedParts({ anchors = null } = {}) {
  const { ground } = loadTerrain();
  const F = loadFeatures();
  const col = new Collector(ground);
  const unbuilt = {};
  for (const f of F.features) if (!BUILT.has(f.kind) && !ELSEWHERE.has(f.kind) && !OWN_PART.has(f.layer)) unbuilt[f.kind] = (unbuilt[f.kind] ?? 0) + 1;
  const kanchas = F.byKind('kancha');

  // --- Wall segments ---------------------------------------------------------
  const walls = F.byKind('wall').filter((f) => !OWN_PART.has(f.layer)).map((f) => {
    const thickness = f.attr('thickness', T.perimeter.thickness);
    const pts = f.points;
    const closed = pts.length > 3 && Math.hypot(pts[0].x - pts.at(-1).x, pts[0].z - pts.at(-1).z) < 0.5;
    const centroid = pts.reduce((acc, p) => add(acc, p, 1 / pts.length), { x: 0, z: 0 });
    const segments = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 0.05) continue;
      const s = { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
      const n = { x: -s.z, z: s.x };
      // Lean towards the kancha on one side; a wall between two (or none, on
      // an open line) thins symmetrically; a closed outline leans inwards.
      const mid = add(a, s, l / 2);
      const side = (k) => kanchas.some((K) => inRing(K.ring, ...Object.values(add(mid, n, k * (thickness / 2 + 1)))));
      const [left, right] = [side(1), side(-1)];
      let inward = n, symmetric = false;
      if (left !== right) inward = left ? n : { x: -n.x, z: -n.z };
      else if (closed && !left) inward = dot({ x: centroid.x - mid.x, z: centroid.z - mid.z }, n) > 0 ? n : { x: -n.x, z: -n.z };
      else symmetric = true;
      const ends = closed || (i > 0 && i + 2 < pts.length) ? [true, true] : [i > 0, i + 2 < pts.length];
      segments.push({ f, id: `${f.key}#${i}`, a, b, s, l, inward, symmetric, thickness,
        ext0: ends[0] ? thickness / 2 : 0, ext1: ends[1] ? thickness / 2 : 0, cutouts: [] });
    }
    return { f, thickness, segments };
  });
  const segments = walls.flatMap((w) => w.segments);

  // --- Buildings: back wall, divider, hosts for openings --------------------------
  const along = (seg, p) => dot({ x: p.x - seg.a.x, z: p.z - seg.a.z }, seg.s);
  const off = (seg, p) => dot({ x: p.x - seg.a.x, z: p.z - seg.a.z }, { x: -seg.s.z, z: seg.s.x });
  const parallel = (seg, e) => Math.abs(dot(seg.s, e)) > 0.985;
  /** Traced wall segment running along the line p + e·t (t in 0..L) within `tol`. */
  const runsAlong = (p, e, L, tol) => segments.find((seg) => parallel(seg, e)
    && Math.abs(off(seg, add(p, e, L / 2))) < tol
    && Math.min(along(seg, p), along(seg, add(p, e, L))) < seg.l - L * 0.25
    && Math.max(along(seg, p), along(seg, add(p, e, L))) > L * 0.25);

  const hosts = [];
  const buildings = F.byKind('building').filter((f) => !OWN_PART.has(f.layer)).map((f) => {
    let r = rectangle(f.ring);
    const t = f.attr('thickness', T.inner);
    // A compound wall along the front side? Turn the frame so it is the back.
    const sideWall = (rr, z) => runsAlong(add(rr.origin, rr.d, z), rr.e, rr.L, 1.2);
    if (!sideWall(r, 0) && sideWall(r, r.depth)) r = flip(r);
    const backWall = sideWall(r, 0);
    let divider = null;
    if (backWall) {
      // The footprint runs to about the compound wall's outer face; the
      // building's frame starts exactly there, and the wall is its back
      // (`backFace`), as in the typology.
      const shift = Math.min(r.depth * 0.4, Math.max(-0.5, dot({ x: backWall.a.x - r.origin.x, z: backWall.a.z - r.origin.z }, r.d) - backWall.thickness / 2));
      r = { ...r, origin: add(r.origin, r.d, shift), depth: r.depth - shift };
    } else {
      // A wall through the middle, along the length: the party wall under house C.
      const mid = runsAlong(add(r.origin, r.d, r.depth / 2), r.e, r.L, 1.0);
      if (mid) {
        divider = { thickness: mid.thickness };
        // The divider is built with the house, up to the ridge: cut the wall there.
        const a0 = along(mid, r.origin), a1 = along(mid, add(r.origin, r.e, r.L));
        mid.cutouts.push([Math.min(a0, a1) + 0.05, Math.max(a0, a1) - 0.05]);
      }
    }
    const at = (x, z) => add(add(r.origin, r.e, x), r.d, z);
    const mk = (id, a, s, l, ext0) => { const h = { id: `${f.key}#${id}`, a, s, l, ext0, b: add(a, s, l) }; hosts.push(h); return h; };
    const sides = {
      front: mk('front', at(0, r.depth), r.e, r.L, -t),
      back: backWall ? null : mk('back', at(0, 0), r.e, r.L, -t),
      end0: mk('end0', at(0, 0), r.d, r.depth, -(backWall ? 0.05 : t)),
      end1: mk('end1', at(r.L, 0), r.d, r.depth, -(backWall ? 0.05 : t)),
    };
    return { f, r, t, backWall, divider, sides };
  });
  // Wall segments host openings too (gates).
  for (const seg of segments) hosts.push({ ...seg, ext0: seg.ext0 });

  // --- Openings ---------------------------------------------------------------
  const doorsOf = new Map(); // host id -> [door]
  const unplaced = [];
  for (const o of F.byKind('opening')) {
    const p = o.points[0];
    let best = null;
    for (const h of hosts) {
      const u = along(h, p);
      if (u < 0 || u > h.l) continue;
      const d = Math.abs(off(h, p));
      if (d < SNAP && (!best || d < best.d)) best = { h, u, d };
    }
    const type = o.attr('type', 'door');
    if (!best || type === 'window' || type === 'niche') { unplaced.push(o.key); continue; }
    // `at` counts from the start of the built wall, which begins ext0 earlier.
    if (!doorsOf.has(best.h.id)) doorsOf.set(best.h.id, []);
    doorsOf.get(best.h.id).push(doorSpec(o, best.u + best.h.ext0));
  }

  // --- Build walls ---------------------------------------------------------------
  const nearBuildingEnd = (p) => buildings.some(({ r }) => {
    const u = dot({ x: p.x - r.origin.x, z: p.z - r.origin.z }, r.e), v = dot({ x: p.x - r.origin.x, z: p.z - r.origin.z }, r.d);
    return v > -1.5 && v < r.depth + 0.5 && (Math.abs(u) < 0.9 || Math.abs(u - r.L) < 0.9);
  });
  for (const { f, thickness, segments: segs } of walls) {
    const height = f.attr('height', T.perimeter.height);
    // Deeper than the trench, so that no gap shows where a building's level
    // platform (../town/platforms.mjs) lowers the ground beside the wall.
    const foundation = f.attr('foundationDepth', T.foundation) + 1.0;
    const color = plaster(f.key);
    for (const seg of segs) {
      const n = seg.inward;
      // Pieces of the segment outside cut-outs (dividers built with houses).
      let pieces = [[-seg.ext0, seg.l + seg.ext1]];
      for (const [c0, c1] of seg.cutouts) pieces = pieces.flatMap(([u0, u1]) => [[u0, Math.min(u1, c0)], [Math.max(u0, c1), u1]]).filter(([u0, u1]) => u1 - u0 > 0.2);
      const doors = doorsOf.get(seg.id) ?? [];
      for (const [u0, u1] of pieces) {
        const len = u1 - u0;
        // The feature gives the centreline; shapes.wall takes the face a→b and
        // the direction the body extends in.
        const a = add(add(seg.a, seg.s, u0), n, -thickness / 2);
        const b = add(add(seg.a, seg.s, u1), n, -thickness / 2);
        const local = doors.map((d) => ({ ...d, at: d.at - seg.ext0 - u0 }))
          .filter((d) => d.at - d.width / 2 > 0.1 && d.at + d.width / 2 < len - 0.1);
        // Niches all along the inner face of compound walls, as Fig. 2.13
        // draws them, clear of doorways and of the buildings' end walls.
        const niches = seg.symmetric ? [] : nicheRow(Math.floor(len / 1.4), 0.5, len - 0.5).filter((nc) => {
          const p = add(add(a, seg.s, nc.at), n, thickness + 0.3);
          return !local.some((d) => Math.abs(d.at - nc.at) < d.width / 2 + 0.6) && !nearBuildingEnd(p);
        });
        const batter = seg.symmetric ? { outer: LEAN / 2, inner: -LEAN / 2 } : { outer: LEAN, inner: 0 };
        const taper = [u0 < 0 && !seg.symmetric ? LEAN : 0, u1 > seg.l && !seg.symmetric ? LEAN : 0];
        // Ends drawn through a corner round it, with the wall across (their
        // radii follow the position, so the two agree).
        const arris = { ...ARRIS, ends: taper.map((t) => t > 0) };
        col.add('walls', SCENE_FRAME, wall({ a, b, inward: n, thickness, floor: 0, height, foundation, doors: local, niches, batter, taper, arris }),
          color, 'terrain', f.key, streetFaces({ a, b, inward: n, doors: local, base: seg.symmetric ? 0 : baseHeight(Math.floor(hash(f.key) * 1000)) }));
        col.addCap(SCENE_FRAME, { a, b, inward: n, thickness, height, batter, taper }, color.map((v) => v * 0.85), f.key);
      }
    }
  }

  // --- Build buildings ---------------------------------------------------------------
  for (const { f, r, t, backWall, divider, sides } of buildings) {
    const roof = f.attr('roof', 'gable');
    const type = /Building ([ABCD])\b/.exec(f.label)?.[1] ?? null;
    const front = doorsOf.get(sides.front.id) ?? [];
    const back = sides.back ? doorsOf.get(sides.back.id) ?? [] : [];
    // End doors count from the room's start, as building() expects.
    const ends = [doorsOf.get(sides.end0.id) ?? [], doorsOf.get(sides.end1.id) ?? []];
    const sorted = (ds) => [...ds].sort((p, q) => p.at - q.at);
    const between = (ds) => sorted(ds).slice(1).map((d, i) => (sorted(ds)[i].at + d.at) / 2);
    const run = r.L - 2 * t;
    // Furnishing by type, after Protzen ch. 2 (as in the typology).
    const fit = {
      A: { frontNiches: true, endNiches: 3, rings: front.length === 2 ? between(front) : [run / 2] },
      B: { endNiches: 3, frontNiches: true, vents: true, gableWindow: true, gablePegs: true, rings: [run / 2] },
      D: { endNiches: 3, frontNiches: true, vents: true, gableWindow: true, gablePegs: true, rings: [run / 2] },
      C: { backNiches: 8, endNiches: 2, frontNiches: true, gableWindow: true, gablePegs: true, rings: between(front) },
    }[type] ?? { backNiches: 6, endNiches: 3, frontNiches: true, gablePegs: true };
    fit.endDoors = ends;
    const spec = {
      L: r.L, depth: r.depth, thickness: t,
      eave: f.attr('eave', f.attr('storeys', 1) > 1 ? T.eaveC : T.eave),
      roof: roof === 'unknown' || roof === 'shed' ? 'gable' : roof,
      pitch: f.attr('pitch', T.roofPitch) * DEG,
      front,
      back: backWall ? null : { doors: back },
      backFace: backWall ? backWall.thickness : null,
      frontBoth: !!divider,
      divider,
      fit,
    };
    // A hall entered by a gate in the compound wall behind it takes the
    // street's level at the gate (addBuilding, TOWN.gate.sill).
    if (type === 'A' && backWall) {
      const gate = F.byKind('opening').filter((o) => o.attr('type', 'door') === 'double-jamb').map((o) => o.points[0]).find((p) => {
        const q = { x: p.x - r.origin.x, z: p.z - r.origin.z }, u = dot(q, r.e), v = dot(q, r.d);
        return u > 0 && u < r.L && Math.abs(v) < backWall.thickness + 0.5;
      });
      if (gate) spec.gateAt = add(gate, r.d, -(backWall.thickness + 0.6));
    }
    // Building frame: x' along e, z' along d; rotY(1, 0) = e requires theta = atan2(-e.z, e.x).
    const pl = { theta: Math.atan2(-r.e.z, r.e.x), x: r.origin.x, z: r.origin.z };
    addBuilding(col, SCENE_FRAME, pl, { ...spec, use: type === 'A' ? 'hall' : 'house' }, plaster(f.key), f.key, f.attr('floor', null));
  }
  if (anchors) {
    anchors.push(...col.anchors);
    for (const K of kanchas) anchors.push({ type: 'kancha', seed: Math.floor(hash(K.key) * 1e6), ring: K.ring, feature: K.key });
  }

  const report = [F.summary()];
  if (Object.keys(unbuilt).length) report.push(`not yet built: ${Object.entries(unbuilt).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  if (unplaced.length) report.push(`openings not placed (no wall within ${SNAP} m, or windows and niches): ${unplaced.join(', ')}`);
  console.log(report.join('; '));

  const builtWalls = col.build('walls');
  const builtRoofs = col.build('roofs');
  const builtTimber = col.build('timber');
  const builtFringe = col.build('fringe');
  const article = 'inca-town-of-ollantaytambo';
  return [
    builtWalls && { name: 'surveyed-walls', label: 'Surveyed walls', article, evidence: 'sourced', ...builtWalls, surface: 'plaster', collide: 'solid', footprint: 0.6, bias: 0.02, sky: 0.5, atlas: { texel: 0.1, k: 2, adopt: 0.06 }, smooth: { radius: 2.4, vertical: 0.4 }, skyFootprint: 0.5 },
    builtRoofs && { name: 'surveyed-roofs', label: 'Roofs of surveyed buildings', article, evidence: 'inferred', ...builtRoofs, surface: 'thatch', collide: 'solid', footprint: 1.25,
      bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.12 }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
    builtFringe && { name: 'surveyed-fringe', label: 'Roofs of surveyed buildings', article, evidence: 'inferred', ...builtFringe, surface: 'thatch', collide: false, smooth: EAVE_LIGHT, footprint: 0.05,
      bias: 0.01, sky: 1 / 3 },
    builtTimber && { name: 'surveyed-timber', label: 'Roof frames of surveyed buildings', article, evidence: 'choice', ...builtTimber, collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
  ].filter(Boolean);
}

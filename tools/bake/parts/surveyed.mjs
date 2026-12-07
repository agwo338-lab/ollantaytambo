// Structures from the feature layers (data/features/, stage 3 of the order
// in its README): walls, buildings and their openings, built on the edited
// ground. Dimensions a feature gives are used as given; the rest come from
// the parameter registry (src/shared/params/town.js), as in the typological
// town. Every vertex carries the key of the feature it builds, so the viewer
// can name the feature and show its own evidence.
//
// Kinds the bake does not build yet are counted and reported, not dropped
// silently.

import { TOWN, values } from '../../../src/shared/params/index.js';
import { loadFeatures } from '../features.mjs';
import { wall } from '../town/shapes.mjs';
import { addBuilding, Collector, SCENE_FRAME } from './town.mjs';
import { loadTerrain } from './terrain.mjs';

const T = values(TOWN);
// Kinds handled elsewhere: claims and kanchas keep the generators out,
// surfaces edit the ground, openings are cut into walls and buildings.
const ELSEWHERE = new Set(['claim', 'kancha', 'surface', 'opening']);
const BUILT = new Set(['wall', 'building']);
const SNAP = 1.5; // m: an opening further than this from any wall is not placed

const hash = (s) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const plaster = (key) => T.albedo.plaster[Math.floor(hash(key) * T.albedo.plaster.length)];

/** Door spec for shapes.wall from an opening feature, `at` metres along its wall. */
function doorSpec(o, at) {
  const type = o.attr('type', 'door');
  const base = type === 'gate' || type === 'double-jamb' ? T.gate : T.door;
  const width = o.attr('width', base.width);
  return {
    at, width, topWidth: o.attr('topWidth', base.topWidth ?? width * 0.85), height: o.attr('height', base.height),
    doubleJamb: type === 'double-jamb',
  };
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
  const d = { x: -e.z, z: e.x };
  const pe = ring.map((p) => p.x * e.x + p.z * e.z), pd = ring.map((p) => p.x * d.x + p.z * d.z);
  const [e0, e1, d0, d1] = [Math.min(...pe), Math.max(...pe), Math.min(...pd), Math.max(...pd)];
  return { origin: { x: e.x * e0 + d.x * d0, z: e.z * e0 + d.z * d0 }, e, d, L: e1 - e0, depth: d1 - d0 };
}

export function surveyedParts() {
  const { ground } = loadTerrain();
  const F = loadFeatures();
  const col = new Collector(ground);
  const unbuilt = {};
  for (const f of F.features) if (!BUILT.has(f.kind) && !ELSEWHERE.has(f.kind)) unbuilt[f.kind] = (unbuilt[f.kind] ?? 0) + 1;

  // Openings go to the nearest wall segment or building side within SNAP.
  // Each candidate host: { key, a, b, onSegment(at) }.
  const hosts = [];
  const doorsOf = new Map(); // host id -> [door]
  const unplaced = [];

  // --- Walls ---------------------------------------------------------------
  const walls = F.byKind('wall').map((f) => {
    const thickness = f.attr('thickness', T.perimeter.thickness);
    const segments = [];
    for (let i = 0; i + 1 < f.points.length; i++) {
      const a = f.points[i], b = f.points[i + 1];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 0.05) continue;
      const s = { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
      // Interior joints overlap by half the thickness, so corners close.
      const ext0 = i > 0 ? thickness / 2 : 0, ext1 = i + 2 < f.points.length ? thickness / 2 : 0;
      const seg = { id: `${f.key}#${i}`, a, b, s, l, ext0, ext1 };
      segments.push(seg);
      hosts.push(seg);
    }
    return { f, thickness, segments };
  });

  // --- Buildings ---------------------------------------------------------------
  const buildings = F.byKind('building').map((f) => {
    const r = rectangle(f.ring);
    // Front (z' = depth) and back (z' = 0) walls can take openings.
    const t = f.attr('thickness', T.inner);
    const at = (z) => ({ x: r.origin.x + r.d.x * z, z: r.origin.z + r.d.z * z });
    const front = { id: `${f.key}#front`, a: at(r.depth), s: r.e, l: r.L, ext0: -t, ext1: 0 };
    const back = { id: `${f.key}#back`, a: at(0), s: r.e, l: r.L, ext0: -t, ext1: 0 };
    for (const h of [front, back]) { h.b = { x: h.a.x + h.s.x * h.l, z: h.a.z + h.s.z * h.l }; hosts.push(h); }
    return { f, r, t, front, back };
  });

  for (const o of F.byKind('opening')) {
    const p = o.points[0];
    let best = null;
    for (const h of hosts) {
      const along = (p.x - h.a.x) * h.s.x + (p.z - h.a.z) * h.s.z;
      if (along < 0 || along > h.l) continue;
      const off = Math.abs((p.x - h.a.x) * -h.s.z + (p.z - h.a.z) * h.s.x);
      if (off < SNAP && (!best || off < best.off)) best = { h, along, off };
    }
    const type = o.attr('type', 'door');
    if (!best || type === 'window' || type === 'niche') { unplaced.push(o.key); continue; }
    // `at` counts from the start of the extruded wall, which begins ext0 earlier.
    const door = doorSpec(o, best.along + best.h.ext0);
    if (!doorsOf.has(best.h.id)) doorsOf.set(best.h.id, []);
    doorsOf.get(best.h.id).push(door);
  }

  for (const { f, thickness, segments } of walls) {
    const height = f.attr('height', T.perimeter.height);
    const foundation = f.attr('foundationDepth', T.foundation);
    const color = plaster(f.key);
    for (const seg of segments) {
      // The feature gives the centreline; shapes.wall takes the face a→b
      // and the direction the body extends in.
      const n = { x: -seg.s.z, z: seg.s.x };
      const a = { x: seg.a.x - seg.s.x * seg.ext0 - n.x * thickness / 2, z: seg.a.z - seg.s.z * seg.ext0 - n.z * thickness / 2 };
      const b = { x: seg.b.x + seg.s.x * seg.ext1 - n.x * thickness / 2, z: seg.b.z + seg.s.z * seg.ext1 - n.z * thickness / 2 };
      const doors = (doorsOf.get(seg.id) ?? []).filter((d) => d.at - d.width / 2 > 0.1 && d.at + d.width / 2 < seg.l + seg.ext0 + seg.ext1 - 0.1);
      col.add('walls', SCENE_FRAME, wall({ a, b, inward: n, thickness, floor: 0, height, foundation, doors }), color, 'terrain', f.key);
    }
  }

  for (const { f, r, t, front, back } of buildings) {
    const roof = f.attr('roof', 'gable');
    const spec = {
      L: r.L, depth: r.depth, thickness: t,
      eave: f.attr('eave', f.attr('storeys', 1) > 1 ? T.eaveC : T.eave),
      roof: roof === 'unknown' ? 'gable' : roof === 'shed' ? 'gable' : roof,
      pitch: (f.attr('pitch', T.roofPitch) * Math.PI) / 180,
      front: doorsOf.get(front.id) ?? [],
      back: { doors: doorsOf.get(back.id) ?? [] },
    };
    // Building frame: x' along e, z' along d; rotY(1, 0) = e requires theta = atan2(-e.z, e.x).
    const pl = { theta: Math.atan2(-r.e.z, r.e.x), x: r.origin.x, z: r.origin.z };
    addBuilding(col, SCENE_FRAME, pl, spec, plaster(f.key), f.key, f.attr('floor', null));
  }

  const report = [F.summary()];
  if (Object.keys(unbuilt).length) report.push(`not yet built: ${Object.entries(unbuilt).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  if (unplaced.length) report.push(`openings not placed (no wall within ${SNAP} m, or windows and niches): ${unplaced.length}`);
  console.log(report.join('; '));

  const builtWalls = col.build('walls');
  const builtRoofs = col.build('roofs');
  const article = 'inca-town-of-ollantaytambo';
  return [
    builtWalls && { name: 'surveyed-walls', label: 'Surveyed walls', article, evidence: 'sourced', ...builtWalls, collide: 'solid', footprint: 0.6, bias: 0.02 },
    builtRoofs && { name: 'surveyed-roofs', label: 'Roofs of surveyed buildings', article, evidence: 'inferred', ...builtRoofs, collide: 'solid', footprint: 1.25,
      bias: 0.02, sunTexture: { texel: 0.25, k: 4 } },
  ].filter(Boolean);
}

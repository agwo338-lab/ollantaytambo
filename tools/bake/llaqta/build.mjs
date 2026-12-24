// Machu Picchu's llaqta from its plan: the wall network is drawn first, as
// clean vector lines, and the levels, the walls and the ground follow from it.
//
// 1. Network (./network.mjs). Every traced terrace wall (OpenStreetMap and the
//    CAST 2005 scan) and the plazas' outlines, cleaned by fixed rules
//    (straightened, near-parallel duplicates merged, loose ends closed into
//    corners, Ts and returns, stubs dropped); then the treads the walls hold
//    are closed where no line does (closeTreads: returns at wall ends, a back
//    line where a tread runs into the hillside), in two passes.
// 2. Faces and levels (./faces.mjs). The network's faces are polygonized;
//    each tread, plaza, platform or lane is one level, solved by least
//    squares from the scan's ground over it, the scan's profiles across its
//    walls, plaza and floor levels, and least risers; the rest is hillside,
//    which keeps the measured ground.
// 3. Building platforms. Each traced building outline stands on the face it
//    lies in where that is one level within P.pads.snap of its measured
//    floor; otherwise on a pad of its own (neighbours on one level share
//    one: the convex hull of their outlines grown by P.pads.margin), whose
//    outline joins the network (its sides within the merge distance of a
//    terrace wall yield to the wall) before the faces are levelled again
//    with the pads fixed.
// 4. Walls. Every network edge between two faces whose levels differ by more
//    than P.walls.min is a retaining wall exactly as tall as the step, its
//    face on the lower side; a traced edge between a face and the hillside is
//    one where the hillside beside it lies more than that above or below.
//    Other edges against the hillside are banks. Walls run on through
//    corners where the face above them continues, and stop at another wall's
//    head where they meet it from its upper side.
// 5. Ground. A patch cut into the near terrain mesh (as ../patch.mjs): each
//    levelled face is flat and meets its walls on their lines (./ground.mjs
//    splits the 0.5 m grid's cells along the edges); the hillside keeps the
//    scan's ground, banked up or down to the faces it meets without a wall;
//    stairs (landings on the treads, flights at the walls) cross between
//    faces; a step between faces where no wall stands is closed by a strip
//    of earth.
// 6. A quality gate (./lint.mjs), a plan (SVG) of the faces and walls, and a
//    plan of what each wall and face comes from (./sources.mjs).

import { writeFileSync, mkdirSync } from 'node:fs';
import * as THREE from 'three';
import { SITE } from '../../../src/shared/config.js';
import { inRing, ringDistance } from '../features.mjs';
import { nearNormalAt } from '../parts/temple.mjs';
import { NEAR, nearHeightAt } from '../parts/terrain.mjs';
import { prism } from '../temple/stone.mjs';
import { KIND, lerp, Line, noise, smooth } from '../terraces.mjs';
import { describeFaces, fillRings, fitSteps, interior, solveLevels } from './faces.mjs';
import { meshCells } from './ground.mjs';
import { classify, HILL, solveMembrane, wallBounds } from './hillside.mjs';
import { outcropBlocks } from './outcrop.mjs';
import { lintFaces, lintHillside, lintHillsideText, lintLines, lintText } from './lint.mjs';
import { buildNetwork, closeTreads } from './network.mjs';
import { inPlans, outsidePlans, planeAt, planLineBeside, splicePlans } from './plan.mjs';
import { sourcePlan } from './sources.mjs';
import { closestOnSeg, inRings, intersect, length, SegGrid } from './planar.mjs';
import { wallMesh } from './walls.mjs';

const quant = (a, f) => { if (!a.length) return NaN; const s = a.slice().sort((p, q) => p - q); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
const dist2 = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

/**
 * @param o.walls [{ key, points, use, above?, src: 'osm' | 'cast' }] traced terrace walls (terrace on the left; above 'hillside': a slope's foot)
 * @param o.stairs [{ key, points, width, smooth? }]
 * @param o.plazas [{ key, ring, y? }] plazas, each one plane (y: measured level)
 * @param o.claims [{ key, ring }] building outlines
 * @param o.net the scan's levels (../parts/llaqta.mjs, measuredLevels)
 * @param o.edits { drop, keep, free: Set<key>, level: [{ key, x, z, y }] }
 * @param o.plans frozen plans of single areas (./plan.mjs): built as they are inside their rings, where nothing traced counts
 * @param o.colour (x, z, L, blend) => { albedo, id } (L: designed ground or null)
 * @param o.labels [{ name, x, z }] names for the source plan
 */
export function buildLlaqta({ terrain, area, walls, stairs: stairIn = [], plazas = [], claims = [], plans = [], net, edits = {}, P, colour, labels = [], log = 'llaqta' }) {
  const t0 = Date.now();
  const M = net.M, hill = net.hill, weight = net.weight;
  const NP = P.network;

  // --- 1. Network ------------------------------------------------------------------
  const lines = [];
  // How closely the scan's step edge follows a line (median offset; lower is better).
  const qualityOf = (pts) => {
    const offs = M.profile(new Line(pts)).map((p) => Math.abs(p.off)).sort((a, b) => a - b);
    return offs.length >= 5 ? offs[offs.length >> 1] : undefined;
  };
  // (Inside a frozen plan nothing traced counts: walls cut at its ring, outlines and stairs in it left out.)
  // What a plan's edge leaves of a line whose ground is drawn is a scrap of the same wall, not another one: under LEFT metres it goes too.
  const LEFT = 30;
  if (plans.length) {
    walls = walls.flatMap((w) => outsidePlans(plans, w.points, LEFT).map((points) => ({ ...w, points })));
    plazas = plazas.filter((p) => outsidePlans(plans, [...p.ring, p.ring[0]], LEFT).length);
    claims = claims.filter((c) => { const q = centroid(c.ring); return !inPlans(plans, q.x, q.z); });
    // A traced stair ends where it, or its side walls, would reach into a plan or onto a plan's own stair.
    stairIn = [...stairIn.flatMap((st) => {
      const L = new Line(st.points), n = Math.ceil(L.length / 0.25), own = plans.flatMap((p) => p.stairs), half = (st.width ?? P.stairs.width) / 2 + P.walls.side;
      const rings = plans.map((p) => new Line([...p.ring, p.ring[0]]));
      const taken = (q) => inPlans(plans, q.x, q.z) || rings.some((r) => Math.abs(r.closest(q.x, q.z).d) < half + 0.2)
        || own.some((o) => { const c = new Line(o.points).closest(q.x, q.z); return Math.abs(c.d) < o.width / 2 + 1; });
      const free = Array.from({ length: n + 1 }, (_, i) => !taken(L.at((L.length * i) / n)));
      if (free.every(Boolean)) return [st];
      if (free.filter(Boolean).length < n / 2) return [];
      const out = [];
      for (let i = 0; i <= n; i++) {
        if (!free[i]) continue;
        let k = i; while (k < n && free[k + 1]) k++;
        const a = (L.length * i) / n, b = (L.length * k) / n;
        if (b - a >= (st.smooth ? 2 : LEFT / 3)) out.push({ ...st, points: [a, ...L.breaks.filter((v) => v > a + 0.1 && v < b - 0.1), b].map((v) => { const q = L.at(v); return { x: q.x, z: q.z }; }) });
        i = k;
      }
      return out;
    }), ...plans.flatMap((p) => p.stairs.map((st) => ({ ...st, plan: p })))];
  }
  for (const w of walls) lines.push({ key: w.key, cls: 'terrace', pts: w.points, use: w.use, above: w.above, src: w.src, quality: qualityOf(w.points) });
  for (const p of plazas) lines.push({ key: p.key, cls: 'plaza', pts: p.ring, closed: true });
  // Surface edits with an outline (./edits.mjs): the outline joins the network, so the ground inside it is faces of its own.
  for (const e of edits.surface ?? []) if (e.ring) lines.push({ key: e.key, cls: 'surface', pts: e.ring, closed: true });
  const later = { keep: edits.keep, free: edits.free };
  // Every network drawn, for the source plan (the merges each one settled).
  const networks = [];
  const network = (o) => { const n = splicePlans(buildNetwork({ ...o, across: (x, z) => M.atAll(x, z) }), plans); networks.push(n); return n; };
  const N1 = network({ lines, P: NP, edits });
  // (A slope's foot holds no tread behind it: it bounds the faces only.)
  const foot = new Set(walls.filter((w) => w.above === 'hillside').map((w) => w.key));
  const tw = N1.pieces.filter((l) => l.cls === 'terrace' && !foot.has(l.key));
  const others = [...N1.pieces.filter((l) => l.cls !== 'terrace' || foot.has(l.key)).map((l) => (foot.has(l.key) ? { ...l, foot: true } : l)), ...N1.links.map((k) => ({ ...k, key: k.keys[0], cls: 'link' }))];
  // A tread's level behind a wall: the scan's upper level at the nearest
  // station, else the hillside 1.5 m behind.
  const levelAt = (L, s) => {
    if (!L.st) L.st = M.profile(L);
    let best = null;
    for (const p of L.st) if (Math.abs(p.s - s) < 1.5 && (!best || Math.abs(p.s - s) < Math.abs(best.s - s))) best = p;
    if (best) return best.upper;
    const q = L.at(s, 1.5);
    return hill(q.x, q.z);
  };
  const TP = P.treads;
  const shut = N1.F.faces.filter((f) => f.area < TP.shut);
  const closed = (x, z) => plazas.some((p) => inRing(p.ring, x, z)) || shut.some((f) => x >= f.box.x0 && x <= f.box.x1 && z >= f.box.z0 && z <= f.box.z1 && inRings(f.rings, x, z));
  const treads = closeTreads(tw, others, { levelAt, hill, cut: TP.cut, closed, MIN: TP.depth[0], MAX: TP.depth[1], minOpen: TP.minOpen[0] });
  const N2 = network({ lines: [...tw, ...others, ...treads], P: NP, edits: later, scan: (x, z) => M.at(x, z) });
  // Walls still open above (dangling, or the outside on their upper side): closed again, down to short stretches.
  const openKeys = new Set();
  N2.E.forEach((e, ei) => {
    const t = e.tags.find((x) => x.tag.cls === 'terrace');
    if (!t) return;
    const up = N2.F.faceOf[2 * ei + (t.fwd ? 0 : 1)], down = N2.F.faceOf[2 * ei + (t.fwd ? 1 : 0)];
    if (up === down || up < 0) openKeys.add(t.tag.key);
  });
  const more = closeTreads(tw.filter((w) => openKeys.has(w.key)), [...others, ...tw.filter((w) => !openKeys.has(w.key)), ...treads],
    { levelAt, hill, cut: TP.cut, MIN: TP.depth[0], MAX: TP.depth[1], minOpen: TP.minOpen[1] });
  const base = [...tw, ...others, ...treads, ...more];
  let N = network({ lines: base, P: NP, edits: later, scan: (x, z) => M.at(x, z) });

  // --- 2. Faces and levels ------------------------------------------------------------
  const FP = P.faces;
  const edgeProfiles = (N) => {
    const out = new Map();
    N.E.forEach((e, ei) => {
      const t = e.tags.find((x) => x.tag.cls === 'terrace');
      if (!t) return;
      const a = N.V[e.a], b = N.V[e.b], L = new Line(t.fwd ? [a, b] : [b, a]);
      if (L.length < 2) return;
      const st = M.profile(L);
      if (st.length < 2 || st.length < 0.3 * L.length) return;
      const up = st.map((p) => p.upper), rs = st.map((p) => p.upper - p.lower), k = Math.min(1, st.length / 10);
      out.set(ei, { upper: quant(up, 0.5), riser: quant(rs, 0.5), lower: quant(up, 0.5) - quant(rs, 0.5), w: k * weight(quant(up, 0.1), quant(up, 0.9)), wr: k * weight(quant(rs, 0.1), quant(rs, 0.9)) });
    });
    return out;
  };
  const levelFaces = (N, pads) => {
    const faces = describeFaces(N, { scan: (x, z) => M.at(x, z), steep: (x, z) => M.atAll(x, z), hill, plazas, pads, P: { natural: FP.natural, slope: FP.slope, measured: FP.measured, rock: FP.rock, least: FP.least } });
    for (const e of edits.level ?? []) {
      const f = faces.find((g) => g.inside(e.x, e.z));
      if (!f) { console.warn(`${log}: edit ${e.key}: no face at ${e.x.toFixed(1)}, ${e.z.toFixed(1)}`); continue; }
      f.forced = e.y; f.level = true; if (f.kind === 'hill') f.kind = 'tread';
      e.face = f.id;
    }
    // Surface edits: the faces inside an outline, or the face at a point, are hillside of that class ('rock': the granite's own surface).
    for (const e of edits.surface ?? []) {
      const hit = e.ring ? faces.filter((f) => { const q = interior(f); return inRing(e.ring, q.x, q.z); }) : faces.filter((f) => f.inside(e.x, e.z));
      if (!hit.length) { console.warn(`${log}: edit ${e.key}: no face ${e.ring ? 'inside its outline' : `at ${e.x.toFixed(1)}, ${e.z.toFixed(1)}`}`); continue; }
      for (const f of hit) { f.kind = 'hill'; f.level = false; f.rock = e.cls === 'rock'; f.surface = e.cls; f.surfaceEdit = e.key; }
      e.faces = hit.map((f) => f.id);
    }
    // The plans' faces: each at its own level (a plane where the scan shows it tilted).
    for (const f of faces) f.planned = plans.length > 0 && inPlans(plans, f.point.x, f.point.z);
    for (const p of plans) for (const l of p.levels) {
      const f = faces.find((g) => g.inside(l.at.x, l.at.z));
      if (!f?.planned) { console.warn(`${log}: ${l.key}: no face of the plan at ${l.at.x}, ${l.at.z}`); continue; }
      if (f.plan) console.warn(`${log}: ${l.key} lies in the same face as ${f.plan.key}`);
      Object.assign(f, { plan: l, forced: l.y, plane: l.plane || l.along || l.rough ? planeAt(l) : null, level: true, rock: false, kind: l.kind === 'plaza' && f.plaza ? 'plaza' : l.kind === 'pad' ? 'floor' : l.kind === 'lane' ? 'lane' : 'tread' });
    }
    // A scrap of a plan's ground between two lines that nearly meet, or of hillside between two plans,
    // has no level of its own: it is the face's it shares most of its edge with. (Solved for, it stands metres up as a blade.)
    for (let again = true; again;) {
      again = false;
      const shared = new Map();
      N.E.forEach((e, ei) => {
        const [l, r] = [N.F.faceOf[2 * ei], N.F.faceOf[2 * ei + 1]];
        for (const [a, b] of [[l, r], [r, l]]) {
          if (a < 0 || b < 0 || a === b || faces[a].plan || !faces[b].plan || faces[a].area > (faces[a].planned ? 4 : 1.5)) continue;
          const m = shared.get(a) ?? shared.set(a, new Map()).get(a);
          m.set(b, (m.get(b) ?? 0) + dist2(N.V[e.a], N.V[e.b]));
        }
      });
      for (const [a, m] of shared) {
        const g = faces[[...m].reduce((p, q) => (q[1] > p[1] ? q : p))[0]];
        Object.assign(faces[a], { plan: g.plan, forced: g.plane ? g.plane(faces[a].point.x, faces[a].point.z) : g.forced, plane: g.plane, level: true, rock: false, kind: g.kind });
        again = true;
      }
    }
    return { faces, levels: solveLevels(faces, N, { profiles: edgeProfiles(N), weight, P: FP }) };
  };
  let { faces, levels } = levelFaces(N, []);
  // Steps the scan shows inside a face that no line explains: one straight
  // line each, added to the network (inferred from the scan), in up to
  // P.split.rounds rounds.
  const splits = [];
  for (let round = 0; round < P.split.rounds; round++) {
    const more = fitSteps(faces.filter((f) => !f.planned), (x, z) => M.at(x, z), P.split).map((l) => ({ ...l, key: `${round}-${l.key}`, use: faces[l.face].use ?? 'platform', quality: qualityOf(l.pts) }));
    if (!more.length) break;
    splits.push(...more); base.push(...more);
    N = network({ lines: base, P: NP, edits: later, scan: (x, z) => M.at(x, z) });
    ({ faces, levels } = levelFaces(N, []));
  }
  // A face beside the rock that runs out over it: split where the scan's
  // lowest surface (the scan does not see the rock as ground) drops, the
  // lower part left to the rock (faces.mjs).
  {
    const nextToRock = new Set();
    N.E.forEach((e, ei) => {
      const a = N.F.faceOf[2 * ei], b = N.F.faceOf[2 * ei + 1];
      if (a >= 0 && b >= 0 && faces[a].rock !== faces[b].rock) nextToRock.add(faces[a].rock ? b : a);
    });
    const more = fitSteps(faces.filter((f) => nextToRock.has(f.id) && !f.planned), (x, z) => M.atAll(x, z), P.split).map((l) => ({ ...l, key: `rock-${l.key}`, use: faces[l.face].use ?? 'platform' }));
    if (more.length) {
      splits.push(...more); base.push(...more);
      N = network({ lines: base, P: NP, edits: later, scan: (x, z) => M.at(x, z) });
      ({ faces, levels } = levelFaces(N, []));
    }
  }
  const t1 = Date.now();

  // --- 3. Building platforms ------------------------------------------------------------
  const PP = P.pads;
  const faceIndex = (faces) => {
    const C = 4, cells = new Map();
    for (const f of faces) {
      for (let j = Math.floor(f.box.z0 / C); j <= Math.floor(f.box.z1 / C); j++) for (let i = Math.floor(f.box.x0 / C); i <= Math.floor(f.box.x1 / C); i++) {
        const k = `${i},${j}`;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(f);
      }
    }
    return (x, z) => { for (const f of cells.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) ?? []) if (f.inside(x, z)) return f; return null; };
  };
  let faceAt = faceIndex(faces);
  const terraceSegs = new SegGrid(4);
  N.E.forEach((e) => { if (e.tags.some((t) => t.tag.cls === 'terrace')) terraceSegs.add({ a: N.V[e.a], b: N.V[e.b] }, N.V[e.a], N.V[e.b]); });
  const crossesWall = (a, b) => [...terraceSegs.query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))].some((s) => { const h = intersect(a, b, s.a, s.b); return h && h.t > 0 && h.t < 1; });
  const sampleRing = (ring, step = 0.5) => { const pts = []; fillRings([ring], step, (x, z) => pts.push({ x, z })); if (!pts.length) pts.push(centroid(ring)); return pts; };
  const need = [], why = { hillside: 0, straddles: 0, floor: 0 };
  for (const c of claims) {
    const pts = sampleRing(c.ring), count = new Map();
    for (const p of pts) { const f = faceAt(p.x, p.z), id = f?.level ? f.id : -1; count.set(id, (count.get(id) ?? 0) + 1); }
    const [major, n] = [...count].sort((a, b) => b[1] - a[1])[0];
    const share = n / pts.length, fy = major >= 0 ? levels[major] : NaN, m = net.claims.get(c.key) ?? null;
    c.face = major; c.share = share; c.measured = m;
    const around = sampleRing(grow(c.ring, PP.margin)), hl = around.map((p) => hill(p.x, p.z));
    // Where the scan sees the ground over the platform tightly (as a narrow
    // tread, ../llaqta/faces.mjs), its median; else set into the slope: a
    // metre of fill weighs PP.fill times a metre of cut.
    const sc = around.map((p) => M.at(p.x, p.z)).filter(Number.isFinite);
    const tight = sc.length >= 8 && quant(sc, 0.9) - quant(sc, 0.1) < 0.5;
    const fitted = tight ? quant(sc, 0.5) : quant(hl, 1 / (1 + PP.fill));
    if (share >= PP.share && Number.isFinite(fy) && (!m || Math.abs(m.y - fy) <= PP.snap)) continue;
    why[!Number.isFinite(fy) ? 'hillside' : share < PP.share ? 'straddles' : 'floor']++;
    const y = m ? m.y : (Number.isFinite(fy) && share >= 0.4 && Math.abs(fy - fitted) < PP.merge ? fy : fitted);
    need.push({ ...c, y, w: m?.w ?? 0, centre: centroid(c.ring) });
  }
  // Neighbours on one level share a pad.
  const parent = need.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let i = 0; i < need.length; i++) for (let j = i + 1; j < need.length; j++) {
    const a = need[i], b = need[j];
    if (ringGap(a.ring, b.ring) >= PP.gap) continue;
    if (Math.abs(a.y - b.y) >= (a.measured && b.measured ? PP.scanMerge : PP.merge)) continue;
    if (crossesWall(a.centre, b.centre)) continue;
    parent[find(i)] = find(j);
  }
  const groups = new Map();
  need.forEach((c, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(c); });
  const pads = [...groups.values()].map((g) => {
    const m = g.filter((c) => c.measured), W = m.reduce((s, c) => s + c.w, 0);
    const y = m.length ? m.reduce((s, c) => s + c.w * c.y, 0) / W : g.reduce((s, c) => s + c.y, 0) / g.length;
    // The margin, narrowed to half the gap to a building of another platform.
    const h = hull(g.flatMap((c) => c.ring)), keys = new Set(g.map((c) => c.key));
    const gap = Math.min(Infinity, ...claims.filter((c) => !keys.has(c.key)).map((c) => ringGap(h, c.ring)));
    const ring = grow(h, Math.min(PP.margin, Math.max(0.3, gap / 2 - 0.05)));
    return { key: g[0].key, rings: [ring], claims: g.map((c) => c.ring), y, members: g.map((c) => c.key), measured: m.length > 0 };
  });
  const padLines = pads.map((p) => ({ key: p.key, cls: 'pad', pts: p.rings[0], closed: true }));
  N = network({ lines: [...base, ...padLines], P: NP, edits: later, scan: (x, z) => M.at(x, z) });
  ({ faces, levels } = levelFaces(N, pads));
  faceAt = faceIndex(faces);
  // The rock (faces.mjs, describeFaces: f.rock) keeps the scan's lowest
  // surface (bilinear over its cells, holes filled from the cells within
  // 1.5 m, else the hillside); the rest of the hillside the filled hill.
  // (Each cell the lower quartile of the 3 × 3 round it: cells catching a wall's head or a block are not the rock.)
  const medCache = new Map();
  const cellMed = (i, j) => {
    const key = i * 100003 + j;
    let y = medCache.get(key);
    if (y === undefined) {
      const a = [];
      for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const q = M.atAll((i + c + 0.5) * 0.5, (j + b + 0.5) * 0.5); if (Number.isFinite(q)) a.push(q); }
      y = a.length >= 3 && Number.isFinite(M.atAll((i + 0.5) * 0.5, (j + 0.5) * 0.5)) ? quant(a, 0.25) : NaN;
      medCache.set(key, y);
    }
    return y;
  };
  const rockSurf = (x, z) => {
    const R = 0.5, fx = x / R - 0.5, fz = z / R - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    let s = 0, w = 0;
    for (const [a, b, k] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
      const y = cellMed(i + a, j + b);
      if (Number.isFinite(y) && k > 0) { s += k * y; w += k; }
    }
    if (w > 0.2) return s / w;
    for (const r of [0.5, 1, 1.5]) {
      s = 0; w = 0;
      for (let a = -r; a <= r; a += 0.5) for (let b = -r; b <= r; b += 0.5) { const y = M.atAll(x + a, z + b); if (Number.isFinite(y)) { s += y; w++; } }
      if (w) return s / w;
    }
    return hill(x, z);
  };
  const isRock = (x, z) => !!faceAt(x, z)?.rock;
  const natAt = (x, z) => (isRock(x, z) ? rockSurf(x, z) : hill(x, z));
  const t2 = Date.now();
  // Each claim's floor.
  const floors = new Map();
  for (const c of claims) {
    const pad = pads.find((p) => p.members.includes(c.key));
    if (pad) { floors.set(c.key, { y: pad.y, pad: pad.key, on: c.measured ? 'measured' : 'fitted', claims: pad.members }); continue; }
    const count = new Map();
    for (const p of sampleRing(c.ring)) { const f = faceAt(p.x, p.z); if (f?.level) count.set(f.id, (count.get(f.id) ?? 0) + 1); }
    const id = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1;
    if (id < 0 || !Number.isFinite(levels[id])) continue;
    // The floor: the measured one where the scan reads it (within P.pads.snap of the face), else the face's.
    floors.set(c.key, { y: c.measured ? c.measured.y : levels[id], pad: `face:${id}`, on: c.measured ? 'measured' : faces[id].kind === 'plaza' ? 'plaza' : 'tread', claims: [c.key] });
  }
  for (const [, fl] of floors) if (fl.pad.startsWith('face:')) fl.claims = [...floors].filter(([, g]) => g.pad === fl.pad).map(([k]) => k);

  // --- 4. Walls ---------------------------------------------------------------------------
  const { V, E } = N, FO = N.F.faceOf;
  const WP = P.walls, TAN_B = Math.tan((WP.batter * Math.PI) / 180);
  const yOf = (f) => (f >= 0 && faces[f].level ? levels[f] : NaN);
  const levelIn = (f, x, z) => (faces[f].plane ? faces[f].plane(x, z) : levels[f]);
  const TRACED = new Set(['plan', 'terrace', 'plaza', 'pad', 'split']);
  // Where a slope of a plan (its `rough` ground) meets another face within reach along a seam no wall was seen on, the
  // ground runs through: the slope comes up or down to the face over ROUGH[1] metres, and no wall stands there.
  const ROUGH = [1.3, 3];
  const slopeMeets = (e, l, r, x, z) => l >= 0 && r >= 0 && !!(faces[l].plan?.rough || faces[r].plan?.rough) && faces[l].level && faces[r].level
    && e.tags.every((t) => t.tag.cls === 'seam') && Math.abs(levelIn(l, x, z) - levelIn(r, x, z)) <= ROUGH[0];
  const wallEdges = [];
  E.forEach((e, ei) => {
    const fl = FO[2 * ei], fr = FO[2 * ei + 1];
    if (fl === fr || e.tags.some((t) => t.tag.cls === 'open')) return;
    const A = V[e.a], B = V[e.b], len = dist2(A, B), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
    const yl = Number.isFinite(yOf(fl)) ? levelIn(fl, mx, mz) : NaN, yr = Number.isFinite(yOf(fr)) ? levelIn(fr, mx, mz) : NaN;
    if (!Number.isFinite(yl) && !Number.isFinite(yr)) return;
    const tagged = e.tags.filter((t) => TRACED.has(t.tag.cls)), traced = (tagged.find((t) => t.tag.cls === 'plan') ?? tagged[0])?.tag ?? null;
    let hiLeft, yHi, kind;
    if (Number.isFinite(yl) && Number.isFinite(yr)) {
      if (Math.abs(yl - yr) <= WP.min || slopeMeets(e, fl, fr, mx, mz)) return;
      hiLeft = yl > yr; yHi = Math.max(yl, yr); kind = traced ? traced.cls : e.tags.some((t) => t.tag.cls === 'link') ? 'link' : 'step';
    } else {
      const natLeft = !Number.isFinite(yl), y = natLeft ? yr : yl;
      const nx = (B.z - A.z) / len, nz = -(B.x - A.x) / len, sg = natLeft ? 1 : -1, ds = [];
      let seenBeyond = 0;
      for (let t = 0.1; t < 0.95; t += 0.2) {
        const qx = A.x + (B.x - A.x) * t + nx * 0.6 * sg, qz = A.z + (B.z - A.z) * t + nz * 0.6 * sg;
        ds.push(natAt(qx, qz) - y);
        if (Number.isFinite(M.at(qx, qz)) || Number.isFinite(M.at(qx + nx * 0.6 * sg, qz + nz * 0.6 * sg))) seenBeyond += 0.2;
      }
      const d = quant(ds, 0.5), rock = !!faces[natLeft ? fl : fr]?.rock;
      // Rock standing above a face holds itself: no wall.
      if (rock && d > 0) return;
      // An untraced edge is a bank, unless the hillside stands well above the
      // face there (a cut, held by a wall as the platforms' uphill sides
      // are) or the face stands well above the rock (fill does not bank down
      // a rock face: a wall founded on the rock holds it).
      // (Nor down to ground the scan sees well below the face: a return of
      // masonry holds the terrace's end, as Inca terraces end.)
      const seenBelow = !rock && -d > WP.fill && ds.length && seenBeyond >= 0.5;
      if (!traced && !(d > WP.cut) && !(rock && -d > WP.cut) && !seenBelow) return;
      if (Math.abs(d) <= WP.min) return;
      // The face above the hillside, or the hillside above the face (a cut).
      const faceHigh = d < 0;
      hiLeft = faceHigh ? !natLeft : natLeft;
      yHi = faceHigh ? y : null; kind = faceHigh ? (traced ? traced.cls : rock ? 'rock' : 'return') : 'cut';
    }
    wallEdges.push({ ei, a: hiLeft ? e.a : e.b, b: hiLeft ? e.b : e.a, hi: hiLeft ? fl : fr, lo: hiLeft ? fr : fl, yHi, kind, tag: traced, tags: e.tags });
  });
  // Chains: through each vertex where one wall comes in and one goes out
  // under the same face, or (at junctions) where the turn is under 60°.
  const ins = new Map(), outs = new Map();
  wallEdges.forEach((w, i) => { (outs.get(w.a) ?? outs.set(w.a, []).get(w.a)).push(i); (ins.get(w.b) ?? ins.set(w.b, []).get(w.b)).push(i); });
  const nextOf = new Int32Array(wallEdges.length).fill(-1), prevOf = new Int32Array(wallEdges.length).fill(-1);
  // (Faces above that differ by less than P.walls.join continue one wall, its head stepping between them.)
  const sameHi = (i, o) => {
    const a = wallEdges[i], b = wallEdges[o];
    if (a.hi === b.hi && (a.yHi === null) === (b.yHi === null)) return true;
    return a.yHi !== null && b.yHi !== null && Math.abs(a.yHi - b.yHi) <= WP.join;
  };
  const turn = (i, o) => {
    const a = V[wallEdges[i].a], b = V[wallEdges[i].b], c = V[wallEdges[o].b];
    return Math.abs(Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)));
  };
  for (const [v, I] of ins) {
    const O = outs.get(v) ?? [];
    if (I.length === 1 && O.length === 1) { if (sameHi(I[0], O[0]) && turn(I[0], O[0]) < (2 * Math.PI) / 3) { nextOf[I[0]] = O[0]; prevOf[O[0]] = I[0]; } continue; }
    const pairs = [];
    for (const i of I) for (const o of O) if (sameHi(i, o) && turn(i, o) < Math.PI / 3) pairs.push([turn(i, o), i, o]);
    pairs.sort((p, q) => p[0] - q[0]);
    for (const [, i, o] of pairs) if (nextOf[i] < 0 && prevOf[o] < 0) { nextOf[i] = o; prevOf[o] = i; }
  }
  const seen = new Uint8Array(wallEdges.length), chains = [];
  const follow = (s) => { const list = []; for (let i = s; i >= 0 && !seen[i]; i = nextOf[i]) { seen[i] = 1; list.push(i); } return list; };
  wallEdges.forEach((_, i) => { if (prevOf[i] < 0) chains.push({ edges: follow(i), loop: false }); });
  wallEdges.forEach((_, i) => {
    if (seen[i]) return;
    // A closed loop: opened at its sharpest corner.
    let s = i, best = -1;
    for (let j = i, k = 0; k < 1e5; k++) { const t = turn(prevOf[j], j); if (t > best) { best = t; s = j; } j = nextOf[j]; if (j === i) break; }
    chains.push({ edges: follow(s), loop: true });
  });
  // Stairs: their bands (where walls stop and the ground is theirs).
  // (Each side wall is WP.side thick, or the stair's own `side`: half of it is `sh`.)
  // (Where the edits file says a stair runs against bare rock, as a
  // photograph shows it, its band ends at its steps on that side: no side
  // wall, the rock owns the ground.)
  const bareRock = (edits.surface ?? []).filter((e) => e.ring && e.cls === 'rock').map((e) => e.ring);
  const stairs = stairIn.map((st, si) => {
    // (A plan's stair against a wall fills the room up to it: the band runs to the wall's line, checked every 2 m.)
    const against = { right: [-1], left: [1], both: [-1, 1] }[st.against] ?? [];
    const pts = against.length ? st.points.slice(1).flatMap((b, i) => { const a = st.points[i], n = Math.ceil(dist2(a, b) / 2); return Array.from({ length: n }, (_, k) => ({ x: lerp(a.x, b.x, k / n), z: lerp(a.z, b.z, k / n) })); }).concat(st.points.at(-1)) : st.points;
    const L = new Line(pts), w = st.width / 2, sh = (st.side ?? WP.side) / 2, Wb = w + 2 * sh;
    const wb = (s, sg) => {
      if (against.includes(sg)) {
        const p = L.at(Math.min(L.length, Math.max(0, s))), q = L.at(Math.min(L.length, Math.max(0, s)), sg);
        const d = planLineBeside(st.plan, p, { x: q.x - p.x, z: q.z - p.z }, st.points);
        return d < w + 2 ? Math.max(w + 0.05, d - 0.06) : w + 0.05;
      } const q = L.at(Math.min(L.length, Math.max(0, s)), sg * (w + sh)); return bareRock.some((r) => inRing(r, q.x, q.z)) ? w + 0.05 : Wb; };
    const ext = (s, o, e) => { const q = L.at(s, o), d = s <= 0 ? L.d[0] : L.d.at(-1); return { x: q.x + d.x * e, z: q.z + d.z * e }; };
    const left = [ext(0, wb(0, 1), -0.3), ...L.breaks.map((s) => L.at(s, wb(s, 1))), ext(L.length, wb(L.length, 1), 0.3)];
    const right = [ext(0, -wb(0, -1), -0.3), ...L.breaks.map((s) => L.at(s, -wb(s, -1))), ext(L.length, -wb(L.length, -1), 0.3)];
    const ring = [...left, ...right.reverse()];
    const xs = ring.map((p) => p.x), zs = ring.map((p) => p.z);
    // (The steps' half width on a side: up to the wall it runs against, else over the side wall's face.)
    const reach = (s, sg) => (against.includes(sg) ? Math.min(wb(s, sg), w + 0.6) + 0.06 : w + 0.05);
    return { ...st, si, line: L, w, sh, against, reach, ring, box: { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) } };
  });
  // (Where the bands of two stairs overlap, the ground is the one's whose steps are there.)
  const onSteps = (s, x, z, pad = 0) => { const c = s.line.closest(x, z); return c.s > 0.01 && c.s < s.line.length - 0.01 && Math.abs(c.o) <= s.w + pad; };
  const inBand = (s, x, z, pad) => x >= s.box.x0 - pad && x <= s.box.x1 + pad && z >= s.box.z0 - pad && z <= s.box.z1 + pad && (inRing(s.ring, x, z) || (pad && ringDistance(s.ring, x, z) < pad));
  const stairAt = (x, z, pad = 0) => {
    let first = null;
    for (const s of stairs) if (inBand(s, x, z, pad)) { if (onSteps(s, x, z)) return s; first ??= s; }
    return first;
  };
  // Whether a stair stops a wall at a point. On a side where it runs against a
  // wall its band is straight between stations 2 m apart and may take in a
  // corner of that wall's line: only its own width stops a wall there.
  const cutAt = (x, z) => {
    const st = stairAt(x, z);
    if (!st?.against.length) return !!st;
    const c = st.line.closest(x, z);
    return !st.against.includes(Math.sign(c.o)) || Math.abs(c.o) < st.w - 0.1;
  };
  // Masonry spans of each chain: clear of the stairs. (A wall that runs
  // into another from its upper side stands on that one's head, its end in
  // the other's face.)
  const chainsAt = new Map();
  for (const [ci, c] of chains.entries()) {
    const vs = [wallEdges[c.edges[0]].a, ...c.edges.map((i) => wallEdges[i].b)];
    c.vs = vs;
    c.pts = vs.map((v) => V[v]);
    c.line = new Line(c.pts);
    c.hi = wallEdges[c.edges[0]].hi; c.yHi = wallEdges[c.edges[0]].yHi;
    // Arc length at each edge's start, for the keys.
    c.S = [0]; for (let k = 1; k < c.pts.length; k++) c.S.push(c.S[k - 1] + dist2(c.pts[k - 1], c.pts[k]));
    for (const v of vs) (chainsAt.get(v) ?? chainsAt.set(v, []).get(v)).push(ci);
  }
  for (const c of chains) {
    const L = c.line;
    if (L.p.length < 2 || !(L.length > 0.05)) { c.spans = []; continue; }
    const s0 = 0, s1 = L.length;
    const spans = [];
    let cur = null;
    const n = Math.max(1, Math.ceil((s1 - s0) / 0.1));
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n, q = L.at(s), free = !cutAt(q.x, q.z);
      // (To the stair's band exactly, and a hand into its side wall: no slit stands between the two.)
      const edgeOf = (u, v) => { for (let k = 0; k < 7; k++) { const m = (u + v) / 2, p = L.at(m); if (cutAt(p.x, p.z)) v = m; else u = m; } return u; }, d = (s1 - s0) / n;
      if (free && !cur) cur = i ? [Math.max(0, edgeOf(s, s - d) - 0.06), s] : [s, s];
      else if (free) cur[1] = s;
      else if (cur) cur[1] = Math.min(s1, edgeOf(s - d, s) + 0.06);
      if ((!free || i === n) && cur) { if (cur[1] - cur[0] >= 0.3) spans.push(cur); cur = null; }
    }
    c.spans = spans;
  }
  // Short pieces standing alone (neither end within half a metre of another
  // wall) are slivers of the plan, not walls: the step is left to the ground.
  const all = new SegGrid(4);
  chains.forEach((c, ci) => { for (const [a, b] of c.spans) {
    const pts = [c.line.at(a), ...c.line.breaks.filter((s) => s > a && s < b).map((s) => c.line.at(s)), c.line.at(b)];
    for (let k = 1; k < pts.length; k++) all.add({ ci, a: pts[k - 1], b: pts[k] }, pts[k - 1], pts[k]);
  } });
  const joined = (ci, p) => [...all.near(p, 0.5)].some((g) => g.ci !== ci && closestOnSeg(p, g.a, g.b).d < 0.5);
  let alone = 0;
  chains.forEach((c, ci) => {
    c.spans = c.spans.filter(([a, b]) => {
      if (b - a >= WP.minLength || c.loop) return true;
      const keep = joined(ci, c.line.at(a)) || joined(ci, c.line.at(b));
      if (!keep) alone++;
      return keep;
    });
  });
  // Where masonry stands: the spans' lines.
  const built = new SegGrid(4);
  for (const c of chains) for (const [a, b] of c.spans) {
    const ss = [a, ...c.line.breaks.filter((s) => s > a && s < b), b], pts = ss.map((s) => c.line.at(s));
    c.spanPts = (c.spanPts ?? []).concat([pts]);
    c.spanS = (c.spanS ?? []).concat([ss]);
    for (let k = 1; k < pts.length; k++) built.add({ a: pts[k - 1], b: pts[k] }, pts[k - 1], pts[k]);
  }
  const walledAt = (x, z) => { for (const s of built.near({ x, z }, 0.06)) if (closestOnSeg({ x, z }, s.a, s.b).d < 0.06) return true; return false; };
  const t3 = Date.now();

  // --- 5. Ground ---------------------------------------------------------------------------
  const GP = P.ground, S = GP.step;
  // Owners: a levelled face (its id), a stair (-2 - index), the hillside (-1).
  const ownerAt = (x, z) => {
    const st = stairAt(x, z);
    if (st) return -2 - st.si;
    const f = faceAt(x, z);
    return f?.level ? f.id : -1;
  };
  const [margin, cellReach] = GP.patch;
  const bx = area.map((q) => q.x), bz = area.map((q) => q.z);
  const snapN = (v, o, up) => o + (up ? Math.ceil((v - o) / NEAR.step) : Math.floor((v - o) / NEAR.step)) * NEAR.step;
  const BOX = { x0: snapN(Math.min(...bx) - margin, NEAR.x0, false), x1: snapN(Math.max(...bx) + margin, NEAR.x0, true),
    z0: snapN(Math.min(...bz) - margin, NEAR.z0, false), z1: snapN(Math.max(...bz) + margin, NEAR.z0, true) };
  const ncx = Math.round((BOX.x1 - BOX.x0) / NEAR.step), ncz = Math.round((BOX.z1 - BOX.z0) / NEAR.step);
  // Near cells holding designed ground (sampled every 2.5 m), grown by cellReach, within margin of the area.
  const des = new Uint8Array(ncx * ncz);
  for (let r = 0; r < ncz; r++) for (let c = 0; c < ncx; c++) {
    for (let a = 0; a < 3 && !des[r * ncx + c]; a++) for (let b = 0; b < 3; b++) {
      const x = BOX.x0 + (c + (a + 0.5) / 3) * NEAR.step, z = BOX.z0 + (r + (b + 0.5) / 3) * NEAR.step;
      if (ownerAt(x, z) !== -1) { des[r * ncx + c] = 1; break; }
    }
  }
  const mask = new Uint8Array(ncx * ncz);
  for (let r = 0; r < ncz; r++) for (let c = 0; c < ncx; c++) {
    let near = false;
    for (let a = -cellReach; a <= cellReach && !near; a++) for (let b = -cellReach; b <= cellReach; b++) { const rr = r + b, cc = c + a; if (rr >= 0 && cc >= 0 && rr < ncz && cc < ncx && des[rr * ncx + cc]) { near = true; break; } }
    if (!near) continue;
    const x = BOX.x0 + (c + 0.5) * NEAR.step, z = BOX.z0 + (r + 0.5) * NEAR.step;
    if (inRing(area, x, z) || ringDistance(area, x, z) < margin) mask[r * ncx + c] = 1;
  }
  const holes = [];
  for (let r = 0; r < ncz; r++) for (let c = 0; c < ncx;) {
    if (!mask[r * ncx + c]) { c++; continue; }
    let e = c;
    while (e < ncx && mask[r * ncx + e]) e++;
    holes.push({ x0: BOX.x0 + c * NEAR.step, x1: BOX.x0 + e * NEAR.step, z0: BOX.z0 + r * NEAR.step, z1: BOX.z0 + (r + 1) * NEAR.step });
    c = e;
  }
  const sub = Math.round(NEAR.step / S), nx = ncx * sub + 1, nz = ncz * sub + 1;
  const cellOf = (i, j) => { const c = Math.floor(i / sub), r = Math.floor(j / sub); return c >= 0 && r >= 0 && c < ncx && r < ncz && mask[r * ncx + c] === 1; };
  const used = new Uint8Array(nx * nz), border = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const cs = [cellOf(i - 1, j - 1), cellOf(i, j - 1), cellOf(i - 1, j), cellOf(i, j)];
    if (cs.some(Boolean)) used[j * nx + i] = 1;
    if (cs.some(Boolean) && !cs.every(Boolean)) border[j * nx + i] = 1;
  }
  const X = (i) => BOX.x0 + i * S, Z = (j) => BOX.z0 + j * S;
  const chamfer = (src, carry = null) => {
    const d = new Float32Array(nx * nz).fill(1e9);
    for (let k = 0; k < d.length; k++) if (src(k)) d[k] = 0;
    const D = S, Dd = S * Math.SQRT2;
    const pass = (j0, j1, dj, i0, i1, di) => {
      for (let j = j0; j !== j1; j += dj) for (let i = i0; i !== i1; i += di) {
        const k = j * nx + i;
        for (const [a, b, w] of [[-di, 0, D], [0, -dj, D], [-di, -dj, Dd], [di, -dj, Dd]]) {
          const ii = i + a, jj = j + b;
          if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
          const q = jj * nx + ii;
          if (d[q] + w < d[k]) { d[k] = d[q] + w; if (carry) carry[k] = carry[q]; }
        }
      }
    };
    pass(0, nz, 1, 0, nx, 1); pass(nz - 1, -1, -1, nx - 1, -1, -1);
    return d;
  };
  const edgeD = chamfer((k) => border[k] || !used[k]);
  // Owners at the grid's vertices: faces by scanlines, stairs over them.
  const own = new Int32Array(nx * nz).fill(-1);
  const scanFill = (rings, box, fn) => {
    const j0 = Math.max(0, Math.ceil((box.z0 - BOX.z0) / S)), j1 = Math.min(nz - 1, Math.floor((box.z1 - BOX.z0) / S));
    for (let j = j0; j <= j1; j++) {
      const z = Z(j), xs = [];
      for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], c = r[k]; if ((a.z > z) !== (c.z > z)) xs.push(a.x + ((z - a.z) * (c.x - a.x)) / (c.z - a.z)); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - BOX.x0) / S)); i < nx && X(i) < xs[k + 1]; i++) fn(j * nx + i);
    }
  };
  for (const f of faces) if (f.level) scanFill(f.rings, f.box, (k) => { own[k] = f.id; });
  for (const st of stairs) scanFill([st.ring], st.box, (k) => { own[k] = -2 - st.si; });
  // Distance from the works (any face, pad or stair, and all a plan holds: the slopes between a field's terraces are the
  // plan's), for the ground that is left to the hillside.
  const planned = new Uint8Array(nx * nz);
  for (const p of plans) {
    const xs = p.ring.map((q) => q.x), zs = p.ring.map((q) => q.z);
    scanFill([p.ring], { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }, (k) => { planned[k] = 1; });
  }
  const worksD = chamfer((k) => own[k] !== -1 || planned[k] > 0);
  // The hillside (./hillside.mjs): banks are seeded on the faces' edges
  // where no wall stands, reaching the hillside over 0.8 m per metre of
  // height (about 50°), at most 10 m, and never before a wall's face.
  const seed = new Float32Array(nx * nz).fill(NaN);
  E.forEach((e, ei) => {
    const fl = FO[2 * ei], fr = FO[2 * ei + 1], yl = yOf(fl), yr = yOf(fr);
    if (Number.isFinite(yl) === Number.isFinite(yr)) return;
    const f = Number.isFinite(yl) ? fl : fr, A = V[e.a], B = V[e.b];
    const i0 = Math.max(0, Math.floor((Math.min(A.x, B.x) - 0.8 - BOX.x0) / S)), i1 = Math.min(nx - 1, Math.ceil((Math.max(A.x, B.x) + 0.8 - BOX.x0) / S));
    const j0 = Math.max(0, Math.floor((Math.min(A.z, B.z) - 0.8 - BOX.z0) / S)), j1 = Math.min(nz - 1, Math.ceil((Math.max(A.z, B.z) + 0.8 - BOX.z0) / S));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * nx + i;
      if (own[k] !== f) continue;
      const c = closestOnSeg({ x: X(i), z: Z(j) }, A, B);
      if (c.d <= 0.8 && !walledAt(c.x, c.z)) seed[k] = levelIn(f, X(i), Z(j));
    }
  });
  const carry = new Float32Array(seed);
  const bankD = chamfer((k) => !Number.isNaN(seed[k]), carry);
  // The rock's share of the hillside: 1 on it, falling to 0 over GP.rockBlend beyond it.
  const rockD = chamfer((k) => own[k] === -1 && isRock(X(k % nx), Z((k - (k % nx)) / nx)));
  const rockW = new Float32Array(nx * nz);
  for (let k = 0; k < rockW.length; k++) rockW[k] = 1 - smooth(rockD[k] / GP.rockBlend);
  const onHill = (k) => own[k] === -1 && used[k] === 1;
  // The walls round the hillside: bounds on it (hillside.mjs, wallBounds).
  const HP = GP.hill;
  // One span per segment, with the head (or the face below a cut) of the
  // edge it lies on: a chain runs on through faces at different levels.
  const bounds = wallBounds(chains.flatMap((c) => (c.spanPts ?? []).flatMap((pts, n) => pts.slice(1).map((B, k) => {
    const w = wallEdges[c.edges[Math.min(c.edges.length - 1, upper(c.S, (c.spanS[n][k] + c.spanS[n][k + 1]) / 2))]];
    // (A tilted face's level is the one it has there: its mean would stand the ground behind up as a tower at its low end.)
    return { pts: [pts[k], B], top: w.yHi, lo: w.yHi === null && w.lo >= 0 && faces[w.lo]?.level ? levelIn(w.lo, (pts[k].x + B.x) / 2, (pts[k].z + B.z) / 2) : null };
  }))), { nx, nz, X, Z, x0: BOX.x0, z0: BOX.z0, S, free: onHill }, { show: WP.min, rise: HP.bounds[0], reach: HP.bounds[1], behind: HP.bounds[2] });
  // Distance from ground the scan sees (for the data's weight and the bounds).
  const dSeen = chamfer((k) => { const i = k % nx; return Number.isFinite(M.at(X(i), Z((k - i) / nx))); });
  // (For the data's weight the scan also sees the ground where any of its
  // ground, near walls and under vegetation, agrees with the hillside's
  // surface within 0.75 m.)
  const dEv = chamfer((k) => { const i = k % nx, x = X(i), z = Z((k - i) / nx); if (Number.isFinite(M.at(x, z))) return true; const a = M.atAll(x, z); return Number.isFinite(a) && Math.abs(a - hill(x, z)) < 0.75; });
  // Where the scan sees the hillside (or ground within a metre of what it
  // sees) above a wall's head, or below the face a cut wall holds it above
  // (a trace or a level the scan does not bear out), the measured ground
  // wins over the bound, the bound falling back to it at a bank's slope round
  // it: no trench is dug before a wall, no fill heaped behind one (the lint
  // reports where the hillside stands over a head).
  {
    const up = new Float32Array(nx * nz).fill(NaN), dn = new Float32Array(nx * nz).fill(NaN);
    for (let k = 0; k < up.length; k++) {
      if (!onHill(k) || dEv[k] > 1) continue;
      const i = k % nx, h = hill(X(i), Z((k - i) / nx));
      if (h > bounds.hi[k]) up[k] = h;
      if (h < bounds.lo[k]) dn[k] = h;
    }
    const dUp = chamfer((k) => !Number.isNaN(up[k]), up), dDn = chamfer((k) => !Number.isNaN(dn[k]), dn);
    for (let k = 0; k < up.length; k++) {
      if (Number.isFinite(up[k]) && dUp[k] < 4) bounds.hi[k] = Math.max(bounds.hi[k], up[k] - HP.bounds[0] * dUp[k]);
      if (Number.isFinite(dn[k]) && dDn[k] < 4) bounds.lo[k] = Math.min(bounds.lo[k], dn[k] + HP.bounds[0] * dDn[k]);
      if (bounds.lo[k] > bounds.hi[k]) bounds.lo[k] = bounds.hi[k];
    }
  }
  // (A level this far over ground the scan sees is held by a wall: no bank leads up to it.)
  const held = (level, k) => level - natural[k] > HP.hold && dSeen[k] < 2;
  const natural = new Float32Array(nx * nz), bankW = new Float32Array(nx * nz), dataW = new Float32Array(nx * nz), init = new Float32Array(nx * nz), seenNode = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    const x = X(i), z = Z(j), t = carry[k], r = rockW[k];
    const h = r > 0 ? lerp(hill(x, z), rockSurf(x, z), r) : hill(x, z);
    natural[k] = h; init[k] = h;
    seenNode[k] = Number.isFinite(M.at(x, z)) || Number.isFinite(M.atAll(x, z)) ? 1 : 0;
    let b = 0;
    if (!Number.isNaN(t)) {
      // (Against the rock the bank is short: the rock comes down to the face.)
      // (Over ground the scan does not see, a fill bank lies at about 34°,
      // 1.5 m per metre: a steeper bank of loose fill has nothing to bear it out.)
      const per = t > h ? lerp(0.8, HP.unseen, smooth((dSeen[k] - 1) / 2)) : 0.8;
      const reach = Math.min(lerp(10, GP.rockBlend, r), Math.max(lerp(1.5, 0.5, r), Math.abs(t - h) * per));
      b = 1 - smooth(bankD[k] / reach);
      // No bank before a wall's face: the ground there is the hillside's.
      if (bounds.front[k] < Infinity) b *= smooth((bounds.front[k] - 0.3) / 1.2);
      if (held(t, k)) b = 0;
      init[k] = lerp(h, t, b);
      // Where the scan sees ground that meets the face no steeper than a
      // fill bank, the ground is the bank: the measured surface keeps its
      // weight (a steeper meeting is a riser the plan has no wall for).
      const need = Math.abs(t - h) / Math.max(0.25, bankD[k]), trust = 1 - smooth((dSeen[k] - 0.5) / 1.5);
      b *= lerp(1, smooth((need - 1 / 0.8) / 0.75), trust);
    }
    bankW[k] = b;
    // (Full weight where the scan sees the ground and within half a metre of
    // it, the wall feet it leaves out; falling to the holes' weight 3 m into a hole.)
    const w0 = lerp(HP.weight[0], HP.weight[1], smooth((dEv[k] - 0.5) / 2.5));
    dataW[k] = Math.max(1e-4, lerp(w0, HP.weight[2], r) * (1 - b) ** 2);
  }
  // A hillside node meets a face's level across an edge without a wall (the seeds).
  const crossesBuilt = (a, b) => { for (const s of built.query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))) { const h = intersect(a, b, s.a, s.b); if (h && h.t >= 0 && h.t <= 1) return true; } return false; };
  const link = (k, q) => {
    if (onHill(q)) return HP.weight[3];
    if (Number.isNaN(seed[q]) || bounds.front[k] < 1.5 || held(seed[q], k)) return 0;
    const ik = k % nx, iq = q % nx;
    return crossesBuilt({ x: X(ik), z: Z((k - ik) / nx) }, { x: X(iq), z: Z((q - iq) / nx) }) ? 0 : HP.weight[3];
  };
  const fit = solveMembrane({ nx, nz, free: onHill, data: natural, weight: dataW, link, fixed: (q) => seed[q], lo: bounds.lo, hi: bounds.hi, init, iterations: HP.iterations });
  const Hn = fit.H;
  // Before a wall's face the ground climbs no steeper than a bank stands: from the outside in, each node against its neighbours farther out.
  {
    const [climb, out] = HP.foot, front = bounds.front, list = [];
    for (let k = 0; k < front.length; k++) if (front[k] < out && onHill(k) && rockW[k] < 0.3) list.push(k);
    list.sort((a, b) => front[b] - front[a] || a - b);
    let m3 = 0;
    for (const k of list) {
      const i = k % nx, j = (k - i) / nx;
      let top = Infinity;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if ((!di && !dj) || i + di < 0 || i + di >= nx || j + dj < 0 || j + dj >= nz) continue;
        const q = k + dj * nx + di;
        // (The one straight out: its distance to the wall grows by most of the step.)
        const d = S * Math.hypot(di, dj);
        if (onHill(q) && (front[q] === Infinity ? out : front[q]) - front[k] > 0.7 * d) top = Math.min(top, Hn[q] + climb * d);
      }
      if (Hn[k] > top) { m3 += (Hn[k] - top) * S * S; Hn[k] = top; }
    }
    console.log(`llaqta: ${m3.toFixed(0)} m³ of ground heaped against wall faces taken down`);
  }
  // Nodes off the hillside: the seeds at their face's level; the rest carry
  // the nearest hillside node, so the hillside's vertices on a face's edge
  // (bilinear between nodes on both sides) keep its surface up to the wall.
  {
    const near = new Float32Array(nx * nz).fill(NaN);
    for (let k = 0; k < near.length; k++) if (onHill(k)) near[k] = Hn[k];
    chamfer((k) => onHill(k), near);
    const beside = (k) => { const i = k % nx, j = (k - i) / nx; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = k + dj * nx + di; if (i + di >= 0 && i + di < nx && j + dj >= 0 && j + dj < nz && onHill(q) && bounds.front[q] >= 1.5 && held(seed[k], q)) return true; } return false; };
    for (let k = 0; k < near.length; k++) if (!onHill(k)) Hn[k] = !Number.isNaN(seed[k]) && !beside(k) ? seed[k] : Number.isFinite(near[k]) ? near[k] : natural[k];
  }
  // Surface classes (hillside.mjs, classify), as shares blurred over a node for the colours.
  const nearMasonry = new Float32Array(nx * nz).fill(2);
  for (let k = 0; k < nearMasonry.length; k++) {
    if (!onHill(k)) continue;
    const i = k % nx, p = { x: X(i), z: Z((k - i) / nx) };
    for (const sg of built.near(p, 2)) nearMasonry[k] = Math.min(nearMasonry[k], closestOnSeg(p, sg.a, sg.b).d);
  }
  const court = (k) => { const i = k % nx, x = X(i), z = Z((k - i) / nx), f = faceAt(x, z); return !!f && !f.level && f.area < FP.natural[0] && inRing(area, x, z); };
  // Surface edits (./edits.mjs): the class their faces take, whatever the rules read.
  const forceCls = new Uint8Array(nx * nz);
  if (edits.surface?.length) for (let k = 0; k < forceCls.length; k++) {
    if (!onHill(k)) continue;
    const i = k % nx, f = faceAt(X(i), Z((k - i) / nx));
    if (f?.surface) forceCls[k] = HILL[f.surface.toUpperCase()];
  }
  const { cls: hillCls, slope: hillSlope } = classify({ nx, nz, S, H: Hn, free: onHill, rockW, bankW, seen: seenNode, masonry: nearMasonry, court, steep: HP.slopes, minRock: HP.minRock, force: forceCls });
  const shares = [HILL.ROCK, HILL.BANK, HILL.LANE].map((c) => {
    let a = new Float32Array(nx * nz);
    for (let k = 0; k < a.length; k++) a[k] = hillCls[k] === c ? 1 : 0;
    // Off the hillside a node takes its nearest hillside node's class.
    const near = Float32Array.from(a, (v, k) => (onHill(k) ? v : NaN));
    chamfer((k) => onHill(k), near);
    for (let k = 0; k < a.length; k++) if (!onHill(k)) a[k] = Number.isFinite(near[k]) ? near[k] : 0;
    const b = new Float32Array(a.length);
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; b[k] = 0.4 * a[k] + 0.15 * (a[k - 1] + a[k + 1] + a[k - nx] + a[k + nx]); }
    return b;
  });
  // The outcrops' blocks (./outcrop.mjs), clear of the masonry, stairs and faces.
  const clearAt = (x, z) => { if (ownerAt(x, z) !== -1) return false; for (const sg of built.near({ x, z }, 0.5)) if (closestOnSeg({ x, z }, sg.a, sg.b).d < 0.5) return false; return true; };
  const outcrop = outcropBlocks({ grid: { nx, nz, S, x0: BOX.x0, z0: BOX.z0 }, H: Hn, rock: (k) => onHill(k) && hillCls[k] === HILL.ROCK, ground: onHill, clear: clearAt, P: HP.outcrop });
  const hillArea = { none: 0, grass: 0, bank: 0, rock: 0, lane: 0 };
  for (let k = 0; k < hillCls.length; k++) {
    if (!onHill(k)) continue;
    const i = k % nx;
    if (!inRing(area, X(i), Z((k - i) / nx))) continue;
    hillArea[['none', 'grass', 'bank', 'rock', 'lane'][hillCls[k]]] += S * S;
  }
  const bilinear = (arr, x, z) => {
    const fx = Math.min(nx - 1.000001, Math.max(0, (x - BOX.x0) / S)), fz = Math.min(nz - 1.000001, Math.max(0, (z - BOX.z0) / S));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
    return (arr[k] * (1 - u) + arr[k + 1] * u) * (1 - v) + (arr[k + nx] * (1 - u) + arr[k + nx + 1] * u) * v;
  };
  const inBox = (x, z) => x >= BOX.x0 && x <= BOX.x1 && z >= BOX.z0 && z <= BOX.z1;
  const hillside = (x, z) => (inBox(x, z) ? bilinear(Hn, x, z) : hill(x, z));
  // Stairs: ramps on the levels they cross, landings on the treads, flights at the walls.
  const levelOf = (x, z) => { const f = faceAt(x, z); return f?.level ? levelIn(f.id, x, z) : hillside(x, z); };
  const SP = P.stairs, DS = 0.25;
  for (const st of stairs) {
    const L = st.line, m = Math.max(2, Math.ceil(L.length / DS)), ds = L.length / m;
    // (Along its own line a stair follows the ground as measured, not the
    // fitted hillside, which only carries its neighbours' values into the band.)
    let target = Array.from({ length: m + 1 }, (_, i) => { const q = L.at(i * ds), f = faceAt(q.x, q.z); return f?.level ? levelIn(f.id, q.x, q.z) : natAt(q.x, q.z); });
    if (st.smooth) {
      const h = Math.max(1, Math.round(st.smooth / 2 / ds)), src = target.slice();
      target = target.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - h); j <= Math.min(m, i + h); j++) { s += src[j]; c++; } return s / c; });
    }
    const qa = L.at(0), qb = L.at(L.length), da = L.d[0], db = L.d.at(-1);
    target[0] = (target[0] + levelOf(qa.x - da.x * 0.8, qa.z - da.z * 0.8)) / 2;
    target[m] = (target[m] + levelOf(qb.x + db.x * 0.8, qb.z + db.z * 0.8)) / 2;
    const g = SP.gradient * ds, fwd = target.slice(), bwd = target.slice();
    for (let i = 1; i <= m; i++) fwd[i] = Math.min(fwd[i - 1] + g, Math.max(fwd[i - 1] - g, fwd[i]));
    for (let i = m - 1; i >= 0; i--) bwd[i] = Math.min(bwd[i + 1] + g, Math.max(bwd[i + 1] - g, bwd[i]));
    const ramp = fwd.map((v, i) => (v + bwd[i]) / 2);
    st.ds = ds; st.ramp = ramp;
    st.rampAt = (s) => { const f = Math.min(m, Math.max(0, s / ds)), i = Math.min(m - 1, Math.floor(f)); return lerp(ramp[i], ramp[i + 1], f - i); };
    st.slopeAt = (s) => { const i = Math.min(m - 1, Math.max(0, Math.floor(s / ds))); return Math.abs(ramp[i + 1] - ramp[i]) / ds; };
    // The ground just behind the side walls (what they hold or stand above).
    if (st.profile) { // a plan's stair: its own profile
      const at = (s) => { const pr = st.profile; let i = 0; while (i < pr.length - 2 && s > pr[i + 1][0]) i++; const [a, ya] = pr[i], [b, yb] = pr[i + 1]; return lerp(ya, yb, Math.min(1, Math.max(0, (s - a) / (b - a)))); };
      for (let i = 0; i <= m; i++) ramp[i] = at(i * ds);
      // (Two equal readings within a flight are a tread of it, not a landing: the slope is over a metre.)
      st.slopeAt = (s) => { const a = Math.max(0, s - 0.5), b = Math.min(L.length, s + 0.5); return Math.abs(st.rampAt(b) - st.rampAt(a)) / (b - a); };
    }
    st.outside = (s, sg) => { const q = L.at(Math.min(L.length, Math.max(0, s)), sg * (st.w + 2 * st.sh + 0.15)), o = stairAt(q.x, q.z); return o && o !== st && o.ramp ? o.rampAt(o.line.closest(q.x, q.z).s) : levelOf(q.x, q.z); }; // (another flight beside it, or what lies there)
    st.heightAt = (x, z) => {
      const c = L.closest(x, z), y = st.rampAt(c.s), flight = st.slopeAt(c.s) > 0.02 && c.s > 0.01 && c.s < L.length - 0.01; // (past its ends no step covers the ground)
      if (Math.abs(c.o) <= st.w + st.sh) return flight ? y - 0.3 : y;
      if (st.against.includes(Math.sign(c.o))) return flight && Math.abs(c.o) <= st.reach(c.s, Math.sign(c.o)) + 0.3 ? y - 0.3 : y - 0.05;
      return st.outside(c.s, Math.sign(c.o));
    };
  }
  const roughOf = (x, z) => 0.03 * (noise(x * 0.9, z * 0.9, 3) - 0.5);
  // (The last few centimetres between a stair and the wall it runs up to are the stair's.)
  const besideStair = (o, x, z) => { const st = stairAt(x, z, 0.1); if (!st?.against.length) return null; const c = st.line.closest(x, z), q = st.line.at(c.s); return st.against.includes(Math.sign(c.o)) && faceAt(q.x, q.z)?.id === o ? st : null; };
  // Two planned grounds that meet with a step too low for a wall slope into
  // each other over WP.ease metres, or a hard little riser crosses the lawn.
  const eased = new Map();
  E.forEach((e, ei) => {
    const l = FO[2 * ei], r = FO[2 * ei + 1], A = V[e.a], B = V[e.b], x = (A.x + B.x) / 2, z = (A.z + B.z) / 2;
    if (l < 0 || r < 0 || l === r || ![l, r].every((f) => faces[f].planned && faces[f].level && faces[f].kind !== 'pad') || e.tags.some((q) => q.tag.cls === 'open')) return;
    const slope = slopeMeets(e, l, r, x, z);
    if ((!slope && Math.abs(levelIn(l, x, z) - levelIn(r, x, z)) > WP.min) || walledAt(x, z)) return;
    const both = !!faces[l].plan?.rough === !!faces[r].plan?.rough;
    for (const [f, other] of [[l, r], [r, l]]) {
      const share = !slope || both ? 0.5 : faces[f].plan?.rough ? 1 : 0;
      if (share) (eased.get(f) ?? eased.set(f, []).get(f)).push({ A, B, other, share, over: slope ? ROUGH[1] : WP.ease });
    }
  });
  const easeOf = (o, x, z) => {
    let best = 1, by = 0;
    for (const s of eased.get(o) ?? []) { const c = closestOnSeg({ x, z }, s.A, s.B); if (c.d / s.over < best) { best = c.d / s.over; by = s.share * (levelIn(s.other, c.x, c.z) - levelIn(o, c.x, c.z)); } }
    return by * (1 - smooth(best));
  };
  const rawHeight = (o, x, z) => (o >= 0 ? besideStair(o, x, z)?.heightAt(x, z) ?? levelIn(o, x, z) + easeOf(o, x, z) + roughOf(x, z) : o === -1 ? hillside(x, z) : stairs[-2 - o].heightAt(x, z));
  const edgeW = new Float32Array(nx * nz);
  for (let k = 0; k < edgeW.length; k++) edgeW[k] = smooth(edgeD[k] / GP.edge);
  const worksDist = (x, z) => (inBox(x, z) ? bilinear(worksD, x, z) : 1e9);
  const blendAt = (x, z) => (inBox(x, z) ? bilinear(edgeW, x, z) : 0);
  const height = (o, x, z) => { const w = blendAt(x, z), h = rawHeight(o, x, z); return w < 1 ? lerp(nearHeightAt(x, z), h, w) : h; };
  // The lines faces meet along: network edges between different owners, the stairs' outlines.
  const ownerOfFace = (f) => (f >= 0 && faces[f].level ? f : -1);
  const segs = [];
  E.forEach((e, ei) => { if (ownerOfFace(FO[2 * ei]) !== ownerOfFace(FO[2 * ei + 1])) segs.push({ a: V[e.a], b: V[e.b], tag: { e: ei } }); });
  for (const st of stairs) for (let k = 0; k < st.ring.length; k++) segs.push({ a: st.ring[k], b: st.ring[(k + 1) % st.ring.length], tag: { stair: st.si } });
  // (Under a side wall the ground steps from the stair's to that outside: broken along the wall's middle, or a triangle
  // reaching from its far side into the flight stands up through the steps.)
  for (const st of stairs) for (const sg of [-1, 1]) {
    if (st.against.includes(sg)) continue;
    const pts = [0, ...st.line.breaks, st.line.length].map((s) => st.line.at(s, sg * (st.w + st.sh - 0.005)));
    for (let k = 1; k < pts.length; k++) segs.push({ a: pts[k - 1], b: pts[k], tag: { stair: st.si } });
  }
  // (Where two stairs' bands lie over each other the ground is the one's whose steps are there: along the steps' edges.)
  for (const st of stairs) {
    const o = stairs.some((t) => t !== st && t.box.x0 < st.box.x1 && t.box.x1 > st.box.x0 && t.box.z0 < st.box.z1 && t.box.z1 > st.box.z0);
    if (!o) continue;
    const S0 = [0.01, ...st.line.breaks, st.line.length - 0.01], L = S0.map((s) => st.line.at(s, -st.w)), R = S0.map((s) => st.line.at(s, st.w)), ring = [...L, ...R.reverse()];
    for (let k = 0; k < ring.length; k++) segs.push({ a: ring[k], b: ring[(k + 1) % ring.length], tag: { stair: st.si } });
  }
  const mesh = meshCells({
    cells: { x0: BOX.x0, z0: BOX.z0, nx: nx - 1, nz: nz - 1, step: S, used: cellOf },
    segs, ownerAt, cellOwner: (i, j) => ownerAt(X(i) + S / 2, Z(j) + S / 2), height,
    walled: (tag, t, ol, or) => {
      // (A stair's own side wall closes the step beside it; where two flights cross neither has one.)
      if (tag.stair !== undefined) return !(ol <= -2 && or <= -2);
      const e = E[tag.e], A = V[e.a], B = V[e.b];
      if (e.tags.some((x) => x.tag.cls === 'open')) return true; // something the plan does not draw stands there
      return walledAt(A.x + (B.x - A.x) * t, A.z + (B.z - A.z) * t);
    },
  });
  // Masonry distance, for the colours.
  const masonryAt = (x, z) => { let d = 2; for (const s of built.near({ x, z }, 2)) d = Math.min(d, closestOnSeg({ x, z }, s.a, s.b).d); return d; };
  const KINDS = { pad: KIND.PAD, plaza: KIND.PAD, lane: KIND.LANE, floor: KIND.LANE };
  const infoOf = (o, x, z, y) => {
    if (o <= -2) {
      // Beyond the side wall's middle the band's ground meets the ground
      // outside it (rock the stair is cut into, a bank, a face): its surface.
      const st = stairs[-2 - o], c = st.line.closest(x, z);
      if (Math.abs(c.o) > st.w + st.sh) {
        const q = st.line.at(Math.min(st.line.length, Math.max(0, c.s)), Math.sign(c.o) * (st.w + 2 * st.sh + 0.15)), oo = ownerAt(q.x, q.z);
        if (oo > -2) { const L = infoOf(oo, q.x, q.z, y); if (L) return { ...L, y }; }
      }
      return { kind: KIND.STAIR, stair: st, y, masonry: 0 };
    }
    if (o >= 0) {
      const f = faces[o];
      // (What a plan calls a tread is one, whether or not a wall of it stands below.)
      const kind = KINDS[f.kind] ?? (f.plan || f.upLength > 0 ? KIND.TREAD : KIND.LANE);
      return { kind, y, face: f, use: f.use, crop: f.walls[0]?.key ?? `face:${f.id}`, plan: f.plan ?? null, plaza: f.kind === 'plaza' ? f.plaza : null, pad: f.kind === 'pad' ? f.pad : null, masonry: masonryAt(x, z) };
    }
    // The hillside's surface class (hillside.mjs): its shares here, for the colours.
    if (!inBox(x, z)) return null;
    const hs = { rock: bilinear(shares[0], x, z), bank: bilinear(shares[1], x, z), lane: bilinear(shares[2], x, z), slope: bilinear(hillSlope, x, z) };
    const kind = hs.rock > 0.5 || hs.bank > 0.5 ? KIND.BANK : hs.lane > 0.5 ? KIND.LANE : KIND.NONE;
    return { kind, y, hill: hs, works: worksDist(x, z), rock: hs.rock > 0.5, natural: true, masonry: masonryAt(x, z) };
  };
  const designed = (x, z) => {
    const o = ownerAt(x, z);
    if (o === -1) { const y = hillside(x, z), L = infoOf(-1, x, z, y); return L; }
    return infoOf(o, x, z, rawHeight(o, x, z));
  };
  const groundAt = (x, z) => height(ownerAt(x, z), x, z);
  const geometry = assembleGround(mesh, { blendAt, terrain, colour, infoOf, nearHeightAt });
  const t4 = Date.now();

  // --- Masonry ----------------------------------------------------------------------------
  // Where a chain's end meets another chain's end at a corner (one coming in,
  // one going out), its masonry ends on the corner's bisector, as the other's
  // does, so the two meet without a gap.
  const partnerAt = (c, start) => {
    const v = start ? c.vs[0] : c.vs.at(-1), dir = start ? [c.pts[1], c.pts[0]] : [c.pts.at(-2), c.pts.at(-1)];
    let best = null;
    for (const oi of chainsAt.get(v) ?? []) {
      const o = chains[oi];
      if (o === c || o.loop || !o.spans?.length) continue;
      // Coming in where c goes out, or going out where c comes in, with the span reaching the corner.
      const q = start ? (o.vs.at(-1) === v && Math.abs(o.spans.at(-1)[1] - o.line.length) < 1e-6 ? o.pts.at(-2) : null)
        : (o.vs[0] === v && o.spans[0][0] < 1e-6 ? o.pts[1] : null);
      if (!q) continue;
      const ax = dir[1].x - dir[0].x, az = dir[1].z - dir[0].z, bx = start ? dir[1].x - q.x : q.x - dir[1].x, bz = start ? dir[1].z - q.z : q.z - dir[1].z;
      const t = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
      if (t < (2 * Math.PI) / 3 && (!best || t < best.t)) best = { t, q };
    }
    return best?.q ?? null;
  };
  // The heads' heights: the face above a wall's edge (which may be tilted), or the ground behind.
  const headOf = (c) => {
    const L = c.line;
    const headAt = (s) => { const w = wallEdges[c.edges[Math.min(c.edges.length - 1, upper(c.S, s))]]; if (!faces[w.hi]?.plane) return w.yHi; const q = L.at(s); return levelIn(w.hi, q.x, q.z); };
    const level = c.yHi !== null ? (s) => headAt(s) + 0.04 : (s) => { const q = L.at(s, 0.5); return groundAt(q.x, q.z) + 0.04; };
    // (Where the wall carries a stair that runs up to it, its head stays under the steps.)
    return (s) => {
      const q = L.at(Math.min(L.length, Math.max(0, s)), 0.3), st = stairAt(q.x, q.z);
      return st?.against.length ? Math.min(level(s), st.rampAt(st.line.closest(q.x, q.z).s) - 0.2) : level(s);
    };
  };
  // The height each wall's face leans from (walls.mjs, plane): the heads' upper envelope falling WP.plane m a metre along the
  // wall, and on into the walls that run on from its ends within 35°, so that the masonry of one line lies in one plane.
  const PLANE = WP.plane, planes = new Map();
  {
    const ends = new Map(), at = (v) => { let l = ends.get(v); if (!l) ends.set(v, (l = [])); return l; };
    for (const c of chains) {
      if (!c.spans.length) continue;
      const top = headOf(c), S1 = [];
      for (const [a, b] of c.spans) { const n = Math.max(1, Math.ceil((b - a) / 0.5)); for (let i = 0; i <= n; i++) { const s = Math.min(b - 1e-3, Math.max(a + 1e-3, a + ((b - a) * i) / n)); S1.push([s, top(s)]); } }
      planes.set(c, S1);
      if (c.loop) continue;
      const d = (p, q) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return { x: (q.x - p.x) / l, z: (q.z - p.z) / l }; };
      at(c.vs[0]).push({ c, s: 0, d: d(c.pts[0], c.pts[1]), out: true }); at(c.vs.at(-1)).push({ c, s: c.line.length, d: d(c.pts.at(-2), c.pts.at(-1)), out: false });
    }
    const env = (S1, s) => { let y = -Infinity; for (const [t, h] of S1) y = Math.max(y, h - PLANE * Math.abs(t - s)); return y; };
    for (let round = 0; round < 4; round++) {
      const more = [];
      for (const l of ends.values()) for (const a of l) for (const b of l) {
        if (a === b || a.out === b.out || a.d.x * b.d.x + a.d.z * b.d.z < Math.cos((35 * Math.PI) / 180)) continue;
        const y = env(planes.get(b.c), b.s);
        if (y > env(planes.get(a.c), a.s) + 1e-3) more.push([a, y]);
      }
      if (!more.length) break;
      for (const [a, y] of more) planes.get(a.c).push([a.s, y]);
    }
    for (const [c, S1] of planes) planes.set(c, (s) => env(S1, s));
  }
  // A house or a free wall built on a terrace's wall, on the same line to a few decimetres, is one masonry with it: drawn
  // each on its own line the two weave through each other. There the terrace's wall comes forward to stand FLUSH[1] m proud
  // of what it carries, and goes back to its own line within FLUSH[2] m past the end of it.
  const FLUSH = WP.flush, stands = [];
  const houseLean = Math.tan((WP.houseBatter * Math.PI) / 180);
  for (const p of plans) {
    for (const h of p.houses) {
      const area2 = h.ring.reduce((t, q, i) => { const r = h.ring[(i + 1) % h.ring.length]; return t + q.x * r.z - r.x * q.z; }, 0), sg = Math.sign(area2);
      h.ring.forEach((q, i) => { const r = h.ring[(i + 1) % h.ring.length], l = Math.hypot(r.x - q.x, r.z - q.z); if (l > 0.5) stands.push({ a: q, l, d: { x: (r.x - q.x) / l, z: (r.z - q.z) / l }, n: { x: (sg * (r.z - q.z)) / l, z: (-sg * (r.x - q.x)) / l }, back: (y) => houseLean * (y - h.y), top: h.y + (h.eave ?? 2) }); });
    }
    for (const w of p.free) for (let i = 1; i < w.points.length; i++) for (const sg of [-1, 1]) {
      const [q, r] = [w.points[i - 1], w.points[i]], l = Math.hypot(r.x - q.x, r.z - q.z), n = { x: (sg * (r.z - q.z)) / l, z: (-sg * (r.x - q.x)) / l };
      const o = sg > 0 ? Math.max(...w.offsets) : -Math.min(...w.offsets); // (offsets run to the left of the line, as n for sg 1)
      if (l > 0.5) stands.push({ a: { x: q.x + n.x * o, z: q.z + n.z * o }, l, d: { x: (r.x - q.x) / l, z: (r.z - q.z) / l }, n, back: () => 0, top: w.top });
    }
  }
  const flushed = { walls: 0, length: 0 };
  const shiftOf = (c) => {
    const L = c.line, top = headOf(c), pl = planes.get(c), S1 = [], n = Math.max(1, Math.ceil(L.length / 0.5));
    const batterAt = (s) => wallEdges[c.edges[Math.min(c.edges.length - 1, upper(c.S, s))]].tag?.batter ?? TAN_B;
    for (let i = 0; i <= n; i++) {
      const s = (L.length * i) / n, q = L.at(s), k = L.seg(s), out = { x: -L.n[k].x, z: -L.n[k].z }, t = top(Math.min(L.length - 1e-3, Math.max(1e-3, s))), low = L.at(s, -0.6), foot = Math.min(t, groundAt(low.x, low.z));
      let v = 0;
      for (const H of stands) {
        if (H.n.x * out.x + H.n.z * out.z < Math.cos((8 * Math.PI) / 180) || H.top < t - 0.2) continue;
        const u = (q.x - H.a.x) * H.d.x + (q.z - H.a.z) * H.d.z; if (u < -0.6 || u > H.l + 0.6) continue;
        const ahead = (H.a.x - q.x) * H.n.x + (H.a.z - q.z) * H.n.z;
        const d = Math.max(...[t, foot].map((y) => ahead - H.back(y) - (pl(s) - y) * batterAt(s)));
        if (Math.abs(ahead - H.back(t) - (pl(s) - t) * batterAt(s)) < FLUSH[0] && d > -FLUSH[1]) v = Math.max(v, d + FLUSH[1]);
      }
      S1.push([s, v]);
    }
    const on = S1.filter(([, v]) => v > 0); if (!on.length) return () => 0;
    flushed.walls++; flushed.length += on.length * (L.length / n);
    const near = (s) => { let v = 0; for (const [t, w] of on) v = Math.max(v, w * Math.max(0, 1 - Math.abs(t - s) / FLUSH[2])); return v; };
    return (s) => near(Math.min(L.length, Math.max(0, s)));
  };
  const out = [];
  for (const c of chains) {
    const L = c.line;
    const pre = !c.loop && c.spans.length && c.spans[0][0] < 1e-6 ? partnerAt(c, true) : null;
    const post = !c.loop && c.spans.length && Math.abs(c.spans.at(-1)[1] - L.length) < 1e-6 ? partnerAt(c, false) : null;
    let LX = pre || post ? new Line([...(pre ? [pre] : []), ...c.pts, ...(post ? [post] : [])]) : L;
    if (LX.p.length !== L.p.length + (pre ? 1 : 0) + (post ? 1 : 0)) LX = L;
    const off = LX !== L && pre ? LX.S[1] : 0;
    for (const [a, b] of c.spans) {
      const top = headOf(c), plane = planes.get(c), shift = c.spans.length ? shiftOf(c) : null, behind = (s) => { const q = L.at(Math.min(L.length, Math.max(0, s)), WP.head + 0.06); return groundAt(q.x, q.z); };
      const lowAt = (s) => { const p = L.at(s, -0.3), q = L.at(s, -0.9); return Math.min(groundAt(p.x, p.z), groundAt(q.x, q.z)); };
      const foot = (s) => Math.min(lowAt(s), top(s) - 0.2) - 0.45;
      const kindAt = (s) => wallEdges[c.edges[Math.min(c.edges.length - 1, Math.max(0, upper(c.S, s)))]];
      const g = wallMesh(LX, a + off, b + off, { top: (s) => top(s - off), foot: (s) => foot(s - off), batter: c.edges.some((i) => wallEdges[i].tag?.batter) ? (s) => kindAt(s - off).tag?.batter ?? TAN_B : TAN_B, head: WP.head, plane: (s) => plane(s - off), shift: (s) => shift(s - off), behind: (s) => behind(s - off), step: 1, rise: 1 });
      for (const q of g.pieces) {
        const pc = { ...q, a: q.a - off, b: q.b - off };
        const w = kindAt((pc.a + pc.b) / 2);
        out.push({ geometry: pc.geometry, kind: w.kind, tag: w.tag, tags: w.tags, hi: c.hi, lo: w.lo, use: c.hi >= 0 ? faces[c.hi]?.use : null,
          lowY: lowAt((pc.a + pc.b) / 2), T: top((pc.a + pc.b) / 2) - 0.04, length: pc.b - pc.a });
      }
    }
  }
  // Free-standing walls: the plans', then those the edits file names.
  const free = [];
  for (const p of plans) for (const w of p.free) {
    const L = new Line(w.points), [o0, o1] = [Math.min(...w.offsets), Math.max(...w.offsets)], frame = (s, o, y) => { const q = L.at(s, o); return [q.x, y, q.z]; };
    // (Where its end runs into higher ground, the wall goes on inside it: a foot over its top would turn it inside out.)
    const foot = (s) => w.foot ?? Math.min(w.top - 0.3, ...[o0 - 0.3, o1 + 0.3].map((o) => { const q = L.at(s, o); return groundAt(q.x, q.z) - 0.5; }));
    // Both faces lean in from the higher ground beside it, as the houses' walls do that stand in line with it.
    const stand = w.foot ?? quant([0.1, 0.5, 0.9].flatMap((t) => [o0 - 0.3, o1 + 0.3].map((o) => { const q = L.at(t * L.length, o); return groundAt(q.x, q.z); })), 0.75);
    const lean = (y) => Math.min((o1 - o0) / 2 - 0.15, Math.max(0, y - stand) * TAN_B);
    free.push({ key: w.key, geometry: prism(0, L.length, { frame, foot, top: () => w.top, outer: (s, y) => o1 - lean(y), inner: (s, y) => o0 + lean(y), step: 1, rise: 1, breaks: L.breaks }) });
  }
  if (edits.free?.size) {
    E.forEach((e, ei) => {
      const t = e.tags.find((x) => edits.free.has(x.tag.key));
      if (!t) return;
      const A = V[e.a], B = V[e.b], mid = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 };
      if (walledAt(mid.x, mid.z)) return;
      const L = new Line([A, B]), y = Math.max(groundAt(mid.x, mid.z), ...[0.5, -0.5].map((o) => { const q = L.at(L.length / 2, o); return groundAt(q.x, q.z); }));
      const frame = (s, o, yy) => { const q = L.at(s, o); return [q.x, yy, q.z]; };
      free.push({ key: t.tag.key, geometry: prism(0, L.length, { frame, foot: () => y - 0.6, top: () => y + WP.free, outer: () => 0.4, inner: () => -0.4, step: 1, rise: 1 }) });
    });
  }
  // Stairs: side walls, and the steps where the ramp climbs.
  const sides = [], steps = [];
  for (const st of stairs) {
    const L = st.line, w = st.w;
    // The side walls run the stair's band to its ends, 0.3 m past the line,
    // where the walls it crosses stop (their spans clear of the band), so
    // the two meet: each as high as the higher of the stair and the ground
    // just behind it, holding that ground or carrying the stair.
    const E0 = 0.3, d0 = L.d[0], d1 = L.d.at(-1), pa = L.p[0], pb = L.p.at(-1);
    const LX = new Line([{ x: pa.x - d0.x * E0, z: pa.z - d0.z * E0 }, ...L.p.slice(1, -1), { x: pb.x + d1.x * E0, z: pb.z + d1.z * E0 }]);
    for (const sg of [-1, 1]) {
      if (st.against.includes(sg)) continue; // the wall it runs against is its side
      // What the wall holds behind it: the ground (its median over a metre
      // along the stair), the rock too: a stair cut into the rock is lined
      // with coursed walls, not left with the cut's face beside it.
      const behind = (s) => quant([-0.5, -0.25, 0, 0.25, 0.5].map((d) => st.outside(s + d, sg)), 0.5);
      const top = (s) => Math.max(st.rampAt(s - E0), behind(s - E0)) + 0.08, foot = (s) => Math.min(st.rampAt(s - E0), st.outside(s - E0, sg)) - 0.5;
      const frame = (s, o, y) => { const q = LX.at(s, o); return [q.x, y, q.z]; };
      // (Not where the edits file says the stair runs against bare rock, as a photograph shows it: the rock is its side.)
      const bare = (s) => { const q = LX.at(s, sg * (w + st.sh)); return bareRock.some((r) => inRing(r, q.x, q.z)) || stairs.some((t) => t !== st && [0.1, 1, 1.9].some((k) => { const p = LX.at(s, sg * (w + k * st.sh)); return onSteps(t, p.x, p.z, 0.1); })); }; // (nor across another stair's steps)
      const runs = [];
      for (let s = 0, r = null; s <= LX.length + 1e-9; s += 0.25) {
        const t = Math.min(s, LX.length);
        if (bare(t)) { r = null; continue; }
        if (r) r[1] = t; else runs.push((r = [t, t]));
      }
      for (const [s0, s1] of runs) if (s1 - s0 >= 0.5) sides.push({ key: st.key, geometry: prism(s0, s1, { frame, foot, top, outer: () => (sg > 0 ? w + 2 * st.sh : -w), inner: () => (sg > 0 ? w : -(w + 2 * st.sh)), step: st.side ? 0.25 : 1, rise: 1, breaks: LX.breaks }) });
    }
    const m = st.ramp.length - 1, y0 = st.ramp[0], rise = Math.abs(st.ramp[m] - y0), R = rise > 0.1 ? rise / Math.max(1, Math.round(rise / SP.riser)) : SP.riser; // (whole steps from end to end)
    const frame = (s, o, yy) => { const p = L.at(s, o); return [p.x, yy, p.z]; };
    let cur = null;
    const emit = () => {
      if (!cur || cur.s1 - cur.s0 < 0.05) return;
      const top = y0 + cur.n * R;
      steps.push({ key: st.key, geometry: prism(Math.max(0, cur.s0 - 0.02), Math.min(L.length, cur.s1 + 0.02), { frame, foot: () => top - R - 0.5, top: () => top, outer: (s) => st.reach(s, 1), inner: (s) => -st.reach(s, -1), step: 2, rise: 2, breaks: L.breaks }) });
    };
    for (let i = 0; i < m; i++) {
      const flight = st.slopeAt((i + 0.5) * st.ds) > 0.02;
      const n = Math.round(((st.ramp[i] + st.ramp[i + 1]) / 2 - y0) / R);
      if (!flight) { emit(); cur = null; continue; }
      if (cur && cur.n === n) cur.s1 = (i + 1) * st.ds;
      else { emit(); cur = { n, s0: i * st.ds, s1: (i + 1) * st.ds }; }
    }
    emit();
  }
  const t5 = Date.now();

  // --- 6. Quality gate and plan ------------------------------------------------------------
  const tracedChains = traceChains(N, (e) => e.tags.some((t) => t.tag.cls === 'terrace'));
  const builtLines = chains.flatMap((c) => c.spanPts ?? []);
  const lint = {
    traced: lintLines(walls.map((w) => w.points)),
    network: lintLines(tracedChains, { others: traceChains(N, (e) => !e.tags.some((t) => t.tag.cls === 'terrace')), otherBand: [0, 0] }),
    built: lintLines(builtLines, { band: [-0.15, WP.head], others: stairs.flatMap((st) => [-1, 1].map((sg) => [0, ...st.line.breaks, st.line.length].map((s) => st.line.at(s, sg * (st.w + st.sh))))) }),
    faces: lintFaces(faces.filter((f) => f.level).map((f) => ({ area: f.area, perimeter: f.perimeter }))),
    short: builtLines.filter((p) => polyLength(p) < WP.minLength).length,
    hillside: lintHillside({
      spans: chains.flatMap((c) => c.spans.map(([a, b]) => ({ line: c.line, a, b, top: (s) => (c.yHi !== null ? wallEdges[c.edges[Math.min(c.edges.length - 1, upper(c.S, s))]].yHi : null) }))),
      ownerAt, groundAt, footAt: (o, x, z) => (o >= 0 ? levelIn(o, x, z) : Number.isFinite(M.at(x, z)) && inBox(x, z) ? bilinear(natural, x, z) : NaN),
      classified: (x, z) => designed(x, z) !== null, inside: (x, z) => inRing(area, x, z),
      nodes: { nx, nz, X, Z, S, hill: onHill }, heap: GP.heap ?? 0.5,
    }),
  };
  const count = (k) => faces.filter((f) => f.level && f.kind === k).length;
  const links = N.E.filter((e) => e.tags.some((t) => t.tag.cls === 'link'));
  const byWhy = {}; for (const e of links) for (const t of e.tags) if (t.tag.cls === 'link') byWhy[t.tag.why] = (byWhy[t.tag.why] ?? 0) + 1;
  const wallLen = (k) => out.filter((w) => w.kind === k).reduce((s, w) => s + w.length, 0);
  const report = `${log}: network of ${walls.length} traced walls and ${plazas.length} plazas: ${N1.merges.length} merged stretches (${N1.merges.reduce((s, m) => s + m.length, 0).toFixed(0)} m), `
    + `links ${Object.entries(byWhy).map(([k, v]) => `${v} ${k}`).join(', ')}, ${treads.length + more.length} tread closures, ${splits.length} step lines fitted to the scan (${splits.reduce((a, l) => a + length(l.pts), 0).toFixed(0)} m), ${pads.length} building platforms for ${need.length} of ${claims.length} outlines (${Object.entries(why).map(([k, v]) => `${v} ${k}`).join(', ')}); `
    + `${V.length} vertices, ${E.length} edges, ${faces.filter((f) => f.level).length} levelled faces (${count('tread')} treads, ${count('plaza')} plazas, ${count('pad')} pads), ${faces.filter((f) => !f.level).length} hillside (${faces.filter((f) => f.rock).length} rock, ${faces.filter((f) => f.rock).reduce((a, f) => a + f.area, 0).toFixed(0)} m²); `
    + `walls ${out.length} pieces, ${(['plan', 'terrace', 'split', 'plaza', 'pad', 'step', 'link', 'cut', 'rock', 'return'].map((k) => `${k} ${wallLen(k).toFixed(0)} m`)).join(', ')}; ${stairs.length} stairs; `
    + `floors ${['tread', 'plaza', 'measured', 'fitted'].map((o) => `${[...floors.values()].filter((f) => f.on === o).length} ${o}`).join(', ')}; plazas ${[...new Set(faces.filter((f) => f.kind === 'plaza' && !f.plan).map((f) => `${f.plaza.key.split(':').at(-1)} ${levels[f.id].toFixed(2)}`))].join(', ')}; `
    + `${((t1 - t0) / 1e3).toFixed(1)} s network, ${((t2 - t1) / 1e3).toFixed(1)} s platforms, ${((t3 - t2) / 1e3).toFixed(1)} s walls, ${((t4 - t3) / 1e3).toFixed(1)} s ground, ${((t5 - t4) / 1e3).toFixed(1)} s masonry\n`
    + `${log}: lint: traced ${lintText(lint.traced)}\n${log}: lint: network ${lintText(lint.network)}\n${log}: lint: built ${lintText(lint.built)}, ${lint.short} under ${WP.minLength} m (${alone} short pieces standing alone dropped)\n`
    + `${log}: lint: faces ${lint.faces.count}, ${lint.faces.small} under 4 m², ${lint.faces.slivers} slivers\n`
    + `${log}: lint: hillside ${lintHillsideText(lint.hillside)}; fitted over ${fit.nodes} nodes in ${fit.iterations} passes; ${outcrop.blocks} outcrop blocks, ${outcrop.fallen} fallen; in the outline ${Object.entries(hillArea).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v.toFixed(0)} m²`).join(', ')}\n`
    + `${log}: between the scan's risers (plan.between): ${betweenText(networks)}\n`
    + `${log}: merges by deciding rule: ${Object.entries(N.merges.reduce((o, m) => { const r = (o[m.rule] ??= [0, 0]); r[0]++; r[1] += m.length; return o; }, {})).sort((a, b) => b[1][1] - a[1][1]).map(([k, [n, L]]) => `${k} ${n} (${L.toFixed(0)} m)`).join(', ')}`;
  console.log(report);
  try {
    mkdirSync(`baked/${SITE.id}`, { recursive: true });
    writeFileSync(`baked/${SITE.id}/llaqta-plan.svg`, planSvg({ area, N, faces, levels, chains, stairs }));
  } catch (e) { console.warn(`${log}: plan not written (${e.message})`); }
  try {
    const src = sourcePlan({
      area, N, faces, chains, stairs, claims, labels, merged: networks.flatMap((n) => n.lines),
      wallAt: (c, s) => wallEdges[c.edges[Math.min(c.edges.length - 1, upper(c.S, s))]],
      grid: { nx, nz, X, Z, S, used: (k) => used[k] === 1, own, hill: onHill, cls: hillCls, bankW, seen: dEv, forced: forceCls },
      reach: Math.max(NP.merge[0], NP.tread?.[0] ?? 0, NP.oblique?.[2] ?? 0) + 0.25,
    });
    console.log(`${log}: ${src.text}`);
    writeFileSync(`baked/${SITE.id}/llaqta-sources.svg`, src.svg);
  } catch (e) { console.warn(`${log}: source plan not written (${e.message})`); }

  // Traced walls with the level of the faces above them (the cast tools' runs).
  const runs = walls.map((w) => {
    let s = 0, wsum = 0;
    E.forEach((e, ei) => {
      const t = e.tags.find((x) => x.tag.key === w.key && x.tag.cls === 'terrace') ?? e.tags.find((x) => x.tag.also?.includes(w.key));
      if (!t) return;
      const up = FO[2 * ei + (t.fwd ? 0 : 1)], y = yOf(up), L = dist2(V[e.a], V[e.b]);
      if (Number.isFinite(y)) { s += y * L; wsum += L; }
    });
    const line = new Line(w.points);
    line.keys = line.keys.map(() => w.key);
    return { key: w.key, kind: 'terrace', use: w.use, line, T: wsum ? s / wsum : NaN };
  }).filter((r) => Number.isFinite(r.T));
  return {
    holes, ground: geometry, walls: out, free, sides, steps, outcrop: outcrop.geometry, floors, designed, levelAt: groundAt, report, lint,
    runs, pads: [...faces.filter((f) => f.kind === 'plaza' && !f.plan).map((f) => ({ key: f.plaza.key, y: levels[f.id], plaza: true })), ...pads.map((p) => ({ key: p.key, y: p.y, plaza: false, members: p.members }))],
    stairs, faces, levels, network: N, edits, chains, wallEdges, splits, hill,
    hillside: { nx, nz, BOX, S, H: Hn, natural, bounds, own, used, cls: hillCls, bankW, dataW, seen: seenNode, rockW, ownerAt, blendAt },
    worksDist,
  };
}

/** The ground mesh: positions, normals (blended to the near mesh's at the border), colours, skirts. */
function assembleGround(mesh, { blendAt, terrain, colour, infoOf, nearHeightAt }) {
  const { pos, owner, tri, skirts } = mesh;
  const P = pos.slice(), I = tri.slice(), own = owner.slice();
  // Beside a stair the ground steps from face to face where no wall can stand (the stair's band stops them):
  // what is too steep there for earth to lie (45 degrees) is the rock and packing stone behind the masonry.
  const FACED = -1e9;
  for (let t = 0; t < I.length; t += 3) {
    const [i, j, k] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    if (own[I[t]] > -2) continue;
    const e1 = [P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]], e2 = [P[k] - P[i], P[k + 1] - P[i + 1], P[k + 2] - P[i + 2]];
    const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    if (Math.abs(ny) > 0.7 * Math.hypot(nx, ny, nz)) continue;
    for (let c = 0; c < 3; c++) { const v = I[t + c] * 3; I[t + c] = own.length; own.push(FACED); P.push(P[v], P[v + 1], P[v + 2]); }
  }
  const n0 = P.length / 3, high = new Set(); // (a step without masonry, higher than a stone or two: the same)
  for (const s of skirts) {
    const b = P.length / 3;
    if (Math.max(s.quad[0][1] - s.quad[3][1], s.quad[1][1] - s.quad[2][1]) > 0.35) for (let q = 0; q < 4; q++) high.add(b + q);
    for (const q of s.quad) { P.push(q[0], q[1], q[2]); own.push(s.owner); }
    // Facing out (the lower side): quad A-top, B-top, B-bottom, A-bottom.
    const [a, c] = [s.quad[0], s.quad[1]], ex = c[0] - a[0], ez = c[2] - a[2];
    const nrm = { x: -ez, z: ex }; // the normal of the winding (b, b+1, b+2)
    if (nrm.x * s.out.x + nrm.z * s.out.z > 0) I.push(b, b + 2, b + 1, b, b + 3, b + 2); else I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
  g.computeVertexNormals();
  const p = g.attributes.position.array, nor = g.attributes.normal.array;
  const alb = new Float32Array(P.length), ids = new Uint16Array(P.length / 3);
  for (let v = 0; v < P.length / 3; v++) {
    const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2], w = blendAt(x, z);
    if (v < n0 && w < 1) {
      const m = nearNormalAt(terrain, x, z), nn = [0, 1, 2].map((c) => lerp(m[c], nor[v * 3 + c], w)), l = Math.hypot(...nn);
      nor.set(nn.map((c) => c / l), v * 3);
    }
    const faced = own[v] === FACED || (v >= n0 && high.has(v));
    const L = faced ? { kind: KIND.BANK, y, hill: { rock: 1, bank: 0, lane: 0, slope: 1 }, works: 0, rock: true, natural: true, masonry: 0 } : v < n0 ? infoOf(own[v], x, z, y) : { kind: KIND.BANK, y, masonry: 1 };
    const c = colour(x, z, L, w);
    alb.set(c.albedo, v * 3);
    ids[v] = c.id;
  }
  return skirtBorder(g, alb, ids, (x, z) => nearHeightAt(x, z), (x, z) => blendAt(x, z) < 1e-3);
}

/** A 0.5 m skirt below the mesh's border edges and an underlay 0.3 m out (as ../patch.mjs). */
function skirtBorder(g, alb, ids, below, rim) {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array, index = Array.from(g.index.array);
  const count = new Map();
  const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) { const k = key(index[t + e], index[t + (e + 1) % 3]); count.set(k, (count.get(k) ?? 0) + 1); }
  const edges = [], outward = new Map();
  // Only the patch's outer border (where the blend to the near mesh is complete): the faces' own edges meet each other.
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = index[t + e], b = index[t + (e + 1) % 3], c = index[t + (e + 2) % 3];
    if (count.get(key(a, b)) !== 1) continue;
    if (!rim(pos[a * 3], pos[a * 3 + 2]) || !rim(pos[b * 3], pos[b * 3 + 2])) continue;
    edges.push([a, b]);
    const ex = pos[b * 3] - pos[a * 3], ez = pos[b * 3 + 2] - pos[a * 3 + 2], l = Math.hypot(ex, ez) || 1;
    let ox = -ez / l, oz = ex / l;
    if (ox * (pos[c * 3] - pos[a * 3]) + oz * (pos[c * 3 + 2] - pos[a * 3 + 2]) > 0) { ox = -ox; oz = -oz; }
    for (const v of [a, b]) { const o = outward.get(v) ?? [0, 0]; o[0] += ox; o[1] += oz; outward.set(v, o); }
  }
  const n0 = pos.length / 3, extra = new Map(), under = new Map();
  const P2 = Array.from(pos), N2 = Array.from(nor), A2 = Array.from(alb), I2 = Array.from(ids);
  const low = (v) => {
    if (!extra.has(v)) { extra.set(v, n0 + extra.size); P2.push(pos[v * 3], pos[v * 3 + 1] - 0.5, pos[v * 3 + 2]); N2.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); A2.push(alb[v * 3], alb[v * 3 + 1], alb[v * 3 + 2]); I2.push(ids[v]); }
    return extra.get(v);
  };
  for (const [a, b] of edges) { const la = low(a), lb = low(b); index.push(b, a, la, b, la, lb); }
  const base = n0 + extra.size;
  const out = (v) => {
    if (!under.has(v)) {
      under.set(v, base + under.size);
      const o = outward.get(v), l = Math.hypot(o[0], o[1]) || 1, x = pos[v * 3] + (o[0] / l) * 0.3, z = pos[v * 3 + 2] + (o[1] / l) * 0.3;
      P2.push(x, Math.min(pos[v * 3 + 1], below(x, z)) - 0.03, z); N2.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); A2.push(alb[v * 3], alb[v * 3 + 1], alb[v * 3 + 2]); I2.push(ids[v]);
    }
    return under.get(v);
  };
  for (const [a, b] of edges) { const oa = out(a), ob = out(b); index.push(b, a, oa, b, oa, ob); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P2), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N2), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  return { geometry: geo, albedo: new Float32Array(A2), ids: Uint16Array.from(I2) };
}

/** Polylines of the edges `keep` selects, chained through vertices of degree 2 among them. */
/** The OpenStreetMap lines that yielded to the scan's risers (plan.between), over every network drawn: per line its longest yield in any one network, and the riser lines it went to. */
export function betweenYields(networks) {
  const by = new Map();
  for (const n of networks) {
    const per = new Map();
    for (const m of n.merges) if (m.rule === 'between') {
      const r = per.get(m.yielded) ?? { length: 0, to: new Set() };
      r.length += m.length; r.to.add(m.kept); per.set(m.yielded, r);
    }
    for (const [k, r] of per) if (!by.has(k) || by.get(k).length < r.length) by.set(k, r);
  }
  return [...by].map(([key, r]) => ({ key, length: r.length, to: [...r.to] })).sort((a, b) => b.length - a.length);
}
function betweenText(networks) {
  const y = betweenYields(networks);
  return `${y.length} lines, ${y.reduce((s, r) => s + r.length, 0).toFixed(0)} m: ${y.map((r) => `${r.key.split(':').at(-1)} ${r.length.toFixed(1)} m (to ${r.to.map((k) => k.split(':').at(-1)).join(', ')})`).join('; ')}`;
}

function traceChains(N, keep) {
  const { V, E } = N, sel = E.map((e, i) => (keep(e) ? i : -1)).filter((i) => i >= 0);
  const adj = new Map();
  for (const i of sel) for (const v of [E[i].a, E[i].b]) (adj.get(v) ?? adj.set(v, []).get(v)).push(i);
  const used = new Set(), out = [];
  const walk = (v0, e0) => {
    const pts = [V[v0]];
    let v = v0, e = e0;
    while (e !== undefined && !used.has(e)) {
      used.add(e);
      v = E[e].a === v ? E[e].b : E[e].a;
      pts.push(V[v]);
      const nb = adj.get(v);
      e = nb.length === 2 ? nb.find((x) => x !== e) : undefined;
    }
    return pts;
  };
  for (const [v, es] of adj) if (es.length !== 2) for (const e of es) if (!used.has(e)) out.push(walk(v, e));
  for (const i of sel) if (!used.has(i)) out.push(walk(E[i].a, i));
  return out;
}

const polyLength = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += dist2(p[i - 1], p[i]); return l; };
function upper(S, s) { let k = 0; while (k + 1 < S.length - 1 && S[k + 1] <= s) k++; return k; }
function centroid(r) { let x = 0, z = 0; for (const p of r) { x += p.x; z += p.z; } return { x: x / r.length, z: z / r.length }; }

/** Least distance between two rings' outlines (0 where they cross or one holds the other). */
function ringGap(a, b) {
  if (inRing(a, b[0].x, b[0].z) || inRing(b, a[0].x, a[0].z)) return 0;
  let d = Infinity;
  for (const [r, o] of [[a, b], [b, a]]) for (const p of r) for (let i = 0; i < o.length; i++) d = Math.min(d, closestOnSeg(p, o[i], o[(i + 1) % o.length]).d);
  return d;
}

function hull(points) {
  const p = points.map((q) => ({ x: q.x, z: q.z })).sort((a, b) => a.x - b.x || a.z - b.z);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (hi.length >= 2 && cross(hi.at(-2), hi.at(-1), q) <= 0) hi.pop(); hi.push(q); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}

/** A ring offset outward by d, mitred (the ring's own corners; for convex rings). */
function grow(ring, d) {
  let a2 = 0;
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a2 += p.x * q.z - q.x * p.z; }
  const sg = a2 > 0 ? 1 : -1;
  const nrm = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (sg * (b.z - a.z)) / l, z: (-sg * (b.x - a.x)) / l }; };
  return ring.map((q, i) => {
    const a = nrm(ring[(i - 1 + ring.length) % ring.length], q), b = nrm(q, ring[(i + 1) % ring.length]);
    let mx = a.x + b.x, mz = a.z + b.z;
    const l = Math.hypot(mx, mz);
    if (l < 1e-6) return { x: q.x + a.x * d, z: q.z + a.z * d };
    mx /= l; mz /= l;
    const c = Math.max(0.5, mx * b.x + mz * b.z);
    return { x: q.x + (mx * d) / c, z: q.z + (mz * d) / c };
  });
}

/** The plan: faces coloured by level, walls, other edges, stairs. */
function planSvg({ area, N, faces, levels, chains, stairs }) {
  const xs = area.map((p) => p.x), zs = area.map((p) => p.z);
  const x0 = Math.min(...xs) - 20, x1 = Math.max(...xs) + 20, z0 = Math.min(...zs) - 20, z1 = Math.max(...zs) + 20;
  const lv = faces.filter((f) => f.level).map((f) => levels[f.id]), lo = Math.min(...lv), hi = Math.max(...lv);
  const ramp = (t) => { const s = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]], f = Math.min(0.9999, Math.max(0, t)) * 4, i = Math.floor(f), u = f - i; return `rgb(${s[i].map((c, k) => Math.round(c + (s[i + 1][k] - c) * u)).join(',')})`; };
  const path = (rings) => rings.map((r) => `M${r.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).join('L')}Z`).join('');
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${z0} ${x1 - x0} ${z1 - z0}" width="${Math.round((x1 - x0) * 5)}" height="${Math.round((z1 - z0) * 5)}">`,
    `<rect x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}" fill="#f4f1ea"/>`, `<path d="${path([area])}" fill="none" stroke="#999" stroke-width="0.4" stroke-dasharray="2 1"/>`];
  for (const f of faces) {
    const fill = f.level ? ramp((levels[f.id] - lo) / (hi - lo)) : '#ddd8cc';
    out.push(`<path d="${path(f.rings)}" fill="${fill}" fill-rule="evenodd" stroke="none"><title>${f.id} ${f.kind} ${f.level ? levels[f.id].toFixed(2) : ''}</title></path>`);
  }
  for (const e of N.E) {
    const cls = e.tags.map((t) => t.tag.cls), A = N.V[e.a], B = N.V[e.b];
    const traced = cls.some((c) => c === 'terrace' || c === 'plaza' || c === 'pad');
    out.push(`<line x1="${A.x.toFixed(2)}" y1="${A.z.toFixed(2)}" x2="${B.x.toFixed(2)}" y2="${B.z.toFixed(2)}" stroke="${traced ? '#777' : '#4a7fd0'}" stroke-width="${traced ? 0.15 : 0.1}"${traced ? '' : ' stroke-dasharray="0.6 0.4"'}/>`);
  }
  for (const c of chains) for (const p of c.spanPts ?? []) out.push(`<polyline points="${p.map((q) => `${q.x.toFixed(2)},${q.z.toFixed(2)}`).join(' ')}" fill="none" stroke="#111" stroke-width="0.45" stroke-linejoin="miter"/>`);
  for (const s of stairs) out.push(`<path d="${path([s.ring])}" fill="#b07a4a" fill-opacity="0.7" stroke="#6b4423" stroke-width="0.1"/>`);
  out.push(`<text x="${x0 + 4}" y="${z0 + 10}" font-size="6" fill="#333">levels ${lo.toFixed(1)}–${hi.toFixed(1)} m; black: walls; grey: traced lines without a wall; blue: closures and links</text>`, '</svg>');
  return out.join('\n');
}

// Faces of the llaqta's wall network (./network.mjs) and their levels: each
// face is a tread, platform, plaza, building platform or lane on one level,
// or the open hillside, which keeps the measured ground.
//
// - A face is levelled where a traced terrace wall has it on its upper side
//   (its tread), where a tread closure (./network.mjs, closeTreads) bounds it,
//   inside a plaza or a building platform; the rest is hillside, as are
//   levelled faces larger than P.natural[0] m² over which the ground spreads
//   more than P.natural[1] m (p10–p90), with no measured level of their own,
//   and, whatever their size, faces the scan does not measure as ground but
//   sees whole (its lowest surface, `steep`) falling more than P.slope m
//   across them (a slope too steep for the scan's cells to read as ground),
//   and faces above a slope's foot the scan traced (a terrace line marked
//   above: hillside).
// - Levels: one unknown per levelled face, solved by weighted least squares:
//   the scan's ground over the face (its median, weight from its spread and
//   count) as data, so a measured face keeps the scan's level; plazas and
//   building platforms with a measured level; the scan's profiles across the
//   traced walls (the upper level on the face behind, the riser between the
//   two faces where the ground before the wall agrees); the hillside as a
//   weak prior; faces behind one wall tied together; and every traced wall
//   holding at least its least riser where no measurement says otherwise.

import { Line } from '../terraces.mjs';
import { inRings } from './planar.mjs';

/** Grid points (step-aligned) inside rings (even-odd), by scanlines. */
export function fillRings(rings, step, fn, box = null) {
  const b = box ?? ringsBox(rings);
  for (let j = Math.ceil(b.z0 / step); j * step <= b.z1; j++) {
    const z = j * step, xs = [];
    for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
      const a = r[i], c = r[k];
      if ((a.z > z) !== (c.z > z)) xs.push(a.x + ((z - a.z) * (c.x - a.x)) / (c.z - a.z));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.ceil(xs[k] / step); i * step < xs[k + 1]; i++) fn(i * step, z);
  }
}
export function ringsBox(rings) {
  const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const r of rings) for (const p of r) { if (p.x < b.x0) b.x0 = p.x; if (p.x > b.x1) b.x1 = p.x; if (p.z < b.z0) b.z0 = p.z; if (p.z > b.z1) b.z1 = p.z; }
  return b;
}
const quant = (a, f) => { if (!a.length) return NaN; const s = a.slice().sort((p, q) => p - q); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };

/** Distance from (x, z) to the nearest edge of the rings. */
function edgeDist(rings, x, z) {
  let best = Infinity;
  for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
    const a = r[k], b = r[i], ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / l2));
    best = Math.min(best, Math.hypot(x - a.x - ex * t, z - a.z - ez * t));
  }
  return best;
}

/**
 * What each face of the network is and what the scan and the hillside
 * read over it.
 * @param N the network ({ V, E, F })
 * @param scan (x, z) => the scan's ground or NaN; hill (x, z) => the ground
 * @param steep (x, z) => the scan's lowest surface, its steep cells included, or NaN
 * @param plazas [{ key, ring, y?, w? }]; pads [{ key, ring, y, members }]
 * @returns faces [{ id, rings, area, box, level: bool, kind: 'tread'|'plaza'|'pad'|'hill', use, walls: [edge ids below it], scan: { n, median, p10, p90, cover }, hill: {...}, plaza, pad, owners: Set }]
 */
export function describeFaces(N, { scan, steep = null, hill, plazas = [], pads = [], P }) {
  const { V, E, F } = N;
  const out = F.faces.map((f) => ({ id: f.id, rings: f.rings, area: f.area, box: f.box, cycles: f.cycles }));
  // Boundary: traced walls with the face above or below, tread closures.
  for (const f of out) {
    f.walls = []; f.below = []; f.owners = new Set(); f.closures = 0;
    let len = 0;
    for (const c of f.cycles) for (const h of c) {
      const e = E[h >> 1], L = Math.hypot(V[e.a].x - V[e.b].x, V[e.a].z - V[e.b].z);
      len += L;
      for (const t of e.tags) {
        if (t.tag.cls === 'terrace' || t.tag.cls === 'split') {
          // The half-edge runs a → b when h is even; the face is on its left.
          const along = (h & 1) === 0 ? t.fwd : !t.fwd;
          (along ? f.walls : f.below).push({ e: h >> 1, L, key: t.tag.key, use: t.tag.use });
          if (along && t.tag.line?.above === 'hillside') f.foot = (f.foot ?? 0) + L;
        } else if (t.tag.cls === 'tread' && t.tag.owner) { (f.ownerLines ??= new Map()).set(t.tag.owner, t.tag.line?.ownerPts); f.closures += L; }
      }
    }
    f.perimeter = len;
    const up = f.walls.reduce((s, w) => s + w.L, 0);
    const field = f.walls.filter((w) => w.use === 'field').reduce((s, w) => s + w.L, 0);
    f.use = up > 0 ? (field > up / 2 ? 'field' : 'platform') : null;
    f.upLength = up;
  }
  // Samples: the scan and the hillside over each face (0.5 m), clear of its
  // edges by half a metre (the wall's foot and head).
  const S = 0.5;
  for (const f of out) {
    let sc = [], near = [];
    const hl = [], al = [], gl = [], ql = [];
    let n = 0;
    fillRings(f.rings, S, (x, z) => {
      n++;
      const h = hill(x, z);
      if (Number.isFinite(h)) hl.push(h);
      const d = edgeDist(f.rings, x, z);
      if (d < 0.2) return;
      if (steep && d >= 0.5) { const a = steep(x, z); if (Number.isFinite(a)) al.push(a); }
      // The lowest surface's gradient here (central differences over 1 m).
      if (steep) {
        const a = steep(x, z);
        if (Number.isFinite(a)) ql.push(a);
        const e = steep(x + 0.5, z), w = steep(x - 0.5, z), s = steep(x, z + 0.5), n = steep(x, z - 0.5);
        if (Number.isFinite(e) && Number.isFinite(w) && Number.isFinite(s) && Number.isFinite(n)) gl.push(Math.hypot(e - w, s - n));
      }
      const s = scan(x, z);
      if (Number.isFinite(s)) (d < 0.5 ? near : sc).push(s);
    }, f.box);
    // A narrow face (the treads of the western flank): from 0.2 m off its edges.
    if (sc.length < 8) sc = sc.concat(near);
    // Narrower still: a finer grid.
    if (sc.length < 8 && f.area < 400) {
      const fine = [];
      fillRings(f.rings, 0.25, (x, z) => { if (edgeDist(f.rings, x, z) >= 0.2) { const s = scan(x, z); if (Number.isFinite(s)) fine.push(s); } }, f.box);
      if (fine.length > sc.length) { sc = fine; n = Math.max(n, fine.length); }
    }
    // A face too small for a grid point: its first ring's centroid.
    if (!n) { const c = centroid(f.rings[0]); hl.push(hill(c.x, c.z)); n = 1; }
    f.samples = n;
    f.scan = { n: sc.length, median: quant(sc, 0.5), p10: quant(sc, 0.1), p90: quant(sc, 0.9), cover: sc.length / n, values: sc };
    f.hill = { median: quant(hl, 0.5), p10: quant(hl, 0.1), p90: quant(hl, 0.9) };
    f.steep = { n: al.length, cover: al.length / n, p10: quant(al, 0.1), p90: quant(al, 0.9), grad: quant(gl, 0.5), graded: gl.length, gcover: gl.length / n, median: quant(ql, 0.5), seenAll: ql.length };
    f.inside = (x, z) => x >= f.box.x0 && x <= f.box.x1 && z >= f.box.z0 && z <= f.box.z1 && inRings(f.rings, x, z);
    const c = interior(f);
    f.point = c;
    // A closure bounds its wall's tread on one side only: the face is the
    // wall's where it lies behind it (on its left).
    for (const [k, pts] of f.ownerLines ?? []) {
      if (!pts) { f.owners.add(k); continue; }
      const cl = (f.ownerLine = new Line(pts)).closest(c.x, c.z);
      if (cl.o > 0 && cl.over < 1) f.owners.add(k);
    }
    f.plaza = plazas.find((p) => inRings([p.ring], c.x, c.z)) ?? null;
    // A tread inside a plaza's outline that the scan shows a step above or
    // below the plaza (the raised terraces along the Main Plaza's edges)
    // keeps its own level.
    if (f.plaza && f.walls.length && f.scan.n >= 8 && f.scan.cover >= 0.3 && Number.isFinite(f.plaza.y) && Math.abs(f.scan.median - f.plaza.y) > (P.plazaStep ?? 0.5)) f.plaza = null;
    // Where platforms' margins overlap, the face goes to the platform whose building it lies in.
    f.pad = pads.find((p) => p.claims?.some((r) => inRings([r], c.x, c.z))) ?? pads.find((p) => p.rings.some((r) => inRings([r], c.x, c.z))) ?? null;
  }
  for (const f of out) {
    if (f.pad) f.kind = 'pad';
    else if (f.plaza) f.kind = 'plaza';
    else if (f.upLength >= Math.min(2, 0.2 * f.perimeter) || f.owners.size) f.kind = 'tread';
    else f.kind = 'hill';
    // A large face over sloping ground, measured as such or not at all, is hillside.
    const spread = (f.scan.cover >= 0.3 ? f.scan.p90 - f.scan.p10 : f.hill.p90 - f.hill.p10);
    if (f.kind === 'tread' && f.area > P.natural[0] && spread > P.natural[1]) f.kind = 'hill';
    // A slope the scan sees whole but not as ground (too steep for its cells), whatever its size.
    const seen = f.scan.n >= P.measured[0] && f.scan.cover >= P.measured[1];
    if (f.kind === 'tread' && !seen && f.steep.cover >= P.measured[1] && f.steep.p90 - f.steep.p10 > P.slope) f.kind = 'hill';
    // Above a slope's foot the scan traced lies the slope itself.
    if (f.kind === 'tread' && f.foot >= 1) f.kind = 'hill';
    f.seen = seen;
    // Rock: a slope seen whole whose lowest surface stands steeper than earth
    // or fill can lie (P.rock[0], as a gradient over 1 m), the bare granite
    // of the hill the works are built round.
    f.rock = !!P.rock && f.kind === 'hill' && !seen && f.steep.cover >= P.measured[1] && f.steep.p90 - f.steep.p10 > P.natural[1] && f.steep.grad >= P.rock[0];
    f.level = f.kind !== 'hill';
  }
  // The rock runs on into the small faces beside it that no traced wall
  // holds (at least P.least of line on their lower side) and that the scan
  // does not see as ground but sees whole, steeper than that: no tread is
  // levelled on them (their 'treads' are the rock's sheet joints).
  if (P.rock) {
    const { V, E } = N, adj = new Map();
    E.forEach((e, ei) => {
      const a = F.faceOf[2 * ei], b = F.faceOf[2 * ei + 1];
      if (a < 0 || b < 0 || a === b) return;
      const L = Math.hypot(V[e.a].x - V[e.b].x, V[e.a].z - V[e.b].z);
      for (const [p, q] of [[a, b], [b, a]]) { const m = adj.get(p) ?? adj.set(p, new Map()).get(p); m.set(q, (m.get(q) ?? 0) + L); }
    });
    const takes = (f) => f.kind === 'tread' && !f.seen && !f.forced && f.area <= P.rock[2] && f.upLength < P.least && f.steep.gcover >= P.rock[1] && f.steep.graded >= 4 && f.steep.grad >= P.rock[0];
    for (let changed = true; changed;) {
      changed = false;
      for (const f of out) {
        if (!takes(f)) continue;
        if (![...(adj.get(f.id) ?? [])].some(([g, L]) => out[g].rock && L >= 1)) continue;
        f.kind = 'hill'; f.rock = true; f.level = false; changed = true;
      }
    }
    // The faces left beside the rock that the scan does not see as ground
    // take its lowest surface as their data (faces.mjs, solveLevels).
    for (const f of out) if (f.level && !f.seen && [...(adj.get(f.id) ?? [])].some(([g, L]) => out[g].rock && L >= 1)) f.nearRock = true;
  }
  return out;
}

function centroid(r) { let x = 0, z = 0; for (const p of r) { x += p.x; z += p.z; } return { x: x / r.length, z: z / r.length }; }

/** A point well inside a face: the grid point (0.25 m) furthest from its edges. */
export function interior(f) {
  let best = null, bd = -1;
  const step = Math.max(0.1, Math.min(1, Math.sqrt(f.area) / 20));
  fillRings(f.rings, step, (x, z) => { const d = edgeDist(f.rings, x, z); if (d > bd) { bd = d; best = { x, z }; } }, f.box);
  if (best) return best;
  // Thin faces: midpoints of edges nudged inside.
  const r = f.rings[0];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (const o of [0.01, 0.05, 0.2]) { const x = mx + ((b.z - a.z) / l) * -o, z = mz + (-(b.x - a.x) / l) * -o; if (inRings(f.rings, x, z)) return { x, z }; }
  }
  return centroid(r);
}

/**
 * Solves one level per levelled face (see the head of this file).
 * @param faces describeFaces' output
 * @param N the network; profiles: Map edge id -> { upper, riser, lower, w, wr } from the scan
 * @returns Float64Array of levels by face id (NaN for hillside faces)
 */
export function solveLevels(faces, N, { profiles = new Map(), weight, P }) {
  const lv = faces.filter((f) => f.level);
  const idx = new Map(lv.map((f, i) => [f.id, i]));
  const n = lv.length;
  const A = Array.from({ length: n }, () => new Float64Array(n)), rhs = new Float64Array(n);
  const data = (i, y, w) => { A[i][i] += w; rhs[i] += w * y; };
  const diff = (a, b, w, t) => { A[a][a] += w; A[b][b] += w; A[a][b] -= w; A[b][a] -= w; rhs[a] += w * t; rhs[b] -= w * t; };
  const measured = new Float64Array(n), scanned = new Uint8Array(n);
  // (Each face records what set its level, for the source plan, ./sources.mjs:
  // levelFrom, and riserHeld or tied where a rule placed it from a neighbour.)
  lv.forEach((f, i) => {
    f.fixed = null; f.levelFrom = null; f.riserHeld = false; f.tied = false;
    // A level the edits file sets (data/sites/machu-picchu/features/llaqta-edits.json).
    if (Number.isFinite(f.forced)) { f.fixed = f.forced; data(i, f.forced, 1e6); measured[i] = 1e6; f.levelFrom = f.plan ? (f.plan.evidence === 'measured' ? 'scan' : 'edit') : 'edit'; return; }
    if (f.kind === 'pad' && Number.isFinite(f.pad.y)) { f.fixed = f.pad.y; data(i, f.pad.y, 1e6); measured[i] = 1e6; f.levelFrom = f.pad.measured ? 'pad-measured' : 'pad-fitted'; return; }
    // A plaza is one plane: every face of it at the plaza's measured level.
    if (f.kind === 'plaza' && Number.isFinite(f.plaza.y)) { f.fixed = f.plaza.y; data(i, f.plaza.y, 1e6); measured[i] = 1e6; f.levelFrom = 'plaza'; return; }
    // The scan over the face.
    const s = f.scan;
    // (A small face the scan sees tightly counts too: the narrow treads of the flanks.)
    if ((s.n >= P.measured[0] && (s.cover >= P.measured[1] || s.n >= 5 * P.measured[0])) || (s.n >= 3 && s.p90 - s.p10 < 0.5)) {
      const w = Math.min(1, s.n / 40) * weight(s.p10, s.p90);
      data(i, s.median, w); measured[i] += w; scanned[i] = 1; f.levelFrom = 'scan';
    }
    // Beside the rock, unseen as ground: the lowest surface over the face
    // (as a measurement spreading a metre).
    else if (f.nearRock && s.n < 3 && f.steep.seenAll >= P.measured[0] / 2 && Number.isFinite(f.steep.median)) {
      const w = Math.min(1, f.steep.seenAll / 40) * weight(f.steep.median - 0.5, f.steep.median + 0.5);
      data(i, f.steep.median, w); measured[i] += w; scanned[i] = 1; f.levelFrom = 'rock-surface';
    }
    // The hillside, weakly.
    if (Number.isFinite(f.hill.median)) data(i, f.hill.median, P.prior * Math.sqrt(Math.max(1, f.samples)));
  });
  // Across each traced wall between two levelled faces.
  const pairs = [];
  N.E.forEach((e, ei) => {
    const fl = N.F.faceOf[2 * ei], fr = N.F.faceOf[2 * ei + 1];
    if (fl === fr || fl < 0 || fr < 0) return;
    for (const t of e.tags) {
      if (t.tag.cls !== 'terrace' && t.tag.cls !== 'split') continue;
      const up = t.fwd ? fl : fr, down = t.fwd ? fr : fl;
      const iu = idx.get(up), id = idx.get(down);
      const L = Math.hypot(N.V[e.a].x - N.V[e.b].x, N.V[e.a].z - N.V[e.b].z);
      const pr = profiles.get(ei);
      // The profile across the wall where the scan does not see the face itself
      // (on the narrow flights a profile can read the next tread behind).
      if (iu !== undefined && pr && !scanned[iu]) { data(iu, pr.upper, pr.w * L / 10); faces[up].levelFrom ??= 'profile'; }
      if (iu !== undefined && id !== undefined) {
        pairs.push({ iu, id, L, use: t.tag.use, pr });
        // The scan's riser, where the ground before the wall agrees with the face below.
        const fd = faces[down];
        // Where the scan sees one of the two, the riser places the other: it
        // counts at most a share of that face's own measurement (as the ties).
        const seen = scanned[iu] ? measured[iu] : scanned[id] ? measured[id] : Infinity;
        if (pr?.riser != null && !(scanned[iu] && scanned[id]) && !(fd.scan.n >= P.measured[0] && Math.abs(fd.scan.median - pr.lower) > 1)) {
          diff(iu, id, Math.min(pr.wr * L / 10, P.tie[1] * seen), pr.riser);
          if (scanned[iu] !== scanned[id]) faces[scanned[iu] ? down : up].levelFrom ??= 'profile';
        }
      }
      break;
    }
  });
  // Faces behind one wall (split by its closures) share its level.
  N.E.forEach((e, ei) => {
    const fl = N.F.faceOf[2 * ei], fr = N.F.faceOf[2 * ei + 1];
    if (fl === fr || fl < 0 || fr < 0) return;
    const a = idx.get(fl), b = idx.get(fr);
    if (a === undefined || b === undefined) return;
    if (!e.tags.every((t) => t.tag.cls === 'tread' || t.tag.cls === 'link')) return;
    const own = (f) => new Set([...f.owners, ...f.walls.map((w) => w.key)]);
    const oa = own(faces[fl]), ob = own(faces[fr]);
    if (![...oa].some((k) => ob.has(k))) return;
    // Not where the scan sees both on different levels.
    if (scanned[a] && scanned[b] && Math.abs(faces[fl].scan.median - faces[fr].scan.median) > P.tie[2]) return;
    const L = Math.hypot(N.V[e.a].x - N.V[e.b].x, N.V[e.a].z - N.V[e.b].z);
    const cap = Math.max(measured[a], measured[b]) > 0 ? P.tie[1] * Math.max(measured[a], measured[b]) : Infinity;
    diff(a, b, Math.min(P.tie[0] * L, cap), 0);
    if ((measured[a] > 0) !== (measured[b] > 0)) faces[measured[a] > 0 ? fr : fl].tied = true;
  });
  // Least risers, where the scan does not measure both faces: penalties added
  // while broken, moving only the face it does not measure.
  const solve = (extra) => {
    const M = A.map((r) => Float64Array.from(r)), b = Float64Array.from(rhs);
    for (const c of extra) {
      if (c.one !== undefined) { M[c.one][c.one] += c.w; b[c.one] += c.w * c.t; continue; }
      M[c.a][c.a] += c.w; M[c.b][c.b] += c.w; M[c.a][c.b] -= c.w; M[c.b][c.a] -= c.w; b[c.a] += c.w * c.t; b[c.b] -= c.w * c.t;
    }
    return gauss(M, b);
  };
  // A riser is implied only where the traced wall runs between the two faces
  // for at least P.least in all: a short piece at a line's end, where it
  // passes a corner of another face, implies nothing.
  const along = new Map();
  for (const p of pairs) along.set(`${p.iu},${p.id}`, (along.get(`${p.iu},${p.id}`) ?? 0) + p.L);
  const active = new Map();
  let x = solve([]);
  for (let it = 0; it < 30; it++) {
    let added = 0;
    for (const p of pairs) {
      if (measured[p.iu] > 0 && measured[p.id] > 0) continue;
      const lo = p.use === 'field' ? P.riser[0] : P.riser[1], key = `${p.iu},${p.id}`;
      if (along.get(key) < P.least) continue;
      if (x[p.iu] - x[p.id] < lo - 0.05 && !active.has(key)) {
        // Only the face the scan does not measure moves: it is held lo from
        // where the other one stands (re-aimed as that one moves).
        const w = 1e3 * along.get(key);
        if (measured[p.iu] > 0) active.set(key, { one: p.id, by: p.iu, d: -lo, w });
        else if (measured[p.id] > 0) active.set(key, { one: p.iu, by: p.id, d: lo, w });
        else active.set(key, { a: p.iu, b: p.id, w, t: lo });
        added++; }
    }
    if (!added) break;
    for (const c of active.values()) for (const j of c.one !== undefined ? [c.one] : [c.a, c.b]) lv[j].riserHeld = true;
    for (let k = 0; k < 10; k++) {
      for (const c of active.values()) if (c.one !== undefined) c.t = x[c.by] + c.d;
      const y = solve([...active.values()]);
      let moved = 0;
      for (let i = 0; i < n; i++) moved = Math.max(moved, Math.abs(y[i] - x[i]));
      x = y;
      if (moved < 0.005) break;
    }
  }
  // Neighbours closer than a wall's least step share one level (a fixed
  // level among them, else their area-weighted mean), so the ground holds no
  // step lower than a wall: greedily, closest first, while a group spans no
  // more than that.
  if (P.flush > 0) {
    const root = lv.map((_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    const lo = Float64Array.from(x), hi = Float64Array.from(x), fix = lv.map((f) => (f.fixed ?? null));
    const cand = [];
    N.E.forEach((e, ei) => {
      const a = idx.get(N.F.faceOf[2 * ei]), b = idx.get(N.F.faceOf[2 * ei + 1]);
      if (a === undefined || b === undefined || a === b) return;
      const d = Math.abs(x[a] - x[b]);
      if (d < P.flush) cand.push([d, a, b]);
    });
    cand.sort((p, q) => p[0] - q[0]);
    for (const [, a, b] of cand) {
      const ra = find(a), rb = find(b);
      if (ra === rb) continue;
      if (Math.max(hi[ra], hi[rb]) - Math.min(lo[ra], lo[rb]) > P.flush) continue;
      if (fix[ra] !== null && fix[rb] !== null && Math.abs(fix[ra] - fix[rb]) > 1e-6) continue;
      root[rb] = ra; lo[ra] = Math.min(lo[ra], lo[rb]); hi[ra] = Math.max(hi[ra], hi[rb]); fix[ra] = fix[ra] ?? fix[rb];
    }
    const sum = new Map();
    lv.forEach((f, i) => { const r = find(i), s = sum.get(r) ?? { w: 0, y: 0 }; s.w += f.area; s.y += f.area * x[i]; sum.set(r, s); });
    x = x.map((_, i) => { const r = find(i); return fix[r] ?? sum.get(r).y / sum.get(r).w; });
  }
  const out = new Float64Array(faces.length).fill(NaN);
  lv.forEach((f, i) => { out[f.id] = x[i]; f.measuredW = measured[i]; });
  return out;
}

function gauss(A, b) {
  const n = b.length, x = new Float64Array(n);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    const d = A[c][c] || 1e-9;
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / d;
      if (!f) continue;
      const Ar = A[r], Ac = A[c];
      for (let k = c; k < n; k++) Ar[k] -= f * Ac[k];
      b[r] -= f * b[c];
    }
  }
  for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / (A[r][r] || 1e-9); }
  return x;
}

/**
 * Steps the scan shows inside a face that no line explains: for each
 * levelled tread or lane face whose scanned ground spreads more than
 * P.spread (p10–p90), the best split of its samples into two levels across
 * a straight line parallel to one of the face's sides (or its principal
 * axis); kept where the two levels differ by at least P.step, the split
 * explains at least P.explain of the variance and each side holds at least
 * P.share of the samples. Each line runs across the face from edge to edge,
 * its higher side on the left.
 * @returns [{ key, cls: 'split', pts, face, step }]
 */
export function fitSteps(faces, scan, P) {
  const out = [];
  for (const f of faces) {
    if (!f.level || f.kind === 'pad' || f.kind === 'plaza' || f.area < P.area) continue;
    const pts = [];
    fillRings(f.rings, 0.5, (x, z) => { if (edgeDist(f.rings, x, z) < 0.3) return; const y = scan(x, z); if (Number.isFinite(y)) pts.push({ x, z, y }); }, f.box);
    if (pts.length < P.minN) continue;
    const ys = pts.map((p) => p.y);
    if (quant(ys, 0.9) - quant(ys, 0.1) < P.spread) continue;
    // Candidate directions: the face's sides of 2 m or more, and its principal axis.
    const dirs = [];
    const addDir = (ux, uz) => { const a = Math.atan2(uz, ux), m = ((a % Math.PI) + Math.PI) % Math.PI; if (!dirs.some((d) => Math.abs(d - m) < 0.09 || Math.abs(Math.abs(d - m) - Math.PI) < 0.09)) dirs.push(m); };
    for (const r of f.rings) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b.x - a.x, b.z - a.z); if (L >= 2) addDir((b.x - a.x) / L, (b.z - a.z) / L); }
    let best = null;
    const total = sse(ys);
    for (const th of dirs) {
      const u = { x: Math.cos(th), z: Math.sin(th) }, nrm = { x: -u.z, z: u.x };
      const sorted = pts.map((p) => ({ t: p.x * nrm.x + p.z * nrm.z, y: p.y })).sort((a, b) => a.t - b.t);
      const N = sorted.length, m = Math.max(4, Math.ceil(P.share * N));
      const cs = [0], cs2 = [0];
      for (const p of sorted) { cs.push(cs.at(-1) + p.y); cs2.push(cs2.at(-1) + p.y * p.y); }
      for (let k = m; k <= N - m; k++) {
        if (sorted[k].t - sorted[k - 1].t < 1e-6) continue;
        const e1 = cs2[k] - cs[k] ** 2 / k, e2 = cs2[N] - cs2[k] - (cs[N] - cs[k]) ** 2 / (N - k);
        if (!best || e1 + e2 < best.e) best = { e: e1 + e2, th, u, nrm, k, t: (sorted[k].t + sorted[k - 1].t) / 2, lo: sorted.slice(0, k).map((p) => p.y), hi: sorted.slice(k).map((p) => p.y) };
      }
    }
    if (!best || best.e > (1 - P.explain) * total) continue;
    const ml = quant(best.lo, 0.5), mh = quant(best.hi, 0.5);
    if (Math.abs(mh - ml) < P.step) continue;
    // The line across the face: its longest stretch inside it.
    const o = { x: best.nrm.x * best.t, z: best.nrm.z * best.t }, hits = [];
    for (const r of f.rings) for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], ex = b.x - a.x, ez = b.z - a.z;
      const den = best.u.x * ez - best.u.z * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = a.x - o.x, wz = a.z - o.z, s = (wx * ez - wz * ex) / den, v = (wx * best.u.z - wz * best.u.x) / den;
      if (v >= 0 && v < 1) hits.push(s);
    }
    hits.sort((a, b) => a - b);
    let seg = null;
    for (let i = 0; i + 1 < hits.length; i += 2) if (!seg || hits[i + 1] - hits[i] > seg[1] - seg[0]) seg = [hits[i], hits[i + 1]];
    if (!seg || seg[1] - seg[0] < P.least) continue;
    const at = (s) => ({ x: o.x + best.u.x * s, z: o.z + best.u.z * s });
    // Higher side on the left: the left of travel along u is −nrm; the high samples lie at larger t (along +nrm) when mh > ml.
    const pts2 = mh > ml ? [at(seg[1] + 0.01), at(seg[0] - 0.01)] : [at(seg[0] - 0.01), at(seg[1] + 0.01)];
    out.push({ key: `split-${f.id}-${Math.round(best.t * 10)}`, cls: 'split', src: 'cast', pts: pts2, face: f.id, step: Math.abs(mh - ml), levels: [ml, mh] });
  }
  return out;
}

function sse(a) { let s = 0, s2 = 0; for (const v of a) { s += v; s2 += v * v; } return s2 - (s * s) / a.length; }

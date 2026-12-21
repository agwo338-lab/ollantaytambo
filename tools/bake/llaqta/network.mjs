// The llaqta's wall network: one planar graph drawn from every traced line
// (OpenStreetMap's terrace walls, the CAST 2005 scan's terrace edges, the
// plazas' outlines, and in a second pass the building platforms), cleaned by
// fixed rules before anything is built on it (./build.mjs):
//
// 1. Straighten. Each traced line is simplified (Douglas–Peucker, P.straighten):
//    Inca walls run straight between corners; the scan's traced edges carry
//    the raster's steps.
// 2. Merge. Where two lines run within P.merge[0] of each other and within
//    P.merge[1]° of parallel for at least P.merge[2] m, they are one wall
//    drawn twice: the worse yields its stretch to the better (a terrace wall
//    before a plaza's or platform's outline; between terrace walls the one
//    whose line the scan's step edge follows more closely, else
//    OpenStreetMap's, else the longer). Lines the build draws itself
//    (building platforms' outlines, tread closures) yield within P.merge[3].
//    An OpenStreetMap line and a scan line that cross at P.oblique[0]–[1]°
//    are one wall drawn twice where they run within P.oblique[2] (the walls
//    of one flight run parallel): the worse yields there, as above.
//    Two terrace walls within P.tread[0] of each other and P.tread[1]° of
//    parallel are read against the scan across them (Inca design: a tread
//    is deep enough to use, and a flight's drop is taken in whole risers):
//    where the ground beside one line and the strip between them lie level
//    (within P.tread[2]) while the other line holds a riser (at least
//    P.tread[3]), the first is that wall drawn twice and yields, whatever
//    the ranking; where the scan shows a riser at both, both stand. Where
//    the scan says nothing the ranking decides; between lines the scan fits
//    equally (or not at all) it prefers the line that runs with its flight
//    (the length-weighted direction of the terrace lines within P.flight[0],
//    compared in steps of P.flight[1]°), then the straighter one (the traced
//    points' deviation from the straightened line, in steps of P.flight[2]).
//    Where the scan resolves a flight, an OpenStreetMap line that runs
//    between two of the scan's riser lines (P.between: one each side, the
//    two within [0] of each other across it, parallel within [1]°) and holds no riser of its own there (the
//    scan sees both sides, under [2] apart) lies on a tread: it yields that stretch to the nearer
//    riser ('between'), whatever the ranking.
//    Each merge records the rule that decided it.
// 3. Close. An end that stops short of another line (P.close m) is
//    snapped onto it (within P.snap), run on along its direction to meet it,
//    joined to another loose end at the corner their directions make, or
//    returned to the nearest line behind it (on its tread's side first): a
//    corner, a T or a return, each an inferred link.
// 4. Node. Crossings and ends on lines become vertices; dangling stubs
//    shorter than P.stub (overshoots past a junction) are dropped.
// 5. Faces. The graph's faces are polygonized; faces smaller than P.face[0]
//    m² or thinner than P.face[1] m merge into the neighbour they share the
//    longest boundary with (the edge between them dropped).
//
// Every edge keeps its provenance: the traced features it stands for, the
// lines it was merged with, and for links why it was drawn.

import { Line } from '../terraces.mjs';
import { closestOnSeg, faces as polygonize, inRings, intersect, length, nodeLines, rayHit, SegGrid, signedArea, simplify } from './planar.mjs';

const DEG = Math.PI / 180;

/**
 * @param o.lines [{ key, cls: 'terrace' | 'plaza' | 'pad' | 'split', pts, closed?, use?, src?, quality? (lower is better), rank? }]
 * @param o.P { straighten, merge: [dist, angle°, least, dist for drawn lines], close, snap, stub, face: [area, width] }
 * @param o.edits { drop: Set<key>, keep: Set<key> (never yields in a merge), free: Set<key> }
 * @param o.scan (x, z) => the scan's ground (NaN where unseen), for plan.tread
 * @param o.across (x, z) => the scan's lowest surface, edge cells included, for plan.between
 * @returns {{ V, E, F, lines, merges, links, report }}
 */
export function buildNetwork({ lines: input, P, edits = {}, scan = null, across = null }) {
  const drop = edits.drop ?? new Set(), keep = edits.keep ?? new Set();
  // 1. Straighten.
  const lines = input.filter((l) => !drop.has(l.key)).map((l, i) => {
    let pts = l.pts.map((q) => ({ x: q.x, z: q.z }));
    if (l.closed) {
      if (Math.hypot(pts[0].x - pts.at(-1).x, pts[0].z - pts.at(-1).z) > 1e-6) pts.push({ ...pts[0] });
    }
    const raw = pts;
    pts = l.closed ? simplifyRing(pts, P.straighten) : simplify(pts, P.straighten);
    // How far the traced points waver about the straightened line (RMS).
    let w2 = 0;
    for (const q of raw) { let m = Infinity; for (let k = 1; k < pts.length; k++) m = Math.min(m, closestOnSeg(q, pts[k - 1], pts[k]).d); if (Number.isFinite(m)) w2 += m * m; }
    return { ...l, i, pts, waver: raw.length > 2 ? Math.sqrt(w2 / raw.length) : 0 };
  });
  // (An outline the edits file draws, a surface edit's, never yields.)
  const CLS = { surface: -1, terrace: 0, split: 0, plaza: 1, pad: 1, link: 2, tread: 3 };
  const walled = (l) => l.cls === 'terrace' || l.cls === 'split';
  // The ranking, criterion by criterion; a criterion either line lacks is passed over.
  const FL = P.flight ?? null;
  const RULES = [
    ['class', (l) => CLS[l.cls] ?? 1],
    ['edit', (l) => (keep.has(l.key) ? -1 : 0)],
    ['scan', (l) => l.quality ?? Infinity],
    ['flight', (l) => (FL && walled(l) && l.flight !== undefined ? Math.round(l.flight / FL[1]) : undefined)],
    ['straight', (l) => (FL && walled(l) ? Math.round(l.waver / FL[2]) : undefined)],
    ['osm', (l) => (l.src === 'osm' ? 0 : 1)],
    ['length', (l) => -length(l.pts)],
  ];
  const decide = (a, b) => {
    for (const [rule, f] of RULES) { const x = f(a), y = f(b); if (x === undefined || y === undefined || x === y) continue; return { win: x < y, rule }; }
    return { win: a.i < b.i, rule: 'order' };
  };
  const better = (a, b) => decide(a, b).win;

  // 2. Merge near-parallel duplicates.
  const [MD, MA, MIN] = P.merge, cosA = Math.cos(MA * DEG);
  const OB = P.oblique ?? null, cosO = OB ? Math.cos(OB[1] * DEG) : 1, cosO0 = OB ? Math.cos(OB[0] * DEG) : 1;
  const segOf = (lines) => {
    const g = new SegGrid(4);
    for (const l of lines) for (let k = 1; k < l.pts.length; k++) {
      const a = l.pts[k - 1], b = l.pts[k], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L > 1e-6) g.add({ l, k, a, b, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L, L }, a, b);
    }
    return g;
  };
  const merges = [];
  {
    const grid = segOf(lines);
    // Each wall's flight: the mean direction (axial, length-weighted) of the
    // other terrace lines within FL[0]; the line's mean deviation from it.
    if (FL) for (const l of lines) {
      if (!walled(l)) continue;
      let dev = 0, wsum = 0;
      for (let k = 1; k < l.pts.length; k++) {
        const a = l.pts[k - 1], b = l.pts[k], L = Math.hypot(b.x - a.x, b.z - a.z);
        if (L < 1e-6) continue;
        const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        let c2 = 0, s2 = 0, n = 0;
        const seen = new Set();
        for (const e of grid.near(m, FL[0])) {
          if (e.l === l || !walled(e.l) || seen.has(e)) continue;
          seen.add(e);
          if (closestOnSeg(m, e.a, e.b).d > FL[0]) continue;
          const t = 2 * Math.atan2(e.uz, e.ux);
          c2 += e.L * Math.cos(t); s2 += e.L * Math.sin(t); n += e.L;
        }
        if (n < FL[0]) continue;
        const mean = Math.atan2(s2, c2) / 2, own = Math.atan2(b.z - a.z, b.x - a.x);
        let d = Math.abs(own - mean) % Math.PI; if (d > Math.PI / 2) d = Math.PI - d;
        dev += L * d / DEG; wsum += L;
      }
      if (wsum > 0.5 * length(l.pts)) l.flight = dev / wsum;
    }
    // The scan across a pair of walls: 'dup' where l's side and the strip
    // between lie level and the other holds a riser (l drawn twice), 'kept'
    // the other way round, 'both' where each holds one.
    const TR = scan && P.tread ? P.tread : null, cosT = TR ? Math.cos(TR[1] * DEG) : 1;
    // A flight the scan resolves: an OpenStreetMap line that runs between
    // two of the scan's riser lines (one on each side, together within BT[0]
    // of it, so no third riser fits between them; within BT[1]° of
    // parallel), where the scan shows no riser of its own (BT[2] or more
    // across it), lies on a tread of that flight and yields to the nearer
    // riser ('between'). Only where the scan sees both sides of it.
    const BT = across && P.between ? P.between : null, cosB = BT ? Math.cos(BT[1] * DEG) : 1;
    const riserAcross = (p, ux, uz) => {
      const side = (o0, o1) => {
        const v = [];
        for (let t = -1; t <= 1; t += 0.25) for (let o = o0; o <= o1 + 1e-9; o += 0.25) {
          const y = across(p.x + ux * t - uz * o, p.z + uz * t + ux * o);
          if (Number.isFinite(y)) v.push(y);
        }
        v.sort((a, b) => a - b);
        return v.length >= 4 ? v[v.length >> 1] : NaN;
      };
      const a = side(-1, -0.25), b = side(0.25, 1);
      // (Where the scan does not see both sides, it cannot say the line holds no riser.)
      return !(Number.isFinite(a) && Number.isFinite(b)) || Math.abs(a - b) >= BT[2];
    };
    const betweenAt = (l, p, ux, uz) => {
      if (!BT || l.src !== 'osm' || l.cls !== 'terrace' || keep.has(l.key)) return null;
      const near = [null, null];
      for (const e of grid.near(p, BT[0])) {
        if (e.l === l || e.l.src !== 'cast' || e.l.cls !== 'terrace' || e.l.above === 'hillside') continue;
        if (Math.abs(e.ux * ux + e.uz * uz) < cosB) continue;
        const c = closestOnSeg(p, e.a, e.b);
        if (c.d > BT[0] || c.t <= 0 || c.t >= 1) continue;
        const k = (c.x - p.x) * -uz + (c.z - p.z) * ux > 0 ? 1 : 0;
        if (!near[k] || c.d < near[k].d) near[k] = { l: e.l, d: c.d };
      }
      if (!near[0] || !near[1] || near[0].d + near[1].d > BT[0] || riserAcross(p, ux, uz)) return null;
      return near[0].d <= near[1].d ? near[0] : near[1];
    };
    // Medians of the scan over a band 4 m along the pair: beyond each line
    // (0.5–1 m out) and in the strip between them (0.3 m clear of both).
    const band = (p, ux, uz, nx, nz, o0, o1) => {
      const v = [];
      for (let t = -2; t <= 2; t += 0.25) for (let o = o0; o <= o1 + 1e-9; o += 0.25) {
        const y = scan(p.x + ux * t + nx * o, p.z + uz * t + nz * o);
        if (Number.isFinite(y)) v.push(y);
      }
      v.sort((a, b) => a - b);
      return v.length >= 3 ? v[v.length >> 1] : NaN;
    };
    const verdict = (p, c, ux, uz) => {
      const nx = (c.x - p.x) / c.d, nz = (c.z - p.z) / c.d;
      const a = band(p, ux, uz, nx, nz, -1, -0.5), m = band(p, ux, uz, nx, nz, 0.3, Math.max(0.3, c.d - 0.3)), b = band(p, ux, uz, nx, nz, c.d + 0.5, c.d + 1);
      if (!(Number.isFinite(a) && Number.isFinite(m) && Number.isFinite(b))) return null;
      const sl = Math.abs(a - m), se = Math.abs(m - b);
      if (sl < TR[2] && se >= TR[3]) return 'dup';
      if (se < TR[2] && sl >= TR[3]) return 'kept';
      if (sl >= TR[3] && se >= TR[3]) return 'both';
      return null;
    };
    // Per line, the stretches (arc length) another, better line covers.
    for (const l of lines) {
      // Lines drawn by the build (platform outlines, tread closures) yield over a wider reach.
      const MDl = l.cls === 'pad' || l.cls === 'tread' ? P.merge[3] ?? MD : MD;
      const S = 0.25, total = length(l.pts), covered = [], votes = new Map();
      let s0 = 0;
      for (let k = 1; k < l.pts.length; k++) {
        const a = l.pts[k - 1], b = l.pts[k], L = Math.hypot(b.x - a.x, b.z - a.z);
        if (L < 1e-6) continue;
        const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
        for (let t = 0; t <= L; t += S) {
          const p = { x: a.x + ux * t, z: a.z + uz * t };
          let by = null;
          const pairs = [];
          for (const e of grid.near(p, Math.max(MDl, OB ? OB[2] : 0, TR ? TR[0] : 0))) {
            if (e.l === l) continue;
            const dot = Math.abs(e.ux * ux + e.uz * uz);
            const c = closestOnSeg(p, e.a, e.b);
            if ((c.t <= 0 && Math.hypot(p.x - e.a.x, p.z - e.a.z) > 1e-3) || (c.t >= 1 && Math.hypot(p.x - e.b.x, p.z - e.b.z) > 1e-3)) continue;
            // Beyond MDl, a pair of walls in one flight is settled by the scan across them.
            if (TR && dot >= cosT && c.d > MDl && c.d <= TR[0] && walled(l) && walled(e.l)) {
              const v = verdict(p, c, ux, uz);
              if (!votes.has(e.l)) votes.set(e.l, { dup: 0, other: 0 });
              if (v) votes.get(e.l)[v === 'dup' ? 'dup' : 'other']++;
              pairs.push({ l: e.l, d: c.d });
              continue;
            }
            // Near parallel within MDl; or an OpenStreetMap line and a scan
            // line crossing at a small angle, within OB[2] (one wall drawn twice).
            const reach = dot >= cosA ? MDl : OB && dot >= cosO && dot < cosO0 && l.cls === 'terrace' && e.l.cls === 'terrace' && l.src && e.l.src && l.src !== e.l.src ? OB[2] : -1;
            if (reach < 0 || c.d > reach) continue;
            const dc = decide(e.l, l);
            if (!dc.win) continue;
            if (!by || c.d < by.d) by = { l: e.l, d: c.d, rule: dot >= cosA ? dc.rule : `oblique/${dc.rule}` };
          }
          const bt = betweenAt(l, p, ux, uz);
          if (bt) by = { l: bt.l, d: bt.d, rule: 'between' };
          covered.push({ s: s0 + t, by: by?.l ?? null, rule: by?.rule, pairs });
        }
        s0 += L;
      }
      // A pair the scan reads as one riser along their shared stretch (two
      // verdicts or more, at least twice as many as against): l yields all
      // along it.
      for (const q of covered) {
        if (q.by) continue;
        let best = null;
        for (const c of q.pairs) { const v = votes.get(c.l); if (v.dup >= 2 && v.dup >= 2 * v.other && (!best || c.d < best.d)) best = c; }
        if (best) { q.by = best.l; q.rule = 'riser'; }
      }
      // Runs covered by one line for at least MIN metres.
      const runs = [];
      for (let k = 0; k < covered.length;) {
        const by = covered[k].by;
        let j = k;
        while (j < covered.length && covered[j].by === by) j++;
        if (by && covered[j - 1].s - covered[k].s >= MIN) {
          const votes = new Map();
          for (let q = k; q < j; q++) votes.set(covered[q].rule, (votes.get(covered[q].rule) ?? 0) + 1);
          runs.push({ s0: covered[k].s, s1: covered[j - 1].s, by, rule: [...votes].sort((a, b) => b[1] - a[1])[0][0] });
        }
        k = j;
      }
      // A cover reaching to within MIN of an end takes the end too.
      for (const r of runs) { if (r.s0 < MIN) r.s0 = 0; if (total - r.s1 < MIN) r.s1 = total; }
      l.cut = runs;
      for (const r of runs) merges.push({ kept: r.by.key, yielded: l.key, length: r.s1 - r.s0, at: pointAt(l.pts, (r.s0 + r.s1) / 2), rule: r.rule });
    }
  }
  // The yielding lines lose their covered stretches; what is left of them
  // keeps its ends where it left the better line, which step 3 closes.
  // A platform's outline is joined from where it leaves the better line
  // straight back to it, so the platform stays closed.
  let pieces = [];
  const yields = [];
  const yieldTo = (l, s, by) => {
    if (l.cls !== 'pad') return;
    const p = pointAt(l.pts, s);
    let best = null;
    for (let k = 1; k < by.pts.length; k++) { const c = closestOnSeg(p, by.pts[k - 1], by.pts[k]); if (!best || c.d < best.d) best = c; }
    if (best && best.d > 0.02) yields.push({ pts: [{ x: p.x, z: p.z }, { x: best.x, z: best.z }], why: 'yield', keys: [l.key, by.key] });
  };
  for (const l of lines) {
    if (!l.cut.length) { pieces.push({ ...l, ends: [!l.closed, !l.closed] }); continue; }
    const total = length(l.pts), keepS = [];
    let s = 0;
    const cut = l.cut.sort((a, b) => a.s0 - b.s0);
    for (const r of cut) { if (r.s0 > s) keepS.push([s, r.s0]); s = Math.max(s, r.s1); }
    if (s < total) keepS.push([s, total]);
    const join = (a, b) => {
      const ra = cut.find((r) => Math.abs(r.s1 - a) < 1e-9 || (a === 0 && l.closed && Math.abs(r.s1 - total) < 1e-9));
      const rb = cut.find((r) => Math.abs(r.s0 - b) < 1e-9 || (b === total && l.closed && r.s0 === 0));
      if (ra) yieldTo(l, a, ra.by);
      if (rb) yieldTo(l, b, rb.by);
    };
    // A closed ring cut open: its last and first pieces are one.
    if (l.closed && keepS.length > 1 && keepS[0][0] === 0 && keepS.at(-1)[1] === total) {
      const last = keepS.pop();
      const pts = [...slicePts(l.pts, last[0], last[1]), ...slicePts(l.pts, 0, keepS[0][1]).slice(1)];
      const first = keepS.shift();
      if (length(pts) >= P.stub) { pieces.push({ ...l, pts, closed: false, ends: [true, true], also: l.cut.map((r) => r.by.key) }); join(last[0], first[1]); }
    }
    for (const [a, b] of keepS) {
      if (b - a < P.stub) continue;
      pieces.push({ ...l, pts: slicePts(l.pts, a, b), closed: false, ends: [true, true] });
      join(a, b);
    }
  }
  // The kept line takes the yielded keys along the stretch it covers.
  const alsoOf = new Map();
  for (const m of merges) { if (!alsoOf.has(m.kept)) alsoOf.set(m.kept, new Set()); alsoOf.get(m.kept).add(m.yielded); }

  // 3. Close loose ends.
  const links = [...yields];
  {
    const grid = segOf([...pieces, ...yields]);
    const ends = [];
    pieces.forEach((l, li) => {
      if (l.closed) return;
      for (const end of [0, 1]) {
        const p = end ? l.pts.at(-1) : l.pts[0], q = end ? l.pts.at(-2) : l.pts[1];
        const d = Math.hypot(p.x - q.x, p.z - q.z) || 1;
        ends.push({ li, l, end, p, v: { x: (p.x - q.x) / d, z: (p.z - q.z) / d }, done: false });
      }
    });
    const nearest = (e, filter = () => true) => {
      let best = null;
      for (const s of grid.near(e.p, P.close)) {
        if (s.l === e.l && nearOwnEnd(e, s)) continue;
        if (!filter(s)) continue;
        const c = closestOnSeg(e.p, s.a, s.b);
        if (c.d <= P.close && (!best || c.d < best.d)) best = { ...c, s };
      }
      return best;
    };
    const touching = (e) => { const n = nearest(e); return n && n.d < 0.02; };
    const move = (e, q) => { if (e.end) e.l.pts[e.l.pts.length - 1] = { x: q.x, z: q.z }; else e.l.pts[0] = { x: q.x, z: q.z }; e.p = e.l.pts[e.end ? e.l.pts.length - 1 : 0]; };
    const link = (a, b, why, keys) => { links.push({ pts: [{ ...a }, { ...b }], why, keys }); };
    for (const e of ends) {
      if (touching(e)) { e.done = true; continue; }
      // Snapped onto a line within P.snap.
      const n = nearest(e);
      if (n && n.d <= P.snap) { move(e, n); e.done = true; e.why = 'snap'; continue; }
    }
    // Corners: two loose ends whose lines meet within reach of both.
    for (const e of ends) {
      if (e.done) continue;
      let best = null;
      for (const f of ends) {
        if (f === e || f.done || f.l === e.l) continue;
        if (Math.hypot(f.p.x - e.p.x, f.p.z - e.p.z) > P.close) continue;
        const den = e.v.x * f.v.z - e.v.z * f.v.x;
        if (Math.abs(den) < Math.sin(20 * DEG)) continue;
        const dx = f.p.x - e.p.x, dz = f.p.z - e.p.z, t = (dx * f.v.z - dz * f.v.x) / den, u = (dx * e.v.z - dz * e.v.x) / den;
        if (t < -0.3 || u < -0.3 || t > P.close || u > P.close) continue;
        const c = t + u;
        if (!best || c < best.c) best = { f, t, c };
      }
      if (!best) continue;
      const q = { x: e.p.x + e.v.x * best.t, z: e.p.z + e.v.z * best.t };
      for (const g of [e, best.f]) {
        const len = Math.hypot(q.x - g.p.x, q.z - g.p.z);
        if (len < 0.02) continue;
        if (len < 0.3) move(g, q); else { link(g.p, q, 'corner', [e.l.key, best.f.l.key]); }
        g.done = true;
      }
    }
    for (const e of ends) {
      if (e.done) continue;
      // Run on along its direction to the line ahead.
      let hit = Infinity, hs = null;
      for (const s of grid.near(e.p, P.close)) {
        if (s.l === e.l && nearOwnEnd(e, s)) continue;
        const t = rayHit(e.p, e.v, s.a, s.b);
        // Not along a line it grazes.
        if (t < hit && Math.abs(e.v.x * s.uz - e.v.z * s.ux) > Math.sin(20 * DEG)) { hit = t; hs = s; }
      }
      if (hit <= P.close) {
        link(e.p, { x: e.p.x + e.v.x * hit, z: e.p.z + e.v.z * hit }, 'extend', [e.l.key, hs.l.key]);
        e.done = true; continue;
      }
      // Returned to the nearest line: on the tread's side (left) first.
      const left = (s) => { const c = closestOnSeg(e.p, s.a, s.b); const nx = e.end ? -e.v.z : e.v.z, nz = e.end ? e.v.x : -e.v.x; return (c.x - e.p.x) * nx + (c.z - e.p.z) * nz > 0; };
      const n = (e.l.cls === 'terrace' ? nearest(e, left) : null) ?? nearest(e);
      if (n && !crossesAny(grid, e.p, n, e.l)) { link(e.p, n, 'return', [e.l.key, n.s.l.key]); e.done = true; }
    }
  }

  // 4. Node.
  const tagged = [
    ...pieces.map((l) => ({ pts: l.pts, tag: { key: l.key, cls: l.cls, use: l.use, src: l.src, why: l.why, keys: l.keys, owner: l.owner, line: l, also: alsoOf.get(l.key) ? [...alsoOf.get(l.key)] : [] } })),
    ...links.map((k) => ({ pts: k.pts, tag: { key: k.keys[0], cls: 'link', why: k.why, keys: k.keys, line: k } })),
  ];
  let G = nodeLines(tagged, 0.02);
  G = pruneStubs(G, P.stub);
  // 5. Faces, small ones merged.
  let F = polygonize(G), merged = 0;
  for (let pass = 0; pass < 20; pass++) {
    const small = F.faces.filter((f) => f.area < P.face[0] || (2 * f.area) / perimeter(f) < P.face[1]);
    if (!small.length) break;
    const gone = new Set();
    const touched = new Set();
    for (const f of small.sort((a, b) => a.area - b.area)) {
      if (touched.has(f.id)) continue;
      // The neighbour across the longest shared boundary.
      const shared = new Map();
      for (const c of f.cycles) for (const h of c) {
        const g = F.faceOf[h ^ 1];
        if (g === f.id) continue;
        const e = G.E[h >> 1], L = Math.hypot(G.V[e.a].x - G.V[e.b].x, G.V[e.a].z - G.V[e.b].z);
        const s = shared.get(g) ?? { L: 0, edges: [] };
        s.L += L; s.edges.push(h >> 1); shared.set(g, s);
      }
      const best = [...shared].filter(([g]) => g >= 0 && !touched.has(g)).sort((a, b) => b[1].L - a[1].L)[0];
      if (!best) continue;
      for (const e of best[1].edges) gone.add(e);
      touched.add(f.id); touched.add(best[0]);
      merged++;
    }
    if (!gone.size) break;
    G = pruneStubs({ V: G.V, E: G.E.filter((_, i) => !gone.has(i)) }, P.stub);
    F = polygonize(G);
  }
  return { V: G.V, E: G.E, F, lines, pieces, merges, links, merged };
}

// The segment an end lies on, and the one before it.
const nearOwnEnd = (e, s) => { const n = e.l.pts.length - 1; return e.end ? s.k >= n - 1 : s.k <= 2; };

function crossesAny(grid, a, b, self) {
  for (const s of grid.query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))) {
    const h = intersect(a, b, s.a, s.b);
    if (h && h.t > 0.02 && h.t < 0.98) return true;
  }
  return false;
}

function pointAt(pts, s) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const L = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (acc + L >= s) { const t = L ? (s - acc) / L : 0; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t }; }
    acc += L;
  }
  return pts.at(-1);
}

/** The polyline between arc lengths a and b. */
export function slicePts(pts, a, b) {
  const out = [pointAt(pts, a)];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (acc > a + 1e-6 && acc < b - 1e-6) out.push({ x: pts[i].x, z: pts[i].z });
  }
  out.push(pointAt(pts, b));
  return out;
}

function simplifyRing(pts, tol) {
  // Split at the vertex furthest from the first, simplify both halves.
  let far = 0, fd = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.hypot(pts[i].x - pts[0].x, pts[i].z - pts[0].z); if (d > fd) { fd = d; far = i; } }
  return [...simplify(pts.slice(0, far + 1), tol), ...simplify(pts.slice(far), tol).slice(1)];
}

function perimeter(f) { let p = 0; for (const r of f.rings) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; p += Math.hypot(b.x - a.x, b.z - a.z); } return p; }

/** Drops dangling chains (from a loose end to a junction) shorter than `min`, until none is left. */
export function pruneStubs({ V, E }, min) {
  let edges = E.slice();
  for (;;) {
    const deg = new Int32Array(V.length), adj = V.map(() => []);
    edges.forEach((e, i) => { deg[e.a]++; deg[e.b]++; adj[e.a].push(i); adj[e.b].push(i); });
    const gone = new Set();
    for (let v = 0; v < V.length; v++) {
      if (deg[v] !== 1) continue;
      // Walk to the first vertex of degree other than 2.
      const chain = [];
      let u = v, prevE = -1, L = 0;
      for (;;) {
        const ei = adj[u].find((i) => i !== prevE && !gone.has(i));
        if (ei === undefined) break;
        const e = edges[ei], w = e.a === u ? e.b : e.a;
        chain.push(ei); L += Math.hypot(V[w].x - V[u].x, V[w].z - V[u].z);
        prevE = ei; u = w;
        if (deg[u] !== 2 || L >= min) break;
      }
      if (L < min && deg[u] !== 1) for (const ei of chain) gone.add(ei);
      // A free piece shorter than min (both ends loose).
      if (L < min && deg[u] === 1) for (const ei of chain) gone.add(ei);
    }
    if (!gone.size) return { V, E: edges };
    edges = edges.filter((_, i) => !gone.has(i));
  }
}

/**
 * Closes the treads the terrace walls hold where no line does. Along each
 * wall, a ray from every half metre runs back along its left normal to the
 * first line it meets; it stops sooner where the ground stands more than
 * `cut` above or below the tread's level (from `MIN` m back), and the
 * tread is open there if that comes first or nothing is met within `MAX`.
 * A line marked `foot` (the foot of a slope the scan traced) closes the
 * tread where the ray meets it, whatever the ground does before it.
 * - At a wall's end whose ray meets a line, a straight return runs back
 *   along the end's normal to it.
 * - Each open stretch of at least `minOpen` m becomes a tread of its own: a
 *   straight line back along the normal at each end of the stretch (a
 *   return), and across at the stretch's median depth parallel to the wall
 *   (the tread's back, where it runs into the hillside).
 * @param walls [{ key, pts, use }] the terrace walls after merging and closing
 * @param others [{ pts, foot? }] every other line
 * @param levelAt (line, s) => the tread's level at arc length s of the wall
 * @param hill (x, z) => the ground
 * @returns [{ key, cls: 'tread', why: 'return' | 'back', owner, pts }]
 */
export function closeTreads(walls, others, { levelAt, hill, cut, closed = () => false, MIN = 2, MAX = 12, minOpen = 2, step = 0.5 }) {
  const grid = new SegGrid(6);
  const all = [...walls, ...others];
  all.forEach((l, li) => { for (let k = 1; k < l.pts.length; k++) grid.add({ li, a: l.pts[k - 1], b: l.pts[k] }, l.pts[k - 1], l.pts[k]); });
  const out = [];
  const ray = (wi, p, v) => {
    let hit = Infinity, foot = false;
    for (const e of grid.query(Math.min(p.x, p.x + v.x * MAX), Math.min(p.z, p.z + v.z * MAX), Math.max(p.x, p.x + v.x * MAX), Math.max(p.z, p.z + v.z * MAX))) {
      if (e.li === wi) continue;
      const t = rayHit(p, v, e.a, e.b);
      if (t > 0.05 && t < hit) { hit = t; foot = !!all[e.li].foot; }
    }
    return { hit, foot };
  };
  walls.forEach((w, wi) => {
    const L = new Line(w.pts);
    if (L.length < 1) return;
    const n = Math.max(1, Math.round(L.length / step)), st = [];
    for (let i = 0; i <= n; i++) {
      const s = (L.length * i) / n, k = Math.min(L.seg(s), L.n.length - 1);
      const v = { x: L.n[k].x, z: L.n[k].z }, p = L.at(s);
      const { hit, foot } = ray(wi, p, v), y = levelAt(L, s);
      let d = Math.min(hit, MAX);
      // (A slope's foot the scan traced closes the tread where it lies, however the hillside runs before it.)
      if (!(foot && hit <= MAX)) for (let t = MIN; t < d; t += 0.5) if (Math.abs(hill(p.x + v.x * t, p.z + v.z * t) - y) > cut) { d = t; break; }
      // (Not where the tread already lies in a closed face.)
      const shut = closed(p.x + v.x, p.z + v.z);
      st.push({ s, p, v, d, open: !shut && !(hit <= d + 1e-6), shut });
    }
    // Returns at the ends.
    for (const e of [st[0], st.at(-1)]) if (!e.open && !e.shut) out.push({ key: w.key, cls: 'tread', why: 'return', owner: w.key, ownerPts: w.pts, pts: [e.p, { x: e.p.x + e.v.x * e.d, z: e.p.z + e.v.z * e.d }] });
    // Open stretches.
    for (let i = 0; i < st.length;) {
      let j = i;
      while (j < st.length && st[j].open === st[i].open) j++;
      const run = st.slice(i, j);
      if (run[0].open && run.at(-1).s - run[0].s >= minOpen) {
        const ds = run.map((q) => q.d).sort((a, b) => a - b), d = Math.max(MIN, ds[ds.length >> 1]);
        const s0 = run[0].s, s1 = run.at(-1).s, a = L.at(s0), b = L.at(s1);
        const back = [];
        // The wall's line offset by d (mitred at its corners), from s0 to s1.
        back.push(L.at(s0, d));
        for (let k = 1; k < L.p.length - 1; k++) if (L.S[k] > s0 + 0.05 && L.S[k] < s1 - 0.05) back.push(L.at(L.S[k], d));
        back.push(L.at(s1, d));
        const ka = Math.min(L.seg(s0 + 1e-6), L.n.length - 1), kb = Math.min(L.seg(Math.max(0, s1 - 1e-6)), L.n.length - 1);
        out.push({ key: w.key, cls: 'tread', why: 'back', owner: w.key, ownerPts: w.pts, pts: [a, { x: a.x + L.n[ka].x * d, z: a.z + L.n[ka].z * d }, ...back.slice(1, -1), { x: b.x + L.n[kb].x * d, z: b.z + L.n[kb].z * d }, b] });
      }
      i = j;
    }
  });
  return out;
}

export { inRings, signedArea, Line };

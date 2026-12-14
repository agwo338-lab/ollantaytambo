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
 * @returns {{ V, E, F, lines, merges, links, report }}
 */
export function buildNetwork({ lines: input, P, edits = {} }) {
  const drop = edits.drop ?? new Set(), keep = edits.keep ?? new Set();
  // 1. Straighten.
  const lines = input.filter((l) => !drop.has(l.key)).map((l, i) => {
    let pts = l.pts.map((q) => ({ x: q.x, z: q.z }));
    if (l.closed) {
      if (Math.hypot(pts[0].x - pts.at(-1).x, pts[0].z - pts.at(-1).z) > 1e-6) pts.push({ ...pts[0] });
    }
    pts = l.closed ? simplifyRing(pts, P.straighten) : simplify(pts, P.straighten);
    return { ...l, i, pts };
  });
  const CLS = { terrace: 0, split: 0, plaza: 1, pad: 1, link: 2, tread: 3 };
  const rankOf = (l) => [CLS[l.cls] ?? 1, keep.has(l.key) ? -1 : 0, l.quality ?? Infinity, l.src === 'osm' ? 0 : 1, -length(l.pts)];
  const better = (a, b) => { const ra = rankOf(a), rb = rankOf(b); for (let k = 0; k < ra.length; k++) if (ra[k] !== rb[k]) return ra[k] < rb[k]; return a.i < b.i; };

  // 2. Merge near-parallel duplicates.
  const [MD, MA, MIN] = P.merge, cosA = Math.cos(MA * DEG);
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
    // Per line, the stretches (arc length) another, better line covers.
    for (const l of lines) {
      // Lines drawn by the build (platform outlines, tread closures) yield over a wider reach.
      const MDl = l.cls === 'pad' || l.cls === 'tread' ? P.merge[3] ?? MD : MD;
      const S = 0.25, total = length(l.pts), covered = [];
      let s0 = 0;
      for (let k = 1; k < l.pts.length; k++) {
        const a = l.pts[k - 1], b = l.pts[k], L = Math.hypot(b.x - a.x, b.z - a.z);
        if (L < 1e-6) continue;
        const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
        for (let t = 0; t <= L; t += S) {
          const p = { x: a.x + ux * t, z: a.z + uz * t };
          let by = null;
          for (const e of grid.near(p, MDl)) {
            if (e.l === l || Math.abs(e.ux * ux + e.uz * uz) < cosA) continue;
            const c = closestOnSeg(p, e.a, e.b);
            if (c.d > MDl || (c.t <= 0 && Math.hypot(p.x - e.a.x, p.z - e.a.z) > 1e-3) || (c.t >= 1 && Math.hypot(p.x - e.b.x, p.z - e.b.z) > 1e-3)) continue;
            if (!better(e.l, l)) continue;
            if (!by || c.d < by.d) by = { l: e.l, d: c.d };
          }
          covered.push({ s: s0 + t, by: by?.l ?? null });
        }
        s0 += L;
      }
      // Runs covered by one line for at least MIN metres.
      const runs = [];
      for (let k = 0; k < covered.length;) {
        const by = covered[k].by;
        let j = k;
        while (j < covered.length && covered[j].by === by) j++;
        if (by && covered[j - 1].s - covered[k].s >= MIN) runs.push({ s0: covered[k].s, s1: covered[j - 1].s, by });
        k = j;
      }
      // A cover reaching to within MIN of an end takes the end too.
      for (const r of runs) { if (r.s0 < MIN) r.s0 = 0; if (total - r.s1 < MIN) r.s1 = total; }
      l.cut = runs;
      for (const r of runs) merges.push({ kept: r.by.key, yielded: l.key, length: r.s1 - r.s0, at: pointAt(l.pts, (r.s0 + r.s1) / 2) });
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

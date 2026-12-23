// Walls of fitted stone, stone by stone: the temples of Machu Picchu's sacred
// core, whose blocks, niches and windows are read off the laser scan
// (data/sites/machu-picchu/monuments/*.json; tools/cast/plan/ortho.py). Every
// stone is a panel with its edges cut back to the joint, so joints, corners
// and heads are real edges in the light rather than a drawn pattern.
//
// A chain is a run of walls: a path (the outer face at the level y0, the
// outside to the right walking along it, seen from above), a thickness and
// the lean of both faces. Where the path turns more than SHARP (or at the
// points `corners` lists) it has a corner; between corners it is one run, straight or curved. Each run has two
// faces, `out<i>` and `in<i>`, i counted from 0. A face is unrolled as its
// viewer sees it: u in metres from its left end at y0, y above sea level. Its
// courses are heads from the bottom up; stones too large for the courses
// (`blocks`) and openings take their place out of them.

const SHARP = Math.cos((30 * Math.PI) / 180);
const add = (p, d, k) => ({ x: p.x + d.x * k, z: p.z + d.z * k });
const dot = (a, b) => a.x * b.x + a.z * b.z;
const unit = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Hash of a string to [0, 1). */
export function rnd(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** One face of a run: base polyline at y0 from left to right as seen, `back` the horizontal way into the wall, `lean` its tangent. */
class Face {
  constructor(pts, y0, lean) {
    Object.assign(this, { pts, y0, lean });
    this.S = [0];
    for (let i = 1; i < pts.length; i++) this.S.push(this.S[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    this.L = this.S.at(-1);
    this.curved = pts.length > 2;
    // Seen from the front, left to right along d: the wall lies to the left of d seen from above.
    const seg = pts.slice(1).map((q, i) => { const d = unit(pts[i], q); return { x: d.z, z: -d.x }; });
    this.seg = seg;
    this.n = pts.map((_, i) => { const a = seg[Math.max(0, i - 1)], b = seg[Math.min(seg.length - 1, i)], s = { x: a.x + b.x, z: a.z + b.z }, l = Math.hypot(s.x, s.z); return { x: s.x / l, z: s.z / l }; });
    this.end = [() => 0, () => this.L]; // u of the face's two ends at a height
  }
  /** The point at u, y, `depth` metres into the wall. */
  at(u, y, depth = 0) {
    const { pts, S } = this;
    let i = 0;
    while (i < pts.length - 2 && u > S[i + 1]) i++;
    const t = (u - S[i]) / (S[i + 1] - S[i]);
    const p = { x: lerp(pts[i].x, pts[i + 1].x, t), z: lerp(pts[i].z, pts[i + 1].z, t) };
    let n = this.seg[i];
    if (this.curved) { const k = Math.max(0, Math.min(1, t)), a = this.n[i], b = this.n[i + 1], x = lerp(a.x, b.x, k), z = lerp(a.z, b.z, k), l = Math.hypot(x, z); n = { x: x / l, z: z / l }; }
    const o = this.lean * (y - this.y0) + depth;
    return [p.x + n.x * o, y, p.z + n.z * o];
  }
  /** u of the point of this face nearest to p at its height. */
  u(p) {
    let best = null;
    const N = this.curved ? 400 : 1;
    if (N === 1) { const d = unit(this.pts[0], this.pts[1]); return (p[0] - this.pts[0].x) * d.x + (p[2] - this.pts[0].z) * d.z; }
    for (let k = 0; k <= N; k++) { const u = (k / N) * this.L, q = this.at(u, p[1]), d = Math.hypot(q[0] - p[0], q[2] - p[2]); if (!best || d < best.d) best = { d, u }; }
    return best.u;
  }
}

/** The faces of a chain: [{ out, in }] per run between corners. */
export function chainFaces({ points, thickness, y0, lean: [lo, li], ends = {}, corners }) {
  const P = points.map(([x, z]) => ({ x, z })), D = P.slice(1).map((q, i) => unit(P[i], q));
  const inward = D.map((d) => ({ x: d.z, z: -d.x })); // to the left of the path
  // The inner face's vertices at y0: mitred.
  const Q = P.map((p, i) => {
    const a = inward[Math.max(0, i - 1)], b = inward[Math.min(inward.length - 1, i)], c = 1 + dot(a, b);
    return { x: p.x + ((a.x + b.x) / c) * thickness, z: p.z + ((a.z + b.z) / c) * thickness };
  });
  const cuts = [0]; for (let i = 1; i < P.length - 1; i++) if (corners ? corners.includes(i) : dot(D[i - 1], D[i]) < SHARP) cuts.push(i); cuts.push(P.length - 1);
  const runs = cuts.slice(1).map((b, k) => ({ out: new Face(P.slice(cuts[k], b + 1), y0, lo), in: new Face(Q.slice(cuts[k], b + 1).reverse(), y0, li) }));
  // At a corner a face ends where the next run's face, leaning, crosses it.
  const meet = (f, end, g, gEnd) => {
    const d = f.pts.length - 1, a = end ? unit(f.pts[d - 1], f.pts[d]) : unit(f.pts[0], f.pts[1]), n = end ? f.seg.at(-1) : f.seg[0], m = gEnd ? g.seg.at(-1) : g.seg[0], q = gEnd ? g.pts.at(-1) : g.pts[0];
    const p = end ? f.pts.at(-1) : f.pts[0], u0 = end ? f.L : 0, da = dot(a, m);
    f.end[end] = (y) => u0 + (g.lean * (y - y0) - ((p.x - q.x) * m.x + (p.z - q.z) * m.z) - f.lean * (y - y0) * dot(n, m)) / da;
  };
  for (let k = 0; k + 1 < runs.length; k++) {
    const a = runs[k], b = runs[k + 1];
    meet(a.out, 1, b.out, 0); meet(b.out, 0, a.out, 1);
    meet(a.in, 0, b.in, 1); meet(b.in, 1, a.in, 0);
  }
  // Free ends: how far each stands back from the path's end at a height.
  const prof = (list) => (y) => {
    if (!list) return 0;
    if (y <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) if (y <= list[i][0]) return lerp(list[i - 1][1], list[i][1], (y - list[i - 1][0]) / (list[i][0] - list[i - 1][0]));
    return list.at(-1)[1];
  };
  const s = prof(ends.start), e = prof(ends.end), A = runs[0], B = runs.at(-1);
  A.out.end[0] = s; A.in.end[1] = (y) => A.in.L - s(y);
  B.out.end[1] = (y) => B.out.L - e(y); B.in.end[0] = e;
  runs.breaks = { start: (ends.start ?? []).map((p) => p[0]), end: (ends.end ?? []).map((p) => p[0]) };
  return runs;
}

/**
 * The stones of a monument, as a list { pos, nor, idx, tone, kind, key }: flat arrays, normals pointing out.
 * @param m { id, chains: [{ …chainFaces, foot, top, faces: { out0: { heads, blocks, openings, … } }, ends }], blocks }
 */
export function stonesOf(m) {
  const out = [];
  const J = m.joint, faces = [];
  const emit = (groups, key, kind = 'stone') => {
    const pos = [], nor = [], idx = [];
    for (const g of groups) {
      const N = g.p.map(() => [0, 0, 0]);
      for (const [a, b, c] of g.t) { const n = normal(g.p[a], g.p[b], g.p[c]); if (Math.hypot(...n) < 2e-7) continue; idx.push(a + pos.length / 3, b + pos.length / 3, c + pos.length / 3); for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i][k] += n[k]; }
      for (const [i, p] of g.p.entries()) { const l = Math.hypot(...N[i]) || 1; pos.push(...p); nor.push(...N[i].map((v) => v / l)); }
    }
    if (idx.length) out.push({ pos, nor, idx, tone: kind === 'field' ? 0.98 : kind === 'among' ? 0.8 + 0.3 * rnd(`${m.id}|${key}|tone`) : 0.92 + 0.16 * rnd(`${m.id}|${key}|tone`), kind, key });
  };

  /**
   * A stone's face: a quad [[u, y] × 4] (counter-clockwise as seen) on a
   * surface at(u, y, depth), its edges cut back to the joint over `cut`
   * metres; step: the longest side of a facet.
   */
  const panel = (at, quad, key, { joint = J, cut = m.cut, step = 0.7, nodes, kind, edges = [1, 1, 1, 1] } = {}) => {
    const w = Math.min(Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]), Math.hypot(quad[2][0] - quad[3][0], quad[2][1] - quad[3][1]));
    const h = Math.min(Math.hypot(quad[3][0] - quad[0][0], quad[3][1] - quad[0][1]), Math.hypot(quad[2][0] - quad[1][0], quad[2][1] - quad[1][1]));
    if (w < 1e-3 || h < 1e-3) return;
    const cu = Math.min(cut / w, 0.3), cv = Math.min(cut / h, 0.3);
    const nu = Math.max(1, Math.ceil((w - 2 * cut) / step)), nv = Math.max(1, Math.ceil((h - 2 * cut) / 0.7));
    // On a curve the facets break where the path does (`nodes`), so that courses with other joints lie on the same line.
    const a0 = (quad[0][0] + quad[3][0]) / 2, a1 = (quad[1][0] + quad[2][0]) / 2;
    const within = nodes ? [cu, ...nodes.map((n) => (n - a0) / (a1 - a0)).filter((q) => q > cu + 0.02 && q < 1 - cu - 0.02), 1 - cu] : Array.from({ length: nu + 1 }, (_, i) => lerp(cu, 1 - cu, i / nu));
    const U = [0, ...within, 1], V = [0, ...Array.from({ length: nv + 1 }, (_, i) => lerp(cv, 1 - cv, i / nv)), 1];
    const I = U.length - 1, K = V.length - 1;
    // The edges left whole (edges[k] = 0) lie flat: 0 foot, 1 right, 2 head, 3 left.
    const p = (i, j) => {
      const q = mix(mix(quad[0], quad[1], U[i]), mix(quad[3], quad[2], U[i]), V[j]);
      const back = (j === 0 && edges[0]) || (i === I && edges[1]) || (j === K && edges[2]) || (i === 0 && edges[3]);
      return at(q[0], q[1], back ? joint : 0);
    };
    // The face and its four cut edges, each shaded on its own; the corners fold along the diagonal through them.
    const groups = Array.from({ length: 5 }, () => ({ p: [], t: [], at: new Map() }));
    const tri = (g, ...c) => { const G = groups[g]; G.t.push(c.map(([i, j]) => { const k = i * 1000 + j; if (!G.at.has(k)) { G.at.set(k, G.p.length); G.p.push(p(i, j)); } return G.at.get(k); })); };
    for (let i = 0; i < I; i++) for (let j = 0; j < K; j++) {
      const a = [i, j], b = [i + 1, j], c = [i + 1, j + 1], d = [i, j + 1];
      const h0 = j === 0 ? 1 : j === K - 1 ? 3 : 0, v0 = i === 0 ? 4 : i === I - 1 ? 2 : 0;
      if (h0 && v0) {
        if (h0 === 1 && v0 === 4) { tri(1, a, b, c); tri(4, a, c, d); } else if (h0 === 3 && v0 === 2) { tri(2, a, b, c); tri(3, a, c, d); } else if (h0 === 1) { tri(1, a, b, d); tri(2, b, c, d); } else { tri(4, a, b, d); tri(3, b, c, d); }
      } else { const g = h0 || v0; tri(g, a, b, d); tri(g, b, c, d); }
    }
    emit(groups, key, kind);
  };

  // Between its dressed blocks a wall of field stones (`field: true`) is one face at the joints' depth; the pattern of
  // the houses' masonry draws the stones on it.
  const field = (at, quad, key, opt = {}) => panel((u, y, d) => at(u, y, d + J), quad, key, { ...opt, cut: 0, joint: 0, edges: [0, 0, 0, 0], kind: 'field' });

  for (const [ci, ch] of m.chains.entries()) {
    const lay = ch.field ? field : panel;
    const runs = chainFaces(ch), y0 = ch.y0, t = ch.thickness, both = ch.lean[0] + ch.lean[1];
    faces.push(Object.fromEntries(runs.flatMap((r, k) => [[`out${k}`, r.out], [`in${k}`, r.in]])));
    const spec = (name) => ch.faces?.[name] ?? {};
    // Openings given on one face and cut through to the other appear there too.
    const openings = {};
    runs.forEach((r, k) => { openings[`out${k}`] = []; openings[`in${k}`] = []; });
    for (const name of Object.keys(openings)) for (const [oi, o] of (spec(name).openings ?? []).entries()) {
      const k = +name.replace(/\D+/, ''), side = name.startsWith('out') ? 'out' : 'in', other = side === 'out' ? 'in' : 'out', f = runs[k][side], g = runs[k][other];
      const op = { ...o, key: `${name}#${oi}`, f, name }; // u: [left, right] at the sill and at the head
      openings[name].push(op);
      if (o.depth) continue;
      const far = (u, y) => g.u(f.at(u, y)), th = o.through ?? {};
      const mirror = { sill: th.sill ?? o.sill, head: th.head ?? o.head };
      mirror.foot = th.foot ?? [far(o.foot[1], mirror.sill), far(o.foot[0], mirror.sill)]; mirror.top = th.top ?? [far(o.top[1], mirror.head), far(o.top[0], mirror.head)];
      openings[`${other}${k}`].push({ ...mirror, far: true });
      op.other = { f: g, ...mirror };
    }
    // At an outward arris (a corner, a free end, the head) both faces stop a
    // joint short, so that their cut edges meet; in an inward corner they run
    // a joint into each other.
    runs.forEach((r, k) => {
      for (const side of ['out', 'in']) {
        const f = r[side], [a, b] = f.end, turn = (i) => (i <= 0 || i >= runs.length ? 1 : dot(runs[i - 1].out.seg.at(-1), unit(runs[i].out.pts[0], runs[i].out.pts[1])) > 0 ? 1 : -1);
        const [L, R] = side === 'out' ? [k, k + 1] : [k + 1, k], sg = (i) => (i <= 0 || i >= runs.length ? 1 : side === 'out' ? turn(i) : -turn(i));
        f.lim = [(y) => a(y) + sg(L) * J, (y) => b(y) - sg(R) * J];
      }
    });
    const crown = ch.heads.at(-1), stop = (y) => (y >= crown - 1e-6 ? y - J : y);
    const edge = (o, y, right) => lerp(o.foot[right], o.top[right], (y - o.sill) / (o.head - o.sill));

    runs.forEach((r, k) => {
      for (const side of ['out', 'in']) {
        const f = r[side], name = `${side}${k}`, s = spec(name);
        if (s.skip) continue;
        const nodes = f.curved ? f.S : undefined;
        const heads = s.heads ?? ch.heads, foot = s.foot ?? ch.foot;
        const len = s.len ?? ch.len ?? [0.35, 0.7];
        const at = (u, y, d) => f.at(u, y, d);
        for (const [bi, b] of (s.blocks ?? []).entries()) {
          const q = b.quad ?? [[b.u[0], b.y[0]], [b.u[1], b.y[0]], [b.u[1], b.y[1]], [b.u[0], b.y[1]]];
          // A block that runs to a corner or a free end follows it.
          const e = q.map(([u, y], i) => (u === 'end' ? [f.lim[1](y), stop(y)] : u === 'start' ? [f.lim[0](y), stop(y)] : [u, stop(y)]));
          b.q = e;
          if (ch.field) {
            // A jamb block runs to its opening's edge; a strip behind the others' edges closes the joint with the field stones.
            const near = openings[name].filter((o) => !o.notch), inside = (u, y) => near.some((o) => y > o.sill && y < o.head && u > edge(o, y, 0) && u < edge(o, y, 1)), r = 0.03;
            for (const p of e) for (const o of near) for (const k of [0, 1]) { const u = edge(o, Math.min(o.head, Math.max(o.sill, p[1])), k); if (p[1] <= o.head + 1e-6 && e[0][1] < o.head - 0.05 && Math.abs(p[0] - u) < 0.05) p[0] = u; }
            const [[u0, y0], [u1, y1]] = [e[0], e[2]], my = (y0 + y1) / 2, mu = (u0 + u1) / 2, w = [inside(u0 - r, my) ? 0 : r, inside(mu, y0 - r) ? 0 : r, inside(u1 + r, my) ? 0 : r];
            panel((u, y, d) => at(u, y, d + J + 0.03), [[u0 - w[0], y0 - w[1]], [u1 + w[2], y0 - w[1]], [u1 + w[2], y1 + r], [u0 - w[0], y1 + r]], `${ci}.${name}.behind${bi}`, { cut: 0, joint: 0, step: 3 });
          }
          panel(at, e, `${ci}.${name}.block${bi}`, { nodes, cut: b.cut ?? 1.6 * m.cut, kind: ch.field ? 'among' : undefined });
        }
        // A hole cut into the head of one block (`notch`: the block's [left, right] and foot): the block in three pieces, its edges whole where they are one stone.
        const notched = openings[name].filter((o) => o.notch);
        for (const [i, o] of notched.entries()) {
          const [u0, u1, y0] = o.notch, [h0, h1] = o.foot, key = `${ci}.${name}.notch${i}`, cut = 1.6 * m.cut;
          panel(at, [[u0, y0], [u1, y0], [u1, o.sill], [u0, o.sill]], key, { cut, edges: [1, 1, 0, 1], kind: 'among' });
          panel(at, [[u0, o.sill], [h0, o.sill], [h0, o.head], [u0, o.head]], key, { cut, edges: [0, 1, 1, 1], kind: 'among' });
          panel(at, [[h1, o.sill], [u1, o.sill], [u1, o.head], [h1, o.head]], key, { cut, edges: [0, 1, 1, 1], kind: 'among' });
        }
        const holes = [
          ...notched.map((o) => ({ lo: o.notch[2], hi: o.head, left: () => o.notch[0], right: () => o.notch[1] })),
          ...openings[name].filter((o) => !o.notch).map((o) => ({ lo: o.sill, hi: o.head, left: (y) => edge(o, y, 0), right: (y) => edge(o, y, 1) })),
          ...(s.blocks ?? []).map((b) => ({ lo: Math.min(b.q[0][1], b.q[1][1]), hi: Math.max(b.q[2][1], b.q[3][1]), left: (y) => lerp(b.q[0][0], b.q[3][0], (y - b.q[0][1]) / (b.q[3][1] - b.q[0][1])), right: (y) => lerp(b.q[1][0], b.q[2][0], (y - b.q[1][1]) / (b.q[2][1] - b.q[1][1])) })),
          ...(s.gaps ?? []).map((g) => ({ lo: g.y[0], hi: g.y[1], left: () => g.u[0], right: () => g.u[1] })),
        ];
        let below = [], prev = foot;
        heads.forEach((head, ri) => {
          const joints = [];
          // Openings and blocks that end within a course cut it there.
          const ys = [prev, head, ...holes.flatMap((h) => [h.lo, h.hi]).filter((y) => y > prev + 0.04 && y < head - 0.04)].sort((a, b) => a - b);
          for (let yi = 0; yi + 1 < ys.length; yi++) {
            const [a, b] = [ys[yi], ys[yi + 1]], mid = (a + b) / 2;
            const cut = holes.filter((h) => h.lo < mid && h.hi > mid).sort((p, q) => p.left(mid) - q.left(mid));
            const bounds = [f.lim[0], ...cut.flatMap((h) => [h.left, h.right]), f.lim[1]];
            for (let j = 0; j < bounds.length; j += 2) {
              const [L, R] = [bounds[j], bounds[j + 1]], u0 = L(mid), u1 = R(mid);
              if (u1 - u0 < 0.02) continue;
              const inside = ch.field ? [] : (s.joints?.[ri] ?? null)?.filter((u) => u > u0 + 0.08 && u < u1 - 0.08) ?? divide(u0, u1, len, below, `${m.id}|${ci}|${name}|${ri}|${j}|${yi}`);
              const at4 = [L, ...inside.map((u) => () => u), R];
              for (let i = 0; i + 1 < at4.length; i++) lay(at, [[at4[i](a), a], [at4[i + 1](a), a], [at4[i + 1](b), stop(b)], [at4[i](b), stop(b)]], `${ci}.${name}.${ri}.${j}.${yi}.${i}`, { nodes, ...(ri >= heads.length - (s.rough ?? ch.rough ?? 0) ? { cut: 2.2 * m.cut } : {}) });
              joints.push(...inside);
            }
          }
          below = joints; prev = head;
        });
      }
    });

    // The openings' sides, sills, heads and backs, coursed like the wall.
    for (const name of Object.keys(openings)) for (const o of openings[name]) {
      if (o.far) continue;
      const f = o.f, heads = spec(name).heads ?? ch.heads;
      const thick = (y) => t - both * (y - y0);
      const near = (right, y) => f.at(edge(o, y, right), y, J);
      const deep = o.other ? (right, y, yFar) => o.other.f.at(edge(o.other, yFar ?? y, 1 - right), yFar ?? y, J) : (right, y) => f.at(edge(o, y, right), y, o.depth + J);
      const cuts = [o.sill, ...heads.filter((y) => y > o.sill + 0.08 && y < o.head - 0.08), o.head];
      const slide = (y) => (o.other ? lerp(o.other.sill, o.other.head, (y - o.sill) / (o.head - o.sill)) : y);
      // A jamb's surface: w from the face (0) to the far side (1).
      const D = o.depth ?? thick((o.sill + o.head) / 2);
      for (const right of [0, 1]) for (let i = 0; i + 1 < cuts.length; i++) {
        const n = jambNormal(near(right, o.sill), deep(right, o.sill, slide(o.sill)), near(right, o.head), right);
        const at = (w, y, d) => { const p = mix(near(right, y), deep(right, y, slide(y)), w / D); return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; };
        // Seen from the opening, the face is to the right at the right jamb, to the left at the left one.
        const q = right ? [[D, cuts[i]], [0, cuts[i]], [0, cuts[i + 1]], [D, cuts[i + 1]]] : [[0, cuts[i]], [D, cuts[i]], [D, cuts[i + 1]], [0, cuts[i + 1]]];
        panel(at, q, `${ci}.${o.key}.jamb${right}.${i}`, { cut: 0.6 * m.cut, joint: 0.6 * J, edges: [i > 0 ? 1 : 0, 0, i + 2 < cuts.length ? 1 : 0, 0] });
      }
      const flat = (y, up) => (w, v, d) => { const yF = slide(y), a = mix(near(0, y), near(1, y), w), b = mix(deep(0, y, yF), deep(1, y, yF), w), p = mix(a, b, v); return [p[0], p[1] - up * d, p[2]]; };
      // `gap`: where a narrower opening goes on below the sill; `openHead`: that narrower one, open into the wider.
      const part = (u) => (u - o.foot[0]) / (o.foot[1] - o.foot[0]);
      for (const [a, b] of o.gap ? [[0, part(o.gap[0])], [part(o.gap[1]), 1]] : [[0, 1]]) panel(flat(o.sill, 1), [[a, 0], [b, 0], [b, 1], [a, 1]], `${ci}.${o.key}.sill${a}`, { cut: 0, joint: 0 });
      if (!o.openHead) panel(flat(o.head, -1), [[1, 0], [0, 0], [0, 1], [1, 1]], `${ci}.${o.key}.lintel`, { cut: 0, joint: 0 });
      if (!o.other) for (let i = 0; i + 1 < cuts.length; i++) {
        const e = (y, r) => edge(o, y, r), a = cuts[i], b = cuts[i + 1], half = e((a + b) / 2, 0) + (e((a + b) / 2, 1) - e((a + b) / 2, 0)) * (i % 2 ? 1 : 0.35 + 0.3 * rnd(`${m.id}|${o.key}|${i}`));
        const at = (u, y, d) => f.at(u, y, o.depth + d);
        if (i % 2) panel(at, [[e(a, 0), a], [e(a, 1), a], [e(b, 1), b], [e(b, 0), b]], `${ci}.${o.key}.back${i}`, { step: 0.7 });
        else { panel(at, [[e(a, 0), a], [half, a], [half, b], [e(b, 0), b]], `${ci}.${o.key}.back${i}a`, {}); panel(at, [[half, a], [e(a, 1), a], [e(b, 1), b], [half, b]], `${ci}.${o.key}.back${i}b`, {}); }
      }
    }

    // Pegs and bosses: [face, u, y, width, height, length].
    for (const [i, [name, u, y, w, h, l]] of (ch.pegs ?? []).entries()) {
      const k = +name.replace(/\D+/, ''), f = runs[k][name.startsWith('out') ? 'out' : 'in'];
      const ring = (d, s) => Array.from({ length: 8 }, (_, a) => { const q = (a / 8) * 2 * Math.PI, sq = Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q))) ** 0.6; return f.at(u + (Math.cos(q) / sq) * (w / 2) * s, y + (Math.sin(q) / sq) * (h / 2) * s, d); });
      const R = [ring(0.02, 1.08), ring(-0.7 * l, 1), ring(-l, 0.72)], tris = [], c = f.at(u, y, -1.04 * l);
      for (let j = 0; j < 2; j++) for (let a = 0; a < 8; a++) { const b = (a + 1) % 8; tris.push([R[j][a], R[j][b], R[j + 1][b]], [R[j][a], R[j + 1][b], R[j + 1][a]]); }
      for (let a = 0; a < 8; a++) tris.push([R[2][a], R[2][(a + 1) % 8], c]);
      emit(tris.map((q) => ({ p: q, t: [[0, 1, 2]] })), `${ci}.peg${i}`, 'peg');
    }

    // Heads: two rows of stones across the wall, broken unevenly.
    runs.forEach((r, k) => {
      const top = crown, a = [r.out.lim[0](top), r.out.lim[1](top)], b = [r.in.lim[1](top), r.in.lim[0](top)], L = a[1] - a[0], e = J / t;
      const at = (s, w, d) => { const q = (s - a[0]) / L, p = r.out.at(s, top), g = r.in.at(lerp(b[0], b[1], q), top), c = mix(p, g, w); return [c[0], c[1] - d, c[2]]; };
      const rows = [e, 0.52, 1 - e];
      for (let w = 0; w < 2; w++) {
        const js = [a[0], ...divide(a[0], a[1], ch.len ?? [0.4, 0.8], [], `${m.id}|${ci}|top${k}|${w}`), a[1]];
        for (let i = 0; i + 1 < js.length; i++) lay((s, v, d) => at(s, v, d), [[js[i], rows[w]], [js[i + 1], rows[w]], [js[i + 1], rows[w + 1]], [js[i], rows[w + 1]]], `${ci}.top${k}.${w}.${i}`, { nodes: r.out.curved ? r.out.S : undefined });
      }
    });

    // Free ends, coursed, following their profile.
    for (const which of ['start', 'end']) {
      if (ch.ends && ch.ends[which] === null) continue;
      const st = which === 'start', r = st ? runs[0] : runs.at(-1), top = ch.heads.at(-1);
      const O = (y) => r.out.at(r.out.end[st ? 0 : 1](y), y, J), I = (y) => r.in.at(r.in.end[st ? 1 : 0](y), y, J);
      const dir = (() => { const p = r.out.pts, d = st ? unit(p[0], p[1]) : unit(p.at(-1), p.at(-2)); return [d.x, 0, d.z]; })();
      const own = ch.endHeads?.[which];
      const ys = [ch.foot, ...[...(own ?? ch.heads), ...runs.breaks[which]].filter((y) => y > ch.foot + 0.05 && y < top - 0.04).sort((p, q) => p - q).filter((y, i, l) => i === 0 || y - l[i - 1] > 0.05), top];
      for (let i = 0; i + 1 < ys.length; i++) {
        // Seen from beyond the end: the outer face is on the right at the path's start, on the left at its end.
        const [A, B] = st ? [I, O] : [O, I];
        const at = (w, y, d) => { const p = mix(A(y), B(y), w / t); return p.map((v, c) => v + dir[c] * d); };
        const cut = own || i % 2 ? [] : [t * (0.4 + 0.2 * rnd(`${m.id}|${ci}|${which}|${i}`))], js = [0, ...cut, t];
        for (let j = 0; j + 1 < js.length; j++) lay(at, [[js[j], ys[i]], [js[j + 1], ys[i]], [js[j + 1], stop(ys[i + 1])], [js[j], stop(ys[i + 1])]], `${ci}.${which}.${i}.${j}`, {});
      }
    }
  }

  // Blocks standing free: { quad: four corners [x, z] in order round it, y: [foot, head] }.
  for (const [i, b] of (m.blocks ?? []).entries()) {
    // Or, against a face: on: [chain, face], u: [left, right], out: [from, to] metres before it.
    const face = b.on && faces[b.on[0]][b.on[1]], ground = b.on && m.chains[b.on[0]].y0;
    const quad = b.quad ?? [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => { const p = face.at(b.u[i], ground, -b.out[j]); return [p[0], p[2]]; });
    const c = quad.map(([x, z]) => ({ x, z })), ar = c.reduce((s, p, j) => { const q = c[(j + 1) % 4]; return s + p.x * q.z - q.x * p.z; }, 0);
    if (ar > 0) c.reverse(); // so that each side, walked, has the outside to its right
    const lean = b.lean ?? 0.02, H = b.y[1] - b.y[0], opt = { cut: b.cut ?? 1.6 * m.cut };
    c.forEach((p, j) => {
      const q = c[(j + 1) % 4], d = unit(p, q), n = { x: d.z, z: -d.x }, L = Math.hypot(q.x - p.x, q.z - p.z);
      const at = (u, y, k) => { const e = lean * (y - b.y[0]), s = add(add(p, d, Math.max(e + J, Math.min(L - e - J, u))), n, k + e); return [s.x, y, s.z]; };
      panel(at, [[0, b.y[0]], [L, b.y[0]], [L, b.y[1] - J], [0, b.y[1] - J]], `block${i}.${j}`, { ...opt, edges: [0, 1, 1, 1] });
    });
    // The head, seen from above: up along c0→c1, right along c0→c3 or the other way round.
    const e = lean * H + J, d1 = unit(c[0], c[1]), d3 = unit(c[0], c[3]), l1 = Math.hypot(c[1].x - c[0].x, c[1].z - c[0].z), l3 = Math.hypot(c[3].x - c[0].x, c[3].z - c[0].z);
    const at = (u, v, d) => { const A = add(add(c[0], d3, Math.max(e, Math.min(l3 - e, u))), d1, Math.max(e, Math.min(l1 - e, v))); return [A.x, b.y[1] - d, A.z]; };
    const up = d3.x * -d1.z - d3.z * -d1.x > 0; // right × up faces the sky
    panel(at, up ? [[e, e], [l3 - e, e], [l3 - e, l1 - e], [e, l1 - e]] : [[l3 - e, e], [e, e], [e, l1 - e], [l3 - e, l1 - e]], `block${i}.top`, { ...opt, step: 0.35 });
  }
  return out;
}

const normal = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };

/** The way into the stone behind a jamb: across its surface, away from the opening. */
function jambNormal(a, b, c, right) {
  const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]);
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  n = n.map((w) => w / l);
  // Seen from the front, going in and up: the cross product points left; the right jamb's stone lies to the right.
  return right ? n.map((w) => -w) : n;
}

/** Joints between u0 and u1: stones of len[0] to len[1], none over a joint below by less than 0.1 m where that can be helped. */
function divide(u0, u1, [lo, hi], below, seed) {
  const L = u1 - u0;
  if (L <= hi * 1.15) return [];
  const n = Math.max(2, Math.round(L / ((lo + hi) / 2)));
  let best = null;
  for (let k = 0; k < 12; k++) {
    const w = Array.from({ length: n }, (_, i) => lo + (hi - lo) * rnd(`${seed}|${k}|${i}`)), s = w.reduce((a, b) => a + b, 0);
    let u = u0; const js = w.slice(0, -1).map((x) => (u += (x / s) * L));
    const gap = Math.min(1, ...js.flatMap((j) => below.map((b) => Math.abs(b - j))));
    if (!best || gap > best.gap) best = { gap, js };
    if (gap > 0.1) break;
  }
  return best.js;
}

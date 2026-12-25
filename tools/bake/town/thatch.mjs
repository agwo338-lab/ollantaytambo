// Thatched roofs of ichu (research/empire/2026-12-08-roof-structure-and-thatch.md
// and 2026-12-08-thatch-appearance.md). A roof is built from its slopes:
// each slope's top is a grid of courses running along the eave, mounded
// between the cord rows and lumpy along them, slightly full in the middle
// and sagging at the eave; its lower edge is cut square in two or three
// stepped layers ("cut off sharply and regularly, producing the effect of
// overlapping tiles", Squier 1877: 395) with the butts of the lowest layer
// hanging a little below; gables end in a verge rounded over, ridges and
// hips in a cap of folded ichu with a crest of loose straws.
//
// Every surface is built as a grid or a strip of shared vertices and
// displaced before anything subdivides it, so no cracks open; neighbouring
// pieces (slope and lip, lip and soffit, slope and slope along a hip) are
// built from the same functions at the same samples, so their edges meet
// exactly. The look of each roof (`look`, from tools/bake/parts/town.mjs)
// carries the numbers from the registry, drawn per roof by its age.
//
// Geometry: non-indexed, in the building's frame, with two attributes for
// the bake and the viewer: `slope` (fall.x, fall.z, wear, course): the
// horizontal part of the slope's unbent normal, which gives the shader a
// pattern frame that does not change from facet to facet, the roof's wear
// (0 new, 1 old) and the course coordinate (cord rows at whole numbers);
// `tint`, a factor on the roof's albedo (stains, patches). userData.smooth
// asks the collector for shared, smooth normals; userData.fringe routes a
// piece into the low-sky detail part.

import * as THREE from 'three';
import { pole } from './shapes.mjs';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const LIP_STEP = 0.2; // m between samples along the eave
const COL_STEP = 0.33; // m between samples along a course on the slope
const CAP_STEP = 0.3; // m between sections of a ridge or hip cap

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/** Hash of integers to [0, 1). */
export function hash(a, b = 0, c = 0) {
  let x = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x27d4eb2f, 0x165667b1);
  x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}
/** Smooth value noise in [-1, 1], lattice spacing 1. */
function noise1(x, seed) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return (lerp(hash(i, seed), hash(i + 1, seed), s)) * 2 - 1;
}
function noise2(x, y, seed) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = lerp(hash(i, j, seed), hash(i + 1, j, seed), u), b = lerp(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u);
  return lerp(a, b, v) * 2 - 1;
}

/** Triangles of vertex records { p, f: [fx, fz], c, k: [r, g, b] }. */
class Tris {
  constructor(wear) { this.v = []; this.wear = wear; }
  tri(a, b, c, expect) {
    const n = new THREE.Vector3().subVectors(b.p, a.p).cross(new THREE.Vector3().subVectors(c.p, a.p));
    if (n.lengthSq() < 1e-12) return;
    const want = typeof expect === 'function' ? expect(a.p, b.p, c.p) : expect;
    if (n.dot(want) < 0) this.v.push(a, c, b); else this.v.push(a, b, c);
  }
  /** Joins two polylines (ordered by ta, tb) with triangles. */
  zip(A, B, ta, tb, expect) {
    const norm = (t) => { const t0 = t[0], t1 = t[t.length - 1]; return t.map((x) => (t1 - t0 > 1e-9 ? (x - t0) / (t1 - t0) : 0)); };
    const ua = norm(ta), ub = norm(tb);
    let i = 0, j = 0;
    const na = A.length - 1, nb = B.length - 1;
    while (i < na || j < nb) {
      if (j >= nb || (i < na && ua[i + 1] <= ub[j + 1])) { this.tri(A[i], A[i + 1], B[j], expect); i++; } else { this.tri(A[i], B[j + 1], B[j], expect); j++; }
    }
  }
  geometry({ smooth = false, fringe = false } = {}) {
    const n = this.v.length;
    const pos = new Float32Array(n * 3), slope = new Float32Array(n * 4), tint = new Float32Array(n * 3);
    this.v.forEach((r, i) => {
      r.p.toArray(pos, i * 3);
      slope.set([r.f[0], r.f[1], this.wear, r.c ?? 0], i * 4);
      tint.set(r.k ?? [1, 1, 1], i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('slope', new THREE.BufferAttribute(slope, 4));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    g.userData = { smooth, fringe };
    return g;
  }
}
const rec = (p, f, c = 0, k = [1, 1, 1]) => ({ p, f, c, k });
/** How the traced light of the eaves is smoothed (../smooth.mjs): along them, over the noise of its few rays. */
export const EAVE_LIGHT = { radius: 0.7, cos: 0.75, offset: 0.2, vertical: 0.25 };
/** The course of a cut edge: tells the shader's straw ends from the mat under the roof, which lies at 0. */
export const CUT = 0.13;

/**
 * Thatch thickness at height y on a roof from eave level `ye` to ridge `yr`:
 * `thickness` [at the eave, at the ridge], measured square to the slope,
 * as a vertical offset.
 */
const thatchAt = (thickness, ye, yr, y, cos) => {
  const t = yr > ye ? clamp((y - ye) / (yr - ye), 0, 1) : 0;
  return (thickness[0] + (thickness[1] - thickness[0]) * t) / cos;
};

/**
 * One slope. Its eave line starts at `Ea` and runs `len` m along `e`; `o` is
 * the horizontal outward normal; d is the horizontal distance in from the
 * eave line, up to `depth` at the ridge. yU(d), yT(d): heights of the
 * underside and of the unbent top. Ends are verges (gable: rounded over
 * by `R`) or hips (`hip`: the slope narrows by d at each end, and nothing
 * displaces it there, so it meets its neighbour exactly).
 */
function buildSlope({ Ea, e, o, len, depth, hip, yU, yT, tanU, overhang, look, seed, ridgeWave = null, R = 0, under: inside = null }) {
  const wear = look.wear;
  const kT = (yT(depth) - yT(0)) / depth;
  const n0 = o.clone().multiplyScalar(kT).add(UP).normalize();
  const fall = [n0.x, n0.z];
  const cosT = 1 / Math.sqrt(1 + kT * kT);
  const L = look.layers, dIn = look.round;
  const Ls = (depth - dIn) / cosT;
  // Courses: a row of vertices on every crest and every hollow between cords.
  const hs = look.course / 2;
  // Bundles are not laid to a rule: each row sits up to a fifth of a step
  // off (seeded by the roof, so that the slopes of a hipped roof agree).
  const vs = [0];
  for (let j = 1; j * hs < Ls - 0.45 * hs; j++) vs.push((j + 0.4 * (hash(Math.round(look.course * 1e4), j, 7) - 0.5)) * hs);
  vs.push(Ls);
  const rowD = vs.map((v) => dIn + v * cosT);
  // Course coordinate: crests at half-integers (row 0 on a crest), cords at whole numbers.
  const courseOf = (v) => {
    let j = 0;
    while (j + 2 < vs.length && vs[j + 1] < v) j++;
    const t = clamp((v - vs[j]) / (vs[j + 1] - vs[j]), 0, 1);
    return 0.5 + (j + t) / 2;
  };
  const range = (d) => (hip ? [d, len - d] : [0, len]);
  const u01 = (s, d) => { const [a, b] = range(d); return b - a > 1e-6 ? clamp((s - a) / (b - a), 0, 1) : 0.5; };
  const sag = (s, d) => look.sag * Math.sin(Math.PI * u01(s, d)) * clamp(1 - d / overhang, 0, 1);
  // Along the eave: hips keep their corners still.
  const endTaper = (s, d) => (hip ? smoothstep(0, 0.4, Math.min(s - range(d)[0], range(d)[1] - s)) : 1);
  const wob = (s) => look.wobble * noise1(s / look.waveLength, seed + 1) * endTaper(s, dIn);
  const ewave = (s) => 0.4 * look.wobble * noise1(s / (look.waveLength * 1.4) + 5.3, seed + 2) * endTaper(s, dIn);
  // Slumps: hollows where old thatch has settled.
  const slumps = [];
  for (let i = 0; i < look.slumps; i++) {
    if (hash(seed, 50 + i) > 0.6 || len < 3 || Ls < 3) continue;
    slumps.push({ s: lerp(1.2, len - 1.2, hash(seed, 51 + i)), v: lerp(1.2, Ls - 1.2, hash(seed, 52 + i)),
      depth: lerp(look.slumpDepth[0], look.slumpDepth[1], hash(seed, 53 + i)), r: 0.55 });
  }
  // A patch of newer straw on a few old roofs.
  const patch = look.patch && hash(seed, 60) < 0.5
    ? { s: lerp(1, len - 1, hash(seed, 61)), v: lerp(0.8, Ls - 0.8, hash(seed, 62)), w: lerp(0.5, 1.5, hash(seed, 63)), tint: look.patch } : null;
  const beltW = lerp(0.5, 1.0, hash(seed, 70));

  const dispAt = (s, v) => {
    const c = courseOf(v);
    const tau = v / Ls;
    let D = look.bulge * 4 * tau * (1 - tau);
    const crest = (1 - Math.cos(2 * Math.PI * c)) / 2;
    // Lumps of the bundles along each course, and courses fuller or flatter.
    const lump = noise1(s / look.lump + 17.3 * Math.round(c), seed + 3);
    const full = 0.8 + 0.4 * hash(Math.round(c * 2), seed, 9);
    D += look.mound * full * (crest * (0.7 + 0.3 * lump) - 0.5);
    D += look.lowFreq * noise2(s / 1.7, v / 1.3, seed + 4);
    for (const sl of slumps) D -= sl.depth * Math.exp(-((s - sl.s) ** 2 + (v - sl.v) ** 2) / sl.r ** 2);
    D *= smoothstep(0, 0.5, Ls - v);
    if (hip) { const [a, b] = range(dIn + v * cosT); D *= smoothstep(0, 0.7, Math.min(s - a, b - s)); }
    return D;
  };
  const tintAt = (s, v) => {
    const c = courseOf(v);
    let k = lerp(look.stain, 1, smoothstep(0, beltW, v)); // the damp belt along the lower eave
    k *= 1 - (1 - look.stain) * 0.3 * (1 + Math.cos(2 * Math.PI * c)) / 2; // rain-stained hollows
    const out = [k, k, k];
    if (patch) {
      const w = 1 - smoothstep(patch.w * 0.6, patch.w, Math.max(Math.abs(s - patch.s), Math.abs(v - patch.v) * 1.3));
      for (let i = 0; i < 3; i++) out[i] *= lerp(1, patch.tint[i], w);
    }
    return out;
  };
  const base = (s, d, y) => V3(Ea.x + e.x * s - o.x * d, y, Ea.z + e.z * s - o.z * d);
  /** A point of the top at (s, v); `roll` bends the verge over. */
  const topAt = (s, v, { row0 = false, roll = true } = {}) => {
    const d = dIn + v * cosT;
    const p = base(s, d, yT(d)).addScaledVector(n0, dispAt(s, v));
    if (!hip && roll && R > 0) {
      const x = Math.min(s, len - s);
      if (x < R) {
        const sinB = 1 - x / R;
        // Not at the eave (the lip ends square) nor at the ridge (the cap covers it).
        p.addScaledVector(n0, -R * (1 - Math.sqrt(Math.max(0, 1 - sinB * sinB))) * smoothstep(0, 0.35, v) * smoothstep(0, 0.35, Ls - v));
      }
    }
    if (ridgeWave) p.y += ridgeWave(s) * smoothstep(Ls - 1.2, Ls, v);
    p.y -= sag(s, d);
    if (row0) { p.addScaledVector(o, wob(s)); p.y += ewave(s); }
    return p;
  };

  // --- Top ---------------------------------------------------------------------
  const cols = (j) => {
    const [a, b] = range(rowD[j]);
    if (b - a < 1e-4) return [(a + b) / 2];
    const step = j === 0 ? LIP_STEP : COL_STEP;
    if (!hip && j > 0 && R > 0) {
      const n = Math.max(1, Math.round((len - 2 * R) / step));
      const mid = Array.from({ length: n + 1 }, (_, i) => R + ((len - 2 * R) * i) / n);
      const ends = [0, 0.134 * R, 0.5 * R];
      return [...ends, ...mid, ...ends.map((x) => len - x).reverse()];
    }
    const n = Math.max(1, Math.round((b - a) / step));
    return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  };
  const S = vs.map((_, j) => cols(j));
  const rows = S.map((ss, j) => ss.map((s) => rec(topAt(s, vs[j], { row0: j === 0 }), fall, courseOf(vs[j]), tintAt(s, vs[j]))));
  const top = new Tris(wear);
  for (let j = 0; j + 1 < rows.length; j++) top.zip(rows[j], rows[j + 1], S[j], S[j + 1], n0);

  // --- The cut eave: rounded over, its layers' edges, the hanging straws, the soffit ---
  // Profile from under the top's first row down: (d in from the eave line, height
  // below that row, tint). The straw bends over the edge, stands out furthest
  // a third of the way down and is cut back a little below; where one layer
  // ends over the next there is a dark crease.
  const H = look.lip, prof = [{ d: dIn + 0.03, y: 0.03 * kT - 0.012, k: 1 }], out = (t) => dIn * (t < 0.35 ? (1 - Math.sin((t / 0.35) * (Math.PI / 2))) : 0) + 0.03 * Math.max(0, (t - 0.35) / 0.65) ** 1.5;
  {
    const ts = [0.1, 0.35, 1], joints = Array.from({ length: L - 1 }, (_, i) => (i + 1) / L + 0.06 * (hash(seed, 97, i) - 0.5));
    for (const t of ts) prof.push({ d: out(t), y: -H * t, k: lerp(1, 0.72, t) });
    for (const t of joints) prof.push({ d: out(t) - 0.004, y: -H * (t - 0.02), k: 0.85 }, { d: out(t) + 0.018, y: -H * (t + 0.02), k: 0.5 });
    prof.sort((a, b) => b.y - a.y);
  }
  const s0 = S[0];
  const lipF = [o.x * Math.hypot(...fall), o.z * Math.hypot(...fall)];
  const beltTint = tintAt(0, 0).map((x) => lerp(x, 1, 0.3)); // cut ends are a little fresher than the face
  // The shift of the first row from its unbent place, carried by the whole lip.
  const shift = s0.map((s, k) => rows[0][k].p.clone().sub(base(s, dIn, yT(dIn))));
  const mapS = (s, d) => (hip ? d + ((s - dIn) * (len - 2 * d)) / (len - 2 * dIn) : s);
  const lipRow = (r) => s0.map((s, k) => {
    const { d, y } = prof[r];
    const ss = mapS(s, d);
    const noise = r > 1 ? 0.012 * noise1(s / 0.35, seed + 10 + r) * endTaper(s, dIn) : 0;
    return base(ss, d, yT(dIn) + y + noise).add(shift[k]);
  });
  const lipRows = prof.map((_, r) => lipRow(r));
  // The straw hangs below the cut, in tufts a hand wide.
  const [lo, hi] = look.fringe;
  const tuft = (s) => clamp(0.6 * (noise1(s / 0.12, seed + 20) * 0.5 + 0.5) + 0.5 * hash(Math.round(s * 100), seed + 21) - 0.1, 0, 1);
  const dropAt = (s) => (hip ? lo + (hi - lo) * tuft(s) * endTaper(s, dIn) : lo + (hi - lo) * tuft(s) * smoothstep(0, 0.15, Math.min(s, len - s)));
  const last = lipRows.length - 1;
  const bottom = [], bottomS = [];
  lipRows[last].forEach((p, k) => {
    bottom.push(p.clone().setY(p.y - dropAt(s0[k]))); bottomS.push(s0[k]);
    if (k + 1 < s0.length) {
      const sm = (s0[k] + s0[k + 1]) / 2;
      const q = p.clone().lerp(lipRows[last][k + 1], 0.5);
      bottom.push(q.setY(q.y - dropAt(sm))); bottomS.push(sm);
    }
  });
  const lipRec = (p, r = last) => rec(p, lipF, CUT, beltTint.map((x) => x * prof[Math.min(r, last)].k));
  const strip = new Tris(wear), lip = [strip];
  for (let r = 0; r < last; r++) {
    const B = r + 1 === last ? bottom.map((p) => lipRec(p)) : lipRows[r + 1].map((p) => lipRec(p, r + 1));
    strip.zip(lipRows[r].map((p) => lipRec(p, r)), B, s0, r + 1 === last ? bottomS : s0, o.clone().addScaledVector(UP, 0.3));
  }
  // Straws in wisps hanging from the cut, and standing out along the verges.
  const wisps = new Tris(wear), wisp = (p, dir, across, w, k) => {
    const a = rec(p.clone().addScaledVector(across, -w), lipF, 0, k), b = rec(p.clone().addScaledVector(across, w), lipF, 0, k), t = rec(p.clone().add(dir), lipF, 0, k);
    wisps.tri(a, b, t, o);
  };
  for (let i = 0, n = Math.round(len * look.wisps); i < n; i++) {
    const h = (q) => hash(seed + 31, i, q), s = lerp(hip ? dIn + 0.05 : 0.02, len - (hip ? dIn + 0.05 : 0.02), (i + h(1)) / n);
    let j = 0; while (j + 2 < bottom.length && bottomS[j + 1] < s) j++;
    const p = bottom[j].clone().lerp(bottom[j + 1], clamp((s - bottomS[j]) / Math.max(1e-6, bottomS[j + 1] - bottomS[j]), 0, 1));
    p.y += 0.03 + 0.04 * h(2); p.addScaledVector(o, 0.006 + 0.01 * h(3));
    const drop = 0.05 + lerp(lo, hi, h(4) ** 1.5) * 0.9;
    wisp(p, V3(0, -drop, 0).addScaledVector(e, (h(5) - 0.5) * 0.5 * drop).addScaledVector(o, 0.25 * h(6) * drop), e, 0.006 + 0.012 * h(7), beltTint.map((x) => x * lerp(0.65, 1.1, h(8))));
  }
  lip.push(wisps);
  for (let i = 0; i < lip.length; i++) lip[i] = lip[i].geometry({ smooth: i === 0, fringe: true });
  // Soffit: under the lowest layer, in to where the underside meets it.
  const soffitD = lipRows[last].map((p, k) => {
    let d = (p.y - yU(0)) / tanU;
    for (let it = 0; it < 2; it++) d = (p.y + sag(mapS(s0[k], d), d) - yU(0)) / tanU;
    return clamp(d, 0.03, depth - 0.05);
  });
  const inner = s0.map((s, k) => {
    const d = soffitD[k], ss = mapS(s, d);
    return base(ss, d, yU(d) - sag(ss, d));
  });
  const soffit = new Tris(wear);
  soffit.zip(bottom.map((p) => lipRec(p)), inner.map((p) => lipRec(p)), bottomS, s0, UP.clone().negate());

  // --- Underside: the mat, from the soffit up to the ridge ---------------------
  // Vertices of the underside carry the baked light, and it is coarse: extra
  // rows just inside the wall head and samples just inside the gables
  // (`inside`: { rows: [m in from the wall face], ends: m in from each end })
  // keep the light of the eave and verge outside from spreading indoors.
  const underRow = (d, step) => {
    const [a, b] = range(d);
    if (b - a < 1e-4) return [(a + b) / 2];
    const n = Math.max(1, Math.round((b - a) / step));
    const ss = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
    if (!inside?.ends) return ss;
    const extra = [a + inside.ends, b - inside.ends].filter((x) => x > a + 0.05 && x < b - 0.05);
    return [...ss, ...extra].sort((p, q) => p - q).filter((x, i, arr) => i === 0 || x - arr[i - 1] > 0.05);
  };
  const uRows = [inner.map((p) => rec(p, fall))], uS = [s0];
  const dMax = Math.max(...soffitD);
  const rowsAt = [overhang, ...(inside?.rows ?? []).map((r) => overhang + r)].filter((d) => d > dMax + 0.05 && d < depth - 0.3);
  for (const d of rowsAt) {
    const ss = underRow(d, 1.0);
    uRows.push(ss.map((s) => rec(base(s, d, yU(d)), fall))); uS.push(ss);
  }
  {
    const ss = underRow(depth, 2.5);
    uRows.push(ss.map((s) => rec(base(s, depth, yU(depth)), fall))); uS.push(ss);
  }
  const under = new Tris(wear);
  for (let j = 0; j + 1 < uRows.length; j++) under.zip(uRows[j], uRows[j + 1], uS[j], uS[j + 1], n0.clone().negate());

  return {
    n0, wear, top: top.geometry({ smooth: true }), lip, soffit: soffit.geometry({ smooth: true, fringe: true }), under: under.geometry(),
    soffitDepth: dMax,
    // Gable ends: the edge of every piece at s = 0 or len, top to bottom.
    end: (atEnd) => {
      const pick = (arr) => (atEnd ? arr[arr.length - 1] : arr[0]);
      return {
        top: rows.map((row) => pick(row).p),
        lip: [...lipRows.slice(1, last).map((row) => pick(row)), pick(bottom)],
        under: uRows.map((row) => pick(row).p),
      };
    },
    topAt: (s, d) => topAt(s, (d - dIn) / cosT),
    ridgeV: Ls, dIn,
  };
}

/**
 * A cap of folded ichu over a ridge or hip: sections every CAP_STEP along
 * `line` (apex points), each an arch from foot to foot on the two slopes
 * (normals nA, nB), `width` along the slopes and standing `height` over the
 * apex; slightly uneven along its length. Closed at both ends. A crest of
 * loose straws stands along its top, and on some roofs cords bind it.
 */
function buildCap(line, nA, nB, look, seed, { taper = [true, true] } = {}) {
  const wear = look.wear;
  const t = line[line.length - 1].clone().sub(line[0]).normalize();
  const side = nA.clone().sub(nB); side.addScaledVector(t, -side.dot(t)).normalize();
  const up = nA.clone().add(nB); up.addScaledVector(t, -up.dot(t)).addScaledVector(side, -up.dot(side)).normalize();
  const dirOn = (n, sign) => { const d = new THREE.Vector3().crossVectors(t, n).normalize(); if (d.dot(side) * sign < 0) d.negate(); return d; };
  const dA = dirOn(nA, 1), dB = dirOn(nB, -1);
  // Pattern frame: each half in that of the slope it lies on, so that the straw goes over into it.
  const fA = [nA.x, nA.z], fB = [nB.x, nB.z];
  const M = 10;
  const rings = line.map((apex, i) => {
    const sNoise = (k) => noise1(i * CAP_STEP / 0.9 + 3.1 * k, seed + k);
    const w = look.cap.width * (1 + 0.1 * sNoise(1)) / 2;
    const top = look.cap.height * (1 + 0.3 * sNoise(2)) + 0.02;
    const sway = 0.015 * sNoise(3);
    const end = (i === 0 && taper[0]) || (i === line.length - 1 && taper[1]) ? 0.7 : 1;
    const pts = [];
    for (let m = 0; m <= M; m++) {
      const sigma = Math.sin(-Math.PI / 2 + (Math.PI * m) / M);
      const dd = sigma < 0 ? dA : dB;
      const a = Math.abs(sigma);
      const xf = w * dd.dot(side), yf = w * dd.dot(up);
      const X = 1.05 * xf * a + sway;
      // Round over the apex, then down along the slope, sinking into it at its frayed edge.
      const Y = yf * a + top * (1 - a ** 3) - 0.09 * (1 - Math.min(1, a / 0.35)) ** 2 * (1 - look.cap.height) - (a > 0.99 ? 0.04 : 0);
      pts.push(apex.clone().addScaledVector(side, X * end).addScaledVector(up, Y * end));
    }
    return pts;
  });
  const below = (i) => line[i].clone().addScaledVector(up, -0.25);
  const cap = new Tris(wear);
  const r = (p, m = 0, k = 1) => rec(p, m < M / 2 ? fA : fB, 0.5, [k, k, k]);
  for (let i = 0; i + 1 < rings.length; i++) {
    const q = below(i);
    for (let m = 0; m < M; m++) {
      const [a, b, c, d] = [[i, m], [i, m + 1], [i + 1, m + 1], [i + 1, m]].map(([p, q]) => r(rings[p][q], m, q === 0 || q === M ? 0.85 : 1));
      const out = (p0, p1, p2) => p0.clone().add(p1).add(p2).divideScalar(3).sub(q);
      cap.tri(a, b, c, out); cap.tri(a, c, d, out);
    }
  }
  for (const [i, sign] of [[0, -1], [rings.length - 1, 1]]) {
    const tipP = line[i].clone().addScaledVector(t, sign * 0.05).addScaledVector(up, look.cap.height * 0.3);
    for (let m = 0; m < M; m++) cap.tri(r(rings[i][m], m), r(rings[i][m + 1], m), r(tipP, m), t.clone().multiplyScalar(sign));
  }
  // Straws standing out of the crest: sparse and short on new roofs.
  const straws = new Tris(wear);
  const crest = rings.map((ring) => ring[M / 2]);
  let k = 0;
  for (let i = 0; i + 1 < crest.length; i++) {
    const seg = crest[i].distanceTo(crest[i + 1]);
    const n = Math.floor(seg * look.straws.perMetre + hash(seed, 80, i));
    for (let j = 0; j < n; j++, k++) {
      const hsh = (q) => hash(seed + 7, k, q);
      const c = crest[i].clone().lerp(crest[i + 1], hsh(1)).addScaledVector(up, -0.012).addScaledVector(side, (hsh(2) - 0.5) * 0.08);
      const height = lerp(look.straws.height[0], look.straws.height[1], hsh(3) ** 1.5) * (0.6 + 0.4 * wear);
      const dir = up.clone().addScaledVector(side, (hsh(4) - 0.5) * 0.9).addScaledVector(t, (hsh(5) - 0.5) * 0.7).normalize();
      const ang = hsh(6) * Math.PI;
      const wv = t.clone().multiplyScalar(Math.cos(ang)).addScaledVector(side, Math.sin(ang));
      wv.addScaledVector(dir, -wv.dot(dir)).normalize().multiplyScalar(0.004 + 0.004 * hsh(7));
      const tipP = c.clone().addScaledVector(dir, height + 0.012);
      const a = r(c.clone().sub(wv)), b = r(c.clone().add(wv)), tp = r(tipP);
      const nrm = new THREE.Vector3().crossVectors(wv, dir);
      straws.tri(a, b, tp, nrm); straws.tri(a, b, tp, nrm.clone().negate());
    }
  }
  // Cords over the cap on some roofs.
  const cords = [];
  if (look.capCords > 0) {
    const total = (rings.length - 1) * CAP_STEP;
    for (let x = 0.3 + hash(seed, 90) * look.capCords; x < total - 0.3; x += look.capCords * (0.85 + 0.3 * hash(seed, 91, Math.round(x * 10)))) {
      const i = Math.min(rings.length - 2, Math.floor(x / CAP_STEP)), u = x / CAP_STEP - i;
      const q = below(i);
      const pts = rings[i].map((p, m) => { const c = p.clone().lerp(rings[i + 1][m], u); return c.addScaledVector(c.clone().sub(q).normalize(), 0.008); });
      for (let m = 1; m + 2 < pts.length; m++) cords.push(pole(pts[m], pts[m + 1], look.cordRadius, 3));
    }
  }
  return { cap: cap.geometry({ smooth: true, fringe: true }), straws: straws.geometry({ fringe: true }), cords, crest };
}

/** Points every CAP_STEP from a to b (inclusive). */
const along = (a, b) => {
  const n = Math.max(1, Math.round(a.distanceTo(b) / CAP_STEP));
  return Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n));
};

/**
 * A thatched gable roof. Frame: ridge along +x from x=0 to x=length at
 * z=span/2; the building's outer wall faces are at z=0 and z=span. The
 * thatch runs `look.verge[0]` past each gable and is rounded over there.
 * Returns { thatch (slopes, undersides, gable ends: the roof part), detail
 * (eave lips, soffits, ridge cap, straws: the detail part), cords,
 * verge(z, atEnd), soffit (m in from the eave to where the mat shows) }.
 */
export function gableRoof({ length, span, eave, pitch, overhang = 0.5, thickness = [0.3, 0.2], look, seed = 0, under = null }) {
  const [go, R] = look.verge;
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const half = span / 2 + overhang;
  const tip = eave - overhang * tan;
  const ridge = eave + (span / 2) * tan;
  const dyE = thatchAt(thickness, tip, ridge, tip, cos), dyR = thatchAt(thickness, tip, ridge, ridge, cos);
  const yU = (d) => tip + d * tan;
  const yT = (d) => tip + dyE + (ridge + dyR - tip - dyE) * (d / half);
  const total = length + 2 * go;
  const ridgeWave = (s) => look.ridgeWave * noise1(s / 1.6, seed + 40);
  const slopes = [-1, 1].map((side, k) => buildSlope({
    Ea: V3(-go, 0, span / 2 + side * half), e: V3(1, 0, 0), o: V3(0, 0, side), len: total, depth: half, hip: false,
    yU, yT, tanU: tan, overhang, look, seed: seed * 7 + k * 101, ridgeWave, R,
    under: under && { rows: under.rows, ends: go + under.ends },
  }));
  const [A, B] = slopes;
  // Gable ends: one planar face from the verge's top down the lip to the
  // underside, both slopes, x = -go and x = length + go.
  const ends = [false, true].map((atEnd) => {
    const a = A.end(atEnd), b = B.end(atEnd);
    const loop = [...a.top, ...[...b.top].reverse(), ...b.lip, ...b.under.slice(0, -1), ...[...a.under].reverse(), ...[...a.lip].reverse()];
    const pts = loop.filter((p, i) => p.distanceTo(loop[(i + 1) % loop.length]) > 1e-5);
    const faces = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p.z, p.y)), []);
    const f = [atEnd ? 1 : -1, 0];
    const g = new Tris(look.wear);
    const expect = V3(atEnd ? 1 : -1, 0, 0);
    for (const [i, j, k] of faces) g.tri(rec(pts[i], f), rec(pts[j], f), rec(pts[k], f), expect);
    return g.geometry();
  });
  // Ridge cap along the unrolled apex, a little past each verge.
  const line = along(V3(-go - 0.03, 0, span / 2), V3(length + go + 0.03, 0, span / 2))
    .map((p) => p.setY(yT(half) + ridgeWave(p.x + go)));
  const cap = buildCap(line, A.n0, B.n0, look, seed + 5);
  const verge = (z, atEnd) => {
    const s = z < span / 2 ? A : B;
    const d = half - Math.abs(z - span / 2);
    const at = (x) => s.topAt(atEnd ? total - x : x, Math.max(s.dIn, d)).y;
    return { under: yU(d), edge: at(0), rim: at(R), top: at(go + 0.25) };
  };
  return {
    thatch: [A.top, B.top, A.under, B.under, ...ends],
    detail: [...A.lip, A.soffit, ...B.lip, B.soffit, cap.cap, cap.straws],
    cords: cap.cords,
    verge,
    soffit: Math.max(A.soffitDepth, B.soffitDepth),
  };
}

/**
 * A thatched hipped roof. Frame: building outer walls span x 0..length and
 * z 0..span; all four slopes share one pitch. Returns { thatch, detail,
 * cords, soffit } as gableRoof; caps run along the ridge and the hips,
 * stopping short of the eave corners.
 */
export function hipRoof({ length, span, eave, pitch, overhang = 0.5, thickness = [0.3, 0.2], look, seed = 0, under = null }) {
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const cx = length / 2, cz = span / 2;
  const a = length / 2 + overhang, b = span / 2 + overhang;
  const ye = eave - overhang * tan;
  const yr = eave + (span / 2) * tan;
  const r = Math.max(0, a - b);
  const yU = (d) => ye + d * tan;
  const yT = (d) => yU(d) + thatchAt(thickness, ye, yr, yU(d), cos);
  const E = [V3(cx - a, 0, cz - b), V3(cx + a, 0, cz - b), V3(cx + a, 0, cz + b), V3(cx - a, 0, cz + b)];
  const dirs = [[V3(1, 0, 0), V3(0, 0, -1), 2 * a], [V3(0, 0, 1), V3(1, 0, 0), 2 * b], [V3(-1, 0, 0), V3(0, 0, 1), 2 * a], [V3(0, 0, -1), V3(-1, 0, 0), 2 * b]];
  const slopes = dirs.map(([e, o, len], i) => buildSlope({ Ea: E[i], e, o, len, depth: b, hip: true, yU, yT, tanU: tan, overhang, look, seed: seed * 7 + i * 101,
    under: under && { rows: under.rows } }));
  const detail = slopes.flatMap((s) => [...s.lip, s.soffit]);
  const cords = [];
  const dIn = slopes[0].dIn;
  const R0 = V3(cx - r, yT(b), cz), R1 = V3(cx + r, yT(b), cz);
  const caps = [];
  if (r > 0.1) caps.push(buildCap(along(R0.clone().addScaledVector(V3(1, 0, 0), -0.1), R1.clone().addScaledVector(V3(1, 0, 0), 0.1)), slopes[0].n0, slopes[2].n0, look, seed + 5));
  // Hips: corner i lies between slope i-1 and slope i.
  [[R0, 3, 0, -1, -1], [R1, 0, 1, 1, -1], [R1, 1, 2, 1, 1], [R0, 2, 3, -1, 1]].forEach(([Rp, ia, ib, sx, sz], i) => {
    const corner = V3(cx + sx * (a - dIn), yT(dIn), cz + sz * (b - dIn));
    const full = Rp.distanceTo(corner);
    const end = corner.clone().lerp(Rp, Math.min(0.5, 0.35 / full));
    caps.push(buildCap(along(Rp, end), slopes[ia].n0, slopes[ib].n0, look, seed + 11 + i));
  });
  for (const c of caps) { detail.push(c.cap, c.straws); cords.push(...c.cords); }
  return {
    thatch: [...slopes.map((s) => s.top), ...slopes.map((s) => s.under)],
    detail,
    cords,
    soffit: Math.max(...slopes.map((s) => s.soffitDepth)),
  };
}

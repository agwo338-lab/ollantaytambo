// The plants themselves: trees, shrubs and columnar cacti grown from seeded
// rules, without a terrain or files (parts/vegetation.mjs places them;
// tools/review/trees.mjs photographs them alone).
//
// Each tree is grown from seeded rules per species: a trunk or several stems,
// main limbs that run out to the edge of the crown, and foliage as many
// irregular clumps (noise-displaced, randomly turned polyhedra) set on the
// limbs, so that the crown has a broken outline with sky between its clumps
// and limbs showing where it is open. Willow and molle add hanging clumps for
// their drooping twigs. Sizes, stem counts and habits are in
// src/shared/params/vegetation.js with their basis; the rules below that
// place limbs and clumps are modelling choices after those habits.
//
// Near a town each clump also carries sprays of leaves: cards of the leaf
// maps the viewer draws (src/render/leaves.js), a mesh of their own that is
// drawn within LEAVES_SEEN only and never traced; its corners take the light of the
// clump beneath. Further off the clumps alone are the crown, their leaves
// drawn by the shader (surface `foliage`, src/render/bakedMaterial.js).

import { values, VEGETATION } from '../../../src/shared/params/index.js';

const V = values(VEGETATION);
const F = V.form;
const deg = Math.PI / 180;

// What `frame` (w) says of a vertex: bark, a clump's leaves (xyz the normal),
// a cactus's skin (x 1 on a rib's crest, y along the stem / 8 m) or a card
// (x, y its place on the map, z the layer).
export const FRAME = { bark: 0, leaf: 1 / 3, cactus: 2 / 3, card: 1 };
/** How far off the leaf sprays are drawn, m: they thin out over the last third (src/render/bakedMaterial.js). */
export const LEAVES_SEEN = V.leaf.seen;
const SPRAY = Object.fromEntries(Object.entries(V.leaf.spray).map(([k, [layer, size, count, droop]]) => [k, { layer, size, count, droop }]));

// --- Clump meshes ------------------------------------------------------------

/** Turns every face of a convex mesh around the origin to face outwards. */
function orient(verts, faces) {
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [verts[faces[i]], verts[faces[i + 1]], verts[faces[i + 2]]];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]) < 0) {
      [faces[i + 1], faces[i + 2]] = [faces[i + 2], faces[i + 1]];
    }
  }
  return { verts, faces };
}

// Square antiprism (8 vertices): far clumps.
const ANTI = (() => {
  const r = Math.sqrt(0.75);
  const verts = [];
  for (let k = 0; k < 4; k++) verts.push([r * Math.cos(k * Math.PI / 2), 0.5, r * Math.sin(k * Math.PI / 2)]);
  for (let k = 0; k < 4; k++) verts.push([r * Math.cos((k + 0.5) * Math.PI / 2), -0.5, r * Math.sin((k + 0.5) * Math.PI / 2)]);
  const faces = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4;
    faces.push(k, k1, 4 + k, 4 + k, 4 + k1, k1);
  }
  return orient(verts, faces);
})();

// Icosahedron (12 vertices): near and middle-distance clumps.
const ICO = (() => {
  const PHI = (1 + Math.sqrt(5)) / 2;
  const verts = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
    [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map((v) => { const l = Math.hypot(...v); return v.map((c) => c / l); });
  const faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  return orient(verts, faces);
})();

// --- Small vector helpers ----------------------------------------------------

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Unit direction at azimuth `az` and angle `polar` from the vertical. */
const dir = (az, polar) => [Math.sin(polar) * Math.cos(az), Math.cos(polar), Math.sin(polar) * Math.sin(az)];

const rng = (seed) => {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
};
const range = (rand, [a, b]) => a + (b - a) * rand();
const count = (rand, [a, b]) => a + Math.floor(rand() * (b - a + 1));

/** A random rotation matrix (rows), from three angles. */
function rotation(rand) {
  const [a, b, c] = [rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2];
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  return [
    [ca * cb, ca * sb * sc - sa * cc, ca * sb * cc + sa * sc],
    [sa * cb, sa * sb * sc + ca * cc, sa * sb * cc - ca * sc],
    [-sb, cb * sc, cb * cc],
  ];
}

/**
 * Exit distance of a ray from `o` along unit `d` out of the crown envelope,
 * an ellipsoid of horizontal semi-axis `a` and vertical `b` centred at
 * height `yc` on the stem axis; null if the ray misses it.
 */
function toEnvelope(o, d, env) {
  const oo = [o[0] / env.a, (o[1] - env.yc) / env.b, o[2] / env.a];
  const dd = [d[0] / env.a, d[1] / env.b, d[2] / env.a];
  const A = dot(dd, dd), B = 2 * dot(oo, dd), C = dot(oo, oo) - 1;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return null;
  const t = (-B + Math.sqrt(disc)) / (2 * A);
  return t > 0 ? t : null;
}

// --- Builder -----------------------------------------------------------------

class Builder {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.idx = [];
    this.frame = []; // what the shader draws there (FRAME)
    this.leaves = { pos: [], nor: [], col: [], idx: [], frame: [], from: [], weight: [] };
  }

  get count() { return this.pos.length / 3; }

  vertex(p, n, c, frame = null) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]);
    this.frame.push(...(frame ?? [n[0] * 0.5 + 0.5, n[1] * 0.5 + 0.5, n[2] * 0.5 + 0.5, FRAME.bark]));
  }

  /**
   * A card of the leaf maps (src/render/leaves.js, layer `layer`): from the
   * middle of its foot `o` along `axis` (its length in m), `side` across it.
   * It is not traced: each corner takes the light of the two nearest of the
   * vertices `base` .. `end`, the clump or stem it grows from, and as much as
   * its leaves let through (`through`) of that on the clump's other side.
   */
  card(o, axis, side, layer, color, n, base, end, crop = 1, through = V.leaf.through) {
    const L = this.leaves, at = L.pos.length / 3;
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const p = [0, 1, 2].map((k) => o[k] + side[k] * u + axis[k] * v), near = [[Infinity, base], [Infinity, base]], back = [Infinity, base];
      for (let i = base; i < end; i++) {
        const d = (this.pos[i * 3] - p[0]) ** 2 + (this.pos[i * 3 + 1] - p[1]) ** 2 + (this.pos[i * 3 + 2] - p[2]) ** 2;
        for (let k = 0; k < 2; k++) if (d < near[k][0]) { near.splice(k, 0, [d, i]); near.pop(); break; }
        const f = dot(n, [this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]]);
        if (f < back[0]) back.splice(0, 2, f, i);
      }
      const w = near.map(([d]) => 1 / (d + 0.003)), sum = (w[0] + w[1]) / (1 - through);
      L.pos.push(...p); L.nor.push(...n); L.col.push(...color);
      L.frame.push(u * 0.5 + 0.5, v * crop, (layer + 0.5) / 8, FRAME.card);
      L.from.push(near[0][1], near[1][1], back[1]); L.weight.push(w[0] / sum, w[1] / sum, through);
    }
    L.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /**
   * A tapered tube through points `pts` (radius `radii[k]` at each), with
   * `sides` sides and per-ring colours; `cap` closes the last ring with a
   * rounded tip. The ring frame is carried along the tube so it does not twist.
   */
  tube(pts, radii, sides, colors, cap = false) {
    const base = this.count;
    let u = null;
    pts.forEach((p, k) => {
      const t = norm(sub(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]));
      if (!u) u = norm(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      else u = norm(sub(u, mul(t, dot(u, t))));
      const v = cross(u, t);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const n = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
        this.vertex(add(p, mul(n, radii[k])), n, colors[k]);
      }
    });
    for (let k = 0; k < pts.length - 1; k++) {
      for (let j = 0; j < sides; j++) {
        const a = base + k * sides + j, b = base + k * sides + ((j + 1) % sides), c = a + sides, d = b + sides;
        this.idx.push(a, c, b, b, c, d);
      }
    }
    if (cap) {
      const last = pts.length - 1;
      const t = norm(sub(pts[last], pts[last - 1]));
      const top = this.count;
      this.vertex(add(pts[last], mul(t, radii[last] * 0.8)), t, colors[last]);
      const ring = base + last * sides;
      for (let j = 0; j < sides; j++) this.idx.push(ring + j, top, ring + ((j + 1) % sides));
    }
  }

  /**
   * A foliage clump: a mesh of the unit sphere, turned at random, its
   * vertices pushed in and out by up to `amp`, scaled to semi-axes `r` and
   * set at `c`. `hang` > 0 draws the lower half out into a narrowing curtain
   * of that length (drooping twigs). Normals blend the clump's own surface
   * with the direction from the crown's centre, so that a crown shades as
   * one body with lumps rather than as separate balls, and lean upwards, as
   * leaves face the sky on average.
   */
  clump(mesh, c, r, color, rand, centre, amp = 0.28, hang = 0) {
    const base = this.count;
    const R = rotation(rand);
    for (const v0 of mesh.verts) {
      let v = hang ? v0 : [dot(R[0], v0), dot(R[1], v0), dot(R[2], v0)];
      const f = 1 + amp * (rand() * 2 - 1);
      let p = [v[0] * r[0] * f, v[1] * r[1] * f, v[2] * r[2] * f];
      if (hang && v[1] < 0) {
        // Teardrop: the lower half stretched down and narrowed to a tip.
        const t = -v[1];
        p = [p[0] * (1 - 0.45 * t), -t * hang * f, p[2] * (1 - 0.45 * t)];
      }
      const ns = norm([v[0] / r[0], v[1] / r[1], v[2] / r[2]]);
      const pos = add(c, p);
      const nc = norm(sub(pos, centre));
      const n = norm([0.55 * ns[0] + 0.45 * nc[0], 0.55 * ns[1] + 0.45 * nc[1] + 0.2, 0.55 * ns[2] + 0.45 * nc[2]]);
      const shade = 0.94 + 0.12 * rand();
      this.vertex(pos, n, mul(color, shade), [n[0] * 0.5 + 0.5, n[1] * 0.5 + 0.5, n[2] * 0.5 + 0.5, FRAME.leaf]);
    }
    for (const f of mesh.faces) this.idx.push(base + f);
  }

  /**
   * Sprays of leaves on the clump just laid (its vertices from `base` on),
   * centred at `c` with semi-axes `r`: twigs that leave it outwards and up,
   * drooping by `K.droop`, or a hanging clump's strands of length `hang`.
   */
  sprays(c, r, color, rand, centre, K, base, hang = 0) {
    const end = this.count, out = norm(sub(c, centre)), S = K.size;
    if (hang) {
      for (let k = 0; k < 3; k++) {
        const a = rand() * Math.PI, o = [c[0] + (rand() - 0.5) * r[0] * 1.3, c[1] + (0.1 + 0.5 * rand()) * r[1], c[2] + (rand() - 0.5) * r[2] * 1.3];
        const w = S * 0.5 * (0.75 + 0.45 * rand()), l = hang * (0.75 + 0.4 * rand()) + r[1] * 0.4;
        this.card(o, [out[0] * 0.12 * l + (rand() - 0.5) * 0.12 * l, -l, out[2] * 0.12 * l + (rand() - 0.5) * 0.12 * l], [Math.cos(a) * w, 0, Math.sin(a) * w], K.layer, mul(color, 0.85 + 0.35 * rand()), norm(add(out, [0, 0.4, 0])), base, end, Math.min(1, l / (S * 2)));
      }
      return;
    }
    for (let k = 0; k < K.count; k++) {
      // Evenly about the clump, those that would grow into the crown turned out.
      let d = norm([rand() - 0.5, rand() - 0.4, rand() - 0.5]);
      if (dot(d, out) < -0.15) d = norm(add(d, mul(out, 0.9)));
      const f = 0.35 + 0.6 * rand(), o = [c[0] + d[0] * r[0] * f, c[1] + d[1] * r[1] * f, c[2] + d[2] * r[2] * f], l = S * (0.7 + 0.5 * rand());
      const t = norm([d[0] + (rand() - 0.5) * 1.3, d[1] - K.droop + (rand() - 0.5) * 0.9, d[2] + (rand() - 0.5) * 1.3]);
      const u = norm(cross(t, norm([rand() - 0.5, rand() - 0.5, rand() - 0.5])));
      this.card(o, mul(t, l), mul(u, l * 0.5), K.layer, mul(color, 0.85 + 0.35 * rand()), norm(add(d, [0, 0.3, 0])), base, end);
    }
  }
}

function tint(color, rand, amount = 0.12) {
  const l = 1 + amount * (rand() * 2 - 1);
  const h = 0.05 * (rand() * 2 - 1);
  return [color[0] * l * (1 + h), color[1] * l, color[2] * l * (1 - h)];
}

// --- Growth ------------------------------------------------------------------
//
// A grower returns, in the plant's own frame (origin on the ground at the
// stem, y up, metres for scale 1 times the plant's scale `s`):
//   wood: [{ pts, radii, sides, colors?, cap? }]   stems and limbs
//   leaves: [{ c, r: [rx, ry, rz], hang? }]        foliage clumps
//   centre: the crown's centre, for the clump normals.
// `det` is 2 near the town, 1 in the middle distance, 0 far away.

/** A limb from `o` along `d` to a fraction `reach` of the envelope, bent sideways by `bend`. */
function limb(rand, o, d, env, reach, bend = 0.1, fallback = 2) {
  const L = (toEnvelope(o, d, env) ?? fallback) * reach;
  const tip = add(o, mul(d, L));
  const side = norm(cross(d, [rand() - 0.5, 0, rand() - 0.5]));
  const mid = add(lerp(o, tip, 0.5), mul(side, (rand() - 0.5) * 2 * bend * L));
  return { pts: [o, mid, tip], L, d };
}

/** Points along a limb's polyline at fraction f (0 at its origin). */
function along(l, f) {
  return f < 0.5 ? lerp(l.pts[0], l.pts[1], f * 2) : lerp(l.pts[1], l.pts[2], (f - 0.5) * 2);
}

/** A trunk from below ground to `top`, kinked a little at mid-height. */
function trunk(rand, top, r0, r1, kink) {
  const mid = [top[0] * 0.45 + (rand() - 0.5) * kink, top[1] * 0.5, top[2] * 0.45 + (rand() - 0.5) * kink];
  return { pts: [[0, -0.5, 0], mid, top], radii: [r0, (r0 + r1) / 2, r1] };
}

/**
 * Willow (Salix humboldtiana): a short leaning trunk dividing into a few
 * steep limbs; a narrow crown of upright clumps along them, with curtains of
 * hanging twigs from the outer limbs.
 */
function growWillow(rand, s, det) {
  const f = F.willow;
  const H = f.height * s, W = f.width * s, Fk = f.fork * s * (0.85 + 0.3 * rand());
  const env = { a: W / 2, b: (H - Fk) / 2, yc: Fk + (H - Fk) / 2 };
  const leanA = rand() * Math.PI * 2, lean = (0.3 + 0.6 * rand()) * s;
  const fork = [Math.cos(leanA) * lean, Fk, Math.sin(leanA) * lean];
  const wood = [{ ...trunk(rand, fork, 0.24 * s, 0.17 * s, 0.3 * s), sides: det ? 5 : 3, cap: true }];
  const base = add(fork, [0, -0.35 * s, 0]); // limbs leave from inside the trunk
  const leaves = [];
  const n = count(rand, f.limbs);
  const phase = rand() * Math.PI * 2;
  const R = 0.95 * s;
  for (let k = 0; k < n; k++) {
    const az = phase + (k * 2 * Math.PI) / n + (rand() - 0.5) * 0.7;
    const l = limb(rand, base, dir(az, range(rand, [10, 28]) * deg), env, 0.88, 0.08);
    if (det === 0) {
      leaves.push({ c: along(l, 0.68), r: [R * 1.45, R * 2.3, R * 1.45] });
      continue;
    }
    wood.push({ pts: l.pts, radii: [0.12 * s, 0.08 * s, 0.03 * s], sides: det === 2 ? 4 : 3 });
    const out = norm([l.d[0], 0, l.d[2]]);
    const stops = det === 2 ? [0.42, 0.68, 0.95] : [0.55, 0.92];
    for (const t of stops) {
      const off = mul(norm([rand() - 0.5, 0, rand() - 0.5]), R * 0.35);
      leaves.push({ c: add(along(l, t), off), r: [R * (0.8 + 0.3 * rand()), R * (1.25 + 0.35 * rand()), R * (0.8 + 0.3 * rand())] });
    }
    // Hanging twigs from the outer half of the limb.
    const hangs = det === 2 ? 2 : 1;
    for (let h = 0; h < hangs; h++) {
      const t = 0.6 + 0.35 * rand();
      const top = add(add(along(l, t), mul(out, R * (0.6 + 0.3 * rand()))), [0, -R * 0.2, 0]);
      leaves.push({ c: top, r: [R * 0.45, R * 0.5, R * 0.45], hang: f.droop * s * (0.7 + 0.5 * rand()) });
    }
    // A secondary limb, near the town only.
    if (det === 2) {
      const o = along(l, 0.45 + 0.15 * rand());
      const d2 = norm(add(l.d, mul(out, 0.5)));
      const l2 = limb(rand, o, d2, env, 0.85, 0.1);
      wood.push({ pts: l2.pts, radii: [0.05 * s, 0.035 * s, 0.015 * s], sides: 3 });
      leaves.push({ c: along(l2, 0.9), r: [R * 0.8, R * 1.15, R * 0.8] });
    }
  }
  return { wood, leaves, centre: [fork[0], env.yc, fork[2]] };
}

/**
 * Alder (Alnus acuminata): a straight stem running up through a narrow,
 * open crown, its limbs leaving in tiers and ascending; in June only small
 * tufts of leaves at the limb ends, so that the limbs show.
 */
function growAlder(rand, s, det) {
  const f = F.alder;
  const H = f.height * s, W = f.width * s, Fk = f.fork * s * (0.85 + 0.3 * rand());
  const env = { a: W / 2, b: (H - Fk) * 0.5, yc: Fk + (H - Fk) * 0.5 };
  const top = [(rand() - 0.5) * 0.6 * s, H * 0.96, (rand() - 0.5) * 0.6 * s];
  const lead = { pts: [[0, -0.5, 0], [top[0] * 0.3 + (rand() - 0.5) * 0.2 * s, H * 0.4, top[2] * 0.3], [top[0] * 0.7, H * 0.72, top[2] * 0.7], top],
    radii: [0.24 * s, 0.17 * s, 0.1 * s, 0.03 * s] };
  const stem = (y) => { const t = y / H; return t < 0.72 ? lerp(lead.pts[1], lead.pts[2], (t - 0.4) / 0.32) : lerp(lead.pts[2], top, (t - 0.72) / 0.24); };
  const R = 0.95 * s;
  const leaves = [];
  if (det === 0) {
    const wood = [{ pts: [lead.pts[0], lead.pts[1], lead.pts[2]], radii: lead.radii.slice(0, 3), sides: 3 }];
    for (const [t, k] of [[0.3, 0.95], [0.58, 0.85], [0.85, 0.6]]) {
      const y = Fk + (H - Fk) * t;
      const off = mul(norm([rand() - 0.5, 0, rand() - 0.5]), W * 0.12);
      leaves.push({ c: add(stem(y), off), r: [W * 0.42 * k, (H - Fk) * 0.22, W * 0.42 * k] });
    }
    return { wood, leaves, centre: [0, env.yc, 0] };
  }
  const wood = [{ ...lead, sides: det === 2 ? 5 : 4 }];
  const [tiers, per] = det === 2 ? f.limbs : [f.limbs[0] - 2, f.limbs[1]];
  let az = rand() * Math.PI * 2;
  for (let i = 0; i < tiers; i++) {
    const y = Fk + 0.5 * s + (H * 0.82 - Fk - 0.5 * s) * (i / Math.max(1, tiers - 1)) + (rand() - 0.5) * 0.5 * s;
    const polar = (58 - 20 * (i / Math.max(1, tiers - 1))) * deg;
    for (let k = 0; k < per; k++) {
      az += 2.4 + (rand() - 0.5) * 0.5; // golden angle, so tiers do not stack
      const o = stem(y);
      const l = limb(rand, o, dir(az, polar + (rand() - 0.5) * 12 * deg), env, 0.92, 0.12);
      wood.push({ pts: l.pts, radii: [0.07 * s, 0.045 * s, 0.015 * s], sides: 3 });
      leaves.push({ c: along(l, 0.92), r: [R * (0.9 + 0.3 * rand()), R * (0.75 + 0.2 * rand()), R * (0.9 + 0.3 * rand())] });
      // Tufts along the outer half; a gap left here and there.
      if (rand() < 0.8) leaves.push({ c: add(along(l, 0.62), [0, R * 0.35, 0]), r: [R * 0.85, R * 0.75, R * 0.85] });
      if (det === 2 && rand() < 0.45) leaves.push({ c: add(along(l, 0.36), [0, R * 0.4, 0]), r: [R * 0.7, R * 0.65, R * 0.7] });
    }
  }
  leaves.push({ c: add(top, [0, -R * 0.6, 0]), r: [R * 0.9, R * 1.3, R * 0.9] });
  return { wood, leaves, centre: [0, env.yc, 0], yellow: 0.3 };
}

/**
 * Molle (Schinus molle): a short thick trunk dividing low into spreading
 * limbs under a broad, rounded crown; pendulous branchlets hang round its
 * edge towards the ground.
 */
function growMolle(rand, s, det) {
  const f = F.molle;
  const H = f.height * s, W = f.width * s, Fk = f.fork * s * (0.8 + 0.4 * rand());
  const env = { a: W / 2, b: (H - Fk) / 2, yc: Fk + (H - Fk) / 2 };
  const leanA = rand() * Math.PI * 2, lean = (0.2 + 0.6 * rand()) * s;
  const fork = [Math.cos(leanA) * lean, Fk, Math.sin(leanA) * lean];
  const wood = [{ ...trunk(rand, fork, 0.36 * s, 0.3 * s, 0.25 * s), sides: det ? 5 : 3, cap: true }];
  const base = add(fork, [0, -0.4 * s, 0]);
  const leaves = [];
  const n = count(rand, f.limbs);
  const phase = rand() * Math.PI * 2;
  const R = 1.15 * s;
  for (let k = 0; k < n; k++) {
    const az = phase + (k * 2 * Math.PI) / n + (rand() - 0.5) * 0.6;
    const l = limb(rand, base, dir(az, range(rand, [40, 62]) * deg), env, 0.8, 0.1);
    const out = norm([l.d[0], 0, l.d[2]]);
    if (det === 0) {
      leaves.push({ c: add(along(l, 0.85), [0, -R * 0.4, 0]), r: [R * 1.7, R * 1.7, R * 1.7] });
      continue;
    }
    // Limbs arch: the middle point lifted.
    l.pts[1] = add(l.pts[1], [0, l.L * 0.1, 0]);
    wood.push({ pts: l.pts, radii: [0.17 * s, 0.11 * s, 0.05 * s], sides: det === 2 ? 4 : 3 });
    const stops = det === 2 ? [0.6, 1.0] : [0.9];
    for (const t of stops) {
      const off = mul(norm([rand() - 0.5, 0.3, rand() - 0.5]), R * 0.4);
      const k1 = det === 2 ? 1 : 1.25;
      leaves.push({ c: add(along(l, t), off), r: [R * k1 * (0.9 + 0.3 * rand()), R * k1 * (0.7 + 0.15 * rand()), R * k1 * (0.9 + 0.3 * rand())] });
    }
    const hangs = det === 2 ? 3 : 1;
    for (let h = 0; h < hangs; h++) {
      const side = (h - (hangs - 1) / 2) * 0.55 + (rand() - 0.5) * 0.3;
      const o2 = norm(add(out, mul([-out[2], 0, out[0]], side)));
      const top = add(add(along(l, 0.85 + 0.15 * rand()), mul(o2, R * (0.5 + 0.4 * rand()))), [0, -R * 0.15, 0]);
      leaves.push({ c: top, r: [R * 0.5, R * 0.4, R * 0.5], hang: f.droop * s * (0.6 + 0.5 * rand()) });
    }
    if (det === 2) {
      const o = along(l, 0.4 + 0.2 * rand());
      const d2 = norm(add(add(l.d, mul([-out[2], 0, out[0]], rand() < 0.5 ? 0.7 : -0.7)), [0, 0.2, 0]));
      const l2 = limb(rand, o, d2, env, 0.78, 0.1);
      wood.push({ pts: l2.pts, radii: [0.07 * s, 0.05 * s, 0.02 * s], sides: 3 });
      leaves.push({ c: along(l2, 1), r: [R * 0.85, R * 0.6, R * 0.85] });
      const top = add(along(l2, 1), mul(norm([l2.d[0], 0, l2.d[2]]), R * 0.5));
      leaves.push({ c: top, r: [R * 0.45, R * 0.4, R * 0.45], hang: f.droop * s * (0.6 + 0.4 * rand()) });
    }
  }
  // The crown's top, on a leader that rises from the fork.
  const top = [fork[0] + (rand() - 0.5) * R, H - R * 1.1, fork[2] + (rand() - 0.5) * R];
  if (det) wood.push({ pts: [base, lerp(base, top, 0.5), top], radii: [0.14 * s, 0.09 * s, 0.04 * s], sides: 3 });
  leaves.push({ c: top, r: [R * 1.25, R * 0.8, R * 1.25] });
  return { wood, leaves, centre: [fork[0], env.yc, fork[2]] };
}

/**
 * Kiswar (Buddleja): several stems from the base, ascending, with a dense,
 * rounded but lumpy crown.
 */
function growKiswar(rand, s, det) {
  const f = F.kiswar;
  const H = f.height * s, W = f.width * s;
  const env = { a: W / 2, b: H * 0.4, yc: H * 0.6 };
  const wood = [], leaves = [];
  const n = count(rand, f.stems);
  const phase = rand() * Math.PI * 2;
  const R = 0.75 * s;
  for (let k = 0; k < n; k++) {
    const az = phase + (k * 2 * Math.PI) / n + (rand() - 0.5) * 0.8;
    const o = [Math.cos(az) * 0.12 * s, -0.3, Math.sin(az) * 0.12 * s];
    const l = limb(rand, o, dir(az, range(rand, [8, 32]) * deg), env, 0.8, 0.12);
    if (det === 0) {
      if (k < 3) leaves.push({ c: along(l, 0.85), r: [R * 1.35, R * 1.2, R * 1.35] });
      continue;
    }
    wood.push({ pts: l.pts, radii: [0.08 * s, 0.05 * s, 0.025 * s], sides: 3 });
    leaves.push({ c: along(l, 0.95), r: [R * (0.9 + 0.3 * rand()), R * (0.8 + 0.2 * rand()), R * (0.9 + 0.3 * rand())] });
    for (const t of det === 2 ? [0.68, 0.45] : k % 2 === 0 ? [0.62] : []) {
      const off = mul(norm([rand() - 0.5, 0, rand() - 0.5]), R * 0.7);
      leaves.push({ c: add(along(l, t), off), r: [R * 0.8, R * 0.72, R * 0.8] });
    }
  }
  if (det === 0) leaves.push({ c: [0, H * 0.45, 0], r: [W * 0.3, H * 0.25, W * 0.3] });
  return { wood, leaves, centre: [0, env.yc, 0] };
}

/**
 * Chachacomo (Escallonia): a short twisted trunk branching low into
 * spreading limbs, with flat-topped tufts at their ends: a tiered crown.
 */
function growChachacomo(rand, s, det) {
  const f = F.chachacomo;
  const H = f.height * s, W = f.width * s, Fk = f.fork * s * (0.8 + 0.4 * rand());
  const env = { a: W / 2, b: (H - Fk) / 2, yc: Fk + (H - Fk) / 2 };
  const fork = [(rand() - 0.5) * 0.5 * s, Fk, (rand() - 0.5) * 0.5 * s];
  const wood = [{ ...trunk(rand, fork, 0.15 * s, 0.11 * s, 0.3 * s), sides: det ? 4 : 3, cap: true }];
  const base = add(fork, [0, -0.25 * s, 0]);
  const leaves = [];
  const n = count(rand, f.limbs);
  const phase = rand() * Math.PI * 2;
  const R = 0.95 * s;
  for (let k = 0; k < n; k++) {
    const az = phase + (k * 2 * Math.PI) / n + (rand() - 0.5) * 0.8;
    const l = limb(rand, base, dir(az, range(rand, [28, 50]) * deg), env, 0.85, 0.2);
    if (det === 0) {
      leaves.push({ c: along(l, 0.9), r: [R * 1.3, R * 0.75, R * 1.3] });
      continue;
    }
    wood.push({ pts: l.pts, radii: [0.08 * s, 0.05 * s, 0.025 * s], sides: 3 });
    leaves.push({ c: add(along(l, 1), [0, R * 0.15, 0]), r: [R * (1 + 0.3 * rand()), R * (0.62 + 0.12 * rand()), R * (1 + 0.3 * rand())] });
    leaves.push({ c: add(along(l, 0.6), [0, R * 0.3, 0]), r: [R * 0.85, R * 0.6, R * 0.85] });
    if (det === 2) {
      // A lower tier: a side branch with its own flat-topped tuft.
      const out = norm([l.d[0], 0, l.d[2]]);
      const o = along(l, 0.45);
      const d2 = norm(add(add(out, mul([-out[2], 0, out[0]], rand() < 0.5 ? 0.8 : -0.8)), [0, 0.5, 0]));
      const l2 = limb(rand, o, d2, env, 0.8, 0.15);
      wood.push({ pts: l2.pts, radii: [0.04 * s, 0.03 * s, 0.015 * s], sides: 3 });
      leaves.push({ c: along(l2, 1), r: [R * 0.9, R * 0.58, R * 0.9] });
    }
  }
  if (det) {
    const top = [fork[0], H - R * 0.5, fork[2]];
    wood.push({ pts: [base, add(lerp(base, top, 0.5), [(rand() - 0.5) * 0.4 * s, 0, (rand() - 0.5) * 0.4 * s]), top], radii: [0.07 * s, 0.045 * s, 0.02 * s], sides: 3 });
    leaves.push({ c: top, r: [R * 1.1, R * 0.65, R * 1.1] });
  }
  return { wood, leaves, centre: [fork[0], env.yc, fork[2]] };
}

/**
 * Polylepis: twisted, leaning stems from the base with dark red, peeling
 * bark; the leaves cluster at the twig tips, so the crown is a scatter of
 * tufts with the stems showing between them.
 */
function growPolylepis(rand, s, det) {
  const f = F.polylepis;
  const H = f.height * s, W = f.width * s;
  const env = { a: W / 2, b: H * 0.42, yc: H * 0.58 };
  const wood = [], leaves = [];
  const n = det === 0 ? 1 : count(rand, f.stems);
  const phase = rand() * Math.PI * 2;
  const R = 0.7 * s;
  const bark = () => (rand() < 0.35 ? V.bark.peel : V.bark.polylepis);
  for (let k = 0; k < n; k++) {
    const az = phase + (k * 2 * Math.PI) / n + (rand() - 0.5) * 0.8;
    const o = [Math.cos(az) * 0.15 * s, -0.4, Math.sin(az) * 0.15 * s];
    const d = dir(az, (det === 0 ? 10 : range(rand, [15, 40])) * deg);
    const L = (toEnvelope(o, d, env) ?? 3) * 0.82;
    // Tortuous: four points, each pushed sideways.
    const pts = [o];
    for (const t of [0.35, 0.68, 1]) {
      const q = add(o, mul(d, L * t));
      pts.push(t < 1 ? add(q, [(rand() - 0.5) * 0.6 * s, 0, (rand() - 0.5) * 0.6 * s]) : q);
    }
    const r0 = 0.12 * s;
    if (det === 0) {
      wood.push({ pts: pts.slice(0, 3), radii: [r0, r0 * 0.7, r0 * 0.5], sides: 3, colors: [bark(), bark(), bark()] });
      leaves.push({ c: pts[3], r: [W * 0.38, H * 0.2, W * 0.38] });
      leaves.push({ c: add(pts[2], [W * 0.2, 0, -W * 0.1]), r: [W * 0.25, H * 0.15, W * 0.25] });
      leaves.push({ c: add(pts[2], [-W * 0.2, -H * 0.05, W * 0.12]), r: [W * 0.24, H * 0.14, W * 0.24] });
      continue;
    }
    wood.push({ pts, radii: [r0, r0 * 0.75, r0 * 0.5, r0 * 0.25], sides: det === 2 ? 4 : 3, colors: pts.map(bark) });
    leaves.push({ c: pts[3], r: [R * (1 + 0.3 * rand()), R * (0.7 + 0.15 * rand()), R * (1 + 0.3 * rand())] });
    leaves.push({ c: add(pts[2], mul(norm([rand() - 0.5, 0.4, rand() - 0.5]), R * 0.8)), r: [R * 0.85, R * 0.65, R * 0.85] });
    const branches = det === 2 ? 3 : 1;
    for (let b = 0; b < branches; b++) {
      const from = lerp(pts[1], pts[2], 0.3 + 0.6 * rand());
      const side = az + (b % 2 ? 1.4 : -1.4) + (rand() - 0.5) * 0.8;
      const d2 = norm(add(d, [Math.cos(side) * 0.9, 0.25, Math.sin(side) * 0.9]));
      const l2 = limb(rand, from, d2, env, 0.88, 0.25);
      wood.push({ pts: l2.pts, radii: [r0 * 0.4, r0 * 0.3, r0 * 0.12], sides: 3, colors: l2.pts.map(bark) });
      leaves.push({ c: along(l2, 1), r: [R * (0.8 + 0.3 * rand()), R * (0.62 + 0.15 * rand()), R * (0.8 + 0.3 * rand())] });
    }
  }
  return { wood, leaves, centre: [0, env.yc, 0] };
}

/** Scrub: two to four low, uneven mounds. */
function growShrub(rand, s, det) {
  const f = F.shrub;
  const H = f.height * s, W = f.width * s;
  const leaves = [];
  const n = det === 2 ? 3 + Math.floor(rand() * 2) : det === 1 ? 2 + (rand() < 0.5 ? 1 : 0) : 1;
  const phase = rand() * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const a = phase + (k * 2 * Math.PI) / n + (rand() - 0.5);
    const d = (k === 0 ? 0.1 : 0.25 + 0.15 * rand()) * W;
    const rx = W * (k === 0 ? 0.3 : 0.22 + 0.06 * rand()) * (n === 1 ? 1.4 : n === 2 ? 1.15 : 1);
    const ry = H * (k === 0 ? 0.55 : 0.35 + 0.15 * rand());
    leaves.push({ c: [Math.cos(a) * d, ry * 0.32, Math.sin(a) * d], r: [rx, ry, rx * (0.8 + 0.3 * rand())] });
  }
  return { wood: [], leaves, centre: [0, 0, 0] };
}

const GROW = { willow: growWillow, alder: growAlder, molle: growMolle, polylepis: growPolylepis, shrub: growShrub };

/**
 * Columnar cactus: a stem of seven or eight ribs, rounded at its tip, from
 * which arms leave low down and curve up beside it; cushions of spines stand
 * along the ribs (cards of the leaf maps, near by).
 */
function addCactus(b, p, rand, det, place) {
  const color = tint(V.foliage.cactus, rand), old = V.foliage.cactusFoot, C = F.cactus;
  const [h0, h1] = C.height;
  const h = (h0 + (h1 - h0) * rand()) * p.scale, r = C.girth / 2 * (0.85 + 0.3 * rand()) * Math.sqrt(p.scale);
  const ribs = det === 2 ? count(rand, C.ribs) : 0, sides = det === 2 ? ribs * 2 : det === 1 ? 6 : 4;
  const stem = (path, r0, foot) => {
    // Points along it, closer where it bends and at the tip.
    const L = path.slice(1).reduce((s, q, i) => s + Math.hypot(...sub(q, path[i])), 0), n = det === 2 ? Math.max(4, Math.round(L / 0.4)) : 2, at = (t) => {
      const k = Math.min(path.length - 2, Math.floor(t * (path.length - 1))), f = t * (path.length - 1) - k, q = (i) => path[Math.max(0, Math.min(path.length - 1, i))];
      return [0, 1, 2].map((a) => { const [x0, x1, x2, x3] = [q(k - 1)[a], q(k)[a], q(k + 1)[a], q(k + 2)[a]]; return x1 + 0.5 * f * (x2 - x0 + f * (2 * x0 - 5 * x1 + 4 * x2 - x3 + f * (3 * (x1 - x2) + x3 - x0))); });
    };
    const rings = [];
    // Growth of one year after another: the stem swells and narrows a little.
    for (let i = 0; i <= n; i++) { const t = (i / n) * (1 - 1.05 * r0 / L); rings.push({ p: at(t), r: r0 * (i === 0 && foot ? 0.92 : 1) * (det === 2 ? 0.95 + 0.1 * rand() : 1) * (1 - 0.08 * t), y: t * L }); }
    if (det === 2) for (const [t, k] of [[0.42, 0.88], [0.78, 0.6]]) { const e = rings[n]; rings.push({ p: lerp(e.p, at(1), t), r: e.r * k, y: L }); }
    const base = b.count, D = rings.map((q, i) => norm(sub((rings[i + 1] ?? { p: at(1) }).p, (rings[i - 1] ?? q).p)));
    let u = norm(cross(D[0], Math.abs(D[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const crest = [];
    rings.forEach((q, i) => {
      u = norm(sub(u, mul(D[i], dot(u, D[i]))));
      const v = cross(u, D[i]), shade = foot ? Math.min(1, 0.25 + q.y / (0.35 * L)) : 1, c0 = [0, 1, 2].map((k) => old[k] + (color[k] - old[k]) * shade);
      crest.push([]);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2, top = !ribs || j % 2 === 0, m = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), w = q.r * (top ? 1 : 1 - C.groove);
        const at_ = place(add(q.p, mul(m, w))), foot_ = place(q.p), n = norm(sub(at_, foot_));
        b.vertex(at_, n, mul(c0, top ? 1.08 : 0.8), [top ? 1 : 0, Math.min(1, q.y / 8), 0, FRAME.cactus]);
        crest[i].push({ p: at_, n });
      }
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < sides; j++) { const a = base + i * sides + j, d = base + i * sides + ((j + 1) % sides); b.idx.push(a, a + sides, d, d, a + sides, d + sides); }
    const tip = b.count, e = base + (rings.length - 1) * sides;
    b.vertex(place(at(1)), norm(sub(place(at(1)), place(rings[n].p))), mul(color, 1.15), [0.6, Math.min(1, L / 8), 0, FRAME.cactus]);
    for (let j = 0; j < sides; j++) b.idx.push(e + j, tip, e + ((j + 1) % sides));
    if (!ribs) return;
    const W = C.spine, layer = SPRAY.cactus.layer, tone = V.foliage.spine;
    for (let j = 0; j < sides; j += 2) for (let i = 0; i < n; i++) {
      const A = crest[i][j], B = crest[i + 1][j], axis = sub(B.p, A.p), side = norm(cross(axis, A.n));
      // Two strips a rib, leaning to its two sides, so that the cushions are seen from all round.
      for (const k of [-1, 1]) { const w = norm(add(mul(side, k), mul(A.n, 0.9))); b.card(add(A.p, mul(w, W * 0.42)), axis, mul(w, W / 2), layer, tone, A.n, base + i * sides, base + (i + 2) * sides, Math.min(1, Math.hypot(...axis) / 0.5), 0); }
    }
  };
  const lean = [(rand() - 0.5) * 0.12 * h, (rand() - 0.5) * 0.12 * h];
  stem([[0, -0.15, 0], [lean[0] * 0.4, h * 0.5, lean[1] * 0.4], [lean[0], h, lean[1]]], r, true);
  const arms = Math.min(det ? C.arms[1] : 1, C.arms[0] + Math.floor(rand() ** 1.3 * (C.arms[1] - C.arms[0] + 1)));
  const phase = rand() * Math.PI * 2;
  for (let k = 0; k < arms; k++) {
    const a = phase + (k * 2 * Math.PI) / arms + (rand() - 0.5) * 0.8;
    const out = [Math.cos(a), 0, Math.sin(a)], y0 = h * (0.08 + 0.32 * rand()), reach = r * 2.6 + 0.25 * rand();
    const top = Math.max(y0 + 0.6, h * (0.5 + 0.42 * rand())), start = [lean[0] * y0 / h, y0, lean[1] * y0 / h], q = (x, y) => [start[0] + out[0] * x, y, start[2] + out[2] * x];
    stem([start, q(reach * 0.75, y0 + 0.1), q(reach, y0 + 0.42), q(reach * 1.04, (y0 + 0.42 + top) / 2), q(reach * 1.08, top)], r * (0.78 + 0.15 * rand()), false);
  }
}

function addPlant(b, p, det) {
  const rand = rng(p.seed);
  const theta = rand() * Math.PI * 2;
  const c = Math.cos(theta), sn = Math.sin(theta);
  const place = (q) => [p.x + q[0] * c - q[2] * sn, p.y + q[1], p.z + q[0] * sn + q[2] * c];
  if (p.species === 'cactus') { addCactus(b, p, rand, det, place); return; }
  // Kiswar and chachacomo share a placement: half take each form.
  const chacha = p.species === 'kiswar' && !p.plain && rand() < 0.5;
  const grow = p.species === 'kiswar' ? (chacha ? growChachacomo : growKiswar) : GROW[p.species];
  const tree = grow(rand, p.scale, det);
  // Other layers grow a plant in their own colours (`foliage`, `bark`).
  const leaf = tint(p.foliage ?? V.foliage[p.species], rand);
  const bark = tint(p.bark ?? V.bark[p.species] ?? V.bark.default, rand, 0.08);
  for (const w of tree.wood) b.tube(w.pts.map(place), w.radii, w.sides, w.colors ?? w.pts.map(() => bark), w.cap);
  const centre = place(tree.centre);
  const mesh = det === 0 ? ANTI : ICO, spray = p.plain ? null : SPRAY[chacha ? 'chachacomo' : p.species];
  for (const l of tree.leaves) {
    // Alder: some tufts yellowed, as its leaves turn in the dry season (choice).
    let color = leaf;
    if (tree.yellow && rand() < tree.yellow) color = [leaf[0] * 1.15, leaf[1] * 1.06, leaf[2] * 0.85];
    // Far away, and for hanging twigs and scrub in the middle distance, each
    // anchor is one clump. Semi-axes stay horizontal and vertical.
    if (det === 0 || (det === 1 && (l.hang || p.species === 'shrub'))) {
      b.clump(mesh, place(l.c), l.r, color, rand, centre, l.hang ? 0.18 : 0.3, l.hang ?? 0);
      continue;
    }
    // Near the town each anchor is drawn as a spray of smaller clumps:
    // strands for hanging twigs, else sub-clumps towards its outside and top,
    // which break its outline into leafy lumps with gaps between them.
    if (l.hang) {
      const n = 3;
      for (let k = 0; k < n; k++) {
        const off = [(rand() - 0.5) * 2 * l.r[0], (rand() - 0.5) * l.r[1], (rand() - 0.5) * 2 * l.r[2]];
        const w = l.r[0] * (0.55 + 0.2 * rand());
        const at = place(add(l.c, off)), r = [w * 0.58, l.r[1] * 0.7, w * 0.58], from = b.count, long = l.hang * (0.7 + 0.45 * rand());
        // (The clump behind the hanging leaves is shorter than they are.)
        b.clump(ICO, at, r, mul(color, 0.95 + 0.1 * rand()), rand, centre, 0.1, long * 0.6);
        if (spray) b.sprays(at, r, color, rand, centre, spray, from, long);
      }
      continue;
    }
    const rm = Math.cbrt(l.r[0] * l.r[1] * l.r[2]);
    if (det === 1) {
      // Middle distance: two or three overlapping clumps per anchor, enough
      // to break the outline at a few pixels a metre.
      const n = rm > 0.9 * p.scale ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const u = norm([rand() - 0.5, rand() - 0.3, rand() - 0.5]);
        const q = add(l.c, [u[0] * l.r[0] * 0.45, u[1] * l.r[1] * 0.45, u[2] * l.r[2] * 0.45]);
        b.clump(ICO, place(q), mul(l.r, n === 3 ? 0.62 : 0.72), mul(color, 0.95 + 0.1 * rand()), rand, centre, 0.25);
      }
      continue;
    }
    const n = rm > 0.9 * p.scale ? 7 : rm > 0.6 * p.scale ? 5 : 4;
    const outward = norm(sub(l.c, tree.centre));
    for (let k = 0; k < n; k++) {
      const u = norm(add([rand() - 0.5, rand() - 0.5 + 0.25, rand() - 0.5], mul(outward, 0.35)));
      const t = 0.35 + 0.4 * rand();
      const q = add(l.c, [u[0] * l.r[0] * t, u[1] * l.r[1] * t, u[2] * l.r[2] * t]);
      const k1 = 0.42 + 0.14 * rand();
      const at = place(q), r = mul(l.r, k1 * 0.72), from = b.count;
      b.clump(ICO, at, r, mul(color, 0.94 + 0.12 * rand()), rand, centre, 0.22);
      if (spray) b.sprays(at, r, color, rand, centre, spray, from);
    }
  }
}

/** Detail level of a plant: 2 near the town, 1 in the middle distance, 0 far. */
export function detailAt(x, z) {
  const d = Math.hypot(x, z);
  return d < V.detail.near ? 2 : d < V.detail.far ? 1 : 0;
}

/** The plants' geometry, as a Builder (pos, nor, col, idx arrays); `detail` gives each plant's level. */
export function buildPlants(plants, detail = (p) => detailAt(p.x, p.z)) {
  const b = new Builder();
  for (const p of plants) addPlant(b, p, detail(p));
  return b;
}

/** The leaf sprays of a builder as a part that takes its light from the part `part` of the same builder (tools/bake.mjs, copyLight); null without any. */
export function leavesPart(b, part, set, more) {
  const L = b.leaves;
  if (!L.idx.length) return null;
  const geometry = set(L);
  return { ...more, geometry, albedo: new Float32Array(L.col), frame: Float32Array.from(L.frame), surface: 'foliage', collide: false, footprint: 0, thin: true, minor: true, tile: 40, lod: null, block: undefined, step: [0.004, 0.004, 0.004],
    copyLight: { part, index: Uint32Array.from(L.from), weight: Float32Array.from(L.weight) }, extras: { until: LEAVES_SEEN } };
}

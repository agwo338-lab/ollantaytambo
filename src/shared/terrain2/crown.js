// The crowns of terrain v2's trees, one layout per form (FORMS), shared by
// the viewer, which builds the tree's meshes from it
// (src/terrain2/vegetation/tree.js) and lights each tree by the crowns of
// its neighbours (src/terrain2/vegetation/worker.js), and the bake, which
// draws the same crowns' shadows into the sun field
// (tools/bake/terrain2/crowns.mjs). Pure: no three.js, nothing downloaded.
//
// - layout(form): the clumps of foliage and the wood, in the model's frame
//   (metres, base at the origin, y up, H0 to the crown's top, W0 wide);
// - densityGrid(clumps): the crown's leaf volume on a voxel grid, 1 inside a
//   clump;
// - crownEnvelope(form): the ellipsoid with the leaf volume's centre and
//   second moments, and the share of it the clumps fill. Light passing
//   through crowns (their shadows on the ground, a tree shaded by its
//   neighbours) goes through this envelope with the envelope's mean
//   extinction, so the clumps themselves take extinction / fill;
// - crownOf(tree, foot): an instance's envelope in the site's frame
//   (scaled, turned and leant as the viewer draws the tree);
// - chordLength: the length of a ray inside an envelope.

export const H0 = 16, W0 = 7;
/**
 * The forms, by index: two trees of the canopy, the emergent, the tree fern,
 * the bamboo. A placed tree carries its form in the whole part of its tint
 * (forest.js). Every model fills the same frame (H0 × W0) and is scaled to
 * its own height and width.
 */
export const FORM = { CANOPY: 0, CANOPY2: 1, EMERGENT: 2, FERN: 3, BAMBOO: 4 };
export const FORMS = ['canopy', 'canopy 2', 'emergent', 'tree fern', 'bamboo'];
export const formOf = (tint) => Math.min(FORMS.length - 1, Math.floor(tint));
/** The lean of a tree at most, as a shear of x by y in its own frame (the viewer's shader takes the same). */
export const LEAN_MAX = 0.12;
/** The two points of a crown's axis whose sun rays the viewer follows through the neighbouring crowns: centre ± this share of its vertical semi-axis. */
export const CROWN_AXIS = 0.5;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A form's layout, from its own seed: clumps { c: [x, y, z], r, kind } (0
 * foliage, 1 epiphytes) and the wood as tubes ([{ p, r }]). The trunk forks
 * at about 40 % of the height into three splayed limbs; each ends in a
 * flattened cluster of clumps, with a smaller one half way along; a small
 * cluster stands over the fork, two lower branches carry a clump or two,
 * and epiphytes (bromeliads, moss) sit on the trunk and limbs. The crown is
 * broad, shallow-topped and open between its clusters.
 */
export function layout(form = 0) {
  return form === FORM.EMERGENT ? emergent(31) : form === FORM.FERN ? treeFern(5) : form === FORM.BAMBOO ? bamboo(9) : form === FORM.CANOPY2 ? roundTree(23) : canopyTree(7);
}

const about = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];

/** The second canopy tree: a leaning bole that forks low into five steep limbs, a deeper, rounder crown down to a third of its height. */
function roundTree(seed) {
  const rand = mulberry32(seed), fork = 0.27 * H0, R = W0 / 2, clumps = [], wood = [];
  const trunk = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5; trunk.push({ p: [0.9 * t * t - 0.3 * Math.sin(4 * t), -1.2 + (fork + 1.2) * t, 0.5 * Math.sin(3 * t)], r: i === 0 ? 0.42 : 0.27 - 0.022 * i }); }
  wood.push(trunk);
  const top = trunk[5].p, a0 = rand() * 6.28;
  for (let l = 0; l < 5; l++) {
    const a = a0 + (l / 5) * 6.2832 + (rand() - 0.5) * 0.8, [x, z] = about(a, R * (0.45 + 0.3 * rand())), h = H0 * (0.62 + 0.22 * rand());
    const mid = [top[0] + 0.55 * x, fork + 0.5 * (h - fork), top[2] + 0.55 * z], end = [top[0] * 0.5 + x, h, top[2] * 0.5 + z];
    wood.push([{ p: top, r: 0.13 }, { p: mid, r: 0.09 }, { p: end, r: 0.04 }]);
    for (let k = 0; k < 5; k++) { const [u, w] = about(rand() * 6.28, 1.5 * Math.sqrt(rand())); clumps.push({ c: [end[0] + u, end[1] + (rand() - 0.35) * 2.2, end[2] + w], r: 0.8 + 0.55 * rand(), kind: 0 }); }
    for (let k = 0; k < 2; k++) { const [u, w] = about(a + (rand() - 0.5) * 1.6, 1 + 0.8 * rand()); clumps.push({ c: [mid[0] + u, mid[1] + (rand() - 0.6) * 1.6, mid[2] + w], r: 0.6 + 0.45 * rand(), kind: 0 }); }
  }
  for (let k = 0; k < 4; k++) { const [u, w] = about(rand() * 6.28, 1.1 * rand()); clumps.push({ c: [u, H0 * (0.88 + 0.05 * rand()), w], r: 0.9 + 0.35 * rand(), kind: 0 }); }
  for (let k = 0; k < 4; k++) { const p = trunk[2 + (k % 4)].p, [u, w] = about(rand() * 6.28, 0.3); clumps.push({ c: [p[0] + u, p[1] + rand(), p[2] + w], r: 0.25 + 0.2 * rand(), kind: 1 }); }
  return { clumps, wood, rand };
}

/** The emergent: a straight bole bare to two thirds of its height and a wide, thin, layered umbrella on spreading limbs, hung with epiphytes. */
function emergent(seed) {
  const rand = mulberry32(seed), fork = 0.6 * H0, R = W0 / 2, clumps = [], wood = [];
  const trunk = [];
  for (let i = 0; i <= 7; i++) { const t = i / 7; trunk.push({ p: [0.25 * Math.sin(3 * t), -1.2 + (fork + 1.2) * t, 0.2 * Math.sin(4 * t + 1)], r: i === 0 ? 0.36 : i === 1 ? 0.2 : 0.17 - 0.009 * i }); }
  wood.push(trunk);
  const top = trunk[7].p, a0 = rand() * 6.28;
  for (let l = 0; l < 6; l++) {
    const a = a0 + (l / 6) * 6.2832 + (rand() - 0.5) * 0.6, reach = R * (0.6 + 0.35 * rand()), [x, z] = about(a, reach), h = H0 * (0.78 + 0.14 * rand());
    const mid = [top[0] + 0.5 * x, fork + 0.62 * (h - fork), top[2] + 0.5 * z], end = [top[0] + x, h, top[2] + z];
    wood.push([{ p: top, r: 0.11 }, { p: mid, r: 0.075 }, { p: end, r: 0.035 }]);
    for (let k = 0; k < 4; k++) { const [u, w] = about(rand() * 6.28, 1.35 * Math.sqrt(rand())); clumps.push({ c: [end[0] + u, end[1] + 0.35 + (rand() - 0.5) * 0.9, end[2] + w], r: 0.6 + 0.45 * rand(), kind: 0 }); }
    if (rand() < 0.7) clumps.push({ c: [mid[0], mid[1] + 0.5, mid[2]], r: 0.45 + 0.2 * rand(), kind: 0 });
    for (let k = 0; k < 2; k++) { const t = 0.35 + 0.5 * rand(); clumps.push({ c: [top[0] + t * x, fork + 0.8 * t * (h - fork) + 0.2, top[2] + t * z], r: 0.2 + 0.12 * rand(), kind: 1 }); }
  }
  for (let k = 0; k < 4; k++) { const [u, w] = about(rand() * 6.28, 1.4 * rand()); clumps.push({ c: [u, H0 * (0.93 + 0.03 * rand()), w], r: 0.7 + 0.3 * rand(), kind: 0 }); }
  return { clumps, wood, rand };
}

/**
 * The tree fern (Cyathea): a thin stem under a skirt of dead fronds, and a
 * flat rosette of arching fronds. `fronds`: each its azimuth, length,
 * rise and droop; the clumps stand for their leaf volume and are not drawn.
 */
function treeFern(seed) {
  const rand = mulberry32(seed), crown = 0.86 * H0, clumps = [], wood = [], fronds = [];
  const trunk = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5; trunk.push({ p: [0.3 * Math.sin(2.2 * t), -1.2 + (crown + 1.2) * t, 0.2 * Math.sin(3 * t)], r: i === 0 ? 0.42 : i === 5 ? 0.3 : 0.2 }); }
  wood.push(trunk);
  const top = trunk[5].p, n = 13;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.2832 * 3 + (rand() - 0.5) * 0.3, len = (W0 / 2) * (0.85 + 0.3 * rand()), rise = 0.6 + 1.7 * rand(), droop = 2.2 + 1.6 * rand();
    fronds.push({ from: top, a, len, rise, droop });
    for (const t of [0.35, 0.7]) clumps.push({ c: [top[0] + Math.cos(a) * len * t, crown + rise * 2 * t - droop * t * t, top[2] + Math.sin(a) * len * t], r: 0.55, kind: 0, hidden: true });
  }
  return { clumps, wood, fronds, rand };
}

/** The bamboo (Chusquea): a clump of thin culms that rise, arch over and hang, leafy in tufts along their outer halves. */
function bamboo(seed) {
  const rand = mulberry32(seed), clumps = [], wood = [], n = 11;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.2832 + (rand() - 0.5) * 0.5, reach = (W0 / 2) * (0.5 + 0.6 * rand()), h = H0 * (0.6 + 0.38 * rand()), [bx, bz] = about(a, 0.5 * rand());
    const at = (t) => [bx + Math.cos(a) * reach * t * t, h * (1.75 * t - 0.85 * t * t) - 0.3, bz + Math.sin(a) * reach * t * t];
    wood.push([0, 0.35, 0.65, 1].map((t) => ({ p: at(t), r: 0.075 * (1 - 0.7 * t) })));
    for (const t of [0.42, 0.62, 0.8, 0.96]) { const c = at(t); clumps.push({ c: [c[0] + (rand() - 0.5) * 0.5, c[1] - 0.2, c[2] + (rand() - 0.5) * 0.5], r: 0.62 + 0.4 * rand(), kind: 0 }); }
  }
  return { clumps, wood, rand };
}

/** The first canopy tree: see above; three limbs. */
function canopyTree(seed) {
  const rand = mulberry32(seed);
  const fork = 0.4 * H0, R = W0 / 2;
  const clumps = [], wood = [];
  const lean = [(rand() - 0.5) * 0.6, (rand() - 0.5) * 0.6];
  const trunk = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, y = -1.2 + (fork + 1.2) * t;
    trunk.push({ p: [lean[0] * t + 0.15 * Math.sin(t * 5 + seed), y, lean[1] * t + 0.12 * Math.cos(t * 4 + seed)], r: i === 0 ? 0.3 : i === 1 ? 0.19 : 0.16 - 0.01 * i });
  }
  wood.push(trunk);
  const top = trunk[trunk.length - 1].p;
  // A cluster of n clumps about c, spread over `spread` m, flattened below.
  const cluster = (c, n, spread, r0, r1) => {
    for (let k = 0; k < n; k++) {
      const a = rand() * Math.PI * 2, d = spread * Math.sqrt(rand());
      clumps.push({ c: [c[0] + Math.cos(a) * d, c[1] + (rand() - 0.4) * spread * 0.75, c[2] + Math.sin(a) * d], r: r0 + (r1 - r0) * rand(), kind: 0 });
    }
  };
  const a0 = rand() * Math.PI * 2;
  for (let l = 0; l < 3; l++) {
    const a = a0 + (l / 3) * Math.PI * 2 + (rand() - 0.5) * 0.7;
    const reach = R * (0.55 + 0.3 * rand()), h = H0 * (0.74 + 0.1 * rand());
    const end = [top[0] + Math.cos(a) * reach, h, top[2] + Math.sin(a) * reach];
    const mid = [top[0] + Math.cos(a + 0.2) * reach * 0.45, fork + (h - fork) * 0.55, top[2] + Math.sin(a + 0.2) * reach * 0.45];
    wood.push([{ p: top, r: 0.12 }, { p: mid, r: 0.08 }, { p: end, r: 0.045 }]);
    cluster([end[0], end[1] + 0.6, end[2]], 5 + Math.floor(rand() * 2), 1.7, 0.9, 1.35);
    cluster(mid, 2, 0.8, 0.7, 1.0);
    // A twig from the middle out sideways, with a clump.
    const b = a + (rand() < 0.5 ? -1 : 1) * (0.8 + 0.4 * rand()), tw = [mid[0] + Math.cos(b) * 1.6, mid[1] + 0.8, mid[2] + Math.sin(b) * 1.6];
    wood.push([{ p: mid, r: 0.06 }, { p: tw, r: 0.035 }]);
    clumps.push({ c: tw, r: 0.75 + 0.25 * rand(), kind: 0 });
  }
  cluster([top[0], H0 * 0.9, top[2]], 3, 1.0, 0.9, 1.2);
  // Two lower branches.
  for (let l = 0; l < 2; l++) {
    const a = rand() * Math.PI * 2, y = fork * (0.6 + 0.25 * rand());
    const at = trunk[Math.round(((y + 1.2) / (fork + 1.2)) * 6)].p;
    const end = [at[0] + Math.cos(a) * 1.8, y + 1.0, at[2] + Math.sin(a) * 1.8];
    wood.push([{ p: [at[0], y, at[2]], r: 0.07 }, { p: end, r: 0.03 }]);
    cluster(end, 1 + Math.floor(rand() * 2), 0.5, 0.55, 0.8);
  }
  // Epiphytes on the trunk and the limbs' bases.
  for (let k = 0; k < 5; k++) {
    const t = 0.35 + 0.6 * rand(), i = Math.min(5, Math.floor(t * 6)), p = trunk[i].p, a = rand() * Math.PI * 2;
    clumps.push({ c: [p[0] + Math.cos(a) * 0.22, p[1] + rand(), p[2] + Math.sin(a) * 0.22], r: 0.25 + 0.2 * rand(), kind: 1 });
  }
  return { clumps, wood, rand };
}

/** The crown's leaf volume on a voxel grid: 1 inside a clump, falling off over its outer fifth. */
export function densityGrid(clumps) {
  const cell = 0.35, x0 = -W0, y0 = -1.5, z0 = -W0;
  const nx = Math.ceil((2 * W0) / cell), ny = Math.ceil((H0 + 3) / cell), nz = nx;
  const d = new Float32Array(nx * ny * nz);
  for (const k of clumps) {
    const r = k.r * 1.05;
    const i0 = Math.max(0, Math.floor((k.c[0] - r - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((k.c[0] + r - x0) / cell));
    const j0 = Math.max(0, Math.floor((k.c[1] - r - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((k.c[1] + r - y0) / cell));
    const l0 = Math.max(0, Math.floor((k.c[2] - r - z0) / cell)), l1 = Math.min(nz - 1, Math.ceil((k.c[2] + r - z0) / cell));
    for (let l = l0; l <= l1; l++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = Math.hypot(x0 + (i + 0.5) * cell - k.c[0], (y0 + (j + 0.5) * cell - k.c[1]) / 0.8, z0 + (l + 0.5) * cell - k.c[2]) / r;
      const v = Math.min(1, Math.max(0, (1 - q) * 5));
      const o = (l * ny + j) * nx + i;
      d[o] = Math.min(1, d[o] + v);
    }
  }
  return { d, cell, x0, y0, z0, nx, ny, nz };
}


const envelopes = new Map();
/**
 * The crown's envelope in the model's frame: { cx, cy, cz, a (horizontal
 * semi-axis), b (vertical), fill (the share of its volume the clumps fill,
 * weighted by their density) }, from the leaf volume's moments (a solid
 * ellipsoid of semi-axes a, b, a has <x² + z²> = 2a²/5 and <y²> = b²/5).
 */
export function crownEnvelope(form = 0) {
  if (envelopes.has(form)) return envelopes.get(form);
  const { d, cell, x0, y0, z0, nx, ny, nz } = densityGrid(layout(form).clumps.filter((q) => q.kind === 0));
  let S = 0, sx = 0, sy = 0, sz = 0, rr = 0, yy = 0;
  const each = (f) => { for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = d[(l * ny + j) * nx + i]; if (v) f(v, x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell, z0 + (l + 0.5) * cell); } };
  each((v, x, y, z) => { S += v; sx += v * x; sy += v * y; sz += v * z; });
  const cx = sx / S, cy = sy / S, cz = sz / S;
  each((v, x, y, z) => { rr += v * ((x - cx) ** 2 + (z - cz) ** 2); yy += v * (y - cy) ** 2; });
  const a = Math.sqrt(((rr / S) * 5) / 2), b = Math.sqrt((yy / S) * 5);
  const env = { cx, cy, cz, a, b, fill: (S * cell ** 3) / ((4 / 3) * Math.PI * a * a * b) };
  envelopes.set(form, env);
  return env;
}

/**
 * The envelope of a placed tree (forest.js, placeTrees: x, z, height, crown
 * width, turn, rank, form + tint, lean, from `t[o]`) standing on ground at `foot`
 * m: [x, y, z (centre, site m), a, b]. The viewer scales the model by
 * width / W0 across and height / H0 up, turns it by `turn` and shears it by
 * lean · LEAN_MAX along its own x (./material.js).
 */
export function crownOf(t, o, foot, env = crownEnvelope(formOf(t[o + 6])), out = new Float64Array(5)) {
  const h = t[o + 2], w = t[o + 3], turn = t[o + 4], lean = t[o + 7];
  const sxz = w / W0, sy = h / H0, yc = env.cy * sy;
  const mx = env.cx * sxz + lean * LEAN_MAX * yc, mz = env.cz * sxz, c = Math.cos(turn), s = Math.sin(turn);
  out[0] = t[o] + c * mx + s * mz; out[1] = foot + yc; out[2] = t[o + 1] - s * mx + c * mz;
  out[3] = env.a * sxz; out[4] = env.b * sy;
  return out;
}

/**
 * Length of the ray from (ox, oy, oz) along the unit direction (dx, dy, dz),
 * from t = 0 on, inside the envelope e ([x, y, z, a, b] at offset `at`).
 */
export function chordLength(ox, oy, oz, dx, dy, dz, e, at = 0) {
  const k = e[at + 3] / e[at + 4];
  const px = ox - e[at], py = (oy - e[at + 1]) * k, pz = oz - e[at + 2], qy = dy * k;
  const A = dx * dx + qy * qy + dz * dz, B = px * dx + py * qy + pz * dz, C = px * px + py * py + pz * pz - e[at + 3] * e[at + 3];
  const disc = B * B - A * C;
  if (disc <= 0) return 0;
  const r = Math.sqrt(disc), t1 = (-B - r) / A, t2 = (-B + r) / A;
  return t2 > 0 ? t2 - Math.max(0, t1) : 0;
}

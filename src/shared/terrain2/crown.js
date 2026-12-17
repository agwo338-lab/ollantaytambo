// The crown of terrain v2's canopy tree (prototype; one species), shared by
// the viewer, which builds the tree's meshes from it
// (src/terrain2/vegetation/tree.js) and lights each tree by the crowns of
// its neighbours (src/terrain2/vegetation/worker.js), and the bake, which
// draws the same crowns' shadows into the sun field
// (tools/bake/terrain2/crowns.mjs). Pure: no three.js, nothing downloaded.
//
// - layout(seed): the clumps of foliage and the wood, in the model's frame
//   (metres, base at the origin, y up, H0 to the crown's top, W0 wide);
// - densityGrid(clumps): the crown's leaf volume on a voxel grid, 1 inside a
//   clump;
// - crownEnvelope(seed): the ellipsoid with the leaf volume's centre and
//   second moments, and the share of it the clumps fill. Light passing
//   through crowns (their shadows on the ground, a tree shaded by its
//   neighbours) goes through this envelope with the envelope's mean
//   extinction, so the clumps themselves take extinction / fill;
// - crownOf(tree, foot): an instance's envelope in the site's frame
//   (scaled, turned and leant as the viewer draws the tree);
// - chordLength: the length of a ray inside an envelope.

export const H0 = 16, W0 = 7;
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
 * The crown's layout from a seed: clumps { c: [x, y, z], r, kind } (0
 * foliage, 1 epiphytes) and the wood as tubes ([{ p, r }]). The trunk forks
 * at about 40 % of the height into three splayed limbs; each ends in a
 * flattened cluster of clumps, with a smaller one half way along; a small
 * cluster stands over the fork, two lower branches carry a clump or two,
 * and epiphytes (bromeliads, moss) sit on the trunk and limbs. The crown is
 * broad, shallow-topped and open between its clusters.
 */
export function layout(seed) {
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
export function crownEnvelope(seed = 7) {
  if (envelopes.has(seed)) return envelopes.get(seed);
  const { d, cell, x0, y0, z0, nx, ny, nz } = densityGrid(layout(seed).clumps.filter((q) => q.kind === 0));
  let S = 0, sx = 0, sy = 0, sz = 0, rr = 0, yy = 0;
  const each = (f) => { for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = d[(l * ny + j) * nx + i]; if (v) f(v, x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell, z0 + (l + 0.5) * cell); } };
  each((v, x, y, z) => { S += v; sx += v * x; sy += v * y; sz += v * z; });
  const cx = sx / S, cy = sy / S, cz = sz / S;
  each((v, x, y, z) => { rr += v * ((x - cx) ** 2 + (z - cz) ** 2); yy += v * (y - cy) ** 2; });
  const a = Math.sqrt(((rr / S) * 5) / 2), b = Math.sqrt((yy / S) * 5);
  const env = { cx, cy, cz, a, b, fill: (S * cell ** 3) / ((4 / 3) * Math.PI * a * a * b) };
  envelopes.set(seed, env);
  return env;
}

/**
 * The envelope of a placed tree (forest.js, placeTrees: x, z, height, crown
 * width, turn, rank, tint, lean, from `t[o]`) standing on ground at `foot`
 * m: [x, y, z (centre, site m), a, b]. The viewer scales the model by
 * width / W0 across and height / H0 up, turns it by `turn` and shears it by
 * lean · LEAN_MAX along its own x (./material.js).
 */
export function crownOf(t, o, foot, env = crownEnvelope(), out = new Float64Array(5)) {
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

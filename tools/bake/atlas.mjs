// Sun atlas: sharp sun shadows on the flat faces of a part that a top-down
// shadow texture cannot carry (walls, door jambs, wall heads, the cut edge of
// the thatch). Per-vertex sun smears the shadow of an eave or a doorway over
// the wall's triangles; here each plane of flat, sun-facing faces becomes a
// chart in a texture, traced like the top-down textures (k×k samples per
// texel, stored as a signed distance field, bake/shadowfield.mjs), and its
// vertices carry their texture coordinates.
//
// A part's atlas also holds its top-down texture, if it has one, as one more
// block, so the part needs one texture and the shader one lookup: every
// textured vertex has explicit coordinates.

const PAD = 3; // empty texels around each chart, so filtering and the distance field keep charts apart
const MAX = 4096;
const MIN_AREA = 16; // texels: smaller charts are not worth their padding

/**
 * @param geometry indexed, with flat normals on the faces to chart
 * @param S unit vector towards the sun
 * @param texel atlas texel size, m
 * @param skip (face normal) => true for faces handled elsewhere (top-down)
 * @param block optional { width, height } in texels: the top-down texture,
 *   placed at the atlas's origin
 * @returns { width, height, block: { ox, oy } | null, flags (Uint8 per
 *   vertex, 1 where the vertex is charted), uv (Float32 per vertex, texel
 *   units in the atlas), tris (Float32Array, 18 per triangle: three corners
 *   in texel units (x, y), three corners in the scene (x, y, z), the face
 *   normal) , charts, area }
 */
export function buildAtlas(geometry, S, { texel, skip = () => false, block = null }) {
  const pos = geometry.attributes.position.array;
  const nor = geometry.attributes.normal.array;
  const idx = geometry.index.array;
  const nv = pos.length / 3, nt = idx.length / 3;

  // Faces to chart: flat (every corner's normal is the face's), facing the sun.
  const fn = new Float32Array(nt * 3);
  const eligible = new Uint8Array(nt);
  const degenerate = new Uint8Array(nt);
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { degenerate[t] = 1; continue; }
    nx /= l; ny /= l; nz /= l;
    fn.set([nx, ny, nz], t * 3);
    if (skip([nx, ny, nz]) || nx * S[0] + ny * S[1] + nz * S[2] <= 0.02) continue;
    let flat = true;
    for (const v of [a, b, c]) if (nor[v * 3] * nx + nor[v * 3 + 1] * ny + nor[v * 3 + 2] * nz < 0.998) flat = false;
    eligible[t] = flat ? 1 : 0;
  }
  // A vertex is charted only if every face using it is: its one coordinate
  // must serve all of them.
  const bad = new Uint8Array(nv);
  for (let t = 0; t < nt; t++) if (!eligible[t] && !degenerate[t]) for (let j = 0; j < 3; j++) bad[idx[t * 3 + j]] = 1;
  for (let changed = true; changed;) {
    changed = false;
    for (let t = 0; t < nt; t++) {
      if (!eligible[t]) continue;
      const vs = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
      if (vs.some((v) => bad[v])) { eligible[t] = 0; for (const v of vs) bad[v] = 1; changed = true; }
    }
  }

  // Charts: eligible faces joined through shared vertices.
  const parent = Int32Array.from({ length: nv }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let t = 0; t < nt; t++) {
    if (!eligible[t]) continue;
    const a = find(idx[t * 3]), b = find(idx[t * 3 + 1]), c = find(idx[t * 3 + 2]);
    parent[b] = a; parent[find(c)] = a;
  }
  const byRoot = new Map();
  for (let t = 0; t < nt; t++) {
    if (!eligible[t]) continue;
    const r = find(idx[t * 3]);
    if (!byRoot.has(r)) byRoot.set(r, []);
    byRoot.get(r).push(t);
  }

  // The pieces of one face are often joined only at T-junctions that
  // subdivision left, so coplanar pieces whose outlines touch are merged:
  // fewer charts, less padding.
  const normalOf = (tris) => {
    let nx = 0, ny = 0, nz = 0;
    for (const t of tris) { nx += fn[t * 3]; ny += fn[t * 3 + 1]; nz += fn[t * 3 + 2]; }
    const l = Math.hypot(nx, ny, nz);
    return [nx / l, ny / l, nz / l];
  };
  const basisOf = ([nx, ny, nz]) => {
    let T = Math.abs(ny) < 0.95 ? [nz, 0, -nx] : [1, 0, 0]; // up × n, or x for level faces
    const tl = Math.hypot(...T); T = T.map((v) => v / tl);
    return [T, [ny * T[2] - nz * T[1], nz * T[0] - nx * T[2], nx * T[1] - ny * T[0]]];
  };
  const dot = (v, i) => pos[v * 3] * i[0] + pos[v * 3 + 1] * i[1] + pos[v * 3 + 2] * i[2];
  const groups = [...byRoot.values()].map((tris) => {
    const n = normalOf(tris), v0 = idx[tris[0] * 3];
    return { tris, n, d: dot(v0, n) };
  });
  const buckets = new Map();
  const RAD = 180 / Math.PI;
  for (const g of groups) {
    const key = `${Math.round(Math.atan2(g.n[0], g.n[2]) * RAD * 2)}|${Math.round(Math.asin(Math.max(-1, Math.min(1, g.n[1]))) * RAD * 2)}|${Math.round(g.d / 0.05)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(g);
  }
  const merged = [];
  const tol = 2 * texel;
  for (const list of buckets.values()) {
    const [T, B] = basisOf(list[0].n);
    for (const g of list) {
      g.box = [Infinity, -Infinity, Infinity, -Infinity];
      for (const t of g.tris) for (let j = 0; j < 3; j++) {
        const v = idx[t * 3 + j], s = dot(v, T), b = dot(v, B);
        g.box = [Math.min(g.box[0], s), Math.max(g.box[1], s), Math.min(g.box[2], b), Math.max(g.box[3], b)];
      }
    }
    // Repeatedly join overlapping boxes (lists are short).
    let open = list.map((g) => ({ tris: g.tris, box: g.box }));
    for (let joined = true; joined;) {
      joined = false;
      for (let i = 0; i < open.length && !joined; i++) {
        for (let j = i + 1; j < open.length; j++) {
          const a = open[i].box, b = open[j].box;
          if (a[0] - tol > b[1] || b[0] - tol > a[1] || a[2] - tol > b[3] || b[2] - tol > a[3]) continue;
          open[i] = { tris: open[i].tris.concat(open[j].tris), box: [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3])] };
          open.splice(j, 1);
          joined = true;
          break;
        }
      }
    }
    merged.push(...open.map((o) => o.tris));
  }

  // Each chart's plane basis: T horizontal along the face, B up it.
  const uv = new Float32Array(nv * 2);
  const charts = [];
  let area = 0;
  for (const tris of merged) {
    const [T, B] = basisOf(normalOf(tris));
    const verts = [...new Set(tris.flatMap((t) => [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]))];
    let s0 = Infinity, s1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const v of verts) {
      const s = dot(v, T) / texel, b = dot(v, B) / texel;
      uv[v * 2] = s; uv[v * 2 + 1] = b;
      s0 = Math.min(s0, s); s1 = Math.max(s1, s); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
    }
    // Small faces (pegs, the edges of lintels and vents) keep vertex light;
    // so do charts of slivers (millimetres wide, left where pieces meet,
    // their normals noisy enough to fall out of their plane's chart), which
    // would cover no sample and draw a dashed line of whatever the field
    // holds around them.
    let cover = 0;
    for (const t of tris) {
      const [p, q, r] = [0, 1, 2].map((j) => idx[t * 3 + j]);
      cover += Math.abs((uv[q * 2] - uv[p * 2]) * (uv[r * 2 + 1] - uv[p * 2 + 1]) - (uv[r * 2] - uv[p * 2]) * (uv[q * 2 + 1] - uv[p * 2 + 1])) / 2;
    }
    if ((s1 - s0) * (b1 - b0) < MIN_AREA || cover < MIN_AREA / 2) continue;
    const w = Math.ceil(s1 - s0) + 2 * PAD, h = Math.ceil(b1 - b0) + 2 * PAD;
    if (w > MAX) throw new Error(`sun atlas: chart ${w} texels wide exceeds ${MAX}`);
    charts.push({ tris, verts, s0, b0, w, h });
  }

  // Shelf packing, tallest first, below the top-down block if there is one.
  charts.sort((a, b) => b.h - a.h || b.w - a.w);
  const sum = charts.reduce((s, c) => s + c.w * c.h, 0) + (block ? block.width * block.height : 0);
  let width = 1024;
  while (width < MAX && width * width < sum * 1.2) width *= 2;
  width = Math.max(width, block?.width ?? 0);
  if (width > MAX) throw new Error(`sun atlas: top-down block ${block.width} wide exceeds ${MAX}`);
  let x = 0, y = block ? block.height : 0, shelf = 0;
  for (const c of charts) {
    if (x + c.w > width) { x = 0; y += shelf; shelf = 0; }
    c.ox = x; c.oy = y;
    x += c.w; shelf = Math.max(shelf, c.h);
  }
  const height = y + shelf;
  if (height > MAX) throw new Error(`sun atlas: ${width}×${height} exceeds ${MAX}; use a larger texel`);

  // Vertex coordinates in atlas texels, and the triangles for tracing.
  const flags = new Uint8Array(nv);
  const out = [];
  for (const c of charts) {
    for (const v of c.verts) {
      uv[v * 2] = c.ox + PAD + (uv[v * 2] - c.s0);
      uv[v * 2 + 1] = c.oy + PAD + (uv[v * 2 + 1] - c.b0);
      flags[v] = 1;
    }
    for (const t of c.tris) {
      const vs = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
      for (const v of vs) out.push(uv[v * 2], uv[v * 2 + 1]);
      for (const v of vs) out.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      out.push(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]);
      const [a, b, cc] = vs;
      const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
      const vx = pos[cc * 3] - pos[a * 3], vy = pos[cc * 3 + 1] - pos[a * 3 + 1], vz = pos[cc * 3 + 2] - pos[a * 3 + 2];
      area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
  }
  return { width, height, block: block ? { ox: 0, oy: 0 } : null, flags, uv, tris: Float32Array.from(out), charts: charts.length, area, list: charts };
}

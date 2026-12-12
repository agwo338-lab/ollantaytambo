// Facets too narrow for the sun atlas (./atlas.mjs), such as the two flat
// steps of a rounded arris (./town/arris.mjs), take their sun from the chart
// of the face beside them instead of from their vertices. Vertex sun is
// footprint-sampled over the better part of a metre, so a facet a few
// centimetres wide in a sharp eave shadow came out lit while the wall face
// around it, on the atlas, was dark.
//
// Kept apart from atlas.mjs, whose source keys the whole light cache: a
// part opts in with `atlas.adopt`, which keys that part alone.

/**
 * Uncharted vertices on sun-facing faces within `reach` m of a charted
 * vertex whose normal is within about 30° of theirs take coordinates on that
 * vertex's chart, their position projected onto its plane: a facet beside a
 * charted face reads the face's shadow just beyond its edge (within the
 * chart's padding). A face adopts only if all its corners found the same
 * chart. Updates the atlas's `flags` and `uv` in place.
 * @param atlas what buildAtlas returned
 * @returns the number of vertices that adopted a chart
 */
export function adoptFacets(geometry, S, texel, reach, atlas) {
  const { list: charts, flags, uv } = atlas;
  const pos = geometry.attributes.position.array, nor = geometry.attributes.normal.array, idx = geometry.index.array;
  const nv = pos.length / 3, nt = idx.length / 3;
  const chartOf = new Int32Array(nv).fill(-1);
  charts.forEach((c, k) => { for (const v of c.verts) chartOf[v] = k; });
  // Charted vertices by cell.
  const cell = reach, grid = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  for (let v = 0; v < nv; v++) {
    if (chartOf[v] < 0) continue;
    const k = key(Math.floor(pos[v * 3] / cell), Math.floor(pos[v * 3 + 1] / cell), Math.floor(pos[v * 3 + 2] / cell));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(v);
  }
  const pick = new Int32Array(nv).fill(-1);
  for (let v = 0; v < nv; v++) {
    if (flags[v]) continue;
    const nx = nor[v * 3], ny = nor[v * 3 + 1], nz = nor[v * 3 + 2];
    if (nx * S[0] + ny * S[1] + nz * S[2] <= 0.02) continue;
    const px = pos[v * 3], py = pos[v * 3 + 1], pz = pos[v * 3 + 2];
    const gx = Math.floor(px / cell), gy = Math.floor(py / cell), gz = Math.floor(pz / cell);
    let best = -1, bd = reach * reach;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
      for (const u of grid.get(key(gx + ox, gy + oy, gz + oz)) ?? []) {
        if (nor[u * 3] * nx + nor[u * 3 + 1] * ny + nor[u * 3 + 2] * nz < 0.85) continue;
        const d = (pos[u * 3] - px) ** 2 + (pos[u * 3 + 1] - py) ** 2 + (pos[u * 3 + 2] - pz) ** 2;
        if (d <= bd) { bd = d; best = chartOf[u]; }
      }
    }
    pick[v] = best;
  }
  // Faces whose corners disagree (or found none) keep vertex light, and so
  // do their corners' other faces, so that no face mixes the two.
  for (let changed = true; changed;) {
    changed = false;
    for (let t = 0; t < nt; t++) {
      const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
      if (flags[a] || flags[b] || flags[c]) continue;
      if (pick[a] < 0 && pick[b] < 0 && pick[c] < 0) continue;
      if (pick[a] === pick[b] && pick[b] === pick[c]) continue;
      pick[a] = pick[b] = pick[c] = -1;
      changed = true;
    }
  }
  // Each chart's plane basis, as atlas.mjs lays it out: T horizontal along
  // the face (up × n, or x for level faces), B up it.
  const basis = charts.map((c) => {
    let nx = 0, ny = 0, nz = 0;
    for (const t of c.tris) {
      const [a, b, d] = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
      const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
      const wx = pos[d * 3] - pos[a * 3], wy = pos[d * 3 + 1] - pos[a * 3 + 1], wz = pos[d * 3 + 2] - pos[a * 3 + 2];
      const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx, l = Math.hypot(fx, fy, fz);
      if (l > 1e-9) { nx += fx / l; ny += fy / l; nz += fz / l; }
    }
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    let T = Math.abs(ny) < 0.95 ? [nz, 0, -nx] : [1, 0, 0];
    const tl = Math.hypot(...T); T = T.map((v) => v / tl);
    return [T, [ny * T[2] - nz * T[1], nz * T[0] - nx * T[2], nx * T[1] - ny * T[0]]];
  });
  let n = 0;
  for (let v = 0; v < nv; v++) {
    if (pick[v] < 0) continue;
    const c = charts[pick[v]], [T, B] = basis[pick[v]];
    const s = (pos[v * 3] * T[0] + pos[v * 3 + 1] * T[1] + pos[v * 3 + 2] * T[2]) / texel;
    const b = (pos[v * 3] * B[0] + pos[v * 3 + 1] * B[1] + pos[v * 3 + 2] * B[2]) / texel;
    uv[v * 2] = c.ox + 3 + (s - c.s0); // 3: the atlas's padding (PAD)
    uv[v * 2 + 1] = c.oy + 3 + (b - c.b0);
    flags[v] = 1;
    n++;
  }
  return n;
}

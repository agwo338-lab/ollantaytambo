// Smooths the traced sky and bounce light over flat surfaces. A few dozen
// rays per vertex leave noise of some per cent, and on a large plain wall
// the eye reads it, stretched over the triangles between vertices, as
// creases. Sky and bounce light vary slowly across a plane, so each vertex
// takes a Gaussian-weighted mean of the vertices within `radius` that lie in
// its own plane (same normal, same offset): corners, wall feet and the
// undersides of eaves, where the light changes with the plane, keep their
// steps. Direct sun is not touched. Gently curved surfaces (the mounded
// thatch) pass looser tolerances: normals within `cos`, offsets within
// `offset` m. On walls the light changes mostly with height (the bounce off
// the ground, the eaves' shade) and little along them, so `vertical` < 1
// narrows the kernel in y: wide along the wall, against the diamonds the
// noise draws on long triangles, and short up it, keeping the gradients.

/**
 * @param geometry indexed, with normals
 * @param light Float32Array, 5 per vertex (indirect RGB first), read only
 * @param radius metres
 * @param tolerance { cos, offset, vertical }: how far a neighbour's normal and
 *   plane may differ; the kernel's height as a share of its width
 * @returns Float32Array, 3 per vertex: the smoothed indirect light
 */
export function smoothIndirect(geometry, light, radius, { cos = 0.995, offset = 0.03, vertical = 1 } = {}) {
  const pos = geometry.attributes.position.array;
  const nor = geometry.attributes.normal.array;
  const n = pos.length / 3;
  const out = new Float32Array(n * 3);
  const cell = radius;
  const grid = new Map();
  const key = (x, y, z) => `${x}|${y}|${z}`;
  for (let i = 0; i < n; i++) {
    const k = key(Math.floor(pos[i * 3] / cell), Math.floor(pos[i * 3 + 1] / cell), Math.floor(pos[i * 3 + 2] / cell));
    let list = grid.get(k);
    if (!list) grid.set(k, (list = []));
    list.push(i);
  }
  const s2 = 2 * (radius / 2) ** 2;
  let unlit = 0;
  for (let i = 0; i < n; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
    const d = px * nx + py * ny + pz * nz;
    const cx = Math.floor(px / cell), cy = Math.floor(py / cell), cz = Math.floor(pz / cell);
    let w = 0, r = 0, g = 0, b = 0;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
      const list = grid.get(key(cx + ox, cy + oy, cz + oz));
      if (!list) continue;
      for (const j of list) {
        const qx = pos[j * 3], qy = pos[j * 3 + 1], qz = pos[j * 3 + 2];
        const dist2 = (qx - px) ** 2 + ((qy - py) / vertical) ** 2 + (qz - pz) ** 2;
        if (dist2 > radius * radius) continue;
        if (nor[j * 3] * nx + nor[j * 3 + 1] * ny + nor[j * 3 + 2] * nz < cos) continue;
        if (Math.abs(qx * nx + qy * ny + qz * nz - d) > offset) continue;
        if (Number.isNaN(light[j * 5])) continue; // not traced (a follower, bake.mjs)
        const wj = Math.exp(-dist2 / s2);
        w += wj; r += wj * light[j * 5]; g += wj * light[j * 5 + 1]; b += wj * light[j * 5 + 2];
      }
    }
    if (w > 0) { out[i * 3] = r / w; out[i * 3 + 1] = g / w; out[i * 3 + 2] = b / w; } else {
      // No neighbour within the tolerances (a vertex without a normal):
      // its own traced light, if it has one.
      for (let c = 0; c < 3; c++) out[i * 3 + c] = Number.isNaN(light[i * 5 + c]) ? 0 : light[i * 5 + c];
      if (Number.isNaN(light[i * 5])) unlit++;
    }
  }
  if (unlit) console.warn(`smooth: ${unlit} vertices found no traced neighbour on their plane`);
  return out;
}

/**
 * Smooths all of the traced light, sun included, over small curved things
 * (figures, vessels): their vertices lie a centimetre or two apart, and the
 * noise of a few dozen rays, with the sun's footprint samples falling on or
 * off a lock of hair or an ear, reads on a face as streaks and smears. Each
 * vertex takes a Gaussian-weighted mean of the vertices within `radius`
 * whose normals lie within `cos` of its own, weighted again by that
 * agreement, so the light still turns with the form.
 * @returns Float32Array, 4 per vertex: indirect RGB, then sun visibility·n·S
 */
export function smoothSoft(geometry, light, radius, cos = 0.6) {
  const pos = geometry.attributes.position.array;
  const nor = geometry.attributes.normal.array;
  const n = pos.length / 3;
  const out = new Float32Array(n * 4);
  const grid = new Map();
  const cellOf = (v) => Math.floor(v / radius);
  const key = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
  for (let i = 0; i < n; i++) {
    const k = key(cellOf(pos[i * 3]), cellOf(pos[i * 3 + 1]), cellOf(pos[i * 3 + 2]));
    let list = grid.get(k);
    if (!list) grid.set(k, (list = []));
    list.push(i);
  }
  const s2 = 2 * (radius / 2) ** 2, r2 = radius * radius;
  for (let i = 0; i < n; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
    const cx = cellOf(px), cy = cellOf(py), cz = cellOf(pz);
    let w = 0, r = 0, g = 0, b = 0, s = 0;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
      const list = grid.get(key(cx + ox, cy + oy, cz + oz));
      if (!list) continue;
      for (const j of list) {
        const qx = pos[j * 3], qy = pos[j * 3 + 1], qz = pos[j * 3 + 2];
        const dist2 = (qx - px) ** 2 + (qy - py) ** 2 + (qz - pz) ** 2;
        if (dist2 > r2) continue;
        const c = nor[j * 3] * nx + nor[j * 3 + 1] * ny + nor[j * 3 + 2] * nz;
        if (c < cos || Number.isNaN(light[j * 5])) continue;
        const wj = Math.exp(-dist2 / s2) * (c - cos) / (1 - cos + 1e-6) + (j === i ? 1e-3 : 0);
        w += wj; r += wj * light[j * 5]; g += wj * light[j * 5 + 1]; b += wj * light[j * 5 + 2]; s += wj * light[j * 5 + 3];
      }
    }
    if (w > 0) { out[i * 4] = r / w; out[i * 4 + 1] = g / w; out[i * 4 + 2] = b / w; out[i * 4 + 3] = s / w; }
    else for (let c = 0; c < 4; c++) out[i * 4 + c] = light[i * 5 + c];
  }
  return out;
}

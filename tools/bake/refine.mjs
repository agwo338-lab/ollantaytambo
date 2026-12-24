// Cells of a coarse ground grid drawn finer where something is cut into it (a
// stop's floors, a river's channel), and the cells beside them, which join the
// fine to the coarse without a crack: a cell keeps its own division inside and
// takes its neighbours' finer one along the side they share.

/**
 * @param level (c, r) → how many parts a side of the cell is cut into: 1 as the coarse grid has it, 0 no cell of this mesh
 * @param sub the divisions of a cell's side all levels lie on (each divides it, evenly)
 */
export function refinement({ nx, nz, level, sub }) {
  const at = (c, r) => (c < 0 || r < 0 || c >= nx - 1 || r >= nz - 1 ? 0 : level(c, r));
  /** The divisions of its west, south, east and north sides. */
  const sides = (c, r) => { const n = at(c, r); return [at(c - 1, r), at(c, r + 1), at(c + 1, r), at(c, r - 1)].map((m) => Math.max(m, n)); };
  /** Whether the coarse mesh leaves the cell to this one. */
  const taken = (c, r) => at(c, r) > 0 && (at(c, r) > 1 || sides(c, r).some((m) => m > 1));
  /** The finest division the cell or one beside it has. */
  const finest = (c, r) => Math.max(...sides(c, r));
  /** Pushes the cell's triangles, facing up; vertex(i, j): the index at a node of the grid `sub` times as fine. */
  const cell = (c, r, vertex, out) => {
    const n = at(c, r), S = sides(c, r), k = sub / n, i0 = c * sub, j0 = r * sub;
    for (let q = 0; q < n; q++) for (let p = 0; p < n; p++) {
      const a = i0 + p * k, b = j0 + q * k;
      const step = [p === 0, q === n - 1, p === n - 1, q === 0].map((edge, e) => (edge ? sub / S[e] : k));
      if (step.every((s) => s === k)) { const A = vertex(a, b), B = vertex(a, b + k), D = vertex(a + k, b); out.push(A, B, D, D, B, vertex(a + k, b + k)); continue; }
      // A fan from the middle, which lies on the quad's diagonal and so on both its triangles.
      const rim = [];
      for (let t = 0; t < k; t += step[0]) rim.push(vertex(a, b + t));
      for (let t = 0; t < k; t += step[1]) rim.push(vertex(a + t, b + k));
      for (let t = 0; t < k; t += step[2]) rim.push(vertex(a + k, b + k - t));
      for (let t = 0; t < k; t += step[3]) rim.push(vertex(a + k - t, b));
      const m = vertex(a + k / 2, b + k / 2);
      rim.forEach((v, i) => out.push(m, v, rim[(i + 1) % rim.length]));
    }
  };
  return { taken, finest, cell };
}

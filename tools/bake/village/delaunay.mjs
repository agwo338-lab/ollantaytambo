// Delaunay triangulation of points in the plane (Bowyer and Watson, each point
// found by walking from the last). Rows of points close along a line keep that
// line as edges, which is how a village's ground gets its sharp steps
// (./ground.mjs).

/**
 * @param pts [[x, y], …], all different
 * @returns Uint32Array of corner indices, counter-clockwise with y up the page
 */
export function delaunay(pts) {
  const n = pts.length, X = new Float64Array(n + 3), Y = new Float64Array(n + 3);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, span = Math.max(x1 - x0, y1 - y0, 1);
  pts.forEach(([x, y], i) => { X[i] = x - cx; Y[i] = y - cy; });
  const far = 1e4 * span;
  [[-far, -far], [far, -far], [0, far]].forEach(([x, y], i) => { X[n + i] = x; Y[n + i] = y; });
  // Neighbours in the order of insertion lie near each other: rows of cells, there and back.
  const cell = span / Math.max(1, Math.sqrt(n) / 2), row = (i) => Math.floor((Y[i] + span) / cell), order = Array.from({ length: n }, (_, i) => i)
    .sort((a, b) => row(a) - row(b) || (row(a) % 2 ? X[b] - X[a] : X[a] - X[b]));
  // Triangles: corners V[3t + k], and across the edge from corner k to k + 1 the triangle A[3t + k].
  const V = [n, n + 1, n + 2], A = [-1, -1, -1], dead = [], free = [];
  const side = (a, b, x, y) => (X[b] - X[a]) * (y - Y[a]) - (Y[b] - Y[a]) * (x - X[a]);
  const within = (t, x, y) => {
    const [a, b, c] = [V[3 * t], V[3 * t + 1], V[3 * t + 2]], ax = X[a] - x, ay = Y[a] - y, bx = X[b] - x, by = Y[b] - y, dx = X[c] - x, dy = Y[c] - y;
    return (ax * ax + ay * ay) * (bx * dy - dx * by) - (bx * bx + by * by) * (ax * dy - dx * ay) + (dx * dx + dy * dy) * (ax * by - bx * ay) > 1e-9;
  };
  let last = 0;
  for (const p of order) {
    const x = X[p], y = Y[p];
    let t = last;
    walk: for (let guard = 0; guard < 4 * n + 100; guard++) {
      for (let k = 0; k < 3; k++) if (side(V[3 * t + k], V[3 * t + ((k + 1) % 3)], x, y) < 0 && A[3 * t + k] >= 0) { t = A[3 * t + k]; continue walk; }
      break;
    }
    // The triangles whose circle holds the point, and the edges round them.
    const hole = [t], inHole = new Set(hole), rim = [];
    for (let i = 0; i < hole.length; i++) for (let k = 0; k < 3; k++) {
      const u = A[3 * hole[i] + k];
      if (inHole.has(u)) continue;
      if (u >= 0 && within(u, x, y)) { inHole.add(u); hole.push(u); } else rim.push([V[3 * hole[i] + k], V[3 * hole[i] + ((k + 1) % 3)], u]);
    }
    for (const u of hole) { dead[u] = true; free.push(u); }
    const from = new Map(), made = [];
    for (const [a, b, u] of rim) {
      const s = free.length ? free.pop() : V.length / 3;
      V[3 * s] = a; V[3 * s + 1] = b; V[3 * s + 2] = p; A[3 * s] = u; dead[s] = false;
      if (u >= 0) for (let k = 0; k < 3; k++) if (V[3 * u + k] === b && V[3 * u + ((k + 1) % 3)] === a) A[3 * u + k] = s;
      from.set(a, s); made.push(s);
    }
    for (const s of made) { const next = from.get(V[3 * s + 1]); A[3 * s + 1] = next; A[3 * next + 2] = s; }
    last = made[0];
  }
  const out = [];
  for (let t = 0; t < V.length / 3; t++) if (!dead[t] && V[3 * t] < n && V[3 * t + 1] < n && V[3 * t + 2] < n) out.push(V[3 * t], V[3 * t + 1], V[3 * t + 2]);
  return Uint32Array.from(out);
}

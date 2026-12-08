// Closes T-junctions. Pieces built separately and placed side by side (a
// house's end wall and its front, the pieces of a wall either side of a
// niche) meet along edges that one side divides and the other does not: a
// vertex of one lies on an edge of the other. Exactly placed, the surfaces
// still meet; but export snaps every vertex to the 16-bit grid on its own,
// and a vertex in the middle of the other side's edge then lands off that
// edge, opening a hairline crack that reads as a dashed dark line down a
// wall. Here every such edge is split at the vertices that lie on it, at
// their exact positions, so both sides share the same vertices along the
// seam and snap together.

/**
 * @param geometry indexed BufferGeometry; every attribute is carried to new
 *   vertices, interpolated along the split edge (integer attributes take the
 *   nearer end's value)
 * @param eps distance (m) within which a vertex counts as lying on an edge
 * @returns the number of vertices added (the geometry is changed in place)
 */
export function closeTJunctions(geometry, eps = 2e-4) {
  const pos = geometry.attributes.position.array;
  const nv0 = pos.length / 3;
  // Welded position ids: separate vertices at one position (flat shading,
  // seams of attributes) are one point for the topology.
  const pid = new Int32Array(nv0);
  const byKey = new Map();
  const q = (v) => Math.round(v / 1e-5);
  for (let i = 0; i < nv0; i++) {
    const k = `${q(pos[i * 3])},${q(pos[i * 3 + 1])},${q(pos[i * 3 + 2])}`;
    let id = byKey.get(k);
    if (id === undefined) byKey.set(k, (id = byKey.size));
    pid[i] = id;
  }
  let tris = Array.from(geometry.index.array);
  // Boundary edges in position space: used by one triangle only.
  const ekey = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  const uses = new Map();
  for (let t = 0; t < tris.length; t += 3) {
    for (let j = 0; j < 3; j++) {
      const k = ekey(pid[tris[t + j]], pid[tris[t + (j + 1) % 3]]);
      uses.set(k, (uses.get(k) ?? 0) + 1);
    }
  }
  // Points that can sit in another edge: the ends of boundary edges.
  const CELL = 0.5;
  const grid = new Map();
  const point = new Map(); // position id → a vertex index there
  for (let t = 0; t < tris.length; t += 3) {
    for (let j = 0; j < 3; j++) {
      const a = tris[t + j], b = tris[t + (j + 1) % 3];
      if (uses.get(ekey(pid[a], pid[b])) !== 1) continue;
      for (const v of [a, b]) {
        if (point.has(pid[v])) continue;
        point.set(pid[v], v);
        const c = `${Math.floor(pos[v * 3] / CELL)},${Math.floor(pos[v * 3 + 1] / CELL)},${Math.floor(pos[v * 3 + 2] / CELL)}`;
        if (!grid.has(c)) grid.set(c, []);
        grid.get(c).push(v);
      }
    }
  }
  /** Vertices strictly inside the edge a→b, as [t, vertex] sorted by t. */
  const onEdge = (a, b) => {
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const dx = pos[b * 3] - ax, dy = pos[b * 3 + 1] - ay, dz = pos[b * 3 + 2] - az;
    const L2 = dx * dx + dy * dy + dz * dz;
    if (L2 < 1e-10) return [];
    const L = Math.sqrt(L2), tMin = eps / L;
    const lo = [Math.min(ax, ax + dx), Math.min(ay, ay + dy), Math.min(az, az + dz)].map((v) => Math.floor((v - eps) / CELL));
    const hi = [Math.max(ax, ax + dx), Math.max(ay, ay + dy), Math.max(az, az + dz)].map((v) => Math.floor((v + eps) / CELL));
    const found = [];
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      for (const v of grid.get(`${x},${y},${z}`) ?? []) {
        if (pid[v] === pid[a] || pid[v] === pid[b]) continue;
        const px = pos[v * 3] - ax, py = pos[v * 3 + 1] - ay, pz = pos[v * 3 + 2] - az;
        const t = (px * dx + py * dy + pz * dz) / L2;
        if (t <= tMin || t >= 1 - tMin) continue;
        const ex = px - t * dx, ey = py - t * dy, ez = pz - t * dz;
        if (ex * ex + ey * ey + ez * ez > eps * eps) continue;
        found.push([t, v]);
      }
    }
    found.sort((m, n) => m[0] - n[0]);
    return found.filter((f, i) => i === 0 || pid[f[1]] !== pid[found[i - 1][1]]);
  };

  // New vertices: the triangle's own attributes, interpolated along its edge.
  const attrs = Object.entries(geometry.attributes).map(([name, at]) => ({ name, at, size: at.itemSize, out: [] }));
  let next = nv0;
  const made = new Map();
  const vertexOn = (a, b, t, v) => {
    const k = `${a},${b},${pid[v]}`;
    if (made.has(k)) return made.get(k);
    for (const A of attrs) {
      const arr = A.at.array, s = A.size;
      const int = !(arr instanceof Float32Array || arr instanceof Float64Array);
      for (let c = 0; c < s; c++) {
        if (A.name === 'position') A.out.push(arr[v * s + c]);
        else if (int) A.out.push(arr[(t < 0.5 ? a : b) * s + c]);
        else A.out.push(arr[a * s + c] + (arr[b * s + c] - arr[a * s + c]) * t);
      }
    }
    made.set(k, next);
    return next++;
  };

  // Split boundary edges until none has a vertex inside it. A triangle is
  // fanned from the corner opposite the split edge.
  let out = [];
  let stack = [];
  for (let t = 0; t < tris.length; t += 3) stack.push([tris[t], tris[t + 1], tris[t + 2]]);
  let guard = 0;
  while (stack.length) {
    const tri = stack.pop();
    let split = false;
    for (let j = 0; j < 3 && !split; j++) {
      const a = tri[j], b = tri[(j + 1) % 3], c = tri[(j + 2) % 3];
      if (uses.get(ekey(pid[a], pid[b])) !== 1 || a >= nv0 || b >= nv0) continue;
      const pts = onEdge(a, b);
      if (!pts.length) continue;
      const chain = [a, ...pts.map(([t, v]) => vertexOn(a, b, t, v)), b];
      for (let i = 0; i < chain.length - 1; i++) stack.push([chain[i], chain[i + 1], c]);
      split = true;
    }
    if (!split) out.push(tri[0], tri[1], tri[2]);
    if (++guard > 1e8) throw new Error('closeTJunctions: no progress');
  }
  const added = next - nv0;
  if (!added) return 0;
  for (const A of attrs) {
    const Ctor = A.at.array.constructor;
    const arr = new Ctor(A.at.array.length + A.out.length);
    arr.set(A.at.array);
    arr.set(A.out, A.at.array.length);
    geometry.setAttribute(A.name, new A.at.constructor(arr, A.size, A.at.normalized));
  }
  geometry.setIndex(out);
  return added;
}

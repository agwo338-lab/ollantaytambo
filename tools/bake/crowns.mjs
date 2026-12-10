// Tree crowns in the elevation model. Copernicus GLO-30 is a surface model:
// where trees stand it records their crowns, so a grove on the valley floor
// stands as a hump up to 20 m above the fields around it, and the Inca-period
// vegetation would be planted on top of it. removeCrowns lowers such patches
// to the open ground around them, before anything samples the heights, so
// the coarse terrain, the near terrain and every part on the ground agree.
//
// 1. A node is wooded where ESA WorldCover tree pixels cover at least
//    `treeCover` of the 50 m square around it and the 30 m square around it
//    holds no water pixel.
// 2. Only the valley floor is considered: nodes at most `floorRise` above the
//    lowest node within `floorRadius`, on ground no steeper than `floorSlope`
//    across 180 m. Wooded floor nodes are joined into patches (8-connected).
// 3. The open ground in a ring `ring` wide around a patch (neither wooded nor
//    water) is fitted with a plane, dropping nodes more than `reject` off it
//    and refitting. A patch whose ring is level and well fitted (at least
//    `keep` of it kept, scatter at most `rms`, plane at most `slope` steep)
//    and that stands at least `minRelief` above the plane is lowered to
//    `tolerance` above the plane, in proportion to its tree cover between
//    `treeCover` and `treeFull`. Nodes are never raised.
//
// Terrace risers, the scarp below the town and the foot of the slopes fail
// the ring test and are left as they are. Thresholds and their reasons are in
// src/shared/params/terrain.js.

const deg = (rad) => (rad * 180) / Math.PI;

/**
 * @param heights Float32Array, row-major, row 0 = north (heightmap.f32)
 * @param meta heightmap.json
 * @param cover { meta, wc }: the WorldCover raster on a grid aligned with the
 *   heights' (same origin, spacing an integer fraction of theirs)
 * @param P values(TERRAIN.crowns)
 * @returns { heights: corrected copy, patches: [{ nodes, lowered, max, x0, x1, z0, z1 }] }
 */
export function removeCrowns(heights, meta, cover, P) {
  const n = meta.size, sp = meta.spacing;
  const ln = cover.meta.size, k = Math.round(sp / cover.meta.spacing);
  if (cover.meta.originX !== meta.originX || cover.meta.originZ !== meta.originZ || Math.abs(k * cover.meta.spacing - sp) > 1e-6) {
    throw new Error('crowns: land cover grid is not aligned with the elevation grid');
  }
  // Share of pixels of class `code` within `half` pixels of node (c, r).
  const share = (c, r, half, code) => {
    let hit = 0, all = 0;
    for (let a = -half; a <= half; a++) {
      for (let b = -half; b <= half; b++) {
        const rr = k * r + a, cc = k * c + b;
        if (rr < 0 || cc < 0 || rr >= ln || cc >= ln) continue;
        all++;
        if (cover.wc[rr * ln + cc] === code) hit++;
      }
    }
    return all ? hit / all : 0;
  };
  const H = (r, c) => heights[Math.min(n - 1, Math.max(0, r)) * n + Math.min(n - 1, Math.max(0, c))];
  const px = cover.meta.spacing;
  const halfTree = Math.round(20 / px), halfWater = Math.max(1, Math.round(10 / px)); // 50 m and 30 m squares
  const fr = Math.round(P.floorRadius / sp), base = Math.max(1, Math.round(90 / sp));

  const tree = new Float32Array(n * n), water = new Uint8Array(n * n), wooded = new Uint8Array(n * n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      tree[i] = share(c, r, halfTree, 10);
      water[i] = share(c, r, halfWater, 80) > 0 ? 1 : 0;
      if (tree[i] < P.treeCover || water[i]) continue;
      const gx = (H(r, c + base) - H(r, c - base)) / (2 * base * sp);
      const gz = (H(r + base, c) - H(r - base, c)) / (2 * base * sp);
      if (deg(Math.atan(Math.hypot(gx, gz))) > P.floorSlope) continue;
      let bottom = Infinity;
      for (let a = -fr; a <= fr; a++) {
        for (let b = -fr; b <= fr; b++) if (a * a + b * b <= fr * fr) bottom = Math.min(bottom, H(r + a, c + b));
      }
      if (heights[i] - bottom <= P.floorRise) wooded[i] = 1;
    }
  }
  const open = (i) => tree[i] < P.treeCover && !water[i];

  const out = Float32Array.from(heights);
  const patches = [];
  const seen = new Uint8Array(n * n);
  const rw = Math.round(P.ring / sp);
  for (let start = 0; start < n * n; start++) {
    if (!wooded[start] || seen[start]) continue;
    const nodes = [start];
    seen[start] = 1;
    for (let q = 0; q < nodes.length; q++) {
      const r = Math.floor(nodes[q] / n), c = nodes[q] % n;
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          const rr = r + a, cc = c + b, j = rr * n + cc;
          if (rr >= 0 && cc >= 0 && rr < n && cc < n && wooded[j] && !seen[j]) { seen[j] = 1; nodes.push(j); }
        }
      }
    }
    // Open ground around the patch, in metres from its first node.
    const r0 = Math.floor(start / n), c0 = start % n;
    const ring = new Set();
    for (const i of nodes) {
      const r = Math.floor(i / n), c = i % n;
      for (let a = -rw; a <= rw; a++) {
        for (let b = -rw; b <= rw; b++) {
          const rr = r + a, cc = c + b;
          if (rr >= 0 && cc >= 0 && rr < n && cc < n && open(rr * n + cc)) ring.add(rr * n + cc);
        }
      }
    }
    let pts = [...ring].map((j) => [(j % n - c0) * sp, (Math.floor(j / n) - r0) * sp, heights[j]]);
    const total = pts.length;
    let fit = null;
    for (let it = 0; it < 6 && pts.length >= 6; it++) {
      fit = fitPlane(pts);
      if (!fit) break;
      const kept = pts.filter(([x, z, y]) => Math.abs(y - fit.at(x, z)) <= P.reject);
      if (kept.length === pts.length) break;
      pts = kept;
    }
    if (!fit || pts.length < 6 || pts.length < P.keep * total) continue;
    const rms = Math.sqrt(pts.reduce((s, [x, z, y]) => s + (y - fit.at(x, z)) ** 2, 0) / pts.length);
    const slope = deg(Math.atan(Math.hypot(fit.bx, fit.bz)));
    if (rms > P.rms || slope > P.slope) continue;
    const excess = nodes.map((i) => heights[i] - fit.at((i % n - c0) * sp, (Math.floor(i / n) - r0) * sp));
    if (Math.max(...excess) < P.minRelief) continue;
    let lowered = 0, max = 0;
    nodes.forEach((i, m) => {
      const w = Math.min(1, Math.max(0, (tree[i] - P.treeCover) / (P.treeFull - P.treeCover)));
      const d = Math.max(0, excess[m] - P.tolerance) * w;
      if (d <= 0) return;
      out[i] = heights[i] - d;
      lowered++;
      max = Math.max(max, d);
    });
    const xs = nodes.map((i) => meta.originX + (i % n) * sp), zs = nodes.map((i) => meta.originZ + Math.floor(i / n) * sp);
    patches.push({ nodes: nodes.length, lowered, max, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
  }
  return { heights: out, patches };
}

/** Least-squares plane y = a + bx·x + bz·z through [x, z, y] points. */
function fitPlane(pts) {
  let S = 0, Sx = 0, Sz = 0, Sxx = 0, Szz = 0, Sxz = 0, Sy = 0, Sxy = 0, Szy = 0;
  for (const [x, z, y] of pts) {
    S++; Sx += x; Sz += z; Sxx += x * x; Szz += z * z; Sxz += x * z; Sy += y; Sxy += x * y; Szy += z * y;
  }
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
    - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const M = [[S, Sx, Sz], [Sx, Sxx, Sxz], [Sz, Sxz, Szz]], v = [Sy, Sxy, Szy];
  const D = det3(M);
  if (Math.abs(D) < 1e-9 * S * Sxx * Szz) return null;
  const [a, bx, bz] = [0, 1, 2].map((col) => det3(M.map((row, ri) => row.map((x, ci) => (ci === col ? v[ri] : x)))) / D);
  return { a, bx, bz, at: (x, z) => a + bx * x + bz * z };
}

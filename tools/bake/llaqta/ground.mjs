// The llaqta's ground as a mesh cut exactly to the faces of its wall
// network (./build.mjs): a 0.5 m grid (dense enough for the vertex light;
// the sun comes from the part's sun texture) whose cells are split along
// every network edge and stair outline that crosses them, each piece taking
// the height of the face it lies in. Faces meet the walls on the edge's line
// itself, without the grid's steps; where two faces meet at different heights
// and no wall stands, a vertical strip of earth closes the step.

import { Earcut } from 'three/src/extras/Earcut.js';
import { pruneStubs } from './network.mjs';
import { faces as polygonize, nodeLines } from './planar.mjs';

/** Clips segment ab to the box (Liang–Barsky): [t0, t1] or null. */
function clip(a, b, x0, z0, x1, z1) {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [p, q] of [[-dx, a.x - x0], [dx, x1 - a.x], [-dz, a.z - z0], [dz, z1 - a.z]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return t1 - t0 > 1e-9 ? [t0, t1] : null;
}

/**
 * @param o.cells { x0, z0, nx, nz, step, used(i, j) } the grid of cells to mesh
 * @param o.segs [{ a, b, tag }] the lines faces meet along (tag: { e, t0, t1 } for network edges)
 * @param o.ownerAt (x, z) => owner id at an interior point
 * @param o.cellOwner (i, j) => owner of a cell no line crosses (its centre's)
 * @param o.height (owner, x, z) => y
 * @param o.walled (tag, t, left, right) => whether a wall stands on the line there, between those owners
 * @returns {{ pos: number[], owner: number[], tri: number[], skirts: [{ quad: [[x, y, z] × 4], owner, out: {x, z} }] }}
 */
export function meshCells({ cells, segs, ownerAt, cellOwner, height, walled }) {
  const { x0, z0, nx, nz, step } = cells;
  // Segments by cell.
  const byCell = new Map();
  segs.forEach((s, si) => {
    const i0 = Math.max(0, Math.floor((Math.min(s.a.x, s.b.x) - x0) / step)), i1 = Math.min(nx - 1, Math.floor((Math.max(s.a.x, s.b.x) - x0) / step));
    const j0 = Math.max(0, Math.floor((Math.min(s.a.z, s.b.z) - z0) / step)), j1 = Math.min(nz - 1, Math.floor((Math.max(s.a.z, s.b.z) - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * nx + i;
      let l = byCell.get(k);
      if (!l) byCell.set(k, (l = []));
      l.push(si);
    }
  });
  const pos = [], owner = [], tri = [], skirts = [];
  const index = new Map();
  // Vertices are shared where owners meet at the same height (faces on one
  // level with no wall between them), so no seam shows between them.
  const vert = (o, x, z) => {
    const y = height(o, x, z), key = `${Math.round(x * 2000)}|${Math.round(z * 2000)}|${Math.round(y * 1000)}`;
    let v = index.get(key);
    if (v === undefined) { v = owner.length; index.set(key, v); pos.push(x, y, z); owner.push(o); }
    return v;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!cells.used(i, j)) continue;
    const cx0 = x0 + i * step, cz0 = z0 + j * step, cx1 = cx0 + step, cz1 = cz0 + step;
    const list = byCell.get(j * nx + i);
    const pieces = [];
    for (const si of list ?? []) {
      const s = segs[si], c = clip(s.a, s.b, cx0, cz0, cx1, cz1);
      if (!c) continue;
      const P = (t) => ({ x: s.a.x + (s.b.x - s.a.x) * t, z: s.a.z + (s.b.z - s.a.z) * t });
      pieces.push({ pts: [P(c[0]), P(c[1])], tag: { si, t0: c[0], t1: c[1] } });
    }
    if (!pieces.length) {
      const o = cellOwner(i, j);
      const a = vert(o, cx0, cz0), b = vert(o, cx1, cz0), c = vert(o, cx1, cz1), d = vert(o, cx0, cz1);
      tri.push(a, d, b, b, d, c);
      continue;
    }
    // The cell's own arrangement: its outline and the pieces.
    const square = [{ x: cx0, z: cz0 }, { x: cx1, z: cz0 }, { x: cx1, z: cz1 }, { x: cx0, z: cz1 }, { x: cx0, z: cz0 }];
    let G = nodeLines([{ pts: square, tag: null }, ...pieces], 1e-5);
    G = pruneStubs(G, Infinity);
    const F = polygonize(G);
    for (const f of F.faces) {
      if (f.area < 1e-7 || f.rings.length > 1 && f.area < 1e-6) continue;
      const ring = f.rings[0];
      const flat = [];
      for (const p of ring) flat.push(p.x, p.z);
      const holes = [];
      for (const h of f.rings.slice(1)) { holes.push(flat.length / 2); for (const p of h) flat.push(p.x, p.z); }
      const all = [...ring, ...f.rings.slice(1).flat()];
      const t = Earcut.triangulate(flat, holes.length ? holes : null, 2);
      if (!t.length) continue;
      // The owner: at the centroid of the largest triangle.
      let best = 0, ba = -1;
      for (let k = 0; k < t.length; k += 3) {
        const p = all[t[k]], q = all[t[k + 1]], r = all[t[k + 2]];
        const A = Math.abs((q.x - p.x) * (r.z - p.z) - (r.x - p.x) * (q.z - p.z));
        if (A > ba) { ba = A; best = k; }
      }
      const p = all[t[best]], q = all[t[best + 1]], r = all[t[best + 2]];
      const o = ownerAt((p.x + q.x + r.x) / 3, (p.z + q.z + r.z) / 3);
      f.owner = o;
      const vs = all.map((pt) => vert(o, pt.x, pt.z));
      for (let k = 0; k < t.length; k += 3) {
        // Upward: counter-clockwise seen from above is clockwise in (x, z).
        const P0 = all[t[k]], P1 = all[t[k + 1]], P2 = all[t[k + 2]];
        const cr = (P1.x - P0.x) * (P2.z - P0.z) - (P2.x - P0.x) * (P1.z - P0.z);
        if (cr > 0) tri.push(vs[t[k]], vs[t[k + 2]], vs[t[k + 1]]); else tri.push(vs[t[k]], vs[t[k + 1]], vs[t[k + 2]]);
      }
    }
    // Steps without masonry: a vertical strip between the two faces' heights.
    G.E.forEach((e, ei) => {
      const tg = e.tags.find((x) => x.tag)?.tag;
      if (!tg) return;
      const fl = F.faceOf[2 * ei], fr = F.faceOf[2 * ei + 1];
      if (fl < 0 || fr < 0) return;
      const ol = F.faces[fl].owner, or = F.faces[fr].owner;
      if (ol === undefined || or === undefined || ol === or) return;
      const A = G.V[e.a], B = G.V[e.b];
      // Where along the segment: for the wall test.
      const s = segs[tg.si], len2 = (s.b.x - s.a.x) ** 2 + (s.b.z - s.a.z) ** 2 || 1;
      const tm = (((A.x + B.x) / 2 - s.a.x) * (s.b.x - s.a.x) + ((A.z + B.z) / 2 - s.a.z) * (s.b.z - s.a.z)) / len2;
      if (walled(s.tag, tm, ol, or)) return;
      const hA = [height(ol, A.x, A.z), height(or, A.x, A.z)], hB = [height(ol, B.x, B.z), height(or, B.x, B.z)];
      if (Math.abs(hA[0] - hA[1]) < 0.01 && Math.abs(hB[0] - hB[1]) < 0.01) return;
      // The face of the strip looks to the lower side.
      const left = (hA[0] + hB[0]) > (hA[1] + hB[1]);
      const dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1;
      // Left of the half-edge a → b (x east, z south): (dz, −dx).
      const out = left ? { x: -dz / l, z: dx / l } : { x: dz / l, z: -dx / l };
      const lo = left ? or : ol;
      skirts.push({ quad: [[A.x, Math.max(...hA), A.z], [B.x, Math.max(...hB), B.z], [B.x, Math.min(...hB), B.z], [A.x, Math.min(...hA), A.z]], owner: lo, high: left ? ol : or, out });
    });
  }
  return { pos, owner, tri, skirts };
}

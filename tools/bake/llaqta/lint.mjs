// A quality gate for the llaqta's wall network and its built walls
// (./build.mjs): measures of the faults raster-derived walls showed, printed
// by the bake.
//
// - doubled: length of wall running within 1.5 m of another wall and within
//   15° of parallel, away from where the two touch (1.5 m), counted once per pair;
// - gaps: wall ends that stop 0.2–2.5 m short of another wall ahead of them
//   (along their direction, within 20°); and within reach, in any direction;
// - stubs: walls shorter than 1.5 m;
// - zigzag: corners of more than 30° per 10 m of wall, and runs of three or
//   more such corners within 2 m of each other (steps);
// - faces: count, under the least area, slivers (mean width under 0.8 m).

import { closestOnSeg, rayHit, SegGrid } from './planar.mjs';

const DEG = Math.PI / 180;

/**
 * @param lines [[{x, z}]] polylines (walls)
 * @param o.others [[{x, z}]] other masonry an end may meet (not counted)
 * @param o.band [o0, o1] the masonry's extent across each line (left positive): an end within it meets the wall
 * @param o.otherBand the same for the other masonry
 */
export function lintLines(lines, { touch = 1.5, others = [], band = [0, 0], otherBand = [-0.7, 0.7] } = {}) {
  const segs = [];
  [...lines, ...others].forEach((pts, li) => { for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z); if (L > 1e-3) segs.push({ li, a, b, L, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L }); } });
  const grid = new SegGrid(4);
  segs.forEach((s) => grid.add(s, s.a, s.b));
  const near = (p, li, r) => {
    let d = Infinity;
    for (const s of grid.near(p, r)) {
      if (s.li === li) continue;
      const c = closestOnSeg(p, s.a, s.b), o = (p.x - s.a.x) * s.uz - (p.z - s.a.z) * s.ux;
      const B = s.li >= lines.length ? otherBand : band;
      d = Math.min(d, c.t > 0 && c.t < 1 && o >= B[0] - 0.05 && o <= B[1] + 0.05 ? 0 : c.d);
    }
    return d;
  };
  // Where two lines touch: their shared points.
  const touches = (li, lj, p) => {
    for (const s of grid.near(p, touch)) {
      if (s.li !== lj) continue;
      for (const q of [lines[li][0], lines[li].at(-1)]) if (Math.hypot(q.x - p.x, q.z - p.z) < touch && closestOnSeg(q, s.a, s.b).d < 0.05) return true;
    }
    for (const s of grid.near(p, touch)) {
      if (s.li !== li) continue;
      for (const q of [lines[lj][0], lines[lj].at(-1)]) if (Math.hypot(q.x - p.x, q.z - p.z) < touch && closestOnSeg(q, s.a, s.b).d < 0.05) return true;
    }
    return false;
  };
  let doubled = 0;
  const pairs = new Set();
  for (const s of segs) {
    if (s.li >= lines.length) continue;
    for (let t = 0.25; t < s.L; t += 0.5) {
      const p = { x: s.a.x + s.ux * t, z: s.a.z + s.uz * t };
      for (const q of grid.near(p, 1.5)) {
        if (q.li === s.li || q.li < s.li || q.li >= lines.length) continue;
        if (Math.abs(s.ux * q.ux + s.uz * q.uz) < Math.cos(15 * DEG)) continue;
        const c = closestOnSeg(p, q.a, q.b);
        if (c.d > 1.5 || c.d < 0.05 || c.t <= 0 || c.t >= 1) continue;
        if (touches(s.li, q.li, p)) continue;
        doubled += Math.min(0.5, s.L - t + 0.25); pairs.add(`${s.li},${q.li}`);
        break;
      }
    }
  }
  let gaps = 0, gapsNear = 0, stubs = 0, corners = 0, steps = 0, total = 0;
  lines.forEach((pts, li) => {
    let L = 0;
    for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
    total += L;
    if (L < 1.5) stubs++;
    for (const [p, q] of [[pts[0], pts[1]], [pts.at(-1), pts.at(-2)]]) {
      if (!q) continue;
      const dn = near(p, li, 2.5);
      if (dn > 0.2 && dn < 2.5) gapsNear++;
      if (dn <= 0.2) continue;
      const l = Math.hypot(p.x - q.x, p.z - q.z) || 1, ux = (p.x - q.x) / l, uz = (p.z - q.z) / l;
      let t = Infinity;
      for (const a of [-0.35, 0, 0.35]) {
        const v = { x: ux * Math.cos(a) - uz * Math.sin(a), z: ux * Math.sin(a) + uz * Math.cos(a) };
        for (const s of grid.near(p, 2.5)) if (s.li !== li) t = Math.min(t, rayHit(p, v, s.a, s.b));
      }
      if (t > 0.2 && t <= 2.5) gaps++;
    }
    const turns = [];
    for (let k = 1; k + 1 < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], c = pts[k + 1];
      const t = Math.abs(Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)));
      if (t > 30 * DEG) turns.push(k);
    }
    corners += turns.length;
    // Steps: three or more corners in a row, each within 2 m of the last.
    let run = 1;
    for (let i = 1; i < turns.length; i++) {
      const a = pts[turns[i - 1]], b = pts[turns[i]];
      if (Math.hypot(b.x - a.x, b.z - a.z) < 2) { run++; if (run === 3) steps++; } else run = 1;
    }
  });
  return { count: lines.length, length: total, doubled, doubledPairs: pairs.size, gaps, gapsNear, stubs, corners10: total ? (corners / total) * 10 : 0, steps };
}

/** @param faces [{ area, perimeter }] */
export function lintFaces(faces, { minArea = 4, minWidth = 0.8 } = {}) {
  return { count: faces.length, small: faces.filter((f) => f.area < minArea).length, slivers: faces.filter((f) => (2 * f.area) / f.perimeter < minWidth).length };
}

export const lintText = (l) => `${l.count} walls, ${l.length.toFixed(0)} m; doubled ${l.doubled.toFixed(0)} m (${l.doubledPairs} pairs), gaps ${l.gaps} ahead (${l.gapsNear} within reach), stubs ${l.stubs}, ${l.corners10.toFixed(2)} corners per 10 m, ${l.steps} stepped runs`;

/**
 * The hillside against the walls and its surface classes:
 * - above: length of wall (sampled every 0.5 m) with the hillside 0.3 or
 *   0.9 m before its face standing more than 5 cm above its top;
 * - heaped: length of wall whose ground 0.3 m before its face stands more
 *   than `heap` above the foot it was designed to (the face before it, or
 *   the measured ground where the scan sees the hillside; footAt NaN where
 *   there is no foot to measure against);
 * - unclassified: hillside inside the site's outline that no rule gives a
 *   surface (grass, bank, rock, lane), m²; of hillside m².
 * @param o.spans [{ line, a, b, top(s) → y or null (a cut wall: its top is the ground's) }], the high side on the line's left
 */
export function lintHillside({ spans, ownerAt, groundAt, footAt, classified, inside, nodes, heap = 0.5 }) {
  let above = 0, heaped = 0, unclassified = 0, area = 0;
  const where = [];
  for (const { line, a, b, top } of spans) {
    for (let s = a + 0.25; s < b; s += 0.5) {
      const T = top(s), p = line.at(s, -0.3), q = line.at(s, -0.9);
      const op = ownerAt(p.x, p.z), oq = ownerAt(q.x, q.z), gp = groundAt(p.x, p.z);
      if (T !== null && ((op === -1 && gp > T + 0.05) || (oq === -1 && groundAt(q.x, q.z) > T + 0.05))) { above += 0.5; where.push({ kind: 'above', x: p.x, z: p.z, by: Math.max(gp, groundAt(q.x, q.z)) - T }); }
      if (op >= -1 && gp - footAt(op, p.x, p.z) > heap) { heaped += 0.5; where.push({ kind: "heaped", x: p.x, z: p.z, by: gp - footAt(op, p.x, p.z), owner: op, end: Math.min(s - a, b - s) }); }
    }
  }
  const { nx, nz, X, Z, S, hill } = nodes;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!hill(j * nx + i)) continue;
    const x = X(i), z = Z(j);
    if (!inside(x, z)) continue;
    area += S * S;
    if (!classified(x, z)) unclassified += S * S;
  }
  return { above, heaped, unclassified, area, heap, where };
}

export const lintHillsideText = (l) => `${l.above.toFixed(0)} m of wall with the hillside above its top, ${l.heaped.toFixed(0)} m with ground heaped over ${l.heap} m above its foot; ${l.unclassified.toFixed(0)} m² of ${l.area.toFixed(0)} m² of hillside in the outline unclassified`;

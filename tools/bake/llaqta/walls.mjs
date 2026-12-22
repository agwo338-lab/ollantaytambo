// Masonry of the llaqta's wall network (./build.mjs): retaining walls along
// the network's edges, a battered face on the lower side with a stone head
// on the upper, as tall as the step between the two faces.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * A retaining wall along line L (the upper side on its left) between arc
 * lengths s0 and s1: the face battered back from foot(s) to top(s), the head
 * `head` m wide, end faces, and a back from the head down to behind(s), the
 * ground there, so that a wall whose fill has sunk or slopes away stands as a
 * wall and not as a sheet. The face leans from plane(s), a height at least the
 * head's that changes only gently along the wall: a head that steps up or down
 * then leaves the face in one plane (from the head's own height it would step
 * sideways with it), and stands shift(s) m further out. Each span between the line's corners keeps its own
 * vertices, so its faces stay flat for the sun atlas.
 * @returns {{ pieces: [{ a, b, geometry }] }} per span (a, b: its arc
 *   lengths; the end faces with the first and last), indexed BufferGeometries
 *   with normals
 */
export function wallMesh(L, s0, s1, { top, foot, batter, head, plane = top, shift = () => 0, behind = null, step = 1, rise = 1 }) {
  const cuts = [s0, ...L.breaks.filter((b) => b > s0 + 0.05 && b < s1 - 0.05), s1];
  const lean = typeof batter === 'function' ? batter : () => batter; // tangent of the face's lean at s
  const pieces = [];
  const P3 = (s, o, y) => { const q = L.at(s, o); return [q.x, y, q.z]; };
  const quadGrid = (cols, rows, at, outward) => {
    const pos = [], idx = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) pos.push(...at(i, j));
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i + 1 < cols; i++) {
      const a = j * cols + i;
      idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const nn = g.attributes.normal.array;
    let dot = 0;
    for (let k = 0; k < nn.length; k += 3) dot += nn[k] * outward[0] + nn[k + 1] * outward[1] + nn[k + 2] * outward[2];
    if (dot < 0) {
      const ix = g.index.array;
      for (let t = 0; t < ix.length; t += 3) { const s = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s; }
      g.computeVertexNormals();
    }
    return g;
  };
  // Each span reads top and foot inside itself: where the face above changes
  // at a corner, the head steps there, closed by a joint face.
  const inside = (f, a, b) => (s) => f(Math.min(b - 1e-4, Math.max(a + 1e-4, s)));
  const outer = { top, foot };
  for (let c = 0; c + 1 < cuts.length; c++) {
    const a = cuts[c], b = cuts[c + 1];
    const top = inside(outer.top, a, b), foot = inside(outer.foot, a, b);
    const ns = Math.max(1, Math.ceil((b - a) / step));
    const Ss = Array.from({ length: ns + 1 }, (_, i) => a + ((b - a) * i) / ns);
    const ny = Math.max(1, Math.ceil(Math.max(...Ss.map((s) => top(s) - foot(s))) / rise));
    const mid = L.at((a + b) / 2), mo = L.at((a + b) / 2, -1);
    const out = [mo.x - mid.x, 0.25, mo.z - mid.z];
    const parts = [], off = (s, y) => -(Math.max(plane(s), top(s)) - y) * lean(Math.min(b - 1e-4, Math.max(a + 1e-4, s))) - shift(s);
    parts.push(quadGrid(Ss.length, ny + 1, (i, j) => { const s = Ss[i], t = top(s), y = foot(s) + ((t - foot(s)) * j) / ny; return P3(s, off(s, y), y); }, out));
    parts.push(quadGrid(Ss.length, 3, (i, j) => { const s = Ss[i], o = off(s, top(s)); return P3(s, o + ((head - o) * j) / 2, top(s)); }, [0, 1, 0]));
    if (behind) {
      const low = Ss.map((s) => Math.min(behind(Math.min(b - 1e-4, Math.max(a + 1e-4, s))), top(s)));
      if (Ss.some((s, i) => top(s) - low[i] > 0.05)) parts.push(quadGrid(Ss.length, 2, (i, j) => P3(Ss[i], head, j ? top(Ss[i]) : low[i] - 0.15), [mid.x - mo.x, 0, mid.z - mo.z]));
    }
    pieces.push({ a, b, parts, off, top, foot });
  }
  for (let c = 1; c < pieces.length; c++) {
    const s = cuts[c], A = pieces[c - 1], B = pieces[c], ta = A.top(s), tb = B.top(s);
    if (Math.abs(ta - tb) < 0.005) continue;
    // The higher span's end above the lower's head, facing along the lower.
    const [hi, lo, sg] = ta > tb ? [A, tb, 1] : [B, ta, -1], t = Math.max(ta, tb);
    const q = L.at(s - 0.01 * sg), d = L.at(s); // (from inside the wall outward: past the line's end there is no point to look to)
    hi.parts.push(quadGrid(2, 2, (i, j) => { const y = lo + (t - lo) * j; return P3(s, i ? head : hi.off(s, y), y); }, [d.x - q.x, 0, d.z - q.z]));
  }
  for (const [s, sg] of [[s0, -1], [s1, 1]]) {
    const { top, foot, off } = sg < 0 ? pieces[0] : pieces.at(-1);
    const t = top(s), ny = Math.max(1, Math.ceil((t - foot(s)) / rise));
    const q = L.at(s - 0.01 * sg), d = L.at(s); // (from inside the wall outward: past the line's end there is no point to look to)
    (sg < 0 ? pieces[0] : pieces.at(-1)).parts.push(quadGrid(2, ny + 1, (i, j) => { const y = foot(s) + ((t - foot(s)) * j) / ny; return P3(s, i ? head : off(s, y), y); }, [d.x - q.x, 0, d.z - q.z]));
  }
  return { pieces: pieces.map((p) => ({ a: p.a, b: p.b, geometry: mergeGeometries(p.parts) })) };
}

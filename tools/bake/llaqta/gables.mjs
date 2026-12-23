// The ties of a roof to its gables (Bingham 1948: 31-32; 1913: 455-456):
// purlins under the mat, running out over the gables, each tied down to a
// thin slab with a bored eye, let into the gable at right angles to its slope
// with its end flush. The pegs lower on the gable, and the cords from them
// over the thatch, are the shared building's (../parts/town.mjs).

import * as THREE from 'three';
import { eaveSection } from '../town/shapes.mjs';
import { cord, log, piercedSlab, turns } from './fixtures.mjs';

/**
 * In the building's frame (../parts/town.mjs building(): x along its length
 * from the first gable's outer face, z from the back's outer face).
 * @param o.t gable thickness; o.batter its outer face's lean, m per m;
 *   o.ends whether each gable is the building's own; o.roof the roof's
 *   parameters; o.peg the pegs' spacing up the slope; P MP_TRAPPINGS.gable
 * @returns {{ purlins, ends, eyes, cords }} geometries
 */
export function gableTies({ L, depth, eave, pitch, t, batter, ends = [true, true], roof: R, peg, seed = 1 }, P) {
  const out = { purlins: [], ends: [], eyes: [], cords: [] };
  const tan = Math.tan(pitch), cos = Math.cos(pitch), sin = Math.sin(pitch), S = eaveSection({ eave, pitch, ledge: R.ledge, plate: R.plate, rafter: R.rafterDiameter });
  const lean = eave * batter, r = P.purlin / 2, [deep, wide, thick] = P.eye, [bore, inset] = P.hole;
  // The highest are kept from meeting those of the other slope inside the gable.
  const first = 0.35, last = (depth / 2 - 0.07 - deep * sin) / cos, n = Math.max(1, Math.min(P.perSlope, 1 + Math.floor((last - first) / 0.6)));
  const pegs = []; for (let s = peg / 2; s * cos < depth / 2 - 0.2; s += peg) pegs.push(s - 0.25 * sin);
  for (let i = 0; i < n; i++) {
    // Clear of the pegs, which stand a hand below the slope.
    let s = n > 1 ? first + (i * (last - first)) / (n - 1) : (first + last) / 2;
    for (const q of pegs) if (Math.abs(s - q) < 0.24) s = q + (s >= q && q + 0.24 < last + 0.1 ? 0.24 : -0.24);
    if (s < 0.25 || s > last + 0.12) continue;
    for (const side of [0, 1]) {
      // (z, y) on this slope: a up it, d into the wall at right angles to it; the origin on the mat's underside.
      const at = (a, d) => { const z = (s + a) * cos + d * sin, y = eave + S.raise + ((s + a) * cos - lean) * tan - d * cos; return [side ? depth - z : z, y]; };
      const c = at(0, r + 0.01), k = seed + i * 7 + side * 3, x0 = -(R.verge[0] - 0.07 - 0.05 * (((k * 37) % 10) / 10));
      const pole = (xa, xb) => { const g = log([xa, c[1], c[0]], [xb, c[1], c[0]], [r, r * 0.94], { bend: 0.004, sides: 6, seed: k, step: 3 }); out.purlins.push(g.bark); return g.ends; };
      pole(t, L - t);
      for (const e of [0, 1]) {
        if (!ends[e]) continue;
        const X = (x) => (e ? L - x : x), face = (y) => y * batter;
        out.ends.push(pole(X(x0), X(face(c[1]) + 0.03)));
        // The slab, its eye's axis across the wall; the outline keeps its corners rough.
        const top = 2 * r + 0.035 - inset, j = (q) => 0.012 * (((k * 13 + q * 29) % 17) / 17 - 0.5), h = wide / 2;
        const outline = [[-h + 0.02 + j(1), top], [-h + j(2), top + 0.03], [-h + j(3), top + deep], [h + j(4), top + deep], [h + j(5), top + 0.025], [h - 0.025 + j(6), top]];
        const flip = (e === 0) !== (side === 1); // which way round the slope and the outward direction turn
        const P3 = (a, d, q) => { const [z, y] = at(flip ? -a : a, d); return [X(face(y) - q), y, z]; };
        const ccw = [...outline].reverse();
        out.eyes.push(piercedSlab({ at: P3, outline: orient(ccw), hole: { a: 0, b: top + inset, r: bore / 2 }, c: [0.02 - thick, 0.02], back: false }));
        // The cord: out through the eye, up either side of the purlin and round it.
        const b = P.cord / 2, xo = 0.045, eye = top + inset;
        for (const w of [-1, 1]) out.cords.push(cord([P3(w * 0.008, eye, -0.03), P3(w * 0.012, eye - 0.004, xo - 0.012), P3(w * r * 0.85, r, xo)], b, 3));
        const [z, y] = c; out.cords.push(turns([X(face(y) - xo), y, z], [1, 0, 0], r, 0.05, b * 1.4, 5));
      }
    }
  }
  return out;
}

/** An outline counter-clockwise. */
function orient(l) {
  const area = l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  return area > 0 ? l : [...l].reverse();
}

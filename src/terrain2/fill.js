// The values of a terrain v2 layer over a rectangle of a clipmap level's
// nodes, from the finest loaded level of the layer (as fillNode reads one
// node): src/terrain2/index.js fills its level textures with it. Kept apart
// from the viewer (no three.js) and written for speed, since the rows and
// columns coming into the levels are filled every frame the camera moves:
// each source level's nodes over the rectangle are gathered once, and the
// coarser levels are interpolated separably with the weights of each column
// and row worked out once. The arithmetic is that of sampleLevel and the
// bake's [1 2 1] filter, in the same order, so the values are the same.
import { cr, LAYERS, TILE, tileValue } from '../shared/terrain2.js';

/**
 * @param store the loaded tiles (createStore)
 * @param levels the stored levels of each layer ({ h: [...], m: [...], ... })
 * @param bounds the site m the tiles lie within ({ x0, x1, z0, z1 })
 * @returns fill(layer, L, i0, i1, j0, j1): Float32Array of the layer's
 *   channels at level L's nodes i0 ≤ i < i1, j0 ≤ j < j1 (row-major), NaN
 *   where nothing is loaded
 */
export function createFill(store, levels, bounds) {
  // The order levels are read in for level L: the finest at or below it first, then the coarser ones.
  const order = (layer, L) => [...levels[layer].filter((k) => k <= L).reverse(), ...levels[layer].filter((k) => k > L)];

  /**
   * Level k's nodes gi = a0 + a·d (0 ≤ a < gw), gj = b0 + b·d (0 ≤ b < gh)
   * into g (gw × gh × ch, row-major), NaN where their tile is not loaded.
   */
  function gather(layer, k, ch, a0, gw, b0, gh, d) {
    const g = new Float32Array(gw * gh * ch).fill(NaN);
    // Tile by tile: the nodes x0 ≤ x < x1 (of gw) that lie in tile column tx.
    const span = (lo, n, t) => [Math.max(0, Math.ceil((t * TILE - lo) / d)), Math.min(n, Math.ceil(((t + 1) * TILE - lo) / d))];
    // Only where tiles can be (within the bounds).
    const w = TILE * 2 ** k, X0 = Math.floor(bounds.x0 / w), X1 = Math.floor(bounds.x1 / w), Z0 = Math.floor(bounds.z0 / w), Z1 = Math.floor(bounds.z1 / w);
    for (let tz = Math.max(Z0, Math.floor(b0 / TILE)), tz1 = Math.min(Z1, Math.floor((b0 + (gh - 1) * d) / TILE)); tz <= tz1; tz++) {
      const [y0, y1] = span(b0, gh, tz);
      for (let tx = Math.max(X0, Math.floor(a0 / TILE)), tx1 = Math.min(X1, Math.floor((a0 + (gw - 1) * d) / TILE)); tx <= tx1; tx++) {
        const [x0, x1] = span(a0, gw, tx);
        const t = store.get(layer, k, tx, tz);
        if (!t || x1 <= x0 || y1 <= y0) continue;
        for (let b = y0; b < y1; b++) {
          const at = (b0 + b * d - tz * TILE) * TILE + a0 - tx * TILE; // + x·d: the node's index in its tile
          if (t.q) {
            const { q, base, step } = t;
            for (let x = x0; x < x1; x++) g[b * gw + x] = base + q[at + x * d] * step;
          } else if (t.rgbe) {
            for (let x = x0; x < x1; x++) for (let c = 0; c < ch; c++) g[(b * gw + x) * ch + c] = tileValue(t, at + x * d, c, ch);
          } else {
            for (let x = x0; x < x1; x++) {
              const s = (at + x * d) * ch, o = (b * gw + x) * ch;
              for (let c = 0; c < ch; c++) g[o + c] = t[s + c];
            }
          }
        }
      }
    }
    return g;
  }

  return function fill(layer, L, i0, i1, j0, j1) {
    const ch = LAYERS[layer].channels, w = i1 - i0, hgt = j1 - j0;
    const out = new Float32Array(w * hgt * ch).fill(NaN);
    let left = w * hgt;
    for (const k of order(layer, L)) {
      if (!left) break;
      if (k < L && layer !== 'h') {
        // A finer level, filtered down ([1 2 1]² about each node, as the
        // bake filters its coarse levels) so thin features such as a road's
        // paint do not alias into dots; the feature code is the node's own.
        const st = 2 ** (L - k), d = st >> 1, gw = 2 * w + 1, gh = 2 * hgt + 1;
        const g = gather(layer, k, ch, i0 * st - d, gw, j0 * st - d, gh, d);
        for (let j = 0; j < hgt; j++) {
          for (let i = 0; i < w; i++) {
            const o = (j * w + i) * ch;
            if (!Number.isNaN(out[o])) continue;
            const ce = ((2 * j + 1) * gw + 2 * i + 1) * ch;
            if (Number.isNaN(g[ce])) continue;
            let wsum = 0;
            for (let c = 0; c < ch; c++) out[o + c] = 0;
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
              const b = ce + (dj * gw + di) * ch;
              if (Number.isNaN(g[b])) continue;
              const wt = (2 - (di & 1)) * (2 - (dj & 1));
              for (let c = 0; c < ch; c++) out[o + c] += wt * g[b + c];
              wsum += wt;
            }
            for (let c = 0; c < ch; c++) out[o + c] /= wsum;
            if (layer === 'm') out[o + 3] = g[ce + 3];
            left--;
          }
        }
        continue;
      }
      if (k <= L) {
        const st = 2 ** (L - k), g = gather(layer, k, ch, i0 * st, w, j0 * st, hgt, st);
        for (let o = 0, n = w * hgt; o < n; o++) {
          if (!Number.isNaN(out[o * ch]) || Number.isNaN(g[o * ch])) continue;
          for (let c = 0; c < ch; c++) out[o * ch + c] = g[o * ch + c];
          left--;
        }
        continue;
      }
      // A coarser level, interpolated: its nodes over the rectangle gathered
      // first, then each needed row interpolated along x (kept in double),
      // then along z.
      const f = 2 ** (k - L), cubic = layer === 'h', m = cubic ? 2 : 1;
      const a0 = Math.floor(i0 / f) - m, a1 = Math.floor((i1 - 1) / f) + m + 1, b0 = Math.floor(j0 / f) - m, b1 = Math.floor((j1 - 1) / f) + m + 1;
      const gw = a1 - a0 + 1, gh = b1 - b0 + 1, g = gather(layer, k, ch, a0, gw, b0, gh, 1);
      const ai = new Int32Array(w), us = new Float64Array(w);
      for (let i = 0; i < w; i++) { const fx = (i0 + i) / f; ai[i] = Math.floor(fx) - a0; us[i] = fx - Math.floor(fx); }
      // R[b][i][c]: row b of g interpolated along x at column i.
      const R = new Float64Array(gh * w * ch);
      for (let b = 0; b < gh; b++) {
        for (let i = 0; i < w; i++) {
          const u = us[i], at = (b * gw + ai[i]) * ch, o = (b * w + i) * ch;
          for (let c = 0; c < ch; c++) {
            const p = g[at + c];
            if (cubic) R[o + c] = u === 0 ? p : cr(g[at - ch + c], p, g[at + ch + c], g[at + 2 * ch + c], u);
            else R[o + c] = p * (1 - u) + g[at + ch + c] * u;
          }
        }
      }
      for (let j = 0; j < hgt; j++) {
        const fz = (j0 + j) / f, bj = Math.floor(fz) - b0, v = fz - Math.floor(fz);
        for (let i = 0; i < w; i++) {
          const o = (j * w + i) * ch;
          if (!Number.isNaN(out[o])) continue;
          const u = us[i], r = (bj * w + i) * ch, rs = w * ch;
          let ok = true;
          for (let c = 0; c < ch && ok; c++) {
            let val;
            if (cubic) val = v === 0 ? R[r + c] : cr(R[r - rs + c], R[r + c], R[r + rs + c], R[r + 2 * rs + c], v);
            else if (u === 0 && v === 0) val = g[((bj) * gw + ai[i]) * ch + c];
            else val = R[r + c] * (1 - v) + R[r + rs + c] * v;
            if (Number.isNaN(val)) ok = false; else out[o + c] = val;
          }
          if (ok) left--; else for (let c = 0; c < ch; c++) out[o + c] = NaN;
        }
      }
    }
    return out;
  };
}

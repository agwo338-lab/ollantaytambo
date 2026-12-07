// Turns a shadow texture's sun samples into a signed distance field.
//
// The bake traces k×k samples per texel, each lit, unlit or empty (no surface
// below it). Storing the lit fraction per texel and filtering it bilinearly
// gives wavy edges up close: interpolated coverage is not linear across a
// straight edge. Distance is, so the field below stores, per texel, the
// signed distance from the texel centre to the nearest shadow edge (positive
// in sun), and the runtime takes the 0.5 contour of the filtered field: a
// straight edge stays straight at any magnification. Empty samples take the
// side of the nearest traced sample, so a part's outline adds no edges.

const INF = 1e20;

/**
 * Exact squared Euclidean distance transform, in place: each cell becomes the
 * squared distance to the nearest cell that was 0 (Felzenszwalb &
 * Huttenlocher, "Distance transforms of sampled functions", Theory of
 * Computing 8, 2012). Cells far from any are left near INF.
 */
function edt(grid, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), z = new Float64Array(n + 1);
  const v = new Int32Array(n);
  const line = (offset, stride, length) => {
    v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = grid[offset];
    for (let q = 1, k = 0; q < length; q++) {
      f[q] = grid[offset + q * stride];
      let s;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
      } while (s <= z[k] && --k > -1);
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    for (let q = 0, k = 0; q < length; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      grid[offset + q * stride] = f[r] + (q - r) * (q - r);
    }
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
}

export const LIT = 1, UNLIT = 0, EMPTY = 2;

/**
 * @param samples Uint8Array of (width·k)×(height·k) samples, row-major, each
 *   LIT, UNLIT or EMPTY.
 * @param range distance in texels mapped to the full 0–255 span on each side.
 * @returns Uint8Array width×height: 128 + distance (texels) · 127.5 / range.
 */
export function shadowField(samples, width, height, k, range = 4) {
  const W = width * k, H = height * k, N = W * H;
  const toLit = new Float32Array(N), toUnlit = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    toLit[i] = samples[i] === LIT ? 0 : INF;
    toUnlit[i] = samples[i] === UNLIT ? 0 : INF;
  }
  edt(toLit, W, H);
  edt(toUnlit, W, H);
  // Signed distance (in samples) at sample i. The edge between a lit and an
  // unlit neighbour lies half a sample from each; empty samples sit on the
  // bisector between the nearest lit and the nearest unlit sample.
  const signed = (i) => {
    const a = Math.sqrt(toLit[i]), b = Math.sqrt(toUnlit[i]);
    if (samples[i] === LIT) return b - 0.5;
    if (samples[i] === UNLIT) return 0.5 - a;
    return (b - a) / 2;
  };
  // Value at the texel centre: the mean of the one (odd k) or four (even k)
  // samples nearest it.
  const lo = Math.floor((k - 1) / 2), hi = Math.ceil((k - 1) / 2);
  const out = new Uint8Array(width * height);
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      let s = 0, n = 0;
      for (const sy of lo === hi ? [lo] : [lo, hi]) {
        for (const sx of lo === hi ? [lo] : [lo, hi]) { s += signed((ty * k + sy) * W + tx * k + sx); n++; }
      }
      const d = s / n / k; // texels
      out[ty * width + tx] = Math.round(Math.min(255, Math.max(0, 128 + (d * 127.5) / range)));
    }
  }
  return out;
}

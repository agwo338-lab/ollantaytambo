// A surveyed ground stored as a grid (tools/saqsaywaman/plan.py): heights in
// the survey's own frame, read in the scene's.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { SITE_DATA } from '../../src/shared/config.js';

/**
 * @param name file of data/sites/<site>/terrain/
 * @param frame { ax, az }: survey metres (X, Y) to scene: x = ax · (X, Y, 1), z = az · (X, Y, 1)
 * @returns { at(x, z) (bilinear; null where the survey saw nothing), inside(x, z) (m to the nearest unseen point or the grid's edge, at most `far`), step }
 */
export function surveyGrid(name, { ax, az }, far = 60) {
  const meta = JSON.parse(readFileSync(`${SITE_DATA}/terrain/${name}.json`, 'utf8')), { width: w, height: h, step, base } = meta, [X0, Y0] = meta.origin;
  const raw = inflateSync(readFileSync(`${SITE_DATA}/terrain/${name}.bin`)), n = w * h, H = new Float32Array(n);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0, v = 0; i < w; i++, k++) { v += ((raw[k] | (raw[k + n] << 8)) << 16) >> 16; H[k] = v < 0 ? NaN : base + v / 100; }
  const det = ax[0] * az[1] - ax[1] * az[0];
  const cell = (x, z) => { const a = x - ax[2], b = z - az[2]; return [((a * az[1] - b * ax[1]) / det - X0) / step, ((b * ax[0] - a * az[0]) / det - Y0) / step]; };
  // Distance to the survey's edge, by chamfer passes.
  const D = new Float32Array(n), d1 = step, d2 = step * Math.SQRT2;
  for (let k = 0; k < n; k++) { const i = k % w, j = (k / w) | 0; D[k] = Number.isNaN(H[k]) ? 0 : Math.min(far, (i + 1) * step, (w - i) * step, (j + 1) * step, (h - j) * step); }
  for (let k = w; k < n; k++) { const i = k % w; if (i) D[k] = Math.min(D[k], D[k - 1] + d1, D[k - w - 1] + d2); D[k] = Math.min(D[k], D[k - w] + d1); if (i < w - 1) D[k] = Math.min(D[k], D[k - w + 1] + d2); }
  for (let k = n - w - 1; k >= 0; k--) { const i = k % w; if (i < w - 1) D[k] = Math.min(D[k], D[k + 1] + d1, D[k + w + 1] + d2); D[k] = Math.min(D[k], D[k + w] + d1); if (i) D[k] = Math.min(D[k], D[k + w - 1] + d2); }
  const read = (A, x, z, out) => {
    const [u, v] = cell(x, z), i = Math.floor(u), j = Math.floor(v);
    if (!(i >= 0 && j >= 0 && i < w - 1 && j < h - 1)) return out;
    const k = j * w + i, s = u - i, t = v - j, r = (A[k] * (1 - s) + A[k + 1] * s) * (1 - t) + (A[k + w] * (1 - s) + A[k + w + 1] * s) * t;
    return Number.isNaN(r) ? out : r;
  };
  return { at: (x, z) => read(H, x, z, null), inside: (x, z) => read(D, x, z, 0), step };
}

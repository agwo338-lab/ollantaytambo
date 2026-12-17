// The neighbouring crowns' shade on a tree (./worker.js): the transmittance
// along the sun's ray from a point of its crown through the crowns placed
// round it (their envelopes, src/shared/terrain2/crown.js), its own left
// out. Pure: no three.js, nothing downloaded.
//
// Every ray of a chunk runs in the same direction, so the crowns are binned
// once by where they stand seen from the sun: each envelope's silhouette,
// projected along the sun onto a plane across it, is entered in the cells of
// a grid of GRID m on that plane that its bounding box meets, and a ray
// tests only the crowns entered in the cell its origin projects into. A ray
// meets an envelope only where its origin projects inside the silhouette
// (an ellipse inside the box), so the crowns it meets are among those, and
// chordLength gives each its share as before. Ten or so tests a ray instead
// of the few hundred cells a march along it visited.
import { chordLength } from '../../shared/terrain2/crown.js';

const GRID = 2; // m, the cells on the plane across the sun

/**
 * The crowns `e` ([x, y, z, a, b] each, at i · 5) with `use[i]` set, binned
 * by their silhouettes seen from the sun `sun` (unit vector towards it, above
 * the horizon). Returns the bins and the plane's axes.
 */
export function binBySun(e, use, sun) {
  const [sx, sy, sz] = sun, h = Math.hypot(sx, sz) || 1;
  // u: horizontal across the sun; v = s × u, in the plane of the sun and the vertical.
  const ux = -sz / h, uz = sx / h;
  const vx = sy * uz, vy = sz * ux - sx * uz, vz = -sy * ux;
  const n = use.length;
  const pu = new Float64Array(n), pv = new Float64Array(n), hu = new Float64Array(n), hv = new Float64Array(n);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  const vh = vx * vx + vz * vz, vv = vy * vy;
  for (let i = 0; i < n; i++) {
    if (!use[i]) continue;
    const o = i * 5, a = e[o + 3], b = e[o + 4];
    pu[i] = e[o] * ux + e[o + 2] * uz;
    pv[i] = e[o] * vx + e[o + 1] * vy + e[o + 2] * vz;
    // The silhouette's half-extents along u and v (the support function of the spheroid), a little widened.
    hu[i] = a + 1e-4;
    hv[i] = Math.sqrt(a * a * vh + b * b * vv) + 1e-4;
    u0 = Math.min(u0, pu[i] - hu[i]); u1 = Math.max(u1, pu[i] + hu[i]);
    v0 = Math.min(v0, pv[i] - hv[i]); v1 = Math.max(v1, pv[i] + hv[i]);
  }
  if (u0 > u1) return { empty: true };
  const gw = Math.floor((u1 - u0) / GRID) + 1, gh = Math.floor((v1 - v0) / GRID) + 1;
  const start = new Int32Array(gw * gh + 1);
  const span = (i) => [Math.floor((pu[i] - hu[i] - u0) / GRID), Math.floor((pu[i] + hu[i] - u0) / GRID), Math.floor((pv[i] - hv[i] - v0) / GRID), Math.floor((pv[i] + hv[i] - v0) / GRID)];
  for (let i = 0; i < n; i++) {
    if (!use[i]) continue;
    const [a0, a1, b0, b1] = span(i);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) start[b * gw + a + 1]++;
  }
  for (let c = 0; c < gw * gh; c++) start[c + 1] += start[c];
  const ids = new Int32Array(start[gw * gh]), fill = start.slice(0, gw * gh);
  for (let i = 0; i < n; i++) {
    if (!use[i]) continue;
    const [a0, a1, b0, b1] = span(i);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) ids[fill[b * gw + a]++] = i;
  }
  return { e, sun, ux, uz, vx, vy, vz, u0, v0, gw, gh, start, ids };
}

/** The transmittance along the sun's ray from (x, y, z) through the binned crowns (B, binBySun), crown `own` left out; sigma the extinction. */
export function sunTransmittance(B, x, y, z, own, sigma) {
  if (B.empty) return 1;
  const a = Math.floor((x * B.ux + z * B.uz - B.u0) / GRID), b = Math.floor((x * B.vx + y * B.vy + z * B.vz - B.v0) / GRID);
  if (a < 0 || b < 0 || a >= B.gw || b >= B.gh) return 1;
  const c = b * B.gw + a, [sx, sy, sz] = B.sun;
  let tau = 0;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) {
    const i = B.ids[k];
    if (i !== own) tau += chordLength(x, y, z, sx, sy, sz, B.e, i * 5);
  }
  return Math.exp(-sigma * tau);
}

// Tiles hidden behind the land. The camera's frustum alone keeps every tile
// in front of the eye, down to the last valley; in mountains most of them
// lie behind a ridge. From the loaded terrain's vertices a coarse grid keeps
// each cell's lowest ground; round the eye, along each of BINS bearings, the
// steepest line of sight over that ground is kept as it grows with distance
// (the horizon). A tile is hidden where its highest point lies under the
// horizon in front of it on every bearing it spans.
//
// It errs towards drawing: occluders are cells' lowest vertices, less
// `margin` for the simplified levels drawn far off, and the eye is taken
// `lift` m higher than it is (what is seen from a point is seen from any
// point straight above it), which covers its moves between two updates.
// Everything stands in the drawn frame; heights drop with distance by the
// Earth's curvature as the shader draws them. Pure arithmetic: no three.js.

const BINS = 720;
const FIRST = 60; // m from the eye to the first sample
const margin = (d) => 2 + 0.001 * d; // m, above the simplified levels' error at that distance

// Sample distances: every 50 m, then every 4 % of the distance.
function distances(reach) {
  const out = [];
  for (let d = FIRST; d < reach; d += Math.max(50, 0.04 * d)) out.push(d);
  return Float32Array.from(out);
}

/** @param box { x0, x1, z0, z1 } the ground the grid covers; cell: its cells, m; curvature: m of drop per m² */
export function createHorizon(box, curvature, cell = 100) {
  const w = Math.ceil((box.x1 - box.x0) / cell), h = Math.ceil((box.z1 - box.z0) / cell);
  const low = new Float32Array(w * h).fill(Infinity);
  const D = distances(Math.hypot(box.x1 - box.x0, box.z1 - box.z0)), S = D.length;
  const drop = D.map((d) => d * d * curvature + margin(d));
  const sin = new Float32Array(BINS), cos = new Float32Array(BINS);
  for (let b = 0; b < BINS; b++) { const a = ((b + 0.5) / BINS) * 2 * Math.PI; sin[b] = Math.sin(a); cos[b] = Math.cos(a); }
  // Per bearing and sample: the steepest slope from the eye up to that sample.
  const over = new Float32Array(BINS * S).fill(-Infinity);
  let ex = NaN, ey = NaN, ez = NaN, version = 0, done = -1, stamp = 0;

  return {
    /** Changes whenever the horizon does: what was asked of `hides` holds until then. */
    get stamp() { return stamp; },

    /**
     * Adds terrain vertices: flat xyz `array` (every `stride`), placed by a
     * matrix without rotation: scale and offset. Each counts in every cell
     * within `spacing` (the mesh's, m) of it, whose ground its triangles reach.
     */
    add(array, stride, scale, offset, spacing) {
      for (let i = 0; i < array.length; i += stride) {
        const x = array[i] * scale.x + offset.x - box.x0, z = array[i + 2] * scale.z + offset.z - box.z0, y = array[i + 1] * scale.y + offset.y;
        const c0 = Math.max(0, Math.floor((x - spacing) / cell)), c1 = Math.min(w - 1, Math.floor((x + spacing) / cell));
        const r0 = Math.max(0, Math.floor((z - spacing) / cell)), r1 = Math.min(h - 1, Math.floor((z + spacing) / cell));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (y < low[r * w + c]) low[r * w + c] = y;
      }
      version++;
    },

    /** The horizon for an eye at (x, y, z), taken `lift` m higher; kept while it has moved little. */
    update(x, y, z, lift) {
      const up = y + lift;
      if (done === version && Math.abs(x - ex) < 4 && Math.abs(z - ez) < 4 && y <= ey && ey - up < 10) return;
      ex = x; ey = up; ez = z; done = version; stamp++;
      for (let b = 0; b < BINS; b++) {
        let top = -Infinity;
        for (let s = 0, k = b * S; s < S; s++, k++) {
          const c = Math.floor((x + sin[b] * D[s] - box.x0) / cell), r = Math.floor((z + cos[b] * D[s] - box.z0) / cell);
          if (c >= 0 && r >= 0 && c < w && r < h) {
            const g = low[r * w + c];
            if (g !== Infinity) { const t = (g - drop[s] - ey) / D[s]; if (t > top) top = t; }
          }
          over[k] = top;
        }
      }
    },

    /** Whether the box { x0, x1, z0, z1, top } lies wholly behind the land. */
    hides(t) {
      const dx = Math.max(t.x0 - ex, ex - t.x1, 0), dz = Math.max(t.z0 - ez, ez - t.z1, 0);
      const near = Math.hypot(dx, dz);
      if (!(near > 2 * FIRST)) return false;
      const far = Math.hypot(Math.max(Math.abs(t.x0 - ex), Math.abs(t.x1 - ex)), Math.max(Math.abs(t.z0 - ez), Math.abs(t.z1 - ez)));
      const rise = t.top - near * near * curvature - ey;
      const slope = rise / (rise > 0 ? near : far);
      // The last sample wholly in front of the box.
      let lo = 0, hi = S;
      while (lo < hi) { const m = (lo + hi) >> 1; if (D[m] < near - cell) lo = m + 1; else hi = m; }
      const s = lo - 1;
      if (s < 0) return false;
      // The bearings its corners span about its centre's.
      const mid = Math.atan2((t.x0 + t.x1) / 2 - ex, (t.z0 + t.z1) / 2 - ez);
      let a0 = 0, a1 = 0;
      for (let k = 0; k < 4; k++) {
        let a = Math.atan2((k & 1 ? t.x1 : t.x0) - ex, (k & 2 ? t.z1 : t.z0) - ez) - mid;
        if (a > Math.PI) a -= 2 * Math.PI; else if (a < -Math.PI) a += 2 * Math.PI;
        if (a < a0) a0 = a; if (a > a1) a1 = a;
      }
      const q = BINS / (2 * Math.PI);
      for (let b = Math.floor((mid + a0) * q) - 1, e = Math.floor((mid + a1) * q) + 1; b <= e; b++) {
        if (over[(((b % BINS) + BINS) % BINS) * S + s] <= slope) return false;
      }
      return true;
    },
  };
}

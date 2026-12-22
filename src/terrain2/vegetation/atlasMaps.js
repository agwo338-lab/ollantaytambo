// The impostors' atlas once drawn (./impostor.js), made ready for sampling in
// the placement worker: colours spread past the crowns' edges, mipmaps that
// keep their coverage.
export const CELL = 128;

/** @param px the atlas's three layers, W × H RGBA; returns { layers, levels: the first one's mipmaps } */
export function finishAtlas(px, W, H) {
  // Coverage from the albedo pass; colours spread outwards into uncovered pixels (a few rings).
  const cover = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) cover[i] = px[0][i * 4 + 3] > 0 ? 1 : 0;
  for (let k = 0; k < 3; k++) dilate(px[k], cover, W, H, k === 0 ? 3 : 4, 6);
  return { layers: px, levels: mipChain(px[0], W, H) };
}

/**
 * The mipmaps of the albedo and coverage atlas, box-filtered, with each
 * cell's coverage scaled at every level so that the share of its texels
 * that pass the alpha test (0.5) stays the share at full size (Castaño 2010,
 * coverage-preserving mipmaps): with plain averaging a crown a few pixels
 * across, read from a coarse level, loses its edge to the test and the far
 * forest thins to specks.
 */
function mipChain(data, W, H) {
  const levels = [{ data, width: W, height: H }];
  const share = [];
  for (let cy = 0; cy < H / CELL; cy++) for (let cx = 0; cx < W / CELL; cx++) {
    let n = 0;
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (data[((cy * CELL + y) * W + cx * CELL + x) * 4 + 3] >= 128) n++;
    share.push(n / (CELL * CELL));
  }
  let w = W, h = H, src = data;
  while (w > 1 || h > 1) {
    const w2 = Math.max(1, w >> 1), h2 = Math.max(1, h >> 1), out = new Uint8Array(w2 * h2 * 4);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) for (let c = 0; c < 4; c++) {
      let sum = 0, k = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const xx = Math.min(w - 1, 2 * x + dx), yy = Math.min(h - 1, 2 * y + dy);
        sum += src[(yy * w + xx) * 4 + c]; k++;
      }
      out[(y * w2 + x) * 4 + c] = Math.round(sum / k);
    }
    // Rescale each cell's coverage (while a cell is still at least a texel).
    const cw = (CELL * w2) / W, ch = (CELL * h2) / H;
    if (cw >= 1 && ch >= 1) {
      const nx = W / CELL;
      for (let cy = 0; cy < H / CELL; cy++) for (let cx = 0; cx < nx; cx++) {
        const a = [];
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) a.push(out[((cy * ch + y) * w2 + cx * cw + x) * 4 + 3]);
        const want = Math.max(share[cy * nx + cx] > 0 ? 1 : 0, Math.round(share[cy * nx + cx] * a.length));
        if (!want) continue;
        const kth = a.slice().sort((p, q) => q - p)[want - 1];
        const scale = kth > 0 ? 128 / kth : 1;
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          const i = ((cy * ch + y) * w2 + cx * cw + x) * 4 + 3;
          out[i] = Math.min(255, Math.round(out[i] * scale));
        }
      }
    }
    levels.push({ data: out, width: w2, height: h2 });
    src = out; w = w2; h = h2;
  }
  return levels;
}

/**
 * Copies the first `channels` channels of covered pixels into uncovered
 * neighbours, `rings` times, then sets the rest of each cell to the mean of
 * its covered pixels, so the coarser mipmaps (which average the whole cell)
 * keep the crown's values rather than darkening towards zero.
 */
function dilate(px, cover, W, H, channels, rings) {
  let have = Uint8Array.from(cover);
  for (let r = 0; r < rings; r++) {
    const next = Uint8Array.from(have);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (have[i]) continue;
      const sum = [0, 0, 0, 0];
      let n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        // Not across a cell's edge.
        if (xx < 0 || yy < 0 || xx >= W || yy >= H || Math.floor(xx / CELL) !== Math.floor(x / CELL) || Math.floor(yy / CELL) !== Math.floor(y / CELL)) continue;
        const j = yy * W + xx;
        if (!have[j]) continue;
        for (let c = 0; c < channels; c++) sum[c] += px[j * 4 + c];
        n++;
      }
      if (!n) continue;
      for (let c = 0; c < channels; c++) px[i * 4 + c] = Math.round(sum[c] / n);
      next[i] = 1;
    }
    have = next;
  }
  for (let cy = 0; cy < H / CELL; cy++) for (let cx = 0; cx < W / CELL; cx++) {
    const sum = [0, 0, 0, 0];
    let n = 0;
    for (let y = cy * CELL; y < (cy + 1) * CELL; y++) for (let x = cx * CELL; x < (cx + 1) * CELL; x++) {
      const i = y * W + x;
      if (!cover[i]) continue;
      for (let c = 0; c < channels; c++) sum[c] += px[i * 4 + c];
      n++;
    }
    if (!n) continue;
    for (let y = cy * CELL; y < (cy + 1) * CELL; y++) for (let x = cx * CELL; x < (cx + 1) * CELL; x++) {
      const i = y * W + x;
      if (have[i]) continue;
      for (let c = 0; c < channels; c++) px[i * 4 + c] = Math.round(sum[c] / n);
    }
  }
}

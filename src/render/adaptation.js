// The eye's adaptation to the dark. Each few frames a sparse grid of the
// frame just drawn is read back (asynchronously, through a pixel buffer, so
// nothing waits on the GPU), turned back into scene radiance by inverting
// the tone curve and the exposure it was drawn with, and averaged as a log
// (geometric) mean, the centre weighted more. Where the view is darker than
// an outdoor scene in daylight, the exposure rises towards making up part of
// the difference: never below the scene's own exposure, at most `maxBoost`
// times it, and by `strength` of the difference in stops, so a windowless
// room stays dim and its doorway glows. As the eye does, it adapts to the
// dark over seconds and to the light in a fraction of one.

const GRID = [7, 5]; // samples across and down
const BLOCK = 8; // pixels per side of each sample block

export function createAdaptation(renderer, { exposure, toe }, apply, {
  reference = 0.035, // mean radiance of a daylit street or court (measured at 09:00): no boost at or above it
  strength = 0.75, // share of the difference in stops made up
  maxBoost = 12, // largest factor over the scene's exposure (about 3.6 stops)
  toDark = 2.2, // time constant (s) for adapting to the dark
  toLight = 0.35, // and to the light
  every = 4, // frames between readbacks
} = {}) {
  const gl = renderer.getContext();
  const isGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  let current = exposure, target = exposure, frame = 0, lastMean = NaN;
  if (!isGL2) return { update() {}, get exposure() { return exposure; } };

  const n = GRID[0] * GRID[1];
  const bytes = n * BLOCK * BLOCK * 4;
  const pbo = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  const data = new Uint8Array(bytes);
  let pending = null; // { sync, exposure }
  // A multisampled canvas is resolved whole for every read of it, so with
  // one read per block a reading cost 35 resolves in one frame: there the
  // frame is copied once into a plain buffer and the blocks read from that.
  const copy = gl.getContextAttributes()?.antialias ? { fb: gl.createFramebuffer(), rb: gl.createRenderbuffer(), w: 0, h: 0 } : null;
  function copyFrame(w, h) {
    if (copy.w !== w || copy.h !== h) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, copy.rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, copy.fb);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, copy.rb);
      copy.w = w; copy.h = h;
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, copy.fb);
  }

  // Display value (sRGB byte) back to scene radiance: sRGB decode, then the
  // inverse of the tone curve (tonemap.js), then of the exposure.
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const c = i / 255;
    let y = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    y = Math.min(y, 0.985);
    const a = 2.51 - 2.43 * y, b = toe - 0.59 * y, k = -0.14 * y;
    lut[i] = (-b + Math.sqrt(b * b - 4 * a * k)) / (2 * a);
  }

  function read() {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (copy) copyFrame(w, h);
    else gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    // New storage each time: Chromium gives up its copy for reading back when
    // a buffer is written a second time, and fetching the values then waits
    // for the GPU after all.
    gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ);
    let k = 0;
    for (let j = 0; j < GRID[1]; j++) {
      for (let i = 0; i < GRID[0]; i++, k++) {
        const x = Math.round(((i + 0.5) / GRID[0]) * w - BLOCK / 2), y = Math.round(((j + 0.5) / GRID[1]) * h - BLOCK / 2);
        gl.readPixels(x, y, BLOCK, BLOCK, gl.RGBA, gl.UNSIGNED_BYTE, k * BLOCK * BLOCK * 4);
      }
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); // as the renderer left it (both targets)
    pending = { sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), exposure: current };
    gl.flush();
  }

  function collect() {
    const s = gl.clientWaitSync(pending.sync, 0, 0);
    if (s !== gl.ALREADY_SIGNALED && s !== gl.CONDITION_SATISFIED) return false;
    gl.deleteSync(pending.sync);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    let sum = 0, weight = 0;
    for (let k = 0; k < n; k++) {
      const i = k % GRID[0], j = Math.floor(k / GRID[0]);
      const dx = (i + 0.5) / GRID[0] - 0.5, dy = (j + 0.5) / GRID[1] - 0.5;
      const wk = Math.exp(-(dx * dx + dy * dy) / 0.08); // centre-weighted
      for (let p = 0; p < BLOCK * BLOCK; p++) {
        const o = (k * BLOCK * BLOCK + p) * 4;
        const L = 0.2126 * lut[data[o]] + 0.7152 * lut[data[o + 1]] + 0.0722 * lut[data[o + 2]];
        sum += wk * Math.log(L / pending.exposure + 1e-5);
        weight += wk;
      }
    }
    const mean = Math.exp(sum / weight);
    lastMean = mean;
    const boost = Math.min(maxBoost, Math.max(1, (reference / mean) ** strength));
    target = exposure * boost;
    pending = null;
    return true;
  }

  return {
    /** After the scene is drawn and before anything else is drawn over it. */
    update(dt) {
      if (pending) collect();
      else if (frame++ % every === 0) read();
      const tau = target > current ? toDark : toLight;
      const next = Math.exp(Math.log(current) + (Math.log(target) - Math.log(current)) * (1 - Math.exp(-dt / tau)));
      if (Math.abs(next - current) > 1e-4 * current) { current = next; apply(current); }
    },
    get exposure() { return current; },
    /** The last measured mean radiance of the view, for calibration. */
    get mean() { return lastMean; },
  };
}

// A small performance readout, shown when the URL has #stats: frame time,
// the scene pass's GPU time (where the browser has EXT_disjoint_timer_query_
// webgl2: Chrome and Edge on most systems, not Safari or Firefox), the CPU
// time of its submission, draw calls, triangles and the render scale.
//
// The GPU time is measured with timer queries around the scene pass only
// (not the minimap), read back a few frames later, and shown as the median
// and minimum of the last half second: the minimum is the steadiest number
// to compare two builds by, the median what a frame costs.

export function createStats(renderer, enabled = location.hash.includes('stats')) {
  if (!enabled) return null;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;right:10px;bottom:10px;font:12px/1.4 ui-monospace,monospace;'
    + 'color:#fff;background:rgba(0,0,0,.45);padding:4px 8px;border-radius:4px;pointer-events:none;white-space:pre';
  document.body.appendChild(el);

  const gl = renderer.getContext();
  const ext = gl.getExtension?.('EXT_disjoint_timer_query_webgl2');
  const pending = []; // queries in flight, oldest first
  const free = [];
  let gpu = [], cpu = [], open = null, t0 = 0;
  let frames = 0, last = performance.now();

  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

  function collect() {
    if (!ext) return;
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) { // timings invalid: drop them
      while (pending.length) free.push(pending.shift());
      return;
    }
    while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = pending.shift();
      gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      free.push(q);
    }
  }

  return {
    /** Call just before the scene pass. */
    begin() {
      t0 = performance.now();
      if (!ext || pending.length > 8) return;
      open = free.pop() || gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, open);
    },
    /** Call just after the scene pass. */
    end() {
      cpu.push(performance.now() - t0);
      if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(open); open = null; }
    },
    update() {
      collect();
      frames++;
      const now = performance.now();
      if (now - last < 500) return;
      const ms = (now - last) / frames;
      const { calls, triangles } = renderer.info.render;
      const g = gpu.length ? `GPU ${median(gpu).toFixed(2)} ms (min ${Math.min(...gpu).toFixed(2)})` : ext ? 'GPU …' : 'GPU n/a';
      const c = cpu.length ? `  render CPU ${median(cpu).toFixed(2)} ms` : '';
      el.textContent = `${ms.toFixed(1)} ms  ${(1000 / ms).toFixed(0)} fps\n${g}${c}\n`
        + `${calls} draws  ${(triangles / 1e3).toFixed(0)}k tris  ${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`;
      gpu = []; cpu = []; frames = 0; last = now;
    },
  };
}

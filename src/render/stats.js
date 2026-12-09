// A small performance readout, shown when the URL has #stats: frame time,
// draw calls and triangles drawn, from renderer.info.

export function createStats(renderer, enabled = location.hash.includes('stats')) {
  if (!enabled) return null;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;right:10px;bottom:10px;font:12px/1.4 ui-monospace,monospace;'
    + 'color:#fff;background:rgba(0,0,0,.45);padding:4px 8px;border-radius:4px;pointer-events:none;white-space:pre';
  document.body.appendChild(el);
  let frames = 0, last = performance.now();
  return {
    update() {
      frames++;
      const now = performance.now();
      if (now - last < 500) return;
      const ms = (now - last) / frames;
      const { calls, triangles } = renderer.info.render;
      el.textContent = `${ms.toFixed(1)} ms  ${(1000 / ms).toFixed(0)} fps\n${calls} draws  ${(triangles / 1e3).toFixed(0)}k tris`;
      frames = 0; last = now;
    },
  };
}

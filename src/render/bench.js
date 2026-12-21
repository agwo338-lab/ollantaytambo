// A benchmark of the drawing on the visitor's own graphics card, run once
// when the URL has #bench: six still views about the site's starting point,
// each drawn FRAMES times with the surface patterns' noise computed (the
// default) and read from a texture (?noise=tex). Which of the two is faster
// depends on the card, and the machines the project is worked on have none.
//
// Every frame is waited for by reading one pixel back, so its time is the
// whole of it, processor and card one after the other; where the browser
// has timer queries (Chrome, Edge) the card's own time is given as well.
// The figures are medians, in milliseconds.
const FRAMES = 24;

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

/**
 * @param draw () => void, draws the scene as a frame does
 * @param show (x, y, z, yaw, pitch) puts the camera there and picks the tiles to draw
 * @param start { x, z, yaw } the site's starting point; groundAt(x, z, y)
 * @param materials () => iterable of the scene's materials
 */
export async function runBench({ renderer, draw, show, start, groundAt, materials }) {
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const px = new Uint8Array(4);
  const g = groundAt(start.x, start.z, 10000) ?? 0;
  const views = [0, 1, 2, 3].map((k) => [`standing, ${['ahead', 'left', 'behind', 'right'][k]}`, start.x, g + 1.6, start.z, start.yaw + (k * Math.PI) / 2, -0.08]);
  views.push(['60 m up', start.x, g + 60, start.z, start.yaw, -0.5], ['400 m up', start.x, g + 400, start.z, start.yaw, -0.6]);

  async function time() {
    const wall = [], queries = [];
    for (let n = 0; n < FRAMES + 4; n++) {
      const q = ext && n >= 4 ? gl.createQuery() : null;
      const t0 = performance.now();
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      draw();
      if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); queries.push(q); }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (n >= 4) wall.push(performance.now() - t0); // the first few upload and compile
      if (n % 8 === 7) await nextFrame();
    }
    const card = [];
    for (let k = 0; k < 30 && queries.some((q) => !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)); k++) await nextFrame();
    const valid = ext && !gl.getParameter(ext.GPU_DISJOINT_EXT);
    for (const q of queries) {
      if (valid && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) card.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    return { wall: median(wall), card: card.length ? median(card) : null };
  }

  const variants = { computed: true, texture: false }, results = {};
  const before = new Map([...materials()].map((m) => [m, m.defines?.NOISE_HASH]));
  const setNoise = (m, on) => { if (on) m.defines.NOISE_HASH = 1; else delete m.defines.NOISE_HASH; m.needsUpdate = true; };
  for (const [name, on] of Object.entries(variants)) {
    for (const m of before.keys()) if (m.defines) setNoise(m, on);
    for (const [view, ...at] of views) {
      show(...at);
      (results[view] ??= {})[name] = { ...(await time()), draws: renderer.info.render.calls };
    }
  }
  for (const [m, was] of before) if (m.defines) setNoise(m, was);

  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const f = (v) => (v === null ? '–' : v.toFixed(2)).padStart(8);
  const lines = [
    `${gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}`,
    `${gl.drawingBufferWidth}×${gl.drawingBufferHeight}, ${gl.getParameter(gl.SAMPLES)} samples, ${ext ? 'timer queries' : 'no timer queries'}`,
    '',
    `${'ms a frame'.padEnd(18)}${'computed noise'.padStart(18)}${'texture noise'.padStart(18)}`,
    `${''.padEnd(18)}${'    card   whole'.padStart(18)}${'    card   whole'.padStart(18)}`,
    ...Object.entries(results).map(([v, r]) => `${v.padEnd(18)}  ${f(r.computed.card)}${f(r.computed.wall)}  ${f(r.texture.card)}${f(r.texture.wall)}`),
  ];
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;margin:0;padding:16px 20px;'
    + 'font:13px/1.5 ui-monospace,monospace;color:#fff;background:rgba(0,0,0,.85);border-radius:6px;user-select:text';
  el.textContent = lines.join('\n');
  document.body.append(el);
  return results;
}

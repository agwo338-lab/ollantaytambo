// Counts what each compiled shader program asks of the graphics card against
// what WebGL 2 promises everywhere (the software renderer here allows twice
// that, so a program over it works in review and nowhere else: the ground of
// terrain v2 was missing on real cards, 17 textures in one fragment shader).
//   node tools/review/limits.mjs [--url http://127.0.0.1:4173/] [--site machu-picchu]...
// Exits 1 if a program is over.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');

const args = process.argv.slice(2), opt = (n) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1]] : []));
const url = opt('url')[0] ?? 'http://127.0.0.1:4173/', sites = opt('site').length ? opt('site') : ['ollantaytambo', 'machu-picchu'];
// The least a WebGL 2 implementation may offer (OpenGL ES 3.0). Textures: per stage, and three.js warns
// in every draw where both stages together pass it.
const LEAST = { textures: 16, attributes: 16, fragmentUniforms: 224 };

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let over = 0;
await Promise.all(sites.map(async (site) => {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.addInitScript(() => {
    const G = WebGL2RenderingContext.prototype, link = G.linkProgram;
    window.__programs = [];
    G.linkProgram = function (p) { window.__programs.push([this, p]); return link.call(this, p); };
  });
  await page.goto(`${url}?site=${site}`);
  await page.waitForFunction(() => { const n = window.__programs.length, s = window.__seen; window.__seen = { n, t: s?.n === n ? s.t : performance.now() }; return n > 3 && performance.now() - window.__seen.t > 8000; }, null, { timeout: 90000, polling: 500 });
  // (Programs the page has deleted again are not drawn with and answer nothing.)
  const rows = await page.evaluate(() => window.__programs.filter(([gl, p]) => gl.isProgram(p)).map(([gl, p]) => {
    const samplers = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D, gl.INT_SAMPLER_2D_ARRAY, gl.UNSIGNED_INT_SAMPLER_2D_ARRAY]);
    const names = [];
    let textures = 0, vectors = 0;
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const u = gl.getActiveUniform(p, i);
      if (samplers.has(u.type)) { textures += u.size; names.push(u.name); } else vectors += u.size * (u.type === gl.FLOAT_MAT4 ? 4 : u.type === gl.FLOAT_MAT3 ? 3 : 1);
    }
    const src = gl.getAttachedShaders(p)?.map((s) => gl.getShaderSource(s)).join('') ?? '';
    return { linked: gl.getProgramParameter(p, gl.LINK_STATUS), textures, vectors, attributes: gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES), names, name: src.match(/#define SHADER_NAME (\S+)/)?.[1] ?? '', surface: src.match(/#define SURFACE (\S+)/)?.[1] ?? '' };
  }));
  // Uniform vectors: both stages together against the smaller stage's least.
  const bad = rows.filter((r) => !r.linked || r.textures > LEAST.textures || r.attributes > LEAST.attributes || r.vectors > LEAST.fragmentUniforms);
  over += bad.length + errors.length;
  const most = (k) => Math.max(...rows.map((r) => r[k]));
  console.log(`${site}: ${rows.length} programs; at most ${most('textures')} textures (of ${LEAST.textures}), ${most('attributes')} attributes (of ${LEAST.attributes}), ${most('vectors')} uniform vectors (of ${LEAST.fragmentUniforms})`);
  for (const r of bad) console.log(`  OVER: ${r.name} surface ${r.surface}: linked ${r.linked}, ${r.textures} textures (${r.names.join(' ')}), ${r.attributes} attributes, ${r.vectors} vectors`);
  for (const e of errors.slice(0, 6)) console.log(`  error: ${e}`);
}));
await browser.close();
process.exit(over ? 1 : 0);

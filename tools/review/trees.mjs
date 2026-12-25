// Photographs the plants on their own (./trees.html): every species of the
// bake's rules (tools/bake/vegetation/trees.mjs) near by, in the viewer's
// material, without a bake or a site.
//   node tools/review/trees.mjs <outdir> [--url http://127.0.0.1:5173/] [--size 960x600] [--only a,b] [--x 9000]
// --x: how far from the scene's origin they stand (the patterns must not lose their bits there).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const dir = args[0], [width, height] = opt('size', '960x600').split('x').map(Number), only = opt('only')?.split(',');
// [from, look, fov]: metres in the bench's frame.
const VIEWS = {
  all: [[34, 5, 48], [34, 3.5, 0], 62],
  lit: [[20, 1.65, -15], [23, 3.6, 0], 60],
  'lit-small': [[44, 1.65, -9], [46, 2, 0], 60],
  willow: [[3, 1.65, 13], [0, 5, 0], 55],
  alder: [[14, 1.65, 13], [11, 5.5, 0], 55],
  molle: [[26, 1.65, 11], [23, 3.6, 0], 55],
  'molle-near': [[24.5, 1.65, 5.6], [23, 2.6, 1], 50],
  kiswar: [[37.5, 1.65, 9], [37.5, 2.4, 0], 55],
  polylepis: [[49.5, 1.65, 7], [48, 2.4, 0], 50],
  shrub: [[56, 1.65, 5], [55.6, 0.6, 0], 50],
  cactus: [[65, 1.65, 8.5], [65, 1.8, 0], 55],
  'cactus-near': [[62.4, 1.65, 1.9], [61, 1.6, 0], 45],
  bark: [[1.6, 1.6, 2.2], [0, 1.6, 0], 45],
  far: [[34, 6, 95], [34, 4, 0], 40],
};
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.log('page error:', e.message));
page.on('console', (m) => { if (!/^\[vite\]/.test(m.text())) console.log(m.text().slice(0, 1500)); });
await page.goto(new URL(`/tools/review/trees.html?x=${opt('x', 0)}`, opt('url', 'http://127.0.0.1:5173/')).href);
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
for (const [name, v] of Object.entries(VIEWS)) {
  if (only && !only.includes(name)) continue;
  await page.evaluate((v) => window.view(...v), v);
  await page.screenshot({ path: join(dir, `${name}.png`) });
}
await browser.close();

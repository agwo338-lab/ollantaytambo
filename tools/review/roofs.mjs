// Photographs thatched roofs on their own (./roofs.html): every kind of roof
// from the bake's builders, in the viewer's material, without a bake or a site.
//   node tools/review/roofs.mjs <outdir> [--url http://127.0.0.1:5173/] [--size 960x600] [--only a,b]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const dir = args[0], [width, height] = opt('size', '960x600').split('x').map(Number), only = opt('only')?.split(',');
// [from, look, fov]: metres in the bench's frame.
const VIEWS = {
  all: [[14, 9, 34], [18, 2.5, 4], 50],
  street: [[2, 1.65, 9.2], [16, 3.4, 4], 60],
  'old-slope': [[4.5, 5.4, 9.2], [4.8, 4.6, 3], 45],
  'old-eave': [[8.6, 2.4, 7.6], [6.2, 2.7, 5.2], 55],
  'old-verge': [[-2.4, 3.2, 7.4], [0, 4.4, 3.4], 50],
  hip: [[27, 4.2, 9.6], [24, 4.4, 4.5], 50],
  'new-slope': [[33, 5, 9], [33, 4.6, 3], 45],
  ridge: [[31, 8.4, 5.6], [33.5, 7.3, 2.5], 50],
  village: [[4, 1.65, 21.5], [6.4, 2.2, 14], 55],
  round: [[20.5, 1.65, 20], [18.5, 2.2, 14], 55],
  city: [[48.5, 6.2, 32], [48.5, 3.6, 15], 55],
  'city-eave': [[45.5, 2.2, 21.6], [43.5, 3.4, 17], 55],
  straw: [[4.5, 5.2, 5.4], [4.7, 4.5, 4.4], 45],
  tower: [[70, 1.7, 44], [72, 9, 14], 50],
  'tower-eave': [[92, 1.7, 26], [88, 6.5, 14], 60],
  fitted: [[73, 1.7, 41], [71, 2, 34], 60],
  'air-20': [[150, 22, 40], [142, 0, 4], 60],
  'air-45': [[170, 45, 70], [146, 0, -10], 60],
  'air-90': [[190, 90, 110], [150, 0, -20], 60],
  'air-200': [[230, 200, 240], [150, 0, -20], 40],
};
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.log('page error:', e.message));
page.on('console', (m) => { if (!/^\[vite\]/.test(m.text())) console.log(m.text().slice(0, 1500)); });
await page.goto(new URL('/tools/review/roofs.html', opt('url', 'http://127.0.0.1:5173/')).href);
await page.waitForFunction(() => window.ready, null, { timeout: 25000 });
for (const [name, v] of Object.entries(VIEWS)) {
  if (only && !only.includes(name)) continue;
  await page.evaluate((v) => window.view(...v), v);
  await page.screenshot({ path: join(dir, `${name}.png`) });
}
await browser.close();

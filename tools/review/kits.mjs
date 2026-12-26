// Photographs things of daily life on their own (./kits.html), as the bake's builders in tools/bake/life/ make them, without a bake.
//   node tools/review/kits.mjs out.png '[["load"],["goods","food"]]' [--url http://127.0.0.1:5173/] [--size 1200x800] [--cols 4] [--cell 3.2] [--seed 3]
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const [width, height] = opt('size', '1200x800').split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(new URL('/tools/review/kits.html', opt('url', 'http://127.0.0.1:5173/')).href);
await page.waitForFunction(() => window.ready, null, { timeout: 40000 });
console.log((await page.evaluate((a) => window.draw(...a), [JSON.parse(args[1]), Number(opt('cols', 4)), Number(opt('cell', 3.2)), Number(opt('seed', 3))])).join(', '));
await page.screenshot({ path: args[0] });
await browser.close();

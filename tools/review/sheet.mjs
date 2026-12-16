// Contact sheets of shots (tools/review/shoot.mjs), labelled, as one PNG.
//
//   node tools/review/sheet.mjs <out.png> <dir> [<dir> ...] [--names a,b] [--labels before,after]
//     [--width 480] [--cols 3]
//
// One folder: a grid of its shots (--cols across). Two or more: one row per
// name found in the first folder, the folders side by side (before | after),
// each column --width pixels wide. Names default to every PNG of the first
// folder in shots.json order (else alphabetical); a missing shot is a grey cell.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { args, launch } from './lib.mjs';

const A = args();
const [out, ...dirs] = A._;
if (!out || !dirs.length) {
  console.error('usage: node tools/review/sheet.mjs <out.png> <dir> [<dir> ...] [--names a,b] [--labels a,b] [--width 480] [--cols 3]');
  process.exit(2);
}
const width = Number(A.width ?? (dirs.length > 1 ? 640 : 480));
const cols = dirs.length > 1 ? dirs.length : Number(A.cols ?? 3);
const labels = A.labels ? A.labels.split(',') : dirs.map((d) => basename(d));

function namesOf(dir) {
  const order = existsSync(join(dir, 'shots.json')) ? JSON.parse(readFileSync(join(dir, 'shots.json'), 'utf8')).views.map((v) => v.name) : [];
  const pngs = readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort();
  return [...order.filter((n) => pngs.includes(n)), ...pngs.filter((n) => !order.includes(n))];
}
const names = A.names ? A.names.split(',') : namesOf(dirs[0]);
const img = (p) => (existsSync(p) ? `<img src="data:image/png;base64,${readFileSync(p).toString('base64')}">` : '<div class="gap">missing</div>');
const cell = (dir, name, label) => `<figure>${img(join(dir, `${name}.png`))}<figcaption>${name}${label ? ` · ${label}` : ''}</figcaption></figure>`;
const cells = dirs.length > 1
  ? names.flatMap((n) => dirs.map((d, i) => cell(d, n, labels[i])))
  : names.map((n) => cell(dirs[0], n, ''));

const css = `body { margin: 6px; background: #1b1b1b; font: 13px/1.3 system-ui, sans-serif; color: #eee; }
  main { display: grid; grid-template-columns: repeat(${cols}, ${width}px); gap: 6px; }
  figure { margin: 0; } img, .gap { display: block; width: ${width}px; }
  .gap { aspect-ratio: 16 / 9; background: #444; display: grid; place-items: center; color: #999; }
  figcaption { padding: 2px 0 4px; }`;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: cols * (width + 6) + 6, height: 200 } });
await page.setContent(`<style>${css}</style><main>${cells.join('')}</main>`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`${out}: ${names.length} ${dirs.length > 1 ? `rows of ${dirs.length}` : 'shots'}`);

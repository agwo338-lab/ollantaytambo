// Contact sheets of shots (tools/review/shoot.mjs), labelled, as one PNG.
//
//   node tools/review/sheet.mjs <out.png> <dir> [<dir> ...] [--names a,b] [--labels before,after]
//     [--width 480] [--cols 3] [--photos <views.json>] [--overlay] [--grid]
//
// One folder: a grid of its shots (--cols across). Two or more: one row per
// name found in the first folder, the folders side by side (before | after),
// each column --width pixels wide. Names default to every PNG of the first
// folder in shots.json order (else alphabetical); a missing shot is a grey cell.
// --photos: a photo view file (photos.mjs); each row starts with the view's
// photograph (photo | before | after). --overlay adds a column with the
// photograph at 50 % over the last folder's shot. --grid draws a tenths grid
// over every image (to read a control point's place, photos.mjs fit).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { args, launch } from './lib.mjs';

const A = args(process.argv.slice(2), ['overlay', 'grid']);
const [out, ...dirs] = A._;
if (!out || !dirs.length) {
  console.error('usage: node tools/review/sheet.mjs <out.png> <dir> [<dir> ...] [--names a,b] [--labels a,b] [--width 480] [--cols 3]');
  process.exit(2);
}
const width = Number(A.width ?? (dirs.length > 1 ? 640 : 480));
const photos = A.photos ? Object.fromEntries(JSON.parse(readFileSync(A.photos, 'utf8')).views.filter((v) => v.photo).map((v) => [v.name, v])) : null;
const extra = (photos ? 1 : 0) + (A.overlay ? 1 : 0);
const cols = dirs.length > 1 || extra ? dirs.length + extra : Number(A.cols ?? 3);
const labels = A.labels ? A.labels.split(',') : dirs.map((d) => basename(d));

function namesOf(dir) {
  const order = existsSync(join(dir, 'shots.json')) ? JSON.parse(readFileSync(join(dir, 'shots.json'), 'utf8')).views.map((v) => v.name) : [];
  const pngs = readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort();
  return [...order.filter((n) => pngs.includes(n)), ...pngs.filter((n) => !order.includes(n))];
}
const names = A.names ? A.names.split(',') : namesOf(dirs[0]);
const src = (p) => `data:image/${p.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(p).toString('base64')}`;
const GRID = A.grid ? `<div class="grid">${Array.from({ length: 9 }, (_, i) => `<i style="left:${(i + 1) * 10}%">${(i + 1) / 10}</i><b style="top:${(i + 1) * 10}%">${(i + 1) / 10}</b>`).join('')}</div>` : '';
const img = (p) => (existsSync(p) ? `<div class="ov"><img src="${src(p)}">${GRID}</div>` : '<div class="gap">missing</div>');
const cell = (dir, name, label) => `<figure>${img(join(dir, `${name}.png`))}<figcaption>${name}${label ? ` · ${label}` : ''}</figcaption></figure>`;
const photoOf = (name) => photos?.[name]?.photo?.file;
const photoCell = (name) => {
  const v = photos[name];
  return `<figure>${photoOf(name) ? img(photoOf(name)) : '<div class="gap">no photo</div>'}<figcaption>${v?.photo ? `${v.photo.id} · ${v.photo.author}, ${v.photo.licence}` : name}</figcaption></figure>`;
};
const overlayCell = (dir, name) => {
  const shot = join(dir, `${name}.png`), photo = photoOf(name);
  if (!existsSync(shot) || !photo || !existsSync(photo)) return '<figure><div class="gap">missing</div><figcaption>overlay</figcaption></figure>';
  return `<figure><div class="ov"><img src="${src(shot)}"><img class="top" src="${src(photo)}">${GRID}</div><figcaption>${name} · photo over model, 50 %</figcaption></figure>`;
};
const row = (n) => [
  ...(photos ? [photoCell(n)] : []),
  ...dirs.map((d, i) => cell(d, n, dirs.length > 1 || photos ? labels[i] : '')),
  ...(A.overlay ? [overlayCell(dirs[dirs.length - 1], n)] : []),
];
const cells = dirs.length > 1 || extra ? names.flatMap(row) : names.map((n) => cell(dirs[0], n, ''));

const css = `body { margin: 6px; background: #1b1b1b; font: 13px/1.3 system-ui, sans-serif; color: #eee; }
  main { display: grid; grid-template-columns: repeat(${cols}, ${width}px); gap: 6px; }
  figure { margin: 0; } img, .gap { display: block; width: ${width}px; }
  .ov { position: relative; } .ov .top { position: absolute; inset: 0; height: 100%; object-fit: fill; opacity: 0.5; }
  .grid { position: absolute; inset: 0; pointer-events: none; }
  .grid i, .grid b { position: absolute; font: 10px monospace; color: #ff0; text-shadow: 0 0 2px #000; }
  .grid i { top: 0; bottom: 0; border-left: 1px solid rgba(255,255,0,0.45); padding-left: 2px; }
  .grid b { left: 0; right: 0; border-top: 1px solid rgba(255,255,0,0.45); font-weight: normal; }
  .gap { aspect-ratio: 16 / 9; background: #444; display: grid; place-items: center; color: #999; }
  figcaption { padding: 2px 0 4px; }`;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: cols * (width + 6) + 6, height: 200 } });
await page.setContent(`<style>${css}</style><main>${cells.join('')}</main>`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`${out}: ${names.length} ${dirs.length > 1 ? `rows of ${dirs.length}` : 'shots'}`);

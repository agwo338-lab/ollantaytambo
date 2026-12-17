// Pixel differences between two folders of shots (tools/review/shoot.mjs),
// view by view.
//
//   node tools/review/diff.mjs <before-dir> <after-dir> [--out <dir>] [--json <file>]
//
// For each PNG in both folders: the share of pixels that differ at all, by
// more than 8 and by more than 24 levels of 255 in any channel, and the mean
// absolute difference. With --out, a difference image per view (the
// largest channel difference, times 8, over a dimmed copy of the after
// shot). Prints a table; --json writes it.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { args } from './lib.mjs';

const A = args();
const [a, b] = A._;
if (!a || !b) {
  console.error('usage: node tools/review/diff.mjs <before-dir> <after-dir> [--out dir] [--json file]');
  process.exit(2);
}
const raw = async (p) => sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const names = readdirSync(a).filter((f) => f.endsWith('.png') && existsSync(join(b, f))).sort();
if (A.out) mkdirSync(A.out, { recursive: true });
const rows = [];
for (const f of names) {
  const [x, y] = await Promise.all([raw(join(a, f)), raw(join(b, f))]);
  if (x.info.width !== y.info.width || x.info.height !== y.info.height) { rows.push({ name: f.slice(0, -4), error: 'sizes differ' }); continue; }
  const n = x.info.width * x.info.height, X = x.data, Y = y.data;
  let any = 0, gt8 = 0, gt24 = 0, sum = 0;
  const img = A.out ? Buffer.alloc(n * 3) : null;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let c = 0; c < 3; c++) { const d = Math.abs(X[i * 4 + c] - Y[i * 4 + c]); sum += d; if (d > m) m = d; }
    if (m > 0) any++;
    if (m > 8) gt8++;
    if (m > 24) gt24++;
    if (img) { const g = Y[i * 4 + 1] * 0.3; img[i * 3] = Math.min(255, g + m * 8); img[i * 3 + 1] = g; img[i * 3 + 2] = g; }
  }
  if (img) await sharp(img, { raw: { width: x.info.width, height: x.info.height, channels: 3 } }).png().toFile(join(A.out, f));
  rows.push({ name: f.slice(0, -4), differ: any / n, over8: gt8 / n, over24: gt24 / n, mean: sum / (3 * n) });
}
const pct = (v) => `${(100 * v).toFixed(3)} %`;
console.log('view | differ | > 8 | > 24 | mean');
for (const r of rows) console.log(r.error ? `${r.name} | ${r.error}` : `${r.name} | ${pct(r.differ)} | ${pct(r.over8)} | ${pct(r.over24)} | ${r.mean.toFixed(3)}`);
if (A.json) writeFileSync(A.json, JSON.stringify(rows, null, 1));

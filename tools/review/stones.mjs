// The stone maps as pictures (src/render/stones.js), lit flat and by a raking
// sun from the upper left, with their means: node tools/review/stones.mjs <dir>
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';
import { drawStones, STONE_KINDS, STONE_PIXELS, STONE_SLOPE, WARMTH } from '../../src/render/stones.js';

const crc = (() => {
  const t = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  return (b) => { let c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
})();
function png(rgb, w, h) {
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(data.length + 12); out.writeUInt32BE(data.length); b.copy(out, 4); out.writeUInt32BE(crc(b), data.length + 8); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const dir = process.argv[2] ?? '.';
mkdirSync(dir, { recursive: true });
const [W, H] = STONE_PIXELS;
const ALBEDO = [0.159, 0.14, 0.113]; // MP_TERRACES albedo.granite
const srgb = (v) => 255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
for (const kind of STONE_KINDS) {
  const t0 = performance.now();
  const { data, stats } = drawStones(kind);
  console.log(kind, `${(performance.now() - t0).toFixed(0)} ms`, `mean ${stats.mean.map((v) => v.toFixed(4)).join(' ')}`, `${stats.stones} stones, ${stats.packing} packing, joints ${(100 * stats.joint).toFixed(1)} %`);
  const rgb = new Uint8Array(W * H * 3);
  const sun = [-0.45, 0.6, 0.66];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (H - 1 - y) * W + x;
    const v = (data[i * 4] / 255) * 2, w = (data[i * 4 + 1] / 255) * 2 - 1;
    const sx = ((data[i * 4 + 2] / 255) * 2 - 1) * STONE_SLOPE, sy = ((data[i * 4 + 3] / 255) * 2 - 1) * STONE_SLOPE;
    const nl = Math.max(0, (-sx * sun[0] - sy * sun[1] + sun[2]));
    const light = 2.5 * nl + 0.9; // sun and sky, about
    for (let c = 0; c < 3; c++) rgb[(y * W + x) * 3 + c] = srgb(ALBEDO[c] * v * (1 + WARMTH[c] * w) * light);
  }
  writeFileSync(join(dir, `stones-${kind}.png`), png(rgb, W, H));
}

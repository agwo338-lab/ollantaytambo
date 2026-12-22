// The landscape's patterns as pictures (src/render/landMaps.js): each layer
// lit as the shader lights it on level ground (the rock: a face to the sun),
// at 1, 1/4 and 1/16 of its size, with drawing times and the canopy's means.
//   node tools/review/land.mjs <dir>
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { encodeRgbPng } from '../bake/png.mjs';
import { drawCanopy, drawLeaves, drawRelief, drawRock, HORIZON, LAND_N as N, SLOPE } from '../../src/render/landMaps.js';

const dir = process.argv[2] ?? '.';
mkdirSync(dir, { recursive: true });
const a = (33.7 * Math.PI) / 180, b = (52.1 * Math.PI) / 180;
const sun = [Math.sin(b) * Math.cos(a), Math.sin(a), -Math.cos(b) * Math.cos(a)];
const srgb = (v) => 255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const save = (name, light) => {
  const rgb = new Uint8Array(N * N * 3);
  for (let i = 0; i < N * N; i++) { const c = light(i); for (let k = 0; k < 3; k++) rgb[i * 3 + k] = srgb(Math.max(0, c[k])); }
  writeFileSync(join(dir, `land-${name}.png`), encodeRgbPng(rgb, N, N));
};
const time = (name, f) => { const t = performance.now(), r = f(); console.log(name, `${(performance.now() - t).toFixed(0)} ms`); return r; };
const C = time('canopy', () => drawCanopy(sun)), R = time('rock', () => drawRock()), S = time('relief', () => drawRelief());
console.log('canopy mean light by slope', C.mean.map((v) => v.toFixed(2)).join(' '), 'mean sky', C.sky.toFixed(2));
const len = Math.hypot(sun[0], sun[2]), tan = sun[1] / len;
save('canopy', (i) => {
  const D = C.data, g = (D[i * 4] / 255 - 0.5) * 2 * SLOPE, h = (D[i * 4 + 1] / 255) * HORIZON, id = D[i * 4 + 3] / 255;
  const l = (h < tan ? Math.max(0, tan - g) : 0) * 1.6 + 0.5 * D[i * 4 + 2] / 255, t = 0.75 + 0.5 * id;
  return [0.16 * l * t, 0.22 * l * t, 0.09 * l * t];
});
save('rock', (i) => {
  const D = R.data, gu = (D[i * 4] / 255 - 0.5) * 2 * SLOPE, gv = (D[i * 4 + 1] / 255 - 0.5) * 2 * SLOPE, t = (D[i * 4 + 2] / 255) * 2, p = D[i * 4 + 3] / 255;
  const l = Math.max(0, 0.6 - 0.4 * gu - 0.55 * gv) + 0.25;
  return [0.4, 0.38, 0.35].map((c, k) => (c * t * (1 - p) + [0.12, 0.16, 0.06][k] * p) * l);
});
save('relief', (i) => { const D = S.data; const l = Math.max(0, 0.55 - (D[i * 4] / 127.5 - 1) * 0.5 + (D[i * 4 + 1] / 127.5 - 1) * 0.4); return [l * 0.6, l * 0.5, l * 0.35]; });
save('noise', (i) => [0, 0, 0].fill((S.data[i * 4 + 3] / 255) ** 2));
const F = time('leaves', () => drawLeaves());
save('leaves', (i) => { const D = F.data, t = D[i * 4] / 127.5, l = 0.35 + 0.8 * Math.max(0, 0.6 - 0.5 * (D[i * 4 + 1] / 127.5 - 1) + 0.4 * (D[i * 4 + 2] / 127.5 - 1)); return D[i * 4 + 3] < 30 ? [0, 0, 0] : [0.12 * t * l, 0.17 * t * l, 0.05 * t * l]; });

// The colour of Machu Picchu's lawns in Sentinel-2 L2A scenes of chosen
// dates: reads small windows of B02/B03/B04/B08/SCL round the llaqta (Earth
// Search, cached under data/raw/machu-picchu/s2-lawns/), keeps the clear
// pixels inside the lawns OpenStreetMap maps (landuse=grass in
// data/sites/machu-picchu/osm/llaqta.json), and prints per scene and for the
// median composite: the lawns' median reflectance (B04, B03, B02 as linear
// R, G, B), that of "pure" pixels (the whole 10 m pixel inside a lawn, more
// than a few metres from its walls), the NDVI spread, and the mixing line of
// R, G, B against NDVI with its value at chosen NDVIs.
//
//   BAKE_SITE=machu-picchu node tools/review/s2-lawns.mjs [--scenes a,b,c] [--set may|dry] [--at 0.7,0.8]
//
// A review tool: the numbers go into the parameters' notes by hand
// (src/shared/params/sites/machu-picchu/terraces.js), nothing here is read
// by the bake.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { SITE_DATA } from '../../src/shared/config.js';
import { curl, openRemoteTiff } from '../lib/curl-geotiff.mjs';
import { lonLatToUtm } from '../lib/utm.mjs';
import { args } from './lib.mjs';

const A = args();
const SETS = {
  // The June-July 2023 scenes of the committed composite (tools/fetch-landcover.mjs).
  dry: ['S2B_18LYL_20230601_0_L2A', 'S2B_18LYL_20230621_0_L2A', 'S2A_18LYL_20230626_0_L2A', 'S2B_18LYL_20230711_0_L2A', 'S2B_18LYL_20230721_0_L2A', 'S2B_18LYL_20230731_0_L2A'],
  // Scenes of May (the end of the rains), 2019-2025, scene cloud below 25 % (clouds are masked per
  // pixel; a scene counts only where most of the lawns are clear: the eastern orbit's swath ends
  // across the site, and its scenes carry few of the lawns).
  may: ['20190510_0', '20190518_0', '20190528_0', '20190530_0', '20200514_0', '20200517_0', '20200527_0', '20200529_0',
    '20210502_0', '20210509_0', '20210522_0', '20210529_0', '20220522_0', '20220524_0', '20230514_0', '20230519_0',
    '20240523_0', '20240528_0', '20250528_0', '20250531_0'],
};
const SAT = { 20190510: 'B', 20190518: 'A', 20190528: 'A', 20190530: 'B', 20200514: 'B', 20200517: 'B', 20200527: 'B', 20200529: 'A',
  20210502: 'B', 20210509: 'B', 20210522: 'B', 20210529: 'B', 20220522: 'A', 20220524: 'B', 20230514: 'A', 20230519: 'B',
  20240523: 'B', 20240528: 'A', 20250528: 'B', 20250531: 'B' };
const sceneId = (s) => (s.startsWith('S2') ? s : `S2${SAT[s.slice(0, 8)]}_18LYL_${s}_L2A`);
const SCENES = (A.scenes ? String(A.scenes).split(',') : SETS[A.set ?? 'may']).map(sceneId);
const AT = String(A.at ?? '0.7,0.75,0.8').split(',').map(Number);
const STAC = 'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items';
const RAW = 'data/raw/machu-picchu/s2-lawns';
mkdirSync(RAW, { recursive: true });
const SCL_OK = new Set([4, 5, 6, 7]);

// Lawns: OSM landuse=grass rings in UTM 18S.
const osm = JSON.parse(readFileSync(`${SITE_DATA}/osm/llaqta.json`, 'utf8'));
const lawns = osm.ways.filter((w) => w.tags?.landuse === 'grass').map((w) => w.coords.map(([lat, lon]) => {
  const u = lonLatToUtm(lon, lat, 18, true);
  return [u.easting, u.northing];
}));
const inRing = (ring, x, y) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const inLawn = (x, y) => lawns.some((r) => inRing(r, x, y));
const all = lawns.flat();
const box = { e0: Math.min(...all.map((p) => p[0])) - 30, e1: Math.max(...all.map((p) => p[0])) + 30, n0: Math.min(...all.map((p) => p[1])) - 30, n1: Math.max(...all.map((p) => p[1])) + 30 };

async function window(item, asset) {
  const key = `${item.id}-${asset}`;
  const bin = `${RAW}/${key}.bin`, meta = `${RAW}/${key}.json`;
  if (existsSync(bin) && existsSync(meta)) {
    const m = JSON.parse(readFileSync(meta, 'utf8')), b = readFileSync(bin);
    return { ...m, data: m.type === 'uint8' ? new Uint8Array(b.buffer, b.byteOffset, b.length) : new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) };
  }
  const tiff = await openRemoteTiff(item.assets[asset].href);
  const img = await tiff.getImage();
  const [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
  const x0 = Math.floor((box.e0 - ox) / rx), x1 = Math.ceil((box.e1 - ox) / rx);
  const y0 = Math.floor((box.n1 - oy) / ry), y1 = Math.ceil((box.n0 - oy) / ry);
  const [data] = await img.readRasters({ window: [x0, y0, x1, y1] });
  const m = { x0, y0, w: x1 - x0, h: y1 - y0, ox, oy, rx, ry, type: data instanceof Uint8Array ? 'uint8' : 'uint16' };
  writeFileSync(bin, Buffer.from(data.buffer, data.byteOffset, data.byteLength));
  writeFileSync(meta, JSON.stringify(m));
  return { ...m, data };
}

// Pixels of the 10 m grid (B02's) inside the lawns: centre inside, and pure
// (all of a 5 × 5 lattice over the pixel and a 3 m margin round it inside).
let grid = null;
const median = (v) => { const s = v.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[(s.length >> 1) - 1] + s[s.length >> 1]) / 2) : NaN; };
const stacks = [];
for (const id of SCENES) {
  const ip = `${RAW}/${id}.json`;
  if (!existsSync(ip)) {
    const r = await curl(`${STAC}/${id}`);
    if (r.status !== 200) { console.log(`${id}: HTTP ${r.status}, skipped`); continue; }
    writeFileSync(ip, r.body);
  }
  const item = JSON.parse(readFileSync(ip, 'utf8'));
  const w = {};
  for (const a of ['blue', 'green', 'red', 'nir', 'scl']) {
    for (let k = 0; ; k++) {
      try { w[a] = await window(item, a); break; } catch (e) { if (k === 2) throw e; console.log(`${id} ${a}: retrying`); }
    }
  }
  const g = w.blue;
  if (!grid) {
    grid = [];
    for (let r = 0; r < g.h; r++) {
      for (let c = 0; c < g.w; c++) {
        const e = g.ox + (g.x0 + c + 0.5) * g.rx, n = g.oy + (g.y0 + r + 0.5) * g.ry;
        if (!inLawn(e, n)) continue;
        let pure = true;
        for (let a = -2; a <= 2 && pure; a++) for (let b = -2; b <= 2 && pure; b++) pure = inLawn(e + a * 2, n + b * 2);
        grid.push({ r, c, e, n, pure });
      }
    }
    console.log(`${grid.length} pixels with their centre in a lawn, ${grid.filter((p) => p.pure).length} pure`);
  }
  // Earth Search's L2A files: reflectance × 10,000, no offset (as fetch-landcover.mjs reads them).
  const at = (win, e, n) => {
    const c = Math.floor((e - win.ox) / win.rx) - win.x0, r = Math.floor((n - win.oy) / win.ry) - win.y0;
    return win.data[r * win.w + c];
  };
  const vals = grid.map((p) => {
    if (!SCL_OK.has(at(w.scl, p.e, p.n))) return null;
    const v = ['red', 'green', 'blue', 'nir'].map((k) => at(w[k], p.e, p.n) * 1e-4);
    return v.some((x) => !(x > 0)) ? null : v;
  });
  const clear = vals.filter(Boolean).length;
  if (clear < grid.length / 2) { console.log(`${id}: ${clear} of ${grid.length} lawn pixels clear, left out`); continue; }
  stacks.push(vals);
  report(`${id.slice(4, 18)} (sun ${item.properties['view:sun_elevation'].toFixed(0)}°)`, vals);
}

function report(name, vals) {
  const ok = grid.map((p, i) => ({ p, v: vals[i] })).filter((o) => o.v);
  const rgb = (list) => [0, 1, 2].map((k) => median(list.map((o) => o.v[k])));
  const nd = (v) => (v[3] - v[0]) / (v[3] + v[0]);
  const f = (a) => `[${a.map((x) => x.toFixed(3)).join(', ')}]`;
  const pure = ok.filter((o) => o.p.pure);
  const ndv = ok.map((o) => nd(o.v)).sort((a, b) => a - b);
  console.log(`${name}: ${ok.length} clear; all ${f(rgb(ok))} g/r ${(rgb(ok)[1] / rgb(ok)[0]).toFixed(2)}; pure (${pure.length}) ${pure.length ? f(rgb(pure)) : '-'} g/r ${pure.length ? (rgb(pure)[1] / rgb(pure)[0]).toFixed(2) : '-'}; NDVI p10/50/90 ${[0.1, 0.5, 0.9].map((q) => ndv[Math.floor(q * (ndv.length - 1))]?.toFixed(2)).join('/')}`);
  return ok;
}

// The composite: per-pixel median over the scenes.
const comp = grid.map((_, i) => {
  const v = stacks.map((s) => s[i]).filter(Boolean);
  return v.length ? [0, 1, 2, 3].map((k) => median(v.map((x) => x[k]))) : null;
});
const ok = report(`median of ${stacks.length} scenes`, comp);
// Mixing line: R, G, B against NDVI over the cells between bare and closed cover.
const nd = (v) => (v[3] - v[0]) / (v[3] + v[0]);
const lo = Number(A.lo ?? 0.35), hi = Number(A.hi ?? 0.85);
const pts = ok.filter((o) => nd(o.v) >= lo && nd(o.v) <= hi);
const fit = [0, 1, 2].map((k) => {
  const xs = pts.map((o) => nd(o.v)), ys = pts.map((o) => o.v[k]);
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, y) => s + y, 0) / ys.length;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  const b = sxy / sxx;
  return { a: my - b * mx, b, r2: (sxy * sxy) / (sxx * syy) };
});
console.log(`mixing line over ${pts.length} cells with NDVI ${lo}–${hi}: r² ${fit.map((q) => q.r2.toFixed(2)).join('/')}`);
for (const x of [0.2, ...AT]) console.log(`  at NDVI ${x}: [${fit.map((q) => (q.a + q.b * x).toFixed(3)).join(', ')}]`);
const top = ok.filter((o) => nd(o.v) >= Number(A.top ?? 0.75));
if (top.length) console.log(`cells with NDVI ≥ ${A.top ?? 0.75}: ${top.length}, median [${[0, 1, 2].map((k) => median(top.map((o) => o.v[k])).toFixed(3)).join(', ')}]`);

// Fetches modern land cover and dry-season surface reflectance for the active
// site's terrain tile (BAKE_SITE) and resamples both onto a 10 m scene grid
// aligned with the terrain grid. Output (committed to the repo, gzip-compressed):
//   data/sites/<site>/landcover/worldcover.u8.gz  ESA WorldCover 2021 class codes
//   data/sites/<site>/landcover/s2-rgb.u8.gz      Sentinel-2 June-July 2023 median reflectance,
//                                    B04/B03/B02 as sRGB-encoded bytes (0 = none)
//   data/sites/<site>/landcover/s2-ndvi.u8.gz     NDVI of the same composite, (ndvi+1)*127 (255 = none)
//   data/sites/<site>/landcover/landcover.json    grid, sources, scenes, attribution
//
// This is the modern landscape. The bake (tools/bake/landcover.mjs) turns it
// into the landscape the model shows. Raster windows are cached in
// data/raw/<site>/landcover/, which is not committed.
//
// For a region (BAKE_SITE=<region>) the grid is its corridor's terrain grid
// itself (45 m), written to data/regions/<region>/landcover/: each cell takes
// the majority WorldCover class of 5×5 samples within it, and the imagery is
// read from the Sentinel-2 overview nearest the grid's spacing; the scenes
// are both sites' together (the corridor spans both orbits' swaths).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { IS_REGION, REGIONS, SITE, sceneToLonLat, SITE_DATA } from '../src/shared/config.js';
import { HeightField } from '../src/shared/heightfield.js';
import { curl, openRemoteTiff } from './lib/curl-geotiff.mjs';
import { lonLatToUtm } from './lib/utm.mjs';

const RAW = `data/raw/${SITE.id}/landcover`;
const OUT = `${SITE_DATA}/landcover`;
mkdirSync(RAW, { recursive: true });
mkdirSync(OUT, { recursive: true });

// The output grid: a site's terrain grid subdivided by 3 (30 m -> 10 m); a
// region's corridor grid as it is.
const terrain = JSON.parse(readFileSync(`${SITE_DATA}/terrain/heightmap.json`, 'utf8'));
const SUB = IS_REGION ? 1 : 3;
const TW = terrain.width ?? terrain.size, TH = terrain.height ?? terrain.size;
const grid = {
  ...(IS_REGION ? { width: (TW - 1) * SUB + 1, height: (TH - 1) * SUB + 1 } : { size: (TW - 1) * SUB + 1 }),
  spacing: terrain.spacing / SUB,
  originX: terrain.originX,
  originZ: terrain.originZ,
  rowOrder: 'north-to-south',
};
// Cells per row (N) and rows (M); square for a site.
const N = grid.width ?? grid.size, M = grid.height ?? grid.size;
const hbuf = readFileSync(`${SITE_DATA}/terrain/heightmap.f32`);
const hf = new HeightField(new Float32Array(hbuf.buffer.slice(hbuf.byteOffset, hbuf.byteOffset + hbuf.length)), terrain);
const cellXZ = (i) => ({ x: grid.originX + (i % N) * grid.spacing, z: grid.originZ + Math.floor(i / N) * grid.spacing });
const CELLS = N * M;

// --- ESA WorldCover --------------------------------------------------------
// Tiles are 3° squares named by their south-west corner; all sites so far lie in the row S15.
const WC = (west) => `https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_S15W${String(-west).padStart(3, '0')}_Map.tif`;
const WORLDCOVER = WC(-75);

// Corner coordinates of the grid, for sizing windows.
const corners = [[0, 0], [N - 1, 0], [0, M - 1], [N - 1, M - 1]].map(([c, r]) =>
  sceneToLonLat(grid.originX + c * grid.spacing, grid.originZ + r * grid.spacing));

/**
 * Reads (and caches) a window of band 0 of a remote GeoTIFF that covers the
 * grid plus a margin. Returns { data, x0, y0, w, h, origin, res }. With
 * `maxRes`, from the coarsest overview whose pixels are no larger (m or °,
 * as the image's units).
 */
async function readWindow(url, key, toPixel, margin = 3, maxRes = 0) {
  const binPath = `${RAW}/${key}.bin`, metaPath = `${RAW}/${key}.json`;
  if (existsSync(binPath) && existsSync(metaPath)) {
    const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
    const buf = readFileSync(binPath);
    const Ctor = meta.type === 'uint8' ? Uint8Array : Uint16Array;
    return { ...meta, data: new Ctor(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)) };
  }
  const tiff = await openRemoteTiff(url);
  const main = await tiff.getImage();
  let image = main;
  if (maxRes > 0) {
    for (let k = 1, count = await tiff.getImageCount(); k < count; k++) {
      const o = await tiff.getImage(k);
      if (Math.abs(o.getResolution(main)[0]) <= maxRes) image = o;
    }
  }
  const view = { getOrigin: () => main.getOrigin(), getResolution: () => image.getResolution(main) };
  const px = corners.map((c) => toPixel(view, c.lon, c.lat));
  const x0 = Math.max(0, Math.floor(Math.min(...px.map((p) => p[0]))) - margin);
  const y0 = Math.max(0, Math.floor(Math.min(...px.map((p) => p[1]))) - margin);
  const x1 = Math.min(image.getWidth(), Math.ceil(Math.max(...px.map((p) => p[0]))) + margin);
  const y1 = Math.min(image.getHeight(), Math.ceil(Math.max(...px.map((p) => p[1]))) + margin);
  const [data] = await image.readRasters({ window: [x0, y0, x1, y1] });
  const meta = {
    x0, y0, w: x1 - x0, h: y1 - y0, type: data instanceof Uint8Array ? 'uint8' : 'uint16',
    origin: main.getOrigin(), res: image.getResolution(main),
  };
  writeFileSync(binPath, Buffer.from(data.buffer, data.byteOffset, data.byteLength));
  writeFileSync(metaPath, JSON.stringify(meta));
  console.log(`  ${key}: ${meta.w}x${meta.h} px`);
  return { ...meta, data };
}

// Geographic rasters: pixel coordinates from the image's origin and resolution.
const geoPixel = (image, lon, lat) => {
  const [ox, oy] = image.getOrigin(), [rx, ry] = image.getResolution();
  return [(lon - ox) / rx, (lat - oy) / ry];
};

console.log('ESA WorldCover 2021');
const wc = await readWindow(WORLDCOVER, 'worldcover-v200-2021', geoPixel);
// East of 72° W the next tile (Cusco).
const wcEast = Math.max(...corners.map((c) => c.lon)) >= -72 ? await readWindow(WC(-72), 'worldcover-v200-2021-w072', geoPixel) : null;
const worldcover = new Uint8Array(CELLS);
// Nearest pixel (pixel-is-area: centres at +0.5).
const wcAt = (x, z) => {
  const { lon, lat } = sceneToLonLat(x, z);
  const w = wcEast && lon >= -72 ? wcEast : wc;
  const px = Math.floor((lon - w.origin[0]) / w.res[0]) - w.x0;
  const py = Math.floor((lat - w.origin[1]) / w.res[1]) - w.y0;
  return w.data[py * w.w + px];
};
// A region's coarse cells: the most frequent class of 5×5 samples (ties to the first found).
const K = IS_REGION ? 5 : 1;
for (let i = 0; i < CELLS; i++) {
  const { x, z } = cellXZ(i);
  if (K === 1) { worldcover[i] = wcAt(x, z); continue; }
  const count = new Map();
  let best = 0, bestN = 0;
  for (let a = 0; a < K; a++) {
    for (let b = 0; b < K; b++) {
      const v = wcAt(x + ((a + 0.5) / K - 0.5) * grid.spacing, z + ((b + 0.5) / K - 0.5) * grid.spacing);
      const c = (count.get(v) ?? 0) + 1;
      count.set(v, c);
      if (c > bestN) { best = v; bestN = c; }
    }
  }
  worldcover[i] = best;
}

// --- Sentinel-2 L2A ----------------------------------------------------------
// Clear dry-season 2023 scenes of MGRS tile 18LYL, from the Earth Search
// STAC catalogue (Element 84), per site.
const SITE_SCENES = {
  // June and early July, scene cloud cover below 3%.
  ollantaytambo: [
    'S2A_18LYL_20230603_0_L2A',
    'S2B_18LYL_20230608_0_L2A',
    'S2B_18LYL_20230618_0_L2A',
    'S2B_18LYL_20230621_0_L2A',
    'S2A_18LYL_20230623_0_L2A',
    'S2A_18LYL_20230703_0_L2A',
  ],
  // The eastern orbit's swath (the 3 June scene, with Ollantaytambo's
  // others) ends at about 72.54° W at this latitude, across the site, so
  // the western orbit's scenes of June and July carry the tile, with scene
  // cloud cover up to 11% (the cloud forest is rarely clear; clouds are
  // masked per pixel).
  'machu-picchu': [
    'S2B_18LYL_20230601_0_L2A',
    'S2B_18LYL_20230621_0_L2A',
    'S2A_18LYL_20230626_0_L2A',
    'S2B_18LYL_20230711_0_L2A',
    'S2B_18LYL_20230721_0_L2A',
    'S2B_18LYL_20230731_0_L2A',
  ],
  // Tile 18LZL, scene cloud cover below 18%, nearly all of it over the
  // forest north of the city's valley.
  cusco: [
    'S2A_18LZL_20230603_0_L2A',
    'S2B_18LZL_20230618_0_L2A',
    'S2A_18LZL_20230623_0_L2A',
    'S2A_18LZL_20230703_0_L2A',
    'S2A_18LZL_20230713_0_L2A',
    'S2A_18LZL_20230723_0_L2A',
  ],
};
const SCENES = IS_REGION ? [...new Set([...REGIONS[SITE.id].members, ...(SITE.beside ? REGIONS[SITE.beside].members : [])].flatMap((id) => SITE_SCENES[id] ?? []))].sort() : SITE_SCENES[SITE.id];
if (!SCENES?.length) throw new Error(`No Sentinel-2 scenes chosen for ${SITE.id}`);
// Imagery at about the grid's spacing: a region's coarse grid reads an overview.
const S2_RES = IS_REGION ? grid.spacing : 0;
const STAC = 'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items';
const BANDS = { red: 'B04', green: 'B03', blue: 'B02', nir: 'B08', scl: 'SCL' };
// Scene classification values kept: vegetation, not vegetated, water,
// unclassified. Dropped: no data, saturated, dark area/topographic shadow,
// cloud shadow, clouds, cirrus, snow.
const SCL_OK = new Set([4, 5, 6, 7]);

const utmCells = (() => {
  const e = new Float64Array(CELLS), n = new Float64Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const { x, z } = cellXZ(i);
    const { lon, lat } = sceneToLonLat(x, z);
    const u = lonLatToUtm(lon, lat, 18, true);
    e[i] = u.easting; n[i] = u.northing;
  }
  return { e, n };
})();
const utmPixel = (image, lon, lat) => {
  const [ox, oy] = image.getOrigin(), [rx, ry] = image.getResolution();
  const u = lonLatToUtm(lon, lat, 18, true);
  return [(u.easting - ox) / rx, (u.northing - oy) / ry];
};

// Sen2Cor's terrain correction leaves sunlit slopes level in brightness, but
// ground the sun did not reach at acquisition reads far too dark. Observations
// are dropped where the slope faced away from the sun (cos i < 0.22) or lay in
// a cast shadow of the terrain, widened by one cell.
const HALF = grid.spacing * 2;
const EDGE = { x0: grid.originX, x1: grid.originX + (N - 1) * grid.spacing, z0: grid.originZ, z1: grid.originZ + (M - 1) * grid.spacing };
const slopeNormal = new Float32Array(CELLS * 3);
for (let i = 0; i < CELLS; i++) {
  const { x, z } = cellXZ(i);
  const dx = (hf.heightAt(x + HALF, z) - hf.heightAt(x - HALF, z)) / (2 * HALF);
  const dz = (hf.heightAt(x, z + HALF) - hf.heightAt(x, z - HALF)) / (2 * HALF);
  const l = Math.hypot(dx, 1, dz);
  slopeNormal.set([-dx / l, 1 / l, -dz / l], i * 3);
}
const groundAt = new Float32Array(CELLS);
for (let i = 0; i < CELLS; i++) { const { x, z } = cellXZ(i); groundAt[i] = hf.heightAt(x, z); }

function illuminationMask(azimuthDeg, elevationDeg) {
  const az = (azimuthDeg * Math.PI) / 180, el = (elevationDeg * Math.PI) / 180;
  const sun = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  const lit = new Uint8Array(CELLS);
  const step = grid.spacing * 1.5, rise = step * Math.tan(el);
  const maxH = terrain.maxHeight;
  for (let i = 0; i < CELLS; i++) {
    const cosI = slopeNormal[i * 3] * sun[0] + slopeNormal[i * 3 + 1] * sun[1] + slopeNormal[i * 3 + 2] * sun[2];
    if (cosI < 0.22) continue;
    let { x, z } = cellXZ(i), y = groundAt[i] + 2;
    let shadow = false;
    while (y < maxH) {
      x += sun[0] / Math.cos(el) * step; z += sun[2] / Math.cos(el) * step; y += rise;
      if (x < EDGE.x0 || x > EDGE.x1 || z < EDGE.z0 || z > EDGE.z1) break;
      if (hf.heightAt(x, z) > y) { shadow = true; break; }
    }
    if (!shadow) lit[i] = 1;
  }
  // Widen shadows by one cell.
  const out = new Uint8Array(lit);
  for (let r = 1; r < M - 1; r++) {
    for (let c = 1; c < N - 1; c++) {
      const i = r * N + c;
      if (!lit[i - 1] || !lit[i + 1] || !lit[i - N] || !lit[i + N]) out[i] = 0;
    }
  }
  return out;
}

const stacks = { red: [], green: [], blue: [], nir: [] };
const scenesUsed = [];
for (const id of SCENES) {
  console.log(`Sentinel-2 ${id}`);
  const itemPath = `${RAW}/${id}.json`;
  if (!existsSync(itemPath)) {
    const r = await curl(`${STAC}/${id}`);
    if (r.status !== 200) throw new Error(`STAC item ${id}: HTTP ${r.status}`);
    writeFileSync(itemPath, r.body);
  }
  const item = JSON.parse(readFileSync(itemPath, 'utf8'));
  const win = {};
  for (const [asset, band] of Object.entries(BANDS)) {
    win[asset] = await readWindow(item.assets[asset].href, `${id}-${band}`, utmPixel, 3, S2_RES);
  }
  // Earth Search's metadata gives offset -0.1, but these files store
  // reflectance x 10,000 without the +1000 offset (dark water reads ~200), so
  // no offset is applied. Guard against a change of convention.
  const sorted = Float32Array.from(win.blue.data.filter((v) => v > 0)).sort();
  const p1 = sorted[Math.floor(sorted.length * 0.01)];
  if (p1 > 900) throw new Error(`${id}: B02 1st percentile ${p1}; the files now carry the +1000 offset`);

  const sample = (asset, i, nearest) => {
    const w = win[asset], { origin, res } = w;
    const fx = (utmCells.e[i] - origin[0]) / res[0] - 0.5 - w.x0;
    const fy = (utmCells.n[i] - origin[1]) / res[1] - 0.5 - w.y0;
    if (nearest) return w.data[Math.round(fy) * w.w + Math.round(fx)];
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const at = (x, y) => w.data[y * w.w + x];
    return at(x0, y0) * (1 - tx) * (1 - ty) + at(x0 + 1, y0) * tx * (1 - ty)
      + at(x0, y0 + 1) * (1 - tx) * ty + at(x0 + 1, y0 + 1) * tx * ty;
  };
  const lit = illuminationMask(item.properties['view:sun_azimuth'], item.properties['view:sun_elevation']);
  const layers = { red: new Float32Array(CELLS), green: new Float32Array(CELLS), blue: new Float32Array(CELLS), nir: new Float32Array(CELLS) };
  let kept = 0;
  for (let i = 0; i < CELLS; i++) {
    const ok = lit[i] && SCL_OK.has(sample('scl', i, true));
    for (const k of Object.keys(layers)) {
      const v = ok ? sample(k, i, false) : 0;
      layers[k][i] = v > 0 ? v * 1e-4 : NaN;
    }
    if (ok) kept++;
  }
  for (const k of Object.keys(layers)) stacks[k].push(layers[k]);
  scenesUsed.push({
    id, datetime: item.properties.datetime, cloudCover: item.properties['eo:cloud_cover'],
    sunAzimuth: +item.properties['view:sun_azimuth'].toFixed(2), sunElevation: +item.properties['view:sun_elevation'].toFixed(2),
    validFraction: +(kept / CELLS).toFixed(3),
  });
  console.log(`  ${((kept / CELLS) * 100).toFixed(1)}% of cells clear`);
}

function median(values) {
  const v = values.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  if (v.length === 0) return NaN;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
const srgbByte = (c) => {
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.max(1, Math.min(255, Math.round(s * 255)));
};

const rgb = new Uint8Array(CELLS * 3);
const ndvi = new Uint8Array(CELLS).fill(255);
let filled = 0;
for (let i = 0; i < CELLS; i++) {
  const m = Object.fromEntries(Object.keys(stacks).map((k) => [k, median(stacks[k].map((s) => s[i]))]));
  if (Number.isNaN(m.red) || Number.isNaN(m.green) || Number.isNaN(m.blue)) continue;
  rgb[i * 3] = srgbByte(m.red); rgb[i * 3 + 1] = srgbByte(m.green); rgb[i * 3 + 2] = srgbByte(m.blue);
  if (!Number.isNaN(m.nir)) ndvi[i] = Math.round(((m.nir - m.red) / (m.nir + m.red) + 1) * 127);
  filled++;
}
console.log(`Composite covers ${((filled / CELLS) * 100).toFixed(1)}% of cells`);

writeFileSync(`${OUT}/worldcover.u8.gz`, gzipSync(worldcover, { level: 9 }));
writeFileSync(`${OUT}/s2-rgb.u8.gz`, gzipSync(rgb, { level: 9 }));
writeFileSync(`${OUT}/s2-ndvi.u8.gz`, gzipSync(ndvi, { level: 9 }));
writeFileSync(`${OUT}/landcover.json`, JSON.stringify({
  ...grid,
  layers: {
    worldcover: { file: 'worldcover.u8.gz', type: 'uint8', bands: 1, encoding: `ESA WorldCover class code (10 tree, 20 shrub, 30 grass, 40 crop, 50 built-up, 60 bare/sparse, 70 snow/ice, 80 water, 90 herbaceous wetland, 95 mangrove, 100 moss/lichen); ${K > 1 ? 'majority of 5×5 samples per cell' : 'nearest pixel'}` },
    s2rgb: { file: 's2-rgb.u8.gz', type: 'uint8', bands: 3, encoding: 'median surface reflectance of B04, B03, B02 over clear, sunlit observations, sRGB transfer function, 0 = none; bilinear' },
    s2ndvi: { file: 's2-ndvi.u8.gz', type: 'uint8', bands: 1, encoding: 'round((NDVI + 1) * 127) from the median B08 and B04, 255 = no clear observation' },
  },
  sources: [
    {
      name: 'ESA WorldCover 10 m 2021 v200',
      url: WORLDCOVER,
      licence: 'CC BY 4.0',
      attribution: '© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium',
    },
    {
      name: 'Sentinel-2 L2A (Earth Search, Element 84)',
      url: STAC,
      licence: 'Copernicus Sentinel data terms (free, full and open access)',
      attribution: 'Contains modified Copernicus Sentinel data (2023)',
      scenes: scenesUsed,
    },
  ],
  attribution: '© ESA WorldCover project 2021, CC BY 4.0. Contains modified Copernicus Sentinel data (2021, 2023).',
}, null, 2) + '\n');
console.log(`Wrote ${OUT}/ (${N}x${M} cells at ${grid.spacing} m)`);

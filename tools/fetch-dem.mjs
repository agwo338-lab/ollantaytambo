// Downloads the Copernicus GLO-30 DEM tile covering the active site
// (BAKE_SITE) and resamples it onto the scene's metric grid. Output
// (committed to the repo):
//   data/sites/<site>/terrain/heightmap.f32   Float32 heights, row-major, row 0 = north edge
//   data/sites/<site>/terrain/heightmap.json  grid metadata and attribution
// For a region (BAKE_SITE=<region>, REGIONS in src/shared/config.js) the grid
// is its corridor's box (regionBox) at its spacing, written to
// data/regions/<region>/terrain/ with `width` and `height` in place of `size`.
//
// The raw tile (~40 MB) is cached in data/raw/, which is not committed; one
// tile (1° square) serves every site inside it.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fromFile } from 'geotiff';
import { IS_REGION, regionBox, SITE, sceneToLonLat, SITE_DATA } from '../src/shared/config.js';

// Tiles are named by their south-west corner: S14_00_W073_00 covers 14°S–13°S, 73°W–72°W.
const corner = (v, pos, neg) => `${v < 0 ? neg : pos}${String(Math.abs(v)).padStart(pos === 'N' ? 2 : 3, '0')}_00`;
const TILE = `Copernicus_DSM_COG_10_${corner(Math.floor(SITE.origin.lat), 'N', 'S')}_${corner(Math.floor(SITE.origin.lon), 'E', 'W')}_DEM`;
const URL = `https://copernicus-dem-30m.s3.amazonaws.com/${TILE}/${TILE}.tif`;
const RAW = `data/raw/${TILE}.tif`;

mkdirSync('data/raw', { recursive: true });
mkdirSync(`${SITE_DATA}/terrain`, { recursive: true });

if (!existsSync(RAW)) {
  console.log(`Downloading ${URL}`);
  // curl honours HTTPS_PROXY; Node's fetch does not by default.
  const r = spawnSync('curl', ['-fL', '--retry', '3', '-o', RAW, URL], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('DEM download failed');
}

const tiff = await fromFile(RAW);
const image = await tiff.getImage();
const [west, south, east, north] = image.getBoundingBox();
const W = image.getWidth();
const H = image.getHeight();
const [band] = await image.readRasters();
const pxLon = (east - west) / W;
const pxLat = (north - south) / H;

// Bilinear sample at a lon/lat; pixel-is-area, so centres sit at +0.5.
function sample(lon, lat) {
  const fx = (lon - west) / pxLon - 0.5;
  const fy = (north - lat) / pxLat - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const at = (x, y) => band[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  return (
    at(x0, y0) * (1 - tx) * (1 - ty) + at(x0 + 1, y0) * tx * (1 - ty) +
    at(x0, y0 + 1) * (1 - tx) * ty + at(x0 + 1, y0 + 1) * tx * ty
  );
}

// A site: a square of odd vertex count, so the scene origin falls on a
// vertex. A region: its corridor's box.
const sp = SITE.spacing;
let nx, nz, x0, z0;
if (IS_REGION) {
  const box = regionBox(SITE);
  nx = Math.round((box.x1 - box.x0) / sp) + 1; nz = Math.round((box.z1 - box.z0) / sp) + 1;
  x0 = box.x0; z0 = box.z0;
} else {
  nx = nz = 2 * Math.round(SITE.extent / sp / 2) + 1;
  x0 = z0 = -(sp * (nx - 1)) / 2;
}
const heights = new Float32Array(nx * nz);
let min = Infinity, max = -Infinity;
for (let row = 0; row < nz; row++) {
  const z = z0 + row * sp; // row 0 = north (z negative)
  for (let col = 0; col < nx; col++) {
    const x = x0 + col * sp;
    const { lon, lat } = sceneToLonLat(x, z);
    if (lon < west || lon > east || lat < south || lat > north) {
      throw new Error('Terrain extent crosses the DEM tile edge; a second tile is needed');
    }
    const h = sample(lon, lat);
    heights[row * nx + col] = h;
    if (h < min) min = h;
    if (h > max) max = h;
  }
}

writeFileSync(`${SITE_DATA}/terrain/heightmap.f32`, Buffer.from(heights.buffer));
writeFileSync(
  `${SITE_DATA}/terrain/heightmap.json`,
  JSON.stringify(
    {
      ...(IS_REGION ? { width: nx, height: nz } : { size: nx }),
      spacing: sp,
      originX: x0,
      originZ: z0,
      rowOrder: 'north-to-south',
      minHeight: Math.round(min * 10) / 10,
      maxHeight: Math.round(max * 10) / 10,
      verticalDatum: 'EGM2008',
      source: `Copernicus GLO-30 DEM, tile ${TILE}`,
      attribution:
        'Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',
    },
    null,
    2,
  ) + '\n',
);
console.log(`Wrote ${nx}x${nz} heightmap, ${min.toFixed(0)}–${max.toFixed(0)} m`);

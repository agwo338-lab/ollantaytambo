// The open ground beyond the near region as two images the viewer samples per
// pixel (surface `land`; src/render/bakedMaterial.js, src/render/landscape.js):
// its albedo and its cover on the land-cover grid, or a multiple of it. A
// vertex every 30 or 45 m cannot hold them: colours drawn between vertices
// smear over a triangle, more so on the simplified levels, and an edge
// between forest and rock cannot be broken up at the scale of crowns. The
// images are the same at every level of detail and every moment, so the
// parts' vertices no longer carry a colour (tools/bake.mjs, COLOR_0).
//
// ground-albedo.png  sRGB, 8 bits a channel
// ground-cover.png   one byte: 0 bare rock .. 128 open ground .. 255 closed
//                    forest (0.4 of the way to it: shrubs). One scale, so
//                    that between rock and forest lies open ground.
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeGreyPng, encodeRgbPng } from './png.mjs';
import { COVER } from './landcover.mjs';
import { linearToSrgb } from './export.mjs';

const LEVEL = {
  [COVER.FOREST]: 1, [COVER.WOOD]: 0.72, [COVER.RIPARIAN]: 0.8, [COVER.SHRUB]: 0.38, [COVER.GRASS]: 0.08, [COVER.ROCK]: -0.9,
};

/**
 * @param albedoAt (x, z) => [r, g, b], linear, for a patch of `spacing` metres
 * @param classAt (x, z) => the class (COVER) there
 * @param grid { x0, z0, spacing, width, height } of the images' nodes
 * @param grass (x, z) => the grassland's share of shrubs there, where it is not the common one
 */
export function groundImages({ albedoAt, classAt, grid, grass = () => undefined }) {
  const { x0, z0, spacing, width, height } = grid;
  const rgb = new Uint8Array(width * height * 3), cover = new Uint8Array(width * height);
  for (let r = 0; r < height; r++) for (let c = 0; c < width; c++) {
    const x = x0 + c * spacing, z = z0 + r * spacing, i = r * width + c;
    const a = albedoAt(x, z), k = classAt(x, z);
    for (let j = 0; j < 3; j++) rgb[i * 3 + j] = Math.round(linearToSrgb(a[j]) * 255);
    cover[i] = Math.round(128 + 127 * ((k === COVER.GRASS ? grass(x, z) : undefined) ?? LEVEL[k] ?? 0));
  }
  return { grid, rgb, cover };
}

/** Writes them beside a target's manifest; returns the manifest's entry. */
export function writeGroundImages({ grid, rgb, cover, near }, dir) {
  mkdirSync(`baked/${dir}`, { recursive: true });
  const { width, height } = grid;
  const files = { albedo: encodeRgbPng(rgb, width, height), cover: encodeGreyPng(cover, width, height) };
  const out = { ...grid, near };
  for (const [name, png] of Object.entries(files)) {
    out[name] = `${dir}/ground-${name}.png`;
    writeFileSync(`baked/${out[name]}`, png);
  }
  out.bytes = files.albedo.length + files.cover.length;
  console.log(`Wrote baked/${dir}/ground-*.png: ${width} × ${height} at ${grid.spacing} m, ${(files.albedo.length / 1e6).toFixed(2)} + ${(files.cover.length / 1e6).toFixed(2)} MB`);
  return out;
}

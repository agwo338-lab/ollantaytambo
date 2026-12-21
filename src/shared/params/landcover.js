// Albedo of each ground-cover class of the model's date (linear surface
// reflectance), shared by the sites. The measured values are June class
// medians in Sentinel-2 imagery, at Ollantaytambo unless named; 10 m pixel
// means, so they include the shadows of tussocks and stones the bake cannot
// resolve. The vegetation classes are turned from the bands (B04, B03, B02)
// into linear sRGB (tools/review/s2-srgb.mjs): the bands are not sRGB's
// primaries, and for green leaves sRGB red is about 1.5 times B04, green
// 0.88 times B03, blue 0.65 times B02.
import { p } from './schema.js';

const m = (label, rgb, note) => p(label, rgb, 'linear RGB', 'measured', 'sentinel2', note);
const e = (label, rgb, note) => p(label, rgb, 'linear RGB', 'inferred', 'sentinel2', note);
// The true colour of a class read in the bands: unmixed (non-negative least
// squares over the end-members' own Sentinel-2 bands) into a closed canopy
// of green leaves (the leaf spectrum through an isotropic multiple-scattering
// canopy, ω = 2ρ), dry litter (Grass_Golden_Dry_GDS480) and brown soil (the
// mean of eight ECOSTRESS loams), each taken through the CIE 1931 2°
// observer under D65 into linear sRGB, plus what the mixture leaves of the
// bands as it is (USGS Spectral Library 7, Kokaly et al. 2017; ECOSTRESS,
// Meerdink et al. 2019). Inferred: measured bands through a model.
const T = 'Turned into linear sRGB from the bands (MP153; tools/review/s2-srgb.mjs): ';
const v = (label, rgb, bands, how, note = '') => p(label, rgb, 'linear RGB', 'inferred', 'sentinel2',
  `${note ? `${note} ` : ''}${T}${how}. As the bands read it (B04, B03, B02) [${bands.join(', ')}], the value until December 2026. Spectra: usgsSplib07, ecostress2019.`);

export const LANDCOVER = {
  title: 'Ground cover',
  albedo: {
    stubble: v('Valley fields after harvest', [0.095, 0.074, 0.034], [0.094, 0.081, 0.053], 'green grass canopy 0.39, litter 0.32, soil 0.06 of their reflectance', 'Median of floor fields.'),
    bareSoil: m('Ploughed or bare field soil', [0.130, 0.103, 0.075], 'Floor fields with NDVI below 0.35. Not vegetation, so left as the bands read it (MP153): unmixed into soil and granite spectra it would be [0.128, 0.096, 0.057] in linear sRGB, blue lower by about a quarter (ledger MP190).'),
    greenPlot: v('Green irrigated plots', [0.050, 0.051, 0.018], [0.042, 0.057, 0.030], 'green grass canopy 0.80, litter 0.06, soil 0.06', 'Floor fields with NDVI above 0.7.'),
    terrace: v('Terraced slopes', [0.085, 0.066, 0.033], [0.085, 0.072, 0.050], 'green grass canopy 0.30, litter 0.34', 'Between field and slope grass values, a choice.'),
    grass: v('Slope grass and scrub, 2,800–3,900 m', [0.072, 0.056, 0.030], [0.072, 0.061, 0.045], 'green grass canopy 0.26, litter 0.29 (residual 0.003)', 'Class median.'),
    puna: v('Puna grassland, 3,900–4,500 m', [0.074, 0.056, 0.027], [0.074, 0.061, 0.042], 'green grass canopy 0.21, litter 0.29, soil 0.01', 'Class median.'),
    shrub: v('Shrub thicket', [0.050, 0.040, 0.022], [0.045, 0.044, 0.032], 'canopy of evergreen shrub leaves (manzanita, blackbrush, juniper) 0.22, litter 0.14 (residual 0.003)', 'Class median.'),
    wood: v('Native scrub woodland', [0.060, 0.047, 0.025], [0.056, 0.052, 0.037], 'shrub canopy 0.22, litter 0.19', 'Scrub mixed with grass, in place of modern plantations (a choice between the classes).'),
    rock: m('Rock and scree', [0.100, 0.087, 0.072], 'Not vegetation, so left as the bands read it: in linear sRGB about [0.099, 0.083, 0.062] (ledger MP190).'),
    riparian: v('Wooded river margins', [0.051, 0.045, 0.024], [0.048, 0.050, 0.034], 'canopy of green broadleaf leaves (aspen, maple, oak, walnut) 0.31, litter 0.16', 'A choice between the tree and shrub classes.'),
    wetland: v('High-altitude bog', [0.057, 0.056, 0.025], [0.050, 0.062, 0.038], 'green grass canopy 0.75, litter 0.15', 'A choice.'),
    forest: p('Montane cloud forest canopy (Machu Picchu)', [0.023, 0.030, 0.013], 'linear RGB', 'inferred', 'sentinel2',
      'Median of the WorldCover tree pixels of the Machu Picchu tile in a June–July 2023 composite (sunlit observations only, 1.5 million pixels); 0.021–0.028 red from 3,200 m to below 2,200 m. As the bands read it (B04, B03, B02) [0.024, 0.034, 0.019], the value until December 2026. ' + T + 'unmixed, it is a broadleaf canopy (aspen, maple, oak, walnut leaves through an isotropic multiple-scattering canopy) at 0.34 of its reflectance with litter 0.04 and soil 0.02, [0.029, 0.030, 0.013]: the canopy\'s red is half again what a closed canopy of green leaves gives at its green, from bark, epiphytes, dead leaves and the shade between crowns, or the atmospheric correction\'s residual over a dark target, which the unmixing cannot tell apart (ledger MP192). As for the llaqta\'s sward, the forest is seen across its canopy rather than down through its gaps, so it takes the closed canopy\'s chromaticity (red 0.78 and blue 0.43 times green) at that green; taken with the litter and soil it read olive-brown from the plazas and the air, where photographs show the forest green. Spectra: usgsSplib07, ecostress2019.'),
    snow: p('Glaciers and snowfields', [0.70, 0.71, 0.73], 'linear RGB', 'sourced', 'cuffeyPaterson2010',
      'Broadband albedo of old clean dry snow 0.70–0.85, of clean firn 0.50–0.65 and of clean glacier ice 0.34–0.51 (Cuffey and Paterson 2010, Table 5.2); 0.70 takes the aged snow and firn of a tropical glacier\'s upper slopes in the dry season, a little bluer in the visible. Not measured: the Sentinel-2 composite keeps few snow observations (its WorldCover snow cells have a median red reflectance of 0.18, rock showing through). Given to WorldCover\'s snow and ice class (70) at its 2021 extent; see the Urubamba corridor\'s glaciers.'),
    water: e('River water', [0.046, 0.056, 0.060], 'Measured body reflectance (0.028, 0.034, 0.022) plus a diffuse equivalent of reflected sky.'),
  },
};

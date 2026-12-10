// Albedo of each ground-cover class of the model's date (linear surface
// reflectance), shared by the sites. The measured values are June class
// medians in Sentinel-2 imagery, at Ollantaytambo unless named; 10 m pixel
// means, so they include the shadows of tussocks and stones the bake cannot
// resolve.
import { p } from './schema.js';

const m = (label, rgb, note) => p(label, rgb, 'linear RGB', 'measured', 'sentinel2', note);
const e = (label, rgb, note) => p(label, rgb, 'linear RGB', 'inferred', 'sentinel2', note);

export const LANDCOVER = {
  title: 'Ground cover',
  albedo: {
    stubble: m('Valley fields after harvest', [0.094, 0.081, 0.053], 'Median of floor fields.'),
    bareSoil: m('Ploughed or bare field soil', [0.130, 0.103, 0.075], 'Floor fields with NDVI below 0.35.'),
    greenPlot: m('Green irrigated plots', [0.042, 0.057, 0.030], 'Floor fields with NDVI above 0.7.'),
    terrace: e('Terraced slopes', [0.085, 0.072, 0.050], 'Between field and slope grass values.'),
    grass: m('Slope grass and scrub, 2,800–3,900 m', [0.072, 0.061, 0.045]),
    puna: m('Puna grassland, 3,900–4,500 m', [0.074, 0.061, 0.042]),
    shrub: m('Shrub thicket', [0.045, 0.044, 0.032]),
    wood: e('Native scrub woodland', [0.056, 0.052, 0.037], 'Scrub mixed with grass, in place of modern plantations.'),
    rock: m('Rock and scree', [0.100, 0.087, 0.072]),
    riparian: e('Wooded river margins', [0.048, 0.050, 0.034]),
    wetland: e('High-altitude bog', [0.050, 0.062, 0.038]),
    forest: m('Montane cloud forest canopy (Machu Picchu)', [0.024, 0.034, 0.019], 'Median of the WorldCover tree pixels of the Machu Picchu tile in a June–July 2023 composite (sunlit observations only, 1.5 million pixels); 0.021–0.028 red from 3,200 m to below 2,200 m.'),
    snow: p('Glaciers and snowfields', [0.70, 0.71, 0.73], 'linear RGB', 'sourced', 'cuffeyPaterson2010',
      'Broadband albedo of old clean dry snow 0.70–0.85, of clean firn 0.50–0.65 and of clean glacier ice 0.34–0.51 (Cuffey and Paterson 2010, Table 5.2); 0.70 takes the aged snow and firn of a tropical glacier\'s upper slopes in the dry season, a little bluer in the visible. Not measured: the Sentinel-2 composite keeps few snow observations (its WorldCover snow cells have a median red reflectance of 0.18, rock showing through). Given to WorldCover\'s snow and ice class (70) at its 2021 extent; see the Urubamba corridor\'s glaciers.'),
    water: e('River water', [0.046, 0.056, 0.060], 'Measured body reflectance (0.028, 0.034, 0.022) plus a diffuse equivalent of reflected sky.'),
  },
};

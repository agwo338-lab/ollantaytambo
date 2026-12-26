// The straw of the thatched roofs as the viewer draws it close up
// (src/render/straws.js: a periodic picture of straws laid one by one; the
// `thatch` pattern of src/render/bakedMaterial.js lays it over the slopes).
// Drawing only: nothing here is traced. The roofs' shape is TOWN.roof.
import { p } from './schema.js';

const PHOTOS = 'commonsThatch2014';

export const STRAW = {
  title: 'Straw of the thatched roofs',
  map: {
    size: p('Straw maps: side of the repeating tile', 1.2, 'm', 'choice', null, 'Each course takes another part of the map, and its straws lean their own way, so that the repeat does not show.'),
    pixels: p('Straw maps: pixels along a side', 1024, 'px', 'choice', null, 'A straw is then two to three pixels wide.'),
    slope: p('Straw maps: steepest slope stored', 1.5, 'm/m', 'choice', null, ''),
  },
  // [new, neatly combed; old, left to the weather]
  length: p('Visible length of a straw: shortest and longest', [[0.05, 0.22], [0.1, 0.45]], 'm', 'choice', PHOTOS, 'Estimated by eye: short ends all over the reconstructed roof at Machu Picchu, long loose stalks on the aged one at Ollantaytambo.'),
  width: p('Width of a straw', [0.0022, 0.0042], 'm', 'choice', PHOTOS, 'Stalks of ichu are one to three millimetres thick; drawn a little wider, so that a pixel of the map can hold them.'),
  jitter: p('How far single straws lie from the way of their bundle (standard deviation)', [8, 13], 'degrees', 'choice', PHOTOS, 'On the aged roof many straws cross at 20–40°.'),
  stray: p('Share of loose straws lying at any angle up to 60° on top', [0.015, 0.05], '', 'choice', PHOTOS, ''),
  depth: p('Depth of the open straw at the surface', [0.014, 0.024], 'm', 'choice', null, 'Sets how dark the gaps between the straws are.'),
  tone: p('Spread of brightness from straw to straw', [0.3, 0.26], '', 'choice', PHOTOS, 'Bleached ends beside grey and rotten ones.'),
  lean: p('How far the bundles fan out below the cord that holds them', [0.08, 0.42], 'm/m', 'choice', PHOTOS, 'On the aged roof the straw spreads in fans from under each cord, 10–25° either way.'),
  tuft: p('Tufts: width, and how far they stand proud', [[0.34, 0.02], [0.46, 0.05]], 'm', 'choice', PHOTOS, 'Mottling 0.3–0.5 m across on the reconstructed roof, mounds of 0.5–0.8 m on the aged one; the largest are in the roof\'s own shape (TOWN.roof.moundAmplitude).'),
  // [new; old]: strength of the streaks down the slope, of the bleached and rotten patches
  weather: p('Weathering seen from afar: strength of the streaks down the slope, of the bleached and dark patches', [[0.22, 0.2], [0.42, 0.4]], '', 'inferred', PHOTOS, 'The aged roof at Ollantaytambo is stained darker in its hollows; streaks and patches are drawn a metre to several across, so that a roof does not turn into one flat colour from the air.'),
  moss: p('Mosses and lichens on old thatch turned from the sun: share of the straw\'s light left', [0.76, 0.755, 0.68], '', 'choice', null, 'Small plants grow on the aged roof at Ollantaytambo; kept faint and brownish, the valley being dry for half the year.'),
  mended: p('Share of an old roof mended with newer straw, in strips two courses deep', 0.1, '', 'choice', null, 'Chapels in the region are rethatched every five to ten years, with patching between.'),
};

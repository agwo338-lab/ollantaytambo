// The Urubamba in Machu Picchu's tile (tools/bake/river.mjs): its falling
// level, the channel cut to it, its water and boulders. Imported by path,
// like the water works, so that the other sites' bakes do not read it.
import { p } from '../../schema.js';

const c = (label, value, unit, note) => p(label, value, unit, 'choice', null, note);

export const MP_RIVER = {
  title: 'The Urubamba: Machu Picchu',
  course: p('Course', 'the centreline of Río Urubamba in OpenStreetMap', '', 'measured', 'osm', 'The survey map of the gorge printed in Machupicchu. Investigaciones interdisciplinarias, vol. II (Fig. 36) draws the river on the same line, to within its width.'),
  level: {
    low: p('Level of the water: weight of the ground above the line against the ground below it', 0.1, '', 'inferred', 'copernicusDem',
      'The 30 m elevation model cannot see the floor of a gorge narrower than two of its cells: along the river it rises by up to 45 m where the walls close in and falls again behind. A river only falls. Its level is the falling line that runs through the low points of the model, the ground under the line weighing nine times that above it.'),
    fall: c('Level of the water: least fall', 0.004, '', 'In metres a metre; the model\'s mean along the tile is 0.027.'),
    ease: c('Level of the water: length over which it is evened', 420, 'm', 'Pools and drops shorter than this are not in the model.'),
  },
  channel: {
    width: p('Channel between the feet of its banks', 34, 'm', 'inferred', 'outworks2020', 'The two bank lines of the survey map (vol. II, Fig. 36) stand 36 to 40 m apart below the llaqta.'),
    water: c('Width of the water in May', 25, 'm', 'Falling water at the start of the dry season; the rest of the channel is boulders and gravel. The elevation and land-cover data do not give it.'),
    depth: c('Depth of the bed under the water in the middle', 1.4, 'm', 'Never seen; keeps the bed clear of the water on the coarser rings of ground.'),
    bar: c('Height of the gravel at the foot of the banks over the water', 1.0, 'm', 'Below the reach of the floods that carry the boulders.'),
    bank: c('Steepest bank cut into the model\'s hillside, rise over run', 1.15, '', 'Where the model fills the gorge. About 49°: broken granite.'),
    fill: c('Slope of the ground built up where the model lies under the river, fall over run', 0.3, '', 'The line runs a little over the lowest cells of the model.'),
    clear: c('Trees keep off the channel by', 2, 'm', 'Floods strip the banks.'),
  },
  boulders: {
    size: c('Boulders in the channel: least, median and greatest length', [1.1, 2.2, 7], 'm', 'Unsourced recollection: below Machu Picchu the bed is crowded with granite boulders from a metre to the size of a small house.'),
    each: c('Boulders in the channel: one to every so many metres of river, on gentle and on steep stretches', [7, 4], 'm', 'Densest where the river falls fastest.'),
    stretch: c('Boulders in the channel: stretch they are placed on in full (x, z of the scene); elsewhere one in five', [[-1200, 4900], [-1700, 2900]], 'm', 'The gorge round Machu Picchu, along which the river roads run.'),
    round: c('Boulders in the channel: relief of their faces', 0.16, '', 'Worn round by the river.'),
  },
  albedo: {
    water: p('River water', [0.028, 0.034, 0.022], 'linear RGB', 'measured', 'sentinel2', 'What comes up out of clear, shallow water of the Urubamba on the valley floor at Ollantaytambo, in the satellite\'s bands; the sky it reflects is added by the angle of view (src/render/bakedMaterial.js, pattern river).'),
    foam: c('White water', [0.52, 0.55, 0.55], 'linear RGB', 'Air in water scatters like snow with less of it; a diffuse stand-in.'),
    gravel: c('River gravel and sand', [0.155, 0.147, 0.13], 'linear RGB', 'Granite broken small, damp, with sand between: darker than the boulders. The soil pattern (src/render/bakedMaterial.js) draws stones on ground as grey as this.'),
    boulder: c('River boulders', [0.27, 0.255, 0.23], 'linear RGB', 'Granite scoured clean by the floods, paler than the lichened rock of the slopes.'),
  },
};

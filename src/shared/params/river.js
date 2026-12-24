// The Urubamba and the Kusichaka through the region (tools/river-levels.mjs,
// tools/bake/river.mjs): their falling level, the channel cut to it, its water
// and boulders. Imported by path, not through index.js, which the viewer reads.
import { p } from './schema.js';

const c = (label, value, unit, note) => p(label, value, unit, 'choice', null, note);

export const RIVER = {
  title: 'The Urubamba and the Kusichaka',
  course: p('Course', 'the centrelines of Río Urubamba and of the river of the Kusichaka valley in OpenStreetMap', '', 'measured', 'osm', 'The survey map of the gorge printed in Machupicchu. Investigaciones interdisciplinarias, vol. II (Fig. 36) draws the Urubamba below Machu Picchu on the same line, to within its width. Whether the river ran in the same bed on the open valley floor at Ollantaytambo in 1520 is not known.'),
  level: {
    low: p('Level of the water: weight of the ground above the line against the ground below it, for the great river and the side river', [0.1, 0.02], '', 'inferred', 'copernicusDem',
      'The 30 m elevation model cannot see the floor of a gorge narrower than two of its cells: along the river it rises by up to 45 m where the walls close in and falls again behind. A river only falls. Its level is the falling line that runs through the low points of the model, the ground under the line weighing nine times that above it (fifty times for the narrower Kusichaka).'),
    fall: c('Level of the water: least fall, as a share of the fall over the 3 km about the point; and at most', [0.15, 0.004], '', 'In metres a metre. The river falls 0.004 at Ollantaytambo and 0.027 below Machu Picchu.'),
    ease: c('Level of the water: length over which it is evened, for the great river and the side river', [420, 150], 'm', 'Pools and drops shorter than this are not in the model.'),
  },
  slopes: c('Fall of the river at which the gorge\'s width takes over from the valley\'s', [0.007, 0.018], '', 'In metres a metre, over 3 km.'),
  channel: {
    width: p('Channel between the feet of its banks, in the gorge', 34, 'm', 'inferred', 'outworks2020', 'The two bank lines of the survey map (vol. II, Fig. 36) stand 36 to 40 m apart below the llaqta.'),
    water: c('Width of the water in May, in the gorge', 25, 'm', 'Falling water at the start of the dry season; the rest of the channel is boulders and gravel. The elevation and land-cover data do not give it.'),
    valley: p('Channel, and water in May, on the open valley floor', [46, 32], 'm', 'inferred', 'worldcover', 'The 10 m land cover shows water over a median 40 m across the river\'s line in Ollantaytambo\'s tile (a quarter of it under 30 m); part of that is wet gravel.'),
    side: c('Channel, and water in May, of the Kusichaka', [11, 7], 'm', 'A steep mountain river; no survey of it was found. The trail\'s log bridges stand at its narrows, their abutments on the gravel.'),
    depth: c('Depth of the bed under the water in the middle, as a share of the water\'s width', 0.055, '', 'Never seen; keeps the bed clear of the water on the coarser rings of ground.'),
    bar: c('Height of the gravel at the foot of the banks over the water, on the great river and on the side river', [1.0, 0.6], 'm', 'Below the reach of the floods that carry the boulders.'),
    bank: c('Steepest bank cut into the model\'s hillside, rise over run', 1.15, '', 'Where the model fills the gorge. About 49°: broken granite.'),
    fill: c('Slope of the ground built up where the model lies under the river, fall over run', 0.3, '', 'The line runs a little over the lowest cells of the model.'),
    shore: c('Wander of the water\'s edge either way', 1.7, 'm', 'Bars and bays of a gravel shore.'),
    clear: c('Trees keep off the channel by', 2, 'm', 'Floods strip the banks.'),
  },
  lakes: {
    colour: c('Lakes: what comes up out of the water', [0.02, 0.028, 0.026], 'linear RGB', 'Deep, still and dark: Piuray and Huaypo stand among the darkest surfaces of the satellite composite. The sky is added by the angle of view.'),
    over: c('Lakes: height of the water over the elevation model\'s level there', 0.35, 'm', 'Keeps the sheet clear of the ground\'s triangles.'),
  },
  boulders: {
    size: c('Boulders in the channel: least, median and greatest length', [1.1, 2.2, 7], 'm', 'Unsourced recollection: below Machu Picchu the bed is crowded with granite boulders from a metre to the size of a small house.'),
    each: c('Boulders in the channel: one to every so many metres of river, on gentle and on steep stretches', [7, 4], 'm', 'Densest where the river falls fastest.'),
    stretch: c('Boulders in the channel: stretch they are placed on in full (x, z of the scene); elsewhere one in five', [[-1200, 4900], [-1700, 2900]], 'm', 'The gorge round Machu Picchu, along which the river roads run.'),
    valley: c('Boulders in the channel: share of them left where the river falls less than 0.006 (all from 0.016)', 0.12, '', 'On the valley floor the bed is gravel.'),
    round: c('Boulders in the channel: relief of their faces', 0.16, '', 'Worn round by the river.'),
  },
  albedo: {
    water: p('River water', [0.028, 0.034, 0.022], 'linear RGB', 'measured', 'sentinel2', 'What comes up out of clear, shallow water of the Urubamba on the valley floor at Ollantaytambo, in the satellite\'s bands; the sky it reflects is added by the angle of view (src/render/bakedMaterial.js, pattern river).'),
    foam: c('White water', [0.52, 0.55, 0.55], 'linear RGB', 'Air in water scatters like snow with less of it; a diffuse stand-in.'),
    gravel: c('River gravel and sand', [0.155, 0.147, 0.13], 'linear RGB', 'Granite broken small, damp, with sand between: darker than the boulders. The soil pattern (src/render/bakedMaterial.js) draws stones on ground as grey as this.'),
    boulder: c('River boulders', [0.27, 0.255, 0.23], 'linear RGB', 'Granite scoured clean by the floods, paler than the lichened rock of the slopes.'),
  },
};

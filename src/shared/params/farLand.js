// The land beyond the region's corridor, out to the horizon (tools/sky/land.py,
// src/sky/). Imported by path and not from ./index.js: no bake reads it.
import { p } from './schema.js';

export const FAR_LAND = {
  title: 'Far land',
  reach: p('Distance to which the land goes on beyond the corridor', 250, 'km', 'inferred', 'copernicusDem',
    'From 7,500 m the horizon over land 3,500 m high lies 240 km off (Earth curvature with refraction); from the sites, ridges hide everything beyond some 40 km.'),
  snowlineFall: p('Fall of the lower edge of glaciers and snowfields from the 2021 one to that of 1520', 180, 'm', 'inferred', 'taggart2009',
    'Glacier equilibrium lines in the Cordillera Vilcabamba, in valleys by Salkantay, have risen by 165–200 m since the moraines of the late Little Ice Age (late 18th to early 19th century). About 1520 the ice was in the same cold period but not dated here; the fall is taken whole, as the glaciers have shrunk by more than half again between 1975 and 2020 (Taylor et al. 2022, whose areas for 2020 the 2021 land cover repeats within a fifth). Applied to the mean height of the 2021 margin on slopes of the same exposure within some 10 km.'),
  snowlineBlend: p('Width beyond the corridor over which the fall sets in', 2500, 'm', 'choice', null,
    'The corridor keeps the extent of 2021 (see its glaciers), so the two meet without a step on Salkantay\'s and Veronica\'s ranges.'),
  snow: p('Reflectance of snow and firn', [0.70, 0.71, 0.73], 'linear RGB', 'sourced', 'cuffeyPaterson2010', 'As on the corridor\'s summits.'),
  ice: p('Reflectance of bare glacier ice at the lower edge', [0.36, 0.40, 0.44], 'linear RGB', 'sourced', 'cuffeyPaterson2010', 'Clean ice 0.34–0.51 broadband; the lowest 150 m of the ice.'),
  steepRock: p('Slope from which the rock shows through snow', [48, 62], '°', 'choice', null, 'No snow holds on the upper figure.'),
};

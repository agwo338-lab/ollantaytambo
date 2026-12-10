// How the Urubamba region's corridor terrain (tools/bake/corridor.mjs) reads
// modern land cover: the gorge runs from Ollantaytambo's dry inter-Andean
// valley down into Machu Picchu's montane cloud forest, so each cell takes
// one of the two sites' rules (src/shared/params/sites/*/landcover.js) by
// where it lies along the gorge.
import { p } from '../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const UR_COVER = {
  title: 'Ground cover rules: Urubamba corridor',
  scheme: c('Reading of modern land cover', 'transition', '',
    'East of the transition the dry-valley rules of Ollantaytambo hold, west of it the cloud-forest rules of Machu Picchu; within it the cells take one or the other in patches (fractal noise of 0.2–3 km), not a blend of colours. Both sites\' tiles lie wholly on their own side, so the corridor meets each tile with the tile\'s own reading.'),
  transition: c('Longitudes between which the cloud-forest reading takes over', [-72.37, -72.40], '°',
    'From ESA WorldCover 2021 on the corridor grid, counted in bands of 0.02° of longitude: below 2,800 m, trees cover 17–28% of the ground from Ollantaytambo to 72.38° W and 50–89% west of 72.38° W, and cropland falls from 38–72% to 0–2% over the same step; between 2,800 and 3,400 m tree cover rises from 9–25% to 60–69% at the same place. The band is the step, about 3.3 km of the gorge, 7 km west of Ollantaytambo\'s tile and 8 km east of Machu Picchu\'s.'),
  rivers: c('River widths by OpenStreetMap name; other rivers', [['Río Urubamba', 20], ['Río Patacancha', 6], ['other', 4]], 'm',
    'Machu Picchu\'s width of the Urubamba (18 m at Ollantaytambo is within the noise of a 45 m grid).'),
  puna: c('Height band over which grass turns to puna grassland', [3900, 4300], 'm', 'As at both sites.'),
  lowerCrowns: c('Tree crowns on the valley floor lowered to the ground', false, '',
    'Not on a 45 m grid: crowns are narrower than a cell.'),
  plants: c('Trees, shrubs and cacti placed', false, '',
    'None in the corridor: it is background, seen from a kilometre or more, and its woods show as the ground\'s colour. A known limitation where the flight passes low over the gorge.'),
};

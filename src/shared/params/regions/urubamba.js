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
  seamBlend: c('Distance over which the corridor\'s ground colour passes into a site\'s', 300, 'm',
    'The corridor\'s colour comes from 45 m cells and its own class statistics, a site\'s from 10 m data and the site\'s; met at the edge of a tile they differed by up to 10% in brightness and in tint (measured along Ollantaytambo\'s west edge), and rivers and fields stood offset by a cell. Over this distance outside the tile the corridor blends towards the site\'s own albedo (smoothstep), so the seam carries the site\'s colour and the change is spread over about seven corridor cells, too gradual to read from the air.'),
  glaciers: c('Extent of glaciers and snowfields', 'modern (WorldCover 2021)', '',
    'Shown where ESA WorldCover maps snow and ice in 2021 (Salkantay and the Vilcabamba summits; none on either site\'s tile). In the Little Ice Age glaciers of the tropical Andes stood lower and wider than today, at their largest in the second half of the 17th century (Rabatel et al. 2008, Bolivia); c. 1520 their fronts lay below the 2021 extent by an amount not measured for these ranges, so the modern extent is kept rather than a guess.'),
  plants: c('Trees, shrubs and cacti placed', false, '',
    'None in the corridor: it is background, seen from a kilometre or more, and its woods show as the ground\'s colour. A known limitation where the flight passes low over the gorge.'),
};

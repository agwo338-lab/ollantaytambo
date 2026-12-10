// How modern land cover is read as the ground cover of the model's date at
// Ollantaytambo (tools/bake/landcover.mjs, classify1536): a dry inter-Andean
// valley whose floor is irrigated fields and whose modern trees are mostly
// eucalyptus planted since the 1960s
// (research/ollantaytambo/2026-12-07-landscape-and-vegetation-1536.md).
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const OT_COVER = {
  title: 'Ground cover rules: Ollantaytambo',
  scheme: c('Reading of modern land cover', 'dry valley', '',
    'Modern built-up land and floor plantations become fields, slope plantations become native scrub woodland, woody growth along watercourses stays as a riparian strip; grass on level floor below the field ceiling becomes fields.'),
  floorSlope: c('Steepest ground counted as valley floor', 10, '°'),
  builtFieldSlope: c('Steepest modern built-up ground that becomes fields', 12, '°', 'Steeper built-up ground becomes slope grass.'),
  openFieldSlope: c('Steepest open grass that becomes fields', 6, '°'),
  fieldCeiling: c('Highest valley floor taken as fields', 3300, 'm', 'About the upper limit of the floor and terrace cultivation round the town (research/ollantaytambo/2026-12-07-ground-and-vegetation-appearance.md, terraces to about 3,300 m).'),
  riparian: c('Reach of woody riparian growth from a watercourse: on the valley floor, elsewhere', [50, 30], 'm', 'Shrubs take the second value everywhere.'),
  puna: c('Height band over which slope grass turns to puna grassland', [3900, 4300], 'm'),
  rivers: c('River widths by OpenStreetMap name; other rivers', [['Río Urubamba', 18], ['Río Patacancha', 6], ['other', 4]], 'm',
    'Streams count for distance to water only. Low-water widths are unsourced (the research notes recall the Urubamba at 20–40 m).'),
  lowerCrowns: c('Tree crowns on the valley floor lowered to the ground', true, '', 'The groves and tree rows on the fields were planted after the conquest; see Terrain.'),
  plants: c('Trees, shrubs and cacti placed', true, '', 'The species of the dry valley (Trees and shrubs).'),
};

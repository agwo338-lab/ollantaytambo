// How modern land cover is read as the ground cover of the model's date at
// Cusco (tools/bake/landcover.mjs, classifyInca): the head of a dry valley
// whose floor is a city today, under grass hills partly planted with
// eucalyptus. Choices follow Ollantaytambo's unless noted.
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_COVER = {
  title: 'Ground cover rules: Cusco',
  scheme: c('Reading of modern land cover', 'dry valley', '',
    'The modern city on level ground becomes fields, steeper built-up ground slope grass; plantations become native scrub. The Inca city itself is not drawn yet, so its place shows as fields.'),
  floorSlope: c('Steepest ground counted as valley floor', 10, '°'),
  builtFieldSlope: c('Steepest modern built-up ground that becomes fields', 12, '°', 'Steeper built-up ground becomes slope grass.'),
  openFieldSlope: c('Steepest open grass that becomes fields', 4, '°', 'Less than Ollantaytambo\'s 6°: the plateau north of the city is pasture and rock as much as fields.'),
  fieldCeiling: c('Highest valley floor taken as fields', 3500, 'm', 'The floor of the valley lies at 3,200 to 3,450 m; Saqsaywaman\'s esplanade at 3,577 m and the plateau round it stay grass.'),
  riparian: c('Reach of woody riparian growth from a watercourse: on the valley floor, elsewhere', [20, 12], 'm', 'Streams here are small.'),
  puna: c('Height band over which slope grass turns to puna grassland', [3750, 4150], 'm'),
  rivers: c('River widths by OpenStreetMap name, with their gravel; other rivers', [['Huatanay', 9], ['Rio Saphi', 9], ['other', 5]], 'm'),
  lowerCrowns: c('Tree crowns on the valley floor lowered to the ground', false, '', 'The floor is a city: its houses, not trees, stand in the elevation model. On the surveyed hill trees and houses are taken out of the survey itself (tools/saqsaywaman/plan.py).'),
  plants: c('Trees, shrubs and cacti placed', true, '', 'The species of the dry valley (Trees and shrubs).'),
};

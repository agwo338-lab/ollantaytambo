// How the ground from the upper valley over the plateau of Chinchero to Cusco
// (tools/bake/corridor.mjs) reads modern land cover: by Ollantaytambo's rules
// in the valley, by Cusco's round the city (src/shared/params/sites/*/landcover.js).
import { p } from '../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CH_COVER = {
  title: 'Ground cover rules: Chinchero and the upper valley',
  scheme: c('Reading of modern land cover', 'transition', '',
    'Both sites\' rules are those of a dry valley; Cusco\'s let grass turn to puna lower down and leave more level grass as pasture. The imagery is read against the class medians of the Urubamba valley\'s corridor, so that the same ground has the same colour on both sides of their seam.'),
  transition: c('Latitudes between which Cusco\'s reading takes over', [-13.40, -13.43], '°',
    'From the plateau of Chinchero to the hills north of the city; Cusco\'s tile begins at 13.444° S.'),
  modern: c('Modern works left out of the ground: rings of longitude and latitude', [[[-72.0775, -13.3705], [-72.0695, -13.3705], [-72.0580, -13.3935], [-72.0565, -13.4170], [-72.0655, -13.4175], [-72.0735, -13.3900]]], '',
    'The earthworks of the airport begun at Chinchero in 2019, bare in the imagery of 2023. Their cells are read as open grass in the colours of the ground about them. The elevation model (2011 to 2015) is older than they are.'),
  rivers: c('River widths by OpenStreetMap name; other rivers', [['Río Urubamba', 20], ['Río Vilcanota', 20], ['other', 4]], 'm', 'As in the Urubamba valley.'),
  puna: c('Height band over which grass turns to puna grassland', [3900, 4300], 'm', 'As at Ollantaytambo; the cells take their own site\'s rules.'),
  seamBlend: c('Distance over which the ground colour passes into Cusco\'s tile', 300, 'm', 'As in the Urubamba valley.'),
  glaciers: c('Extent of glaciers and snowfields', 'modern (WorldCover 2021)', '', 'On the summits north of the valley (Chicón, Pumahuanca). As in the Urubamba valley: the extent of 1520 was wider by an amount not measured here.'),
  plants: c('Trees, shrubs and cacti placed', false, '', 'None: a background seen from the air, its woods the ground\'s colour and pattern.'),
};

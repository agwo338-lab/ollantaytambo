// The country round the city of Cusco: its districts, roads, rivers and fields
// (tools/cusco/outskirts.mjs, which lays them out; tools/bake/cusco-ground.mjs).
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_CITY = {
  title: 'The districts and fields round Cusco',
  even: {
    reach: c('Roofs of the modern city taken off the elevation model: spread of the mean, nodes of 30 m', 1.6, 'nodes', 'Over built-up ground the model carries roofs and streets, ±2.4 m about the mean of its surroundings.'),
    slope: c('Slope over which that evening fades out', [0.13, 0.24], 'm a metre', 'On hillsides the shape of the ground itself is larger than the houses\'.'),
  },
  districts: p('Districts round the city: name, middle in scene coordinates, reach (m), households\' houses, how they stand', [
    ['Kantutpata', 170, -470, 80, 30, 'yards'], ['Toqokachi', 420, -210, 115, 62, 'courts'], ['Munaysenqa', 660, -45, 105, 52, 'courts'], ['Rimaqpampa', 660, 420, 95, 44, 'courts'], ['Pumaqchupan', 800, 860, 105, 40, 'yards'],
    ['Qayaukachi', -270, 660, 165, 120, 'courts'], ['Chakillchaka', -640, 500, 115, 54, 'yards'], ['Pikchu', -820, 200, 110, 46, 'yards'], ['Killipata', -540, 60, 100, 44, 'courts'], ['Karmenka', -800, -330, 130, 60, 'yards'], ['Wakapunku', -450, -290, 70, 22, 'yards']], '', 'inferred', 'garcilaso1609',
  'Garcilaso (VII, 8) lists the districts round the city in this order, beginning at Qolqampata; their places here follow today\'s names (San Blas, Limacpampa, Belén, Santa Ana) and are good to some hundreds of metres. He says the settlers of the provinces built each towards his own land; numbers, reach and layout are a choice. Cayaucachi alone had over 300 households, 1,000 paces from the last houses of the city.'),
  court: {
    size: c('Compounds: length and depth of the court within its wall', [[21, 27], [17, 22]], 'm', 'Smaller than the city\'s.'),
    lane: c('Compounds: width of the lanes between them', 3.2, 'm'),
    wall: c('Compounds: height and thickness of the wall', [1.7, 0.5], 'm', 'Rough stone in mud.'),
    empty: c('Compounds: share of the places left as garden', 0.2, ''),
  },
  rivers: {
    size: p('Rivers below the city: width between the walls and depth, Saphi, Tullumayu, Chunchullmayo, Watanay', [[4.5, 1.5], [2, 1.3], [3.4, 1.4], [5.5, 1.6]], 'm', 'inferred', 'mar2021', 'The Incas led the rivers in walled, paved channels through the city and some way beyond it (Garcilaso VII, 11; Cieza XXXV). Lines after the streets that cover them today (Avenida El Sol, Tullumayo, del Ejército, Pachacútec); widths below the city are inferred.'),
  },
  plot: {
    size: c('Fields: length and width of a plot', [58, 31], 'm', 'About a third of a tupu, the plot of a couple.'),
    turn: c('Fields: bearing of the plots\' long sides, clockwise from east', 20, '°'),
    balk: c('Fields: half the width of the grass between two plots', 0.7, 'm'),
    kinds: c('Fields in the maize harvest: share of plots cut, cut with stalks drying, fallow, dug for potatoes', { stubble: 0.4, stooked: 0.2, fallow: 0.24, dug: 0.16 }, '', 'No source gives a valley\'s fields in one week of May.'),
    grass: c('Albedo of fallow plots and balks', [0.07, 0.062, 0.028], 'linear RGB', 'Between the land cover\'s slope grass and green plots.'),
  },
};

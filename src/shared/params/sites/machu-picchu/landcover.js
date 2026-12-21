// How modern land cover is read as the ground cover of the model's date at
// Machu Picchu (tools/bake/landcover.mjs, classifyInca). The site stands at
// the lower edge of the montane cloud forest: on the 16 km tile ESA WorldCover
// marks 69% of the ground as trees (88% of the ground between 2,700 and
// 3,200 m), and grass takes over only above about 3,700 m and on burnt lower
// slopes (WorldCover 2021, counted in
// research/machu-picchu/2026-12-10-build-scope.md). None of the dry-valley
// rules of Ollantaytambo carries over unchanged; these are modelling choices.
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const MP_COVER = {
  title: 'Ground cover rules: Machu Picchu',
  scheme: c('Reading of modern land cover', 'cloud forest', '',
    'Modern tree cover stays montane forest: the gorge has no valley-floor fields to recover and its forest is taken as native (recollection: the sanctuary has been protected since 1981; plantations were not checked). Modern built-up land (Aguas Calientes, the road, the hydroelectric works) returns to forest, or to riparian growth by the river; inside the outline of the archaeological site (OpenStreetMap way 157376572) everything but water and bare rock (lawns, trees, built-up ground) becomes worked terraces, without the tint of today\'s mown grass. Grass and shrub outside the site stay as they are.'),
  floorSlope: c('Steepest ground counted as valley floor', 10, '°', 'Cropland on it stays field; elsewhere terraces.'),
  rock: c('Albedo of the bare-rock class', 'granite', '', 'WorldCover\'s bare rock here is the granite of the batholith (the cliffs of Huayna Picchu, Putucusi and the gorge): it takes the granite\'s weathered surface (terrain.rockGranite) rather than the rock and scree of Ollantaytambo\'s metasediments (landcover.rock, warmer). Also in the corridor where these rules hold.'),
  riparian: c('Reach of woody riparian growth from a watercourse', 30, 'm', 'Trees and shrubs within it, and built-up ground on the floor, become riparian growth.'),
  puna: c('Height band over which grass turns to puna grassland', [3900, 4300], 'm', 'As at Ollantaytambo. The grass above the forest starts near 3,700 m here; the two albedos differ little.'),
  rivers: c('River widths by OpenStreetMap name; other rivers', [['Río Urubamba', 20], ['other', 4]], 'm',
    'WorldCover\'s water pixels give a mean of 7 m over the 15 km of channel within 2.5 km of the site, an underestimate where the gorge and the forest shade the river; 20 m is a choice for June low water.'),
  lowerCrowns: c('Tree crowns on the valley floor lowered to the ground', false, '',
    'The elevation model is a surface model, so the forest\'s crowns are its surface on the slopes and floor. No trees are modelled here yet, so the crowns stay and stand for the forest.'),
  plants: c('Trees, shrubs and cacti placed', false, '',
    'The modelled species are those of the dry valley (willow, molle, kiswar, cacti); the cloud forest\'s trees are not modelled yet, and the forest shows as the ground\'s colour on the canopy surface.'),
};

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

const v = (label, rgb, bands, how, note) => p(label, rgb, 'linear RGB', 'inferred', 'sentinel2',
  `${note} Turned into linear sRGB from the bands (MP153; tools/review/s2-srgb.mjs): ${how}. As the bands read it (B04, B03, B02) [${bands.join(', ')}].`);

export const MP_COVER = {
  title: 'Ground cover rules: Machu Picchu',
  scheme: c('Reading of modern land cover', 'cloud forest', '',
    'Modern tree cover stays montane forest: the gorge has no valley-floor fields to recover and its forest is taken as native (recollection: the sanctuary has been protected since 1981; plantations were not checked). Modern built-up land (Aguas Calientes, the road, the hydroelectric works) returns to forest, or to riparian growth by the river; inside the outline of the archaeological site (OpenStreetMap way 157376572) the works lay their own ground, and what they leave of the hillside is forest where trees stand today and otherwise grass, without the tint of today\'s mown lawns. Grass and shrub outside the site stay as they are.'),
  floorSlope: c('Steepest ground counted as valley floor', 10, '°', 'Cropland on it stays field; elsewhere terraces.'),
  rock: c('Albedo of the bare-rock class', 'granite', '', 'WorldCover\'s bare rock here is the granite of the batholith (the cliffs of Huayna Picchu, Putucusi and the gorge): it takes the granite\'s weathered surface (terrain.rockGranite) rather than the rock and scree of Ollantaytambo\'s metasediments (landcover.rock, warmer). Also in the corridor where these rules hold.'),
  albedo: {
    grass: v('Slope grass below 3,700 m', [0.059, 0.052, 0.020], [0.054, 0.058, 0.033], 'green grass canopy 0.58, litter 0.11, soil 0.08',
      'Median of the greener half (NDVI) of 397,000 grass pixels of the tile below 3,700 m: the composite is of June and July, the scene of late May, when the rains have only just ended (a choice; the median of all is (0.065, 0.060, 0.037) in the bands). Steeper than 45° the class is the same (0.067, 0.060, 0.040), so no rock is mixed in by slope.'),
    shrub: v('Scrub below 3,700 m', [0.046, 0.041, 0.015], [0.036, 0.047, 0.024], 'evergreen shrub canopy 0.39, soil 0.08', 'Median of the greener half of 158,000 shrub pixels below 3,700 m, as the grass.'),
    riparian: v('Trees within 30 m of water', [0.028, 0.029, 0.013], [0.023, 0.033, 0.018], 'broadleaf canopy 0.34, litter 0.02, soil 0.03',
      'Median of 60,000 tree and shrub pixels: the gorge\'s forest runs down to the river, twice as dark as the willows and scrub of Ollantaytambo\'s banks (landcover.riparian), which drew the river with an orange fringe.'),
  },
  canopyTint: c('Limits of the imagery\'s tint on forest and riparian trees: least and most luminance against the class median, chroma', [0.7, 1.35, 0.05], '',
    'Within the tree class the imagery tells stands apart; past these limits a pixel is one that holds burnt or slipped ground among its trees, which would colour crowns tan and orange. The other classes: openTint.'),
  openTint: c('Limits of the imagery\'s tint on the other classes: least and most luminance, chroma', [0.65, 1.4, 0.08], '',
    'Narrower than the dry valley\'s [0.6, 1.6, 0.15]: the brightest and reddest pixels of the cloud forest\'s grass are the scars of recent fires and slides, which say nothing of 1520.'),
  grassShrubs: c('Shrubs and tree ferns on the grass, as a share of the way to closed forest', 0.2, '',
    'The tile\'s grass below the forest\'s limit has a median NDVI of 0.56, between bunch grass and scrub: bracken, shrubs and regrowth stand in it.'),
  riparian: c('Reach of woody riparian growth from a watercourse', 30, 'm', 'Trees and shrubs within it, and built-up ground on the floor, become riparian growth.'),
  puna: c('Height band over which grass turns to puna grassland', [3900, 4300], 'm', 'As at Ollantaytambo. The grass above the forest starts near 3,700 m here; the two albedos differ little.'),
  rivers: c('River widths by OpenStreetMap name; other rivers', [['Río Urubamba', 20], ['other', 4]], 'm',
    'WorldCover\'s water pixels give a mean of 7 m over the 15 km of channel within 2.5 km of the site, an underestimate where the gorge and the forest shade the river; 20 m is a choice for June low water.'),
  lowerCrowns: c('Tree crowns on the valley floor lowered to the ground', false, '',
    'The elevation model is a surface model, so the forest\'s crowns are its surface on the slopes and floor. No trees are modelled here yet, so the crowns stay and stand for the forest.'),
  plants: c('Trees, shrubs and cacti placed', false, '',
    'The modelled species are those of the dry valley (willow, molle, kiswar, cacti); the cloud forest\'s trees are not modelled yet, and the forest shows as the ground\'s colour on the canopy surface.'),
};

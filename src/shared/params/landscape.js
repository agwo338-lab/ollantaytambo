// The open landscape seen from a few hundred metres to the horizon
// (src/render/landMaps.js, src/render/landscape.js): what the ground's
// images, 8 to 45 m a node, cannot hold and the shader draws at the scale of
// crowns, ledges and rills. Drawing only: nothing here is traced.
import { p } from './schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const LANDSCAPE = {
  title: 'Landscape at a distance',
  canopy: {
    crown: c('Crowns of the closed forest: spacing, least and largest radius', [6.7, 3.1, 5.2], 'm',
      'Crowns of 6–10 m, as the trees of terrain v2 (its crown diameter, 5–10 m, is a choice too: none is published for these species), a little wider so that they close.'),
    relief: c('Relief of the canopy: height differences between neighbouring crowns, between stands, and of emergents', [2.2, 3, 4], 'm',
      'Airborne lidar on the same flank of the Andes gives canopy heights with standard deviations of 5.6–6.7 m, gaps included (Asner et al. 2014, read in research/machu-picchu/2026-12-12-cloud-forest-edge.md); the three together give about half of that, the rest being gaps.'),
    emergents: c('Share of crowns standing above the canopy', 0.05, ''),
    tint: c('Spread of brightness and of hue between crowns', [0.42, 0.16], '',
      'A canopy of 45 species in a hectare (Monteagudo et al. 2021): silvery Cecropia, dark Clusia, reddish young leaves of Weinmannia.'),
    through: c('Share of a crown\'s sunlight that reaches its shaded side through the leaves', 0.15, '',
      'Leaves pass about as much light as they reflect; the trees\' foliage does the same (src/terrain2/vegetation/material.js).'),
    upright: c('Ground on which crowns are drawn as seen from the front of the face, not from above: normal\'s height below', 0.56, '',
      'Steeper than about 56° a pattern laid out from above is drawn out down the face to twice its length and more.'),
    clumps: c('Clumps of leaves in a crown: how far they fray its outline (m), their brightness and turn to the sun', [2.2, 0.8], ''),
    shrub: c('Size of shrubs relative to the forest\'s crowns', 0.3, '', 'Shrubs of 2–3 m, drawn from the same pattern.'),
  },
  rock: {
    slabs: c('Slabs of a rock face: width and height of the three sizes', [[19, 27], [6.2, 8], [2.1, 2.4]], 'm',
      'Joints of the Machu Picchu granite bound blocks "from some decimetres to several metres" across, and sheets part along the slope (Carlotto et al. 2007, read in research/empire/2026-12-10-urubamba-slopes-surface.md); no spacing has been measured (SL3). The largest stand for the joint-bounded buttresses of the cliffs.'),
    tilt: c('Tilt of the slabs against the face, by size (slope)', [0.34, 0.3, 0.24], ''),
    ledges: c('Share of a cliff\'s ledges and joints under plants', 0.3, '',
      'Bromeliads, grass and shrubs on the ledges of the gorge\'s cliffs (recollection).'),
    streak: c('Darkening of the wettest streaks under the ledges', 0.45, '', 'Seepage and the dark biofilm it feeds (recollection).'),
    steep: c('Slopes over which open ground bares its rock: from, half, nearly all', [40, 58, 70], '°',
      'Rock is under 3 % of steep ground at 10 m (slopes-surface note), because it is mixed with grass below the pixel: it shows in patches, not whole pixels.'),
  },
  slope: {
    relief: c('Slope of the rills and spurs finer than the elevation model, at waves of 300–15 m and of 40–2 m', [0.5, 0.32], '',
      'The 30 m model gives first-order channels about 60–120 m apart along the contour (slopes-surface note); its surface is smooth below that.'),
    shrubs: c('Share of open slopes under scattered shrubs, where the ground\'s images show none', 0.1, '',
      'Grass slopes of both valleys carry scattered shrubs (Tecoma, Dodonaea, Krameria; slopes-surface note) too thin for the 10 m land cover to count; bunched in the hollows.'),
    mottle: c('Variation of the ground\'s brightness over a few metres to a few decametres', 0.3, ''),
  },
  leaves: {
    length: c('Length of the leaves drawn on the crowns', 0.13, 'm', 'Leathery leaves of 8–17 cm (Clusia, Meliosma, Weinmannia\'s leaflets smaller), a common size for the canopy of humid montane forest (mesophyll and notophyll; recollection).'),
    width: c('Width of a leaf relative to its length', 0.42, ''),
    layers: c('Layers of leaves over each other in the pattern', 3.2, ''),
  },
  edge: c('How far the edges between covers wander from the images\' cells, in cells', 0.9, '', 'The images are 10–45 m a node; the edge follows noise down to a crown\'s width.'),
};

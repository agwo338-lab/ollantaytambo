// Corrections to the Copernicus surface at Machu Picchu
// (tools/bake/sites/machu-picchu.mjs). A 30 m surface model averages a narrow
// summit with the slopes round it: on the committed heightmap the highest
// node within 200 m of each summit lies 60 to 145 m below the height
// OpenStreetMap records for it, and the summit itself lower still.
import { p } from '../../schema.js';

export const MP_TERRAIN = {
  title: 'Terrain: Machu Picchu',
  peaks: p('Summits raised to their recorded heights (name, longitude, latitude, height)', [
    ['Huayna Picchu', -72.5459857, -13.1566647, 2693],
    ['Machu Picchu mountain', -72.5418769, -13.1747287, 3061],
    ['Putucusi', -72.5347568, -13.1572656, 2620],
  ], 'm', 'sourced', 'osm',
  'OpenStreetMap nodes 1696000048, 1337820969 and 966961221 and their `ele` tags. Published heights differ by a few tens of metres (Huayna Picchu is often given as about 2,720 m; unsourced recollection); the surface model reads 2,549, 3,000 and 2,519 m at its highest nodes nearby.'),
  peakRadius: p('Radius of the summit correction', 250, 'm', 'choice', null,
    'Each summit node is raised to its recorded height and the correction falls off with the square of the distance to nothing at this radius, so the peak sharpens without moving the ridges and saddles round it (the saddle between Huayna Picchu and the llaqta lies about 600 m from the summit).'),
  // Terrain v2 (tools/bake/terrain2/): the forest's ground.
  forest: {
    bias: p('Height of the surface model above the ground under closed forest', 13, 'm', 'inferred', 'hawker2022',
      'Copernicus GLO-30 is a radar surface model whose return comes from within the canopy: where canopy cover exceeds 50 % its median error against the ground is 12.95 m (Hawker et al. 2022). The cloud forest round the llaqta stands 15–25 m (Plan Maestro classes) and lidar on the same flank gives means of 9–14 m (Asner et al. 2014), so the surface lies 10–20 m above the ground there (research/machu-picchu/2026-12-12-cloud-forest-edge.md §4). Terrain v2 lowers each 30 m node by this times its share of ESA WorldCover tree pixels within 50 m, the share blurred over about 90 m so the correction tapers at the forest\'s edge without steps.'),
    edge: p('Width over which the forest correction fades out at the tile\'s edge', 1000, 'm', 'choice', null,
      'The corridor round the tile keeps the surface model as it is; the correction fades from nothing at the edge to full over this width, so the seam stays where it is.'),
    keep: p('Margin round the llaqta kept as measured, and the width over which the correction then comes in', [60, 200], 'm', 'choice', null,
      'The llaqta\'s terraces and platforms are built on the measured surface (its clearing is grass and buildings in WorldCover, but the slopes below are forest within a few tens of metres); the correction comes in beyond this margin over the second width.'),
  },
};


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
};

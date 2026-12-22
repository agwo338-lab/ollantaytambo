// Corrections to the Copernicus surface at Machu Picchu
// (tools/bake/sites/machu-picchu.mjs). A 30 m surface model averages a narrow
// summit with the slopes round it: on the committed heightmap the highest
// node within 200 m of each summit lies 60 to 145 m below the height
// OpenStreetMap records for it, and the summit itself lower still. Huayna
// Picchu and Huchuy Picchu take the surface the 2005 laser scan sees instead
// (`scan`); Machu Picchu mountain and Putucusi, which no scan reaches, are
// raised to their recorded summits (`peaks`).
import { p } from '../../schema.js';

export const MP_TERRAIN = {
  title: 'Terrain: Machu Picchu',
  peaks: p('Summits raised to their recorded heights (name, longitude, latitude, height)', [
    ['Machu Picchu mountain', -72.5418769, -13.1747287, 3061],
    ['Putucusi', -72.5347568, -13.1572656, 2620],
  ], 'm', 'sourced', 'osm',
  'OpenStreetMap nodes 1337820969 and 966961221 and their `ele` tags; the surface model reads 3,000 and 2,519 m at its highest nodes nearby. Huayna Picchu (node 1696000048, 2,693 m; often given as about 2,720 m, unsourced recollection) was raised the same way until December 2026, a cone 500 m across that stood about twice as broad as the peak in the photographs (MP137); it now takes the scan\'s surface (`scan`).'),
  peakRadius: p('Radius of the summit correction', 250, 'm', 'choice', null,
    'Each summit node is raised to its recorded height and the correction falls off with the square of the distance to nothing at this radius, so the peak sharpens without moving the ridges and saddles round it.'),
  scan: {
    surface: p('Huayna Picchu and Huchuy Picchu: the surface the 2005 laser scan sees', 'per 5 m cell, the median of the points\' heights, then a 3 × 3 median over the seen cells (data/sites/machu-picchu/levels/cast-peaks.png, tools/cast/peaks.py)', '', 'measured', 'cast2005',
      'The llaqta\'s scanners saw the south and south-east faces of Huayna Picchu to its summit, 500-800 m off, and the station on Huchuy Picchu (fromwp_view1-2) the knob round it and the ridge\'s second knob 100 m north: 1,081 cells. The scan puts Huayna Picchu\'s top at 2,672 m, 45 m east of OpenStreetMap\'s summit node (2,693 m), and Huchuy Picchu\'s at 2,497 m with its scrub (node 3675820727: 2,479 m). The 30 m surface model holds neither: its highest node on Huayna Picchu lies 130 m north of the summit at 2,549 m, and it reads the faces the scan sees a median 133 m low and Huchuy Picchu\'s ridge 20-80 m low (a radar surface model on needle peaks: steep faces in its shadow and layover are filled from coarser models). Like the surface model, the scan reads the first surface the laser meets: the crowns of the scrub and trees on the faces.'),
    reach: p('Reach of the scan\'s surface into the faces it does not see', 50, 'm', 'choice', null,
      'The scan sees no face that looks away from the llaqta (Huayna Picchu\'s west, north and east sides, Huchuy Picchu\'s north side). There the scan\'s difference from the surface model, spread smoothly from the faces it sees, falls off as exp(-(d / reach)²) with the distance d from them, so the hidden sides drop from the seen edge to the surface model within about twice this: as steep as the faces the scan sees (50-70°), and the needle keeps the width the photographs show from the llaqta (MP1, MP3, IH2). The surface model beyond, its misplaced summit 130 m north at 2,549 m included, is kept as it is: no measurement says what stands there.'),
    margin: p('Margin beyond the llaqta\'s kept box over which the scan\'s surface comes in', 20, 'm', 'choice', null,
      'Inside the box kept round the llaqta (its outline and 20 m) the ground is the llaqta\'s own (the scan\'s 0.5 m ground grid, measured.mjs); the peaks\' surface comes in over this margin beyond it.'),
  },
  // Terrain v2 (tools/bake/terrain2/): the forest's ground.
  forest: {
    bias: p('Height of the surface model above the ground under closed forest', 13, 'm', 'inferred', 'hawker2022',
      'Copernicus GLO-30 is a radar surface model whose return comes from within the canopy: where canopy cover exceeds 50 % its median error against the ground is 12.95 m (Hawker et al. 2022). The cloud forest round the llaqta stands 15–25 m (Plan Maestro classes) and lidar on the same flank gives means of 9–14 m (Asner et al. 2014), so the surface lies 10–20 m above the ground there (research/machu-picchu/2026-12-12-cloud-forest-edge.md §4). Terrain v2 lowers each 30 m node by this times its share of ESA WorldCover tree pixels within 50 m, the share blurred over about 90 m so the correction tapers at the forest\'s edge without steps.'),
    edge: p('Width over which the forest correction fades out at the tile\'s edge', 1000, 'm', 'choice', null,
      'The corridor round the tile keeps the surface model as it is; the correction fades from nothing at the edge to full over this width, so the seam stays where it is.'),
    keep: p('Margin round the llaqta kept as measured, and the width over which the correction then comes in', [0, 30], 'm', 'choice', null,
      'The llaqta\'s terraces and platforms are built on the measured surface (its clearing is grass and buildings in WorldCover, but the slopes below are forest within a few tens of metres); the correction comes in at the outline of the works over the second width, and where the laser scan sees ground there the grid is then moved onto it (liftHeights). A wider margin left the forest\'s height standing as mounds round the works.'),
  },
};


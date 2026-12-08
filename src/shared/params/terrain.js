// Corrections to the elevation model. Copernicus GLO-30 is a surface model:
// where trees stand it gives the height of their crowns, not of the ground.
// tools/bake/crowns.mjs lowers wooded patches on the valley floor to the
// open ground around them; these are its thresholds.
import { p } from './schema.js';

const c = (label, value, unit, note) => p(label, value, unit, 'choice', null, note);

export const TERRAIN = {
  title: 'Terrain',
  // Relief finer than the 30 m grid on the slopes (tools/bake/relief.mjs).
  relief: {
    amplitude: c('Greatest height of the sub-grid relief on steep ground', 8, 'm', 'Ridged fractal noise of zero mean: spurs and gullies the 30 m grid smooths away. Scaled from the grid\'s own residual: crests of a few metres are lost between 30 m samples on slopes of 30°. Not measured.'),
    waves: c('Wavelengths of the sub-grid relief: shortest and longest', [30, 240], 'm', 'Longer waves the grid already carries; shorter ones the 7.5 m near mesh cannot.'),
    steep: c('Slope over which the relief fades in', [0.12, 0.55], 'm/m', 'Level ground (fields, fans, flats) keeps its measured surface; from about 7° the relief grows to full strength at about 29°.'),
    margin: c('Distance over which the relief fades out at the near-terrain edge', 120, 'm', 'So that the near mesh meets the coarse mesh without cracks.'),
    townMargin: c('Distance over which the relief fades out round the town', 40, 'm', 'Beyond the street grid and 30 m of open ground (the town ground patch, the esplanade\'s terraces). The town\'s fan is level enough to be left as measured anyway.'),
  },
  crowns: {
    treeCover: c('Tree cover that marks a terrain node as wooded', 0.2, 'fraction', 'Share of ESA WorldCover tree pixels in the 50 m square around a 30 m node. Wooded nodes form the patches that are corrected; open nodes are the ground they are fitted to.'),
    treeFull: c('Tree cover lowered in full', 0.5, 'fraction', 'Between this and the threshold above, a node is lowered in proportion, so that a patch fades into the open ground at its edge.'),
    floorRadius: c('Search radius for the valley bottom', 300, 'm', 'The lowest node within this distance stands for the river or stream below.'),
    floorRise: c('Greatest height of a valley-floor node above the valley bottom', 35, 'm', 'Generous enough to include a crown 20 m tall on a floodplain 15 m above the river; excludes the town fan and the slopes. With the slope limit below, it keeps patches on the floor from joining the woods on the slopes.'),
    floorSlope: c('Steepest valley-floor ground', 10, '°', 'Measured across 180 m, wider than a grove, so that the flanks of a crown hump do not count as slope.'),
    ring: c('Width of open ground fitted around a patch', 60, 'm', 'Two grid nodes. A ring three nodes wide reaches the river channel and the foot of the slopes beside the grove west of the town and fails the level test there.'),
    reject: c('Residual beyond which a ring node is dropped from the fit', 2.5, 'm', 'Drops crowns and buildings outside the patch, and the river bank, from the ground estimate.'),
    keep: c('Share of the ring that must fit the ground plane', 0.6, 'fraction'),
    rms: c('Largest scatter of the ring about its plane', 1.5, 'm', 'Above it the ground around the patch is not level enough (a terrace riser, a scarp edge, a slope foot) and the patch is left as it is.'),
    slope: c('Steepest ground plane under a patch', 6, '°'),
    tolerance: c('Height left above the ground plane', 1, 'm', 'About the scatter of the open ground, so that the correction removes crowns and not the relief of the floodplain.'),
    minRelief: c('Lowest crown hump that is corrected', 3, 'm', 'Patches standing less than this above their ground plane are noise and are left alone; this also keeps small garden trees in the town untouched.'),
  },
};

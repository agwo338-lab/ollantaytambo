// Corrections to the elevation model. Copernicus GLO-30 is a surface model:
// where trees stand it gives the height of their crowns, not of the ground.
// tools/bake/crowns.mjs lowers wooded patches on the valley floor to the
// open ground around them; these are its thresholds.
import { p } from './schema.js';

const c = (label, value, unit, note) => p(label, value, unit, 'choice', null, note);
const R = 'research/empire/2026-12-10-urubamba-slopes-surface.md';

export const TERRAIN = {
  title: 'Terrain',
  // Relief finer than the 30 m grid on the slopes (tools/bake/relief.mjs).
  relief: {
    amplitude: c('Greatest height of the sub-grid roughness on steep ground', 3, 'm', 'Ridged fractal noise of zero mean over what the gullies leave (drainage, below). Was 8 m when it stood for the gullies too; the gullies now carry the larger forms.'),
    waves: c('Wavelengths of the sub-grid roughness: shortest and longest', [15, 120], 'm', 'Longer forms are the gullies\' and the grid\'s; shorter ones the 7.5 m near mesh cannot carry.'),
    steep: c('Slope over which the relief fades in', [0.12, 0.55], 'm/m', 'Level ground (fields, fans, flats) keeps its measured surface; from about 7° the relief grows to full strength at about 29°.'),
    margin: c('Distance over which the relief fades out at the near-terrain edge', 120, 'm', 'So that the near mesh meets the coarse mesh without cracks.'),
    townMargin: c('Distance over which the relief fades out round the town', 40, 'm', 'Beyond the street grid and 30 m of open ground (the town ground patch, the esplanade\'s terraces). The town\'s fan is level enough to be left as measured anyway.'),
  },
  // Gullies cut where water gathers (tools/bake/drainage.mjs), on the near
  // mesh's grid, where the relief above applies.
  // The elevation model's 30 m triangles, smoothed on the slopes: heights
  // interpolated bicubically (Catmull-Rom through the measured nodes) where
  // the relief applies, so that a slope bends instead of folding at every
  // triangle edge.
  drainage: {
    perturb: c('Perturbation of the surface before the water is routed', 1.5, 'm', 'Fractal noise of zero mean. A smooth slope sheds water in parallel lines; a metre or two of unevenness gathers it into gullies, at the noise\'s spacing.'),
    perturbWaves: c('Wavelengths of the perturbation: shortest and longest', [20, 160], 'm', 'About the spacing of the gullies on the valley\'s flanks in photographs (tens of metres).'),
    flowExponent: p('Power of the drop in sharing water among lower neighbours', 6, '', 'choice', 'holmgren1994', 'Multiple flow directions: 1 spreads water over the slope, high powers approach a single steepest path. Six keeps the channels convergent without drawing them along the grid.'),
    initiation: p('Drained area at which a channel begins', 10000, 'm²', 'inferred', 'copernicusDem', `Drainage density on slopes over 25° from the 30 m elevation model at a 1 ha threshold is 10.4 km/km² at Ollantaytambo (${R}), a channel about every 100 m, within the 60-120 m spacing inferred there; no published value.`),
    depthCoeff: c('Depth of a channel per drained area to the exponent below', 0.12, 'm', 'With the exponent: about 3 m deep at 1 ha, 6 m at 10 ha.'),
    depthExponent: c('Exponent of the drained area in the channel\'s depth', 0.35, ''),
    maxDepth: c('Deepest cut', 6, 'm', 'Beyond it the measured 30 m surface already holds the valley (quebradas are in the elevation model).'),
    sideSlope: c('Side slope of a gully', 0.8, 'm/m', 'About 39°: V-shaped gullies in loose slope material stand near the angle of repose.'),
    meanRadius: c('Radius over which the cut keeps the measured mean height', 40, 'm', 'The spurs between gullies rise by what the gullies sink, so the surface keeps the measured heights over the grid\'s own scale.'),
  },
  // What the slopes' ground cover follows (tools/bake/parts/terrain.mjs,
  // groundCover; drawn by the soil pattern in src/render/bakedMaterial.js).
  cover: {
    curvatureSpan: c('Span over which the ground\'s concavity is measured', 10, 'm', 'Gullies and spurs a few tens of metres across; finer bumps are the pattern\'s.'),
    curvatureScale: c('Concavity at which a hollow counts as full', 5, 'm', 'The Laplacian (1/m) times this gives the hollow\'s share above a plane: about 0.1 /m in a gully floor 3 m deep and 15 m wide.'),
    wetArea: c('Drained area over which a gully floor turns moist: from and to', [3.6, 5], 'log10 m²', '0.4 ha to 10 ha: where the channels begin to where the larger gullies run.'),
    rockSlope: c('Slope over which bare rock comes through: from and to', [42, 62], '°', `Loose debris stands to 33-40° (angle of repose of angular rock debris); steeper ground sheds it and shows rock. At 10 m only 2.5 % of ground over 35° at Ollantaytambo and 0.4 % at Machu Picchu reads as rock (${R}): outcrops are smaller than the imagery's pixels, so they are drawn here rather than taken from the land-cover map.`),
    rockConvex: c('Extra rock on crests and spurs', 0.4, 'fraction', 'Convex ground sheds its soil; hollows gather it.'),
    rockMetasediment: p('Bare rock of the Ollantaytambo Formation (slates, schists, quartzite)', [0.136, 0.107, 0.087], 'linear RGB', 'measured', 'sentinel2', `Least vegetated 10 m pixels on steep slopes round Ollantaytambo (${R}); mixed pixels, so a lower bound for clean rock.`),
    rockGranite: p('Bare rock of the Machu Picchu granite: its weathered, crusted surface', [0.088, 0.084, 0.075], 'linear RGB', 'inferred', 'sentinel2', `The least vegetated 10 m pixels on steep granite slopes (${R}) read [0.125, 0.112, 0.091] in the bands (the value until December 2026); white to grey, coarse, biotite-bearing (Carlotto et al. 2007). They are mixed pixels: unmixed into a fresh granite (ECOSTRESS, light grey, solid: linear sRGB [0.224, 0.213, 0.190]), brown soil and a green grass canopy (tools/review/s2-srgb.mjs --rock --rockArea 0.9; spectra usgsSplib07, ecostress2019) they hold granite at 0.35 of its reflectance, soil 0.23 and grass 0.19. Taking rock as nine tenths of such a pixel's area (a choice: the soil and grass are thin, in the joints and on the ledges), the rock's own surface reflects 0.39 of the fresh granite, grey: weathered, under dark crusts of lichen and biofilm (the laboratory granite under a dark Lecidea crust over 0.7 of it gives [0.122, 0.108, 0.088]) and shaded by its own relief at the scale the pattern draws. Checked against photograph IH4 (Steve FUNG 2025, "Temple of Three Windows & Intihuatana", Wikimedia Commons, CC BY-SA 4.0; view ih4 in tools/review/views/machu-picchu-photos.json), where the Intihuatana hill's sunlit rock reads about 0.56 of the sunlit terrace walls in linear terms; three quarters of the area (0.47 of the fresh granite, [0.106, 0.101, 0.090]) left the model's rock at about 0.7 of its walls. The pattern's crusts, spalls and joints keep this as their mean (bakedMaterial.js, outcrop and soil).`),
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

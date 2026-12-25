// The double plaza of Cusco, the walled rivers and the centre's blocks
// (tools/bake/parts/cusco-plaza.mjs, cusco-streets.mjs; data/sites/cusco/plan/centre.json).
// Research: research/cusco/2026-12-24-streets-and-blocks-to-the-plaza.md, sections 4, 7 and 8.
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_PLAZA = {
  title: 'The plaza, the rivers and the centre: Cusco',
  sand: c('Albedo of the plaza\'s sand', [0.29, 0.235, 0.17], '', 'Sand carried up from the coast lay up to two and a half spans deep (Polo de Ondegardo 1571). Sancho (1534) saw small paving stones: drawn as a margin of flags along the buildings.'),
  margin: c('Flags along the edge of the plaza: rows, width of a row, length of a flag', [2, 1.05, 1.5], 'm'),
  ushnu: {
    at: p('Stepped platform (ushnu): its middle, scene coordinates', [12, 14], 'm', 'inferred', 'mar2021', 'Near the middle of Haukaypata (p. 98); its place is not fixed.'),
    tiers: c('Stepped platform: side of each tier', [15, 11, 7.4], 'm', 'After ushnus that stand elsewhere, such as Vilcashuamán; no size is known here.'),
    rise: c('Stepped platform: height of a tier', 0.84, 'm'),
    stair: c('Stepped platform: width of the stair, steps to a tier, tread', [2.6, 4, 0.34], 'm'),
  },
  stone: {
    at: p('Round stone with its basin: scene coordinates', [-22, -23], 'm', 'inferred', 'pizarro1571', 'In the middle of the plaza stood a round stone taken for an idol, a small basin about it, drained underground; it was cased in gold, and at night a round hut of mats covered it. The place is a choice.'),
    size: c('Round stone: height, radius at the foot; basin: radius, depth of the water', [1.15, 0.62, 2.0, 0.25], 'm'),
  },
  deck: c('Deck over the Saphi in the plaza: length of a slab along the river, thickness', [1.35, 0.32], 'm', '"The whole stream was covered with thick beams, and over them great slabs" (Garcilaso VII, 11). Cieza saw bridges at intervals; here the deck covers the plaza and bridges cross elsewhere.'),
  bridge: c('Slab bridges over the walled rivers: length along the river', 3.6, 'm'),
  bed: c('Walled rivers: depth of the water', 0.28, 'm', 'In the dry season.'),
  stage: c('Stairs up to the terrace of the great hall: width, tread', [5.2, 0.36], 'm'),
  west: c('Wall round Kusipata against the slope: height, width of its gaps for the ways out', [2.3, 4.2], 'm'),
  ways: c('Sides of Kusipata on which steps lead out', [2, 3], '', 'Counted from the river: towards the south-west and the north-west.'),
  jars: c('Rows of jars before the terrace: start along it, jars in a row', [[42, 9], [75, 9], [108, 9]], 'm'),
  baskets: c('Baskets of maize beside the platform', 26, ''),
  terrace: c('Albedo of the terraces\' cut maize fields over the Saphi', [0.2, 0.155, 0.1], ''),
};

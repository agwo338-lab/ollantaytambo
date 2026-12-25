// The villages of common people: their houses, yards and fields. Research:
// research/empire/2026-12-24-common-people-of-the-valley-and-cusco.md and
// 2026-12-24-three-villages-by-ollantaytambo.md; built by tools/bake/village/.
import { p } from './schema.js';

export const RURAL = {
  title: 'Villages',
  house: {
    diameter: p('Round houses: diameter inside the walls\' middle', [3.0, 5.6], 'm', 'sourced', 'cobo1895', 'Fourteen to twenty feet (Cobo Bk. 14 ch. 3); 3 to 3.5 m at Simapuqio, 4 to 6 m at Markaqocha (Hunter 2021 pp. 92–96, 108–111).'),
    wall: p('Round houses: height of the wall', [1.35, 1.75], 'm', 'sourced', 'cobo1895', 'Not above a man\'s height, some much lower (Cobo Bk. 14 ch. 3).'),
    thick: p('Round houses: thickness of the wall', 0.5, 'm', 'inferred', 'hunter2021', 'Uncoursed fieldstone, one course wide or two; read from the drawings of the excavated houses (figs 3-12, 3-13).'),
    door: p('Round houses: width and height of the door', [0.78, 1.25], 'm', 'inferred', 'cobo1895', 'Small and low, without a leaf (Cobo Bk. 14 ch. 3); the size is a choice.'),
    yard: p('Yard before a house: length, and breadth as a share of the house\'s radius', [2.0, 0.85], 'm, ratio', 'inferred', 'hunter2021', 'The houses of Simapuqio stand on platforms cut into the slope behind a wall (pp. 108–111); how far these reach before the door is a choice.'),
    pitch: p('Round houses: pitch of the thatch', [46, 54], 'degrees', 'choice', null, 'As steep as straw sheds rain on; no roof of a common house is measured.'),
    eave: p('Round houses: how far the thatch hangs over the wall', 0.5, 'm', 'choice', null, 'The eaves come down over the door\'s head.'),
    thatch: p('Round houses: thickness of the thatch at its cut edge', [0.24, 0.45], 'm', 'inferred', 'cobo1895', 'New straw was laid over old, until old houses carried more than two cubits of it (Cobo Bk. 14 ch. 3); trimmed thinner at the eave.'),
    stone: p('Albedo of the houses\' rough stones, in mud', [0.15, 0.125, 0.1], 'linear RGB', 'choice', null, 'Grey and brown fieldstone in clay, as the photographs of Pumamarka show.'),
    kit: p('Share of houses with something standing by the door', 0.75, '', 'choice', null, 'Firewood, dung fuel, jars, a grinding slab, a broom and a basket.'),
  },
  field: {
    lean: p('Batter of the terrace walls', 0.1, 'm a metre', 'choice', null, 'As the valley\'s rough terrace walls.'),
    stook: p('Stooks: height, foot diameter, stalks drawn, field to a stook', [1.7, 1.1, 12, 80], 'm, m, , m²', 'choice', 'guamanPoma1615', 'May is the month of the maize harvest (manuscript p. 1153); the stalks set up to dry as in the valley today.'),
    steepest: p('Terraces: the steepest hillside they are laid on', 0.62, 'm a metre', 'choice', null, 'Beyond it the treads would be narrower than their walls are high.'),
    states: p('Terraces in the harvest: shares cut bare, cut with stooks, fallow under grass', [0.35, 0.4, 0.25], '', 'choice', null, 'No source gives a village\'s fields in one week of May.'),
  },
  canal: {
    section: p('Canal of Simapuqio: width, depth, thickness of its walls', [0.5, 0.2, 0.3], 'm', 'measured', 'hunter2021', 'Two courses of large flat-faced stones, the bed paved with thin slabs (pp. 196–199).'),
    pool: p('Reservoir of Simapuqio: area, depth, thickness of its walls', [220, 1.5, 1], 'm², m, m', 'measured', 'hunter2021', 'Double-faced walls of rough stone, outlets to two sides (p. 196).'),
  },
  pumamarka: {
    plaster: p('Albedo of Pumamarka\'s mud plaster', [0.34, 0.215, 0.13], 'linear RGB', 'choice', 'pumamarkaPhotos', 'Orange-tan clay, which still covers large parts of the walls in photographs; no colour was measured.'),
    tall: p('Pumamarka: height of the walls of the tall houses, of the storehouses, of the rest', [4.8, 3.6, 3.0], 'm', 'inferred', 'pumamarkaPhotos', 'Estimated from photographs against the doors, give or take a quarter.'),
    wall: p('Pumamarka: enclosing wall, height and thickness', [2.2, 0.9], 'm', 'inferred', 'pumamarkaPhotos', 'One to two metres stand; the rest and the thickness are a choice. No survey is published openly.'),
  },
};

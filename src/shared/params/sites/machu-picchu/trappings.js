// What stood out of doors at Machu Picchu and is gone: the Main Plaza's
// standing stone, the ties of the roofs, the closing of the gates
// (tools/bake/parts/llaqta-trappings.mjs, tools/bake/llaqta/gables.mjs; places
// in data/sites/machu-picchu/trappings.json;
// research/machu-picchu/2026-12-22-lost-trappings.md). Imported by path, like
// the water, so that the other sites' bakes do not read it.
import { p } from '../../schema.js';

export const MP_TRAPPINGS = {
  title: 'Things out of doors: Machu Picchu',
  stone: {
    size: p('Standing stone of the Main Plaza: height, width at the foot and at the head, thickness', [2.5, 1.2, 0.6, 0.5], 'm', 'inferred', 'bastanteFernandez2020',
      'Scaled from E. Ingris\'s photograph of 1961 (Fig. 24) against the man beside it, taken as 1.72 m with his hat. It has since broken and is shorter. The thickness is a choice.'),
    kerb: p('Rustic enclosure round the stone: length, width, height of its stones over the lawn', [4.6, 2.6, 0.38], 'm', 'inferred', 'bastanteFernandez2020',
      'Excavation unit UE25 (2016) found a segment and a corner of wall and many stones round the monolith, read as a rustic rectangular structure (p. 281). Length and width are those of the spread of stones in Fig. 25, scaled by the stone; the height is a choice.'),
    fill: p('Packing stones inside the enclosure: length', [0.12, 0.34], 'm', 'inferred', 'bastanteFernandez2020', 'As the stones in Fig. 25 look beside the monolith.'),
  },
  gable: {
    eye: p('Pierced lashing stones in the gables: length, width, thickness', [0.61, 0.15, 0.05], 'm', 'sourced', 'bingham1948',
      'Slabs of about 2 feet by 6 inches by 2 inches with a bored eye about 2 inches from the outer end, set at right angles to the slope and flush with it (p. 32; also Bingham 1913).'),
    perSlope: p('Lashing stones up each slope of a gable', 4, '', 'sourced', 'bingham1913', '"Usually four"; eight or ten to a gable in Bingham 1948. Fewer on slopes too short to take them.'),
    hole: p('Eye of a lashing stone: diameter, and its distance from the end', [0.055, 0.05], 'm', 'inferred', 'bingham1948', 'About 2 inches from the end; the bore is not given.'),
    purlin: p('Purlins tied to the lashing stones: diameter', 0.08, 'm', 'choice', 'puelles2020', 'Cross-purlins of smaller roundwood than the rafters (Tomo I p. 430); no size recorded.'),
    cord: p('Cord of the purlin ties: diameter', 0.022, 'm', 'choice', null, 'Several turns of finger-thick cord read as one.'),
  },
  gate: {
    hold: p('Bar-holds of the main gate: height and diameter of the stone cylinders', [0.15, 0.076], 'm', 'sourced', 'bingham1913', '6 by 3 inches, set in lock-holes cut in the door-posts. The two holes, 1.6 m over the sill, are seen in photograph MG2.'),
    ring: p('Ring stone over the lintel: width, height, projection, eye', [0.17, 0.34, 0.3, 0.08], 'm', 'inferred', 'bingham1913', 'The slab stands out of the wall over the lintel in photograph MG2, from which its size is scaled; the eye after Bingham.'),
    leaf: p('Leaf of the main gate: number of poles, their length and diameter', [9, 2.45, 0.14], 'm', 'inferred', 'bingham1913',
      'Nothing of a leaf survives. Bingham supposed rough-hewn logs of hard wood lashed together; Lumbreras (Tomo II p. 211) sticks or canes lashed into a panel. The count fills the 1.2 m doorway.'),
    bars: p('Bars of the main gate: length of the cross-bar and of the upright, diameter', [2.05, 2.9, 0.1], 'm', 'inferred', 'bingham1913', 'The cross-bar reaches from hold to hold, the upright from a hole in the ground to the ring.'),
  },
  wood: p('Albedo of poles standing in the weather', [0.165, 0.143, 0.115], 'linear RGB', 'choice', null, 'Debarked wood greys within a year; between fresh alder and the grey of old fence posts.'),
  harvest: {
    hills: p('Maize hills: distance between the rows and along a row; stalks in a hill', [0.8, 0.55, 2], 'm', 'choice', 'guamanPoma1615', 'Hand-planted in holes made with the foot plough, two or three grains together; the spacing of highland maize planted so today.'),
    plant: p('Ripe maize: height, length of a leaf, stalk diameter at the foot', [2.0, 0.66, 0.024], 'm', 'choice', null, 'Highland maize of the upper valley, dead ripe and dry in May.'),
    stub: p('Stubble: height of the cut stalks', [0.12, 0.32], 'm', 'choice', null, 'Cut with a hand blade near the ground.'),
    stook: p('Stooks: height, foot diameter, stalks drawn, field to a stook', [1.75, 1.1, 22, 34], 'm, m, , m²', 'choice', 'guamanPoma1615', 'May is the month of the maize harvest (manuscript p. 1153). Stalks set up to dry in bundles are the custom of the valley today; their size and spacing are a choice.'),
    cloth: p('Cloths for the ears: width, length', [1.1, 1.9], 'm', 'choice', null, 'As the mats and blankets ears are dried on in the valley today.'),
    leaf: p('Albedo of dry maize leaves and stalks', [0.235, 0.185, 0.1], 'linear RGB', 'choice', null, 'Straw a few weeks dead, between ripe stalk and bleached litter.'),
    straw: p('Share of the ground of a cut field that litter covers', [0.18, 0.4], '', 'choice', null, 'Fallen leaves among the hills; more under standing maize.'),
    shelter: p('Shelter of the field watch: radius, height', [1.15, 1.7], 'm', 'choice', 'guamanPoma1615', 'Guards kept the maize from sowing to ripening against birds, animals and thieves (manuscript pp. 1141–1162); that they had a grass lean-to, and its place, are a choice.'),
  },
  works: {
    hut: p('Stone-cutters\' huts: radius, height', [1.75, 2.15], 'm', 'inferred', 'astete2020', 'Rustic semicircular lodgings of the stone-cutters were excavated beside the quarry (Tomo I pp. 193, 204). Poles and thatch, the open side, their number and their places here are inferred or chosen.'),
    block: p('Blocks in work: length, height, breadth, from the least to the greatest', [[0.55, 0.35, 0.4], [1.35, 0.7, 0.8]], 'm', 'inferred', 'astete2020', 'Blocks left roughed out in the quarry, some propped on small stones for work (Tomo I pp. 316–321); sizes as the squared blocks of the walls.'),
    spall: p('Spalls: length', [0.04, 0.2], 'm', 'inferred', 'astete2020', 'Heaps of waste flakes lie about the blocks in the quarry.'),
    ramp: p('Ramp through the gap of the unfinished wall: width, side slope', [2.4, 0.9], 'm, m a metre', 'inferred', 'astete2020', 'The last retaining walls of the western side were still being built, with inclined planes for moving blocks (Tomo I pp. 316–321). This one\'s size follows the gap in the wall.'),
    lever: p('Levers: length, diameter; rollers: length, diameter', [2.1, 0.08, 1.5, 0.13], 'm', 'inferred', 'bingham1948', 'No timber survives; Bingham supposed poles used as levers and short round logs under the blocks.'),
    rope: p('Hauling rope: diameter', 0.035, 'm', 'choice', null, 'Twisted grass or hide.'),
    fresh: p('Albedo of freshly broken granite', [0.215, 0.2, 0.175], 'linear RGB', 'choice', null, 'A clean fracture is paler than the weathered face: about a third over the walls\' measured granite.'),
  },
  yards: {
    furnace: p('Portable furnace (wayra): height, diameter at the foot and at the mouth, wall', [0.82, 0.36, 0.46, 0.035], 'm', 'inferred', 'bastanteFernandez2020',
      'Slag, lumps of clay probably from crucibles and a mould were found, but no fixed furnace, so the excavators infer portable ones (pp. 282–283). The form, a clay tube pierced for the wind, is that of the Andean wayra; its size is a choice.'),
    brazier: p('Three-legged braziers of the metalworkers: height, width', [0.18, 0.165], 'm', 'sourced', 'bingham1948', 'About 7 by 6 by 7 inches, blackened by fire; that they heated metal, with blowpipes, is Bingham\'s reading (pp. 50–51).'),
    blowpipe: p('Blowpipes: length, diameter', [1.05, 0.022], 'm', 'inferred', 'bingham1948', 'None survives; canes, a choice of length.'),
    clay: p('Albedo of the fired clay of furnace and braziers', [0.2, 0.115, 0.065], 'linear RGB', 'choice', null, 'Red clay, blackened towards the fire.'),
    slag: p('Albedo of slag', [0.045, 0.042, 0.04], 'linear RGB', 'choice', null, 'Dark and glassy, with green of copper on a few lumps.'),
    schist: p('Albedo of schist', [0.1, 0.112, 0.1], 'linear RGB', 'choice', 'bastante2020', 'The green-grey mica schist of the discs and pendants worked in the houses and patios (Tomo I pp. 175–206).'),
    disc: p('Schist discs in work: diameter', [0.05, 0.13], 'm', 'inferred', 'bastante2020', 'Discs, beads, rings and pendants "in process" lay in the patios of the gate group (Tomo I pp. 175–206).'),
    jar: p('Jars of the offerings: height', [0.32, 0.5], 'm', 'inferred', 'bastanteFernandez2020', 'Three aríbalos were found in the platform of the Mortars group; jars and folded cloth were set before idols and rocks (Cobo, Bk. 13 ch. 22).'),
    doors: p('Share of the house doors with something standing beside them', 0.7, '', 'choice', null, 'Firewood, dung fuel, jars, a broom and a basket: what a household of the valley keeps by its door.'),
    trodden: p('Ground trodden bare round a yard: radius', [1.3, 1.9], 'm', 'choice', null, 'As the worn ways.'),
    kantu: p('Kantu shrubs: scale to the valley\'s', [0.75, 1.0], '', 'inferred', 'bastante2020', 'Pollen of kantu, fuchsia and floripondio came from the garden soils (Mormontoy 2002, in Tomo I p. 197). Where they stood is a choice.'),
  },
  plaster: {
    red: p('Red clay plaster inside some houses, albedo', [0.175, 0.066, 0.036], 'linear RGB', 'choice', 'gibaja2020', 'Two rooms of conjunto 36 were painted red (Tomo I pp. 329–330), and thick red clay plaster stood in the kancha north of the Three Doorways in 1912 (pp. 50–52). Which houses of the model they are is inferred: in conjunto 36 the two on its western wall, which clay washed from the rooms above had stained red. The tone is a choice; no measured colour is published.'),
    pale: p('Pale ochre plaster in a hall by the Sacred Rock, albedo', [0.31, 0.235, 0.14], 'linear RGB', 'choice', 'gibaja2020', 'Room 1 of conjunto 23: 3–5 cm of pale ochre plaster, its skin hardened by fire (Tomo I p. 329). Which of the two halls is a choice, and the tone.'),
  },
  entrance: {
    bar: p('Bars standing beside the entrances of the compounds: diameter', 0.07, 'm', 'inferred', 'bingham1948', 'The compounds\' entrances could be closed by a bar lashed across the inside (p. 33). By day it stands by; which entrances kept their holds is not published.'),
    stick: p('Share of the houses with a stick across the doorway', 0.1, '', 'choice', 'bingham1948',
      '"A little stick across the door as the sign that the master was out and nobody went in" (p. 33, from a conquistador\'s will). The share is a choice.'),
    stickSize: p('Stick across a doorway: diameter', 0.035, 'm', 'choice', null, ''),
  },
};

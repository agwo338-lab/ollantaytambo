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
  entrance: {
    bar: p('Bars standing beside the entrances of the compounds: diameter', 0.07, 'm', 'inferred', 'bingham1948', 'The compounds\' entrances could be closed by a bar lashed across the inside (p. 33). By day it stands by; which entrances kept their holds is not published.'),
    stick: p('Share of the houses with a stick across the doorway', 0.1, '', 'choice', 'bingham1948',
      '"A little stick across the door as the sign that the master was out and nobody went in" (p. 33, from a conquistador\'s will). The share is a choice.'),
    stickSize: p('Stick across a doorway: diameter', 0.035, 'm', 'choice', null, ''),
  },
};

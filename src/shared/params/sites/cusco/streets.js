// The streets from Qorikancha to Haukaypata and the blocks along them
// (tools/bake/parts/cusco-streets.mjs; data/sites/cusco/plan/streets.json).
// Research: research/cusco/2026-12-24-streets-and-blocks-to-the-plaza.md.
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_STREETS = {
  title: 'Streets and walled blocks: Cusco',
  street: {
    flags: p('Flags along the foot of the walls: width, length', [0.6, 0.95], 'm', 'inferred', 'betanzos1551', 'Flat flags set close together where the eaves drip (ch. XXI); their size is a choice.'),
    channel: p('Channel down the middle of a street: width', 0.17, 'm', 'sourced', 'betanzos1551', 'A "jeme", the span from thumb to forefinger. Sancho saw the stone-lined channel in 1534.'),
    depth: c('Channel down the middle of a street: depth, depth of the water', [0.13, 0.035], 'm'),
    kerb: c('Stones that line the channel: width', 0.16, 'm'),
    flag: c('Albedo of the flags', [0.15, 0.142, 0.13], ''),
    cobble: c('Albedo of the small stones and grit between flags and channel', [0.165, 0.145, 0.118], '', 'Sancho calls the streets paved; Betanzos has small stone, gravel and sandy earth between flags and channel. Both are drawn: small stones set in earth.'),
  },
  wall: {
    thick: c('Thickness of the blocks\' street walls', 0.95, 'm'),
    lean: p('Lean of the street walls\' outer face (m inwards a metre of height)', 0.06, '', 'inferred', 'mar2021', 'Judged from openly licensed photographs of Calle Loreto; no measurement was found.'),
    albedo: c('Albedo of the coursed andesite', [0.150, 0.136, 0.120], '', 'Grey to brown-grey, some stones red-brown, in photographs of Calle Loreto; not measured.'),
    niche: p('Niches inside the street wall of Hatunkancha: greatest width, height', [0.4, 0.55], 'm', 'sourced', 'mar2021', '55 like niches along the front on the plaza, in a series that runs round the whole wall (pp. 110–111).'),
    nicheApart: p('Niches inside the street wall: distance from middle to middle', 1.0, 'm', 'inferred', 'mar2021', '55 of them in some 55 m of the front.'),
    nicheSill: c('Niches inside the street wall: sill over the floor inside, depth', [1.3, 0.32], 'm'),
  },
  gate: c('Gates of the blocks: width at the sill and at the lintel, height', [1.7, 1.4, 2.9], 'm', 'No Inca doorway of these streets is published with its size.'),
  door: c('Doorways of the kanchas: width at the sill and at the lintel, height', [1.25, 1.05, 2.1], 'm'),
  kancha: {
    wall: c('Walls between kanchas: thickness, height over the higher floor', [0.8, 2.85], 'm'),
    house: c('Depth of a house', 5.8, 'm'),
    room: c('Thickness of the houses\' walls', 0.75, 'm', 'No measurement of the Kusikancha\'s walls was found.'),
    stone: p('Dressed stone in the houses\' walls, to a height of', 2.45, 'm', 'inferred', 'gasparini1980', 'Stone below and adobe above, as at Qorikancha.'),
    eave: c('Eaves of the houses', 3.45, 'm'),
    door: c('House doors: width at the sill and at the lintel, height', [1.0, 0.86, 1.95], 'm'),
    passage: c('Passage into a court between two houses', 2.4, 'm'),
    niche: c('Niches in the houses: width at the sill and at the lintel, height, sill, depth, distance apart', [0.42, 0.34, 0.56, 1.25, 0.28, 1.7], 'm'),
    pitch: c('Pitch of the thatched roofs', 48, '°'),
  },
  hall: c('Halls: door width at the sill and at the lintel, height; pitch of the roof (°)', [1.5, 1.3, 2.7, 46], 'm'),
  plaster: c('Albedo of the clay plaster on the adobe', [0.36, 0.28, 0.19], ''),
};

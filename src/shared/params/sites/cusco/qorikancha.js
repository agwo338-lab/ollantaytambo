// Qorikancha, the temple of the Sun (tools/bake/parts/qorikancha.mjs). Its
// outline and rooms are in data/sites/cusco/plan/qorikancha.json; here is what
// stands on them. Research: research/cusco/2026-12-24-qorikancha-building-facts.md.
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_QORIKANCHA = {
  title: 'Qorikancha: Cusco',
  court: p('Level of the court', 3396, 'm', 'inferred', 'copernicusDem', 'The spur\'s crest in the 30 m elevation model, which has the convent\'s roofs in it; good to a few metres. Intipampa lies level with it.'),
  wall: {
    height: p('Dressed stone over the court', 3.4, 'm', 'inferred', 'ziolkowski2018', 'Scaled from Ladrón de Guevara\'s restoration drawing of 1963 (their fig. 15), to a tenth.'),
    courses: p('Heads of the courses over the court, the lowest tallest', [0.5, 0.97, 1.42, 1.85, 2.26, 2.66, 3.04, 3.4], 'm', 'inferred', 'ziolkowski2018', 'Eight courses in the same drawing.'),
    below: c('Heads of the courses under the court\'s level, in the enclosure wall', [-3.02, -2.38, -1.76, -1.16, -0.58, 0], 'm', 'Growing downwards. The curved wall stands about 6 m high (OpenStreetMap; guidebooks).'),
    foot: c('Foot of the enclosure wall under the court\'s level', 3.7, 'm'),
    room: p('Thickness of the rooms\' walls', 0.8, 'm', 'inferred', 'ziolkowski2018', 'Scaled from their plan.'),
    enclosure: c('Thickness of the enclosure wall', 1.3, 'm', 'The room between the enclosure\'s face and the eastern rooms.'),
    lean: p('Lean of the rooms\' outer faces (m inwards a metre of height)', 0.03, '', 'inferred', 'ziolkowski2018', '1.5 to 2 degrees at the ends of the 1963 drawing.'),
    leanOut: c('Lean of the enclosure\'s outer face', 0.05, '', 'More than the rooms\', as the curved wall shows in photographs.'),
    stones: p('Length of the stones', [0.75, 1.4], 'm', 'inferred', 'ziolkowski2018', 'By the 1963 drawing.'),
    joint: c('Depth and width of the joints\' bevels', [0.007, 0.014], 'm', 'The outer face is "perfectly smooth" (Squier 1877).'),
    albedo: p('Albedo of the dressed andesite', [0.128, 0.125, 0.118], '', 'choice', null, 'Dark grey: "somewhat black" to Cieza, "brown" to Cobo; no measurement was found.'),
  },
  door: p('Doorways: width at the sill and at the lintel, height', [1.4, 1.2, 3.04], 'm', 'inferred', 'ziolkowski2018', 'By the 1963 drawing, to a tenth.'),
  gate: p('Doorway from Intipampa: width at the sill and at the lintel, height', [1.4, 1.22, 3.04], 'm', 'inferred', 'garcilaso1609', 'The main door looked north. Its place, between the two northern halls, is a choice; Rowe put it under the convent\'s door on this side, Béjar under the church.'),
  tall: p('Tall niches in the front of the western rooms: width at the foot and at the head, height, foot over the court, depth', [0.94, 0.84, 2.11, 0.55, 0.4], 'm', 'measured', 'ziolkowski2018', 'Table 5; the foot from the 1963 drawing.'),
  niche: c('Niches inside the rooms: width at the sill and at the head, sill and head over the floor, depth', [0.56, 0.46, 1.42, 2.26, 0.38], 'm', 'Every inner wall has a row of them (plan in Ziółkowski and Kościuk 2018); no size is published. As in the Hatunkancha\'s wall, a little larger.'),
  nicheApart: p('Niches inside the rooms: distance from middle to middle', 1.6, 'm', 'inferred', 'ziolkowski2018', 'Seven or eight on a long wall of the western rooms, five on a short one.'),
  gold: {
    f0: c('Reflectance of gold', [0.92, 0.70, 0.31], '', 'Polished gold reflects about 1.0, 0.77 and 0.34 of red, green and blue light (optical constants, from recollection); less a tenth for hammered sheet in the open.'),
    silver: c('Reflectance of silver', [0.80, 0.78, 0.73], '', 'Hammered and a little tarnished.'),
    band: p('Band of gold: the topmost course of stone, its height', 0.36, 'm', 'inferred', 'garcilaso1609', 'At the head of the walls outside and round the court (Garcilaso III, 8–9; Cobo XIII, 12); half-way up the wall to Cieza, which fits if the wall went on above in adobe. Two palms wide (Cieza), a third of a vara (Cobo), more than a vara (Garcilaso).'),
  },
  adobe: p('Adobe wall over the stone, up to the eaves', 0.62, 'm', 'inferred', 'gasparini1980', 'Stone to about the height that stands, adobe above, the band where they meet (p. 231).'),
  pitch: c('Pitch of the thatched roofs', 50, '°', '"Very high, so that it should shed well" (Garcilaso III, 8); no figure is given.'),
  basin: p('Basin of the court: length, width, depth', [2.13, 1.22, 0.91], 'm', 'sourced', 'squier1877', 'A long octagon cut from one stone; whether it stands in its Inca place is not known.'),
  rim: c('Basin of the court: height of the rim over the court, thickness of the wall', [0.5, 0.15], 'm'),
  garden: {
    maize: c('Golden maize: distance between rows and between plants, height', [0.78, 0.5, 1.45], 'm', 'Stalks, leaves and ears of gold set out at three feasts, the harvest\'s among them (Pizarro 1571).'),
    kerb: c('Kerb round the bed: height, width', [0.24, 0.3], 'm'),
    llamas: p('Golden llamas with their young', 5, '', 'inferred', 'cieza1553', 'More than twenty with their lambs, and herders, in Cieza; five here, each a choice of place.'),
  },
  terrace: {
    thick: c('Terrace walls: thickness at the head', 1.3, 'm'),
    lean: c('Terrace walls: lean of the face', 0.09, ''),
    stone: c('Terrace walls: height of a course', 0.62, 'm', '"Faced with cut stone" (Squier 1877); rougher than the temple in photographs, and much rebuilt.'),
    albedo: c('Albedo of the terrace walls', [0.185, 0.15, 0.125], '', 'Reddish brown in photographs.'),
    step: c('Flights between the terraces: tread, riser, width', [0.32, 0.26, 1.1], 'm'),
  },
  saphi: {
    width: p('Channel of the Saphi: width between its walls', 4.5, 'm', 'sourced', 'mar2021', '4 to 5 m.'),
    depth: c('Channel of the Saphi: depth of the water', 0.35, 'm', 'In the dry season.'),
    stone: c('Channel of the Saphi: height of a course', 0.62, 'm'),
    slab: c('Bridges of slabs: length of the deck along the river, thickness', [4.2, 0.34], 'm', '"Bridges of stone at intervals" (Cieza XXXV); these two are placed at the ends of the reach built so far.'),
  },
  paving: c('Albedo of the court\'s small paving stones', [0.15, 0.138, 0.12], '', 'What covered the court is not reported; the city\'s streets and square were paved with small stones (Sancho 1534).'),
};

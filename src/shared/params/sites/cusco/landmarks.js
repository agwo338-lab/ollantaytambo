// The palaces round Haukaypata, the round towers and the wall of Hatunrumiyoq
// (tools/bake/parts/cusco-landmarks.mjs, cusco-streets.mjs; data/sites/cusco/plan/centre.json).
// Research: research/cusco/2026-12-29-towers-and-palaces-from-the-eyewitnesses.md.
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_LANDMARKS = {
  title: 'Palaces and towers round the plaza: Cusco',
  palace: {
    house: c('Palace courts: depth of a house', 7.6, 'm', 'Garcilaso (VI, 4) has great halls and small rooms, each standing by itself and fenced from the next. No plan with sizes survives for the palaces on the plaza.'),
    eave: c('Palace courts: eaves', 4.5, 'm'),
    stone: c('Palace courts: dressed stone in the walls, to a height of', 3.35, 'm'),
    door: c('Palace courts: house doors, width at the sill and at the lintel, height', [1.3, 1.1, 2.4], 'm', 'With double jambs, the mark of high rank in Inca building.'),
    pitch: c('Palace courts: pitch of the roofs', 50, '°'),
    thatch: p('Thickness of the thatch on a royal house', 0.42, 'm', 'sourced', 'garcilaso1609', '"Nearly a cubit" and more of straw on the royal houses (VI, 4).'),
    plaster: p('Albedo of the plaster over the dressed stone: the wall, its band', [[0.44, 0.34, 0.17], [0.26, 0.075, 0.045]], '', 'inferred', 'sancho1534', 'The four houses of lords round the plaza were "of stone, painted and carved" (Sancho 1534). Yellow and red ochre are the common Inca wall paints; which stood where is a choice.'),
    band: c('Height of the painted band', 0.42, 'm'),
  },
  hall: {
    door: c('Halls on the plaza: doors, width at the sill and at the lintel, height', [1.9, 1.62, 3.2], 'm'),
    main: c('Halls on the plaza: the middle door, width at the sill and at the lintel, height', [2.7, 2.3, 3.7], 'm', 'So wide that sixty horsemen could play at canes inside (Garcilaso VII, 10, of Qasana\'s hall).'),
    stone: c('Halls on the plaza: dressed stone in the walls, to a height of', 4.6, 'm'),
    portal: p('Qasana\'s main door: albedo of its white, red and dark stones', [[0.46, 0.43, 0.38], [0.24, 0.085, 0.06], [0.09, 0.1, 0.085]], '', 'sourced', 'sancho1534', 'The house of Huayna Capac was the best of the four, "and the door of it is of marble white and red and of other colours" (Sancho 1534). Dressed stones of three colours in turn; their order and size are a choice.'),
  },
  sunturwasi: {
    inside: c('Sunturwasi: width inside', 11.5, 'm', 'Garcilaso gives "more than sixty feet clear, straight up" (2nd part, I, 32): read here as the clear height. Read as the width, the house would be 17 m across.'),
    wall: p('Sunturwasi: height of the wall', 7, 'm', 'sourced', 'garcilaso1609', '"The walls were about four estados high" (2nd part): an estado is a man\'s height, about 1.7 m.'),
    clear: p('Sunturwasi: clear height under the roof', 17, 'm', 'sourced', 'garcilaso1609', '"More than sixty feet" of 27.9 cm; the roof as high as any tower in Spain but Seville\'s, he says.'),
    over: c('Sunturwasi: eaves beyond the wall', 1.3, 'm'),
    spear: c('Sunturwasi: spear on the roof, length and thickness', [5.2, 0.2], 'm', 'Sourced in Garcilaso: "a very tall and thick spear, which added to its height and beauty"; its size is a choice.'),
    thick: c('Sunturwasi: thickness of the wall', 1.1, 'm'),
    at: p('Sunturwasi: its middle, scene coordinates', [51.5, 44.5], 'm', 'inferred', 'garcilaso1609', '"In the plaza, before the house", with no building against it; the distance is a choice.'),
  },
  qasana: {
    inside: c('Qasana\'s two towers: width inside', 5.6, 'm'),
    wall: c('Qasana\'s two towers: height of the wall', 7.2, 'm'),
    over: p('Qasana\'s two towers: eaves beyond the wall', 1.67, 'm', 'sourced', 'pizarro1571', '"The eaves of straw stood out a fathom from the wall", so that horsemen on their rounds sheltered under them from the rain.'),
    pitch: c('Qasana\'s two towers: pitch of the roofs', 52, '°'),
    thick: c('Qasana\'s two towers: thickness of the wall', 0.95, 'm'),
  },
  tower: {
    door: c('Round towers: door, width at the sill and at the lintel, height', [1.5, 1.25, 2.5], 'm'),
    window: c('Round towers: windows, width at the sill and at the lintel, height, sill', [0.75, 0.6, 1.15, 3.9], 'm', 'Pizarro mentions windows and one door; size and number are a choice.'),
    windows: c('Round towers: windows round the wall', 5, ''),
    plinth: c('Round towers: step round the foot, width and height', [0.55, 0.3], 'm'),
  },
  fitted: {
    albedo: c('Hatunrumiyoq: albedo of the green diorite', [0.118, 0.126, 0.106], '', 'Judged from openly licensed photographs; not measured.'),
    courses: c('Hatunrumiyoq: courses in the height of the wall', 6, ''),
    steps: c('Hatunrumiyoq: share of the joints at which the bed steps', 0.62, '', 'Its stones are cut round one another\'s corners; the best known has twelve angles.'),
    over: c('Hatunrumiyoq: head of the wall over the platform behind it', 3.1, 'm'),
    joint: c('Hatunrumiyoq: depth of the joints, width of the rounded edges', [0.03, 0.045], 'm'),
  },
  serpents: p('Serpents in relief on the lintel: length, height, depth', [1.25, 0.3, 0.045], 'm', 'inferred', 'squier1877', 'Squier saw serpents carved in relief on the lintel of the main door. Their size and the lintel\'s are a choice.'),
  pool: p('Pool in the first court of Qasana: length, width, height of its rim', [9, 6, 0.42], 'm', 'inferred', 'cobo1653', '"A palace of Huayna Capac, called Cajana, within which was a lake named Ticcicocha, a chief place of worship" (Cobo XIII, 14). Its form and size are a choice.'),
  bank: c('Walls that hold the slope beside a street: greatest height, thickness, breast over the ground', [3, 0.9, 0.35], 'm'),
};

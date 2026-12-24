// Saqsaywaman (tools/bake/parts/saqsaywaman.mjs): what the survey does not
// give. Lines and levels of the walls are measured
// (data/sites/cusco/plan/saqsaywaman.json, tools/saqsaywaman/plan.py).
import { p } from '../../schema.js';

export const CU_SAQSAYWAMAN = {
  title: 'Saqsaywaman: Cusco',
  zigzag: {
    breast: p('Zigzag walls: height of the breastwork over the terrace behind, first to third wall', [2.0, 1.7, 1.4], 'm', 'inferred', 'squier1877',
      'Each terrace was filled level behind its wall, which rose over it as a breastwork: "more than a vara" (Garcilaso VII, 28), 1.8 to 2.4 m (Squier 1877). The surveyed remains stand up to 1.2 m over the terraces. Squier measured the walls at 8.2, 5.5 and 4.3 m; the lines of the survey, with this breastwork, give 6 to 8, 4 to 6 and 4 to 6 m.'),
    thick: p('Zigzag walls: thickness of the part that stands free', 2.2, 'm', 'inferred', 'abate2026', 'The strip of wall between its outer face and the terrace is 1.5 to 2.5 m wide in the survey.'),
    lean: p('Zigzag walls: lean of the faces (m inwards a metre of height)', 0.1, '', 'inferred', 'abate2026', 'Faces 4 to 5 m high cover 0.4 to 0.6 m in the survey\'s plan.'),
    bury: p('Zigzag walls: depth of the lowest stones below the ground', 0.5, 'm', 'choice', null, ''),
    courses: p('Zigzag walls: stones one over the other, from foot to head', 5, '', 'inferred', 'marBeltran2014', 'Three to seven in photographs, largest at the foot and at the corners that stand out.'),
    grade: p('Zigzag walls: height of a course as a share of the one under it', 0.74, '', 'choice', null, 'Fitted by eye to photographs.'),
    joint: p('Zigzag walls: depth of the sunken joints', 0.09, 'm', 'inferred', 'garcilaso1609', 'The faces were left rough and dressed only for about four fingers along the joints (Garcilaso VII, 28), which are cut back.'),
    swell: p('Zigzag walls: swelling of a stone\'s face (m a metre of its size)', 0.055, '', 'inferred', 'marBeltran2014', ''),
  },
  terrace: {
    breast: p('Terrace walls of the hill: height of the head over the ground behind', 0.25, 'm', 'choice', null, ''),
    thick: p('Terrace walls of the hill: thickness at the head', 1.0, 'm', 'choice', null, ''),
    lean: p('Terrace walls of the hill: lean of the faces', 0.08, '', 'choice', null, ''),
    stone: p('Terrace walls of the hill: height of a course', 0.55, 'm', 'inferred', 'marBeltran2014', 'Polygonal limestone, smaller than the zigzag walls\'.'),
  },
  gate: {
    height: p('Gates: clear height', 2.5, 'm', 'inferred', 'garcilaso1609', 'Three gates are named; one stone closed each. The one rebuilt gate at the second wall stands about this high.'),
    lintel: p('Gates: height of the lintel stone, its bearing on each side', [0.75, 0.5], 'm', 'inferred', 'marBeltran2014', 'Single stones; where a gate had none in place, inferred from the others.'),
    stair: p('Gates: tread and riser of the stair behind', [0.42, 0.26], 'm', 'choice', null, 'The way behind each gate is a sunken ramp in the survey.'),
  },
  hilltop: {
    andesite: p('Hilltop buildings: albedo of the dressed andesite', [0.186, 0.185, 0.178], '', 'choice', null, 'Grey andesite of Rumiqolqa and Waqoto, its faces polished (Mar and Beltrán-Caballero); no measurement was found.'),
    plaster: p('Hilltop buildings: albedo of the clay plaster inside', [0.42, 0.33, 0.21], '', 'choice', null, 'As at Machu Picchu.'),
    tower: {
      thick: p('Towers: thickness of the outer walls', 1.4, 'm', 'inferred', 'marBeltran2014', 'Structural walls about 1.5 m.'),
      lean: p('Towers: lean of the walls\' faces', 0.04, '', 'choice', null, ''),
      parapet: p('Towers: parapet round each step', 0.7, 'm', 'choice', null, ''),
      pitch: p('Towers: pitch of the uppermost roof', 52, '°', 'choice', null, ''),
      windowsBelow: p('Towers: windows in the lowest body', false, '', 'choice', null, 'Stores with one door (Mar and Beltrán-Caballero); the windows above it.'),
    },
    window: {
      width: p('Hilltop windows: width at the sill', 0.72, 'm', 'inferred', 'sancho1534', '"Large windows that look towards the city"; the size a choice.'),
      height: p('Hilltop windows: height', 1.25, 'm', 'choice', null, ''),
      sill: p('Hilltop windows: height of the sill over the floor', 1.1, 'm', 'choice', null, ''),
    },
    hall: {
      thick: p('Halls: thickness of the walls', 0.85, 'm', 'inferred', 'marBeltran2014', 'Secondary walls about 0.8 m.'),
      door: p('Halls: doorways: width at the sill, at the lintel, height', [1.15, 0.95, 2.2], 'm', 'choice', null, 'Double jambs, as on buildings of rank.'),
      pitch: p('Halls: pitch of the thatched roofs', 48, '°', 'choice', null, 'Between Ollantaytambo\'s and Machu Picchu\'s.'),
    },
  },
  stone: p('Albedo of the limestone, dry and weathered', [0.205, 0.198, 0.178], '', 'choice', null, 'Local limestone, "blue" to Squier, dark grey to the site\'s conservators, paler where fresh; no measurement was found. In 1520 the walls were a few decades old, without the crusts of today.'),
  tone: p('Range of brightness from stone to stone', [0.8, 1.14], '', 'choice', null, ''),
  plaza: p('Packed earth of the ceremonial plaza and the courts: share of bare soil', 0.75, '', 'choice', null, ''),
  rock: p('Albedo of Suchuna\'s bare rock', [0.2, 0.192, 0.172], '', 'choice', null, 'Diorite (the site\'s master plan); no measurement was found.'),
  worn: p('Trodden ground on the esplanade and the terraces: share of bare soil', [0.35, 0.2], '', 'choice', null, 'The esplanade held assemblies and the works; grass between.'),
};

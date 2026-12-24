// The city below Saqsaywaman, seen from afar (tools/bake/parts/cusco-distant.mjs).
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_CITY = {
  title: 'The city of Cusco from afar',
  core: c('Outline of the built-up core, scene coordinates', [[-330, -330], [-60, -430], [180, -300], [420, 20], [560, 250], [660, 700], [650, 850], [520, 640], [330, 400], [100, 170], [-60, 210], [-240, 100], [-360, -80]], 'm',
    'Between the Saphi and the Tullumayu, from the foot of Saqsaywaman to their confluence at Pumaqchupan, and the houses west of Kusipata. The districts round it, which chroniclers describe apart from the city, are left out.'),
  bearing: p('Bearing of the streets, clockwise from east', 45.6, '°', 'inferred', 'osm', 'Calle Loreto (Inti K\'ijllu), whose two walls are Inca, runs from the plaza towards Qorikancha.'),
  plaza: {
    centre: p('The double plaza: its middle (Plaza de Armas), scene coordinates', [-16, 0], 'm', 'inferred', 'osm', ''),
    open: c('The double plaza: open ground from its middle, along the streets\' axis and across', [-95, 95, -85, 215], 'm', 'Haukaypata and, over the Saphi, Kusipata.'),
  },
  block: c('Blocks: along and across the streets\' axis, lane included', [48, 40], 'm'),
  lane: c('Width of the lanes between blocks', 4.5, 'm'),
  pitch: c('Pitch of the thatched roofs', 46, '°'),
  steepest: c('Steepest ground with a block on it', 0.42, ''),
  wall: c('Albedo of the walls', [0.27, 0.22, 0.165], '', 'Between dressed stone and clay plaster.'),
};

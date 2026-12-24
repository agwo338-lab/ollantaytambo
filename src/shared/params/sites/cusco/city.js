// The city below Saqsaywaman, seen from afar (tools/bake/parts/cusco-distant.mjs).
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_CITY = {
  title: 'The city of Cusco from afar',
  core: c('Outline of the built-up core, scene coordinates', [[-330, -330], [-60, -430], [180, -300], [420, 20], [560, 250], [660, 700], [650, 850], [520, 640], [330, 400], [100, 170], [-60, 210], [-240, 100], [-360, -80]], 'm',
    'Between the Saphi and the Tullumayu, from the foot of Saqsaywaman to their confluence at Pumaqchupan, and the houses west of Kusipata.'),
  bearing: p('Bearing of the streets, clockwise from east', 58.6, '°', 'inferred', 'osm', 'Calle Loreto (Inti K\'ijllu), whose two walls are Inca, runs from the plaza towards Qorikancha at an azimuth of 148.6°. The long streets lie between 142° and 152°.'),
  plaza: {
    centre: p('The double plaza: its middle (Plaza de Armas), scene coordinates', [-16, 0], 'm', 'inferred', 'osm', ''),
    open: c('The double plaza: open ground from its middle, along the streets\' axis and across', [-95, 95, -85, 215], 'm', 'Haukaypata and, over the Saphi, Kusipata.'),
  },
  block: c('Blocks: along and across the streets\' axis, lane included', [48, 40], 'm'),
  lane: c('Width of the lanes between blocks', 4.5, 'm'),
  pitch: c('Pitch of the thatched roofs', 46, '°'),
  across: c('Greatest fall of the ground under one hall', 5, 'm'),
  districts: p('Districts round the city: name, centre in scene coordinates, reach', [['Kantutpata', 150, -480, 90], ['Toqokachi', 390, -205, 120], ['Munaysenqa', 640, -40, 100], ['Rimaqpampa', 590, 440, 70], ['Pumaqchupan', 760, 960, 110], ['Qayaukachi', -290, 730, 150], ['Chakillchaka', -600, 560, 130], ['Pikchu', -860, 250, 140], ['Killipata', -650, -20, 120], ['Karmenka', -725, -470, 140], ['Wakapunku', -450, -310, 70]], 'm', 'inferred', 'garcilaso1609',
    'Garcilaso (VII, 8) lists the districts round the city in this order, beginning at Qolqampata; their places here follow today\'s names (San Blas, Limacpampa, Belén, Santa Ana) and are good to some hundreds of metres. Their reach is a choice.'),
  scatter: c('Districts: distance between households', 33, 'm'),
  steepest: c('Steepest ground with a block on it', 0.42, ''),
  wall: c('Albedo of the walls', [0.27, 0.22, 0.165], '', 'Between dressed stone and clay plaster.'),
};

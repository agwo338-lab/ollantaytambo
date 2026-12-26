// What stood out of doors in the courts, streets and plazas of Cusco on a
// morning of the maize harvest (tools/bake/parts/cusco-life.mjs, kits in
// tools/bake/life/trade.mjs).
// Research: research/cusco/2026-12-25-daily-life-in-the-streets.md.
import { p } from '../../schema.js';

const c = (label, value, unit, note = '') => p(label, value, unit, 'choice', null, note);

export const CU_LIFE = {
  title: 'Signs of daily life: Cusco',
  doors: c('Share of house doors with something set down beside them', 0.55, '', 'Firewood, dried dung, jars, a broom, a grinding stone, sacks, or the cane hurdle that closed the house at night (Cobo, Bk. 14 ch. 3).'),
  clear: c('Way kept free from a court\'s gate to each of its doors: half its width', 0.85, 'm'),
  courts: c('Ground of a court to each piece of work set out in it', 34, 'm²', 'At least three pieces, at most eleven.'),
  maize: p('Share of household courts with maize heaped, shelled or drying', 0.7, '', 'inferred', 'guamanPoma1615', 'In May the maize was heaped, cleaned and shelled, and the seed set apart (p. 1143); brought from the fields to the houses (Cobo, Bk. 13). The share is a choice.'),
  trees: c('Share of courts with a shrub or small tree', 0.22, ''),
  tufts: c('Tufts of grass at the foot of a court\'s walls', [2, 7], 'count'),
  market: {
    pitches: c('Market in Kusipata: rows, pitches in a row', [8, 19], 'count', 'Pachacuti set up a market in the square, "Cuxipata Cato" (Betanzos, Pt. 1 ch. XXI); its size is not known, and modern scholars doubt that markets mattered much in the Inca heartland.'),
    apart: c('Market in Kusipata: from pitch to pitch, from row to row', [2.5, 4.3], 'm'),
    open: c('Share of pitches in use', 0.82, ''),
  },
  kings: {
    places: p('Places of the dead kings in Haukaypata', 10, 'count', 'inferred', 'pizarro1571', 'The dead were brought out each day and seated in a row by age, before each a fire of dry wood cut to one length and large jars of maize beer (ch. 15, seen in 1533). Ten rulers were counted before Huayna Capac, who was alive in 1520.'),
    apart: c('Places of the dead kings: from one to the next', 4.2, 'm'),
  },
  streets: c('Loads or jars set down by a gate: share of the gates', 0.45, '', 'The streets were kept clean by labourers from the provinces (Cieza, ch. XCIII), so nothing else lies in them.'),
};

// The people of the town on the morning of 11 June 1536: how tall, how
// dressed, how many and doing what. Body sizes are measured on Inca-period
// skeletons; garments follow Cobo's measurements and Rowe; who is present
// and what they do follows the accounts of the siege of Cuzco and Guaman
// Poma's drawings, and is a choice where no count exists. Colours are
// reflectances, linear RGB; no measured reflectance for skin or Andean
// cloth was found, so all are choices.
import { p } from './schema.js';

export const PEOPLE = {
  title: 'People',
  stature: {
    man: p('Adult man, stature (mean, spread)', [1.57, 0.05], 'm', 'measured', 'verano2003',
      'Machu Picchu burials, n = 8, range 1.48–1.68 m (Genovés formula). Modern Cuzco Quechua men 1.588 m (Stinson 1990, in Verano table 4). Spread a choice.'),
    woman: p('Adult woman, stature (mean, spread)', [1.483, 0.045], 'm', 'measured', 'verano2003',
      'Machu Picchu burials, n = 10, range 1.38–1.56 m. Modern Cuzco Quechua women 1.463 m.'),
    child: p('Children shown, stature range', [0.8, 1.35], 'm', 'choice', null, 'Ages about 2 to 12; Guaman Poma\'s age classes, no size source.'),
  },
  annularHead: p('Share of adults with a bound (annular) head shape', 0.2, '', 'inferred', 'verano2003',
    '23.3% annular and 21.7% occipital flattening among 60 Machu Picchu crania, read by Verano as the mixed origins of estate retainers (mitmaq, yanakuna). Ollantaytambo\'s share is unknown.'),
  tunic: p('Man\'s tunic (uncu), width and drop', [0.73, 0.83], 'm', 'sourced', 'cobo1895',
    'Cobo Bk. 14 ch. 2: woven 3½ palmos wide and two varas long, folded, sleeveless, reaching to three or four fingers above the knee. Met tunics are 0.73–0.87 m wide.'),
  cloak: p('Man\'s cloak (yacolla), length and width', [1.88, 1.46], 'm', 'sourced', 'cobo1895',
    'Cobo Bk. 14 ch. 2: 2¼ by 1¾ varas, knotted on the left shoulder; Rowe (1946, p. 234) about 1.9 × 1.5 m. Worn at 09:00 in June, when mornings are cold.'),
  shawlOff: p('Share of working women without the shawl (lliclla)', 0.85, '', 'inferred', 'cobo1895',
    'Cobo Bk. 14 ch. 2: women take the lliclla off to work and at home; worn in the street and when travelling.'),
  llautu: p('Headband (llautu) width', [0.05, 0.08], 'm', 'inferred', 'cobo1895',
    'Cobo: braid wound to the width of a hand; Rowe: 5–6 cm. Mitmaq groups kept their own headdress (Rowe 1946, p. 269).'),
  belt: p('Woman\'s belt (chumpi) width', 0.12, 'm', 'choice', 'cobo1895', 'Cobo: a broad, thick, patterned sash wound many times round the waist; width a choice.'),
  weapons: {
    champi: p('Star-headed mace (champi), shaft length', 1.0, 'm', 'sourced', 'rowe1946',
      'Rowe 1946, p. 275: about 1 m; Cobo Bk. 14 ch. 9: from cane length to lance length; copper head with six points.'),
    shield: p('Small round back shield, diameter', 0.4, 'm', 'choice', 'cobo1895', 'Cobo Bk. 14 ch. 9: small round rodelas of palm slats and cotton worn on the back; size a choice.'),
    armed: p('Armed men in the town', [2, 4], 'count', 'choice', 'pizarro1571',
      'No standing garrison: the adult men were levied to Cuzco (Titu Cusi; Pizarro p. 141). A few sentries and runners. Quilted cotton, sling, mace and round shield after Cobo Bk. 14 ch. 9 and Guaman Poma p. 196.'),
  },
  density: {
    court: p('People in a kancha court at 09:00', [4, 9], 'count', 'choice', null,
      'About 26 residents per kancha (Protzen\'s ~1,000 over about 38 kanchas), fewer with the men away; most adults working in the court in the morning.'),
    street: p('People per 100 m of street', [4, 8], 'count', 'choice', null, 'Streets between blank walls are thoroughfares: people carrying, spinning as they walk, herding.'),
    plaza: p('People in the plaza at 09:00', [15, 30], 'count', 'choice', null, 'Not a market: a few groups talking or seated, a halted llama train and its drivers, one or two officials.'),
  },
  present: p('Shares of the people present: children, women, men, elderly, officials, armed', [0.35, 0.3, 0.15, 0.12, 0.05, 0.03], '', 'choice', 'tituCusi1570',
    'The adult men mostly with the army at Cuzco or Calca (Titu Cusi; Relación del sitio; Pizarro p. 141). Guaman Poma\'s census age classes (pp. 195–236). No count exists for the town.'),
  manco: p('Probability that Manco Inca was in the town on 11 June', 0.25, '', 'inferred', 'tituCusi1570',
    'Titu Cusi and the Relación del sitio place him at Calca through the first siege; Pizarro has the court at Tambo only from about September. The model shows the town without him, and nothing of the fortress works, levy or prisoners of the following months.'),
  skin: p('Skin albedo', [0.26, 0.115, 0.055], 'linear RGB', 'choice', null, 'Sun-weathered; no measured reflectance used.'),
  hair: p('Hair albedo', [0.013, 0.009, 0.008], 'linear RGB', 'choice'),
  hairGrey: p('Hair albedo, grey (four old people in five)', [0.25, 0.24, 0.22], 'linear RGB', 'choice', null, 'Grey, not cream: white hair under the baked light read as blond.'),
  cloth: {
    undyed: p('Cloth: undyed camelid wool, cream, fawn, brown, dark brown',
      [[0.61, 0.515, 0.352], [0.392, 0.216, 0.093], [0.156, 0.076, 0.034], [0.038, 0.023, 0.016]], 'linear RGB', 'choice', 'rowe1946',
      'Rowe (1946, p. 242): ordinary cloth mostly undyed, in the natural colours of the wool, sometimes warp-striped.'),
    dyed: p('Cloth: dyed red, madder orange, yellow, blue, green-grey',
      [[0.25, 0.02, 0.025], [0.32, 0.06, 0.025], [0.45, 0.25, 0.03], [0.035, 0.05, 0.10], [0.053, 0.08, 0.045]], 'linear RGB', 'choice', null,
      'Belts, bands, head cloths, shawl stripes and the cloth of officials; colours from museum textiles, uncalibrated; indigo darkened from screen blue.'),
    dyedShare: p("Share of women's shawls dyed in the ground", 0.15, '', 'choice', 'rowe1946',
      'Commoner tunics and dresses are always undyed; dye goes to bands, belts, head cloths and stripes. Earlier 0.25 of whole garments, which read as blocks of colour.'),
    groundChroma: p('Chroma kept by a whole dyed garment', 0.6, '', 'choice', null, 'Officials\' tunics and dyed shawls, muted towards grey: mordanted wool after wear, not fresh museum colour.'),
  },
};

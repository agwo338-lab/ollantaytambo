// Animals of the town: llamas and alpacas, guinea pigs, dogs and ducks.
// Sizes come from measured modern herds, standing in for Inca-period
// animals whose sizes are not published; where they are kept and in what
// colours follows Cobo, Garcilaso and Rowe, and the counts are choices.
// Colours are reflectances, linear RGB, all choices.
import { p } from './schema.js';

export const ANIMALS = {
  title: 'Animals',
  llama: {
    withers: p('Llama height at the withers', [1.0, 1.2], 'm', 'measured', 'condor2022',
      'K\'ara llamas of Huancavelica 1.00 m; the large Marcapomacocha type 1.23 m (Cano et al. 2012). Cobo: "vara y media" (1.25 m).'),
    body: p('Llama trunk length', [0.98, 1.19], 'm', 'measured', 'cano2012', 'Point of shoulder to point of buttock; Huancavelica 0.98 m (Condor et al. 2022), Marcapomacocha 1.185 m.'),
    neck: p('Llama neck length', 0.7, 'm', 'measured', 'cano2012', '0.706 ± 0.048 m (Marcapomacocha); 0.703 m (Huancavelica).'),
    face: p('Llama face, ear and tail length', [0.26, 0.196, 0.3], 'm', 'measured', 'cano2012', 'Face 26.2 cm, ears 19.6 cm, tail 29.7 cm. Cobo: tail a palmo long, carried up.'),
    elbow: p('Llama elbow height', 0.65, 'm', 'inferred', 'butkiewicz2023', 'From the alpaca ratio of foreleg to withers height (0.58–0.63); no llama limb measurement found.'),
    colourShares: p('Llama coats: white, fawn, dark brown, black, piebald', [0.3, 0.2, 0.15, 0.1, 0.25], '', 'choice', 'cobo1895',
      'Cobo Bk. 9 ch. 57: brown, black, white and patched; Garcilaso: all colours. No census exists.'),
    albedo: p('Llama coat albedo: white, fawn, dark brown, black', [[0.515, 0.468, 0.392], [0.305, 0.15, 0.065], [0.076, 0.037, 0.021], [0.019, 0.014, 0.013]], 'linear RGB', 'choice', null,
      'Dust-dulled; no fibre reflectance measured.'),
    load: p('Llama load: a pair of sacks, one each side', 30, 'kg', 'sourced', 'garcilaso1609',
      'Garcilaso Bk. VIII ch. XVI: no saddle, sacks sewn in pairs and kept clear of the spine, 3–4 arrobas; Rowe (1946, p. 239) up to 45 kg in woollen saddle bags.'),
    tassels: p('Share of llamas with wool ear tassels', 0.6, '', 'inferred', 'rowe1946',
      'Rowe 1946, p. 239: the lead llama wears ear tassels; modern ownership marks (Tschopik, Mishkin). Bells, probably colonial, are left out.'),
    train: p('Llamas in a train, and drivers', [8, 14, 2], 'count', 'choice', 'cobo1895',
      'Cobo and Rowe give 8 drivers to 100 animals, Garcilaso one to 25. A small train halted in the plaza.'),
  },
  alpaca: {
    withers: p('Alpaca height at the withers', 0.9, 'm', 'measured', 'butkiewicz2023', 'Huacaya alpacas, 0.87–0.92 m. Cobo: smaller than the llama, woolly over the face and neck, never loaded.'),
  },
  herd: p('Llamas and alpacas in the herding pairs on the streets', [2, 4], 'count', 'choice', 'guamanPoma1615',
    'Guaman Poma p. 227: a girl of twelve driving two llamas, spinning as she walks. Commoners were limited to ten head (Cobo Bk. 12 ch. 35); no source puts a herd inside a kancha.'),
  cuy: {
    length: p('Guinea pig (cuy) length', [0.2, 0.25], 'm', 'inferred', 'cobo1895', 'Cobo Bk. 9 ch. 46: "a little larger than a rat"; modern native animals 20–25 cm.'),
    perHouse: p('Guinea pigs on a house floor', [5, 15], 'count', 'inferred', 'rofes2000',
      'Modern counts of 5–15 per house (Gilmore 1948; Gade 1967, via Rofes 2000). Cobo: kept inside the houses and rooms; Rowe (1946, p. 219): swarms in the kitchens.'),
    albedo: p('Guinea pig coats: brown, cream, white, grey, orange', [[0.188, 0.089, 0.04], [0.61, 0.485, 0.305], [0.68, 0.631, 0.546], [0.171, 0.156, 0.141], [0.402, 0.127, 0.032]], 'linear RGB', 'choice', 'cobo1895',
      'Cobo: white, black, brown, ash, red and patched; the El Yaral guinea pigs brown, beige, orange, grey, cream and white (Rofes 2000).'),
  },
  dog: {
    withers: p('Dog height at the withers', [0.38, 0.48], 'm', 'inferred', 'rowe1946',
      'Rowe 1946, p. 219 (after Guaman Poma): medium size, pointed face, short legs, thick body, tail curled over the back, short hair. Size from the medium Peruvian hairless dog.'),
    perCourt: p('Dogs per kancha court; in the streets', [0, 2, 4], 'count', 'choice', 'cobo1895', 'Cobo Bk. 10 ch. 9: every household kept dogs.'),
    albedo: p('Dog coats: tan, black, white', [[0.305, 0.162, 0.072], [0.021, 0.016, 0.014], [0.578, 0.527, 0.456]], 'linear RGB', 'choice'),
  },
  duck: {
    length: p('Domestic duck (ñuñuma) length', [0.65, 0.8], 'm', 'inferred', 'garcilaso1609',
      'Garcilaso Bk. VIII ch. XIX: the only domestic fowl, smaller than a Spanish goose; read as the Muscovy duck, males 0.76–0.84 m, females 0.71–0.76 m.'),
    perCourt: p('Ducks per kancha court', [0, 4], 'count', 'choice', 'garcilaso1609', 'The research note proposes 0–6; fewer in a dry court.'),
  },
};

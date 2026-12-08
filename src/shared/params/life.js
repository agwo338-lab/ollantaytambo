// Articles of daily life placed in the kanchas: what they are, how large,
// and how often. Where the evidence runs out the values are labelled
// `choice`; forms and sizes of objects come from museum pieces and from
// colonial descriptions of Andean houses (`inferred`, as comparative
// evidence for this town). Colours are reflectances, linear RGB.
import { p } from './schema.js';

export const LIFE = {
  title: 'Daily life',
  hearth: {
    size: p('Hearth (clay stove) length, width, height', [0.5, 0.38, 0.21], 'm', 'inferred', 'cobo1895',
      'Cobo, Bk. 14 ch. 4: in every house, behind the door, a closed clay stove no higher than a palmo (about 0.21 m), with a small mouth to feed the fire and two or three round holes on top for the pots; Rowe (1946, p. 223) agrees. No source gives the plan; sized for two pots of the widths Bingham (1915) measured (choice).'),
    holes: p('Pot holes on the stove top', [2, 3], 'count', 'sourced', 'cobo1895', 'Cobo, Bk. 14 ch. 4; Rowe 1946, p. 223.'),
    clay: p('Hearth clay albedo', [0.2, 0.12, 0.075], 'linear RGB', 'choice', null, 'Local clay, fired by use; soot round the holes.'),
    soot: p('Soot albedo', [0.035, 0.03, 0.026], 'linear RGB', 'choice'),
  },
  urpu: {
    medium: p('Aryballos (urpu), medium, height', [0.22, 0.33], 'm', 'inferred', 'pennMuseum',
      'Penn 31016: 32.5 cm high, 27.5 cm across; Met 310520: 21.9 cm; Met 309389: 29.2 cm.'),
    large: p('Aryballos (urpu), large, height', 0.7, 'm', 'inferred', 'metCollection',
      'Storage and brewing jars of 0.76–0.91 m are recorded in museum collections (Denver, Hearst; read in secondary summaries). Cobo gives jars of several arrobas for chicha (via Bray 2003, p. 98).'),
    widthRatio: p('Aryballos width to height', 0.85, '', 'inferred', 'pennMuseum', 'Penn 31016: 27.5 / 32.5 cm.'),
    colours: p('Aryballos slip colours (orange-buff body, cream panel, maroon bands, black lines)',
      [[0.4, 0.17, 0.08], [0.55, 0.45, 0.32], [0.16, 0.04, 0.03], [0.03, 0.025, 0.02]], 'linear RGB', 'choice', 'metCollection',
      'From photographs of Met 310520 (uncalibrated): cream bands, orange-buff body, maroon stripes, black hatching, dark red neck.'),
  },
  olla: {
    height: p('Cooking pot (olla) height', [0.14, 0.23], 'm', 'inferred', 'bingham1915',
      'Bingham 1915: beaker-shaped ollas from Machu Picchu 9–43 cm high and 10–29 cm wide, figured examples 23 × 16 cm ("very much fire-blackened") and 11 × 15.5 cm; Penn 62883 and 31972, 14 and 19 cm, with strap handles. Rowe (1946): cooking pots usually had covers.'),
    colour: p('Cooking pot albedo', [0.22, 0.13, 0.08], 'linear RGB', 'choice', null, 'Plain brown ware, blackened below by the fire.'),
  },
  kero: p('Wooden cup (kero) height', 0.15, 'm', 'inferred', 'metCollection', 'Met 319487: 11.7 cm, 313267: 15.6 cm; rim about as wide as the height. Drunk from in pairs (Betanzos, via Bray 2003).'),
  plate: p('Handled plate height and width', [0.035, 0.16], 'm', 'inferred', 'bingham1915',
      'Bingham 1915, type 11: 2.75–4 cm high, 13–16.5 cm wide, with a bird, llama or human head handle, "very common" at Machu Picchu. Penn 31113 and 31091 (15.7, 17.2 cm wide) are deeper coastal pieces.'),
  batan: {
    size: p('Grinding slab (callacha) length, width, thickness', [0.58, 0.4, 0.14], 'm', 'choice', 'cobo1895',
      'Cobo, Bk. 14 ch. 4: flat, broad slabs (maray, the lower stone callacha) kept in the houses; Rowe (1946, p. 221) puts the grinding face about 0.2 m above the floor. No measured Inca slab found; sized to the rocker.'),
    rocker: p('Half-moon rocker length, height, thickness', [0.42, 0.21, 0.06], 'm', 'sourced', 'cobo1895',
      'Cobo, Bk. 14 ch. 4: a half-moon stone two palmos long, one wide, three or four fingers thick, held by its corners and rocked; Rowe (1946, p. 221): 30–80 cm long, 20–40 cm high, about 4 cm thick, straight top, curved grinding edge.'),
    albedo: p('Grinding stone albedo', [0.11, 0.1, 0.09], 'linear RGB', 'choice', null, 'Grey river stone, lighter where polished.'),
  },
  maize: {
    perKancha: p('Mats of maize cobs drying per courtyard', [0, 3], 'count', 'choice', 'guamanPoma1615',
      "Guaman Poma's May page shows the maize harvest (aymoray); Cobo says maize was used once dried (via Bray 2003, p. 97). Drying on mats in the courtyard is ethnographic practice, a choice here."),
    mat: p('Reed mat size', [1.0, 1.8], 'm', 'choice'),
    cob: p('Dried cob length, diameter', [0.17, 0.045], 'm', 'choice'),
    colours: p('Maize colours (yellow, white, red, purple-black) and their shares',
      [[0.5, 0.32, 0.05, 0.45], [0.52, 0.47, 0.34, 0.35], [0.3, 0.06, 0.04, 0.12], [0.06, 0.025, 0.045, 0.08]], 'linear RGB, share', 'choice', null,
      'Cuzco maize races include white, yellow and red-purple kinds; shares a choice.'),
    stalks: p('Bundles of maize stalks leaning on walls per courtyard', [1, 4], 'count', 'choice', null, 'Stalks (chala) kept for fuel and fodder.'),
    straw: p('Dry stalk and reed albedo', [0.3, 0.24, 0.13], 'linear RGB', 'choice'),
  },
  bin: {
    size: p('Clay grain bin (pirua) height, base and top diameter', [1.0, 0.8, 0.6], 'm', 'inferred', 'garcilaso1609',
      'Garcilaso: the household bins, called pirua, were of trodden clay with much straw (Bk. V, ch. V); Cobo (Bk. 14 ch. 4): small bins outside the house; Rowe (1946, p. 220): a bin of cornstalks and mud. Size a choice.'),
    perKancha: p('Grain bins per courtyard', [0, 2], 'count', 'choice'),
    albedo: p('Clay-and-straw albedo', [0.2, 0.16, 0.115], 'linear RGB', 'choice'),
  },
  loom: {
    perKancha: p('Staked ground looms set up per courtyard', [0, 1], 'count', 'choice', 'cobo1895',
      'Cobo, Bk. 14 ch. 11: the common loom was two beams held by four stakes driven into the ground, set up outside the doors or in the patios while weaving. Protzen finds no evidence that the stone rings served looms (ch. 2), and none are hung from them here.'),
    beam: p('Loom beam length', 1.5, 'm', 'sourced', 'cobo1895', 'Cobo: beams as thick as an arm and three or four codos long (about 1.25–1.7 m).'),
    stake: p('Loom stake height', 0.21, 'm', 'sourced', 'cobo1895', 'Cobo: stakes a palmo long; the web a palmo off the ground.'),
    warp: p('Warp length between the beams', 1.9, 'm', 'choice', 'cobo1895', "Long enough for Cobo's tunic web of two varas (1.67 m)."),
    width: p('Web width', 0.73, 'm', 'sourced', 'cobo1895',
      'Cobo, Bk. 14 ch. 2: the tunic woven in one piece three and a half palmos wide; Met tunics 0.74–0.77 m.'),
    colours: p('Cloth colours (undyed cream, fawn, brown; red and golden yellow bands)',
      [[0.5, 0.44, 0.34], [0.32, 0.24, 0.16], [0.12, 0.08, 0.055], [0.33, 0.045, 0.05], [0.42, 0.28, 0.07]], 'linear RGB', 'choice', 'metCollection',
      'Commoner cloth was mostly undyed camelid fibre with narrow dyed bands; red and yellow after Met 308120.'),
  },
  niche: {
    fill: p('Niches holding something', 0.4, 'fraction', 'choice', 'cobo1895',
      'Cobo: no chests or cupboards; clothing and goods were kept in jars. What stood in the niches is not recorded; folded cloth, small jars, gourds and cups are a choice.'),
    gourd: p('Gourd bowl (mate) diameter', 0.16, 'm', 'choice', 'rowe1946', 'Rowe (1946) lists gourd containers among household vessels; size a choice.'),
  },
  potato: {
    perKancha: p('Potato heaps per courtyard', [0, 2], 'count', 'choice', 'cobo1895',
      'Cobo: potatoes are harvested in May and June and spread on the ground; whether chuño was made at 2,790 m is open (M13), so fresh heaps only.'),
    tuber: p('Potato tuber length', [0.05, 0.08], 'm', 'sourced', 'cobo1895', 'Cobo: commonly the size of a hen\'s egg.'),
    colours: p('Potato skin colours (white, yellow, purple, red) and shares',
      [[0.3, 0.24, 0.15, 0.35], [0.36, 0.28, 0.12, 0.3], [0.1, 0.045, 0.07, 0.2], [0.26, 0.08, 0.07, 0.15]], 'linear RGB, share', 'choice', 'cobo1895',
      'Cobo names white, yellow, purple and red potatoes; reflectances and shares a choice, dulled by soil.'),
  },
  mamasara: p('Small bin (pirua) of the Mamasara: width, depth, height', [0.45, 0.35, 0.35], 'm', 'inferred', 'cobo1895',
    'Cobo, Bk. 13 ch. 27: in the month of the maize harvest each household put the best maize of its field, wrapped in its finest cloths, in a small bin called pirua and venerated it as the mother of maize. Size a choice.'),
  house: {
    bedding: p('Sleeping blanket (chusi) on a mat, folded by day: blanket size', [2.0, 1.5], 'm', 'inferred', 'cobo1895',
      'Cobo, Bk. 14 ch. 4, and Rowe (1946, p. 224): the household slept on the floor under one thick wool chusi, half under and half over, on straw or a mat; no bed frames. Size a choice near the mantle Cobo gives (1.88 × 1.46 m).'),
    hurdle: p('Doorways with a cane hurdle leaning beside them', 0.35, 'fraction', 'inferred', 'cobo1895',
      'Cobo, Bk. 14 ch. 3: doorways were closed with cane or wicker hurdles (cañizos o zarzos) propped with stones; Rowe (1946) gives a hanging held by a stone. By day the hurdle stands aside (choice).'),
    sacks: p('Sacks and bundles per house', [0, 3], 'count', 'choice'),
    jar: p('Houses with a jar beside the hearth', 0.6, 'fraction', 'choice'),
  },
};

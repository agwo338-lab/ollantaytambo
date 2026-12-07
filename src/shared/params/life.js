// Articles of daily life placed in the kanchas: what they are, how large,
// and how often. Where the evidence runs out the values are labelled
// `choice`; forms and sizes of objects come from museum pieces and from
// colonial descriptions of Andean houses (`inferred`, as comparative
// evidence for this town). Colours are reflectances, linear RGB.
import { p } from './schema.js';

export const LIFE = {
  title: 'Daily life',
  hearth: {
    size: p('Hearth (clay stove) length, width, height', [0.55, 0.45, 0.22], 'm', 'inferred', 'cobo1653',
      'Cobo: each house had behind the door a small clay stove no taller than a palm, closed but for a mouth to feed the fire, with two or three holes on top for the pots (Bk. 14, ch. 4, via Bray 2003, p. 103). Plan size a choice for two pots.'),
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
    height: p('Footed cooking pot (olla) height', [0.14, 0.19], 'm', 'inferred', 'pennMuseum',
      'Penn 62883: 14.0 cm; 31972: 19.0 cm; wall 0.45–0.82 cm, one or two horizontal strap handles, fire-clouded.'),
    colour: p('Cooking pot albedo', [0.22, 0.13, 0.08], 'linear RGB', 'choice', null, 'Plain brown ware, blackened below by the fire.'),
  },
  kero: p('Wooden cup (kero) height', 0.15, 'm', 'inferred', 'metCollection', 'Met 319487: 11.7 cm, 313267: 15.6 cm; rim about as wide as the height. Drunk from in pairs (Betanzos, via Bray 2003).'),
  plate: p('Shallow plate diameter', 0.16, 'm', 'inferred', 'pennMuseum', 'Penn 31113: 15.7 cm, 31091: 17.2 cm; bird-head handle (not modelled).'),
  batan: {
    size: p('Grinding stone (batán) length, width, thickness', [0.5, 0.35, 0.12], 'm', 'choice', null,
      'No measured Andean example found; the pair of a flat lower stone and a rocking upper stone (uña) is the Andean form. Cobo places the grinding tools in the house (via Bray 2003, p. 103).'),
    rocker: p('Rocker (uña) length, width', [0.28, 0.1], 'm', 'choice'),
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
      'Garcilaso: the household bins, called pirua, were of trodden clay with much straw (Bk. V, ch. V); Cobo: small bins outside the house. Size a choice.'),
    perKancha: p('Grain bins per courtyard', [0, 2], 'count', 'choice'),
    albedo: p('Clay-and-straw albedo', [0.2, 0.16, 0.115], 'linear RGB', 'choice'),
  },
  loom: {
    fraction: p('Stone rings with a backstrap loom tied to them', 0.2, 'fraction', 'choice', 'protzen2014',
      'Núñez del Prado and Gibaja hold that the rings served to tie looms; Protzen finds no archaeological evidence for any one use (ch. 2). The loom is left as if its weaver had just stepped away.'),
    width: p('Cloth panel width on the loom', 0.4, 'm', 'inferred', 'metCollection', 'Inca tunics of 73–77 cm are two panels sewn together (Met 751901, 319574).'),
    colours: p('Cloth colours (undyed cream, fawn, brown; red and golden yellow bands)',
      [[0.5, 0.44, 0.34], [0.32, 0.24, 0.16], [0.12, 0.08, 0.055], [0.33, 0.045, 0.05], [0.42, 0.28, 0.07]], 'linear RGB', 'choice', 'metCollection',
      'Commoner cloth was mostly undyed camelid fibre with narrow dyed bands; red and yellow after Met 308120.'),
  },
  house: {
    bedding: p('Houses with a sleeping mat and blankets along the back wall', 0.7, 'fraction', 'inferred', null,
      'Sleeping on the floor on mats and hides under camelid blankets, with no bed frames (Rowe 1946, via Protzen ch. 2: no furniture).'),
    sacks: p('Sacks and bundles per house', [0, 3], 'count', 'choice'),
    jar: p('Houses with a jar beside the hearth', 0.6, 'fraction', 'choice'),
  },
};

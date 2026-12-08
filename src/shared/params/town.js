// The Inca town: street grid, kancha buildings, the plaza halls, surfaces.
import { p } from './schema.js';

export const TOWN = {
  title: 'Town',
  streetWidth: p('Street width', 1.8, 'm', 'sourced', 'protzen2014', 'Measurement by Gibaja, reported by Protzen.'),
  roofPitch: p('Roof pitch', 57.5, '°', 'sourced', 'protzen2014',
    'Protzen gives 55–58° as the approximate pitch of gables in the kancha (ch. 2, on K7W) and 60 ± 3° for standing gables in general (ch. 13, "Los techos", Fig. 13.14); 57.5° lies in both ranges. His Manyaraki hall figures (ridge about 10 m over an 11.10 m span) imply about 61°.'),
  perimeter: {
    thickness: p('Compound wall thickness', 1.0, 'm', 'sourced', 'protzen2014',
      'Protzen gives 95–100 cm for the kancha perimeter walls in the south of the town (ch. 12).'),
    height: p('Compound wall height', 3.0, 'm', 'choice'),
  },
  party: p('Party wall thickness', 1.0, 'm', 'inferred', 'protzen2014', 'Taken as equal to the compound walls.'),
  inner: p('Building front and end wall thickness', 0.8, 'm', 'sourced', 'protzen2014',
    'Mortared fieldstone walls are 65–90 cm thick, most about 80 cm; walls carrying an upper floor 1 m or more (Protzen ch. 12).'),
  foundation: p('Foundation trench depth', 0.4, 'm', 'sourced', 'protzen2014',
    'Trenches of 30–50 cm on unstable ground, the footing 8–15 cm wider than the wall on each face; on bedrock, a level seat cut in the rock (Protzen ch. 13).'),
  court: p('Open corner between buildings', 1.5, 'm', 'choice'),
  platform: {
    apron: p('Level apron before a building\'s doorways', 1.5, 'm', 'choice', 'protzen2014',
      'Each building stands on a level platform at its floor, with an apron of the same level before its doors; the court keeps the gentle fall of the artificial terrace the town stands on (Protzen ch. 1) between them. Inca builders cut level seats for walls and stepped buildings with the slope (ch. 3, 4, 13); how the kancha courts of Ollantaytambo met their buildings is not recorded.'),
    blend: p('Distance over which a platform meets the court\'s natural fall', 2.0, 'm', 'choice'),
  },
  // The levels of the esplanade (research/2026-12-08-esplanade-levels.md):
  // the 30 m elevation model smears the Patakancha's bank into the western
  // block column (12–13 % across the streets); Protzen calls the site
  // "casi plano" and has terraces falling from Pata Calle to the river.
  esplanade: {
    pataBelowChaupi: p('Pata Calle below Chaupi Calle, at the north and the south end of the grid', [1.0, 1.5], 'm', 'inferred', 'valer2024',
      'Valer reads Chaupi Calle as the crown, its water running to the Pata and Horno Calle channels ("lomo de pescado", p. 135); at her 3 % carriageway fall that is about 1.4 m over the 45 m column. The steeper Pata Calle channel (5 % against 3 %) would allow up to 3 m at the south end; the Chachacomayoq drain, said to run east, argues against. Between the two, rising southward.'),
    wallHeight: p('Height of each retaining wall west of Pata Calle, at most', 2.7, 'm', 'choice', 'valer2024',
      'Valer records "un muro de contención al extremo oeste de la calle" (p. 176) without a height; 2.7 m lies between the Laris Calle wall (2.46–2.60 m, p. 129) and the Maskabamba terrace walls (2.90 m). The drop to the river flat beside the town is taken in steps of at most this height.'),
    tread: p('Spacing of the retaining walls (tread of the terraces below Pata Calle)', 5, 'm', 'choice', 'protzen2014',
      'Terraces descend from Pata Calle to the river (ch. 2); their widths are not recorded.'),
    wallTop: p('Top width of the retaining walls', 1.0, 'm', 'choice', 'protzen2014', 'Mortared fieldstone walls are 65–90 cm thick (ch. 12); a retaining wall is set a little wider.'),
  },
  eave: p('Eave height, single-storey buildings', 3.0, 'm', 'choice'),
  eaveC: p('Eave height, two-storey house C', 4.6, 'm', 'choice'),
  spanA: p('Clear span, hall A', 4.0, 'm', 'choice'),
  spanB: p('Clear span, houses B and D', 6.4, 'm', 'sourced', 'protzen2014',
    'Building B of kancha K6E, measured on the plan of Fig. 2.21 (4 m scale bar); Protzen gives "at most almost 6.5 m" for these buildings (ch. 13).'),
  spanC: p('Clear span per side, house C', 4.0, 'm', 'choice'),
  maxLength: p('Greatest building length in a kancha', 16, 'm', 'choice'),
  batter: {
    outer: p('Wall batter, outer face', 4, '°', 'sourced', 'protzen2014',
      'Enclosing walls lean towards the building\'s interior by 2–6°, most by 4°, and are thinner at the top than at the base (ch. 12).'),
    inner: p('Wall batter, inner face', 0, '°', 'choice', null,
      'Protzen gives the walls as thinner at the top but no angle for the inner face; it is taken as vertical.'),
  },
  niche: {
    height: p('Niche height', 0.9, 'm', 'sourced', 'protzen2014', 'Typical kancha niche (ch. 13, Fig. 13.5).'),
    width: p('Niche width at the base', 0.5, 'm', 'sourced', 'protzen2014', 'Ch. 13, Fig. 13.5.'),
    topWidth: p('Niche width under the lintel', 0.4, 'm', 'sourced', 'protzen2014', 'Ch. 13, Fig. 13.5.'),
    depth: p('Niche depth', 0.35, 'm', 'sourced', 'protzen2014', 'Ch. 13.'),
    sill: p('Niche sill height', 1.35, 'm', 'sourced', 'protzen2014',
      'Sills at 1.2–1.5 m (ch. 13); about 1.5 m in the interior elevations of Building B, K6E (Fig. 2.21).'),
  },
  vent: p('Square vent under the eaves', 0.3, 'm', 'sourced', 'protzen2014',
    'Three vents of about 30 cm, directly under the eaves at the centre of the front wall of buildings B and D, repeated in the back wall (ch. 2, Figs. 2.19, 2.22).'),
  gableWindow: {
    width: p('Gable window width', 0.4, 'm', 'inferred', 'protzen2014',
      'A high window just under the apex of the gables of buildings B, C and D (ch. 2); size estimated against the wall courses in the photograph of Fig. 2.20.'),
    height: p('Gable window height', 0.7, 'm', 'inferred', 'protzen2014', 'As the width.'),
  },
  peg: {
    diameter: p('Stone peg diameter', 0.15, 'm', 'sourced', 'protzen2014',
      'Cylindrical pegs of 15 cm between the niches of house C (ch. 2); 12 cm on the gables of the storehouses (ch. 13).'),
    projection: p('Stone peg projection', 0.2, 'm', 'sourced', 'protzen2014', 'Gable pegs project almost 20 cm (ch. 13).'),
    gableSpacing: p('Spacing of pegs along the gables', 0.65, 'm', 'sourced', 'protzen2014',
      'Storehouse gables (ch. 13); kancha gables also carried pegs along the eaves (ch. 2, building D of K7E).'),
  },
  ring: p('Height of the stone rings (argollas)', 1.9, 'm', 'sourced', 'protzen2014',
    'Rings stand 1.8–2 m above the ground: one on the pier of hall A, one at the centre of B and D, two between the doors of house C (ch. 2, Fig. 2.26).'),
  gate: {
    width: p('Gate width at the threshold', 1.6, 'm', 'choice'),
    topWidth: p('Gate width under the lintel', 1.35, 'm', 'choice'),
    height: p('Gate height', 2.6, 'm', 'choice'),
    sill: p('Gate sill above the street outside it; hall A behind the gate takes this floor', 0.1, 'm', 'choice', 'protzen2014',
      'No sill or court level is recorded for the kanchas (C1). Stone thresholds are known in the town (Chaupi Calle, Fig. 2.11) and at Q\'ellu Raqay (Fig. 4.13). The hall\'s floor follows the street at its gate; the court beyond keeps its own fall, blended to the hall.'),
    directBelow: p('Narrowest court opening of hall A; below it there is no hall and the gate opens straight into the court', 1.0, 'm', 'inferred', 'gasparini1980',
      'In the south of Ollantaytambo the gate leads into hall A (Protzen ch. 2). Where a block is too shallow for A to open onto the court, the gate opens directly into it, as at Palkay and in the Cuzco kanchas with a single entrance (G&M pp. 184–187). Threshold of the opening width a choice.'),
  },
  door: {
    width: p('Doorway width at the threshold', 1.0, 'm', 'choice'),
    topWidth: p('Doorway width under the lintel', 0.8, 'm', 'choice'),
    height: p('Doorway height', 2.1, 'm', 'choice', null,
      'Gasparini and Margolies give 2.70 m; Protzen describes doors as not much taller than modern ones.'),
  },
  hall: {
    span: p('Great hall span', 7.55, 'm', 'sourced', 'protzen2014', 'Hall of block 15.'),
    length: p('Great hall inner length', 37, 'm', 'inferred', 'protzen2014', 'From the reported floor area of 280 m² and span.'),
    doors: p('Great hall doorways', 7, '', 'sourced', 'protzen2014'),
    eave: p('Great hall eave height', 4.5, 'm', 'choice'),
    setback: p('Great hall setback from the street', 2.0, 'm', 'choice'),
  },
  // The deep northern row (research/2026-12-08-kancha-entrances-and-northern-blocks.md).
  north: {
    alley: p('Width of the north–south alley dividing a northern block', 1.8, 'm', 'inferred', 'protzen2014',
      'Protzen (Epilogue) found an alley with a channel running north–south through blocks 18 and 20, its ends aligned; width not given, taken as the street module. It replaces the earlier north–south split into two kanchas, for which there is no source.'),
    built: p('Depth of the built, northern part of a northern compound', 34, 'm', 'choice', 'protzen2014',
      'The remains of blocks 17–19 lie in their northern parts (ch. 2); depth taken as that of the first row of kanchas (33–35 m). South of it an open walled yard.'),
  },
  // Wall finish (research/2026-12-08-walls-masonry-and-plaster.md): clay
  // plaster to full height on both faces, dressed base included (Protzen
  // ch. 12); no paint is recorded in the town.
  wall: {
    plaster: p('Plaster: coats and thickness per coat', [2, 0.03], 'count, m', 'sourced', 'protzen2014',
      'Two coats of 2–4 cm on all clay-mortared masonry, inside and out, to the full height (ch. 12); a third at store P4.'),
    baseExposed: p('Dressed tuff base left bare on the street faces', 1, 'flag', 'choice', 'protzen2014',
      'Open (C3). Protzen thinks the base was very likely plastered, since the fieldstone above was and no ledge marks where plaster would end (ch. 12). The other reading, taken here: cut-and-fitted work is confined to the outer faces, which is effort spent on being seen. Gateways are bare dressed stone either way.'),
    baseHeight: p('Height of the dressed base of the compound walls', [0.8, 2.2], 'm', 'sourced', 'protzen2014', 'Varies from block to block, constant within a block (ch. 12); each block takes a value in the range.'),
    coping: p('Clay cap on the heads of free-standing walls', 0.12, 'm', 'choice', null, 'A bare clay wall head does not survive a rainy season; the form of the cap is not recorded.'),
    footHeight: p('Height of the weathered foot of the walls', 0.45, 'm', 'choice', 'protzen2014',
      'Rain washes mortar and plaster from the base (ch. 12); no measurement. The plaster is darkened rather than lost: a maintained royal estate in the dry season.'),
    paintedBands: p('Painted bands on the town plaster', 0, 'flag', 'inferred', 'protzen2014',
      'None recorded in the town; a black band at Choqana and the Qorikancha, red paint at Soq\'amarka and Raqchi (ch. 6, 13).'),
  },
  // Roof frame and thatch (research/2026-12-08-roof-structure-and-thatch.md).
  // No Inca roof survives; the frame follows Lee's reconstruction of the
  // Inkawasi gables as Protzen relays it (ch. 13): rafters on a ledge in the
  // long-wall heads, a ridge pole in the gable notches, a woven cane mat
  // tied over them and ichu sewn to the mat; no nails, no tie beams.
  roof: {
    rafterDiameter: p('Rafter diameter (round alder poles)', 0.1, 'm', 'choice', 'protzen2014',
      'No measured Inca rafter. Scale from the corner stakes (8–12 cm) and floor beams (18–25 cm), ch. 13; alder is the only timber identified at Ollantaytambo (a lintel, ch. 7).'),
    rafterSpacing: p('Rafter spacing along the ridge', 0.65, 'm', 'inferred', 'protzen2014',
      'From the 65 cm spacing of the outer gable pegs at P31–P33 (ch. 13); the 90 cm tie-loop spacing is the alternative. Low confidence.'),
    ridgePole: p('Ridge pole diameter', 0.15, 'm', 'choice', 'lee1988', 'A ridge beam lies in the gable-tip notches at Inkawasi (Protzen ch. 13); no size given.'),
    lath: p('Spacing of the canes or rods woven under the thatch', 0.3, 'm', 'choice', 'cobo1895',
      'Cobo Bk. 14 ch. 3: a hurdle (zarzo) of canes or rods and brush tied over the beams with thin cords. Spacing not documented.'),
    overhang: p('Eave overhang beyond the wall face', 0.5, 'm', 'choice', 'protzen2014',
      'Not documented; Squier saw ichu hanging "like heavy fringe outside the walls" at Azangaro (via G&M and Protzen).'),
    thatch: p('Thatch thickness at the eave and at the ridge', [0.3, 0.2], 'm', 'choice', 'cobo1895',
      'Open (T6). Cobo\'s "more than two codos" (0.85–1.1 m) is for old ordinary highland houses, not Inca stone buildings (Bk. 14 ch. 3).'),
    ages: p('Shares of roofs weathered, intermediate and recently thatched', [0.7, 0.2, 0.1], '', 'choice', null,
      'Ichu greys within a few years and roofs were rethatched by household from time to time, so a town shows a spread of ages; no count exists.'),
    fringe: p('Ichu hanging below the cut eave: least and most', [0.03, 0.16], 'm', 'choice', 'protzen2014',
      'Squier saw the ichu of a standing roof at Azángaro hanging "like heavy fringe outside the walls" (via Protzen ch. 13 and G&M); its length is not recorded. Drawn in tufts of a few hand-breadths, ragged along the eave.'),
    ridgeRoll: p('Ridge cap of folded ichu: radius', 0.16, 'm', 'choice', 'lee1988', 'Lee\'s drawing labels a cap at the ridge (Protzen Fig. 13.16); its form is not recorded.'),
    sag: p('Sag of the eave at mid-length: least and most', [0.03, 0.1], 'm', 'choice', null,
      'Thatch beyond the wall head settles between the gables, more on older roofs; drawn per roof between the two values. Not measured.'),
    soot: p('Darkening of the thatch at the ridge over a stove', 0.3, '', 'choice', 'cobo1895',
      'Houses had no chimney "ni aun respiraderos para el humo" (Cobo, tomo IV p. 168), so smoke leaves through the upper thatch; fades in over the upper half of the slope. Strength not recorded.'),
    cord: p('Cords from the gable pegs over the thatch edge: radius', 0.012, 'm', 'inferred', 'protzen2014',
      'The outer gable pegs anchored the mat and thatch at the gable against wind (ch. 13, after Lee 1988a: 14–18); the cord itself is not recorded.'),
  },
  // Street carriageways and their water channels: Valer Barcena (2024),
  // sect. 4.3.2 and 4.4.2, measured on streets the Municipalidad and the
  // Ministerio de Cultura have since restored in cement and sand (pp. 177–185),
  // so sections may be modern; positions are consistent across four streets.
  street: {
    crossFall: p('Carriageway cross-fall toward the channel', 0.03, 'm/m', 'sourced', 'valer2024',
      'Measured on Chachacomayoq toward its central channel (p. 135); Valer reads Chaupi Calle as sloping toward its channels.'),
    stoneSize: p('Paving stone size', 0.2, 'm', 'choice', 'valer2024',
      'Valer describes the carriageway stones as small, flat and laid face up (pp. 133–135) without a size; drawn as a pattern on the paving in the viewer.'),
    supplyLevel: p('Water level in the supply channels', 0.5, 'of depth', 'choice', null,
      'Valer, after Gibaja, gives the Pata, Horno and Laris Calle channels a supply function (consumption, irrigation, ritual) fed from the Patacancha; they run today. Half-full is a modelling choice for the dry-season morning.'),
    channel: {
      pata: {
        width: p('Pata Calle channel width', 0.54, 'm', 'sourced', 'valer2024', 'Sect. 4.4.2.1, Fig. 26 (p. 175); 0.40 m in the lower, disturbed stretch (p. 128).'),
        depth: p('Pata Calle channel depth', 0.40, 'm', 'sourced', 'valer2024', 'Sect. 4.4.2.1, Fig. 26 (p. 175).'),
        fall: p('Pata Calle channel fall', 0.05, 'm/m', 'sourced', 'valer2024', 'Sect. 4.4.2.1.'),
      },
      horno: {
        width: p('Horno Calle channel width', 0.17, 'm', 'sourced', 'valer2024',
          'Sect. 4.3.2.3 (p. 130). Sect. 4.4.2.3 repeats 0.54 × 0.40 m, but the thesis concludes that the Horno Calle channel is smaller than those of Pata and Laris Calle (Conclusions).'),
        depth: p('Horno Calle channel depth', 0.27, 'm', 'sourced', 'valer2024', 'Sect. 4.3.2.3 (p. 130).'),
        fall: p('Horno Calle channel fall', 0.03, 'm/m', 'sourced', 'valer2024', 'Sect. 4.4.2.3.'),
      },
      chaupi: {
        width: p('Chaupi Calle channel width', 0.25, 'm', 'sourced', 'valer2024', 'Sect. 4.4.2.5 (p. 184). A rain drain, alternating sides against the kancha fronts on the three southern blocks.'),
        depth: p('Chaupi Calle channel depth', 0.12, 'm', 'sourced', 'valer2024', 'Sect. 4.4.2.5 (p. 184).'),
        fall: p('Chaupi Calle channel fall', 0.02, 'm/m', 'sourced', 'valer2024', 'Sect. 4.4.2.5, where the sentence names Patacalle, apparently copied from the preceding section.'),
      },
      lari: {
        width: p('Laris Calle channel width', 0.54, 'm', 'sourced', 'valer2024', 'Sect. 4.4.2.2, Figs. 27–28 (p. 178).'),
        depth: p('Laris Calle channel depth', 0.40, 'm', 'sourced', 'valer2024', 'Sect. 4.4.2.2 (p. 178).'),
        fall: p('Laris Calle channel fall', 0.03, 'm/m', 'sourced', 'valer2024', 'Sect. 4.4.2.2.4 (p. 180).'),
      },
      cross: {
        width: p('Chachacomayoq central drain width', 0.15, 'm', 'sourced', 'valer2024', 'Sect. 4.4.2.4, Fig. 30 (p. 183): the only transverse street with a channel, in the middle of the carriageway.'),
        depth: p('Chachacomayoq central drain depth', 0.06, 'm', 'sourced', 'valer2024', 'Sect. 4.4.2.4, Fig. 30 (p. 183).'),
        fall: p('Chachacomayoq central drain fall', 0.02, 'm/m', 'sourced', 'valer2024', 'Sect. 4.4.2.4.4 (p. 184).'),
      },
    },
  },
  albedo: {
    paving: p('Street paving albedo', [0.155, 0.12, 0.105], 'linear RGB', 'choice', 'valer2024',
      'Small flat stones laid face up in clay mortar between the kancha walls (Valer pp. 133–135); the stone is the pink-violet rhyolite and granitic porphyry of the channels (p. 176). Reflectance set between the measured bare soil and a light pink stone.'),
    channelStone: p('Channel masonry albedo', [0.15, 0.115, 0.105], 'linear RGB', 'choice', 'valer2024', 'Rhyolite and granitic porphyry, pink-violet, in clay mortar (p. 176), darker with damp.'),
    plaster: p('Plaster albedo (yellow ochre, pinkish red, dark yellow)', [[0.21, 0.15, 0.085], [0.20, 0.115, 0.075], [0.17, 0.11, 0.05]], 'linear RGB', 'choice', 'protzen2014',
      'The two clays of the town, "rojo rosado" and "ocre amarillento" (ch. 7), and the dark yellow of rougher work (Callejón, ch. 4). No Munsell values; earth plasters are low in chroma, so both sit close to the measured soil. One clay per block on the street faces; a quarter of the buildings inside take the other.'),
    tuff: p('Dressed welded tuff albedo', [0.19, 0.15, 0.125], 'linear RGB', 'choice', 'protzen2014', 'Reddish to bluish welded tuff (ch. 7); no reflectance measured.'),
    plasterWorn: p('Plaster albedo at the weathered foot of the walls', [0.14, 0.10, 0.07], 'linear RGB', 'choice', null, 'Darkened by splash and dust, towards the trodden earth.'),
    thatch: p('Thatch albedo: weathered and new or patched ichu', [[0.15, 0.125, 0.09], [0.3, 0.22, 0.1]], 'linear RGB', 'choice', null,
      'Unmeasured. Grey-brown weathered straw to golden new straw; each roof takes a mix, most of them weathered.'),
    timber: p('Albedo of roof timber and the underside of the mat, soot-darkened', [[0.07, 0.05, 0.04], [0.05, 0.035, 0.025]], 'linear RGB', 'choice', 'cobo1895',
      'Houses had no smoke outlet (Cobo Bk. 14 ch. 3), so the poles and mat over the hearth are blackened.'),
    earth: p('Trodden earth albedo', [0.135, 0.10, 0.07], 'linear RGB', 'measured', 'sentinel2', 'Bare soil of the valley floor.'),
    plazaEarth: p('Plaza earth albedo', [0.16, 0.125, 0.09], 'linear RGB', 'choice'),
  },
};

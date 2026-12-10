// The storehouses (qollqa) on Pinkuylluna and the Pumatallis terraces below
// Temple Hill (research/2026-12-09-storehouses-and-pumatallis.md). Built by
// tools/bake/parts/storehouses.mjs and tools/bake/parts/pumatallis.mjs from
// these values and the feature layers data/features/pinkuylluna-storehouses.geojson
// and data/features/pumatallis.geojson.
import { p } from './schema.js';

const SECTION = 'Read off Protzen\'s Fig. 5.15 (PDF p. 214), the cross-section of P31–P33, scaled by the outer width of 4.3 m (interior 3.1 m and two walls of 0.6 m)';

export const STOREHOUSES = {
  title: 'Storehouses of Pinkuylluna',
  count: {
    total: p('Storehouses around Ollantaytambo, types 1 and 2', 30, 'buildings', 'sourced', 'protzen2014',
      'Protzen ch. 5: 11 of type 1 (32 chambers, two unfinished) and 19 of type 2, scattered on Pinkuylluna, Bandolista, in the Patakancha valley, at Vista Alegre, Piri and Pachar.'),
    pinkuylluna: p('Storehouses on Pinkuylluna (groups P1–P7)', 16, 'buildings', 'inferred', 'protzen2014',
      'Tally of Protzen\'s labels and appendix table, whose OCR is garbled: about 7 of type 1 and 9 of type 2. Bandolista has 5.'),
  },
  type2: {
    interior: p('Type 2 storehouse P31–P33: inside length and width', [24.7, 3.1], 'm', 'measured', 'protzen2014',
      'Appendix: 24.85 × 3.10, 24.71 × 3.05 and 24.46 × 3.10 m.'),
    wall: p('Type 2: wall thickness', 0.6, 'm', 'inferred', 'osm',
      'The traced outlines (OpenStreetMap ways 679964214–216) are about 4.3 m wide over an inside width of 3.1 m. Fieldstone in clay mortar (Protzen ch. 5).'),
    section: p('Type 2 cross-section: front wall, rear wall and ridge above the front floor; ridge in from the front face', [2.4, 5.2, 6.7, 3.0], 'm', 'sourced', 'protzen2014',
      `${SECTION}; ±0.3 m. The front (downhill) wall is "considerablemente más bajo" than the rear wall, under "un techo a dos aguas, asimétrico y empinado" (ch. 5). The 4.7 m ridge proposed in the research notes does not fit the drawing.`),
    pitch: p('Type 2 roof pitch, both slopes', 55, '°', 'sourced', 'protzen2014',
      `${SECTION}: the gable edges rise at 52–56°. Protzen assumes 55–58° for the kancha houses (ch. 2).`),
    slope: p('Type 2 group P3: floors step up the hill by', [4.4, 5.5], 'm (rise, run)', 'sourced', 'protzen2014',
      `${SECTION}: the hillside under the group rises at about 39°; the passage behind each building lies 2.4 m above its floor.`),
    passage: p('Type 2: passage behind a building, above its front floor', 2.4, 'm', 'sourced', 'protzen2014', SECTION),
    floorStep: p('Type 2: rear half of the floor above the front half', 0.4, 'm', 'measured', 'protzen2014',
      'Ch. 5, Fig. 5.15: "la mitad posterior 40 centímetros más alta que la mitad frontal".'),
    ductSpacing: p('Type 2: covered ventilation ducts in the raised rear floor, spacing', 1.2, 'm', 'measured', 'protzen2014',
      'Ch. 5, Fig. 5.16: drains or ducts "ejecutados con cuidado y cubiertos, espaciados a intervalos regulares de cerca de 1,20 metros"; Fig. 5.14 draws them as pairs of short lines across the rear floor.'),
    ledge: p('Type 2: ledge at the sill of the rear-wall windows', 0.18, 'm', 'measured', 'protzen2014', 'Ch. 5: "una repisa que mide de 15 a 20 centímetros en la base de las ventanas".'),
    windows: p('Type 2 P31–P33: high windows in the uphill and the downhill wall', [10, 6], 'count', 'measured', 'protzen2014',
      'Ch. 5: "seis ventanas altas mirando hacia el valle, 10 hacia el lado de la montaña y una puerta y una ventana en cada uno de los hastiales"; Fig. 5.14.'),
    windowSize: p('Type 2: window width and height', [0.45, 0.6], 'm', 'choice', 'protzen2014',
      'Protzen gives counts, not sizes; Fig. 5.14 draws the openings about as wide as the wall is thick. Sills 1.5 m above the front floor in the front wall and on the ledge, 3.6 m above it, in the rear wall.'),
    door: p('Type 2: gable door width and height; gable window width and height', [0.8, 2.0, 0.5, 0.9], 'm', 'sourced', 'protzen2014',
      `${SECTION}. Trapezoidal as other Inca openings (choice); the gable window stands 3.6 m above the floor.`),
    lengths: p('Type 2 lengths on Pinkuylluna: P1-5, unlabelled, P31, P32, P33, P4, P61, P62, P7', [19.75, 20.0, 24.85, 24.71, 24.46, 34.41, 17.14, 15.24, 17.01], 'm', 'measured', 'protzen2014',
      'Appendix table, OCR partly garbled; widths 3.1, 3.6, 3.1, 3.05, 3.1, 3.45, 2.45, 2.9, 2.95 m; heights 3.8 m (P4) and 3.4 m (P7).'),
    pegs: p('P3 gables: stone pegs, diameter, projection, spacing', [0.12, 0.2, 0.65], 'm', 'measured', 'protzen2014',
      'Ch. 13, Fig. 13.17: pegs about 12 cm thick projecting about 20 cm at 65 cm; the gable head set back about 25 cm from the wall face.'),
    adobe: p('Adobe of the P4 and P7 gables: length, width, thickness', [0.83, 0.19, 0.055], 'm', 'measured', 'protzen2014',
      'Ch. 7: 82–84 × 18–20 × 5–6 cm, hand-formed, long ichu fibres folded round the ends (Fig. 7.1). Ch. 5: P4\'s door gable and parts of both P7 gables are adobe on stone; P7\'s stone gables were cut for a single pitch and raised in adobe for two ("cambiaron de idea").'),
  },
  type1: {
    chamber: p('Type 1 chamber, inside (P110–P112)', [1.6, 1.8], 'm', 'measured', 'protzen2014',
      'Ch. 5: three chambers side by side; over all type 1 buildings from 1.45 × 1.5 to 3.06 × 6.93 m; buildings 2.5–4 m high.'),
    opening: p('Type 1: opening near the floor in the downhill wall, width and height', [0.45, 0.6], 'm', 'measured', 'protzen2014',
      'Ch. 5: at most 49 × 65 cm, at least 33 × 41 cm; one per chamber, downhill side only.'),
    height: p('Type 1: wall height at the eaves', 2.6, 'm', 'inferred', 'protzen2014', 'Buildings 2.5–4 m high to the gable tops (ch. 5); eaves set low, gables above.'),
  },
  roofedIn1536: p('Storehouses roofed in June 1536', 'all but P7 and one type 1 building', '', 'choice', 'protzen2014',
    'No source says. The estate was in use (the harvest carried to stores in May and June, Guaman Poma); the P3 gables keep the ties of a roof (ch. 13); P7 and one type 1 building were left unfinished (ch. 5).'),
  trail: {
    route: p('Path from the town up to the storehouses', 'Laris Calle at Sipas K\'iklla, across the field between low walls, a zigzag stair to P110, then along the contour to P31', '', 'choice', 'protzen2014',
      'No source names a path from the town to the P groups (research 2026-12-09, storehouses, §1.7; 2026-12-10, paths §2.2). Inside the groups the buildings are linked by passages and stairs at the gable ends (Figs. 5.14–5.15), so the path ends at the gables of P110 and P31. The 30 m elevation model shows no spur or rib between the town and P110 that a path would follow; the slope faces west evenly.'),
    width: p('Path: width of the stair and of the contour path', [1.5, 1.5], 'm', 'inferred', 'wright1999',
      'Built trails at Machu Picchu are typically 2 m wide, their stairs up to 3 m (Wright et al. 1999); the roads of the Urubamba sites are "narrow", cut in rock or held by retaining walls (Gasparini & Margolies 1980, p. 300). 1.5 m lets a laden llama pass a walker.'),
    riser: p('Path stair: height of a step', 0.2, 'm', 'choice', 'protzen2014',
      'No source measures Inca risers; Protzen gives none for the Pumatallis stairs. One or two long fieldstones a step, earth and rubble behind.'),
    gradient: p('Path stair: rise per metre of a flight, mean and steepest', [0.55, 0.65], 'm/m', 'choice', 'protzen2014',
      'Inca roads keep a constant gentle gradient and take steps only where it cannot be held (Protzen ch. 1, the Chogana road). Each flight keeps one gradient, so its steps are even; 0.55 gives a tread of 0.36 m.'),
    wall: p('Path: retaining wall on the downhill side, thickness, batter and thickness where over 1.5 m high', [0.55, 0.1, 0.9], 'm, m/m, m', 'inferred', 'protzen2014',
      'Fieldstone in clay as the storehouse platforms\' retaining walls (ch. 5, Fig. 5.17). The Kachiqhata roads are cut into the slope and held by retaining walls 1–3 m high, without parapet (ch. 6); the thicknesses are a choice, Protzen gives none.'),
    flanking: p('Path: low walls either side across the field, height and thickness', [0.6, 0.45], 'm', 'inferred', 'protzen2014',
      'The road from the bridge to Chogana was bordered by two low walls (Protzen ch. 1, Fig. 1.5, after Astete 1952); roads were walled off from the fields they crossed.'),
    drain: p('Path: channel along the uphill edge, width', 0.15, 'm', 'inferred', 'wright2021',
      'Squier saw the road at T\'iyupunku run beside its acequia (Protzen ch. 2); the trails at Machu Picchu are grade-controlled and drained by channels and culverts (Wright et al. 1999; Wright 2021). Spouts through the retaining wall and a culvert under the causeway carry the water off; their placing is a choice.'),
    landing: p('Path: landings at the turns, rectangular, as wide as the stair plus a margin', 0.6, 'm', 'inferred', 'protzen2014',
      'The Pumatallis stairs have landings at the cross stair and the fork (ch. 3); no round landing is recorded. Their size is a choice.'),
  },
  albedo: {
    plaster: p('Storehouse clay plaster albedo', [0.2, 0.15, 0.1], 'linear RGB', 'choice', 'protzen2014',
      'Ch. 7: the finest plaster of the site, smooth and oily, on the storehouses; lower on Pinkuylluna a coarser plaster with gravel and ichu. No reflectance recorded; between the town\'s ochre clay and the measured soil.'),
    adobe: p('Adobe albedo', [0.19, 0.14, 0.095], 'linear RGB', 'choice', 'protzen2014', 'Unplastered sun-dried mud brick with straw.'),
    fieldstone: p('Pinkuylluna fieldstone albedo', [0.15, 0.13, 0.115], 'linear RGB', 'choice', 'protzen2014', 'Grey and pinkish stone of the hill, where plaster has not yet been applied.'),
  },
};

export const PUMATALLIS = {
  title: 'Pumatallis terraces',
  walls: {
    count: p('Pumatallis terrace walls, north and south of the central stair', [13, 14], 'count', 'inferred', 'osm',
      'OpenStreetMap traces 12 and 14 walls (ways 679960715–679960748); a 17 m gap in the northern flight takes one more wall from Protzen\'s Fig. 3.2, which draws 15–17 walls across the flight. Protzen gives no count.'),
    spacing: p('Pumatallis wall-to-wall spacing', [3.4, 17], 'm', 'sourced', 'osm', 'Range of the traced spacing: wide treads (8–9 m) low in the flight, narrow ones (3.5–5 m) near the top. Fig. 3.2 gives about 6.5 m on average with a 20 m grid assumed.'),
    batter: p('Terrace walls: lean of the face from vertical', 3.5, '°', 'inferred', 'gasparini1980', 'Gasparini and Margolies (p. 308): terrace retaining walls slant inward; Valer (2024) measured 0.12 m of lean on a 2.8–3.1 m wall in the town (2.5–4°). Protzen\'s 1:14 (ch. 12) is for enclosure walls, not terraces.'),
    top: p('Terrace walls: width of the stone head; buried body behind it', [0.6, 1.45], 'm', 'choice', 'protzen2014',
      'Dry fieldstone terrace walls are backed by stone and gravel fill (ch. 12); only the head course shows on the tread.'),
    riserMin: p('Terrace walls: least height', 1.8, 'm', 'choice', null, 'The lowest tread stands at least this far above the hillside at the foot of its wall.'),
    risers: p('Pumatallis wall heights', 'from the surface model: 4–7 m, north 13 walls over 2856–2924 m, south 14 over 2860–2927 m', '', 'inferred', 'copernicusDem',
      'Each tread lies on a smooth fit of the Copernicus surface model at its middle, where a flight\'s mean line crosses it, so the flight follows the hillside; neighbouring risers are evened out a little. The surface model rises about 67 m over the flight. Another reading puts the walls at about 2.5 m (2–3.2) and the whole flight at about 40 m, from the courses in Protzen\'s photographs (Figs. 3.5, 3.6), 130 steps on the upper two-thirds of the stair and the Temple sector forecourt at El. 2890 m (Fig. 3.8); it cannot be reconciled with the slope of the hill in the surface model (open question D21). Fig. 3.2 draws 16 walls.'),
  },
  stairs: {
    width: p('Pumatallis stairs: width of the southern and the central stair', [3.4, 2.8], 'm', 'inferred', 'osm',
      'Between their traced side walls; Fig. 3.2 draws the stairs about 3–3.5 m wide. Protzen: the main stair is original, restored by Llanos in 1934 (ch. 3).'),
    riser: p('Pumatallis stairs: height of a step', 0.22, 'm', 'choice', null, 'Inca stairs of the site run 0.2–0.25 m; Protzen gives no value for these.'),
  },
  fountains: {
    count: p('Fountains in the five lowest terrace walls', 5, 'count', 'inferred', 'protzen2014',
      'Ch. 3, "Fuentes": "varias fuentes dispuestas en los muros de los cinco andenes más inferiores"; one in each wall beside the central stair, on its north side, after the small squares of Fig. 3.2.'),
    form: p('Pumatallis fountain: panel width and height, spout height, basin length, width and depth', [0.8, 1.2, 0.95, 0.9, 0.55, 0.25], 'm', 'inferred', 'protzen2014',
      'After the Baño de la Ñusta and the fountains of the site (a cut-stone face with a spout notch over a slab basin; research/2026-12-09-fountains-and-inkamisana.md); sizes a choice.'),
  },
  andesite: {
    count: p('Unfinished green andesite blocks on the top terrace', 11, 'blocks', 'inferred', 'protzen2014',
      'Ch. 3, after Llanos (1936: 131): "docenas" of finely worked green andesite blocks laid in rows of three and four on the upper terrace. Three rows, of three, four and four; places a choice.'),
    size: p('Andesite blocks: length, width, height', [1.2, 0.75, 0.65], 'm', 'choice', 'protzen2014', 'Sizes vary ±25 per cent; dressed on most faces.'),
    albedo: p('Green andesite albedo', [0.11, 0.125, 0.105], 'linear RGB', 'choice', 'protzen2014', 'Greyish green stone (ch. 3); no reflectance measured.'),
  },
  cover: {
    state: p('Pumatallis treads on 11 June 1536', 'maize stubble with stooks on most treads, a few swept bare or turned, cured grass along the walls', '', 'choice', 'guamanPoma1615',
      'Maize at 2,850–2,920 m is cut in May–June (Guaman Poma\'s May page shows reaping and stooks; his June page potato digging); whether the flight was cropped at all is not recorded (open question D24).'),
    shares: p('Treads swept bare and turned for the next sowing', [0.15, 0.1], 'share', 'choice', 'cobo1895', 'Cobo (Bk. 14 ch. 8): fallow ploughing begins once the rains end.'),
    stook: p('Maize stooks: spacing along a tread, base radius, height', [5.5, 0.45, 1.7], 'm', 'choice', 'guamanPoma1615', 'Shocks of cut stalks tied below the tassels, as on the May page; sizes a choice.'),
    stalk: p('Dry maize stalk albedo', [0.2, 0.17, 0.09], 'linear RGB', 'choice', null, 'As the stalks in the town (life.maize.stalk).'),
  },
  albedo: {
    stone: p('Terrace wall stone albedo', [0.13, 0.115, 0.1], 'linear RGB', 'choice', 'protzen2014',
      'Coarse coursed fieldstone of the hill, dark in the photographs of the flight (Figs. 3.5, 3.6); no reflectance measured.'),
  },
  rock: {
    flanks: p('Rock at the flanks and head of the flight', 'jointed outcrops wherever the hillside stands above the treads; the terrace walls run into them', '', 'sourced', 'protzen2014',
      'Ch. 3: the terraces are "encerrados por flancos rocosos al norte y sur"; Fig. 3.2 draws a ragged rock edge on the north that every wall runs into, and a steep fractured slope on the south with the stair at its foot; no return walls. Bedrock at the back of the top terrace (ch. 3). The outcrops\' shapes and sizes are a choice.'),
    albedo: p('Flank rock albedo', [0.105, 0.098, 0.088], 'linear RGB', 'choice', 'protzen2014',
      'Welded tuff, reddish to bluish grey (ch. 7), greenish bedrock at the Temple sector (ch. 14); the identification of the flank rock is disputed and its colour is a choice near the measured rock-and-scree value (LANDCOVER.albedo.rock).'),
    size: p('Flank outcrops: least and greatest length', [1.2, 4.5], 'm', 'choice', null, 'Scaled to the height of the bank each one stands in.'),
  },
};

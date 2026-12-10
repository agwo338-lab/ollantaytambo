// The Temple of the Sun on Temple Hill: the Wall of the Six Monoliths, its
// platform and side walls, and the loose blocks around them
// (research/ollantaytambo/2026-12-09-temple-of-the-sun.md, -temple-sector-location.md).
// Built by tools/bake/parts/temple.mjs from these values and the traced
// features in data/sites/ollantaytambo/features/temple-sector.geojson. "Along the wall" is
// measured from the south-west foot of monolith 1 towards the north-east;
// heights are above the foot of the wall unless a level is given.
import { p } from '../../schema.js';

const FIG = 'Read off Protzen\'s Fig. 14.2 (PDF p. 394), plan, section Y-Y and elevation, against its 4 m scale bar';

export const TEMPLE = {
  title: 'Temple of the Sun',
  wall: {
    axisBearing: p('Wall of the Six Monoliths: bearing of its axis, south-west to north-east (true)', 53, '°', 'sourced', 'hanzalova2014',
      'Measured along the wall with a compass and the NGDC-720 declination (±1°); the authors\' conclusion rounds it to "about 50°". Protzen\'s plan has 49.7° magnetic, with no declination given; the OpenStreetMap trace of the wall runs at 56°. The wall faces 143°. At 09:00 on the model\'s date the sun stands at azimuth 50.4°, altitude 32.7°, almost along the wall: with 53° the battered face takes the sun at about 2° (n·S 0.03), with 50° at about 4° (0.08); a vertical face at 53° would be in shade.'),
    length: p('Wall of the Six Monoliths: length along the foot', 11.9, 'm', 'measured', 'protzen2014',
      `${FIG}; ±0.1 m. The six monoliths (10.9 m) and the five fillet gaps agree. Measured between the outer edges of the end blocks the figure gives 11.7 m; Fig. 3.8 gives 11–12.6 m.`),
    batter: p('Wall of the Six Monoliths: lean of the front face from vertical', 7.5, '°', 'measured', 'protzen2014',
      'Plan of Fig. 14.2: the foot line lies 0.5 m in front of the top edge; section Y-Y: 0.52–0.59 m over 4.0–4.3 m. ±1.5°. More than the 3–5° of ordinary cut walls (ch. 10).'),
    monoliths: p('Monoliths 1–6, south-west to north-east: start of the foot along the wall, width at the foot, height, thickness at the foot',
      [[0, 2.1, 3.5, 1.5], [2.35, 1.45, 3.6, 1.5], [3.9, 1.35, 3.85, 1.5], [5.5, 1.65, 3.85, 1.5], [7.3, 2.25, 3.9, 1.5], [9.85, 2.1, 4.45, 2.5]], 'm', 'measured', 'protzen2014',
      `${FIG}; ±0.1 m for widths, ±0.15 m for heights, ±0.2 m for thickness. Monolith 1's south-west face leans (1.75 m wide at the top); monolith 6 narrows to about 1.6 m at the top and is 2.0 m thick there; monoliths 1–5 are about 1.1 m thick at the top, their backs vertical. Fig. 14.5's end elevations, taken at their own scale bar, make monoliths 1 and 6 4.1 and 5.5 m high from the ground beside the side walls; Fig. 14.2, drawn for this wall, agrees with its own section.`),
    fillet: p('Fillet stones between the monoliths: visible width at the top and at the foot', [0.13, 0.3], 'm', 'measured', 'protzen2014',
      `${FIG}. Five gaps, each filled from about 0.3 m above the ground to the top by a wedge stone of three to five segments with a thin raised lip and small bumps at the joints (ch. 11, Figs. 3.17, 11.8–11.9). The stones between monoliths 2 and 3 were set from behind, the others from the front.`),
    bedding: p('Cut-stone bedding under the fillet stones: height', 0.3, 'm', 'measured', 'protzen2014',
      `${FIG}. The fillets are "cuidadosamente encajadas sobre una base de piedras cortadas"; the monoliths sit on a few stones only (ch. 14).`),
    edgeRadius: p('Rounding of the monoliths\' edges', 0.12, 'm', 'inferred', 'protzen2014',
      'Pillowed faces rounding into the joints, as in the photographs (Figs. 3.11, 3.17); polished bands 3–4 mm wide run along edges and joints (ch. 11). Radius estimated against the fillet stones in Fig. 3.17.'),
    topState: p('State of the monoliths\' tops', 'monoliths 1–2 undressed; 3–6 cut level as beds for a further course, never laid; two curved steps on the south-west corner of monolith 6', '', 'sourced', 'protzen2014',
      'Ch. 11 and 14; Fig. 14.2. Rugendas drew a row of stones on the beds in 1843 or 1844 (Fig. 11.5); whether the Incas set them is open, and the model leaves the beds empty.'),
  },
  carving: {
    stepped: p('Stepped motif on monolith 4: lowest and highest point above the foot, step size, relief', [1.0, 3.6, 0.12, 0.03], 'm', 'measured', 'protzen2014',
      'Elevation of Fig. 14.2 (heights, the zigzag of about five chevrons on the left half of the face) and the photographs of Figs. 3.17 and 15.1 (steps of 0.1–0.15 m between a smooth raised field and the pecked face). The relief of 3 cm is estimated from the shadows in Fig. 15.1.'),
    boss2: p('Projecting block at the foot of monolith 2: width, height, projection', [1.25, 0.8, 0.12], 'm', 'measured', 'protzen2014',
      `${FIG}, and Fig. 3.11 (the shadow along its top). Projection from the photograph; Protzen gives 4–25 cm for bosses in general (ch. 11).`),
    bosses5: p('Small bosses near the north-east edge of monolith 5: heights of their centres above the foot', [0.45, 2.0, 3.05], 'm', 'measured', 'protzen2014',
      `${FIG}; with the shallow scoops beside them that Fig. 3.11 shows as the dark hollows on monoliths 4 and 5. Scoop depth (4 cm) estimated from the photograph.`),
    bosses5Size: p('Small bosses on monolith 5: width, height, projection', [0.3, 0.45, 0.08], 'm', 'measured', 'protzen2014',
      `${FIG}; projection estimated from Fig. 3.11.`),
  },
  platform: {
    above: p('Platform behind the wall: level above the forecourt', 4.7, 'm', 'measured', 'protzen2014',
      `Section Y-Y of Fig. 14.2: the rock behind the trench stands 4.7 m above the ground in front of monolith 5, about 0.7 m above the monoliths' cut tops; Fig. 14.5 shows the fill behind the side walls rising to 4.5–5 m. Levelling the outcrop is a choice: the fill behind the north-east wall falls to about 2.2 m at its south-east end, which the model gives as a bank.`),
    trench: p('Trench behind the wall: length, width, depth of its floor below the monoliths\' tops', [8, 1.2, 2.3], 'm', 'measured', 'protzen2014',
      'Plan and section Y-Y of Fig. 14.2; the elevation of its rear wall shows the floor rising 1.6 m towards the south-west end, where the trench widens into a bay behind monoliths 1–2. Partly filled with earth. The rear wall (the "muro rústico" of Ubbelohde-Doering) is fieldstone, about 2 m high, with three small niches about 0.35 × 0.4 m; the backs of monoliths 3–5 are lined with thin fitted slabs (Harth-Terre, confirmed by Protzen, ch. 11).'),
  },
  sideWalls: {
    lengths: p('Side walls: south-west and north-east wall lengths, gap between the north-east wall and the end of the monolith wall', [23, 13, 4], 'm', 'measured', 'protzen2014',
      'Fig. 3.8 (PDF p. 142, raw raster, 11.25 px/m: 23 m and 12.6 m) and Fig. 14.5 (22.9 m and 13.5 m); the gap of "cerca de 4 metros" is in the text (ch. 14).'),
    bearings: p('Side walls: bearings of the south-west and north-east walls, from their south-east ends (true)', [330, 327], '°', 'measured', 'protzen2014',
      'Fig. 3.8 (330° and 328°, with the plan turned 2.5° clockwise onto the OpenStreetMap trace) and the plan of Fig. 14.2 (329–332°); the OpenStreetMap trace gives 334° and 326°. The walls converge slightly towards the open north-west side.'),
    swBlocks: p('South-west wall: widths of its reused blocks 1–14, north-west to south-east', [2.6, 1.1, 0.95, 0.95, 0.8, 1.25, 0.95, 2.3, 0.8, 1.05, 1.2, 1.05, 1.0, 2.45], 'm', 'measured', 'protzen2014',
      'South-west elevation of Fig. 14.5 (PDF p. 397) against its 4 m bar; ±0.1 m. Blocks stand 1.8–2.3 m high (block 1, a leaning megalith, 4.4 m) on a course of cut welded-tuff stones 0.2–0.35 m high under blocks 2–8; gaps of 0.3–0.6 m and the wall above the blocks are fieldstone, rising to about 5 m at both ends and staying near 2.7 m between (ch. 14).'),
    neBlocks: p('North-east wall: widths and heights of its reused blocks, south-east to north-west', [[1.1, 0.9], [1.55, 1.4], [4.4, 2.5], [3.0, 2.2], [2.2, 1.9]], 'm', 'measured', 'protzen2014',
      'North-east elevation of Fig. 14.5. Block 2, perhaps once a monolith (Fig. 14.7), has three shallow rectangular recesses about 0.75 × 0.6 m; fieldstone between the blocks and at the north-west end.'),
  },
  looseBlocks: {
    count: p('Loose rhyolite blocks on the Fortaleza', 45, 'blocks', 'sourced', 'protzen2014',
      'Numbered on Fig. 3.8 (ch. 14); six carry T-shaped clamp notches. The model places 21 of those that Fig. 3.8 draws within about 25 m of the wall, at the positions traced from it (±2–3 m).'),
    sizes: p('Loose blocks: sizes', 'outline on Fig. 3.8 where drawn (±0.3 m); heights 0.6–1.2 m', '', 'choice', 'protzen2014',
      'Protzen does not tabulate them. Loose Blocks 15 and 16, drawn on Fig. 14.2, take their measured sizes (three slabs of 2.0, 0.4 and 2.0 by 0.5 by 0.4 m; 4.0 by 1.45 by 0.9 m). Most are reused blocks with two or more dressed faces (ch. 14).'),
    hammerstones: p('Spent hammerstones by the blocks and the wall', 30, 'stones', 'inferred', 'protzen2014',
      'Quartzite hammerstones "tan grandes como una pelota de fútbol o tan pequeños como un puño" are common on the Fortaleza (ch. 8, 10). Number and places are a choice.'),
  },
  state1520: p('The Temple works on 20 May 1520', 'unfinished and still being worked: masons dressing the side walls of reused blocks and the loose blocks, fresh chips at their feet, labourers carrying water and chips, overseers; no block under haul on the ramp', '', 'choice', 'protzen2014',
    'Nothing dates the stoppage (ch. 14–15). The only candidate earlier than 1520, the flight of the Qolla workers under Pachacuti (Sarmiento chs. XL–XLI), was followed by Pachacuti finishing the buildings at Tambo; the civil war (about 1529–32) and the invasion (1532 on) are later. Protzen reads the site as stopped in mid-work (chs. 3, 6, 11, 14); Gasparini and Margolies (1977, p. 77): the complex was under construction at the Conquest. Weighed at about 45 % worked that season, 30 % paused but recent, 25 % dormant (works-1520 research). A haul of a 20 t block would need about 200 pullers and 22 leverers on the ramp (Protzen ch. 9); left out, as the 09:00 meal or a day between hauls.'),
  crew: p('People at work at the Temple platform at 09:00', { masons: 32, labourers: 10, overseers: 3 }, 'persons', 'choice', 'protzen2014',
    'Scaled from Protzen\'s rates (ch. 8): 20 cutters side by side on a block, about 0.75 m of face each, so two to six to a loose block or a stretch of wall. The research proposes 40 masons, 15 labourers and 3 overseers (range 30–60); fewer here as the platform the model holds is smaller than the whole hill. No source counts a gang. Masons work with quartzite hammerstones (ch. 8, 10), kneeling or squatting at a block, or standing at a wall face.'),
  chips: p('Fresh chips round a worked block', [120, 1.6], 'flakes, m', 'choice', 'protzen2014',
    'Hammerstone dressing leaves chips and dust at the foot of the work (ch. 8, 10); count and spread a choice.'),
  finish: p('Roof and finish of the Temple of the Sun', 'open platform, bare dressed stone', '', 'choice', 'protzen2014',
    'Protzen calls it "probablemente una plataforma" (ch. 3) and leaves plaster on the cut-stone structures an open question (ch. 12). No roof or plaster evidence (D6).'),
  albedo: {
    rhyolite: p('Dressed pink rhyolite albedo', [0.24, 0.17, 0.15], 'linear RGB', 'choice', 'protzen2014',
      'Coarse-grained pink rhyolite with feldspar and quartz phenocrysts (ch. 6, 14); no reflectance is published. Fig. 3.11 shows a brownish pinkish grey, lighter than the dressed tuff of the town. Set as a weathered pink granite-like stone.'),
    rust: p('Rust-stained rhyolite albedo (monoliths 1 and 2)', [0.25, 0.155, 0.11], 'linear RGB', 'choice', 'protzen2014', 'The orange staining on the two south-western monoliths in Fig. 3.11.'),
    fieldstone: p('Fieldstone infill albedo', [0.17, 0.14, 0.12], 'linear RGB', 'choice', 'protzen2014', 'Unworked stone of the hill set in earth between and above the reused blocks (Fig. 14.5); mixed grey and pink.'),
    worked: p('Ground of the worked areas: earth with rhyolite chips', [0.17, 0.13, 0.105], 'linear RGB', 'choice', 'protzen2014',
      'Chips and dust of pink rhyolite lie at the foot of the walls and around the loose blocks (ch. 10); lighter and pinker than the town\'s trodden earth.'),
    quartzite: p('Quartzite hammerstone albedo', [0.34, 0.32, 0.29], 'linear RGB', 'choice', 'protzen2014', 'Light grey river cobbles of quartzite (ch. 8); no reflectance measured.'),
  },
};

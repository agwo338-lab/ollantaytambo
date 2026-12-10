// The water works at the foot of Temple Hill: the Princess Fountain (Baño de
// la Ñusta) and the Upper Fountain, the Fountain House (Templo del Agua) with
// the King's Bath and the Rock Fountain, and the Inkamisana with its carved
// rock face and the Misana fountains
// (research/ollantaytambo/2026-12-09-fountains-and-inkamisana.md). Built by
// tools/bake/parts/water.mjs from these values and the traced features in
// data/sites/ollantaytambo/features/waterworks.geojson. Heights of a fountain are above the
// floor of its basin.
import { p } from '../../schema.js';

const PHOTO = 'Estimated from the Stevage photograph (Wikimedia Commons, 2009), scaled by the measured 1.33 m drop between the spout lip and the basin floor; ±25 %';

export const WATER = {
  title: 'Water works at the foot of Temple Hill',
  system: {
    fountains: p('Fountains of the Inkamisana, Fountain House and Princess Fountain complexes', 16, 'count', 'sourced', 'doranThesis',
      'Twelve finished and working, four unfinished (4B, 4C, 5A, 5B), in three groups joined by buried conduits, open channels and drop structures (Doran, abstract and p. 5). The model builds all sixteen.'),
    running: p('Fountains running at 09:00 on 20 May 1520', 'the twelve finished fountains running, the four unfinished dry', '', 'inferred', 'sollnerThesis',
      'The supply is river and stream water (the Patacancha by the Huaca and Manyaraki canals, perhaps the Bandolista canal from Media Luna), not rain: the rains end in April and May rainfall at Urubamba is small, and Sollner found no spring source. The fountains were measured running in the dry-season field seasons of 2011 and 2012. The Inca supply route and its June flow are not demonstrated.'),
    stone: p('Stone of the fountains', 'light-grey unaltered biotitic andesite, brought from elsewhere', '', 'sourced', 'protzen2014',
      'Ch. 6: no deposit near Ollantaytambo; "sólo se hicieron con ellas fuentes, mas no edificios". A general statement for the fountains of Ollantaytambo; the grey of the Princess Fountain block in photographs agrees.'),
    groundLevel: p('Ground at the fountains', 'the present ground of the elevation model', '', 'choice', 'doranThesis',
      'Doran (pp. 4, 20) puts the Inca ground of the field north of the Fountain House about 2.4 m (8 ft) below today\'s, under silt of a flood in the 1600s, without a source. The model does not lower it: the elevation model is good to about ±5 m here, the extent of the silt is not known, and the field adjoins the Pumatallis terraces, built separately. The basins are set into the modelled ground so that each spout stands its measured height above its basin floor.'),
    interiorFloorOffset: p('Inca ground below present grade in the field north of the Fountain House', -2.4, 'm', 'sourced', 'doranThesis',
      '"Approximately 8 feet below the current grade" (flood silt), unsourced in Doran; applies to the field, not necessarily to the Princess Fountain. Not applied (see the ground at the fountains).'),
  },
  spout: {
    width: p('Spout width, Princess Fountain', 0.085, 'm', 'measured', 'doranThesis', 'Table 35. Other fountains 0.08–0.10 m (Tables 31, 33).'),
    drop: p('Drop from the spout to the basin floor, Princess Fountain', 1.33, 'm', 'measured', 'doranThesis',
      'Table 35, measured from the centre of the flow depth; the lip stands about 1.34 m above the floor.'),
    throw: p('Horizontal throw of the jet, Princess Fountain', 0.33, 'm', 'measured', 'doranThesis', 'Table 35; modern flow, 0.64 m/s at the lip.'),
    sheet: p('Depth of the water sheet on the spout, Princess Fountain', 0.02, 'm', 'measured', 'doranThesis', 'Table 35; the Upper Fountain 0.01 m. Depends on the flow of the day.'),
    flow: p('Flow of the Princess Fountain (modern supply)', 0.93, 'L/s', 'measured', 'doranThesis',
      'Bucket test, 14.7 gpm; Woodburn 17.1 gpm (1.08 L/s). The Inca flow on the day is unknown; the model shows the measured jet.'),
  },
  princess: {
    face: p('Princess Fountain: carved block face, width × height above the basin floor', [1.8, 1.55], 'm', 'inferred', 'commonsStevage',
      `${PHOTO}. A travel guide gives a single stone of 2.5 × 1.5 m (unverified).`),
    depth: p('Princess Fountain: depth of the block', 0.75, 'm', 'choice', null, 'Hidden in the wall behind; set to carry the feed channel under its top.'),
    frames: p('Princess Fountain: stepped frames round the central panel, steps a side, depth of each step', [2, 3, 0.035], 'count, count, m', 'inferred', 'commonsStevage',
      `${PHOTO}. Two nested stair-fret frames, each stepping in at the shoulders in three steps, round a recessed trapezoidal panel: with the outer margin, the "series of four indentations" of Doran (p. 15). Depth per step estimated from the shadows (3–4 cm).`),
    panel: p('Princess Fountain: central panel width at the top and at the foot', [0.5, 0.8], 'm', 'inferred', 'commonsStevage', `${PHOTO}.`),
    basin: p('Princess Fountain: basin width, depth out from the face, height of its slab rim above the floor', [0.9, 0.6, 0.38], 'm', 'inferred', 'commonsStevage',
      `${PHOTO}. Cut in slabs, drained through an orifice at one edge of the floor (Doran).`),
    facing: p('Princess Fountain: direction its face looks', 135, '°', 'choice', 'osm',
      'Not recorded. South-east, down the slope of the ground and towards the footway that reaches the OpenStreetMap node from the south; the wall it is set in then runs north-east, towards the supply from the north.'),
    setting: p('Princess Fountain: setting', 'set in a fieldstone retaining wall in clay mortar, in a small paved court with low side walls', '', 'inferred', 'protzen2014',
      'Fieldstone walling meets the block\'s upper corners in the photographs; Inca fountains stand "en un pequeño espacio cerrado" with a narrow entrance (MacLean, via Protzen ch. 3). Court size and walls are a choice.'),
  },
  upper: {
    spout: p('Upper Fountain: spout width, sheet depth, drop, throw', [0.08, 0.01, 1.25, 0.45], 'm', 'measured', 'doranThesis', 'Table 35.'),
    form: p('Upper Fountain: form', 'a plain andesite block flush with the wall, over a large catch basin', '', 'sourced', 'doranThesis',
      'Doran: a large catch basin, buried feed, face flush with the adjacent wall; one buried channel splits to it and the Princess Fountain.'),
    basin: p('Upper Fountain: basin width, depth out from the face, rim height', [1.5, 0.85, 0.3], 'm', 'choice', null, '"Large catch basin" (Doran); sizes a choice.'),
    offset: p('Upper Fountain: distance from the Princess Fountain along the wall, to the north-east', 6.5, 'm', 'choice', 'doranThesis',
      'No coordinate is published; Doran\'s Fig. 23 shows the two side by side north-east of the Rock Fountain and Fountain House.'),
  },
  channels: {
    width: p('Feed channel width, fountain complexes', [0.07, 0.25], 'm', 'measured', 'doranThesis',
      'Table 4, channels C2–C20 (C10 widest at 25 cm); stone-lined on three sides, four where buried.'),
    depth: p('Feed channel depth, fountain complexes', [0.07, 0.25], 'm', 'measured', 'doranThesis', 'Table 4.'),
    slope: p('Channel gradient', 0.02, 'm/m', 'measured', 'doranThesis', 'Typical; range 0.01–0.07 (Table 4). Sollner: 1–2 % in the canals generally.'),
    feed: p('Model channels: main canal and fountain feeds, inner width and depth', [[0.25, 0.2], [0.14, 0.12]], 'm', 'inferred', 'doranThesis',
      'Within Table 4\'s range: the main canal along the foot of the hill like C10, the feeds like C5–C8. Water fills about half the depth (Doran computed capacities at 50–80 %).'),
    route: p('Course of the main canal along the foot of the hill', 'along the OpenStreetMap drain at the foot of Temple Hill, from the Inkamisana south towards the Princess Fountain', '', 'choice', 'osm',
      'OSM way 23812453 (waterway=drain) follows the foot of the hill east of the fountains; Sollner and Doran call the present canals modern in form and the Inca route of the Manyaraki canal unknown.'),
  },
  platformDrop: p('Drop between the Lower Misana platforms', 1.0, 'm', 'sourced', 'doranThesis',
    'Doran p. 14, "approximately one meter", each drop ending in a basin and a buried conduit.'),
  fountainHouse: {
    plan: p('Fountain House: outer length × width', [8.5, 6.2], 'm', 'choice', null,
      'No plan was found. A single rectangular room, as in both of Protzen\'s Inca styles (ch. 15), around the King\'s Bath; set square with the fountain wall.'),
    construction: p('Fountain House: walls', 'adobe on a foundation of semi-dressed stone, clay-plastered', '', 'sourced', 'protzen2014',
      'Ch. 15: his Late Inca style, "edificios de adobe con cimientos de piedra semicanteada en ... el llamado Templo del Agua". Foundation height (1.1 m) and wall height (3.3 m) are a choice.'),
    niches: p('Fountain House: windows inside double-framed, door-size niches', 'two on the south-east front beside the door, one on the north-east end', '', 'sourced', 'protzen2014',
      'Ch. 15 and Fig. 15.8: "nichos de doble marco del tamaño de un portal que enmarcan una ventana". Number and placing a choice; sizes after Protzen\'s Neo-Inca proportions (door-size niche about 1.1 × 2.2 m, frames 0.15 m each, window 0.5 × 0.7 m).'),
    roof: p('Fountain House: roof', 'none: an open fountain court', '', 'choice', 'protzen2014',
      'No roof is recorded. Fountains stand in small enclosed spaces (MacLean, via Protzen ch. 3); the model leaves the court open to the sky over the King\'s Bath.'),
  },
  rockFountain: p('Rock Fountain: three channels cut in the top of a large rock, each with a jet', [3, 0.06, 1.0], 'count, m, m', 'sourced', 'doranThesis',
    'RA, RB, RC (Doran Fig. 19; flows 3–25 gpm). Jet width and drop (1 m) a choice within the fountains\' range; fed today by a modern channel.'),
  inkamisana: {
    face: p('Inkamisana: carved rock face', 'benches and platforms with smooth vertical backs, the lower parts of niches, beds for wall courses, short pegs and conical bumps', '', 'sourced', 'protzen2014',
      'Epilogue, "Inkamisana", Figs. E.7–E.8: on the east and north flanks of Cerro Bandolista, about 150 m north of Manyaraki; the stair-like cuts are beds for the first courses of walls that built the rock up.'),
    extent: p('Inkamisana: length of the carved face, height of its benches and back wall', [27, 3.4], 'm', 'choice', 'osm',
      'Along the break of slope in the elevation model at the east edge of the OpenStreetMap bare-rock area (way 679962829), north of the Inka Misana node, kept east of the Pumatallis terraces. A lower bench 1.0 m and an upper bench 2.3 m above the esplanade, the smooth back wall to 3.4 m, rough rock above. Protzen\'s photograph (Fig. E.7) has no scale.'),
    masonry: p('Inkamisana: wall courses on the carved beds', 'fitted wedge-shaped stones of green andesite and rhyolitic breccia', '', 'sourced', 'protzen2014',
      'Ch. 11 (Fig. 11.12, "piedras-cuña" at Inkamisana), ch. 6 (breccia), ch. 3 (dressed green andesite). Course heights and how far the walls stood are a choice.'),
    fountains: p('Upper Misana fountains', 'fountains 1–3 a cascade of sheets; 4A a jet from a cliff-edge channel; 4B and 4C unfinished', '', 'sourced', 'doranThesis',
      'Doran pp. 4–5: 1–3 in series with sheeting flow, 4A–4C against the cliff, their channels cut along the rock edge. Positions along the face a choice.'),
    lower: p('Lower Misana fountains 6A/6B and 7A/7B: spout widths, drops', [[0.095, 1.06], [0.095, 1.16], [0.1, 1.05], [0.09, 0.97]], 'm', 'measured', 'doranThesis',
      'Tables 31 and 33. Each pair over a rectangular catch basin, sloped to one side and drained through an orifice; 5A and 5B have their spouts left uncut. Pair spacing (0.35 m) a choice.'),
    platforms: p('Lower Misana: platforms over the buried conduits', 3, 'count', 'sourced', 'doranThesis',
      'Doran p. 14: three grassy platforms, each ending in a drop of about 1 m; their sizes (about 22 × 13 m) and layout a choice.'),
    greenStone: p('Green stone lining the floors of channels C7 and C10', true, '', 'sourced', 'doranThesis', 'Doran: "a high status green rock" found lining the channel bottoms.'),
  },
  albedo: {
    andesite: p('Light-grey andesite albedo', [0.27, 0.27, 0.255], 'linear RGB', 'choice', 'protzen2014',
      'Light-grey unaltered andesite (ch. 6); no reflectance is published. Lighter than the town\'s tuff and the pink rhyolite.'),
    greenAndesite: p('Green andesite albedo', [0.12, 0.15, 0.12], 'linear RGB', 'choice', 'protzen2014', 'Strongly altered green andesite (ch. 3, 6); dull grey-green.'),
    breccia: p('Rhyolitic breccia albedo', [0.24, 0.2, 0.15], 'linear RGB', 'choice', 'protzen2014', 'Ochre-yellow with pale grey (ch. 6).'),
    rock: p('Bedrock of the Inkamisana face', [0.17, 0.15, 0.13], 'linear RGB', 'choice', 'protzen2014', 'The grey-brown crag of Fig. E.7, weathered; lighter on the cut faces.'),
    slate: p('Slate lining of the channels', [0.09, 0.09, 0.09], 'linear RGB', 'choice', 'doranThesis', 'Doran: channels lined with impervious slate on three sides.'),
    fieldstone: p('Fieldstone walls in clay mortar', [0.15, 0.13, 0.11], 'linear RGB', 'choice', 'protzen2014', 'Mixed hill stone, as the temple\'s fieldstone but a little darker in the damp of the fountains.'),
    flagstone: p('Flagstone paving of the fountain courts', [0.18, 0.165, 0.15], 'linear RGB', 'choice', 'protzen2014', 'Flat stones of the hill, worn; fountain floors are paved in the comparative record (Machu Picchu, Tipón).'),
    wet: p('Wet stone: albedo factor', 0.55, '', 'choice', null,
      'Wet rock reflects about half to two thirds as much as dry rock (water fills the surface pores). Applied where the water runs or splashes; the panel behind the jet carries dark algae in the photographs.'),
    water: p('Standing water in basins and channels', [0.045, 0.055, 0.06], 'linear RGB', 'choice', null,
      'The river\'s value (landcover) over dark stone: body reflectance plus a diffuse equivalent of reflected sky.'),
    jet: p('Falling water sheet', [0.2, 0.22, 0.24], 'linear RGB', 'choice', null,
      'A thin sheet catches sky and sun from every side and is partly aerated: lighter than standing water, bluish. A diffuse stand-in, since the scene has no specular light.'),
    foam: p('Splash where a jet lands', [0.42, 0.44, 0.45], 'linear RGB', 'choice', null, 'Aerated white water, a small patch.'),
  },
};

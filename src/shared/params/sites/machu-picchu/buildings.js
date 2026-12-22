// The buildings of Machu Picchu's llaqta (tools/bake/parts/llaqta-houses.mjs),
// raised on the building outlines OpenStreetMap traces
// (data/sites/machu-picchu/features/llaqta-buildings.geojson), each on the
// level pad the terrace builder gives it, with the shared building, roof and
// thatch code of Ollantaytambo's town (tools/bake/parts/town.mjs). What is
// not given here (thatch, ridge cap, eave and cords) is the town's
// (src/shared/params/town.js).
import { p } from '../../schema.js';

export const MP_BUILDINGS = {
  title: 'Buildings: Machu Picchu',
  plan: {
    outline: p('Building plans', 'the rectangle of each OpenStreetMap outline, in the frame of its longest side', '', 'sourced', 'osm',
      'OpenStreetMap traces 93 ruins and six building outlines inside the site (llaqta-buildings); 85 of the 99 are rectangles to within 6 % of their area. Where an outline is not (a trapezoid, a slanted end), the rectangle is trimmed from the side where it covers least of the outline, while that strip is less than three quarters covered. The ridge runs along the length.'),
    clearance: p('Building against the ground of its pad: greatest step inside the walls', 0.3, 'm', 'choice', null,
      'Where a traced terrace wall or a neighbouring pad crosses an outline (nine claims after the ground fixes), the building is shortened from the side that clears the crossing with the least loss of floor, by at most `shrink` of its length or depth; a building that cannot be cleared so is left out and reported.'),
    shrink: p('Building against the ground of its pad: greatest share of length or depth given up', 0.35, '', 'choice'),
    gap: p('Least gap between the walls of neighbouring buildings', 0.8, 'm', 'choice', null,
      'Outlines that touch or overlap (rooms of one block traced side by side) are drawn apart to this gap by shortening the smaller building, so each keeps its own walls and roof. Whether such rooms shared a wall and one roof is open (ledger MP4).'),
  },
  wall: {
    thickness: p('Wall thickness at the base', 0.85, 'm', 'measured', 'puelles2020',
      'Puelles, Tomo I p. 432, Table 1: 0.80 m (qolqa at the start of the agricultural zone), 0.85 m (wayrana), 0.90 m (Principal Temple). An outline narrower than this allows (a clear span under clearMin) takes thinner walls, at least minThickness.'),
    clearMin: p('Least clear span inside a building', 1.4, 'm', 'choice', null,
      'Three outlines are 2.4–2.8 m across (ways 844989024, 844865412, 844863628): with 0.85 m walls they would hold no room. Their walls thin to keep this span.'),
    minThickness: p('Least wall thickness, narrow buildings', 0.5, 'm', 'choice', null, 'A coursed fieldstone wall two stones thick.'),
    batter: {
      outer: p('Lean of the outer face from the vertical', 4, '°', 'measured', 'puelles2020',
        'Puelles, Tomo I p. 432, Table 1: faces at 86°00′ (qolqa) to 86°20′ (wayrana, Principal Temple) from the horizontal.'),
      inner: p('Lean of the inner face from the vertical', 0, '°', 'choice', null, 'As at Ollantaytambo: the wall thins upward on its outer face.'),
    },
    eave: p('Wall height to the eave', 2.5, 'm', 'inferred', 'puelles2020',
      'Puelles (Table 1) measured 2.50 m on the wayrana and 2.00 m on a qolqa, against 4.05 m on the Principal Temple. Taken for the houses, whose own heights the sources read do not give.'),
    masonry: p('Masonry of the houses', 'granite fieldstone, split and roughly coursed, in clay mortar', '', 'sourced', 'puelles2020',
      'Puelles (Tomo I p. 418) calls the walls of the lower urban sector "cellular polygonal masonry with mortar"; the stone is the granite of the site\'s boulder field and quarry waste (Astete, Tomo I pp. 316, 321). The faces take the terraces\' granite (MP_TERRACES albedo.granite, measured) and the house stonework\'s stone map (MP_MASONRY).'),
    foot: p('Foot of the walls darkened by splashed soil: height and albedo', [0.4, [0.12, 0.10, 0.08]], 'm, linear RGB', 'choice', null,
      'Rain splashes the soil of the pad up the stone; the colour lies between the granite and the trodden earth.'),
    plaster: p('Interior plaster, albedo', [0.21, 0.15, 0.085], 'linear RGB', 'inferred', 'gibaja2020',
      'Gibaja (Tomo I pp. 329–330) found a plaster of three coats, 2.5 cm in all, with a fine ochre-yellow finish of clay, fine sand and chopped straw under the niches of conjunto 14, room 17, and rooms painted red and yellow in conjunto 36. The houses\' inner faces take the ochre-yellow finish; the outer faces are left as fieldstone. The reflectance is the town\'s yellow ochre (TOWN albedo.plaster, a choice).'),
  },
  roof: {
    pitch: p('Roof pitch', 55, '°', 'measured', 'puelles2020',
      'Puelles (Tomo I p. 430) gives an average gable angle of 55°, measured on the gable walls; the thatch is laid at the same pitch (ledger MP10). Ollantaytambo\'s houses take 57.5°.'),
    rafterSpacing: p('Rafter spacing', 1.0, 'm', 'sourced', 'puelles2020',
      'Roundwood at about 1 m, with cross-purlins of smaller roundwood carrying the thatch of local ichu, combed and renewed often (Puelles, Tomo I pp. 429–432). The rest of the frame (plates on the rebated wall heads, ridge pole, leg frames, lashings) and the thatch follow Ollantaytambo\'s (TOWN roof).'),
  },
  peg: {
    gableSpacing: p('Stone pegs (sarunas) along the gables: spacing up the slope', 1.4, 'm', 'measured', 'puelles2020',
      'Puelles (Tomo I p. 430): ring-headed pegs at about 1.40 m along the gable, and cylindrical pegs set in the outer face, to which the roof was lashed. The model sets cylindrical pegs at this spacing.'),
    diameter: p('Stone peg diameter', 0.18, 'm', 'measured', 'puelles2020', 'Cylindrical pegs 0.18 m across and 0.40 m long, set in the outer face of the gables (Puelles, Tomo I p. 430).'),
    projection: p('Stone peg projection', 0.22, 'm', 'choice', 'puelles2020', 'About half of the 0.40 m peg stands out of the wall.'),
    between: p('Height of the pegs between interior niches, above the niche sill', 0.45, 'm', 'inferred', 'protzen2014', 'As at Ollantaytambo.'),
  },
  door: {
    width: p('Doorway width at the threshold', 0.9, 'm', 'choice', null, 'No door of the houses is measured in the sources read (ledger MP6).'),
    height: p('Doorway height', 1.85, 'm', 'choice', null, 'Leaves a lintel course of about 0.65 m under the 2.5 m eave.'),
    jamb: p('Lean of the door jambs from the horizontal', 87.5, '°', 'measured', 'puelles2020', 'Puelles, Tomo I p. 432: door jambs at 87° to 88°. The doorway narrows to topWidth under the lintel.'),
    count: p('Doorways in a long side: one up to this clear length, two up to the next; beyond it one per the third value', [8, 14, 5], 'm', 'choice', null,
      'Halls longer than about 18 m (two outlines of 20–24 m) take a doorway per 5 m, as the kallanka the sources place near the Guardhouse and gate (Wright and Valencia, Tomo I p. 336).'),
  },
  niche: {
    width: p('Niche width at the base', 0.5, 'm', 'inferred', 'protzen2014', 'Ollantaytambo\'s kancha niche (Protzen ch. 13); none is measured at Machu Picchu in the sources read (ledger MP6).'),
    height: p('Niche height', 0.8, 'm', 'choice', null, 'Lower than Ollantaytambo\'s 0.9 m, under the lower eave.'),
    jamb: p('Lean of the niche jambs from the horizontal', 87, '°', 'measured', 'puelles2020', 'Puelles, Tomo I p. 432: niche and window jambs at 86°30′ to 87°30′.'),
    depth: p('Niche depth', 0.35, 'm', 'inferred', 'protzen2014', 'As at Ollantaytambo.'),
    sill: p('Niche sill height', 1.1, 'm', 'choice', null, 'Ollantaytambo\'s 1.35 m less the 0.5 m lower eave, about.'),
    spacing: p('One niche per this length of back wall; ends: two niches on gable walls deeper than 4 m, one otherwise', 1.6, 'm', 'choice', 'protzen2014',
      'Rows of niches along the inner faces, as Protzen records for kancha houses; the counts in the houses of Machu Picchu are not published in the sources read.'),
  },
  wayrana: {
    guardhouse: p('Guardhouse (Casa del Guardián): three walls, open on one long side', 'open towards the side with most level ground before it', '', 'sourced', 'wrightValencia2000',
      'Wright and Valencia (Tomo I p. 336) describe a three-walled guardhouse on the trail into the site; its roof was re-laid in thatch in the 1990s (Bastante et al., Fig. 28). Which long side is open is read from the pad here, not from a plan.'),
    morteros: p('Wayrana doble of the Mortars group: clear front, side, gable rise above the walls, divider height', [7.10, 7.70, 5.00, 7.50], 'm', 'measured', 'puelles2020',
      'Puelles (Tomo I pp. 435–437): two wayranas back to back under one roof, joined by a divider wall carried to the ridge, walls 0.85 m thick. The model centres a block of 8.8 × 7.7 m (the 7.10 m front between two 0.85 m gables, by the 7.70 m side) on the outline OpenStreetMap names Grupo de los morteros (way 844865413, 10.4 × 8.8 m), its ridge parallel to the outline\'s short side; the 5.00 m gable rise over half the side gives a pitch of about 52°, and the 2.5 m walls plus that rise make the 7.50 m divider.'),
    pillar: p('Wayrana doble: square pillar in the middle of each open front', [1.10, 2.10], 'm', 'measured', 'puelles2020',
      'Puelles (Tomo I p. 436): a central pillar 1.10 × 1.10 m, 2.10 m high. The model carries it up to the wall plate, the remaining 0.55 m a choice (the beam over it is not described).'),
  },
};

// Inca roads outside the towns: the Inca Trail to Machu Picchu, the Inca
// bridge road and the Huayna Picchu stair (tools/bake/road.mjs in Machu
// Picchu's near terrain, tools/bake/drape.mjs on the coarser ground).
// Research: research/empire/2026-12-10-urubamba-inca-roads.md (§5, form) and
// research/empire/2026-12-10-inca-paths-and-stairs.md.
import { p } from './schema.js';

export const ROADS = {
  title: 'Inca roads',
  width: {
    trail: p('Tread of the Inca Trail', 1.75, 'm', 'sourced', 'fejos1944',
      'Fejos measured the Machu Picchu estate roads at 1 to 2.5 m (1944, pp. 54–57); the middle of the range. Quispecusi (2025) gives 1.6–1.8 m for excavated platform roads with a slope cut and a retaining wall.'),
    bridge: p('Tread of the Inca bridge road', 1.2, 'm', 'inferred', 'wrightValencia2000',
      'A narrow branch road on a stone facing across the cliff (Wright and Valencia, in Machupicchu. Investigaciones interdisciplinarias, Tomo I pp. 335–337); the lower end of Fejos\'s range, a little wider than one walker.'),
    wayna: p('Tread of the Huayna Picchu stair', 1.0, 'm', 'sourced', 'osm', 'OpenStreetMap way 42871036, width=1.'),
  },
  paving: p('Paving blocks', 0.33, 'm', 'measured', 'fejos1944',
    'Flat granite blocks about a third of a metre across (Fejos 1944); the size of the cells the shader draws on the tread (src/render/bakedMaterial.js, flags).'),
  riser: p('Stair riser', 0.2, 'm', 'measured', 'quispecusi2025',
    'Excavated road stairs on 30–40° slopes (Quispecusi 2025). Each flight takes its rise in whole steps, so its risers fall between 0.18 and 0.22 m, the same within a flight.'),
  ramp: p('Steepest paved slope without steps', 0.12, '', 'choice', null,
    'Flights gentler than this are paved slopes; steeper ones are stairs of the riser, their treads 1.7 m deep and less (1 m at a gradient of 0.2, the excavated roads\' treads; Quispecusi 2025). Inca builders kept a road at a steady gradient and stepped it only where the slope required (research/empire/2026-12-10-inca-paths-and-stairs.md).'),
  gradient: {
    trail: p('Steepest flight of the trail', 0.9, '', 'choice', null,
      'About 42°: the profile follows the hillside in flights of one gradient each, about 10 m long, held to this; the ground the elevation model gives under the trail rarely asks for more.'),
    wayna: p('Steepest flight of the Huayna Picchu stair', 1.3, '', 'choice', null,
      'About 52°. Over the elevation model the traced stair (OpenStreetMap way 42871036) falls 70 m from the saddle and then climbs 240 m in about 250 m of plan, on a face the terrain raises to the peak\'s surveyed height (tools/bake/parts/terrain.mjs); its legs cross that face at ROADS.switchback.gradient, and a flight may steepen to this where the turns crowd.'),
  },
  switchback: {
    gradient: p('Gradient of a switchback leg', 1.0, '', 'choice', null,
      'Where the hill along a traced road climbs more steeply than this, the road is walked again up the face in legs across it at this gradient (45°, steps as deep as they are high), turning back on itself (tools/bake/road.mjs, zigzag). Inca builders zigzagged roads up faces too steep for one flight (research/empire/2026-12-10-inca-paths-and-stairs.md); the traced line\'s own turns on Huayna Picchu are finer than the 7.5 m terrain resolves.'),
    half: p('Reach of a switchback leg either side of the line', 7, 'm', 'choice', null,
      'The legs turn back 7 m either side of the traced line, smoothed (σ ≈ 7 m), and stay at least 5 m apart along it: as wide as the traced turns on Huayna Picchu\'s upper face.'),
  },
  flight: p('Length of a flight', 10, 'm', 'choice', null, 'Knots of the profile about this far apart, and at every turn sharper than 40°, where the flight takes a level landing 2 m long.'),
  wall: {
    thickness: p('Retaining wall of the road, thickness at the top', 0.45, 'm', 'measured', 'quispecusi2025',
      'Dry-stone wall 1.05 m high and 0.45 m wide on an excavated platform road (Quispecusi 2025). Fejos: mountainside roads are not cut in but built up on the outer side with a well-built wall, 8 m or more high on the steepest ground (1944, pp. 54–57).'),
    batter: p('Batter of the retaining wall', 0.12, 'm/m', 'choice', null, 'The face leans back 12 cm a metre, as the storehouse path\'s walls at Ollantaytambo.'),
    max: p('Highest retaining wall', 8, 'm', 'sourced', 'fejos1944', '"8 m or more" on the steepest slopes (Fejos 1944): the profile keeps the wall within this at its line, 1.6 m out from the road\'s centre, and pulls the tread into the hill where it would need more; at the outer foot of the steepest gully crossings the ground falls further, and walls reach about 10 m there.'),
    drop: p('Fall below the tread that takes a wall', 0.5, 'm', 'choice', null,
      'Where the hill a metre beyond the tread\'s edge lies further below it, a wall holds the edge; above that, an earth fill slope. Where it falls this far plus 0.8 m on both sides, both are walled: a causeway (raised 0.67–2 m with a wall each side across flats and swamps; Fejos 1944).'),
  },
  drain: p('Drain channel beside the stairs', 0.18, 'm', 'inferred', 'fejos1944',
    'Fejos: staircases carry a small drain channel beside them (1944, pp. 54–57); its width a choice. Along the uphill edge of every flight of steps, a stone bed 10 cm below the treads.'),
  shoulder: p('Shoulder beside the tread', 0.8, 'm', 'choice', null,
    'Trodden earth between the paving and the cut bank, the same level as the tread: where the bank begins.'),
  cut: {
    earth: p('Slope of a bank cut in earth', 1.3, 'm/m', 'choice', null, 'About 52°, as the storehouse path\'s.'),
    rock: p('Slope of a cut in the granite', 4, 'm/m', 'inferred', 'fejos1944',
      'About 76°: Fejos found bedrock outcrops cut down to the road\'s surface; where the near terrain\'s rock share exceeds a half (tools/bake/parts/terrain.mjs, groundCover), the bank is the cut rock.'),
  },
  fill: p('Slope of an earth fill', 0.7, 'm/m', 'choice', null, 'About 35°, the angle of repose of loose fill.'),
  gap: p('Gap in the Inca bridge road', 6, 'm', 'choice', null,
    'The road\'s stone facing breaks off and two or three logs span the gap (Wright and Valencia, in Tomo I pp. 335–337); its length and the logs\' a choice, the logs 0.25 m thick.'),
  verge: p('Worn verge of the trail on the coarse ground', 1.2, 'm', 'choice', null,
    'Where the ground is drawn at 30 or 45 m (tools/bake/drape.mjs), the trail is a strip of its tread with a verge each side fading into the ground: trodden earth and cleared scrub.'),
};

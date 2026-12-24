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
    'Flat granite blocks about a third of a metre across (Fejos 1944). The surface takes the stone map of the terrace walls (src/render/stones.js: split granite, most stones 0.17–0.55 m, a few larger), laid along the road, with soil and moss in its joints (src/render/bakedMaterial.js, road); the tread worn paler along its middle.'),
  riser: p('Stair riser', 0.2, 'm', 'measured', 'quispecusi2025',
    'Excavated road stairs on 30–40° slopes (Quispecusi 2025). Each flight takes its rise in whole steps, so its risers fall between 0.18 and 0.22 m, the same within a flight.'),
  ramp: p('Steepest paved slope without steps', 0.12, '', 'choice', null,
    'Flights gentler than this are paved slopes; steeper ones are stairs of the riser, their treads 1.7 m deep and less (1 m at a gradient of 0.2, the excavated roads\' treads; Quispecusi 2025). Inca builders kept a road at a steady gradient and stepped it only where the slope required (research/empire/2026-12-10-inca-paths-and-stairs.md).'),
  gradient: {
    trail: p('Steepest flight of the trail', 0.9, '', 'choice', null,
      'About 42°: the profile follows the hillside in flights of one gradient each, about 10 m long, held to this; the ground the elevation model gives under the trail rarely asks for more.'),
    wayna: p('Steepest flight of the Huayna Picchu stair', 1.5, '', 'choice', null,
      'About 56°. Over the elevation model the stair (OpenStreetMap way 42871036, laid on the model\'s ground by tools/road-route.mjs with turns where the face is steeper than a stair) falls 70 m from the llaqta to the saddle and climbs 260 m; a flight may steepen to this where the turns crowd.'),
  },
  switchback: {
    landing: p('Landing at a switchback\'s turn', 1, 'm', 'choice', null,
      'Where the Huayna Picchu stair turns back on itself, the turn is one deep step rather than the trail\'s 2 m landing: the legs climb about as steeply as the stair can, and every level metre at a turn steepens the flights between.'),
    wall: p('Highest wall under the Huayna Picchu stair', 4, 'm', 'choice', null,
      'Where the face falls away under a leg so far that its wall would pass this, the stair is cut into the face instead: on a face of 60° the stair runs on a ledge, part cut and part built, rather than on a high wall.'),
  },
  flight: p('Length of a flight', 10, 'm', 'choice', null, 'Knots of the profile about this far apart, and at every turn sharper than 40°, where the flight takes a level landing 2 m long.'),
  wall: {
    thickness: p('Retaining wall of the road, thickness at the top', 0.45, 'm', 'measured', 'quispecusi2025',
      'Dry-stone wall 1.05 m high and 0.45 m wide on an excavated platform road (Quispecusi 2025). Fejos: mountainside roads are not cut in but built up on the outer side with a well-built wall, 8 m or more high on the steepest ground (1944, pp. 54–57).'),
    batter: p('Batter of the retaining wall', 0.05, 'm/m', 'inferred', 'wright2021', 'The outer walls of Inca roads are often vertical, without the sloping pitch of other Inca work (Wright 2021, §3.6); the small number a choice.'),
    max: p('Highest retaining wall', 8, 'm', 'sourced', 'fejos1944', '"8 m or more" on the steepest slopes (Fejos 1944): the profile keeps the wall within this where it stands, just beyond the tread\'s edge, and pulls the tread into the hill where it would need more. Where the road crosses a gully the wall is held lower (ROADS.crossing.wall).'),
    drop: p('Fall below the tread that takes a wall', 0.5, 'm', 'choice', null,
      'Where the hill a metre beyond the tread\'s edge lies further below it, a wall holds the edge; above that, an earth fill slope. Where it falls this far plus 0.8 m on both sides, both are walled: a causeway (raised 0.67–2 m with a wall each side across flats and swamps; Fejos 1944).'),
  },
  crossing: {
    wall: p('Highest wall where the road crosses a gully', 4.5, 'm', 'choice', null,
      'The stepped road from Wiñay Wayna to Machu Picchu follows the contour (Gasparini and Margolies, fig. 292), and a road crossing a hollow needs a culvert or a causeway with a drain (Wright 2021; research/empire/2026-12-10-inca-paths-and-stairs.md); Fejos\'s walls of 8 m and more stand on mountainsides (1944, pp. 54–57). Where the profile would hold more in a dip of the hillside, the line bends up into the gully (ROADS.crossing.bend), steps down into it, and keeps its wall below this.'),
    bend: p('Furthest the road bends up into a gully', 12, 'm', 'choice', null,
      'Across the slope, at the gully\'s floor, tapering out over about 10 m each side: the re-entrant a contouring road makes. Where the ground still asks for more, the road steps down into the gully instead.'),
    fill: p('Fill over a gully\'s floor', 1, 'm', 'choice', null,
      'The height the road may stand above the floor at its uphill edge where it crosses a gully: enough for a culvert.'),
  },
  // Terrain v2 (tools/bake/terrain2/): the trail over its re-entrants.
  causeway: {
    fill: p('Fill over a gully\'s floor on the Inca Trail (terrain v2)', 4, 'm', 'choice', null,
      'With ROADS.crossing the trail followed the hillside down into every re-entrant wider than about 16 m and climbed straight out of it: a V in the profile up to 7 m deep within 40 m, which no contouring Inca road makes. Terrain v2 judges each crossing by the line the trail would take from rim to rim: it bends up into the re-entrant (as far as ROADS.crossing.bend allows) until that line stands no more than this above the floor, and keeps its grade across on a causeway walled on both sides with a culvert at the lowest point (Fejos 1944; Wright 2021). Its profile no longer steps down to the floor; in the bake the trail\'s worst dip within 30 m fell from 7 m to under 1 m.'),
    wall: p('Highest wall where the Inca Trail crosses a gully (terrain v2)', 6, 'm', 'choice', null,
      'The causeway\'s wall on its downhill side; below Fejos\'s 8 m on mountainsides (1944, pp. 54–57).'),
    dip: p('Widest re-entrant the trail crosses on its line (terrain v2)', 20, 'm', 'choice', null,
      'Half the width of a dip in the hillside that the profile bridges rather than follows (ROADS default 8 m, a gully of 16 m): re-entrants of up to 40 m, the V-dives found on the trail below Intipunku.'),
  },
  drain: p('Drain channel beside the stairs', 0.18, 'm', 'inferred', 'fejos1944',
    'Fejos: staircases carry a small drain channel beside them (1944, pp. 54–57); its width a choice. Along the uphill edge of every flight of steps, a stone bed 10 cm below the treads.'),
  shoulder: p('Shoulder beside the tread', 0.4, 'm', 'choice', null,
    'Trodden earth between the paving and the cut bank, the same level as the tread: where the bank begins.'),
  cut: {
    band: p('Furthest the road is cut into the hillside', 0.4, 'm', 'inferred', 'fejos1944',
      'Measured at the tread\'s uphill edge. Mountainside roads were not cut in but built up on the outer side (Fejos 1944, p. 54), so the profile may lie only this far below the hillside there, except through a crest narrower than about 16 m; how far is a choice.'),
    earth: p('Slope of a bank cut in earth', 1.3, 'm/m', 'choice', null, 'About 52°, as the storehouse path\'s.'),
    rock: p('Slope of a cut in the granite', 4, 'm/m', 'inferred', 'fejos1944',
      'About 76°: Fejos found bedrock outcrops cut down to the road\'s surface; where the near terrain\'s rock share exceeds a half (tools/bake/parts/terrain.mjs, groundCover), the bank is the cut rock.'),
  },
  fill: p('Slope of an earth fill', 0.7, 'm/m', 'choice', null, 'About 35°, the angle of repose of loose fill.'),
  gap: p('Gap in the Inca bridge road', 4, 'm', 'inferred', 'wrightValencia2000',
    'The road\'s stone facing has a slot in it that logs span (Wright and Valencia, in Tomo I pp. 335–337). The 5 to 6 m given in guidebooks are not measured; the size of the facing\'s stones and the timbers in photographs suggests 2.5 to 4 m.'),
  gapDrop: p('Drop under the log crossing', 6, 'm', 'inferred', 'wrightValencia2000',
    'Photographs show a slot cut into the top of one high wall, about 1.6 times as deep as wide, its ends squared, rock at its back and the wall running on below it. The road is level across the gap and 0.6 m past it, so the logs lie level from end to end, and runs on 12 m past the crossing, the length of the bridge\'s far approach the traced line leaves out.'),
  bench: {
    lift: p('Fill the road takes over a stream on coarse ground', 0.9, 'm', 'choice', null,
      'Where the ground is drawn at 7.5 to 45 m (the corridor, the slopes round Ollantaytambo), the road is a bed of its own laid over the ground, walled on each side down to it; at a stream it rises this far, on a short walled fill with a culvert (Fejos 1944, p. 54: raised roads of two-thirds to two metres with a wall each side; Wright 2021: culverts).'),
    width: p('Tread of the left-bank road', 1.8, 'm', 'inferred', 'quispecusi2025',
      'Excavated platform roads are 1.6–1.8 m wide (Quispecusi 2025); von Hagen gives six feet for the road down the Urubamba gorge (1955).'),
  },
  tunnel: {
    length: p('Length of the trail\'s tunnel', 20, 'm', 'measured', 'fejos1944',
      'About halfway between Phuyupatamarka and Sayacmarca, through solid granite along a cleft (1944, p. 56); half of it on each slope. In the model the ends stand as far apart as the elevation model\'s two benches allow, so the western half is a little shorter.'),
    width: p('Floor of the tunnel', 2, 'm', 'measured', 'fejos1944', 'At the eastern mouth.'),
    height: p('Height of the tunnel over its floor', 2.6, 'm', 'choice', null, 'Not given by Fejos; a man with a load passes.'),
    east: p('Slope of the tunnel\'s eastern half', 8.5, '°', 'measured', 'fejos1944', 'p. 56.'),
    west: p('Slope of the tunnel\'s western half', 37.5, '°', 'measured', 'fejos1944',
      'p. 56, with eight steps cut in the rock and two of blocks. Ten steps over the whole half would be 0.6 m each; the model gives it a flight of ordinary risers.'),
    opening: p('Opening between the tunnel\'s halves', 0.66, 'm', 'measured', 'fejos1944', 'A gap in the roof between the two halves, about two thirds of a metre.'),
  },
  bridge: {
    width: p('Floor of a bridge', 1.2, 'm', 'inferred', 'squier1877', 'The rope bridge at Ollantaytambo in 1865 was about four feet wide (Squier 1877); that the Inca bridge was alike is an inference.'),
    sag: p('Sag of a suspension bridge over its span', 0.09, '', 'inferred', 'squier1877', 'The Apurímac bridge sagged 12 to 15 feet in 148 (Squier 1877, p. 545).'),
    rail: p('Hand cable over the floor of a suspension bridge', 0.95, 'm', 'choice', null, 'Two smaller cables, one each side, at the height of a hand (Squier 1877, p. 545); the height a choice.'),
  },
  route: {
    gradient: p('Laying out a road: cost of its gradient (weight of its square; gradient from which it grows faster, and that weight)', [6, 0.45, 30], '', 'choice', null,
      'tools/road-route.mjs, the cost of a metre of road over a level one. The road keeps to the contour with moderate gradients and takes a climb it must make in one steep flight, steps rather than loops (Fejos 1944, pp. 54–57): with these weights a climb is cheapest at about 0.4.'),
    slope: p('Laying out a road: slope of the hillside across it from which it costs more, and the weight', [0.7, 1.5], '', 'choice', null, 'The outer wall grows with the slope.'),
    sheer: p('Laying out a road: slope of a face the road keeps off, and the weight', [1.2, 12], '', 'choice', null,
      'Above about 50° a road stands on a ledge or a high wall. Such stretches exist (walls of 8 m and more on the steepest ground, "along steep cliffs", Fejos 1944, pp. 54–57), but only where no gentler way leads on.'),
    bank: p('Laying out a road: how near it comes to the edge of a river\'s channel', 5, 'm', 'choice', null, 'Its own half width and wall, over the reach of the floods.'),
    river: p('Laying out a road: half the width of a river it does not enter', 25, 'm', 'choice', null, 'Crossed at a bridge only.'),
  },
  verge: p('Worn verge of the trail on the coarse ground', 1.2, 'm', 'choice', null,
    'Where the ground is drawn at 30 or 45 m (tools/bake/drape.mjs), the trail is a strip of its tread with a verge each side fading into the ground: trodden earth and cleared scrub.'),
};

// The two outworks on Machu Picchu's approaches, Intipunku and the Inca
// Bridge (tools/bake/approaches.mjs, tools/bake/parts/approaches.mjs; their
// plans in data/sites/machu-picchu/approaches.json; evidence
// research/machu-picchu/2026-12-23-intipunku-and-inca-bridge.md). No survey
// of either has been found: sizes are read off photographs against people
// and stones unless noted. Imported by path, like the water, so that the
// other sites' bakes do not read it.
import { p } from '../../schema.js';

export const MP_APPROACHES = {
  title: 'Intipunku and the Inca Bridge: Machu Picchu',
  intipunku: {
    size: p('Intipunku: length and width of the platform, bearing of its long axis', [26, 10.5, 35], 'm, m, °', 'measured', 'osm',
      'The outline of way 614955542, traced by hand; good to about 2 to 3 m.'),
    floor: p('Intipunku: level of its floor in the model', 2683.5, 'm a.s.l.', 'choice', 'copernicusDem',
      'The sign at the gate gives 2,720 m. The elevation model has the place about 35 m lower and smooths its saddle into a rounded spur; the gate stands at the model\'s level, so that the trail and the hillside meet it.'),
    wall: p('Intipunku: height of the room\'s walls and of the tallest pier; thickness', [3, 3.2, 0.85], 'm', 'inferred', 'outworks2020',
      'The piers stand 3 to 3.5 m over the head of the stair beside people; the room\'s walls about 2.5 m today. They are drawn to one head, which a roof needs. How much was rebuilt is not known (MP395).'),
    batter: p('Intipunku: lean of the walls\' faces', 0.045, '', 'inferred', 'outworks2020', 'The piers narrow upwards, so that the opening at the stair is wider at the head than the piers\' feet leave it.'),
    niche: p('Intipunku: niches: width at the sill and at the head, height, sill, depth', [0.42, 0.34, 0.5, 1.35, 0.32], 'm', 'inferred', 'outworks2020', 'Trapezoidal niches are recorded (Tomo II p. 238); sizes from photographs.'),
    roof: p('Intipunku: diameter of the beam and post on the open side of the niched room', 0.2, 'm', 'inferred', 'outworks2020',
      'No roof is recorded. A niched room behind a front of piers is the form of a wayrana, a hall open on one side, and one stood by the Inca Bridge (Tomo I p. 191); hipped, since no gable stands. Whether it was roofed is open (MP396).'),
    earth: p('Intipunku: brightness of the trodden floor (share of the dry bare soil)', 0.9, '', 'choice', null, 'As the packed earth of the Sacred Plaza.'),
    heap: p('Stone heap at the pass: number of stones, their size', [320, 0.12], 'm', 'inferred', 'garcilaso1609',
      'Travellers left a stone at the head of a climb (Garcilaso II, 4). None is recorded here; the custom is Andean, the place a choice.'),
  },
  bridge: {
    facing: p('Inca Bridge: height of the facing at the slot and at its ends, its lean', [12, 1.6, 0.045], 'm, m', 'inferred', 'wrightValencia2000',
      'The facing stands about 3.3 slot widths high in photographs: 8 to 13 m. Guidebooks give 20 m, without a survey.'),
    logs: p('Inca Bridge: timbers over the slot: number, length, diameter', [4, 6.5, 0.2], 'm', 'inferred', 'wrightValencia2000',
      'A movable crossing of logs (Tomo I pp. 335–337). Three or four timbers lie there today, two to two and a half times as long as the slot is wide; these are replacements.'),
    tenons: p('Inca Bridge: stones left standing out of the facing: projection, spacing along a row', [0.28, 1.1], 'm', 'inferred', 'wrightValencia2000',
      'Slanting rows of projecting stones show on both sides of the slot in photographs; taken as the masons\' footholds.'),
    parapet: p('Parapet of the bridge road: height, thickness, size of its openings', [0.95, 0.42, 0.38], 'm', 'sourced', 'outworks2020',
      'A wall on the side of the precipice which in places has windows a few centimetres above the road (Tomo II p. 238); sizes from a photograph.'),
  },
};

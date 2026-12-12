// Levels of Machu Picchu's llaqta measured from the CAST laser scans
// (data/sites/machu-picchu/levels/, made by tools/cast/; research note
// research/machu-picchu/2026-12-12-cast-levels.md). Not read by the bake yet:
// they are for the level-network stage. Heights above sea level carry the
// Copernicus model's error (each mesh takes the model's median under it);
// differences within one scan are measured.
import { p } from '../../schema.js';

const reg = (what, value, note) => p(`Placement of the CAST mesh of the ${what}: rotation about up, centre x, centre -z, vertical shift`, value, '(deg, m, m, m)', 'inferred', 'cast2009', note);

export const MP_LEVELS = {
  title: 'Measured levels: Machu Picchu',
  // Each mesh is in its own unlevelled scanner frame. It is levelled by its
  // floors or its walls, fitted in plan to the OpenStreetMap outline of its
  // structure and shifted to the median of the Copernicus model under it. The
  // fit leaves half-turn ambiguities; the rotation chosen for each, and why,
  // is in tools/cast/register.py (CHOICE), the full transforms in
  // data/sites/machu-picchu/levels/cast-levels.json.
  registration: {
    templeSun: reg('Temple of the Sun', [26.52, 87.29, -85.39, 2428.94], 'Walls 0.54 m (median) from the Torreón\'s outline (way 1436032059); a clear best rotation. Confidence high.'),
    principalTemple: reg('Principal Temple', [111.65, 16.92, -26.82, 2440.83], 'Walls 0.35 m from the outlines (ways 844865406, 1436032057); of the two rotations a half turn apart, the one with the open side to the Sacred Plaza. Confidence medium.'),
    waterMirrors: reg('Water Mirrors Room and Knob Room (one scanner frame)', [20.03, 109.48, 3.71, 2430.51], 'Walls 0.65 m from the outline holding the Espejos de Agua point (way 844865415); of the two rotations a half turn apart, the one that puts the Knob Room among the Mortars group. Confidence medium (the Knob Room medium-low).'),
    intiwatana: reg('Intiwatana', [181.63, 1.95, 29.61, 2410.67], 'Walls 0.71 m from the OSM walls round the summit; the rotation that correlates with the elevation model. Position along the ridge uncertain by a few metres; the elevation model reads the hill too low. Confidence medium.'),
    templeCondor: reg('Temple of the Condor and Plaza del Pisonay', [341.03, 111.58, -33.12, 2336.56], 'The outline does not constrain the 44 × 47 m scan (4.1 m); the rotation that correlates best with the elevation model, which puts its level lawn with the tree on two thirds of the Pisonay outline. Plan uncertain by about 5 m. Confidence medium-low.'),
  },
  torreonWall: p('Temple of the Sun (Torreón): wall tops above its floor', [2.65, 3.2], 'm', 'measured', 'cast2009',
    'p90 and highest wall top over the floor inside the enclosure (2,438.56 m on the elevation model\'s datum). Tomo I p. 65 gives "almost 3 m" at the greatest height. Outside, the curved wall\'s foot on the east lies 3.6 m below the floor, on the rock over the Royal Tomb.'),
  principalTempleWall: p('Principal Temple: wall tops above its floor', 3.8, 'm', 'measured', 'cast2009',
    'p90 of the tops of the three walls over the floor (2,441.46 m on the datum); the floor is level with the Sacred Plaza before it within 0.1 m (2,441.53 m, median of the scanned plaza).'),
  waterMirrorsWall: p('Water Mirrors Room: wall tops above its floor', 2.8, 'm', 'measured', 'cast2009', 'p90 of the tops over the floor (2,427.90 m on the datum).'),
  pisonay: p('Plaza del Pisonay: its level against the ground round it (north, west, east, south)', [1.3, 1.7, -1.4, -2.9], 'm', 'measured', 'cast2009',
    'Medians 1-4 m outside the level lawn (505 m², level to 0.08 m) minus the lawn: higher on the north and west, lower on the east and south. Astete gives the plaza as 35 × 17 m, excavated (Tomo I p. 321). The current model sets it 3.6 m higher than the scan does on the same datum.'),
  intiwatanaRiser: p('Intihuatana hill: riser of the terrace wall on its east flank', 2.25, 'm', 'measured', 'cast2009',
    'The step OSM ways 1460878298 and 1460878299 both find (2.30 and 2.19 m; the two lines lie 1-3 m apart and fall on the same wall); the other walls round the summit were not found within 3.5 m of their lines. The current model gives 1.58 m here. Ground relief inside the scan 4.6 m (2nd-98th percentile).'),
};

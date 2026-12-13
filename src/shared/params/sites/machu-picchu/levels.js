// Levels of Machu Picchu's llaqta measured from the CAST laser scans
// (data/sites/machu-picchu/levels/, made by tools/cast/; research notes
// research/machu-picchu/2026-12-13-cast-whole-site.md and, for the first
// mesh-only stage, 2026-12-12-cast-levels.md). Not read by the bake yet:
// they are for the level-network stage. The registered 2005 cloud gives one
// frame for the whole llaqta; its heights above sea level carry the datum
// taken from the Copernicus model (about ±0.5 m on the whole), differences
// within it are measured.
import { p } from '../../schema.js';

const mesh = (what, value, note) => p(`Correction to the 2009 placement of the CAST mesh of the ${what}, from its fit to the 2005 cloud: rotation about up, shift east, shift north, shift up`, value, '(deg, m, m, m)', 'measured', 'cast2005', note);

export const MP_LEVELS = {
  title: 'Measured levels: Machu Picchu',
  // The 2005 cloud (MP2005_GR.txt) is in the frame of its first scanner,
  // unlevelled and not georeferenced. scene (E, N, U) = Rz(rotation) .
  // level . p + offset; the full matrices are in
  // tools/cast/registration-2005.json and the dataset's cast-levels.json.
  registration: {
    levelling: p('Tilt of the 2005 cloud\'s frame, removed by the mode of its floor normals (tilt, azimuth in the raw frame)', [1.265, -15.7], '(deg, deg)', 'measured', 'cast2005',
      'Mode of 17,998 floor patches (4,750 in the mode); the two halves of the cloud agree to 0.009°. Terrace treads and floors left after it show a common residual of about 0.5°, but treads also slope 2-4 % along their length by design or settlement, so the residual is not removed. The Condor mesh, levelled by its own floors, agrees with the cloud to 0.45°.'),
    plan: p('Rotation about up and offset (east, north) of the levelled 2005 cloud into the scene frame', [21.768, 180.40, -142.44], '(deg, m, m)', 'inferred', 'cast2005',
      'ICP of the cloud\'s wall points to OSM building outlines, walls and retaining walls inside the llaqta, started from an identification (the Main Plaza lawn, the Intihuatana hill, the Pisonay lawn with its tree through the 2009 Condor mesh, the Torreón\'s curved wall); scale held at 1. OSM to cloud: median 0.59 m, 61 % within 1 m; by sector 0.24-0.72 m, the eastern terraces 1.1 m, the Sacred Plaza 2.2 m and the north plaza 1.6 m. Buildings alone give 22.06° and (180.89, -142.61). With scale free OSM prefers 0.944: its llaqta is about 5 % larger than the scan, so sector shifts reach 3 m (the Sacred Rock 6-9 m).'),
    datum: p('Vertical offset of the levelled cloud: scene height of the cloud\'s origin', 2432.73, 'm', 'inferred', 'copernicusDem',
      'Median of the Copernicus GLO-30 model minus the cloud at its 11 nodes over open ground inside the llaqta (sd 1.66 m). Fountain #1 (2,437 m, Wright 2021) is not identifiable in the cloud as a structure; the passage between the Torreón and the Royal Residence where it lies reads 2,436.6-2,439.5 m on this datum, consistent with it. The model is not usable for the vertical scale (DEM against cloud regression slope 0.69: it smooths the hill and the terraces).'),
    intiwatana: mesh('Intiwatana', [-159.94, -5.13, -12.21, 19.77], '89.6 % of the mesh within 10 cm of the cloud (median 3.1 cm), scale 1.0004, tilt against the cloud 0.56°. The 2009 placement was a half turn wrong, and the elevation model, which has no hill, set it 19.8 m low.'),
    principalTemple: mesh('Principal Temple', [-1.49, -3.01, 8.93, 4.69], '80.4 % within 10 cm (median 3.4 cm), scale 1.0003. Its 2009 levelling by the floors was 3.8° off, which the settled floors explain.'),
    templeCondor: mesh('Temple of the Condor and Plaza del Pisonay', [-18.03, -0.99, 2.59, 2.24], '68.7 % within 10 cm (median 3.6 cm), scale 1.0000, tilt 0.45°.'),
    notPlaced: p('2009 meshes not placed in the cloud', ['Temple of the Sun', 'Water Mirrors Room', 'Knob Room'], '', 'measured', 'cast2005',
      'Best fits 8 %, 29 % and 30 % within 10 cm: the 2005 scanners saw the Torreón and the rooms of the Mortars group from too far or not at all. Their 2009 placements (2026-12-12 note) stand, with the elevation model\'s datum.'),
  },
  mainPlaza: p('Main Plaza: level of the lawn (median, p10, p90)', [2436.83, 2436.6, 2438.9], 'm', 'measured', 'cast2005',
    'Ground cells inside the plaza outline (coverage 99 %); the p90 is its upper level. On the cloud\'s datum, so about level with Fountain #1 (2,437 m; 2,436.6-2,439.5 m here). The current model has 2,437.03.'),
  fountainStair: p('Stair of the fountains: drop over the first 55 m of the cascade', 17.9, 'm', 'measured', 'cast2005',
    'From the passage between the Torreón and the Royal Residence (2,439.5 m) north and then east down OSM stair 844863616 to 55 m along (about 2,421.6 m). Archaeology 2013 gives 19.8 m over 55 m; the positions of Fountains 1 and 16 are not traced, so the path is inferred. The OSM stair itself falls 30 m over its 58 m (2,452.3 to 2,422.5).'),
  torreonWall: p('Temple of the Sun (Torreón): wall tops above its floor (p90, p98)', [2.71, 3.70], 'm', 'measured', 'cast2005',
    'Tops within 0.9 m of the OSM outline (way 1436032059) over the floor inside (2,439.57 m, coverage 39 %). Tomo I p. 65 gives "almost 3 m" at the greatest height; the 2009 mesh gave 2.65 and 3.2 m.'),
  principalTempleWall: p('Principal Temple: wall tops above its floor (p90, p98)', [3.73, 4.13], 'm', 'measured', 'cast2005',
    'Tops within 0.9 m of the OSM outline (way 1436032057) over its floor (2,445.94 m). Puelles gives walls of 4.05 m. The floor is level with the Sacred Plaza platform beside it (way 844865406, 2,445.90 m).'),
  waterMirrorsWall: p('Water Mirrors Room: wall tops above its floor', 2.8, 'm', 'measured', 'cast2009', 'p90 of the tops over the floor in the 2009 mesh (not placed in the 2005 cloud).'),
  pisonay: p('Plaza del Pisonay: level of the lawn (median, p10, p90)', [2427.74, 2427.67, 2427.88], 'm', 'measured', 'cast2005',
    'Coverage 97 %; level to 0.2 m. The current model sets it at 2,429.15 (1.4 m high). Astete gives the plaza as 35 × 17 m, excavated (Tomo I p. 321).'),
  fieldRiser: p('Agricultural terraces: riser (ground 1.5 m either side) and wall top above the tread below (medians)', [3.64, 2.83], 'm', 'measured', 'cast2005',
    '33 field terrace walls with coverage of 30 % or more; risers p10-p90 2.1-6.2 m. Bingham 1913 gives terrace walls averaging "about 8 feet" (2.4 m): the wall tops agree within 0.4 m; the riser exceeds them where the treads are narrow and slope. The current model\'s risers on the same walls: median 2.1 m.'),
  platformRiser: p('Urban platform and terrace walls: riser (median, p10, p90)', [3.42, 2.07, 4.73], 'm', 'measured', 'cast2005',
    '94 walls with coverage of 30 % or more; the current model gives 2.1 m (0.9-3.8 m) on all measured walls, so its steps are too low by about a metre and a half.'),
  intiwatanaRiser: p('Intihuatana hill: riser of the terrace wall on its east flank (OSM ways 1460878298, 1460878299)', 4.8, 'm', 'measured', 'cast2005',
    '4.74 and 4.81 m (44 and 41 stations). The 2009 measurement (2.25 m) came from the mesh placed a half turn wrong. The current model gives 1.58 m.'),
};

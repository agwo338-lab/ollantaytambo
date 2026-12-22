// Levels of Machu Picchu's llaqta measured from the CAST laser scans
// (data/sites/machu-picchu/levels/, made by tools/cast/; research notes
// research/machu-picchu/2026-12-13-cast-whole-site.md and, for the first
// mesh-only stage, 2026-12-12-cast-levels.md). The bake's level network
// (tools/bake/parts/llaqta.mjs, tools/bake/llaqta/, tools/bake/measured.mjs)
// reads them under `network`. The registered 2005 cloud gives one
// frame for the whole llaqta; its heights above sea level carry the datum
// taken from the Copernicus model (about ±0.5 m on the whole), differences
// within it are measured.
import { p } from '../../schema.js';

const mesh = (what, value, note) => p(`Correction to the 2009 placement of the CAST mesh of the ${what}, from its fit to the 2005 cloud: rotation about up, shift east, shift north, shift up`, value, '(deg, m, m, m)', 'measured', 'cast2005', note);

export const MP_LEVELS = {
  title: 'Measured levels: Machu Picchu',
  // The level network: one level per face of the wall network (terrace, court,
  // plaza, building platform), solved by weighted least squares with the scan's
  // levels as data (tools/bake/llaqta/faces.mjs).
  network: {
    method: p('Levels of the llaqta', 'one level per terrace tread, plaza and building platform; the scan\'s levels of treads, risers, floors and plazas as weighted data, the scan\'s ground (its holes filled from the ground round them) as the data of every tread, the elevation model only where the scan has nothing within reach; solved together by weighted least squares', '', 'measured', 'cast2005',
      'Each tread is levelled to the scan\'s ground over it (every 1.5 m, from 1 m behind the wall, weight one a sample); a wall the scan measured adds its tread level and riser with weight (weight.value) / σ², σ the measurement\'s p10-p90 spread over 2.56 (at least weight.floor); measured building floors and plaza levels add theirs on the tread that holds them. Treads the scan does not see sit between their measured neighbours by the walls between them (risers held at their range and towards their aimed heights only where neither side is measured). All levels share the cloud\'s frame, so the sectors\' relative levels are measured to the levelling\'s 0.5° (1-2 m between the ends of the llaqta), absolutely to the datum\'s ±0.5 m; no sector is tied to another through the elevation model.'),
    trust: p('Measured levels used: least coverage of the feature\'s outline or wall, least measured stations along a wall, least ground cells in a floor', [0.3, 5, 15], '(share, count, count)', 'choice', 'cast2005',
      'Below about 30 % coverage a feature\'s median reads the nearest surface the scan saw rather than the feature (research note 2026-12-13, §9). 127 of the 161 traced walls, 66 of the 99 building floors and the three plazas pass.'),
    weight: p('Weight of a measured level against one sample of the scan\'s ground over a tread, per (1/σ²); least σ; the most say the ground behind a measured wall keeps, as a share of the measurement\'s', [30, 0.25, 0.2], '(m², m, –)', 'choice', null,
      'A tread of 30 × 6 m has about 60 samples; a wall measured to 0.25 m (p10-p90 0.6 m) counts as 480 of them and holds its tread. The ground behind a wall reaches up to 10 m back and takes in further platforms and floors that no traced wall separates (beside the dry moat it climbs 5 m to the houses above the 3.55 m wall), so behind a measured wall it counts at most a fifth of the measurement, however much it scatters.'),
    uneven: p('A drawn plaza whose scanned ground spreads over more than this (p10 to p90) is not built as one plane', 4, 'm', 'choice', 'cast2005',
      'The Main Plaza reads 2,436.6 to 2,438.9 m (its edge terraces in the upper tenth) and the Plaza del Pisonay 2,427.7 to 2,427.9 m; the platform before the Guardhouse, drawn after Astete as one, reads 2,461.8 to 2,479.2 m: it is the upper agricultural terraces, which their walls build.'),
    frame: p('Frame of the llaqta', 'the scan\'s own positions; every line traced from OpenStreetMap moved onto them', '', 'measured', 'cast2005',
      'The scan was placed by one rotation and offset against OpenStreetMap at scale 1. OpenStreetMap\'s sectors sit up to 3 m off it (the Sacred Rock 6-9 m), its llaqta about 5 % smaller (MP100). Until 21 December 2026 the scan was read through a shift per sector to fit the traced lines; the traced lines are moved by the same shifts instead (median 0.76 m, whole inside the outline, fading out 80 m beyond it), so positions read on the scan enter the model as they are.'),
    hillside: p('Ground of the llaqta between the works', 'the scan\'s ground; in its holes the difference between the scan and the elevation model spread from the ground round them (push-pull over the 0.5 m grid), falling to the elevation model away from the outline; the elevation grid itself moved by the same difference on its 30 m nodes round the llaqta, fading out 120 m beyond the outline', '', 'inferred', 'cast2005',
      'The elevation model lies 10-15 m under the scan on the Intihuatana hill, the southern group and the Guardhouse slope (it smooths the ridge: its regression slope against the cloud is 0.69); left as it is, the hillside round the llaqta would meet the measured works in a cliff. How far the model\'s error reaches beyond the llaqta is not measured: the fade is a choice.'),
    smooth: p('Ground of the llaqta between the works: smoothing of the scan\'s ground', 1, 'm', 'choice', null,
      'Two box passes each way over this radius: the scan sees today\'s ground, with rubble, fallen blocks and the bumps of the ruin, which a maintained llaqta of 1520 did not have; the levels of the works come from the profiles and floors, not from this surface.'),
    ease: p('Two grounds drawn from the scan that meet with a step too low for a wall slope into each other over this distance each side', 2, 'm', 'choice', null,
      'Each face is one plane fitted to the scan, so neighbours that no wall parts can differ by a decimetre or two along their line (0.16 m across the Main Plaza\'s lawn), where the ground itself runs on.'),
    split: p('Walls cut where their tread steps: least piece length; least step on a platform, on a field; penalty per cut', [6, 1, 1.5, 6], '(m, m, m, m)', 'choice', 'cast2005',
      'Along each traced wall the scan\'s levels either side are read every metre (the wall found as the largest drop within 2.5 m of the line, as tools/cast/levels.py does). Where the tread level steps along the wall, the wall is cut into pieces of one level (least absolute deviation from each piece\'s median plus the penalty per cut), pieces that differ by less than the least step merged, and a straight-sided cross wall built at each cut back across the tread. Platforms along a slope step in this way (the urban platforms along the dry moat); field terraces slope 2-4 % along their length (research note 2026-12-13, §2), hence the larger step.'),
    profile: p('Profiles across walls: how far the next traced wall may bound the windows; a drop nearer the line counts as the wall\'s own from this share of the largest', [6, 0.75], '(m, –)', 'choice', 'cast2005',
      'Each window of the profile (0.75–2.5 m behind and before the drop) stops 0.25 m short of the next traced wall behind or before the line (looked for up to the first value away), and starts 0.5 m off the drop where the tread is narrower than 1.75 m. Unbounded, a wall on the narrow terraces of the Intihuatana\'s east flank read the tread behind the next wall up: its riser came out 7.8 m on the Main Plaza\'s west side where the scan shows several steps of about 1.5 m. Of the drops within reach, the largest is the wall\'s unless it lies 1.5 m or more off the line and one at least the second value as large stands more than 0.5 m nearer: a 3 m wide passage at 2,446 m before a platform at 2,451 m in the southern group (MP101) was read as one 5.4 m step. Scan ground against the built levels over all sectors (tools/cast/compare-levels.mjs, cells): median |d| 0.60 → 0.55 m; the Sacred Plaza, where the traced walls lie furthest from the scan\'s edges (median 2.2 m), comes out 0.50 → 0.62 m.'),
    holeBlur: p('Holes in the scan inside the outline: blur of the elevation model they are filled against', 15, 'm', 'choice', null,
      'The holes take the scan-minus-model difference from the ground round them; the model under them is first blurred over this radius (two box passes each way, faded out 40 m beyond the outline), so its 30 m facets do not show as mounds on the Guardhouse slope, the main gate\'s approach and the hillside between the works.'),
    trustTight: p('Building floors read with less coverage where the scanned floor is tight: least coverage, greatest p10–p90 spread', [0.2, 1.5], '(share, m)', 'choice', 'cast2005',
      'A floor seen over a fifth of its outline but within 1.5 m (p10 to p90) is the floor, not the nearest surface: fitted instead, such houses in the southern group were set 2.5 m into the platform the scan shows under them.'),
    fade: p('Elevation grid moved onto the scan: distance beyond the llaqta\'s outline over which the move fades out', 120, 'm', 'choice', null,
      'Four nodes of the 30 m grid: the slopes round the llaqta keep the shape of the elevation model, raised where it lies under the measured edge.'),
  },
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

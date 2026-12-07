# Modern earthworks in the elevation model

Question V9 in the ledger, narrowed to earthworks: which modern embankments,
cuttings and fills (railway, station yard, roads, car parks, riverside fill)
are large enough to show in the 30 m terrain grid, so that they can be
removed with `surface` edits (`data/features/README.md`, stage 1)?

Short answer: none. The grid smooths the cuttings away, shows no embankment
on open ground, and its river banks cannot be told apart from the Inca river
walls. No surface layer was written. The largest modern artefacts in the grid
near the town are tree crowns, not earthworks.

## Data and method

- Elevation: the resampled Copernicus GLO-30 grid in `data/terrain/` (30 m,
  EGM2008), sampled with the bake's `HeightField` (heights on the mesh
  triangles). GLO-30 is a surface model, so crowns and roofs are included.
- Alignments: OpenStreetMap, API map call over the near-terrain region
  (bbox −72.2818, −13.2717, −72.2448, −13.2445), retrieved 2026-12-07; ways
  cited by ID below (ODbL). Overpass (kumi.systems and overpass-api.de) failed
  during the run.
- Context only: Esri World Imagery tiles at zoom 17, viewed to identify what
  stands on the ground (trees, car parks, greenhouses); nothing was traced
  from them.
- Tests: transects across each railway and road way every 40–60 m, 90–120 m
  either side; a second difference across the line,
  `c = h(0) − (h(−30) + h(+30)) / 2` every 15 m (positive: ridge or
  embankment, negative: trench or cutting); the grid printed at its nodes;
  residual maps (grid minus a 40–60 m Gaussian); the Urubamba's channel
  minimum every 30 m along its OSM centreline. Coordinates below are scene
  metres (x east, z south of the town centre) with WGS84 where useful.

## Findings

1. **Railway west of the station** (way 5404247, Ferrocarril Santa Ana): at
   grade on the floodplain. Transects fall steadily from the north-east to the
   river; |c| < 1.5 m except where the line runs along the river bank
   (c ≈ +2 m at x −990 to −840) and beside the grove in item 7.
2. **Railway east of the town** (ways 46162876, 46162877): on the Urubamba
   floodplain at 2,802–2,803 m and at grade (transects flat within 0.5 m over
   ±90 m). At x 1,115–1,294 (−13.2585, −72.2519) the grid gives 2,810–2,816 m
   on the line where it passes the foot of a spur, with the floodplain at
   2,803–2,805 m on both sides: the line is in a cutting or on a bench at the
   spur's toe that the grid does not resolve (c ≈ −4 m is the spur's
   concave foot).
3. **Railway along the south edge of the town** (ways 520915783, 5404251;
   x −470 to 306): the grid gives 2,806–2,819 m on the line, higher than any
   railway grade joining the floodplain at x 484 (2,802.6 m) to the station
   (2,801–2,802 m) 1.2 km away. The line runs on a bench cut into the foot of
   the scarp between the Patakancha fan (about 2,830 m) and the river (about
   2,792 m); the grid's nodes fall on the scarp, so the surface there is close
   to the scarp before it was cut. The convex shoulder at the line (mean
   c = +2.6 m) is the shape of the river bank, which the Incas walled
   (Antiquity 2024; Protzen 2014 ch. 1, 2, via
   `2026-12-07-town-plan-and-architecture.md`); the grid cannot separate a
   modern fill from an Inca wall there. The road beside it (way 642000909)
   gives the same picture (mean c = +1.0 m).
4. **Station yard** (platform ways 769152611–769152613, yard tracks
   769152603–769152608, station node 7179907919 at −13.26307, −72.27050):
   nodes on the yard read 2,799–2,804 m, between the fan toe above
   (2,804–2,807 m) and the river channel 30–40 m away (2,789–2,792 m). There
   is no plateau or step that stands out from the toe of the fan. The lower
   Patakancha, which passes under the yard, is not resolved anywhere along its
   last 400 m (it is incised 2–3 m in transects across Avenida Ferrocarril).
5. **Roads.** PE-28B north-west of the town (ways 187089579, 4820109,
   1005683438) follows the foot of the slope: c ≈ −3 m all along, the
   concave break of slope, with no bench. The PE-28B ramp from the floodplain
   up the scarp to the town (way 187101863, x 330–440, z 100–480) shows
   nothing beyond the scarp itself. Avenida Ferrocarril (way 164832215) is at
   grade on the fan (|c| < 1.5 m throughout). CU-106 north of the town (ways
   23768091, 710456750) runs along the Patakancha valley floor or slope foot
   (c ≈ −2 m, the valley axis).
6. **Car parks.** The station car parks (ways 1060374089, 1422748580,
   1060374084, 1060374086, 1060374091) lie on the low strip between the
   Patakancha and a 10 m step up to the terraced fan at x ≈ −510
   (−13.2632, −72.2680). The step continues north and south of them and shows
   as terrace walls in imagery, so it is not a modern cut. The large car park
   below Temple Hill (way 356394559) is on the level ground of the Manyaraki
   area and was left alone as Inca.
7. **Tree crowns, not earthworks.** A grove between the railway and the
   Urubamba at x −1,500 to −1,260, z 60–330 (centre about −13.2599,
   −72.2760; ESA WorldCover class 10) stands 10–16 m above the floodplain in
   the grid (2,808–2,815 m against 2,795–2,797 m). Smaller bumps of 4–10 m on
   tree-covered ground lie on the fan edge above the railway (x 90–240,
   z 570–600; partly the scarp's convexity) and near the station
   (x −540 to −510, z 630–690). These are the largest modern artefacts in the
   grid near the town. Buildings were not assessed.
8. **River.** The Urubamba's channel minimum falls steadily downstream,
   within about 1 m, from 2,803.6 m at x 1,922 to 2,780.4 m at x −1,942. The one
   larger bump (4 m at x −581, z 706) is where the OSM centreline leaves the
   channel at a bend. No bridge deck shows.

## Lead closed

Zenodo record 18920925 ("NCN OPUS 24 project, no. 577798. The Origins of the
Inca Capital: LiDAR derivates", CC BY 4.0, 2026): the GeoTIFF `demAll.tif`
is in WGS 84 / UTM zone 19S, origin E 176,572, N 8,505,265, 8,344 × 6,887
pixels of 0.16 m (about 1.3 × 1.1 km), read from its header
(https://zenodo.org/records/18920925). That is Cusco, not Ollantaytambo
(UTM zone 18S).

## Open questions

1. A finer ground model for the town and the river bank: the SAN 1956 stereo
   frames (photogrammetry), or a published survey. Only that would resolve
   the railway bench, the station yard and the Patakancha mouth.
2. Tree crowns in the grid (item 7): remove them with a `surface` offset
   over the wooded floodplain, or estimate crown height from WorldCover and
   imagery and subtract it? The vegetation model places 1536 trees on top of
   the modern crowns there.
3. The line of the Inca river walls on the Urubamba past the town (Farrington
   1983, cited by Protzen), which decides the 1536 bank where the railway now
   runs.
4. Railway formation level at the station and along the town's south edge
   (no surveyed height found; about 2,800 m is inferred from the floodplain
   at both ends).

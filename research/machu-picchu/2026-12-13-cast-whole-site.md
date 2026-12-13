# Machu Picchu: levels of the whole llaqta from the CAST 2005 cloud

Run of 2026-12-13. Follows `2026-12-12-cast-levels.md` (mp-cast-levels),
which measured levels from the six 2009 CAST meshes only (about 0.2 ha)
because the whole-site file CAST serves is corrupted, and
`2026-12-12-measured-levels.md` (mp-levels) for the published anchors. The
tDAR package with the registered 2005 cloud is now in hand (outside git).
Data stage only: the llaqta's geometry is not rebuilt and the bake does not
read the data yet. Tools in `tools/cast/` (`read_cloud.py`, `cloud.py`,
`register_cloud.py`, `check_meshes.py`, `measure_cloud.py`,
`review_cloud.py`, reusing `common.py`, `levels.py`, `measure.py`,
`model-levels.mjs`), dataset in `data/sites/machu-picchu/levels/` (README
there), parameters in `src/shared/params/sites/machu-picchu/levels.js`.
"Measured" means from the scans, "computed" derived here; positions are
scene metres (x east, z south; "N" below is −z).

## 1. What was read

The tDAR record (doi:10.6067/XCV8H70GPJ, CAST, Cotsen Institute and the
Instituto Nacional de Cultura, CC BY-NC 3.0), `Machu_Picchu_2005.zip`:

| Item | Content (read) |
|---|---|
| `Machu Picchu_2005_new.xlsx` | Metadata. Scanner Optech ILRIS-3D (40° × 40° field); scans 5–8 July 2005; level-2 dataset `MP2005_GR.txt`: registered in PolyWorks IMAlign V10 by "N to N Point Pairs", "a single scan was locked and a final global registration was performed", global registration error 0.016 m, 78,937,589 points; "Data are gridded when imported … contains interpolated points". Scan names by station: Day1_scan1–3 (station 1), ms_scan1 (2), back_scan1–2 (3), sh_scan1/2/3a/5 (4), fromwp_view1–2 (5, from Wayna Picchu), North_plaza, scan1–3_hp (6, by the Intihuatana) |
| `MP2005_plan_map.pdf` | A plan of the llaqta with the six scan locations; no levels, no grid, no control points |
| `Scan_Matrices/*.txt` | 4 × 4 matrix per scan into the registered frame. Day1_scan1's is a pure axis swap: it is the locked scan, so the registered frame is scanner 1's own (origin at the scanner, z up but not levelled). Scanner positions in that frame: ms (−84.9, −22.2, 51.5), back (−186, −68, 77), sh (−38.8, 237.2, 16.8), North_plaza (−99.6, 186.5, 17.7), fromwp (−125.3, 469.4, 67.5) |
| `MP2005_L1/*.e57` | The single scans (not needed: the registered cloud holds them) |
| `MP2005_GR.txt` | 2.9 GB ASCII, one point per line `x y z intensity`. Read in chunks (pandas) into a float32 memmap (0.95 GB) and a uint8 intensity file, never whole into memory |

**The cloud** (measured): 78,937,589 points, matching the metadata; x
−274.5 to 292.4, y −283.8 to 897.2, z −111.5 to 252.6 m; intensity 55–255.
Units metres (the 2009 meshes, an independent survey, fit it at scale
1.0000–1.0004, section 3). Not levelled: floor patches lean 1.27°
(section 2). Not georeferenced: no survey control in the package (MP92
answered). The far end (y over 400 m) is Wayna Picchu's slope seen from
station 5; the llaqta lies in about 450 × 640 m of it.

## 2. Registration

**Levelling** (measured). Normals of 0.5 m patches fitted to the cloud;
the mode of the near-vertical ones (17,998 patches, 4,750 in the mode) is
tilted 1.265° toward raw azimuth −15.7°; the cloud's two halves give the
same tilt to 0.009°. An estimate from the walls' verticals gave 2.47°
toward 53° and was rejected (batter and settlement lean walls; floors are
built level). After levelling, terrace treads and long floors show a
common residual gradient of 0.51° (toward azimuth −137°) in a fit over 102
treads, but single treads slope 2–4 % along their length, so the residual
is not significant against their own slope and is left (the uncertainty of
levelling is taken as about 0.5°, i.e. up to 1–2 m between the ends of the
llaqta). The Condor mesh, levelled by its own floors in 2009, agrees to
0.45°.

**Plan** (inferred). The DEM gave no usable correlation peak, and a first
ICP from a hand guess converged to a wrong minimum (OSM's eastern buildings
on the cloud's plaza). The start was found by identification: the Main
Plaza lawn and the Intihuatana hill in a height image of the raw frame; the
2009 Condor mesh, whose level lawn with the Pisonay tree correlates with the
cloud at raw (−22.75, 129.25) (NCC 0.49 against 0.31 for the next peak); the
Torreón's curved wall at raw (−65, 88). From there, point-to-line ICP of the
cloud's wall points (dense, vertical, above the ground) to densified OSM
building outlines, walls and retaining walls inside the llaqta, trimmed 6 →
1 m, scale held at 1: rotation 21.768°, offset (180.40, −142.44) m. Buildings
alone: 22.06°, (180.89, −142.61). With scale free OSM prefers 0.944: OSM's
llaqta is about 5 % larger than the laser scan, which the scan's metric
scale (section 3) puts on OSM's side.

Residuals, OSM to cloud wall points (computed):

| Sector | OSM ways | Median (m) | Within 1 m | Within 2 m | Sector's own best shift (E, N; m) |
|---|---|---|---|---|---|
| Sacred Rock and north plaza | 12 | 1.62 | 39 % | 59 % | (6.1, −6.4) |
| Main Plaza | 41 | 0.45 | 66 % | 87 % | (−2.2, −1.2) |
| Intihuatana and western terraces | 23 | 0.24 | 94 % | 97 % | (0.5, 0.4) |
| Sacred Plaza and Principal Temple | 20 | 2.20 | 38 % | 48 % | (−0.1, −0.7) |
| Eastern group (Three Doorways, Mortars) | 74 | 0.72 | 58 % | 76 % | (−0.2, −0.7) |
| Condor and Pisonay | 23 | 0.33 | 78 % | 94 % | (−1.7, −1.7) |
| Royal Residence and Torreón | 34 | 0.29 | 87 % | 99 % | (−0.2, 1.6) |
| Southern group and main gate | 15 | 0.31 | 76 % | 91 % | (−0.6, 3.0) |
| Eastern agricultural terraces | 50 | 1.10 | 48 % | 60 % | (0.1, 0.2) |
| Guardhouse and upper agricultural terraces | 10 | 0.50 | 77 % | 97 % | (1.1, −1.6) |
| All | | 0.59 | 61 % | 74 % | |

The sector shifts point toward the llaqta's centre, the pattern of a 5 %
scale difference; the Sacred Rock's 6–9 m is OSM's own error there.

**Vertical datum** (inferred). Fountain #1 could not be identified as a
structure: the fountains sit in a narrow walled passage between the Torreón
and the Royal Residence (`2026-12-12-water-system.md`), where the cloud sees
little ground. So the datum is the Copernicus GLO-30 model: the median of
DEM minus cloud at its 11 nodes over open ground inside the llaqta, 2,432.73
m for the cloud's origin (sd 1.66 m; p10–p90 2,429.7–2,433.6; all 50 nodes
with cloud ground, median 2,431.4, sd 12.1, the spread being the DEM's
smoothing). Check against Wright's 2,437 m: the passage reads 2,439.5 m by
the Torreón (x 88, N −100) and 2,436.6 m where it opens onto the stair (x
88, N −73), so Fountain #1, wherever along it, is consistent with the datum
within about 2.5 m (and within 0.4 m if it is at the passage's foot). The
DEM is no use for the vertical scale: against the cloud its slope is 0.69
(regression over covered nodes) and its residual plane tilts 0.85° with a
MAD of 5.8 m; the cloud's ground is 10–15 m above it on the Intihuatana hill,
the southern group and the Guardhouse slope (computed; image
`cloud-minus-dem.png` in the run's scratch).

## 3. The 2009 meshes in the cloud

Each mesh was matched by a coarse height-image correlation over 360° and
±45 m around its 2009 placement, then point-to-plane ICP from the best three
peaks (`check_meshes.py`). Corrections relative to the 2009 placement
(registration.json, `register.py`) (measured):

| Mesh | Placed | Within 10 cm | Median distance | Rotation | Shift E, N, up (m) | Tilt vs cloud | Free scale |
|---|---|---|---|---|---|---|---|
| Intiwatana | yes | 89.6 % | 3.1 cm | −159.94° | −5.13, −12.21, +19.77 | 0.56° | 1.0004 |
| Main Temple (Principal Temple) | yes | 80.4 % | 3.4 cm | −1.49° | −3.01, +8.93, +4.69 | 3.84° | 1.0003 |
| Temple of the Condor | yes | 68.7 % | 3.6 cm | −18.03° | −0.99, +2.59, +2.24 | 0.45° | 1.0000 |
| Water Mirrors Room | no | 29 % | 53 cm | | | | |
| Knob Room | no | 30 % | 32 cm | | | | |
| Temple of the Sun | no | 8 % | 96 cm | | | | |

So: the Intiwatana mesh was placed a half turn wrong in 2009 and 20 m too
low (the DEM has no hill); the Principal Temple's levelling by its floors
was 3.8° off (its floors have settled, MP94); the Condor's plan was off by 18°
and 2.8 m, within the 5 m the earlier note allowed. The three placed meshes
are merged into the grid; their transforms into the cloud's scene frame are
in `cast-levels.json` (`meshes_2009`, `affine_from_2009_scene_ENU`). The
other three did not fit: the 2005 stations saw the Torreón and the rooms of
the Mortars group too obliquely; their 2009 placements stand, on the DEM's
datum.

Agreement of features measured in 2009 with the same features now (2009
level plus the mesh's vertical correction, against the cloud): Pisonay lawn
−0.05 m, Temple of the Condor −0.21 m, b844865422 +0.15 m, Principal Temple
floors −0.25 and −0.83 m (the tilt correction); larger differences
(b844988194 −3.1 m, Condor terraces ±2.5 m) where the 18° rotation moved
the mesh under the outlines; the Intiwatana's 2009 terrace levels differ by
4–12 m because the mesh had been turned. The relative levels within each
mesh stand; the 2009 placements of the three are superseded.

## 4. Coverage

Ground (lowest dense surface per 0.5 m cell, walls and vegetation removed)
in 168,331 of 459,450 cells inside the OSM llaqta outline (way 157376572):
4.2 of 11.5 ha, 37 % (computed). By sector (share of the sector's cells with
ground): Main Plaza 82 %, Condor and Pisonay 76 %, Intihuatana and western
terraces 73 %, Sacred Rock and north plaza 65 %, Royal Residence and
Torreón 56 %, Sacred Plaza 48 %, southern group and main gate 46 %,
Guardhouse and upper agricultural terraces 39 %, eastern group 38 %,
eastern agricultural terraces 28 %. A further patch on the western flank
below the Guardhouse (x −70 to 23, N −218 to −320, 0.17 ha) is sparse.

- **In:** every plaza (Main Plaza 99 % of its outline, Pisonay 97 %), the
  urban terraces round the Main Plaza and the Intihuatana, most building
  floors where a station looked over the walls (95 of 99 claims measured, 33
  with over half their outline), the upper agricultural terraces below the
  Guardhouse (risers well, treads in strips: 35 of 59 field terrace walls
  measured), the upper eastern terraces.
- **Holes:** the Torreón's interior (39 %) and the Royal Tomb under it; the
  fountains' passage; the dry moat and its stairs; the lower eastern
  agricultural terraces below about 2,425 m (scattered points only); the
  Guardhouse itself (6 %); building interiors in the eastern group where
  walls stand high; narrow stairs generally (10 of 18 OSM stairs measured,
  6 over half). The metadata says the cloud is gridded with interpolated
  points; whether they bridge small holes was not checked (a cell's ground
  needs at least 4 points, and 5 % of the cell's, within 0.1 m).

## 5. Measurement

`measure_cloud.py` streams the cloud through the registration into 40 m
tiles, keeps per 0.5 m cell the lowest and highest dense surfaces and a
point count, classifies cells (ground, edge, wall top, vegetation or
overhang, outside the outline), and writes the dataset. 77,778,981 cloud
points and 1,444,906 mesh vertices fall in the box. Per feature, with
`levels.py` as before: claims and platforms (median, p10, p90 of ground
inside, the ring outside each side, wall tops), terraces (upper, lower,
riser and wall top at 1 m stations), stairs (ends, length, step count where
resolved). New structures: drops over 0.8 m and wall tops more than 2.5 m
from any OSM line, chained, simplified, kept from 4 m long; ragged lines
(turning over 0.45 rad/m: lawn and rock edges, data holes) dropped; 101
terrace edges (1,525 m, risers p10–p90 1.5–4.5 m), 55 walls (364 m) and 4
short stair candidates, 92 of the 160 with high confidence;
`cast-structures.geojson` validates against `src/shared/features/schema.js`.

Step counts from the raw points are reliable only on short, well-seen
stairs: s844988203 (10 steps, riser 0.16 m) and s844988202 (4 steps); the
long stairs' counts (s844865421: 90 steps of 0.16 m against a drop of 21.7
m) are noise and are not to be used. The traced stair candidates keep their
counts only where steps × riser equals the drop within 30 % (one does).

Dataset (`data/sites/machu-picchu/levels/`): `cast-ground.png` 292 KB,
`cast-top.png` 303 KB, `cast-mask.png` 76 KB, `cast-levels.json` 241 KB,
`cast-structures.geojson` 166 KB.

## 6. Validation

| Check | Measured | Published | Verdict |
|---|---|---|---|
| Main Plaza against Fountain #1 | lawn 2,436.83 (p10 2,436.6; upper level p90 2,438.9); Fountain #1's passage 2,436.6–2,439.5 | Fountain #1 2,437 m (Wright 2021) | The lawn lies 0–2.7 m below the fountain's passage on one datum: about level with Fountain #1 (MP83 answered in part) |
| Stair of the fountains | 17.9 m over the first 55 m from the Torreón's passage (2,439.5) north and down OSM stair 844863616 to about 2,421.6 m; the OSM stair alone falls 30 m over 58 m (2,452.3 → 2,422.5), its lower 26 m 15.4 m | 19.8 m over 55 m (Archaeology 2013) | Agrees within 2 m on an inferred path (the fountains are not traced) |
| Torreón walls | p90 2.71 m, p98 3.70 m above the floor inside (2,439.57) | "almost 3 m" (Tomo I p. 65) | agrees (2009 mesh: 2.65, 3.2) |
| Principal Temple walls (OSM 1436032057) | p90 3.73 m, p98 4.13 m above the floor (2,445.94) | 4.05 m (Puelles) | agrees |
| Agricultural terrace walls | wall top above the tread below: median 2.83 m (p10 1.65, p90 4.49; 33 walls); riser (ground 1.5 m either side) median 3.64 m | "about 8 feet" (2.4 m), Bingham 1913 | within 0.4 m for the wall face; the riser includes the treads' slope |
| 2009 meshes | 3.1–3.6 cm median distance, scale 1.0000–1.0004 for the three that fit | | agree; three superseded placements (section 3) |

## 7. Measured against the current model

Model levels from `model-levels.mjs` (the current build's ground, floors and
terraces). Ground cells (mask = ground) inside each sector, measured minus
model (computed):

| Sector | Cells | p10 | Median | p90 |
|---|---|---|---|---|
| All | 110,990 | −3.2 | +2.1 | +11.9 |
| Main Plaza | 18,997 | −0.6 | +0.1 | +7.6 |
| Sacred Rock and north plaza | 6,345 | −2.0 | +0.3 | +9.4 |
| Condor and Pisonay | 6,054 | −3.2 | −1.2 | +6.5 |
| Eastern agricultural terraces | 10,602 | −2.7 | +2.2 | +6.0 |
| Sacred Plaza and Principal Temple | 3,786 | +0.3 | +3.3 | +6.4 |
| Royal Residence and Torreón | 5,138 | −0.3 | +5.0 | +12.0 |
| Eastern group | 12,189 | −3.1 | +5.1 | +11.3 |
| Intihuatana and western terraces | 8,579 | −2.1 | +8.8 | +17.7 |
| Southern group and main gate | 4,659 | −1.2 | +9.4 | +13.2 |
| Guardhouse and upper agricultural terraces | 4,873 | +4.8 | +9.9 | +17.9 |

Features with coverage of 30 % or more (floors of claims and platforms;
the upper level of terrace walls), median measured minus model and the three
largest by sector:

| Sector | n | Median | Largest |
|---|---|---|---|
| Intihuatana and western terraces | 12 | +12.8 | w1460877298 +18.6 (upper 2,458.1 vs 2,439.5); w1460877299 +17.3; w942151345 +16.6 (riser 3.8 vs 0.6) |
| Southern group and main gate | 9 | +7.7 | b844988215 +14.5 (floor 2,467.3 vs 2,452.8); b844988216 +12.8; b844988214 +12.2 |
| Guardhouse and upper agricultural | 6 | +7.7 | w1460877343 +11.7 (upper 2,465.4 vs 2,453.8); w1460877342 +9.6; w1460877341 +7.8; the Guardhouse platform +11.8 (but its placed outline spans 17 m of slope) |
| Eastern group | 31 | +5.9 | w1460877278 +15.2 (riser 9.0 vs 4.4); b844988166 +13.0; b844988185 +10.3 |
| Main Plaza (terraces round it) | 23 | +4.8 | w1460878303 +15.5 (riser 3.8 vs 1.3); w1460878300 +14.4; w1460878302 +13.4 |
| Royal Residence and Torreón | 17 | +4.0 | b844988217 +13.3; b844863649 +10.5; b844863630 +8.9 |
| Sacred Plaza and Principal Temple | 9 | +3.9 | w1460877303 +6.2; b844865407 +6.2; w1460877305 +4.7 |
| Eastern agricultural terraces | 15 | +1.5 | w1460878068 +7.3; w844863593 +5.0; w844863606 +3.8 |
| Sacred Rock and north plaza | 9 | 0.0 | w942151338 +9.3 (riser 2.9 vs 1.0); w942151337 +6.8; w942151336 +3.6 |
| Condor and Pisonay | 12 | −1.4 | b844865422 +4.2; b844865424 −3.4; Temple of the Condor +3.4 |
| Outside the sectors (eastern terraces, flanks) | 53 | −0.1 | w1460877267 +16.3; w1460877271 +14.0; w1460877321 −12.4 |

Claims and platforms alone: n 69, median +4.5 m. Risers: urban platform
walls measure 3.4 m (p10–p90 2.1–4.7, 94 walls) where the model gives 2.1 m
(0.9–3.8) on the measured walls. The pattern: the model holds the plazas
and the lowest ground (it took them from the DEM) and sinks everything on
the high ground and on the steps up to it, by 4–15 m; its risers are about
1.5 m too low, and its terraces climb too little.

The datum cannot explain this: a constant offset moves the Main Plaza off
too, and the plaza agrees to 0.1 m. Two caveats: the levelling's 0.5° (1–2 m
at the ends of the llaqta), and the size of the relief itself, which no
independent source checks yet (MP95).

## 8. The flagged area: the two parallel stairs below the agricultural sector

Seen from the spawn on the terrace below the Guardhouse (x 95, N −224,
looking north-north-west), the two parallel stairs below the agricultural
sector are OSM 844863660 and 629494417, which run side by side 3.6–5.1 m
apart for 75 m along the dry moat from (55, −165) to (129, −101), between
the agricultural terraces and the southern urban group (an alternative
reading, stairs 844863659 and 844863654 on the agricultural terraces, is at
the end of this section). The building between them was not identified in
OSM or in the site's features; the nearest built platforms are on the moat's
urban (north-west) side. What the cloud shows (measured; images
`cast05-flagged-moat.png` and `-minus-model.png`):

- **The stairs.** The cloud sees one sloping strip along the north-west of
  the pair, on OSM 629494417: 2,430.2 m at the bottom to 2,454.3 m at the
  top over 75.6 m (model 2,431.4 → 2,457.0). The south-east stair (844863660)
  and the moat floor beside it are a hole: narrow and deep, out of every
  station's sight. At its middle (x 92, N −133) the strip is at 2,444.2 m
  and 5 m wide.
- **The raised retaining wall beside the farther stair.** On the north-west
  side, beyond the strip, the urban sector's platform wall (OSM 942151349)
  stands 3.55 m (p10–p90 1.9–4.9 m) above the moat side at 40 of its 55
  stations; its top is 2.5 m (up to 5.2 m) above the ground below. At the
  middle profile a wall top reads 2,447.5–2,448.2 m, 3–4 m above the stair,
  with the platform behind it at 2,446.1–2,446.3 m. The model has the wall
  (riser 3.1 m) but sets its upper level 2.7 m too high and its lower side
  4.7 m too high (2,450.5 against 2,445.8), so the stair sits in the model
  without the drop beside it. Further south-west, OSM 942151348 measures
  4.5 m (p10–p90 3.0–5.5), with its line 2.75 m off the scanned wall.
- **Raised platforms under the buildings beside it.** The buildings on the
  moat's urban side stand on platforms well above the ground on their moat
  side: b844863625 floor 2,459.95 against 2,454.5 outside to the east (5.5
  m), b844863632 2,455.3 against 2,449.2 (6.1 m), b844863639 2,451.5 against
  2,446.1 (5.4 m), b844863650 2,462.9 against 2,460.5 (2.4 m). The model sets
  these floors 3.0–8.1 m lower (2,452.3, 2,452.3, 2,447.8, 2,454.8).

Alternative reading. Stair 844863659 crosses the upper agricultural
terraces from 2,476.3 to 2,449.2 m over 39 m (model 2,462.8 → 2,442.7, so
7–13 m low); across it at mid-length the terraces read 2,461.3–2,464.6 m,
no wall rises beside it. Stair 844863654, 55 m to the east, lies in a hole
(7 % coverage); the terrace houses 844863662–666 are 25 m east of it and
barely scanned. Nothing in the cloud there shows a raised wall or platform.

## 9. What the level-network stage can rely on

- **Relative levels within a sector**: measured, about 0.1 m (cells, plaza
  and floor medians); wall heights and risers on the walls with stations
  measured (median, spread in the records). Use p10–p90 spreads to weight.
- **Between sectors**: measured, with up to 1–2 m of levelling uncertainty
  over the llaqta's length.
- **Absolute**: one datum from the DEM (±0.5 m on the whole); consistent with
  Fountain #1.
- **Plan**: OSM-aligned to 0.3–0.7 m in most sectors; the Sacred Plaza, north
  plaza and eastern terraces 1–2 m; OSM itself is 5 % large, so traced
  structures from the cloud sit a few metres off OSM lines near the edges
  (the network should snap by topology, not distance alone).
- **Not to rely on**: step counts on long stairs; claims with coverage under
  0.3 (the median then reads the nearest seen surface); the Guardhouse
  platform's placed outline (it spans 17 m of slope); the lower eastern
  terraces, the moat, the fountains' passage and the Torreón's interior
  (holes: keep the published and inferred constraints there).

## Open questions

1. Is the relief right? The cloud puts the southern group 30 m and the
   upper agricultural terraces 30–40 m above the Main Plaza, 10–15 m more
   than the DEM; a published section, the Ministry's 1:500 base (MP77) or a
   photograph-based check (the reference viewpoints, MP90) would settle it.
   (new: MP95)
2. Where exactly is Fountain #1 (and #16) in scene coordinates? Tracing the
   fountains from Wright & Valencia's figures would turn the datum check and
   the stair-of-fountains check into measurements. (new: MP96)
3. Can the Temple of the Sun, Water Mirrors and Knob Room meshes be placed
   with the single E57 scans of the stations nearest them (sh_scan, ms_scan)
   at full density? (new: MP97)
4. The residual 0.5° of tread gradient: real drainage falls along the
   terraces or levelling error? A plane fit of the Main Plaza's two levels
   and the Pisonay alone, or the single scans' own inclinations (the ILRIS
   has none, but the station positions can be checked against Wayna
   Picchu's summit), would tell. (new: MP98)
5. Which building between two parallel stairs did the photographs show?
   The moat pair has none in OSM; a photo reference with a position would
   let the flagged structure be measured directly. (new: MP99)
6. OSM's llaqta is about 5 % larger than the scan: should the bake's OSM
   inputs be scaled about the plaza for the level network, or the levels
   moved to OSM's positions by sector shifts? (new: MP100)

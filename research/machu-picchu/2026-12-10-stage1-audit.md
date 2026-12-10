# Machu Picchu stage 1: independent audit (research notes, 2026-12-10)

Audit of the foundation (frame, terrain, OSM features, terrace builder, labels) before buildings, outcrops, canal and vegetation go on it. Nothing in the repository was changed apart from this file and the two index rows. Scratch scripts and images are in the scratchpad (`audit/`). Page and PDF content was treated as data; requests were read-only (OSM API, Wikidata, Wikipedia geosearch, Gutenberg, the Ministerio de Cultura PDF, MDPI, the OSM wiki).

Method: node scripts load the feature files, the heightmap and the real builder (`llaqtaParts`, with `BAKE_SITE=machu-picchu`) and sample its designed ground (`T.designed`, 1 m grid), its runs and its fitted risers. Python re-derives areas, tread depths and plots. Source text of Tomo I (Ministerio de Cultura 2020, https://www.machupicchu.gob.pe/documents/2020/12_diciembre/MACHUPICCHU-INVESTIGACIONES-INTERDISCIPLINARIAS-TOMO-I.pdf) was extracted with `pdftotext` and read at source. Page numbers below are the volume's.

Confidence: high = two independent sources or my own computation from committed data; medium = one source read at source; low = unsourced recollection or a single secondary statement.

## 0. Summary and ranking

**Frame, label positions, the region offset and the sun are right. The ground the later stages will stand on is the weak part.**

### A. Would mislead or break later stages

1. **Two thirds of the llaqta's outline is raw 30 m surface model, not designed ground; 71 % of the building claims stand on it.** Inside the OSM site outline (11.49 ha) the builder designs 3.76 ha (33 %); 7.73 ha is "none". For the 93 claims (5,131 m²), 28 % of their area is on a tread, 71 % on undesigned ground; 68 of 93 claims are at least half on it. The feature layer's note ("most stand on traced platforms already") is not borne out. Fix in section 3.4.
2. **The riser limits are sourced to the wrong structure.** Burger's 1.8–5.5 m and Wright's "in some places 4 m" both describe the terrace that carries the *canal*, not the agricultural or urban terrace walls (section 3.1). In the fit, 20 of 29 field risers sit exactly on the 1.8 m floor and 86 of 148 platform risers on the 0.8 m floor, so the geometry of the flights is set by parameters, with the evidence status `sourced` on `walls.riser` and `fieldRiserMax` overstated.
3. **The urban/agricultural split (`use`) is a drawn line, and agricultural terrace area is about a tenth of the published.** Field walls cover z = 98–199 only (30 walls, 1,630 m); designed field tread is 0.38 ha (0.66 ha with wall bodies) against Wright & Valencia's 4.9 ha of terraces. Long parallel flights east of the Main Plaza (the Andenes Orientales, PIAISHM zone III, not zone I) are labelled `platform`. The mismatch is partly the OSM extract (it traces few walls south of the Main Gate) and partly the `use` rule. Crop and stubble state, and any "agricultural" later stage, follow `use`.
4. **The Main Plaza is not level in the model** (a 1.8 m step inside the polygon between the tread at 2,435.9 m and the pad at 2,437.7 m, with five other levels in aprons) and its outline is drawn, 80 × 38 m against Astete's 90 × 25 m.

### B. Noticeable

5. Huayna Picchu: the three published positions differ by up to 300 m and the surface model's highest cell lies 130 m north of the OSM summit node; the summit correction is centred on the node (section 1.3).
6. Four consecutive 5.5 m risers on 2.8 m treads at the east flank (63°, where the surface model's slope is 43°); one 6.5 m riser at the Intihuatana. The parameter note's "four risers at 6.1–6.9 m, one at 0.2 m" no longer matches the build (one at 6.5, one at 5.51, one at 0.17).
7. The Guardhouse (way 1591393591, `building=yes`) and about five further `building=yes` polygons inside the outline are not among the 93 claims; at least 79 of about 172 buildings are untraced (46 %).
8. The six Intihuatana-flank wall flips are not supported by the surface model at any scale that means something (slopes of -1 to -5 % at 8–15 m, inside one 30 m cell); they are supported by the nesting of the walls about the summit (section 4).
9. Region frame carries a 17 m east / 12 m south error against true WGS84 at the Ollantaytambo end (section 1.2). Not visible in the scene; matters only if the two sites' relative position is ever compared to a survey.

### C. Minor

10. The Sun Gate label sits 14 m from the ruin polygon; Principal Temple and Three Windows OSM nodes differ 8–15 m from Wikidata.
11. The Huayna Picchu label comment cites "WD Q845427", but Wikidata's coordinate for it is 163 m from the OSM node the label uses.
12. Stair riser 0.2 m is a little low against the OSM `step_count` trail steps (0.23–0.30 m, rough).
13. OSM `ele=3400` on the Sun Gate node is wrong; the way carries 2,720.

## 1. Georeferencing

### 1.1 Landmarks

Offsets are WGS84 east/south and distance, computed with an ellipsoidal ENU about the point (not the project's equirectangular projection). OSM positions read live from the API on 2026-12-10; Wikidata from `Special:EntityData`; Wikipedia from `list=geosearch`.

| Landmark | Project label (or OSM node) | Independent value | Offset (m) |
|---|---|---|---|
| Site origin | -13.16333, -72.54556 | Wikidata Q676203 -13.163333, -72.545556 | 0.5 |
| Intihuatana | OSM 874540036 -13.1630749, -72.5456831 | Wikidata Q76737966 -13.16306, -72.545557 | 13.8 (OSM is 13 m west) |
| Torreón | OSM 874540057 -13.1640796, -72.5447486 | WD Q65491063 -13.164092, -72.544742 | 1.5 |
| Three Windows | OSM 4621576989 -13.1636224, -72.5452574 | WD Q65490599 -13.163517, -72.545337 | 14.5 |
| Principal Temple | OSM 4621573692 | WD Q64906504 | 7.8 |
| Condor | OSM 874540061 | WD Q65490709 | 1.9 |
| Sun Gate | label -13.16964, -72.53393 (OSM node 257715976) | OSM way 614955542 centroid -13.16974, -72.53392; WD Q11120323 -13.169741, -72.533956; Wikipedia -13.169759, -72.533949 | 13.6 (the node, hence the label, is 14 m NNE of the ruin) |
| Huayna Picchu | OSM node 1696000048 (-13.1566647, -72.5459857; label 0.7 m off) | Wikipedia/Wikidata -13.1575, -72.547222 | 163 |
| Main Gate | OSM 874540069 | none independent found | n/a |
| Guardhouse | OSM way 1591393591 centroid | none independent found | n/a |
| Puente Ruinas | OSM way 23785273 (-13.1615012, -72.5367037 to -13.1618179, -72.5369635); surface model reads 1,981–1,983 m on the river there | none | n/a |

Labels in `src/landmarks.js` equal the OSM nodes to 5 decimals (0.2–0.7 m). The two Wikidata-versus-OSM gaps above 10 m (Intihuatana 14 m, Three Windows 14.5 m) are within the layer's stated ±3–5 m only if Wikidata is the worse of the two; the sources research note put them at "3–15 m", which is right. The Main Plaza and Agricultural terraces labels are derived points, not surveyed (their comments say so).

The OSM positions agree with each other (outline centroid is 36 m east, 90 m south of the origin, i.e. the origin is at the northern part of the cleared site, as the research note says). No offset between OSM features and the Copernicus tile was found: fitting the Urubamba centreline (1,898 sample points) to the heightmap by shifts of ±120 m gives a best shift of (-10, -10) m, inside one 30 m cell (computed; confidence high that the tile is registered to better than 30 m, not that it is better than 10 m).

Confidence: high for the temple group (two sources); medium for Main Gate, Guardhouse (OSM only).

### 1.2 Region frame

`siteFrame('machu-picchu')` gives x = -30,583.7 m, z = -10,479.1 m, scaleX = 0.99961. An independent computation reproduces it exactly in the project's own projection: for ten landmarks, region position via site frame equals the direct equirectangular position about Ollantaytambo to 0.1 m. So the offset and the x scale are consistent.

Against true WGS84 geometry (ENU about Ollantaytambo's origin) the region frame is off by +17 m east and -12 m north-south at Machu Picchu (31 km from the origin), uniformly across the tile (15.3–17.8 m east, 10.1–12.0 m). Cause: the equirectangular projection with 110,574 m per degree of latitude (the equatorial value; about 110,632 m at 13° S) and 111,320 m·cos φ per degree of longitude. Each site is right within itself (errors under 0.7 m across the 2 km near mesh, 0.4 m at the Sun Gate); only the offset between sites is 20 m too small. Severity: minor.

### 1.3 Peaks

- **Huayna Picchu.** Position candidates: OSM node (scene -46, -737), Wikipedia/Wikidata (-180, -645), and the surface model's own highest cell within 600 m (2,549 m at scene (0, -870)), the last 135 m NNE of the OSM node. The surface model reads 2,468.6 m at the node and 2,549 m at its highest cell against OSM `ele` 2,693 m (and 2,720 m often published, unsourced recollection). `raisePeaks` lifts +224 m at the OSM node with a (1 − d/250)² fall-off, so at the model's own highest cell the correction is +43 m, giving about 2,592 m: the built summit is a sharp 2,693 m spike at the node with a 2,590 m shoulder 135 m north. If the real summit is where the OSM node is (peakbaggers' coordinates agree with OSM to my memory, unsourced), the tile's ridge crest is misplaced 130 m, which the river fit (±10 m) does not suggest. Open (MP23, MP31).
- **Sun Gate.** Surface model 2,694.9 m at the node; the OSM way carries `ele=2720`, the node `ele=3400` (wrong by about 700 m, as the research note says for the site polygon's 2,350). The model under-reads the saddle by about 25 m (confidence medium; 2,720 is OSM, unsourced beyond that).
- Machu Picchu mountain, Putucusi: surface model highest nodes 2,998 and 2,517 m against 3,061 and 2,620 m; the corrections are applied.

## 2. Elevations and datum

| Quantity | Published | Surface model | Note |
|---|---|---|---|
| Llaqta mean elevation | 2,435 msnm (Astete, Tomo I p. 315: "altitud promedio de 2435 msnm", about ten hectares) | mean over the OSM outline 2,435.6 m | agrees to 1 m |
| Site elevation | 2,438 m (Miller 2003 via Burger, Tomo I); about 2,440 (Burger); 2,430 (Wikidata P2044, Wikipedia infobox); "unos 2470" for the rocky prominence (Bastante, Tomo I p. 60) | origin 2,442.7; Main Plaza label 2,437.2 | spread of published values is 40 m, depending on what is meant |
| Fountain 1 | 2,437 m (Wright 2021, https://www.mdpi.com/2073-4441/13/21/3049) | Royal Residence label 2,436.1; Torreón label 2,437.2 | -1 to 0 m |
| Main Plaza | none found | 2,437 (model, tread 2,435.9, pad 2,437.7) | |
| Intihuatana | none found | 2,439.2 (the 30 m model has no hill there: Sacred Plaza reads 2,441.8, higher) | the Intihuatana is the highest point of the urban sector (Wright & Valencia, Tomo I p. 339), so the surface model is wrong in kind here |
| Guardhouse | none found | 2,475.7 (platform before it 2,464.3) | |
| Agricultural sector top and bottom | none found | fitted field tread tops 2,402–2,464 m | |
| Urubamba at Puente Ruinas | none found (unsourced recollection about 2,000 m) | 1,981–1,983 m | Astete gives 1,725 m for the Ahobamba confluence (Tomo I p. 314) |
| Huayna Picchu | OSM 2,693; often 2,720 | 2,469 at node; 2,549 highest cell; 2,693 after correction | |

**Datum.** The heightmap metadata states EGM2008. The Copernicus GLO-30 product is referenced to EGM2008 (product documentation; I did not re-read it in this run, medium confidence from the project's metadata and recollection). Published Peruvian figures are orthometric heights above mean sea level at the national datum, and OSM `ele` is user-entered; none states a geoid. EGM2008 undulation here is not computed (no geoid grid offline); mean-sea-level datums and EGM2008 typically differ by a metre or two in the Andes (unsourced recollection), below the spread of published values and below the 30 m model's own error. Not a concern at stage 1; revisit if a metre-level terrain (lidar) arrives.

**Surface model above ground.**
- Cleared ruin: Fountain 1 and the Torreón read within 1 m of published, so the bias is about 0 ± 2 m in the core.
- Forest and slopes outside the cleared area: the model is a DSM. Against global validation, the Copernicus GLO-30 DEM has a median error of 12.95 m in dense canopy, against 0.45 m for FABDEM that removes it (Hawker et al. 2022, *Environ. Res. Lett.* 17, 024016, doi 10.1088/1748-9326/ac4d4f, via a search summary of the EGU22 abstract; confidence low-medium). Tropical montane cloud forest is dense, so 10–15 m is the planning figure; no ground truth near the site was found. Affected: the west and south parts of the outline (about 2 ha south of z = 215 is forest and trail), the whole skirt of the near mesh, Huayna Picchu's flanks. The terrace builder holds treads to ±2.5 m of the model (`ground.cut`) and the log (section 3.1 of `terraces.js`) rightly keeps the 22 walls outside the outline out.

## 3. Terrace geometry and ratios

### 3.1 Where the riser limits come from (finding 2)

- `walls.riser` [1.8, 5.5]: Burger, Tomo I p. 96: "Para sostener el canal y mantener la gradiente apropiada, una terraza de 1.8 a 5.5 m de altura fue construida" (read at source). This is the canal's supporting terrace on the mountainside; the sentence before it: slope 1 % "en las terrazas adyacentes a la zona urbana". The parameter note says so ("the terrace that carries the canal"), then the value is applied to every wall.
- `fieldRiserMax` 4 m, `sourced`, `wright2021`: the MDPI text reads "The canal traversed the steep mountainside on a narrow terrace formed by a sturdy and well-founded wall—in some places, 4 m in height" (Wright 2021, §2). It is the canal wall. Wright says of the agricultural terraces only that they "total 4.9 ha in area" (§3.4).
- Bingham 1922 (*Inca Land*, Gutenberg 10772, ch. XVII): "A flight of beautifully constructed terraces, each two hundred yards long and ten feet high" (about 183 m and 3 m; an eye estimate, of the terraces first reached by the approach from the south, i.e. agricultural). This is the only description of the agricultural walls I found. The OSM field walls in the layer are at most 74 m long once joined (31 runs, median 50 m) and, after the fit, 1.8–5.4 m high; the longest OSM wall of any kind is 169 m.
- Astete (Tomo I p. 316): "la altura de los muros de sostenimiento ... se encuentra en relación a la pendiente y la magnitud de las terrazas requeridas: mientras mayor sea la pendiente, mayor será la altura del muro". Height follows slope and tread; no numbers. No published height by wall group was found (ledger MP7, still open).

### 3.2 What the fit produces

From the builder's own runs (167 terrace runs, 31 field and 136 platform):

| | field | platform |
|---|---|---|
| riser pairs | 29 | 148 |
| riser min / median / p90 / max (m) | 1.8 / 1.8 / 3.5 / 5.4 | 0.17 / 0.8 / 4.7 / 6.5 |
| pairs at the floor (1.8 / 0.8 m) | 20 (69 %) | 86 (58 %) |
| tread depth between wall lines, median / p10–p90 (m) | 3.4 / 2.2–5.8 | 3.4 / 2.3–17.8 |
| model riser/tread (median) | 0.60 | 0.28 |
| surface-model slope at the walls (30 m radius, median) | 0.56 | 0.23 |

The flights reproduce the surface model's mean slope (0.33 against 0.31 over all pairs), so the average geometry is consistent with the data; the individual risers are floors, caps or tread-times-slope. Treads of 2.2–5.8 m (field) are narrow for maize but match the OSM wall spacing, which the research notes put at 2.2–2.8 m. Total relief: field tread tops 2,402–2,464 m (62 m), platform 2,399–2,454 m; the whole llaqta levels span 2,398.8–2,464.4 m (matches the build report). The report line: ground tread 2.08 ha, apron 0.23, pad 0.17, wall 0.94, side 0.17, stair 0.08, bank 0.09, landing 0.01 ha.

Outliers: risers over 5.5 m: 6.5 m (runs 95/135, Intihuatana, tread 5.8 m, ratio 1.1) and 5.51 m (112/105, east flank); one 0.17 m (98/127, tread 16.8 m, effectively one tread cut in two). Seven pairs steeper than 56° (riser/tread above 1.5), all on the east flank (Andenes Orientales) and around (106, -93): e.g. runs 104/102, 105/106, 106/103, each 5.5 m over 2.8–2.9 m where the surface model's slope is 0.6–0.93. The parameter note's "four platform risers 6.1–6.9 m and one at 0.2 m" is stale.

### 3.3 Plazas against Astete

Astete, Tomo I p. 321 (read at source): Plaza Principal 90 × 25 m, fill about 2.5 m; Plaza del Pisonay 35 × 17 m; Guardhouse platform 60 × 30 m with 3 m fill.

| | Astete | Drawn polygon (min-area rectangle) | Area, drawn |
|---|---|---|---|
| Plaza Principal | 90 × 25 = 2,250 m² | 79.6 × 37.8 m | 2,354 m² (+5 %) |
| Pisonay | 35 × 17 = 595 m² | 37.5 × 13.6 m | 408 m² (-31 %); an OSM lawn (way 844988196), not Astete's rectangle |
| Guardhouse platform | 60 × 30 = 1,800 m² | 59.2 × 25.1 m | 1,454 m² (-19 %); "placed, not traced" |

Levels in the build: Main Plaza polygon holds a tread at 2,435.9 (1,190 of 2,354 cells), a pad at 2,435.98–2,437.81 (mean 2,437.7; 661 cells) and aprons from 2,433.0 to 2,437.5 m; so the plaza is not a single plane (a 1.8 m step plus ramps), and the "Plaza Principal" outline is a different shape from the 90 × 25 rectangle. In the OSM data the open lawn that is the plaza (way 942151344, 8,730 m², centroid (-3, -73), running NNW–SSE about 230 m by 35 m, heights 2,426–2,441 m) is four times the drawn polygon and includes lawn on the Intihuatana's flank; Astete's 90 × 25 m is the filled area, whose position inside the lawn is not given. Pisonay: treads and aprons inside its 408 m² span 2,425.6–2,431.1 m (a 5.5 m range; pad 2,427.2): a sunken plaza ("excavated to 3.60 m") reads as a stepped ground. The Guardhouse pad is level (2,464.3) with the tread of its own wall.

Labels on the wrong platform: none is clearly wrong. The Main Plaza, Intihuatana (on a wall cell: 2,440.7 designed against 2,439.2 model), Three Windows, Three Doorways, Sacred Rock and Main Gate labels fall on designed ground; Torreón, Sacred Plaza, Principal Temple, Royal Residence, Condor, Mortars and Guardhouse fall on undesigned ground (finding 1).

### 3.4 Areas: is "about 13 ha" a gap or a definition difference?

Both, and the figures reconcile:

- Wright & Valencia (Tomo I pp. 344–345, read at source): agricultural terraces "ocupan un total de 4.9 ha"; "El sector Urbano ... cubre 8.5 ha"; 172 buildings. 4.9 + 8.5 = 13.4 ha. Astete: about 10 ha (p. 315).
- The OSM site outline (way 157376572) is 11.49 ha in plan. With the surface model's own slope (mean 25.3° over the outline, which a 30 m model underestimates), the outline's slope area is **13.3 ha**. So Wright's 13.4 ha is a surface (slope) area of the cleared, terraced and built ground, the outline's 11.5 ha its plan area, and Astete's 10 ha a plan figure for a tighter limit. The scope's "about 13 ha" is a definition difference (confidence medium: Wright does not say slope or plan).
- The model's built ground is a separate matter: 3.76 ha designed inside the outline (treads 2.08, walls 0.94, aprons 0.23, pads 0.17, sides 0.17, stairs 0.08, banks 0.09), 33 % of the outline. Undesigned: 7.73 ha, of which 5.69 ha lies north of z = 215 (the cleared core, 60 % of it) and 2.04 ha south of it (forest and trail). Designed share by band: z < 90 45 %; z 90–215 32 %. The 7.7 ha is raw surface model, where the urban claims sit.
- Agricultural terraces: 0.38 ha of field tread in the model against 4.9 ha. Even all treads of both uses (2.08 ha) are under half of Wright's agricultural figure. The ratio says the traced OSM walls plus the 30 m reach cover a fraction of the terraced ground; or that 4.9 ha counts tread plus wall plus bank in slope area over the whole sector including the east flank (the PIAISHM zone III), which the model labels `platform`.
- Lawn check: OSM `landuse=grass` inside the outline covers 3.38 ha, of which 1.91 ha has designed ground.

### 3.5 Construction ratios

- Batter 4° (3.7–4°, Puelles Table 1, Tomo I pp. 432–433): taken from building walls and the Qorikancha comparison; terrace walls themselves not given. Fine (inferred).
- Thickness: Puelles measured 0.80–0.90 m on a building wall, a qolqa and a wayrana; the head 0.6 m and buried body 1.5 m are choices. Designed wall cells average 1.76 m wide per metre of traced wall (0.94 ha over 5,350 m).
- Stair width 1.5 m: OSM gives `width=1` on 12 of 36 step ways (the trail steps); none of the 18 llaqta stairs carries a width. Stair riser 0.2 m: OSM `step_count` on six trail ways with the surface model's rise gives 0.21–0.31 m per step (median 0.26; steeper where the 30 m model smooths landings; way 23785319: 195 m over 854 steps, 0.23 m). A riser of 0.2 m is at the low end; no measured Inca value was found (MP32).
- Claims: 93 `building=ruins` ways (5,130 m²: median 48, mean 55, max 213 m²) against about 172 buildings (Wright & Valencia p. 345). The untraced share is 46 % by count; at the mean footprint that is about 4,300 m² more (+85 %). In addition, inside the outline are `building=yes` ways not in the layer: the Guardhouse (34 m², way 1591393591; centroid 0.3 m outside the outline), ways 844863623 and 844863644 (23–24 m² at (83, 78) and (87, 94), by the Torreón), 1436032057/-58/-59 (37, 231 and 67 m² near the Sacred Plaza, (111, 26) and (87, 86)), 840960221 (91 m²) and two modern shelters (136131090, 136131091). Some are modern; the first six deserve a look. None of the 93 claims overlaps a wall body by more than 0.4 % of claim area, so no claim sits across a traced terrace wall; 4 of 93 have 10 % or more over stair, side wall or bank. Ground relief inside the 45 claims that are partly designed: median span 0 m, p90 2.3 m, max 5.0 m (10 of 45 above 1 m).

## 4. Wall directions

Convention: OSM wiki *Tag:barrier=retaining_wall* (raw page read 2026-12-10): "Lower side is right (direction of OSM way)." Confirmed. The terrace builder expects the terrace (higher side) on the left.

Independent test: for all 161 walls inside the outline, mean rise from the right to the left of the way at offsets of 8, 15, 30 and 60 m (30 m surface model), drawn directions, no flips applied. With a threshold of 3 % slope: 144 / 146 / 144 / 143 walls agree with the drawn direction and 5 / 3 / 2 / 12 disagree at 8 / 15 / 30 / 60 m.

- **844863603** (east flank by the Condor, 37 m): -48 % at every scale. Reversed. Certain.
- **844865403** (north of the Main Plaza, 46 m): -10.5 to -6 %. Reversed. Confident.
- **1460878298–1460878303** (six parallel walls 22–44 m, east of the Intihuatana, scene (-13…12, -24…-61)): -1.1 to -5.4 % at 8 m, -0.2 to -3.7 % at 15 m, about 0 at 30 m, and **+12 to +15 % at 60 m** (drawn direction right at the larger scale, because the west cliff drops away). At 8–15 m the evidence lies inside one 30 m cell and is noise. What does settle it: the six walls are nested arcs that share their south-east end at z ≈ -24 and start progressively further out to the north-west (the shortest, 1460878303, nearest the Intihuatana node at (-13, -28)). Nested walls wrapped round a summit hold terraces that fall away from it; the drawn lower side (right, bearing 237–240°) points back to the Intihuatana. So the flip to the north-east is right, on geometry rather than on the data the build cites. Confidence medium. A check against the PIAISHM plates or one oblique photograph would close it.
- Walls "too flat to decide": my scales give the same sign as the builders' flight rule for the rest; no wall that was not flipped disagrees at both 15 and 30 m by 3 % or more. No contradiction with the log found. Ten walls change sign between 15 and 60 m (large-scale versus local slope), mostly the platform walls on the hump.

Verdict: the 8 flips stand; the stated reason for six should read "nesting about the Intihuatana", and the layer notes' "drawn facing the Main Plaza" is unverified.

## 5. Sun

`sunAtApparentSolarTime` for 20 May 1520 Julian (JD 2,276,377.5 at 0 h UT; Gregorian 30 May, a 10-day gap correct for 1500–1582): at 09:00 apparent solar time at the Machu Picchu origin altitude 33.70°, azimuth 52.12°, declination +21.78°, equation of time +3.5 min; direction (east, up, -north) = (0.657, 0.555, -0.511) in the scene frame (z south), so shadows fall to the south-west. Ollantaytambo: 33.64°, 52.07°. An independent low-precision calculation (Astronomical Almanac mean elements) gives 33.72° and 52.15°: agreement to 0.03°.

Terrain shading: along the sun's azimuth the surface model's horizon from the Main Plaza, Torreón, Guardhouse and Intihuatana is 11° at 09:00 (distance 9 km), 14° at 08:00; the sun clears it at about 07:30 and is 22–23° above it at 09:00. So the lit state at 09:00 is not affected by the skyline. No screenshot rendered (Playwright is not installed here); confidence in the convention is from the bake code reading `sun.direction` (tools/bake.mjs line 277) and the project's earlier Ollantaytambo checks.

## 6. Other things that would put later stages in the wrong place

- **Claims on raw ground** (finding 1) and **buildings without platforms**: a building stage needs its own platform levels. The simplest rule consistent with the data: level each claim's pad at the model height at its centre and cut into the adjacent tread; or extend `MAX_TREAD` / reduce the ±2.5 m cut rule only where a claim lies.
- **Intihuatana ground**: the 30 m model has no hill (Sacred Plaza is higher); the Intihuatana label stands on a wall cell. The outcrops stage needs a terrain patch from the nested walls, not the model.
- **Sacred Plaza, Principal Temple, Torreón**: on undesigned ground; the Torreón's wall ring (the OSM layer has few traced walls round it) is missing.
- **Spawn and Guardhouse**: spawn is at (-72.54468, -13.16536), 3 m from the Guardhouse centroid; ground at its label is undesigned (2,475.7 DEM) while the platform below is 2,464.3, so the hut is 11 m above the platform, as Astete describes the platform "before" it.
- **Agricultural sector beyond z = 199**: the 2.6 ha lawn polygon (way 942151331, z 132–431, heights 2,392–2,520) is mostly slope south of the Guardhouse with the trail; it has no traced walls, so any "terraces up to the Inca Trail" claim has no data in the layer.
- **Canal**: its terrace (1.8–5.5 m) runs above the urban sector (Burger); it is not among the traced walls separately; when the canal is built, do not reuse the field riser cap for it.
- **Evidence overlay**: `walls.riser` (`sourced`) and `fieldRiserMax` (`sourced`) should read `inferred`/`choice` with the canal explanation.

## 7. Recommended fixes, in order

1. Re-label the evidence: `walls.riser` and `walls.fieldRiserMax` as `choice` (informed by Bingham's "ten feet" and the surface-model slope), noting that Burger and Wright refer to the canal terrace; update the stale "6.1–6.9 m" sentence.
2. Before buildings: give each claim a pad (or extend the designed ground to all of the cleared core) so that the 71 % on raw model ground are levelled against the neighbouring treads; decide platform level per claim from the nearest traced treads, not from the 30 m model.
3. Revisit `use`: separate agricultural (zone I), eastern terraces (zone III) and urban by the PIAISHM plates; the east-flank flights should not be `platform` 0.8 m. Record area targets: 4.9 ha terraces, 8.5 ha urban, as slope areas.
4. Make the Main Plaza one plane (a single level for the pad and its adjoining tread, or a wall between), or document the 1.8 m step; reconsider the 80 × 38 m outline against the 90 × 25 m figure and the 8,730 m² lawn.
5. Check Huayna Picchu's summit position (three candidates 300 m apart) before relying on the label or the peak correction; consider centring the correction on the surface model's ridge.
6. Cap risers by local slope (reject a 5.5 m riser on a 2.8 m tread).
7. Add the Guardhouse and the likely-ruin `building=yes` ways (six) to the claims.
8. Optional: the region frame's 20 m offset, by using geodesic offsets in `siteFrame`.

## Open questions

- MP31: where is the summit of Huayna Picchu (OSM node, Wikipedia point, or the surface model's highest cell, up to 300 m apart), and what height does a national 1:25,000 sheet give (extends MP23)?
- MP32: measured riser and tread of Inca stairs inside the llaqta (the Intihuatana stair, the stair of the fountains); the PIAISHM plates or a field survey.
- MP33: heights of the agricultural and urban terrace walls by group: Fletcher et al. lidar (Tomo I pp. 383–392) or Bingham 1930 plates; extends MP7.
- MP34: PIAISHM zone boundaries (I agrícola, II urbana, III Andenes Orientales) as polygons, to replace the drawn `use` line.
- MP35: the geoid undulation of EGM2008 at Machu Picchu against the Peruvian national vertical datum.
- MP36: canopy bias of GLO-30 in the Machu Picchu cloud forest; a lidar-DTM or FABDEM comparison.
- MP37: the Main Plaza: dimensions of the whole open space (lawn about 230 × 35 m in OSM) against Astete's filled 90 × 25 m, and its two levels, if any.
- MP38: which of the six `building=yes` ways inside the outline are ruins.
- MP39: confirm the Intihuatana-flank wall directions from a plate or photograph.

## Proposed parameters

```json
[
  { "key": "mp.audit.llaqta_area_plan", "label": "Area of the OSM site outline, plan", "value": 11.49, "unit": "ha", "status": "measured", "source": "OSM way 157376572 (this run)", "note": "Slope-corrected by the surface model's mean slope (25.3°): 13.3 ha, equal to Wright & Valencia's 8.5 + 4.9 = 13.4 ha. Astete gives about 10 ha." },
  { "key": "mp.audit.llaqta_mean_elevation", "label": "Mean elevation of the llaqta", "value": 2435, "unit": "m", "status": "sourced", "source": "Astete, Tomo I p. 315", "note": "The surface model's mean over the OSM outline is 2,435.6 m. Other published values: 2,438 (Miller via Burger), 2,430 (Wikidata)." },
  { "key": "mp.terraces.canal_terrace_height", "label": "Height of the terrace that carries the canal", "value": [1.8, 5.5], "unit": "m", "status": "sourced", "source": "Burger, Tomo I p. 96", "note": "Applies to the canal terrace only; Wright 2021 adds 'in some places 4 m' for the same wall." },
  { "key": "mp.terraces.field_wall_height_eye", "label": "Agricultural terrace walls, eye estimate", "value": 3, "unit": "m", "status": "sourced", "source": "Bingham 1922, Inca Land ch. XVII ('ten feet high', 'two hundred yards long')", "note": "An 1911 eye estimate of the first flight reached from the south; walls 183 m long." },
  { "key": "mp.audit.sector_areas", "label": "Agricultural terraces and urban sector, area", "value": [4.9, 8.5], "unit": "ha", "status": "sourced", "source": "Wright & Valencia, Tomo I pp. 344–345", "note": "Treat as slope areas. The model has 0.38 ha of field tread; the urban sector is 3.4 ha designed." },
  { "key": "mp.audit.sun_0900", "label": "Sun at 09:00 apparent solar time, 20 May 1520 Julian", "value": [33.7, 52.1], "unit": "deg (altitude, azimuth)", "status": "measured", "source": "src/shared/sun.js, checked against Astronomical Almanac elements (0.03° agreement)", "note": "Eastern skyline from the plazas is 11° at that azimuth." },
  { "key": "mp.audit.stair_riser_trail", "label": "Stair riser on the Sun Gate and Huayna Picchu trail steps (OSM step_count over the surface model)", "value": 0.26, "unit": "m", "status": "inferred", "source": "OSM ways 1267978710–1267978716, 23785319 (this run)", "note": "Median of seven ways, range 0.21–0.31 m; the 30 m model smooths landings. Modern restored steps; not a measured Inca value." }
]
```

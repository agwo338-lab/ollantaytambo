# Ollantaytambo landmark coordinates (research notes, 2026-12-07)

Follow-up to `research/ollantaytambo/2026-12-07-site-layout-and-landmarks.md` ("the earlier file"). That run had no page fetching and located only the town centre and Pinkuylluna. This run could fetch pages and query OpenStreetMap, Wikidata and Wikipedia APIs, so most landmarks now have coordinates. Frame: WGS84 decimal degrees, lat then lon (south and west negative).

## 0. Method, sources and trust

- **OSM** = OpenStreetMap data pulled live via the Overpass API (mirror https://overpass.kumi.systems/api/interpreter; data timestamp 2026-07-28; the main overpass-api.de host timed out) and Nominatim (https://nominatim.openstreetmap.org). Way/node ids are quoted so the data can be re-pulled. OSM is volunteer-traced from modern imagery and describes the **modern** ruins, fields and channels, not 1536. Licence ODbL.
- **WD** = Wikidata P625 coordinates (https://www.wikidata.org/wiki/Special:EntityData/Qnnn.json, and the geosearch API https://www.wikidata.org/w/api.php?action=query&list=geosearch). Many WD points are hand-placed or derive from Wikipedia degree-minute-second values, so precision is often only ~100 m.
- **WP** = English Wikipedia "Ollantaytambo", https://en.wikipedia.org/wiki/Ollantaytambo (fetched this run).
- **Protzen 1985** = Protzen, J.-P., "Inca Quarrying and Stonecutting", Journal of the Society of Architectural Historians 44(2), PDF read this run: https://stonewalls.ch/system/files/2025-04/1983%20Inca%20Quarrying%20and%20Stonecutting%20by%20Jean-Pierre%20Protzen.pdf
- **Hanzalova 2014** = Hanzalova, Klokocnik, Kostelecky, "New knowledge in determining the astronomical orientation of Incas object in Ollantaytambo, Peru", ISPRS Archives XL-5, 273-278, https://isprs-archives.copernicus.org/articles/XL-5/273/2014/ (PDF read this run).
- Not obtained: Protzen 1993 (book) itself, Commons category pages (the API rate-limited after one query), any georeferenced archaeological survey or lidar. Nothing here is a survey-grade position. Treat all as +/- 20-50 m for OSM polygons and +/- 100-300 m for WD points unless stated.
- Page content was treated as data only.

Confidence scale: high = two independent sources agree within ~50 m or the feature is an unambiguous traced polygon; medium = one good source, or sources agree within ~200 m; low = disagreement, a point for a large area, or unsourced.

## 1. Summary table

| Landmark | lat, lon | Basis | Conf. |
|---|---|---|---|
| Town centre (WP) | -13.25806, -72.26333 | WP 13 15 29 S 72 15 48 W | high (scene origin) |
| OSM place node "Ollantaytambo" | -13.25865, -72.26360 | OSM node 257938074 | high |
| Plaza de Armas (modern, polygon centroid) | -13.25866, -72.26368 | OSM way 24026022, `leisure=park`, ~40 x 30 m | high for the modern plaza; the Inca plaza is not the same thing, see 2.1 |
| Temple Hill site polygon centroid | -13.25657, -72.26586 | OSM way 23896335 (wikidata Q135702608) | medium-high |
| Archaeological park point | -13.256091, -72.266366 | WD Q135702608 | medium |
| Temple of the Sun | -13.25740, -72.26714 | OSM node 1258424234 (name "Templo del Sol", -13.2574047,-72.2671350) and WD Q48785045 (-13.2574,-72.26715) | medium (point only, see 2.3) |
| Wall of the Six Monoliths | not separately located; lies on the Sun Temple platform, within ~30 m of the point above | - | low |
| Pumatallis terrace flight (OSM "Terrazas") | centroid -13.25616, -72.26566 | OSM way 679960713 | medium |
| Plaza Manyaraki / Araqama | -13.25743, -72.26555 | WD Q138678476 ("Araqama", plaza); OSM pedestrian way 679960780 at -13.25751,-72.26555 | medium |
| Bano de la Nusta / Templo del Agua | -13.25690, -72.26526 | OSM node 1258424222 "Fuente Ceremonial" (natural=spring); Commons image "Akva Templo en Ollantaytambo 01.jpg" geotagged -13.256878,-72.265236 | medium-high |
| Inkawatana (OSM ruin polygon) | -13.25530, -72.26705 | OSM way 416607523 (~20 x 15 m) | medium |
| "Intihuatana" node (second OSM entry) | -13.25410, -72.26730 | OSM node 1728416008 | low (140 m N of the above) |
| Pinkuylluna hill polygon centroid | -13.25714, -72.26130 | OSM way 679964230 (wikidata Q15949898) | medium |
| Pinkuylluna summit point | -13.25611, -72.26111 | WP / WD Q15949898 | medium |
| Pinkuylluna qollqa (OSM "Colcas del Tunupa") | -13.25625, -72.26107 | OSM node 6525668285 | medium |
| Temple Hill north-slope qollqa (OSM "Qolqas") | -13.25544, -72.26529 | OSM node 6577820785 | low-medium |
| Inkapintay | -13.25884, -72.25299 (OSM) / -13.25847, -72.25014 (WD Q17073767) | the two differ by ~300 m | low-medium |
| Choqana | -13.26191, -72.24912 | OSM node 3518286573 | medium (point) |
| Kachiqhata quarry (OSM polygon) | -13.26603, -72.29355 | OSM way 49860029 "Inca Quarry", ~120 x 70 m | medium |
| Kachi Qhata (WD) | -13.25861, -72.28833 | WD Q25053451 / WP Kachi Qhata | low-medium |
| Footbridge at the Urubamba, east end of town ("Puente Inca" in WD) | -13.26325, -72.26035 | OSM way 49859025 (nodes -13.2630294,-72.2604492 to -13.2635222,-72.2602199); WD Q138728258 -13.263251,-72.260384 | medium for the crossing; low that it is the Inca bridge site |
| Pachar (first line of defence per WP) | -13.27226, -72.22013 (Nominatim node 2846340937) | OSM; another OSM node -13.27650,-72.22257 | low |
| "Punku punku" gate (OSM historic=city_gate) | -13.25936, -72.25844 | OSM node 12263059102 | low |
| Church of Santiago Apostol (colonial) | -13.25758, -72.26501 | OSM way 679965747; WD Q42836469 (-13.25768,-72.26508) | high (post-conquest; out of scope for 1536) |

Note on the bridge row: WD Q138728258 ("Puente inca") is at -13.263251, -72.260384, about 30 m from the OSM footbridge. Its WD image is a wire suspension bridge over the Vilcanota (a post-Inca structure), so neither source shows an Inca bridge.

## 2. Landmark notes

### 2.1 Town grid, Plaza de Armas and street centrelines (corrects/extends earlier file section 3)

- WP: "four longitudinal streets crossed by seven parallel streets"; central plaza possibly up to four blocks, open to the east; southern-half blocks each hold two kanchas (WP, quoted in the earlier file; re-confirmed this run). No dimensions or orientation are given in WP.
- OSM streets with Quechua names trace the surviving grid. Four long streets (west to east): Calle Patacalle (way 23812357), Chaupi K'ikllu (23803963), Calle del Costado (23803959), Lares K'ikllu (23803960). Cross streets (north to south): Q'oya Rumiyoq (23803962), unnamed (23803964), Sipas K'iklla (23803965), T'ika Kiklla (23803967), Calle de Kiswar (23803968), Chachacomayoc (23803969). The count of four long streets matches WP; the six cross streets listed here are the OSM ones, WP says seven.
- **Orientation (derived from OSM geometry, high for the modern streets):** long streets run bearing 17-23 deg (mean ~20 deg, i.e. NNE-SSW; they follow the Patakancha valley); cross streets bearing 109-111 deg (ESE-WNW). Building walls in the old town give the same grid: edge-angle histogram of 23 OSM buildings peaks at 21-24 deg mod 90.
- **Spacing (derived, medium):** centreline-to-centreline between long streets about 56 m (Patacalle to Chaupi), 45 m (Chaupi to Costado), 46 m (Costado to Lares). Between cross streets in the southern half about 29 m (Chachacomayoc, Kiswar, T'ika Kiklla at u = 86.6, 115.4, 144.0 m along the axis), then 52 m to Sipas K'iklla and 43 m to Q'oya Rumiyoq (the northern part is less regular, WP says the same). Wikipedia's "two kanchas per block" is not checked against these; a modern street can be a re-cut alley. This answers the earlier file's open question 2 only provisionally; Protzen 1993 or Gasparini and Margolies 1980 should be checked.
- **Extent of the orthogonal grid, oriented rectangle (axis 22.5 deg) fitted to the six cross streets and four long streets' nodes (Patacalle only south of -13.2552): about 342 m long (along the axis) x 160 m wide.** Corners (S end west, S end east, N end west, N end east): (-13.258132,-72.264131), (-13.258688,-72.262763), (-13.255277,-72.262925), (-13.255832,-72.261556). Confidence medium-low: a rectangle fitted to modern streets; the real Inca extent is not documented in anything read.
- Street centrelines (OSM, lat,lon):
  - Calle Patacalle (way 23812357): -13.25414,-72.26286 -13.25449,-72.26281 -13.25474,-72.26285 -13.25484,-72.26284 -13.25497,-72.26279 -13.25533,-72.26278 -13.25583,-72.26301 -13.25633,-72.26327 -13.25643,-72.26332 -13.25680,-72.26350 -13.25701,-72.26360 -13.25722,-72.26370 -13.25746,-72.26382 -13.25769,-72.26394 -13.25794,-72.26405 -13.25797,-72.26397 -13.25817,-72.26405
  - Chaupi K'ikllu (way 23803963): -13.25596,-72.26264 -13.25615,-72.26272 -13.25661,-72.26291 -13.25696,-72.26308 -13.25717,-72.26317 -13.25739,-72.26326 -13.25762,-72.26336 -13.25787,-72.26347 -13.25831,-72.26366
  - Calle del Costado (way 23803959): -13.25848,-72.26324 -13.25839,-72.26320 -13.25830,-72.26316 -13.25800,-72.26304 -13.25776,-72.26295 -13.25752,-72.26286 -13.25709,-72.26270 -13.25672,-72.26255 -13.25605,-72.26231
  - Lares K'ikllu (way 23803960): -13.25587,-72.26188 -13.25619,-72.26197 -13.25686,-72.26218 -13.25723,-72.26230 -13.25762,-72.26241 -13.25767,-72.26243 -13.25791,-72.26251 -13.25817,-72.26259 -13.25867,-72.26275
  - Calle Q'oya Rumiyoq (way 23803962): -13.25643,-72.26332 -13.25661,-72.26291 -13.25672,-72.26255 -13.25686,-72.26218
  - Sipas K'iklla (way 23803965): -13.25723,-72.26230 -13.25709,-72.26270 -13.25696,-72.26308
  - T'ika Kíklla (way 23803967): -13.25722,-72.26370 -13.25739,-72.26326 -13.25752,-72.26286 -13.25767,-72.26243
  - Calle de Kiswar (way 23803968): -13.25746,-72.26382 -13.25762,-72.26336 -13.25776,-72.26295 -13.25791,-72.26251
  - Chachacomayoc (way 23803969): -13.25769,-72.26394 -13.25787,-72.26347 -13.25800,-72.26304 -13.25817,-72.26259
- Modern plaza: OSM way 24026022 nodes: -13.258449,-72.263747 -13.258502,-72.263771 -13.258599,-72.263814 -13.258621,-72.263824 -13.258720,-72.263869 -13.258781,-72.263726 -13.258797,-72.263688 -13.258850,-72.263567 -13.258871,-72.263516 -13.258567,-72.263396 -13.258449,-72.263747
- WP/OSM do not say where the Inca plaza was. The modern Plaza de Armas sits at the south-west end of the street grid, beside the Patakancha crossing; the "central plaza up to four blocks" of WP is therefore not located on the ground. Low.
- Callejon sunken terraces: WP gives ~700 m long, 60 m wide, up to 15 m deep, south of the Plaza de Armas reaching the Urubamba (WP). No coordinates found. The nearest OSM polygon is a modern field (way 679965731, `landuse=farmland`, 81 nodes) of ~620 x 880 m bounding box south of town, which is much larger than the Callejon and should not be used as its outline.

### 2.2 Rivers

- OSM treats the Patakancha as `waterway=river` (way 790437360, "Rio Patacancha", 240 nodes; the part used here runs from the northeast to the confluence). Near town it passes west of the Inca grid and east of Temple Hill, and joins the Urubamba at about -13.2636,-72.2704 (shared with the river way). WP: town "sits along the Patakancha River near its junction with the Willkanuta (Urubamba)" (consistent). Confidence for modern position: high; for 1536 position: low, because the earlier file records (Antiquity 2024, Protzen 1992) that the Inka canalised both rivers with retaining walls, and the Patakancha in town is today walled and partly diverted. Do not assume the OSM line is the 1536 channel.
- Patakancha centreline, upstream to the confluence (every 3rd node, lat,lon): -13.25138,-72.26031 -13.25153,-72.26115 -13.25190,-72.26178 -13.25237,-72.26223 -13.25278,-72.26276 -13.25355,-72.26296 -13.25465,-72.26312 -13.25567,-72.26331 -13.25687,-72.26407 -13.25823,-72.26479 -13.25925,-72.26578 -13.25985,-72.26627 -13.26085,-72.26721 -13.26226,-72.26850 -13.26304,-72.26975 -13.26351,-72.27034 -13.26364,-72.27041
- Urubamba (OSM way 24840024, "Rio Urubamba"; flows from SE to NW; WP gives its upstream name Willkanuta/Vilcanota, as the OSM note also states), nodes between lon -72.248 and -72.278 (all nodes): -13.2617,-72.2486 -13.2607,-72.2498 -13.2590,-72.2510 -13.2588,-72.2512 -13.2587,-72.2516 -13.2589,-72.2520 -13.2596,-72.2527 -13.2605,-72.2531 -13.2627,-72.2549 -13.2628,-72.2556 -13.2627,-72.2568 -13.2630,-72.2599 -13.2634,-72.2606 -13.2640,-72.2617 -13.2641,-72.2621 -13.2648,-72.2649 -13.2648,-72.2665 -13.2648,-72.2680 -13.2646,-72.2684 -13.2642,-72.2690 -13.2640,-72.2695 -13.2636,-72.2704 -13.2635,-72.2706 -13.2624,-72.2719 -13.2617,-72.2731 -13.2615,-72.2737 -13.2615,-72.2739 -13.2614,-72.2745 -13.2611,-72.2750 -13.2609,-72.2762 -13.2605,-72.2767 -13.2602,-72.2770 -13.2599,-72.2770 -13.2593,-72.2769 -13.2585,-72.2771 -13.2579,-72.2776
- WP: the Inka channelled the Urubamba "across the valley right to left and back", forming two defensive lines backed by Choqana (left bank) and Inkapintay (right bank). The OSM river is a single modern channel and does not show that.

### 2.3 Temple Hill (Cerro Bandolista), Temple of the Sun, Wall of the Six Monoliths, Pumatallis

- WP: Temple Hill is a steep hill west of Araqhama with the Pumatallis terraces facing the town; Middle sector (in front of the terraces), Temple sector (south) with the Sun Temple and Wall of the Six Monoliths, Funerary sector (north). OSM names a hamlet "Bandolista" at -13.2494,-72.2611 (node 2200495821) north of the hill; WP names the hill "Cerro Bandolista".
- OSM site polygon (way 23896335, 35 nodes, the official Ollantaytambo archaeological site outline, tagged wikidata Q135702608, i.e. the Temple Hill sector): bounding box lat -13.2539 to -13.2577, lon -72.2646 to -72.2683. Nodes: -13.256688,-72.267612 -13.255169,-72.268276 -13.253940,-72.267466 -13.253911,-72.265070 -13.254230,-72.264882 -13.254247,-72.264668 -13.254349,-72.264672 -13.255084,-72.264578 -13.255139,-72.264501 -13.255544,-72.264590 -13.255693,-72.264637 -13.255997,-72.264669 -13.256704,-72.264924 -13.256890,-72.265005 -13.256941,-72.264909 -13.257103,-72.264977 -13.257117,-72.265081 -13.257153,-72.265146 -13.257305,-72.265248 -13.257164,-72.265713 -13.257366,-72.265780 -13.257484,-72.265819 -13.257663,-72.265874 -13.257728,-72.265968 -13.257687,-72.266096 -13.257721,-72.266182 -13.257702,-72.266391 -13.257719,-72.266539 -13.257685,-72.266688 -13.257602,-72.266813 -13.257550,-72.266879 -13.257568,-72.266995 -13.257593,-72.267106 -13.257268,-72.267557 -13.256688,-72.267612
- Temple of the Sun: OSM node "Templo del Sol" -13.2574047,-72.2671350; WD Q48785045 -13.2574,-72.26715 ("Monumental structure at Ollantaytambo"). The two coincide (~5 m), probably one derives from the other. OSM "Trono del Inca" node (way 1258424215) is at -13.25751,-72.26679. A cliff-edge retaining wall (OSM way 679960983, `barrier=retaining_wall`+`natural=cliff`, 13 nodes) follows the south-east foot of the platform; ends -13.256511,-72.268332 and -13.257663,-72.265874: -13.256511,-72.268332 -13.257268,-72.267557 -13.257593,-72.267106 -13.257568,-72.266995 -13.257550,-72.266879 -13.257602,-72.266813 -13.257685,-72.266688 -13.257719,-72.266539 -13.257702,-72.266391 -13.257721,-72.266182 -13.257687,-72.266096 -13.257728,-72.265968 -13.257663,-72.265874
- Wall of the Six Monoliths: **orientation 53 deg astronomical azimuth for the wall** (Hanzalova 2014, section 3; the paper does not say whether this is the wall's long-axis bearing or its facing; the wall's axis is NE-SW if it is the axis bearing). Observation point "in the middle of the wall". Size: earlier file cites "six slabs up to ~4 m tall" from low-reliability sources; unchanged, low. Protzen 1985 (read this run) says the ramp from Kachiqhata leads up "to the site of Ollantaytambo" and that the abandoned blocks of the North and South quarries "provided the" building blocks of the religious sector; no wall coordinates.
- Pumatallis: the terraces are OSM way 679960713 (`landuse=grass`, name "Terrazas", 37 nodes, ~130 x 50 m footprint; bounding box lat -13.2555 to -13.2566, lon -72.2650 to -72.2662): -13.256587,-72.265518 -13.256599,-72.265483 -13.256446,-72.265360 -13.256424,-72.265343 -13.255981,-72.264972 -13.255883,-72.265104 -13.255837,-72.265166 -13.255789,-72.265231 -13.255774,-72.265318 -13.255738,-72.265383 -13.255710,-72.265421 -13.255655,-72.265420 -13.255621,-72.265442 -13.255583,-72.265471 -13.255561,-72.265504 -13.255536,-72.265541 -13.255847,-72.265829 -13.255893,-72.265837 -13.255917,-72.265876 -13.255986,-72.265990 -13.256016,-72.265972 -13.256328,-72.266153 -13.256346,-72.266121 -13.256359,-72.266098 -13.256376,-72.266069 -13.256394,-72.266036 -13.256412,-72.266004 -13.256429,-72.265974 -13.256450,-72.265938 -13.256472,-72.265898 -13.256495,-72.265857 -13.256527,-72.265801 -13.256558,-72.265746 -13.256596,-72.265680 -13.256633,-72.265613 -13.256654,-72.265577 -13.256587,-72.265518
  The individual terrace retaining walls are ~35 two-node OSM ways `barrier=retaining_wall` (ids 679960715-679960757) running from about -13.2565,-72.2654 up to -13.2557,-72.2657. Chord bearings of the longer terrace walls 120-127 deg (e.g. way 679960749, 15 nodes, 72 m, bearing 120; way 679960730, 61 m, bearing 127), so the terraces face about SSE-SE, toward the town. Medium.
- Other bare-rock polygons (OSM ways 679962828, 679962829) trace the outcrops and walls between the temple area and the terraces. Not used.

### 2.4 Araqhama, Plaza Manyaraki (Plaza Manyaraqay)

- WD Q138678476 "Araqama" (instance of plaza Q174782) at -13.25743236,-72.26555136. OSM has a modern bazaar of 9 small buildings (ways 679960771-679960779) and a cobbled pedestrian way (679960780, -13.25751,-72.26555) there; the colonial church of Santiago Apostol is at -13.25758,-72.26501. WP: Araqhama lies across the Patakancha and has a large plaza, Manyaraki, with very tall walls and oversized doors; plaza size not given. Protzen 1985 notes the lintels over the doorways in the Manyaraki walls "at the entrance to the fortress" are the only large blocks at Ollantaytambo resembling the quarry "needles". The plaza's size and outline are not available. Confidence: medium for the position, none for outline. The name "Plaza Manyaraqay" is not used in WP (it says Manyaraki).
- Araqhama's own extent is not delimited anywhere read. An OSM dense-building area west of the Patakancha and east of the Temple Hill terraces, ~-13.2570 to -13.2590, -72.2650 to -72.2690, is modern housing (Urbanizacion San Isidro) over the Araqhama sector; the original layout is not recoverable from OSM.

### 2.5 Bano de la Nusta, Inkawatana

- WP: the Bano de la Nusta and Templo de Agua lie north of Manyaraki (WP). The OSM spring "Fuente Ceremonial" (node 1258424222, -13.2568961,-72.2652627, `natural=spring`) is 70 m north-north-east of the WD Araqama point, consistent with WP, as is the Commons geotag above. Info panel node 1258424217 at -13.25727,-72.26578. Footway way 23768132 (4 nodes) ends at the fountain.
- Inkawatana: OSM polygon way 416607523 (11 nodes) at the north side of the Temple Hill complex: -13.255159,-72.267151 -13.255167,-72.267067 -13.255221,-72.267074 -13.255251,-72.266941 -13.255346,-72.266962 -13.255403,-72.266917 -13.255449,-72.266992 -13.255447,-72.267023 -13.255361,-72.267063 -13.255303,-72.267164 -13.255159,-72.267151
  Hanzalova 2014 calls the structure "Inticcahuarina (Incamisana)" a solar watch, and mentions another site "Altar". The earlier file's tourism-listing hint (-13.255381,-72.26695) agrees with this polygon (~15 m).

### 2.6 Pinkuylluna storehouses

- OSM polygon way 679964230 (67 nodes; wikidata Q15949898) outlines the Pinkuylluna ruins, bbox lat -13.2555 to -13.2583, lon -72.2604 to -72.2622 (about 300 x 200 m; long axis NNW-SSE toward the town). This corrects the earlier file's table (which listed three coordinates spanning 170 m): the polygon centroid -13.25714,-72.26130 lies between them. Every 3rd node: -13.256086,-72.261388 -13.257101,-72.261170 -13.257237,-72.261516 -13.257112,-72.261781 -13.257319,-72.261742 -13.257605,-72.261908 -13.257711,-72.262220 -13.258203,-72.262171 -13.258299,-72.262089 -13.258224,-72.261883 -13.258040,-72.261628 -13.257877,-72.261598 -13.257818,-72.261275 -13.257871,-72.261014 -13.257553,-72.260731 -13.257290,-72.260574 -13.256686,-72.260602 -13.256086,-72.260566 -13.255917,-72.260373 -13.255672,-72.260618 -13.255774,-72.260854 -13.255967,-72.261117 -13.256086,-72.261388
- OSM node "Colcas del Tunupa" -13.2562518,-72.2610663 and "Pinkuylluna Trailhead" -13.2576216,-72.2624149. A 20 m wall (way 679964207, `barrier=wall`, `historic=archaeological_site`) at -13.25446,-72.26001 (nodes -13.254323,-72.260106 / -13.254301,-72.260019 / -13.254680,-72.259868 / -13.254690,-72.259964), north-east of the main storehouse group, is probably a Pinkuylluna defensive or boundary wall; function unverified.
- No sourced storehouse count or per-building dimensions found. Low.

### 2.7 Inkapintay, Choqana, Pachar (defence line)

- WP: the Urubamba was channelled across the valley, giving two more defensive lines "backed by Choqana (left bank) and 'Inkapintay (right bank)"; first line was a steep terrace bank at Pachar near the Anta-Urubamba confluence; the valley was closed at Mascabamba plain by 11 high terraces; the T'iyupunku gate has two narrow doorways; Choquequillca fort defended the road to Machu Picchu, west of town (WP). Also in the Battle of Ollantaytambo article, https://en.wikipedia.org/wiki/Battle_of_Ollantaytambo.
- Inkapintay: OSM node 12263109001 (-13.2588367,-72.2529887, `historic=ruins`) vs WD Q17073767 (-13.25847222,-72.25013889). Both lie on or beside the Urubamba east of town (about 1.1 km and 1.4 km from the plaza). Disagreement ~300 m. Low-medium.
- Choqana: OSM node 3518286573 -13.2619084,-72.2491221 (Nominatim confirms), ~1.5 km east-south-east of the plaza and south of the OSM river line. The river there is at about lat -13.2590 to -13.2625. WP says left bank. Whether this is the left bank depends on the river side; the node is south of the river, which is the **left** bank looking downstream (NW). Consistent. Medium for the point; no outline.
- Pachar: Nominatim nodes -13.2722627,-72.2201268 and -13.2740471,-72.2166440; OSM archaeological node 1728416304 at -13.2764986,-72.2225724. ~4 km east-south-east of the town. Low.
- OSM "Punku punku" gate node at -13.25936,-72.25844 (historic=city_gate), ~0.5 km east of the Plaza, near the OSM Avenida Alameda Cien Ventanas; not connected to the T'iyupunku gate in any source read. Low.
- Not found: Choquequillca coordinates; Mascabamba plain terraces; any Manco-era wall traced in OSM (OSM way 1060110991, a 4 x 2 m ruin at -13.2569,-72.2563, is too small to be one).

### 2.8 Kachiqhata quarries

- Protzen 1985 (read): quarries "lie across the Urubamba River from Ollantaytambo, about 4 km southwest of it, and between 700 and 900 m above the valley floor", in "two giant rockfalls just below the cliffs of a granitic outcrop, called Negra Buena". Reached "as in Inca times by a ramp which leads down from the site of Ollantaytambo to the river and up the mountain on the left bank to the rockfalls". Three areas: North, South and West quarries (WP names them Mullup'urku, Kantirayoq, Sirkusirkuyoq). Roads: slope 8-12 deg, 4 to 8 m wide, retaining walls 1-3 m high (some over 10 m); about 80 abandoned blocks along the ramp; a slide of some 250 m drop at about 40 deg to the river at the northern end. WP: about 5 km from town, a large ramp leads to the Wall of the Six Monoliths. High for those numbers (the first is direct from Protzen).
- Coordinates: OSM way 49860029 "Inca Quarry" (`historic:civilization=inca`, 5 nodes, ~120 x 70 m): -13.266416,-72.293515; -13.266113,-72.294137; -13.265497,-72.293783; -13.265685,-72.292796. That is about 3.3 km west-south-west of the plaza and about 4 km if measured from the ramp's starting point; fits "about 4 km southwest" roughly. WD Q25053451 / WP "Kachi Qhata" gives -13.25861,-72.28833 (2.7 km west), 700 m north-east of the OSM polygon. Which is the quarry centre is undecided; the OSM polygon is probably one of the quarries. Medium-low. No source for individual ramp coordinates; the ramp starts at the Urubamba crossing near the town, see 2.9.

### 2.9 Inca bridge site

- Protzen 1985: local informants told Protzen and Squier (1877) that the large "needles" were for the bridge over the Urubamba; he doubts it because "the respective spans from either bank to the still existing pier in the river are about 20 m. and 30 m. wide" (so a pier of an Inca-era or older bridge still stands in the river). Where the pier is: not stated in the passage read.
- Candidate crossing: OSM footbridge (way 49859025) at -13.2630294,-72.2604492 to -13.2635222,-72.2602199, where the road from the town's south-east side crosses the Urubamba, and WD Q138728258 "Puente inca" -13.263251,-72.260384. Lonely Planet says the quarry hike "starts from the Inca bridge by the entrance to the village" (https://www.lonelyplanet.com/peru/ollantaytambo/attractions/ollantaytambo-ruins/a/poi-sig/1168345/363404, search summary only, tourist level). The OSM river line passes -13.26338,-72.26056 there. Whether the pier Protzen saw is at this crossing is **unverified**. Low.
- A rail/road crossing at the confluence (-13.2634,-72.2703) is modern.

### 2.10 Other features useful for the model (OSM, modern)

- Town railway station -13.26307,-72.27058 (modern, to be removed). Highway PE-28B runs along the Urubamba south of town. Church of Santiago Apostol (post-conquest) at -13.25758,-72.26501. These are modern/colonial and should not appear in 1536.

## 3. Open questions

1. Exact position and size of the Wall of the Six Monoliths and the Sun Temple platform: need a survey plan (Protzen 1993 maps; Hanzalova 2014's own Google Earth data) or hillshade of DEM/lidar. The WD/OSM point is a single node.
2. Inca plaza location and extent (WP: up to four blocks, open to the east): only the modern plaza is mapped.
3. Whether OSM's grid-spacing figures (45-56 m x ~29 m) reflect Inca blocks. Check Protzen 1993 or Gasparini and Margolies 1980.
4. Position of the standing pier of the Inca bridge and of the Urubamba/Patakancha channels in 1536.
5. Kachiqhata: which of the WD or OSM coordinates, and where the ramp enters the river.
6. Inkapintay (300 m disagreement), Pachar, Choquequillca, Mascabamba terraces, Q'ellu Raqay: no reliable points.
7. Which of the Araqhama buildings and the Pinkuylluna walls date from Manco's 1536-37 fortification (earlier file, open question 4): not addressed by coordinates.
8. Commons geotags (many photos on the Temple Hill) would allow triangulating features; rate-limited this run.

## 4. Machine-readable points

```json
[
 {
  "id": "town_centre",
  "name": "Town centre (Wikipedia)",
  "lat": -13.25806,
  "lon": -72.26333,
  "confidence": "high",
  "source": "https://en.wikipedia.org/wiki/Ollantaytambo"
 },
 {
  "id": "osm_town_node",
  "name": "OSM place node Ollantaytambo",
  "lat": -13.25865,
  "lon": -72.2636,
  "confidence": "high",
  "source": "OSM node 257938074"
 },
 {
  "id": "plaza_de_armas_modern",
  "name": "Plaza de Armas (modern, polygon centroid)",
  "lat": -13.25866,
  "lon": -72.26368,
  "confidence": "high",
  "source": "OSM way 24026022"
 },
 {
  "id": "temple_hill_site",
  "name": "Temple Hill archaeological site polygon centroid",
  "lat": -13.25657,
  "lon": -72.26586,
  "confidence": "medium",
  "source": "OSM way 23896335; WD Q135702608 point -13.256091,-72.266366"
 },
 {
  "id": "temple_of_sun",
  "name": "Temple of the Sun",
  "lat": -13.2574,
  "lon": -72.26714,
  "confidence": "medium",
  "source": "OSM node 1258424234; WD Q48785045"
 },
 {
  "id": "six_monoliths_wall",
  "name": "Wall of the Six Monoliths (approx., on Sun Temple platform)",
  "lat": -13.2574,
  "lon": -72.26714,
  "confidence": "low",
  "source": "No independent point; Hanzalova 2014 gives wall azimuth 53 deg"
 },
 {
  "id": "pumatallis_terraces",
  "name": "Pumatallis terrace flight (centroid)",
  "lat": -13.25616,
  "lon": -72.26566,
  "confidence": "medium",
  "source": "OSM way 679960713"
 },
 {
  "id": "plaza_manyaraki_araqama",
  "name": "Plaza Manyaraki / Araqama",
  "lat": -13.25743,
  "lon": -72.26555,
  "confidence": "medium",
  "source": "WD Q138678476; OSM way 679960780"
 },
 {
  "id": "bano_de_la_nusta",
  "name": "Bano de la Nusta / Templo del Agua (Fuente Ceremonial)",
  "lat": -13.2569,
  "lon": -72.26526,
  "confidence": "medium",
  "source": "OSM node 1258424222; Commons Akva Templo geotag"
 },
 {
  "id": "inkawatana",
  "name": "Inkawatana ruin polygon centroid",
  "lat": -13.2553,
  "lon": -72.26705,
  "confidence": "medium",
  "source": "OSM way 416607523"
 },
 {
  "id": "intihuatana_node",
  "name": "Intihuatana (second OSM entry)",
  "lat": -13.2541,
  "lon": -72.2673,
  "confidence": "low",
  "source": "OSM node 1728416008"
 },
 {
  "id": "pinkuylluna_hill",
  "name": "Pinkuylluna ruins polygon centroid",
  "lat": -13.25714,
  "lon": -72.2613,
  "confidence": "medium",
  "source": "OSM way 679964230"
 },
 {
  "id": "pinkuylluna_summit",
  "name": "Pinkuylluna summit (Wikipedia)",
  "lat": -13.25611,
  "lon": -72.26111,
  "confidence": "medium",
  "source": "WD Q15949898; https://en.wikipedia.org/wiki/Pinkuylluna"
 },
 {
  "id": "pinkuylluna_colcas",
  "name": "Pinkuylluna qollqa (Colcas del Tunupa)",
  "lat": -13.25625,
  "lon": -72.26107,
  "confidence": "medium",
  "source": "OSM node 6525668285"
 },
 {
  "id": "temple_hill_qolqas",
  "name": "Temple Hill north-slope qollqa",
  "lat": -13.25544,
  "lon": -72.26529,
  "confidence": "low",
  "source": "OSM node 6577820785"
 },
 {
  "id": "inkapintay_osm",
  "name": "Inkapintay (OSM)",
  "lat": -13.25884,
  "lon": -72.25299,
  "confidence": "low",
  "source": "OSM node 12263109001"
 },
 {
  "id": "inkapintay_wd",
  "name": "Inkapintay (Wikidata)",
  "lat": -13.25847,
  "lon": -72.25014,
  "confidence": "low",
  "source": "WD Q17073767"
 },
 {
  "id": "choqana",
  "name": "Choqana",
  "lat": -13.26191,
  "lon": -72.24912,
  "confidence": "medium",
  "source": "OSM node 3518286573"
 },
 {
  "id": "kachiqhata_osm",
  "name": "Kachiqhata Inca Quarry polygon centroid",
  "lat": -13.26603,
  "lon": -72.29355,
  "confidence": "medium",
  "source": "OSM way 49860029; Protzen 1985 (about 4 km SW)"
 },
 {
  "id": "kachiqhata_wd",
  "name": "Kachi Qhata (Wikidata)",
  "lat": -13.25861,
  "lon": -72.28833,
  "confidence": "low",
  "source": "WD Q25053451"
 },
 {
  "id": "urubamba_bridge_crossing",
  "name": "Footbridge / candidate Inca bridge crossing at Urubamba",
  "lat": -13.26325,
  "lon": -72.26035,
  "confidence": "low",
  "source": "OSM way 49859025; WD Q138728258"
 },
 {
  "id": "patakancha_urubamba_confluence",
  "name": "Patakancha-Urubamba confluence",
  "lat": -13.26364,
  "lon": -72.27041,
  "confidence": "medium",
  "source": "OSM ways 790437360 and 24840024 (shared node)"
 },
 {
  "id": "pachar",
  "name": "Pachar",
  "lat": -13.27226,
  "lon": -72.22013,
  "confidence": "low",
  "source": "Nominatim node 2846340937"
 },
 {
  "id": "punku_punku_gate",
  "name": "Punku punku gate (OSM)",
  "lat": -13.25936,
  "lon": -72.25844,
  "confidence": "low",
  "source": "OSM node 12263059102"
 },
 {
  "id": "grid_sw_corner",
  "name": "Inca grid fitted rectangle corner SW",
  "lat": -13.258132,
  "lon": -72.264131,
  "confidence": "low",
  "source": "derived from OSM street ways listed in section 2.1"
 },
 {
  "id": "grid_se_corner",
  "name": "Inca grid fitted rectangle corner SE",
  "lat": -13.258688,
  "lon": -72.262763,
  "confidence": "low",
  "source": "derived from OSM street ways listed in section 2.1"
 },
 {
  "id": "grid_ne_corner",
  "name": "Inca grid fitted rectangle corner NE",
  "lat": -13.255832,
  "lon": -72.261556,
  "confidence": "low",
  "source": "derived from OSM street ways listed in section 2.1"
 },
 {
  "id": "grid_nw_corner",
  "name": "Inca grid fitted rectangle corner NW",
  "lat": -13.255277,
  "lon": -72.262925,
  "confidence": "low",
  "source": "derived from OSM street ways listed in section 2.1"
 },
 {
  "id": "santiago_church",
  "name": "Church of Santiago Apostol (colonial)",
  "lat": -13.25758,
  "lon": -72.26501,
  "confidence": "high",
  "source": "OSM way 679965747; WD Q42836469"
 }
]
```

# Ground cover, colours and vegetation for a lifelike 1536 terrain (research notes, 2026-12-07)

Builds on [landscape-and-vegetation-1536](2026-12-07-landscape-and-vegetation-1536.md), which covered what grew where and what modern features to remove. This run adds measured colour, structure numbers and dataset access. Scene: 10 km square centred on 13.2581 S, 72.2633 W; heightfield is GLO-30 (30 m); lighting baked to vertex colour; current albedo rule in `tools/bake/parts/terrain.mjs`.

## 0. Conventions and what was actually done

- Tags: **[fetched]** page read this run; **[measured]** computed by me this run from open data (method in section 2); **[search]** search-result summary only; **[recollection]** background knowledge, unsourced. Confidence H/M/L.
- Fetched pages were treated as data. Requests were GET/HEAD/range-GET, plus one STAC search sent as POST by mistake (it was rejected as malformed and returned nothing); everything after used GET. No credentials read. Raster reads were small windows (a 10 km window of a Sentinel-2 scene, the ESA WorldCover tile and the Meta canopy-height tile via HTTP range requests); nothing large was saved to the repo.
- Reflectance is dimensionless; "linear" values below are what the bake should multiply light by. sRGB conversion for display or picking: standard OETF, c_srgb = 12.92 c (c <= 0.0031308) else 1.055 c^(1/2.4) - 0.055.

## 1. Ground-cover classes in the tile in June

The tile spans 2,768-4,814 m (repo `data/terrain/heightmap.json`). Elevation shares from the repo DEM [measured]: 18% below 3,000 m, 27% above 4,000 m, 2% above 4,500 m. Flat valley floor (<2,900 m, slope <8 deg) is only ~6.3 km2 of 100.

ESA WorldCover 2021 inside the tile [measured, 10 m, my crop of the tile]: grass 83.3 km2, tree 6.8, crop 5.3, shrub 1.9, built 1.3, bare 0.75, water 0.6. On the flat floor (<2,900 m): crop 55%, tree 15%, grass 10%, built 10%, water 8%. WorldCover "grass" therefore lumps puna, dry slope grass and low scrub; use elevation and slope to split it.

| Class (1536) | Where (elev, slope, aspect) | June state | Source / confidence |
|---|---|---|---|
| Valley-floor fields (irrigated, walled) | 2,780-2,830 m, slope <3 deg; the Urubamba floor and Patakancha fan | Maize harvested or being harvested; stubble, stacked stalks, bare brown soil on tilled plots; a minority still green near canals | Harvest timing: Inca calendar, https://www.tierrasvivas.com/en/the-inca-ceremonial-and-agriculture-calendar [search]; Antiquity paper on irrigation (see earlier note) [fetched earlier]. Floor NDVI in June 2023 spans 0.10-0.81 (median 0.45), i.e. a patchwork of stubble/fallow and green plots [measured]. M |
| Inca terraces | Side slopes immediately above the floor to ~3,300 m (Pumatallis, Callejon terraces), slope 15-35 deg between 1-2 m walls | Straw/brown with dark walls; a few harvested potato/maize plots | earlier note; walls not resolved at 30 m. M |
| Riparian strip | Urubamba and Patakancha margins, floor level, tens of metres wide | Evergreen/semi-evergreen shrubs and native willow (Salix humboldtiana grows "along watercourses" to 3,300 m, up to 25 m, narrow crown, evergreen or deciduous by climate https://en.wikipedia.org/wiki/Salix_humboldtiana [fetched]); alder (Alnus acuminata, 1,500-3,200 m, up to 25 m, deciduous https://en.wikipedia.org/wiki/Alnus_acuminata [fetched]); cobble and sand bars | Presence of species M; exact strip widths unsourced |
| Alluvial fans | Mouths of the Patakancha and side quebradas, 2,780-2,900 m, slope 2-8 deg | Pale gravelly soil with scattered fields | Fans per INGEMMET (earlier note) [search]. M |
| Dry inter-Andean scrub slopes | ~2,800-3,500 m, slopes 25-45 deg, strongest on sun-facing (north-facing in this hemisphere) slopes | Straw grass with olive-grey shrubs; thorny scrub and cacti low down | Composition [recollection], L-M. WorldCover shrub class has median elevation 3,400 m [measured] |
| Rock faces and talus | Steep (>40 deg) spurs and ridgelines; WorldCover bare median 4,490 m (p10-p90 2,910-4,730 m) | Grey-brown to reddish | [measured] class areas; lithology in section 2.3 |
| Puna grassland (ichu) | ~3,900-4,500 m, slopes 10-30 deg | Cured tan/olive tussocks; wet bofedal hollows stay green | Stipa/Jarava ichu is a bunchgrass of the Andean altiplano https://en.wikipedia.org/wiki/Stipa_ichu [fetched]; puna ecoregion dominant grasses [search]. M |
| Snow and glaciers | None convincingly inside the tile | The tile maximum is 4,814 m; Sentinel-2 scene classification flagged only 0.03% of pixels as snow on 8 June 2023 [measured]. Snowline in the Cusco region is ~5,000-5,200 m [recollection, L from earlier note], and a Little Ice Age lowering of a few hundred metres still leaves the tile below it (inference, L) | Existing code applies SNOW at 4,650-4,780 m: probably wrong for June (see section 5) |

### 1.1 What differs from today

| Item | Verdict | Evidence |
|---|---|---|
| Eucalyptus globulus | Absent. Native to south-east Australia; first described 1800, planted in Europe from c.1860 | https://en.wikipedia.org/wiki/Eucalyptus_globulus [fetched]; Peruvian planting promoted in the 1960s-70s agrarian reform (https://ethnobotanyjournal.org/index.php/era/article/view/121 [search]). H that it is post-1536. The 1860s date for Peru is single-sourced (earlier note) |
| Spartium junceum (retama) | Absent. Native to the Mediterranean; invasive in Peru/Bolivia | https://en.wikipedia.org/wiki/Spartium_junceum [fetched]. H |
| Agave americana | Absent as the species. Native to Mexico/US; no pre-1536 Andean record found. The Andean native "maguey/cabuya" is Furcraea andina (1,000-3,500 m), which is plausible on dry slopes | https://en.wikipedia.org/wiki/Agave_americana [fetched]; Furcraea [search, Ecuador/Peru lists]. M; one search result disputes the introduction story for Ecuador, so keep Agave out and use Furcraea sparingly |
| Opuntia ficus-indica | Uncertain; domesticated in Mexico but the search found a source calling it cultivated in arid Andes for millennia without a Peruvian date | [search] (precolombino.cl results). L. Native Opuntia/columnar cacti are safe on dry lower slopes [recollection] |
| Willows and poplars | Mostly introduced (Salix babylonica, Populus); native Salix humboldtiana is the riparian substitute | [recollection] plus Salix humboldtiana page above. M |
| Crops and livestock | No wheat, barley, broad bean, alfalfa, sheep, cattle; no ploughed monocrop look | earlier note (Antiquity). H |
| Modern town, road, rail, plantations | Remove: WorldCover built (1.3 km2, median 2,830 m) and tree cells at 3,000-3,800 m include eucalyptus [measured]; see canopy data in section 3.3 | |

## 2. Colours

### 2.1 Method (measured)

- Imagery: Sentinel-2B L2A scene `S2B_18LYL_20230608_0_L2A` (8 June 2023, 1.9% scene cloud, processing baseline 05.09, sun elevation 46.1 deg, azimuth 35.2 deg, 15:06 UTC = about 10:06 local). Data: https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_18LYL_20230608_0_L2A (bands read by range request from sentinel-cogs.s3.us-west-2.amazonaws.com).
- A 10 km window centred on the town was read for B02, B03, B04, B08 (10 m) and B11, B12, SCL (20 m, upsampled). The STAC metadata says scale 0.0001, offset -0.1, but the stored integers (B02 median 448, 1st percentile 112) are only plausible without the offset, so I used reflectance = DN x 0.0001. Confidence M on that decision (sanity check: shallow river water gave B02 0.022, B04 0.028; vegetation B08 0.2-0.35).
- Classes: ESA WorldCover 2021 (10 m) resampled onto the S2 grid, combined with elevation and slope from the repo's GLO-30 heightmap resampled to the S2 grid (scene frame x east, z south). Pixels kept: SCL in {vegetation, bare, water, unclassified}, cos(incidence) of the 8 June sun in 0.5-1.0 (excludes cast/self shadow). Medians reported, p10-p90 in brackets for broadband.
- Broadband shortwave albedo from the S2 bands with the Bonafoni and Sekertekin (2020) regression 0.2266 B2 + 0.1236 B3 + 0.1573 B4 + 0.3417 B8 + 0.1170 B11 + 0.0338 B12 [coefficients from memory, not re-checked; M-L].
- Using R=B04 (665 nm), G=B03 (560 nm), B=B02 (490 nm) as linear RGB albedo for the visible render. This is a 10 m pixel mean, so it already includes sub-pixel tussock/shrub shadow and mixed ground; that is the right thing for a vertex-baked surface that cannot resolve micro-shadow. It is BOA reflectance at one sun/view geometry (not a hemispherical albedo; BRDF effects on grass are not corrected) and a single June date in 2023. Slope grass changed little with illumination cosine (B04 0.071 / 0.073 / 0.072 at cos 0.5-0.7 / 0.7-0.9 / 0.9-1.0), so topographic bias looks small [measured].

### 2.2 Measured values (June 2023, mean of pixels in class)

Visible reflectance R / G / B, then broadband albedo (median, p10-p90) and NDVI.

| Class (filter) | n px | R | G | B | broadband | NDVI |
|---|---|---|---|---|---|---|
| Floor crop, slope <12 deg, <2,900 m | 35,488 | 0.094 | 0.081 | 0.053 | 0.161 (0.128-0.195) | 0.46 |
| Floor, NDVI <0.35 (stubble/bare/fallow) | 24,447 | 0.130 | 0.103 | 0.075 | 0.156 (0.060-0.201) | 0.21 |
| Floor, NDVI 0.35-0.50 | 15,733 | 0.097 | 0.083 | 0.057 | 0.153 | 0.42 |
| Floor, NDVI 0.50-0.70 | 18,248 | 0.068 | 0.068 | 0.042 | 0.150 | 0.59 |
| Floor, NDVI >0.70 (green irrigated) | 11,363 | 0.042 | 0.057 | 0.030 | 0.166 | 0.77 |
| Grass 2,700-3,300 m, slope >=15 deg | 127,140 | 0.062 | 0.053 | 0.040 | 0.097 (0.077-0.156) | 0.37 |
| Grass 3,300-3,900 m, slope >=15 deg | 170,648 | 0.063 | 0.054 | 0.039 | 0.106 | 0.40 |
| Grass 3,900-4,300 m, slope >=15 deg | 119,504 | 0.063 | 0.054 | 0.037 | 0.116 | 0.46 |
| Grass 3,900-4,300 m, slope <15 deg | 14,635 | 0.080 | 0.067 | 0.045 | 0.150 | 0.48 |
| Grass 4,300-5,000 m, all | ~91,000 | 0.071-0.081 | 0.057-0.064 | 0.041-0.045 | 0.115-0.136 | 0.37-0.41 |
| Shrub (WorldCover), slope >=12 deg | 11,877 | 0.045 | 0.044 | 0.032 | 0.085 | 0.48 |
| Tree (WorldCover), slope >=12 deg | 25,333 | 0.041 | 0.044 | 0.028 | 0.111 | 0.68 |
| Tree (WorldCover), flat floor | 12,680 | 0.056 | 0.058 | 0.036 | 0.131 | 0.59 |
| Bare (WorldCover), all | 4,565 | 0.090 | 0.075 | 0.064 | 0.103 | 0.14 |
| Bare, >4,300 m | 2,028 | 0.102 | 0.087 | 0.073 | 0.127 | 0.14 |
| Bare, <3,400 m | 1,233 | 0.100 | 0.087 | 0.071 | 0.116 | 0.15 |
| Water (WorldCover), floor | 3,763 | 0.028 | 0.034 | 0.022 | 0.041 (0.022-0.114) | 0.20 |
| Built (modern roofs/streets) | 8,074 | 0.133 | 0.106 | 0.081 | 0.171 | 0.26 |

Observations: (a) half the tile (49% of 20 m pixels) is classified "not vegetated" by Sentinel-2's scene classifier in June, consistent with dry-season curing [measured]; (b) hue of dry grass and soil is a brown-olive with R:G:B near 1.2:1:0.7, not saturated yellow; (c) NIR/SWIR are high, so these surfaces would look pale and warm in a false-colour but are dark in visible.

### 2.3 Literature values and lithology

- Generic albedos for comparison: green grass 0.25, bare soil 0.17, deciduous forest 0.15-0.18, conifer 0.08-0.15, open water 0.06 (ocean), fresh snow 0.80, melting snow ~0.4, dirty snow ~0.2 (https://en.wikipedia.org/wiki/Albedo, citing Markvart and Castaner 2003, Betts and Ball 1997, Hall and Martinec 1985 [fetched]). These are broadband, so comparable to the "broadband" column above; the measured 10 m values (0.10-0.16 for grass/soil) are lower than generic grass/soil, as expected for tussock, shaded and dry slopes at 46 deg sun. Confidence M.
- No measured ichu or puna albedo for this region was found. A Landsat albedo retrieval exists for the Vilcanota-Urubamba basin (supplementary file https://folia.unifr.ch/documents/336398/files/1-s2.0-s2214581826007068-mmc1.docx [search; not opened]); a spectral-library lookup (USGS splib07 / ECOSTRESS dry grass, granite, rhyolite) was not done. [recollection] pure straw grass has visible reflectance of 0.2-0.3 and fresh granite 0.2-0.35 in lab spectra; these exceed the mixed-pixel numbers above and should be treated as the colour of clean sunlit patches, not of the 30 m vertex.
- Geology is not sourced this run. [recollection] the valley and Temple Hill area expose Ordovician-Carboniferous slate/phyllite/quartzite and Permian rhyolite-dacite on the Inca quarry side (Cachiccata, pink rhyolite) with Quaternary alluvium and colluvium on the floor. Cachiccata stone and the Ollantaytambo "andesite/rhyolite" used in the temple are covered in the architecture notes; see [town-plan-and-architecture](2026-12-07-town-plan-and-architecture.md). L for rock colours beyond "grey to pink-brown and darker slate on the cliffs".

### 2.4 Recommended albedo values (copy-ready)

Linear RGB (multiplicative reflectance for the bake); sRGB hex shown for picking. All "rec" values are rounded from section 2.2 and are mixed-pixel effective albedos at 30 m. Items marked E are my estimates, not measured here.

| Class | Linear R,G,B | sRGB | Basis |
|---|---|---|---|
| Valley field, maize stubble / dry plot | 0.094, 0.081, 0.053 | #565041 | floor crop median |
| Ploughed or fallow bare soil, floor | 0.130, 0.103, 0.075 | #655a4d | floor NDVI <0.35 |
| Irrigated green plot / canal-side pasture | 0.042, 0.057, 0.030 | #3a4430 | floor NDVI >0.7 (use for a minority of fields) |
| Terrace slope (mix of soil and grass) | 0.085, 0.072, 0.050 | #524c3f | E: between floor crop and slope grass |
| Dry slope grass-scrub, 2,800-3,900 m | 0.072, 0.061, 0.045 | #4c463c | grass slope, uncorrected, cos 0.5-0.7 |
| Puna / ichu, 3,900-4,500 m | 0.072, 0.060, 0.041 | #4c4539 | grass 3,900-4,500 mix of flat and steep |
| Shrub / thorn scrub | 0.045, 0.044, 0.032 | #3c3b32 | shrub class |
| Tree crowns (molle, alder, willow, Buddleja) | 0.041, 0.044, 0.028 | #393b2f | tree class on slopes (per-instance tint around this; native evergreen is darker, deciduous alder lighter) |
| Rock face / talus | 0.100, 0.087, 0.072 | #59534c | bare class; vary +-30% for pink-grey/dark slate (E) |
| River cobble and gravel bars | 0.120, 0.105, 0.090 | #615b55 | E: slightly brighter than bare rock (L) |
| River water (shallow, clear) | 0.028, 0.034, 0.022 | #2f3429 | WorldCover water on floor; use as diffuse base plus a specular/sky reflection in the runtime if any |
| Fresh snow (if any) | 0.80, 0.82, 0.86 | n/a | existing value; Wikipedia fresh snow 0.80 [fetched] |
| Old snow / neve / dirty ice | 0.40-0.60 grey-blue | n/a | E from Hall and Martinec values above |

Comparison with `terrain.mjs`: DRY_GRASS 0.32,0.27,0.15 is about 4-5x the measured slope-grass red/green, PUNA 0.36,0.31,0.20 about 5x, SCRUB 0.16,0.17,0.10 about 3.5x, ROCK 0.22,0.19,0.16 about 2.2x. The measured set is lower overall and less saturated. Whether the current values were chosen to compensate for tone-mapping or exposure in the bake is not known to me; compare a bake render against the 2023 imagery before switching.

## 3. Vegetation structure for instancing

### 3.1 Native woody taxa

| Taxon | Height / crown | Elevation | Habit and June look | Source / confidence |
|---|---|---|---|---|
| Schinus molle (molle) | up to 15 m tall and wide; drooping, feathery crown | arid Andean zone; valley floor and lower slopes (range not stated on page) | Evergreen, hardy, drought-tolerant; pink-red fruit clusters year-round; fresh green to grey-green leaves | https://en.wikipedia.org/wiki/Schinus_molle [fetched]. H presence; floor-to-3,300 m use is [recollection] |
| Alnus acuminata (aliso) | up to 25 m | 1,500-3,200 m, moist montane slopes and valleys | Deciduous per the page; in June leaves are thinning or yellow-brown (L, [recollection]); place along Patakancha and wet quebradas | https://en.wikipedia.org/wiki/Alnus_acuminata [fetched]. M |
| Salix humboldtiana | up to 25 m, narrow columnar crown | to 3,300 m, watercourses | Evergreen or deciduous by climate | https://en.wikipedia.org/wiki/Salix_humboldtiana [fetched]. M |
| Buddleja coriacea (kiswar, q'euna) | usually <4 m, up to 12 m | 3,000-4,350 m, dry rocky soils and windbreaks | Dark green top, cinnamon-brown underside; flowers deep yellow-orange, mostly Dec-Jun | https://en.wikipedia.org/wiki/Buddleja_coriacea [fetched]. H. Incas protecting/planting Buddleja: see earlier note [search] |
| Escallonia resinosa (chachacomo) | 2-10 m | 2,600-4,200 m, seasonally dry montane forest, often with Polylepis and Buddleja | Evergreen; white racemes | https://en.wikipedia.org/wiki/Escallonia_resinosa [fetched]. M-H |
| Polylepis (queñua; P. sacra named for the Sacred Valley) | typically gnarled shrubs/small trees, 15-20 m in places | mostly 3,500-5,000 m | Evergreen, small dense leaves clustered at twig tips; dark red exfoliating bark; twisted stems; today in isolated fragments | https://en.wikipedia.org/wiki/Polylepis [fetched]; Sacred Valley link in earlier note [search]. M-H |
| Kageneckia lanceolata (lloque) | not found | recorded from Peru and Bolivia | not found | https://en.wikipedia.org/wiki/Kageneckia_lanceolata [fetched; page gave no structure]. L; use as generic dark evergreen shrub |
| Columnar cacti, Puya, Furcraea, Opuntia | not sourced this run | dry slopes below ~3,500 m (Puya higher) | accent only | [recollection]. L |

Densities and spacing are not sourced for the Ollantaytambo area. Practical placement rules (E): riparian line of willow/alder at 6-10 m spacing within 20-40 m of the river; molle singles or small groups of 3-5 at 15-25 m spacing on the floor and low terraces, field corners and plaza edges; Buddleja/Escallonia/Polylepis in gullies and on rocky benches above ~3,200 m as patches rather than scattered; ichu tussocks as a ground texture, not instances.

### 3.2 Crops and field state, 11 June

Maize harvest finishing at the floor, potatoes harvested higher with chuño-making starting; fields bare, stubble or stacked (earlier note, [search] and inference; L-M). No wheat, barley or fodder legumes. Terrace faces carry dark stone with straw-coloured edges. Quinoa and other chenopod harvest and green remnants near canals could supply the minority green plots (E).

### 3.3 Canopy in the modern data (to locate wooded patches, not to copy)

Meta/WRI canopy height (about 1.2 m resolution, v1 tiles 210031021 and 210031023, read at 10 m mean) in the 10 km tile [measured]: only 5.2% of 10 m cells have mean canopy height >=3 m and 1.2% >=8 m. By elevation: 2,700-2,900 m 5.2% (mean 5.3 m, p90 9 m); 2,900-3,200 m 5.7%; 3,200-3,500 m 9.0% (p90 12 m); 3,500-3,800 m 9.8% (p90 11 m); 3,800-4,200 m 2.2%; above 4,200 m about 0%. The tall cells cluster on the mid slopes, matching modern plantations plus remnants and gullies. WorldCover tree cells have median CHM only 1 m (p90 8 m), so land cover overstates tall forest. The CHM cannot separate eucalyptus from native trees; use it for where trees are possible (gullies, mid-slope benches), then replace eucalyptus with native scrub and open ground. Note WRI warns of slope bias (https://datasets.wri.org/datasets/meta-tree-canopy-height [search]). Confidence M that the registration is right (cross-correlation peak at zero shift).

## 4. Datasets for a land-cover map

All tests run from this environment on 2026-12-07 (HTTP via the agent proxy).

| Dataset | Licence | Access and exact name | Reachable? |
|---|---|---|---|
| ESA WorldCover 10 m v200 (2021) and v100 (2020) | CC BY 4.0 (ESA WorldCover; [recollection] licence text, not re-fetched) | `https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_S15W075_Map.tif` (3 deg tile, lower-left corner S15 W075; 84.6 MB, 36,000 x 36,000, palette) | Yes: HEAD 200, range GET 206, windowed read worked. The tile also needs no neighbour for this site; S12W072 and S12W075 exist but are not needed |
| Sentinel-2 L2A COGs (Earth Search) | Copernicus open data, free | STAC: `https://earth-search.aws.element84.com/v1/search` (GET with collections=sentinel-2-l2a, bbox, datetime works); MGRS tile 18LYL; cloud-free June scenes in 2023: 3 Jun (0.8%), 8 Jun (1.9%), 18 Jun (1.8%), 23 Jun (2.7%), 3 Jul (0.0%); bands at `https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/18/L/YL/2023/6/S2B_18LYL_20230608_0_L2A/B04.tif` etc. | Yes, range reads worked. Planetary Computer STAC search by GET also answered (data assets not tested; signing required) |
| ESRI 10 m annual LULC v02 (Impact Observatory) | CC BY 4.0 per the Planetary Computer collection record `io-lulc-annual-v02` | STAC item `18L-2023`; asset URL `https://ai4edataeuwest.blob.core.windows.net/io-lulc/io-annual-lulc-v02/18L_20230101-20240101.tif` | Catalogue yes; the blob returned HTTP 409 "public access is not permitted", so a SAS token from the Planetary Computer sign endpoint is needed (not requested: it is a separate API call) |
| Meta/WRI 1 m canopy height v1 | CC BY 4.0 per AWS registry (https://registry.opendata.aws/dataforgood-fb-forests/ [search]) | `https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/210031023.tif` (207 MB, EPSG:3857, uint8 metres; no overviews) plus `210031021.tif` for the northern strip; tile index `.../tiles.geojson` | Yes. Unsigned S3 listing also works. CHM v2 prefix `forests/v2/` exists (https://registry.opendata.aws/dataforgood-fb-forestsv2/ [search]); not tested further |
| ETH global canopy height 10 m (2020) | CC BY 4.0 [recollection] | DOI https://doi.org/10.3929/ethz-b-000609802 on the ETH Research Collection | Landing page reachable via redirects; tile download not tested |
| Hansen Global Forest Change v1.11 | CC BY 4.0 [recollection] | `https://storage.googleapis.com/earthenginepartners-hansen/GFC-2023-v1.11/Hansen_GFC-2023-v1.11_treecover2000_10S_080W.tif` (tile covers 10 S, 80 W to 70 W; the filename uses the north-west corner) | HEAD 200 (the 20S_080W file also 200, 13 MB). Not read |
| Dynamic World, Copernicus Global Land Cover | not tested | Earth Engine / CDS access needs an account | Not tested |

Notes: modern land cover includes the town and its spread (built 1.3 km2), eucalyptus plantations (tall trees at 3,200-3,800 m), and a modern crop mosaic on the floor including wheat/alfalfa (the floor is 55% "crop"). For 1536: convert built to field/open floor, convert tree cells to native scrub or open ground, and keep crop only on the floor and terraces. Sentinel-2 cloud percentages are per scene, not per window; a 10 km window may still contain cloud shadow (check SCL).

## 5. Rendering techniques for this pipeline (short)

1. Colour source: sample (a) elevation/slope/aspect rules for class, then (b) a per-vertex tint from a Sentinel-2 June composite (B04, B03, B02 median of the 3 Jun, 8 Jun, 18 Jun, 23 Jun and 3 Jul 2023 scenes) after masking shadow and cloud, to carry natural hue variation across 30 m vertices. Remove modern features via the 1536 class rules, not the imagery. [engineering suggestion]
2. Detail: 30 m vertices cannot hold the 2-5 m patchiness of terraces and stubble. Add ground detail by (i) subdividing the valley-floor and terrace area to 5-10 m (the bake notes already say vertices must be dense enough for shadows), and (ii) multiplying albedo by a seamless low-amplitude noise (+-15% luminance, hue jitter small) evaluated in the bake. [engineering suggestion]
3. Trees and shrubs: instance a small set of meshes (molle, willow, alder, Polylepis/Buddleja shrub) with baked vertex colour per instance (sun + sky visibility from the same ray tracer); keep a distance cut-off, then billboards or merged canopy blobs at >1-2 km. Per-instance random tint +-10% and scale 0.8-1.2. [engineering suggestion]
4. Terraces: the 30 m DEM erases the stepped walls. Add terrace geometry as a separate part along contours on terraced slopes, with dark stone vertex colour on riser faces and stubble/soil on treads; collision stays on the DEM. [engineering suggestion; terrace extents from architecture notes]
5. Snow: do not paint snow by height in this tile; the maximum is 4,814 m (section 1). If distant peaks (Veronica etc.) are rendered, treat them separately.
6. Atmosphere: sky/fog from the bake already; low saturation distance haze helps hide the 30 m facets. [engineering suggestion]

## 6. Open questions

1. Should the recommended albedos replace the current ones as is? The measured values are 2-5x darker than `terrain.mjs`; test whether the bake's exposure and ACES hide this, using a June 2023 true-colour crop as reference. Also check my no-offset assumption on the S2 integers by an independent source (SNAP/GDAL scale tag on a second scene).
2. Pure-surface spectra (USGS splib07 / ECOSTRESS) for dry grass, granite, rhyolite and phyllite were not checked; no measured Andean puna albedo found. Sentinel-2 values are mixed pixels at one date and sun geometry.
3. Bedrock map and colours for the tile (INGEMMET geological sheet for Urubamba/Cusco) were not read; rock hues are estimates.
4. 1536 field mosaic on the floor (what share bare vs stubble vs green) and exact harvest dates are unsourced; the modern June pattern (NDVI 0.1-0.8) is a different crop mix.
5. Which native taxa really occupied the dry lower slopes (Furcraea, Opuntia, Kageneckia, Tecoma), and densities and spacing for all, need a Sacred Valley floristic source (the PhytoKeys Polylepis work and Q'EUNA article named in the earlier note are leads).
6. Whether Agave americana and Opuntia ficus-indica occurred before 1536 in the Urubamba valley remains unresolved; Eucalyptus and Spartium are settled as absent.
7. The Planetary Computer signed URL for ESRI LULC, ETH canopy tile access, Hansen tile name for this location, CHM v2 access, and Dynamic World were not tested end to end.
8. Canopy: separate eucalyptus from native stands in modern imagery (e.g. spectral/texture cues, historic aerial photographs) before treating CHM tall cells as locations of 1536 woodland.

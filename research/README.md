# Research

Working notes from research runs, one file per run, named
`YYYY-MM-DD-topic.md`. Notes are written in whatever form suits the run. Each
claim carries a source or is marked as unsourced, and each file ends with its
open questions. Files are not revised after the run; later runs add new files.

Findings that hold up are written into the [encyclopedia](../encyclopedia/);
values the model uses go into the parameter registry (`src/shared/params/`).
Open questions from all runs are merged in [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md),
the starting point for briefing a new run.

The index below is maintained even though the notes are not: *Status* says
whether a file is still current, and *Supersedes* names earlier files it
corrects or replaces in part.

| Date | File | Topic | Status | Supersedes |
|---|---|---|---|---|
| 2026-12-07 | [anchor-date-and-sun](2026-12-07-anchor-date-and-sun.md) | Choice of date and time; solar position computation | current |  |
| 2026-12-07 | [site-layout-and-landmarks](2026-12-07-site-layout-and-landmarks.md) | Landmark coordinates, state of the site in 1536, town plan (network-limited run) | partly superseded |  |
| 2026-12-07 | [landmark-coordinates](2026-12-07-landmark-coordinates.md) | Landmark positions and outlines from OSM, Wikidata, Protzen 1985; street centrelines; machine-readable points | current | site-layout-and-landmarks (coordinates) |
| 2026-12-07 | [ollantaytambo-in-1536](2026-12-07-ollantaytambo-in-1536.md) | Manco Inca's movements 1536–37, defences, population, the battle, construction stoppage | current |  |
| 2026-12-07 | [town-plan-and-architecture](2026-12-07-town-plan-and-architecture.md) | Grid, kancha buildings, materials, Temple Hill, terraces; measurements from Protzen and Gasparini & Margolies | current |  |
| 2026-12-07 | [landscape-and-vegetation-1536](2026-12-07-landscape-and-vegetation-1536.md) | Modern features in the DEM, rivers, vegetation, agriculture, glaciers, sky | current |  |
| 2026-12-07 | [local-sunrise](2026-12-07-local-sunrise.md) | Sunrise over the DEM horizon at key landmarks on 11 June 1536 | current |  |
| 2026-12-07 | [ground-and-vegetation-appearance](2026-12-07-ground-and-vegetation-appearance.md) | Ground-cover classes, measured June albedos (Sentinel-2), tree structure, land-cover dataset access, rendering notes | current |  |
| 2026-12-07 | [data-sources-survey](2026-12-07-data-sources-survey.md) | Sources per layer (plans, imagery, elevation, water, roads, palaeoecology, geology, comparative sites, 3D models): coverage, licence, access, value | current |  |
| 2026-12-07 | [construction-details](2026-12-07-construction-details.md) | Foundations, walls, openings, floors, streets and channels, roofs, terraces, Temple Hill: dimensions from Protzen, Gasparini & Margolies, Valer Barcena 2024 | current | data-sources-survey (roof pitch) |
| 2026-12-07 | [daily-life-and-material-culture](2026-12-07-daily-life-and-material-culture.md) | Household furnishings, ceramics, textiles, June agricultural work, animals, street and plaza life, wear; from Cobo via Bray, Protzen, Garcilaso, Guaman Poma, Met objects (Rowe, Cobo, Gasparini & Margolies not read directly) | current |  |
| 2026-12-07 | [object-forms-for-modelling](2026-12-07-object-forms-for-modelling.md) | Museum measurements and reconstructed profiles for ceramics, kero, tunic, spindle, llama loads; gaps for hearth, batan, storage | current | daily-life-and-material-culture (dimensions) |
| 2026-12-07 | [modern-earthworks-in-dem](2026-12-07-modern-earthworks-in-dem.md) | Railway, station, roads, car parks and riverside works in the 30 m DEM: transect tests; none resolved; tree crowns the larger artefact | current |  |
| 2026-12-07 | [household-objects-dimensions](2026-12-07-household-objects-dimensions.md) | Hearth, grinding stone, looms, house storage, bedding, maize and potato in May-June: dimensions from Cobo (Spanish text), Rowe 1946, Bingham 1915 pot measurements, Machu Picchu excavations | current | object-forms-for-modelling (hearth, batan, loom, storage gaps); daily-life-and-material-culture (loom type, batan size, spindle whorl) |
| 2026-12-08 | [people-of-the-town-1536](2026-12-08-people-of-the-town-1536.md) | Who was in the town on 11 June 1536 (Manco at Calca vs Tambo from Titu Cusi, Relación del sitio, Pizarro; garrison, retainers, proportions), June activities, dress with dimensions (Cobo Bk. 14, Rowe), soldiers' gear, Machu Picchu stature (Verano), Guaman Poma figure pages, visible densities | current | ollantaytambo-in-1536 (Manco's location, H1); daily-life-and-material-culture (fire-fast reading, in part) |
| 2026-12-08 | [animals-in-the-town](2026-12-08-animals-in-the-town.md) | Llamas and alpacas (herds, loads, gear, colours, body measurements), guinea pigs, dogs, ducks, wild fauna; Cobo Bk. 9-10, 12-13, Garcilaso, Rowe 1946, zoometric papers; 1536 horses and herds | current | daily-life-and-material-culture (animal rows, cuy numbers); object-forms-for-modelling (llama size, loads) |
| 2026-12-08 | [walls-masonry-and-plaster](2026-12-08-walls-masonry-and-plaster.md) | Plaster state in 1536, dressed base (C3), fieldstone, adobe gables, Temple Hill ashlar, colours and linear albedos, Protzen figure list, Commons photographs | current | town-plan-and-architecture (adobe dimensions: measured sizes now in Protzen ch. 7) |
| 2026-12-08 | [roof-structure-and-thatch](2026-12-08-roof-structure-and-thatch.md) | Roof understructure (ledges, notches, tripods, viguetas, mat, ties, stakes), timber and cordage, ichu thatch, eave/ridge/gable, hipped halls, Cobo Bk. 14 ch. 3 read at source, Guaman Poma p. 1160, figure and photo list; G&M roof chapter, Lee, Nair 2018 not reached | current | construction-details (section 6: Cobo "two codos" concerns old ordinary highland houses, not royal houses; Cobo reference) |
| 2026-12-08 | [kancha-entrances-and-northern-blocks](2026-12-08-kancha-entrances-and-northern-blocks.md) | Layout and entry of the northern blocks (14-21), alley with channel in blocks 18 and 20, kancha gate location, form, levels; recommendation for deep blocks and short hall A | current | town-plan-and-architecture (gateways, block pairing in the north) |
| 2026-12-08 | [design-review-inca-official](2026-12-08-design-review-inca-official.md) | Review of the model's design choices from screenshots, in the voice of an Inca steward of the estate: twenty findings ranked by severity (missing terraces, road and Cien Ventanas wall; Temple Hill and Pinkuylluna massing; esplanade levels; wall base and gates; plaster and thatch colour; plaza; dress, poses, life), what to keep, open questions | current |  |
| 2026-12-08 | [esplanade-levels](2026-12-08-esplanade-levels.md) | Levels of the esplanade: cross-fall from Chaupi Calle to Pata Calle (Protzen "casi plano", Valer's crowned Chaupi Calle, channel-grade arithmetic, Valer's GPS against the DEM), retaining wall and terraces west of Pata Calle, courts, south threshold, published elevations | current | design-review-inca-official (finding 3: proposed retaining wall of 2–4 m, now Valer p. 176 for its existence) |
| 2026-12-08 | [ear-spools-meals-khipu-water](2026-12-08-ear-spools-meals-khipu-water.md) | Garcilaso Bk. I chs. 22-23 on Tampu's privileges (reed ear plugs under half the Inca's size, black llautu, cropped hair), Rowe and Guaman Poma's lists; Cobo Bk. 14 ch. 5 meals (8-9 a.m., back to back); Guaman Poma's storehouse and accountant drawings, khipu form, counting with pebbles; water drawing and aryballos carrying | current | design-review-inca-official (findings 14, 15, 18: hour of the meal and Garcilaso passage verified) |
| 2026-12-08 | [thatch-appearance](2026-12-08-thatch-appearance.md) | Finished surface of ichu thatch: Squier 1877 pp. 392-395 read at source (clipped, stepped eave rather than a shaggy fringe), Bingham 1913, three Commons photographs (Machu Picchu reconstruction, Ollantaytambo roof): ridge cap, mounding, cord rows, verge, colour of new and old ichu | current | roof-structure-and-thatch (Squier's "fringe" read second-hand there) |

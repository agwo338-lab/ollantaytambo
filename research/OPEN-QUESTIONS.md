# Open questions

A ledger of the questions research runs leave open, merged across files. Brief
new runs from here rather than from every note. Unlike the run notes, this
file is maintained: when a run answers a question, mark it **answered** with
the file that answers it; when the model settles it by a choice, say so; drop
questions that stop mattering.

States: **open**, **partial** (some evidence, not settled), **answered**,
**modelled** (settled in the model by a recorded choice, still open as
history), **dropped**.

## Town and architecture

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| T1 | Block and kancha dimensions, street layout as built (Protzen Figs. 2.10, 2.13; Bingham maps 554–555) | site-layout 2, landmark-coordinates 3, town-plan 1, data-sources-survey | partial | Model uses OSM centrelines. Block 7 traced from Fig. 2.13 (affine fit, RMSE 0.17 m) and the outer walls of blocks 2, 3, 5, 6 from Fig. 2.10 (RMSE 1.36 m) in data/sites/ollantaytambo/features/protzen-town.geojson; traced walls sit 0.1–1.2 m off the OSM-derived street edges. The archive.org scan of Fig. 2.10 repeats a ~30 m strip west of a stitching seam, so the western blocks are untraced. Open: a clean scan of Fig. 2.10; the remaining blocks |
| T2 | Inca plaza: location and extent (up to four blocks, open to the east?); its surface, and whether Chaupi Calle's line crossed it as a channel | landmark-coordinates 2, review 6 | modelled | Blocks 11–12 open in the model (choice), one ground of trodden earth; the dividing street ends at the plaza's edges and only its channel crosses (review 11). Open: the COPESCO 1993–94 plaza excavations |
| T3 | Original kancha door heights: 2.70 m (Gasparini & Margolies) vs "not much taller than modern" (Protzen) | town-plan 9, construction-details | modelled | Model uses 2.1 m (choice). G&M's 2.70 m is an average not shown to come from Ollantaytambo; a scaled drawing (Protzen Fig. 2.19 or the Fig. 2.13 section) would settle it |
| T4 | Plaster colour per building; Late Inca vs Classic; the rule for the two clays (by coat, building type or block) | town-plan 7, daily-life 8, walls 4, review 7 | modelled | walls §3: two clays, pinkish red and yellow ochre (Protzen ch. 7), no white, no paint recorded in the town. Model: one clay per block on its street faces, a building inside differing in one case in four; albedos desaturated (choice). Open: Munsell values and distribution (M7) |
| T5 | Street water channels: width, position (centre or along doors) | town-plan 3, data-sources-survey, construction-details | partial | Valer Barcena 2024 pp. 126–135, 174–185: along the kancha wall base in Pata, Horno and Chaupi Calle, against the terrace wall in Lari Calle, centred only in the first transverse street (0.15 × 0.06 m); 0.54 × 0.40 m (Pata, Lari), 0.25 × 0.12 m (Chaupi); fall 2–5 cm/m. All restored in cement (see C5). Protzen's Fig. 2.6 is the Hundred Niches wall, not a street channel. Horno Calle: two sections in the thesis (0.17 × 0.27 m, sect. 4.3.2.3; 0.54 × 0.40 m, sect. 4.4.2.3); the conclusions retain the smaller. Modelled (tools/bake/town/streets.mjs). Open: original sections under the cement; Chaupi Calle's alternation order (sides read here as W, E, W from the south); the Laris Calle terrace wall itself |
| T6 | Thatch thickness on houses vs Cobo's "two cubits" | town-plan 11, data-sources-survey, construction-details, roofs 3 | modelled | roofs §2.2: Cobo Bk. 14 ch. 3 (read at source) concerns old ordinary highland houses and excludes the Incas' stone buildings, so it is no figure for the town; the 0.9 m `town.roof.thatchCobo` is relabelled. Model 0.30 m at the eave, 0.20 m at the ridge (choice). Leads: Nair 2018 (Chinchero), Gose 1991, Lee 1988a |
| T7 | Magnetic declination for Protzen's 110.5° bearing (c. 1989) | town-plan 2 | open | Grid orientation comes from OSM instead |
| T8 | Gibaja (1984) and Hyslop (1990) not read | town-plan 12, data-sources-survey, daily-life 1 | open | Neither found online. Gibaja and Nuñez del Prado (1966–67) are also the basis of the loom attribution for the stone rings (see M1) |
| T9 | Roof pitch | data-sources-survey, construction-details | answered | construction-details: Protzen ch. 2 gives 55–58° for gables in the kancha, ch. 13 gives 60 ± 3° for standing gables in general; the Manyaraki hall implies about 61°. Registry 57.5° (in both ranges), checked against the OCR |
| T10 | Rafter and purlin sizes and spacing, timber species; tripods, rafter pairs or both in the kancha buildings | roofs 1, 2 | modelled | No measured Inca rafter. Model: rafter pairs 0.10 m at 0.65 m (the Pinkuylluna gable-peg spacing, inferred), ridge pole 0.15 m, cane mat in 0.3 m bands (choices, after Lee via Protzen ch. 13). Leads: Lee 1988a, Nair et al. 2018 |
| T11 | How ichu was laid and fixed (bundle size, courses, net, ridge cap); eave overhang; thatch over the gables | roofs 4, 5 | modelled | Courses 0.24 m (shader), rounded ridge roll, 0.5 m overhang (choices). Leads: Gose 1991, Nair 2018, Cusco thatching ethnography |
| T12 | Interior posts or hip frame in the open halls and Manyaraki Hall A (Lee 1998: posts at Inkallacta, unverified) | roofs 6 | open | Model: hipped frames of common, jack and hip rafters without posts (choice) |
| T13 | G&M pp. 300–315 (roof chapter with figures); Guaman Poma's house drawings beyond p. 1160; open-licence photographs of reconstructed understructures (Machu Picchu, Inkallajta) | roofs 7, 9, 10 | open | |
| T14 | Measured reflectance of dry ichu, new and weathered | roofs 8, thatch-appearance 4 | open | Model: weathered [0.15, 0.125, 0.09], new [0.30, 0.22, 0.10] (choices); 70/20/10 % weathered, mid, new roofs |
| T15 | Painted decoration on the town's plaster; plaster renewal and loss; whether the gate jambs and lintels were plastered; adobe sizes in kancha gables | walls 5, 6, 8, 9; painted-wares 2 | partial | Painted-wares run: black bands attested at the Qorikancha and Choqana (Protzen Fig. 13.24), red plaster at Soq'amarka; Cobo's painted chiefs' houses. Model: one black band inside the principal house of the top court (inferred), all else plain; worn foot 0.45 m, bare gate stone |
| T16 | Mapping of model block rows to Protzen's blocks 17–21; whether the N–S alley in 18 and 20 is Inca; whether 14 and 16 were unwalled groups like 15; northern gates | entrances 1, 5, 6, 7 | modelled | entrances 4.2: the deep row is built as W/E compounds either side of a 1.8 m N–S alley with a drain (`town.north`), buildings in the northern 34 m around a court, a gate from the long street straight into it, open yards to the south (footprints choice). Row 4 west (block 14) is still a standard kancha block. Open: the block mapping; the alley's date; 14 and 16 |
| T17 | Gate sizes and jamb recess of K2E and K13W; position of the gate along hall A's back wall; sill and court levels | entrances 2, 3, 4 | partial | Block 7 gates traced (0.70–0.75 m passages, with 0.1 m added for the drawn lines). Position answered from Fig. 2.13: both gates of block 7 open 1.25–1.5 m from the inner face of A's south end wall, beside A's side door to the south corner court (`town.kancha.gate`, 2026-12-09); the inferred gates of blocks 2, 3, 5, 6 and the typological gates follow it. With spans scaled to the block, every southern block now has hall A (`town.gate.directBelow` no longer applies there); hall A's floor at street level plus a 0.1 m sill (`town.gate.sill`, choice). Open: gate sizes (typological gates 1.6 m, a choice, against 0.70–0.75 m in block 7); Figs. 2.16, E.3, 15.5; Bingham map 554 |
| T18 | Where the estate's lord lodged (Q'ellu Raqay or a town compound) | review 9 | open | Nothing in the model marks it |
| T19 | Ridge cap of Inca-period highland roofs; hip-corner finish on Cusco thatch (Raqchi, Q'eswachaka, Huchuy Qosqo) | thatch-appearance 1, 5 | open | Model: folded ichu cap 0.35 × 0.15 m (choice, after the Machu Picchu reconstruction) |
| T20 | Guaman Poma's house drawings beyond p. 1160: ridge, eave, cord nets; whether field cords showed on Inca roofs | thatch-appearance 2, 7 | open | |
| T21 | Garcilaso Bk. VI ch. 4 in Spanish on thickness and the clipped eave (Squier's translation is loose) | thatch-appearance 3 | open | |
| T22 | Thatch thickness at the eave on dated reconstructions; whether Sondor-huasi's stepped, tile-like edge applied to rectangular houses; the model followed at Machu Picchu | thatch-appearance 6, 8, 9 | open | Model: 0.25–0.30 m lip from a Machu Picchu photograph (inferred) |
| T23 | Black band heights and motifs in highland Inca interiors (Niles 1999: 298; Protzen 1993: 237, 2005; Huánuco Pampa, Inkallajta, Machu Picchu, Chinchero plaster reports) | painted-wares 2 | open | Model: centre 1.8 m, mid-niche as at Choqana |
| T24 | House C stair: count, tread size, projection and rise (Protzen Figs. 2.18, K7E mirror); the front wall of the upper floor (Figs. 2.14–2.15); whether the upper floor opened to the court | painted-wares 4 | open | Not modelled |
| T25 | Gate fastener (sujetador) height and recess size (Protzen Figs. 2.16, 2.17, 13.3) | painted-wares 4 | open | Not modelled |

## Temple Hill, terraces and defences

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| D1 | Wall of the Six Monoliths and Sun Temple platform: position, size; monolith dimensions (Protzen Fig. 14.2) | landmark-coordinates 1, town-plan 4, construction-details | **answered** | temple-of-the-sun (sizes of the six monoliths, fillets, batter 7.5°, side walls) and temple-sector-location (position ±5 m, axis 53°, forecourt 2890 m); remaining doubts in D9–D15 |
| D2 | Pumatallis terraces: number, heights, widths, steps (Protzen Figs. 3.2, 3.8, 3.12) | town-plan 5, construction-details | partial | Needed before terraces are modelled. Text gives the ramp (over 350 m, 8°, retaining wall up to 16 m) and the Andenes Graciles (up to 18 m); storehouses-and-pumatallis: about 16 walls 6.5 m apart read off Fig. 3.2 (scale unconfirmed), heights not measured; see D21. Modelled 2026-12-09 from the OSM trace (13 + 14 walls, two stairs) with equal risers of about 5 m fitted to the DEM (`PUMATALLIS.walls`, inferred). |
| D3 | Valley-floor terrace heights; Inca river walls and canalisation of the Urubamba and Patakancha (Farrington 1983) | town-plan 10, landscape 2, in-1536 9, construction-details | partial | Maskabamba terrace walls average 2.90 m, the wall above Lari Calle 2.46–2.60 m (Valer 2024); Farrington not read |
| D4 | Which defensive works existed by 11 June 1536 (T'iyupunku, Choqana, perimeter wall, Pinkuylluna towers, Pachar bank) | site-layout 4, landmark-coordinates 7, in-1536 5, town-plan 8 | open | No excavation dating exists (Protzen) For 1520 (works-1520 6): Protzen holds the T'iyupunku wall-walk and parapet, Choqana and the small ruins on the temple ramp to be Manco's ("very possible", "very probable"); none is in the model |
| D5 | Was work on Temple Hill in progress in June 1536? | in-1536 6, site-layout 5, temple-of-the-sun 5, works-1520 0–4 | partial | For 20 May 1520 (works-1520): most probably an unfinished site still worked (about 45 % worked that season, 30 % paused but recent, 25 % dormant), since every dated stoppage candidate either did not end the work (Qolla revolt under Pachacuti, Sarmiento ch. XL–XLI) or came later (civil war, invasion); Gasparini & Margolies: under construction at the Conquest. Open: pottery or radiocarbon dates of the Temple Hill debris (Gibaja 1984, Kendall 1985 unread) |
| D6 | Was the Temple of the Sun meant to be roofed; plaster on ashlar? | town-plan 6, temple-of-the-sun 10 | modelled | No evidence either way (Protzen: "probablemente una plataforma"; plaster open in ch. 12). Modelled unroofed, bare dressed stone (choice) |
| D7 | Documented solstice alignments of Temple Hill or Pinkuylluna | anchor-date 2 | open | |
| D8 | Number and widths of the Pumatallis terraces; which Pinkuylluna storehouses were roofed in 1536 | review 5 | partial | Overlaps D2; storehouses-and-pumatallis: about 16 walls 6.5 m apart read off Fig. 3.2 (scale unconfirmed), heights not measured; see D21. Roofing: no source; the model roofs all but P111 (`STOREHOUSES.roofedIn1536`, choice); see D23. |
| D9 | Monolith heights: Fig. 14.2 (3.5–4.45 m) against the end elevations of Fig. 14.5 (up to 5.5 m) | temple-of-the-sun 1 | open | Needs an independent measure (photogrammetry, a dated photograph with a person) |
| D10 | True azimuth of the monolith wall: Protzen's declination and survey date; Hanzalová's 53° against 49.7° magnetic; the true-vs-magnetic rotation of Fig. 3.8 | temple-of-the-sun 3, temple-sector-location 1 | partial | 50–53° ±4. Decides whether the face is lit at 09:00: the sun (azimuth 50.5°) lies almost in the wall's plane |
| D11 | Section Y-Y of Fig. 14.2: rock level behind the wall, trench depth, platform surface against the forecourt; is the 2890 m spot height on the forecourt or the rock? | temple-of-the-sun 2, temple-sector-location 2, 4 | open | Trench read at about 8 × 1.3 m, 2.3 m deep (low confidence) |
| D12 | The upper-course stones Rugendas drew on monoliths 3–6 (1843/44): Inca-set, so present in 1536? Loose Block 15's place in 1536 | temple-of-the-sun 4 | open | |
| D13 | The 45 loose blocks: sizes and positions; the Ten-Niche Enclosure and Unfinished Gate outlines; the platform's NW closure | temple-of-the-sun 7, 8, temple-sector-location 5 | open | Fig. 3.8 crops the enclosure; positions ±2–3 m from a rectified trace |
| D14 | Colour and reflectance of the weathered pink rhyolite; plaster or paint on the monoliths | temple-of-the-sun 9, 10 | open | No measurement in the sources read; the registry's value stays a choice |
| D15 | Unread: Protzen 1985a (JSAH 44(2)), Llanos 1936, Ubbelohde-Doering 1941/1966, Gibaja 1984 and Kendall 1985 sequences; the 20,000-worker passage (Acosta cap. L or Cieza cap. LI) | temple-of-the-sun 5, 6, 11 | open | |
| D16 | Primary survey of the water temple (Wright et al. 2014, ASCE): plan, fountain block dimensions, elevations; georeferenced positions of the 16 fountains beyond the OSM points | fountains 1, 2, 5 | open | Paywalled; Princess Fountain and Fountain House positions from OSM (±10–20 m) |
| D17 | The flood that buried the Inca floor at the foot of Temple Hill by about 2.4 m (Doran: "the 1600s", unsourced); its effect on basin heights and the plaza ground | fountains 3 | open | Model reading: not applied; basins set in the present ground at their spouts' measured heights (WATER.system.groundLevel, choice) |
| D18 | Date of the Princess Fountain and Fountain House (1530s per Doran, unsourced) and of the Manyaraki canal; the "Ñusta" name has no sixteenth-century source | fountains 4, 8 | open | |
| D19 | Size, height and orientation of Inkamisana's carved rock face (Protzen Fig. E.7, no scale); whether its stepped cuts bedded walls, and how tall | fountains 9 | open | Model reading: 27 m along the break of slope, benches 1.0 and 2.3 m, back wall 3.4 m (choice); courses laid on some beds, others left empty |
| D20 | Dry-season (June) flow of the Patacancha and the Media Luna stream (SENAMHI or ANA gauges) | fountains 7 | open | Model reading: fountains ran in June 1536 (inferred) |
| D21 | Pumatallis: measured wall heights and tread widths; the scale of Protzen Fig. 3.2 (a 20 m grid assumed); fountain positions in the five lowest walls; masonry of the risers | storehouses 1, 2, 9; fountains 6; pumatallis-flanks 1, 2, 4 | partial | pumatallis-flanks 2026-12-10: Fig. 3.2 scale confirmed at 20 m per square; 16 walls, 76/33 m long, 95 m deep; masonry uncut fieldstone in clay (ch. 3), esplanade wall fitted. Heights unpublished: about 2.5 m and a 40 m rise from photographs and the stair count, against about 67 m in the surface model; the model follows the surface model (walls 4–7 m) |
| D22 | Positions of storehouse groups P1, P2, P4–P7 and B1–B3 (Fig. 5.2 schematic, ±50 m); which OSM walls are which; door, window and floor sizes of type 2 buildings; ridge height and pitch | storehouses 3, 4, 6, 11 | partial | P31–P33 traced from OSM. Section read off Fig. 5.15 (2026-12-09, `STOREHOUSES.type2.section`): front wall 2.4 m, ridge 6.7 m above the front floor and 3.0 m in, both slopes about 55°, door 0.8 × 2.0 m; window sizes a choice. Positions of P1, P2, P4–P7 still open; the model places the P1 group east of the town (choice). OSM way 679964219 (19 × 5 m, axis up the DEM slope) and retaining wall 679964213 (P3's bearing, 2970–3000 m) are candidates for the unlabelled building and P4 |
| D23 | Whether the storehouses were roofed and filled in 1536; the path and stair from the town to them; who kept them (qollqa kamayuq) | storehouses 5, 7; D8; paths 2.2 | partial | paths 2026-12-10: no source names a path to the P groups; P110–P112 need no stair of their own (a ladder, Protzen ch. 5); the model's path is a choice built on the attested forms |
| D24 | What the Pumatallis terraces carried in 1536 (maize stubble inferred) | storehouses 10 | open | Modelled as maize stubble with stooks, some treads bare or turned (`PUMATALLIS.cover`, choice) |
| D25 | Hyslop 1984, road-construction chapter: measured widths of footpaths against roads, step heights, retaining-wall batter, how often switchbacks occur | paths 1, 4 | open | Not read; quoted second-hand |
| D26 | Measured riser and tread of Inca stairs (Inca Trail, Choquequirao, Pisac, Pumatallis, T'iyupunku) | paths 1.2 | open | None found; the model's 0.2 m riser is a choice |
| D27 | UNESCO Qhapaq Ñan nomination dossier (2014): typologies of road sections, widths, stair types | paths 1 | open | 542 MB; not opened |
| D28 | Is the modern Pinkuylluna trail an Inca line? Was a storehouse group reached from the road at the foot or from above? | paths 2.2, 3; D23 | open | Field survey or LiDAR |
| D29 | How the Patacancha–Lares road leaves the town, and its fabric | paths 2.1 | open | Protzen ch. 1 names the road only |
| D30 | Access to Cusco-region qollqa groups (Snead); controlled single entrances (Huánuco Pampa, Morris & Thompson 1985; Raqchi) | paths 3 | open | |
| D31 | Pumatallis: the foot spot height on Fig. 3.2 and the level of the fork landing; a photogrammetric or surveyed section of the flight to settle the 40 m against 67 m rise | pumatallis-flanks 1, 6 | open | Model follows the 30 m surface model |
| D32 | Pumatallis flanks: rock (welded tuff, altered andesite, breccia or schist?) and its colour; whether the north-end walls end in rock or short return walls; cover of the flanks in 1536 | pumatallis-flanks 3, 4 | open | Model: bare jointed rock outcrops, colour a choice |
| D33 | What the head of the flight meets: height of the Sector Medio apex above the top tread; Building N; the two short stairs at the head; whether projecting steps reached the treads | pumatallis-flanks 5, 6 | partial | Model: Building N (53 m², hipped) on a platform 7.5 m above the top south tread at the head of the main stair, which runs on up the outer face of the southern flight from a 2 m landing at the fork; a 9 m stair at the north end of the last wall towards the Sector Funerario. Height above the top tread, N's place (Fig. 3.2 and the traced flight agree only to about 10 m) and the rest of the Sector Medio open |
| D34 | Who built the Temple Hill works and the Late-style adobe halls (Manyaraki, Araqhama, the town's south edge, the Fountain House): Pachacuti, Huayna Capac or Manco? Gibaja (after 1532, pottery) and Kendall (Manco) read only through Protzen; the style matches Quispiguanca (c. 1498) | works-1520 3, 5, open 2, 6 | open | Modelled present (choice) |
| D35 | Where was Huayna Capac in May 1520, and who governed the estate (Pachacuti's panaqa, Hatun Ayllu; Rostworowski 1970)? | works-1520 open 4, 5, may-1520 6 | open | |
| D36 | Is the T'iyupunku gate (without its parapet) older than Manco? Dates of the river diversion and of Choqana | works-1520 open 7, 8 | open | |
| D37 | How many of the "tired stones" on the ramp and road predate 1520 | works-1520 open 9 | open | |

## Construction details

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| C1 | Kancha floor level relative to street and court; courtyard surface; levels of the esplanade (retaining wall west of Pata Calle?) | construction-details, entrances 4, review 2, esplanade | partial | esplanade: the western column is a plane falling from Chaupi Calle to Pata Calle by 1.0–1.5 m (`town.esplanade`, inferred from Valer's crowned Chaupi Calle), the drop to the river taken by fieldstone walls of at most 2.7 m below Pata Calle (first wall recorded by Valer p. 176; height, number and the terraces below are choices). Interim: hall A's floor is the street at its gate plus a 0.1 m sill (`town.gate.sill`, choice); the court is levelled to its platform. Leads: Protzen's epilogue on the COPESCO 1993–94 plaza excavations; the 1988–89 survey of block 7 (Fig. 2.13 section); municipal spot heights |
| C2 | Height of kancha perimeter walls to the eaves, and of the dressed base per block (0.80–2.20 m, varying "de manzana a manzana") | construction-details, walls 1 | modelled | Base height drawn per block within 0.80–2.20 m (choice); walls 3.0 m (choice). Open: Figs. 2.10, 2.13 and 12.6, Agurto 1987; joint width, coursing and stone sizes of the base (walls 2) |
| C3 | Was the dressed base plastered? | construction-details, walls 3, review 1 | modelled | walls §1: probably yes (Protzen; no ledge where the plastered fieldstone meets it). review 6 prefers it bare (fitted work on outer faces only). Model shows it bare on street faces (`town.wall.baseExposed`, choice, both views in the note). Open: plaster traces in base joints; Protzen's English wording |
| C4 | Foundations, batter and terrace fill elsewhere: Wright & Valencia Zegarra (2000), Kendall (1985), Hyslop (1990) | construction-details | open | None reachable in the run. Protzen gives batter 2–6°, mostly 4° (ch. 12); the model's walls are still vertical |
| C5 | Which of Valer's street-channel figures are original and which restored (Horno Calle: 0.17 × 0.27 m on p. 130, 0.54 × 0.40 m on p. 181) | construction-details | open | The UNSAAC plates (láminas 3, 3A, 4) or a field check |
| C6 | Kancha floor and court levels against the streets at block 7 (Protzen Fig. 2.13 section, Fig. 2.10 plan); Valer's plates 3, 3A, 4 and plan 03 with channel sections and levels | esplanade 1, 2 | open | The OCR lacks the drawings |
| C7 | Height and build of the retaining wall west of Pata Calle and of the Patakancha channel walls (Farrington 1983; Gibaja's INC reports; INC/COPESCO 1988–94) | esplanade 3 | open | Modelled as up to three fieldstone walls of at most 2.7 m (choice) |
| C8 | Sign of the cross-fall at the south end: does the Chachacomayoq drain fall east (Gibaja) or the street west (DEM, Pata Calle channel grade)? | esplanade 7 | open | A field levelling would settle it |
| C9 | Whether the 30 m surface model is raised over the town by modern roofs; a LiDAR or drone surface of the west edge | esplanade 5, Q4 | open | Valer's GPS sits about +5 m from the DEM, spread ±10 m |
| C10 | Steps or ramps from Pata Calle to the river: the gap in the lower terraces in line with a cross street near the middle of Pata Calle (Protzen ch. 2); the two OSM flights of steps | esplanade 6 | open | No stair modelled yet |

## Landmarks and positions

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| L1 | Coordinates of the main landmarks | site-layout 1 | partial | landmark-coordinates gives most; see L2–L4 |
| L2 | Kachiqhata: which coordinates; where the ramp meets the river | landmark-coordinates 5 | open | |
| L3 | Inkapintay (300 m disagreement), Pachar, Choquequillca, Mascabamba terraces, Q'ellu Raqay | landmark-coordinates 6 | open | |
| L4 | Inca bridge pier; river channels in 1536 | landmark-coordinates 4, in-1536 9 | open | Overlaps D3 |
| L5 | Triangulating features from geotagged photographs | landmark-coordinates 8 | open | |

## Landscape and vegetation

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| V1 | Replace the albedos with measured values? | appearance 1 | answered | Calibrated in the model (ground-cover model) |
| V2 | Sentinel-2 integer offset; broadband coefficients | appearance 1 | open | |
| V3 | Pure-surface spectra for grass, granite, rhyolite, phyllite; bedrock map (INGEMMET) | appearance 2–3 | partial | slopes-surface: bedrock units described (Carlotto et al. 2007; INGEMMET 2011, 2023) and mixed-pixel rock albedos measured; lab spectra still missing (SL2), unit polygons not obtained (SL1) |
| V4 | Field state in June 1536: bare, stubble or green; harvest dates (Cieza, Guaman Poma, Garcilaso) | appearance 4, landscape 6 | modelled | Modern June NDVI pattern used; Marcacocha record (V5) may bear on maize. daily-life §3.1 (Guaman Poma's May and June pages, viewed): maize cut and stooked in May, potatoes dug in June; written c. 1615, so partial support only |
| V5 | Native taxa and densities on the dry lower slopes (Furcraea, Opuntia, Kageneckia, Tecoma); Sacred Valley floristic source | appearance 5, landscape 8, data-sources-survey | modelled | Densities are choices. Lead: Marcacocha palaeoenvironmental dataset (BGS, OGL, doi:10.5285/58d434f7-81ab-4086-b6f2-d90a775ff439), decadal pollen over ~1,200 years; not downloaded |
| V6 | Agave americana, Opuntia ficus-indica before 1536 | appearance 6 | open | Eucalyptus and Spartium settled as absent |
| V7 | Date of eucalyptus introduction in the Cusco valleys (1860s single-sourced) | landscape 4 | partial | slopes-surface: Frogley et al. 2025 (Ambio) say Andean trees were replaced by eucalyptus "since the late nineteenth century" (Dickinson 1969, Gade 1975 not read: SL14); Bingham 1912–15 saw one or two groves near Cusco. Does not affect the model |
| V8 | Separating eucalyptus from native stands in modern imagery | appearance 8 | modelled | Plantations replaced by scrub woodland |
| V9 | Modern features in the DEM: railway, station, road, bridges, flood walls, buildings | landscape 1, data-sources-survey, modern-earthworks | partial | modern-earthworks: railway, station yard, roads and car parks are below the 30 m grid's resolution (cuttings smoothed over, no embankment on open ground), so no surface edits; river banks cannot be told from Inca walls. Remaining artefacts: tree crowns (grove west of the station 10–16 m; see V13) and buildings. Zenodo 18920925 covers Cusco (UTM 19S), not Ollantaytambo. Lead for finer ground: SAN 1956 aerial frames 8485-1022 to -1024 (licence unknown) |
| V10 | Debris flows on the Patakancha fan since 1536 | landscape 3 | partial | slopes-surface: INGEMMET 2011 describes the fan and quebrada (24 km, 6.6 %); the nearest dated events are Runtumayo 2005 and Ñaupaderrumbe 2020–22; nothing dated before the 20th century (SL13) |
| V11 | Veronica's glacier c. 1536; visibility from town and the plaza | landscape 5, review 8 | open | |
| V12 | June haze and burning; climate normals (SENAMHI) | landscape 7 | partial | slopes-surface: fires in Cusco are mainly August–October (Román et al. 2025), Marcacocha charcoal suppressed AD 1400–1540 (Chepstow-Lusty et al. 2009); Huancayo AOD about 0.10, September peak; no Cusco aerosol record (SL12) |
| V13 | Tree crowns in the DEM on the valley floor: remove by a surface offset over wooded floodplain, or subtract an estimated crown height? | modern-earthworks | modelled | Neither: tools/bake/crowns.mjs lowers wooded valley-floor patches (WorldCover trees) to a plane fitted to the open ground around them, where that ground is level, before any mesh is built (thresholds in src/shared/params/terrain.js, choice). 55 nodes in 7 patches; the grove west of the station comes down by up to 17 m to 2,794–2,800 m, other near-town nodes by under 3 m. The bumps at x 90–240, z 570–600 and x −540…−510, z 630–690 are the scarp shoulder and the terrace step (monotonic in the grid), not crowns, and are left. Open: crowns on slopes and slope feet; crown skirts beyond the WorldCover pixels (up to ~4 m at one far patch); one 2.6 m lowering at a slope foot (x −1050, z −480); FABDEM (GLO-30 with forests and buildings removed) as an alternative source, licence to check |

## History of 1536

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| H1 | Where Manco was in May–September 1536 (Calca or Ollantaytambo) | site-layout 3, in-1536 1, town-plan 8 | partial | people-1536 §1.1: Titu Cusi (1570) and the Relación del sitio place him at Calca through the first siege; he moved to Tambo after the Calca raid, undated; Pedro Pizarro (Spanish text) has the court at Tambo only after about September. Probability of his presence on 11 June about 0.25 (inferred). Open: the date of the move (Hemming, Betanzos, Herrera, Murúa); where Sacsasiray was |
| H2 | Exact date of Hernando Pizarro's attack | in-1536 4 | open | |
| H3 | Population and garrison in June 1536 | in-1536 7, daily-life 11 | modelled | people-1536 §1.2: no figure exists; no standing garrison, the adult men levied to Cuzco; shares by group and visible densities are choices in the registry (people). Open: Glave and Remy 1983, the 1540s encomienda records and visitas for the population and its mitmaq groups; whether fortress labour was already assembled in June |
| H4 | Any Inti Raymi-type ceremony in June 1536 | in-1536 8, daily-life 4 | modelled | people-1536 §2.4: Cobo Bk. 13 ch. 28 describes the Inti Raymi as a rite of the royal-blood Incas on Cuzco's hills; Rowe (1946: 400) says it was held differently and at other times elsewhere. No source places a festival or a fire ban at Ollantaytambo; the model keeps ordinary household work (see M3) |
| H5 | Hemming's text; Relación del sitio del Cuzco; Herrera, Cobo, Betanzos, Murúa | in-1536 2–3, daily-life 11 | partial | people-1536 read Titu Cusi (Urteaga 1916), the Relación del sitio (1879) and Pedro Pizarro (Lohmann 1986) in Spanish, and Cobo directly. Hemming (lending-only), Herrera, Betanzos, Murúa still unread |
| H6 | Which river was diverted for the 1537 flooding | site-layout 6 | open | |
| H7 | When exactly Manco moved from Calca to Tambo, and whether any labour levy was already at Ollantaytambo in June | people-1536 1, 3 | open | Hemming, Betanzos, Herrera, Murúa |
| H8 | Where Sacsasiray was (Manco's feast during the Calca raid) | people-1536 2 | open | Urteaga places it near Soray, north-west of Ollantaytambo |
| H9 | Whether Manco's army held captured horses by June 1536 | animals 6 | modelled | None in the scene; Pizarro mentions only the pasture raids and a horse killed at the Tambo gate in 1537 |
| H10 | Year of Huayna Capac's death in Rowe, Hemming, Rostworowski, Julien; Cabello Valboa and Sarmiento in the original | empire-date 2 | open | |
| H11 | Whether the 1520s epidemic reached the Urubamba valley, and when | empire-date 3 | open | |
| H12 | Machu Picchu: Rowe 1990 (the 1568 document), who held Picchu, population and seasonal use; Berns | empire-date 1 | open | |
| H13 | Which Temple Hill phases belong to Huayna Capac; whether work was under way c. 1525 | empire-date 5 | open | |
| H14 | Maize harvest at 2,800–2,900 m in the Urubamba valley (INIA dates; Polo, Cobo Bk. 12–13, Molina): order of fields, tools, drying, filling the storehouses | empire-date 4, may-1520 4 | open | |
| H15 | Whether Aymoray had a dated rite at Cusco or Ollantaytambo; how the chroniclers' Julian months map to the solar year (Zuidema, Ziółkowski, Urton) | empire-date 6, may-1520 2 | open | |
| H16 | Dates of first Spanish contact (Pizarro 1524–28, Alejo García) and the Chiriguano frontier | empire-date 7 | open | |
| H17 | Guaman Poma pp. [246] and [1154] at full size: the caption of [246], the number and form of the stooks | may-1520 1 | open | The model's stooks and back-loads follow the small images |
| H18 | Harvest practice in Quechua terms (stooks, husking in the field or the court, strings of ears; González Holguín 1608, Acosta Bk. 4 ch. 16, Garcilaso Bk. VIII; Gade, Mayer, Zimmerer); labour per hectare at the Cusco maize harvest | may-1520 3 | open | Model: 30 at work on the Pumatallis, about 30 person-days a hectare assumed |
| H19 | Share of men levied from the Cuzco valleys for Huayna Capac's northern war; the year he left Cuzco (Cieza, Cabello Valboa, Murúa, Niles, D'Altroy, Julien, Rostworowski) | may-1520 5 | open | Model: a quarter of men away (`people.present`, `households.present`) |
| H20 | Armed men or store-keepers (collcacamayoc) attested at royal estates (Cobo Bk. 12) | may-1520 7 | open | Model: one to three armed men in the plaza |
| H21 | SENAMHI Urubamba/Ollantaytambo normals for May (rain, frost days, minimum temperature); May flows at Pisac and Km 105 (Goyburo Peña 2021, fig. 10) | may-1520 8 | open | |

## Daily life and material culture

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| M1 | What Nuñez del Prado (1966–67) and Gibaja (1984) based the loom attribution of the stone rings on; any loom parts, spindle whorls or weaving tools from the kanchas; which loom type and height a ring at 1.8–2.0 m implies (Guaman Poma's weaving drawings not viewed) | daily-life 1, 3 | partial | household-objects: Cobo Bk. 14 ch. 11 gives the common loom as staked on the ground outside doors or in patios, and a wall-leaning frame for fine cloth; no source ties looms to the rings. Warp lengths and Guaman Poma's loom pages still open (M12) |
| M2 | Cobo Bk. 14 ch. 4 in full (house, doors, beds, mats) and Rowe (1946: 223–224, 292) in the original | daily-life 2 | answered | household-objects: Spanish text (1890–95 ed.) and Rowe in Bulletin 143 read; Hamilton page equivalents still open (M14) | Currently read via Bray (2003) and via Protzen ch. 2; archive.org copies are lending-only |
| M3 | Whether the three-day fire fast was observed outside Cuzco and falls on 11 June 1536 | daily-life 4 | partial | people-1536 §2.4: nothing in Cobo, Rowe, Guaman Poma or the Relación extends the fast beyond Cuzco; the model keeps hearth smoke. Betanzos, Molina and Polo de Ondegardo still unread |
| M4 | Number and type of animals kept in a kancha; llama herds, corrals and colour proportions (Guaman Poma, Flores Ochoa, Cieza, Cobo Bk. 9) | daily-life 5 | partial | animals §1–4: Cobo, Rowe and Garcilaso read; commoners limited to ten llamas; cuy in the kitchens; dogs and Muscovy ducks; measured llama and alpaca sizes from modern herds. No source puts a herd inside a kancha; counts and colour shares remain choices. Open: A1–A6 below |
| M5 | Dimensions and stone types of batan and una from Cuzco-region excavations (Machu Picchu, Chokepukio, Pisaq); Yale Peabody Machu Picchu catalogue | daily-life 6 | partial | household-objects: rocker 0.42 × 0.21 × 0.05–0.07 m (Cobo), 0.30–0.80 m long (Rowe); base slab size still unmeasured (Bingham 1930 fig. 193) |
| M6 | A household assemblage from Machu Picchu (Bingham; Burger & Salazar 2003, 2004): counts of aryballos, plates, spindle whorls, tweezers, needles, grinding stones | daily-life 7 | partial | household-objects: Bingham 1915 pot sizes; one room with 34 ollas, 7 aryballoi, 15 plates (Bastante et al. 2020); Burger & Salazar not reached |
| M7 | Colour of Ollantaytambo plaster and mortar (Munsell samples) and soot evidence on interior walls | daily-life 8, walls 4 | open | Overlaps T4. Model: three plaster albedos, desaturated (choice) |
| M8 | Reflectance of Inca camelid fibre dyed with cochineal, Relbunium, indigo; Munsell values from conservation reports (Phipps 2011; Cardon 2007) | daily-life 9 | open | Museum colour samples in the note are display-referred, not albedo |
| M9 | Whether maize was stored shelled in jars or on the cob in bins, and in which buildings | daily-life 10 | open | Protzen ch. 5 finds no pottery in the qollqa |
| M10 | Weapons and equipment of Inca soldiers in 1536 (Guaman Poma, Betanzos) | daily-life 12 | answered | people-1536 §3.4: Cobo Bk. 14 ch. 9, Rowe (1946: 274–276), Guaman Poma p. 196: quilted cotton armour, cane or cotton helmets, round back shield, sling, star-headed mace, macana |
| M11 | Plan size and pot-hole diameters of an Inca clay stove (Bingham 1930 figs. 125–126; Rowe pl. 77 g; Quave, Kennedy & Covey 2019 on Maras kitchens) | household-objects 1 | open | Model uses a 0.5 × 0.4 m plan, a choice |
| M12 | Loom warp lengths; Guaman Poma's weaving pages (pp. 215, 217, 564, 645, 647); Franquemont, Cahlander, A. P. Rowe | household-objects 3 | open | |
| M13 | Whether frost-and-sun chuño making happens at 2,790 m in June | household-objects 5, daily-round 4, activity-traces 4 | open | Needs frost frequency at Ollantaytambo (a weather-station record of nights below 0 °C); fresh potatoes only in the model |
| M14 | Hamilton (1990) page equivalents for the Cobo passages read in the 1890–95 Spanish edition | household-objects 4 | open | |
| M15 | Rowe's indoor pirwa and plastered floor pits: verify González Holguín (1608: 285); meaning of *qona* and *raki* in the Machu Picchu excavation lists | household-objects 6, 7 | open | |
| M16 | Measured jars and hearths from household floors at Huánuco Pampa (Morris & Thompson 1985; Morris 1981); whether Cobo's commoner households apply to estate staff | household-objects 8, 9 | open | Ollantaytambo excavation data: T8 |
| M17 | Skin, hair and cloth reflectance for Andean people and undyed camelid fibre | people-1536 6 | open | Model uses choice albedos; overlaps M8 |
| M18 | Ear-spool size (Rowe ~5 cm vs Cobo palm-size) and Cobo's men's pigtail; whether the Tambo, Incas by privilege, wore spools (Garcilaso Bk. I ch. 23) | people-1536 7, review 3 | partial | ear-spools §1: Garcilaso Bk. I chs. 22-23 names Tampu (with Urcos and Yucay) among those granted pierced ears, the hole under half the Inca's, plugs of totora reed; Rowe lists "Tampo" among Incas by privilege; Cobo's palm size is the Inca's own. Open: whether Poma's "Tanbo" is Ollantaytambo or Pacaritambo; the Emecé text |
| M19 | Mitmaq groups settled at Ollantaytambo and their headdress | people-1536 8 | open | A 16th-century visita would name them |
| M20 | Work at 09:00: time-of-day patterns of household and field work | people-1536 9, daily-round 1 | modelled | daily-round: Cobo, Garcilaso and Poma give only the two meals (8–9 a.m. and evening) and early rising; Murúa, Polo, Betanzos and Cieza unread. Scene-card shares in `households.js` are choices built on that |
| M21 | Guaman Poma's drawings at full resolution (decoration, tocapu; llama, dog and cuy figures, pp. 225, 320, 891, 1160) | people-1536 10, animals 7 | open | 550 px images suffice for posture |
| M22 | Inca-period sizes of llama, alpaca, cuy and dog from archaeology (Wheeler et al. 1995; Sandweiss & Wing 1997; Machu Picchu fauna) | animals 1, 5 | open | Modern herds are the proxies in the registry |
| M23 | Herd colour division (Acosta Bk. 4 ch. 41; Garcilaso Bk. VI) and any llama colour census | animals 2, 10 | open | Colour shares are a choice |
| M24 | Whether ear tassels, ribbons, bells and pack pads are Inca-period | animals 3 | open | Bells probably colonial; the model uses tassels only |
| M25 | Corrals in excavated kanchas at Ollantaytambo | animals 4 | open | Protzen reports none; the model keeps llamas out of the courts |
| M26 | Ethnography of cuy keeping (Gilmore 1950; Morales 1995) | animals 8 | open | |
| M27 | Cobo's 6–8 arrobas llama load: error or another arroba | animals 9 | open | Garcilaso's 3–4 arrobas used |
| M28 | Hour of the morning meal (Cobo Bk. 14 ch. 5) | review 4 | answered | ear-spools §2: Cobo Bk. 14 ch. 5, "á las ocho ó nueve de la mañana"; Garcilaso Bk. VI ch. 1 "de las ocho a las nueve". At 09:00 the first meal is under way |
| M29 | Whether static smoke wisps and automatic indoor exposure fit ART-DIRECTION or need it amended | review 10 | open | Interiors are near black at 09:00 |
| M30 | Whether Garcilaso's "Tampu" and Guaman Poma's "Tanbo ynga" (pp. 84, 337, 347, 740) mean Ollantaytambo, Pacaritambo or a lineage; Sarmiento's ayllu list; a check of Bk. I chs. 22-23 in the Emecé text | ear-spools 2, 3 | open | |
| M31 | A clean reading of Cobo Bk. 14 ch. 2 on ear discs (OCR damaged); measured Inca-attributed spools (Museo Inka, Larco, Machu Picchu collections) | ear-spools 1, 4 | open | Met 313272-3: 4.8 cm, "Inca (?)" |
| M32 | Physical size of khipus: main cord and pendant length distributions (Ascher and Ascher 1981; Khipu Database Project) | ear-spools 6 | open | Garcilaso: pendants of three quarters of a vara (about 63 cm) |
| M33 | Who fetched water in Inca towns, and how (Cobo Bk. 14 chs. 3-4, 6; Molina, Polo on girls' tasks); a drawing of an aryballos carried on the back | ear-spools 7, daily-round 6 | partial | Who: girls and women (Poma's girls' tasks, daily-round); no water kept in the house (Cobo Bk. 14 ch. 4, activity-traces). Carrying by a strap through the handles and over the lug rests on museum interpretation |
| M34 | Rows, columns and counters of Guaman Poma's yupana (p. 360 at higher resolution) | ear-spools 9 | open | |
| M35 | What hung from the Ollantaytambo pegs and rings; Guaman Poma's peg drawing (cited by Protzen as 1980 [1615]: 123) not located | decor 1 | open | Model: cloth on a cord between facing rings in a few courts (choice) |
| M36 | Which compound housed an official in 1536, and where a duho stood (Gibaja 1984, Hunter 2020 not read) | decor 2 | open | Model: one duho by the door of the house nearest the plaza (choice) |
| M37 | Whether Betanzos's door-insignia rule (Pt. 1 ch. 22) held in provincial estates, and how long after Pachacuti; parallels in Polo, Cobo Bk. 12, Murúa | decor 3 | open | Model: emblems on 30 % of court-facing house doors |
| M38 | A Cusco-region source for household conopas before 1536 (Sillar 2009; Brooklyn "Camelid Conopa"; Molina) | decor 4 | open | Arriaga 1621 (Huarochirí) used as comparison |
| M39 | Mats or cloth at Inca house doors: a wider search (one pass through six chroniclers found none) | decor 5 | open | None modelled |
| M40 | Cantuta in towns: who grew it and where (Cieza, Polo, Murúa); whether it flowers in June | decor 6 | open | Model: a bush in about a fifth of courts (choice) |
| M41 | Huancas at the town's canals or edges; ritual objects on the hanan/hurin boundary | decor 7, 8 | open | Not modelled until canal heads are traced |
| M42 | Inca-period dung fuel in the Cusco region (hearth, pottery or coprolite studies; Rowe) | decor 9 | open | Sillar 2000 is modern ethnography |
| M43 | OCR gaps: Arriaga's blue powder; Cobo's estado in the cantuta height; the chapter of Pizarro's duho passage in other editions | decor 11 | open | |
| M44 | Floor assemblages from Ollantaytambo kanchas: Gibaja 1984, INC Cusco reports, Hyslop 1990; room-by-room lists in Hernández Garavito 2021, D'Altroy & Hastorf 2001 (Hatunmarca), Burger & Salazar (Machu Picchu by room) | household-activity-areas 1, 3, 5, 6 | open | The model places work before the doors and middens at wall feet after Cane 2011 (Mantaro, comparison) |
| M45 | Where Ollantaytambo households put refuse; whether courts were swept and floors plastered or packed; any Spanish remark on daily sweeping (Cobo, Poma, Murúa) | household-activity-areas 2, 9, 10; activity-traces 3 | open | Model: small ash-and-sweepings patches at wall feet, a broom at some doors (choice) |
| M46 | Any source for sitting or working in the sun in the morning (Arriaga, Poma's drawings of seated figures) | household-activity-areas 8, daily-round 7 | open | The scenes score sites for sun by a ray test (choice) |
| M47 | Maize processing in the Cuzco valley: how cobs were shelled (by hand, beaten in sacks, trodden), sorting by colour, rates | daily-round 2 | open | |
| M48 | Chicha brewing: where in the house (room, court, special rooms), steps and vessel sizes (Hayashida 2008, Jennings & Chatfield); the Cuzco arroba; whether Garcilaso's ban on *sora* applied at Ollantaytambo | daily-round 3; activity-traces 2, 9 | open | Brewing in about one household in twenty, in a large jar by a fire (inferred) |
| M49 | Whether a household in June 1536 had an adult man at home at all | daily-round 5 | choice | 15% in `households.js`; tied to H3 (the levy to the siege) |
| M50 | Children's games and toys: Cobo's chapter on games (Bk. 14), Poma's drawings of children (pp. 205–236, not viewed) | daily-round 8, activity-traces 8 | open | Toys in the toddler pit kept to stones and a rag doll (choice) |
| M51 | Who took the June count of stores (Poma p. 249) at Ollantaytambo during the siege, and whether it was held | daily-round 9 | open | One court in about sixteen (choice) |
| M52 | Form of the perforated toasting pot (*cazuelas de barro agujereadas*, Cobo Bk. 14 ch. 5): excavated sherds, Bray 2003's culinary typology | activity-traces 1 | open | Modelled after the modern callana (comparison) |
| M53 | Brooms, ash disposal, washing up: the Andean ethnographies (Allen, Weismantel, Mayer, Sillar) not read at source | activity-traces 3, household-activity-areas 7 | open | |
| M54 | Inca-period spindle and whorl measurements (Machu Picchu, Yale Peabody; Rowe 1946 pp. 240–242; Cahlander; Arnold & Espejo) | activity-traces 5 | open | Museum values search-reported only |
| M55 | Whether cobs hung in husk-braided bunches (*watana*) were an Inca practice | activity-traces 6 | open | Not modelled |
| M56 | Dye pots and dye plants in household use | activity-traces 7 | open | |
| M57 | Cobo Bk. 14 chs. 8–9 (sling, ropes, farm tools) in a cleaner scan | activity-traces 10 | open | |
| M58 | What hung on the interior stone pegs, and the pegs' height in the Ollantaytambo houses (Protzen ch. 2 gives them for house C without heights) | life layer (interiors) | open | Pegs at the niches' mid-height; a coca bag, cord or gourd on about half (choices) |
| M59 | Who lived in any one kancha: an excavation report with finds for blocks 7, 15 or 20 (COPESCO, DDC Cusco); Niles 1987 and 1999 on double-jambed gates and status | rank 1, 2 | open | Model: tiers by distance to the plaza (choice) |
| M60 | Quantified elite against commoner assemblages in the Cuzco region (painted serving ware, meat, storage, servants): D'Altroy & Hastorf 2001, Hayashida 2008, Covey, Kendall | rank 3, 7 | open | |
| M61 | Huánuco Pampa VB5 per building: hearths, grinding stones, jar sizes (Morris & Thompson 1985); the Cuzco aqllawasi (Cobo Bk. 13); any mention of aqllakuna at Ollantaytambo | rank 4, 5 | open | Model: one weaving and brewing kancha (choice) |
| M62 | What the northern blocks did against the south (lodging, service, plaza side) | rank 6 | open | Model: households of the commoner kit, a third away |
| M63 | Metalworking in the Urubamba valley | rank 8 | open | Not modelled |
| M64 | Simapuqio–Muyupata (Hunter 2021): georeferenced extent and house count; Sector B house sizes, walls and roofs; who lived in Sector A; whether it was occupied in June 1536 | yanakuna 1, 4, 5, 8 | open | Supports retainer housing on the south bank, not on the river flat |
| M65 | Glave & Remy 1983 on yanakuna, Collas and Aracama settlement 1540–1575; the 1575 visita's hamlets (Cook 1975, Julien 2000, the 1594–95 composición) | yanakuna 2, 3 | open | No digital copy found |
| M66 | Kosiba 2010 survey counts of Inca-period house groups around Ollantaytambo; retainer houses at Machu Picchu's lower sectors, Chinchero, Pisac, Tipón, Callachaca; Quave 2012 on Cheqoq | yanakuna 6, 7 | open | |
| M67 | Rowe 1944 (style definitions, panel layouts, plate designs) and Fernández Baca 1989; plate decoration from museum plates (Bingham 1930 figs. 70–72, 95, 112–125) | painted-wares 1 | open | Model: four urpu layouts from Met vessels; plate design inferred |
| M68 | Whether Ollantaytambo households held painted ware (Llanos 1936; Bray 2003a, Latin American Antiquity 14, counts) | painted-wares 1 | open | Model: share by rank, 0.5 / 0.25 / 0.05 (choice) |
| M69 | Hung seed maize (*huayunca*): González Holguín 1608 and Santo Tomás 1560 entries need a clean transcription; no Inca-period testimony found | painted-wares 3 | open | Not modelled |

## Sun and sky

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| S1 | Local sunrise over the real horizon on 11 June 1536 | anchor-date 1 | answered | local-sunrise |
| S2 | Clear-sky turbidity and the ratio of diffuse to direct light on level ground at Ollantaytambo in June, 09:00 | model (sky) | modelled | Turbidity 2.5 and ratio 0.163 are choices; lead: Fashé-Raymundo et al. (2024), Front. Earth Sci., doi:10.3389/feart.2024.1399971, on diffuse fraction in the Peruvian central Andes |

## Data access

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| A1 | ESRI LULC (signed URLs), ETH canopy, Hansen tile, CHM v2, Dynamic World | appearance 7 | dropped | WorldCover and Sentinel-2 suffice for now |
| A2 | Does CORONA/KH-9 imagery cover the valley (EarthExplorer needs an account)? | data-sources-survey | open | |
| A3 | Does the AMNH Shippee-Johnson 1931 set contain an Ollantaytambo frame, and under what terms? | data-sources-survey | open | Finding aid returned 403 |
| A4 | Licence of the UNSAAC repository (Valer thesis); Ministerio de Cultura / Qhapaq Ñan GIS layers: downloadable, licence? | data-sources-survey, construction-details | partial | The Valer thesis PDF is downloadable from repositorio.unsaac.edu.pe; licence not checked. Ministerio de Cultura and Qhapaq Ñan still unreached |

## Machu Picchu

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| MP1 | Date window: Burger 2021 (1420–1532) against Lane & Marsh 2024 (end c. 1495); read both in full | mp-sources 1 | partial | mp-dating: defensible, not safe; Lane & Marsh body unread (MP15) |
| MP2 | Who owned and visited Machu Picchu in the 1520s (Rowe 1990: Pachacuti's lineage; the sitting Inca a visitor) | mp-sources 2 | partial | Life (2026-12-12): Pachacuti's panaqa (Rowe; Niles via Millones), the same that held Ollantaytambo; no visit attested |
| MP3 | Gasparini & Margolies, Wright's guidebook and *Machu Picchu Revealed*: plans to trace (borrow-only) | mp-sources 3–4 | open | |
| MP4 | PIAISHM plates in Tomo I: conjunto names against OSM, the ~80 buildings missing from OSM, kancha count | mp-sources 5 | open | |
| MP5 | Principal Temple: roofed (Puelles) or never roofed (Bingham) | mp-sources 6 | answered (sacred core, 2026-12-12) | Unroofed and under construction in 1520 (medium-high): Puelles roof deduced from sockets only; Champi: left unfinished after the settlement; inner faces half-dressed (Cabada) |
| MP6 | Door and niche dimensions at Machu Picchu | mp-sources 7 | partly answered (buildings, 2026-12-10) | The model takes Puelles's jamb angles (doors 87.5°, niches 87°, `measured`); door 0.9 × 1.85 m, niche 0.5 × 0.8 m at 1.1 m, and the counts per wall stay `choice` (`mp.buildings.door`, `mp.buildings.niche`) until a measured plan is read |
| MP7 | Terrace count and wall heights by group; access to the Fletcher et al. lidar | mp-sources 8 | open | |
| MP8 | Quarry and stone-cutting area: location, relation to conjuntos 12–13 | mp-sources 9 | open | |
| MP9 | Missing coordinates: Machu Picchu mountain, canal intake, the 16 fountains, main plaza outline, Huayna Picchu terraces | mp-sources 10 | partial | mp-build-scope: Machu Picchu mountain summit is OSM node 1337820969 (`ele` 3061.28) |
| MP10 | House roof pitch (Puelles's 55° is for gable ends) | mp-sources 11 | answered in the model (buildings, 2026-12-10) | The gable's raking edge carries the roof, so the gable angle is the pitch: 55° on every house (`mp.buildings.roof.pitch`); the Mortars wayrana doble takes its own 5.00 m rise (about 52°). A pitch measured on a rebuilt roof would still check it |
| MP11 | Finer open DEM for Machu Picchu (IGN Peru, ALOS, TanDEM-X, Geoportal) | mp-sources 12 | partial | measured levels (2026-12-12): none obtainable and committable; only lead a Ministry 1:500 base (PANM-Cusco 2010), not online (MP77) |
| MP12 | Crop state on the Machu Picchu terraces in May–June at 2,430 m | mp-sources 13 | partial | Stage 1 shows maize in harvest as a choice (`mp.terraces` cover: about 55 % cut, the rest standing dry), after the Pumatallis and the pollen record (Burger, Tomo I p. 95); timing at this altitude still unsourced; life (2026-12-12): maize, coca, arracacha pollen; Sacred Valley maize matures April–early June |
| MP13 | Bingham 1913 plates and map: visual read | mp-sources 14 | open | |
| MP14 | How Burger et al. 2021 reach 1532 in the paper's body (modelled or conventional) | mp-dating 1 | open | |
| MP15 | Lane & Marsh 2024 in full: priors, phases, life-history terms, the posterior end | mp-dating 2 | open | |
| MP16 | Rerun the 26 dates with age-at-death and tissue offsets: probability of use in 1525 | mp-dating 3 | open | |
| MP17 | Burials after c. 1520: was the 1912 sample selective? | mp-dating 4 | open | |
| MP18 | The 1568 'more than fifty years' at Piscobamba: Glave & Remy and the Cusco archive originals | mp-dating 5 | open | |
| MP19 | The 1912 iron, glass, peach and bovine finds: loci, intrusive or 16th-century occupation (Yale Peabody catalogue, Eaton 1916) | mp-dating 6 | open | |
| MP20 | Verano's chapter in Tomo I: paleopathology of the c. 1524–28 epidemic | mp-dating 7 | open | |
| MP21 | Royal presence at Machu Picchu in the 1520s; the estate's management after 1471 and 1493 | mp-dating 8 | partial | Life (2026-12-12): no royal party attested in 1520; a visiting party kept as an optional choice |
| MP22 | Replies to Lane & Marsh 2024 | mp-dating 9 | open | |
| MP23 | Summit heights from a national 1:25,000 sheet (Huayna Picchu, Machu Picchu mountain, Putucusi), the datum of OSM `ele`, and the 250 m correction radius | mp-build-scope 1 | open | The bake raises the summits to OSM heights (`mp.terrain`) |
| MP24 | Direction of the OSM retaining walls in the llaqta extract: consistent with the lower side on the right? | mp-build-scope 2 | answered (rechecked in mp-stage1-audit: 2 flips firm, 6 rest on geometry; see MP35) | Wiki convention verified (Tag:barrier=retaining_wall: lower side right). Of 161 walls inside the outline, 138 agree with the DEM's fall, 2 reversed by it (ways 844863603, 844865403); of 21 too flat alone, 10 agree with their flight of parallel walls, 6 reversed with it (1460878298–1460878303, Intihuatana NE flank), 5 kept as drawn (tools/osm-terraces.mjs; layer notes) |
| MP25 | Extent of Inca clearance and terracing beyond today's cleared outline, and what grew on the slopes round the llaqta in the 1520s | mp-build-scope 3 | partial | forest edge (2026-12-12): terraced groups cleared, closed forest beyond; no local pollen record |
| MP26 | Cloud-forest species, structure and canopy height round the llaqta; what a walker sees at the terrace edge | mp-build-scope 4 | partial | forest edge (2026-12-12): genera, canopy 15–25 m, plot data; crowns open |
| MP31 | Huayna Picchu summit position (OSM node, Wikipedia point, surface model's highest cell: up to 300 m apart) and height from a 1:25,000 sheet | mp-stage1-audit 1 | open | Extends MP23; the peak correction is centred on the OSM node |
| MP32 | Measured riser and tread of Inca stairs in the llaqta (Intihuatana stair, stair of the fountains) | mp-stage1-audit 2 | open | Model 0.2 m (choice); OSM trail steps give about 0.26 m |
| MP33 | Wall heights of the agricultural and urban terraces by group (Fletcher lidar, Bingham 1930 plates) | mp-stage1-audit 3 | open | Burger's 1.8–5.5 m and Wright's 4 m are the canal terrace, not these walls; extends MP7. Model (ground fix, 2026-12-10): `walls.riser` and `fieldRiserMax` relabelled `choice`; field risers aim at 3 m after Bingham 1922's "ten feet" (`riserAim`, inferred), capped by 1.5 × the hillside's fall; platform walls drawn towards 0.8 m (`platformRiserSoft`, choice) |
| MP34 | PIAISHM zone boundaries (I agrícola, II urbana, III Andenes Orientales) as polygons | mp-stage1-audit 4 | partly answered (ground fix, 2026-12-10) | Zone II drawn as a polygon on the OSM plan after the PIAISHM plates (tools/osm-terraces.mjs `URBAN`), III the east flank outside it, I the rest: 102 platform, 31 agricultural, 28 eastern-terrace walls; field tread 0.54 ha against Wright & Valencia's 4.9 ha (walls missing from OSM). The polygon is not digitised from the plates: open for a georeferenced plate |
| MP35 | EGM2008 undulation at Machu Picchu against the Peruvian vertical datum | mp-stage1-audit 5 | open | |
| MP36 | Canopy bias of GLO-30 in the cloud forest round the llaqta (lidar DTM or FABDEM) | mp-stage1-audit 6 | partial | Global dense-canopy median about 13 m (Hawker et al. 2022); forest edge (2026-12-12): 10–20 m inferred, unmeasured here |
| MP37 | Main Plaza: whole open space (OSM lawn about 230 × 35 m) against Astete's filled 90 × 25 m; its levels | mp-stage1-audit 7 | partly answered (ground fix, 2026-12-10) | No source found for a two-level plaza: the model's outline (80 × 38 m, 2,350 m² against Astete's 2,250 m²; OSM lawn 942151344, 8,730 m², takes in terraced lawn and the Intihuatana flank) is one plane at 2,437.0 m with the walls whose treads lie in it. Whether the lower lawn north of it belongs to the filled plaza stays open |
| MP38 | Which `building=yes` ways inside the outline are ruins (Guardhouse and five others) | mp-stage1-audit 8 | partly answered (ground fix and buildings, 2026-12-10) | Taken as ruins (claims, `inferred`): 1591393591 Guardhouse, 1436032059 Torreón, 1436032058 Temple of the Condor, 1436032057, 844863623, 844863644; left out as modern: shelters 136131090, 136131091 and 840960221. The three unnamed ones want a plan or photograph. Buildings stage: the Guardhouse is built as a three-walled wayrana, 844863644 as a house; 1436032057 (Principal Temple), 1436032059 (Torreón), 1436032058 (Condor) and 844863623 (Torreón group) wait for stage 3 |
| MP39 | Confirm the Intihuatana-flank wall directions from a plate or photograph | mp-stage1-audit 9 | open | Flips supported by nesting about the summit, not by the DEM (MP24 answered on the DEM alone) |
| MP27 | Shapes and dimensions of the carved outcrops (Intihuatana, Sacred Rock, Condor, the Torreón's rock, Royal Tomb) | mp-build-scope 5 | partial | Sacred core (2026-12-12): descriptions and Torreón azimuths; dimensions still missing (MP56–MP63) |
| MP28 | A ground model under the forest canopy (Fletcher et al. lidar DTM, canopy-height product) | mp-build-scope 6 | open | Related to MP11. Measured levels (2026-12-12): Fletcher DTM not released, resolution unstated (MP78) |
| MP29 | The Urubamba below the site: channel width and state in May, boulder bed below Puente Ruinas | mp-build-scope 7 | open | |
| MP30 | A light-cache dirty check that scales with texels (97 s for a terrain-only relight) | mp-build-scope 8 | open | Engineering, not research |
| MP40 | Coordinates of the canal intake and line, and the 16 fountain positions (trace Wright 2021 Fig. 7, Wright & Valencia Figs 6–8, Fernández Figs 9–11, 17) | mp-water 1 | open | |
| MP41 | Spring discharge by month, May in particular (Wright 2021 Fig. 6; Wright et al. 1997) | mp-water 2 | open | |
| MP42 | Basin sizes, spout heights and drops of each fountain (Fernández's typology; Fernández & Chávez 2013) | mp-water 3 | open | |
| MP43 | Canal lining and any covered stretch; the section inside the wall | mp-water 4 | open | |
| MP44 | Dry Moat dimensions and how the canal crosses it | mp-water 5 | open | |
| MP45 | Which fountain lacks a front wall (2 or 3, Fernández text vs. Fig. 18) and her sector counts (7+9+1 ≠ 16) | mp-water 6 | open | |
| MP46 | Who fetched water at the fountains; vessels found there | mp-water 7 | open | |
| MP47 | Whether Fernández's 150 L/min and Wright's 300 L/min maximum refer to the same channel | mp-water 8 | open | |
| MP48 | Any pollen, charcoal or phytolith record from the Sanctuary (Salkantay lakes and peat, terrace soils; Cummings 1999, tDAR record unreadable) | mp-forest 1 | open | |
| MP49 | Date and extent of the forest that regrew on the terraces (Bingham's 10–12 inch trees), and whether the 1911 clearing matched the Inca limits | mp-forest 2 | open | |
| MP50 | Crown diameters, tree and understory heights and bamboo cover at 2,000–2,600 m (Valenzuela et al. 2014 *Árboles de Machu Picchu*) | mp-forest 3 | open | |
| MP51 | GLO-30 minus ground at the llaqta: the Fletcher DTM, or levels derived from the Inca Trail; FABDEM's CC BY-NC-SA licence for a committed input | mp-forest 4 | open | |
| MP52 | Chusquea bamboo at the Sanctuary: species and extent (the Kantupata claim is from a search summary only) | mp-forest 5 | open | |
| MP53 | Foliage and bark reflectance of Hieronyma, Meliosma, Weinmannia, Cyathea; a May Sentinel-2 composite (extends SL9) | mp-forest 6 | open | |
| MP54 | Whether the Inca kept forest above the terraces for timber and fuel; how wood reached the llaqta | mp-forest 7 | open | |
| MP55 | How much of the forest near the llaqta is secondary (Alfaro et al. read the 2,653 m plot as young) | mp-forest 8 | open | |
| MP56 | Torreón plan, wall height and thickness from Ziółkowski & Kościuk's scan sections (Figs 3–4) or the Park plan | mp-core 1 | partly answered (mp-cast-levels) | CAST 2009 mesh: wall tops 2.65 m (p90) to 3.2 m above the floor inside; the curved wall's outer foot 3.6 m below that floor. Thickness and plan not yet taken from it |
| MP57 | Müller 1929 niche sizes for the Torreón's nine niches | mp-core 2 | open | |
| MP58 | Whether the Torreón was roofed, and how (no peg, ledge or socket found for the curved wall) | mp-core 3 | open | |
| MP59 | Plan and wall dimensions of the Three Windows, Royal Residence and Condor group (Bingham 1930 plates; Wright & Valencia; Gavazzi) | mp-core 4 | open | |
| MP60 | Intihuatana: base plan, post height against the 1.80 m figure, post azimuths, the 1949–50 damage, Cabada's 1956 reconstructions | mp-core 5 | open | |
| MP61 | Sacred Rock: length, platform and azimuth of its flat face (Reinhard Fig. 10) | mp-core 6 | open | |
| MP62 | Principal Temple: how far the corner had settled by 1520 (Champi 2007–09 reports) | mp-core 7 | open | |
| MP63 | Royal Tomb: the stepped central monolith and the cave's niches from a photograph | mp-core 8 | open | |
| MP64 | Date of the fire damage in the Torreón | mp-core 9 | open | |
| MP65 | Any attestation that Pachacuti's panaqa or his mummy visited Machu Picchu in a given season, or who held it c. 1520 (Rowe 1990 original; Niles 1999; the 1568 inquiry) | mp-life 1 | open | |
| MP66 | How the 750 cap was computed and the dwelling room count (OSM 99 buildings, Wright 172; Tomo I plates) | mp-life 2 | open | |
| MP67 | Harvest dates at 2,400–2,500 m in the lower Urubamba (SENAMHI phenology; INIA tables) | mp-life 3 | open | |
| MP68 | Function of the Group of the Mortars (Wright's guidebook; Valencia & Gibaja 1992) | mp-life 4 | open | |
| MP69 | Where the stone crews came from, how many, and how they were fed | mp-life 5 | open | |
| MP70 | Where the yanakuna lived: in the llaqta, on valley lands or in outer sectors | mp-life 6 | open | |
| MP71 | Dress by origin of the retainers (Titicaca, Chimú, Cañari, Chachapoyas; Rowe 1946, Cobo, Guaman Poma; Bastante 2016b textiles) | mp-life 7 | open | |
| MP72 | Vessel counts and 1912 object lists (Bingham 1915, Eaton 1916, Burger & Salazar 2012; the INAA pottery paper) | mp-life 8 | open | |
| MP73 | Form of Inca metal-working furnaces and blowpipes for the casting kit (Lechtman; Rutledge & Gordon 1987) | mp-life 9 | open | |
| MP74 | Whether coca, cotton and chilli grew on the llaqta's terraces in quantity | mp-life 10 | open | |
| MP75 | Whether quarrying and building went on in the rainy season or only the dry months | mp-life 11 | open | |
| MP76 | Use of the 16 fountains: jar sizes, who carried water (with MP46) | mp-life 12 | open | |
| MP77 | Does the Ministry's 1:500 PANM-Cusco 2010 base cover the llaqta, at what contour interval, and can DDC Cusco release it or its numbers? | mp-levels 1 | open | |
| MP78 | Where is the Sanctuary lidar DTM, at what density, and will Fletcher or the Ministry release it? | mp-levels 2 | open | |
| MP79 | Wall heights in Castro et al. 2017 (EPJ WoC 140, 06012) and Fontanese 2010 (Pittsburgh MSc) | mp-levels 3 | open | |
| MP80 | Erdis's step counts per numbered stair (Tomo I p. 35, Yale diary) | mp-levels 4 | open | |
| MP81 | Does Bingham 1930's town plan carry contours or levels; is a full-view scan available (public domain from 2026)? | mp-levels 5 | open | |
| MP82 | Is Wright's 2,437 m for Fountain #1 levelled; elevations of the spring, intake and fountain #16 (Wright 1997, 2000) | mp-levels 6 | open | |
| MP83 | Main Plaza level below Fountain #1; drop from the Sun Temple terrace to the plaza | mp-levels 7 | partly answered (mp-cast-whole-site) | Lawn 2,436.8 m, 0–2.7 m below the fountains' passage (2,436.6–2,439.5) on one datum; the Torreón floor 2,439.6, 2.7 m above the lawn. Fountain #1's exact place not traced (MP96) | |
| MP84 | Are the CAST point clouds georeferenced; may numbers be traced from them under CC BY-NC 3.0 (written query to CAST)? | mp-levels 8 | answered (mp-cast-levels, mp-cast-whole-site) | The 2009 meshes and the 2005 registered cloud are in scanner frames, unlevelled and not georeferenced (the tDAR package has no control); registered here to OSM and the DEM. Numbers are taken with the credit (user's decision, 2026-12-12) |
| MP85 | Plan Maestro annex coordinates (E 767079, N 8543566?) against the INGEMMET lines | mp-levels 9 | open | |
| MP86 | Location of the 2,433 msnm figure; national levelling datum against EGM2008 at Cusco benchmarks | mp-levels 10 | open | |
| MP87 | Fill depth and levels under the Main Plaza (Masini et al. 2023 GPR) | mp-levels 11 | open | |
| MP88 | Are the CAST meshes of the Principal Temple, Sun Temple and Intihuatana in one frame, to measure the Sacred Plaza steps? | mp-levels 12 | answered (mp-cast-levels) | No: separate frames. Only the Water Mirrors and Knob rooms share one. The Principal Temple's floor is level with the scanned Sacred Plaza before it (+0.07 m) |
| MP89 | The 3D-Sacura survey (October 2026): coverage of the llaqta and release | mp-levels 13 | open | |
| MP90 | Licence checks for Commons photo rows 8, 10, 11; pose-fit the reference viewpoints | mp-levels 14 | open | |
| MP91 | Fetch the uncorrupted `MP_entiresite.pwk.pwzip` (Wayback capture 2020-09-25 or earlier; 229,455,058 bytes) on a machine that reaches web.archive.org, or ask CAST to repair the served files; then decode the PolyWorks project | mp-cast-levels 1 | moot (mp-cast-whole-site) | The served copy (since 2024-10-07) and the two other .pwzip files are gzip streams re-encoded as UTF-8: unrecoverable; the tDAR package holds the 2005 cloud intact, so the PolyWorks project is no longer needed |
| MP92 | Survey control in tDAR's 1.7 GB Machu_Picchu_2005.zip ("registered" ASCII cloud) | mp-cast-levels 2 | answered (mp-cast-whole-site) | None: the registered frame is the locked first scan's; the package holds scan matrices, metadata and a plan of six stations, no control points |
| MP93 | Which rooms the Knob Room (tDAR: conjunto 16 room 4) and the Water Mirrors Room are in the PIAISHM numbering, and which of the Knob scan's two floors (1.65 m below, 0.75 m above the Water Room's) is the room's | mp-cast-levels 3 | open | |
| MP94 | Principal Temple: are its floors' tilt in the scan frame (6-7.6° against 4.3° from its walls) partly the settlement at its corner? | mp-cast-levels 4 | open | The cloud levels the mesh 3.84° differently from its 2009 floor levelling, in line with settled floors (mp-cast-whole-site) |
| MP95 | Is the cloud's relief right (southern group 30 m, upper agricultural terraces 30–40 m above the Main Plaza; 10–15 m more than the DEM)? Check against a published section, the Ministry base (MP77) or the reference viewpoints (MP90) | mp-cast-whole-site 1 | open | The model now stands on it (level network, log 2026-12-13): the Guardhouse slope reads up to 24 m above the DEM (2,485 m at scene (85, 195)), the classic viewpoint 16 m higher than before; a wrong relief would show there first |
| MP96 | Scene positions of Fountains #1 and #16 (trace from Wright & Valencia's figures) to fix the datum check and the fountain-stair drop | mp-cast-whole-site 2 | open | |
| MP97 | Place the Temple of the Sun, Water Mirrors and Knob Room meshes with the nearest single E57 scans (sh_scan, ms_scan) at full density | mp-cast-whole-site 3 | open | |
| MP98 | The 0.5° residual gradient of the terrace treads after levelling: drainage falls or levelling error? | mp-cast-whole-site 4 | open | |
| MP99 | Which building between two parallel stairs below the agricultural sector the photographs show (the moat stairs 844863660/629494417 have none in OSM); a positioned photo reference | mp-cast-whole-site 5 | partly answered (level network, log 2026-12-13) | No building stands between the stairs in the scan. Built on the measured levels, the urban side shows the 3.55 m wall (OSM 942151349, now 3.9 m) and b844863625/632/639 on platforms 5–6 m above the moat (floors 2,459.95, 2,455.28, 2,451.49 m, from 3–8 m too low), which is probably what the photograph shows; a positioned photograph would confirm |
| MP100 | OSM's llaqta is about 5 % larger than the laser scan: scale the OSM inputs about the plaza for the level network, or move levels to OSM by sector shifts? | mp-cast-whole-site 6 | answered (level network, log 2026-12-13) | Sector shifts: the grid is read at each OSM point less its sector's shift (blended by inverse squared distance), which brings the scan's edges nearer the traced walls in 8 of 10 sectors; the CAST walls are moved into OSM's frame the same way and snapped to the walls they meet. The shifts and the free-scale fit (0.944) show OSM's llaqta about 5 % *smaller* than the scan, not larger as the note and README have it |
| MP101 | A narrow strip between the building platforms of the southern group (scene x 80–83, z 102–125) reads 4 m below the model's ground in the scan: a sunken passage or drain the trace lacks? | level network (log 2026-12-13) | partly answered | Log 2026-12-14: the scan shows a passage about 3 m wide at 2,446 m between a platform edge at 2,451 m (x ≈ 79.5) and the traced wall (cast-terrace-74, x ≈ 82.8); the wall's profile had read the platform's drop as its own. The model now takes the nearer drop (mp.levels.network.profile) and builds the passage at 2,446.9 m. Log 2026-12-14 (wall network): the passage is one face of the plan, levelled at the scan's median over it (2,446.3 m, scan 2,446.1). Whether it is a passage, a drain or a terrace the trace lacks is still open. |
| MP102 | The Main Plaza's raised edges: the walls whose treads stand 1.7–3.2 m above the lawn (OSM 844865403, 844865404, 844865405, 844990427, 844990435 and two scanned edges) are built as platforms within the plaza outline; is the outline drawn after Astete the lawn alone, and how many levels does the plaza have? | level network (log 2026-12-13) | open | |
| MP103 | 32 of 337 wall runs (in the scan's holes: the dry moat, the lower eastern terraces, the north end) still rest on the hillside alone with the DEM-era rules (riser aims, slope caps); a second scan pass or the 2009 single scans (MP97) could measure them | level network (log 2026-12-13) | open | Log 2026-12-14 (wall network): the riser aims and slope caps are gone; a face the scan does not see takes its level from its measured neighbours across the traced walls (least risers of 1.2 m on the fields, 0.3 m on the platforms) and the hillside as a weak prior. 216 of 640 faces carry no scan level. |
| MP104 | The registration between the traced walls and the scan's edges is poor in the Sacred Plaza (median 2.2 m) and over 1 m for 150 of 281 walls; readings across those walls mix two levels. Re-tracing the walls on the scan's edges (or a per-wall shift) would let every level be read where the wall stands | cleanup pass (log 2026-12-14) | open | Log 2026-12-14 (wall network): levels are now read over whole faces (median of the scan inside the face), which is less sensitive to a wall's offset than profiles across it; the per-wall registration is still open. |
| MP105 | The ground between the main gate and the Guardhouse and on the upper agricultural terraces shows terrace steps in the scan (black edges, south of z ≈ 180) that neither OpenStreetMap nor the scan pass traces; built, they would replace the remaining rounded ground there | cleanup pass (log 2026-12-14) | partly answered | Log 2026-12-14 (wall network): a face whose scanned ground splits into two levels across a line (step ≥ 0.5 m, explaining ≥ 60 % of the spread) is split by one fitted straight line (78 lines, 988 m, `inferred`, cast2005), and an untraced edge against a hillside standing more than 1 m higher becomes a cut wall. Steps the scan's ground mask leaves out (under plants, on flights) are not fitted (MP106). |
| MP106 | The south-east flank of the Intihuatana hill towards the Sacred Plaza (scene x 0–15, z −20 to 0) is one face at the summit platform's measured level (2,460.2 m) over an untraced wall up to 17 m high: the scan's ground mask sees only the platform, while its full grid shows steps falling to about 2,449 m. Tracing the terraces and the main stair there (OpenStreetMap or the scan) would replace the wall | wall network (log 2026-12-14) | open | |

## Slopes and surface (Urubamba corridor)

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| SL1 | Unit per pixel: INGEMMET sheets 27-r and 27-q (Carlotto et al. 1996, Boletín 65; Boletín 30-L) as polygons; bedding dip of the Ollantaytambo Formation on the town's flanks; the unit of the Kachiqhata pink rhyolite (Mitu?) | slopes-surface 1 | open | Units and colours are described, not mapped per pixel |
| SL2 | Laboratory spectra of fresh and weathered granite, quartzite, slate, phyllite; lichen cover of the cliffs | slopes-surface 2 | open | USGS splib07 (5.5 GB zip) and ECOSTRESS not reachable; Watson 1971 abstract only. Extends V3 |
| SL3 | Joint spacing statistics of the Machu Picchu granite and the Ollantaytambo metasediments | slopes-surface 3 | open | Sets known (NW-SE, E-W, NE-SW); blocks decimetres to metres; spacing not measured. Springer chapters on the rock slope not read |
| SL4 | Gully spacing, depth and cross-section on these slopes (lidar or field); Fletcher et al. lidar at Machu Picchu | slopes-surface 4 | open | Model: 60–120 m, 1–8 m (inferred, choice). Extends MP7, MP28 |
| SL5 | Published drainage density or channel-head areas for the Patacancha, Pumahuanca, Chicón, Torontoy catchments | slopes-surface 5 | open | DEM gives 10 km/km² at 1 ha, 2.7 at 5 ha (slopes over 25°); OSM-mapped 0.7–1.2 |
| SL6 | Exposed-rock fraction at metre scale; a citable orthophoto or Pléiades scene | slopes-surface 6 | open | At 10 m only 2.5 % (Ollantaytambo) and 0.4 % (Machu Picchu) of steep ground is rock-like |
| SL7 | Quantitative cover of shrub, tussock, cactus and bare ground on the dry slopes of Ollantaytambo (relevés); which of Tupayachi's species grow on this side; Polylepis sacra stands in the Patacancha | slopes-surface 7 | open | Extends V5 |
| SL8 | Eucalyptus against native trees in the 21 % tree cover of shade-facing slopes at 3,100–3,500 m | slopes-surface 8 | open | Extends V8 |
| SL9 | A May Sentinel-2 composite (the present one is June–July 2023) and the 1520 against 2023 climate for the aspect contrast | slopes-surface 9 | open | |
| SL10 | Structure of the cloud forest at the llaqta (understory, bamboo, epiphytes) | slopes-surface 10 | open | Extends MP26, MP28, MP36 |
| SL11 | The Inca burning regime: season, patch size, frequency; was grass round Ollantaytambo burned before the May harvest | slopes-surface 11 | open | Extends V12 |
| SL12 | A Cusco aerosol record for May; valley mist at 09:00 | slopes-surface 12 | open | Extends V12, S2 |
| SL13 | INGEMMET inventory of rock-fall and debris-flow scars (GEOCATMIN) as counts per km² on the Ollantaytambo and Torontoy slopes | slopes-surface 13 | open | Extends V10 |
| SL14 | Dickinson 1969 and Gade 1975 on eucalyptus in the southern Peruvian sierra | slopes-surface 14 | open | Extends V7 |
| SL15 | Talus angle and clast size on the Ollantaytambo Formation slopes | slopes-surface 15 | open | All measured scree data are granite |

## Cusco

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| CU1 | Rowe 1967, Hyslop 1990, Bauer 2004, Farrington 1995, Niles 1999, Gasparini & Margolies on Cusco's palaces: builders, panaqa occupation, population, plans | cusco-1525 1 | open | |
| CU2 | Cieza, Sancho, Cabello Valboa, Molina, Polo on the palaces, the plague at Cusco and when Huayna Capac left | cusco-1525 2 | open | |
| CU3 | Whether Casana and Amarucancha were one complex seen differently by Pizarro and Garcilaso | cusco-1525 3 | open | |
| CU4 | Which of Sarmiento's attributions to Huáscar (Amarucancha, Colcampata) are new buildings and which alterations | cusco-1525 4 | open | |
| CU5 | Excavation reports: Amarucancha 2018, Compañía de Jesús, Santa Catalina (Acllahuasi) | cusco-1525 5 | open | |
| CU6 | Julian date of Aymoray; who presided at Inti Raymi with the Inca away in the 1520s | cusco-1525 6 | open | |
| CU7 | Sacsayhuaman's building stages (Kosiba, Hyslop) | cusco-1525 7 | open | |
| CU8 | Any source dating the plague at Cusco to a month or year | cusco-1525 8 | open | |

## Roads

| ID | Question | Raised in | State | Notes |
|---|---|---|---|---|
| R1 | Downloadable Qhapaq Ñan geometry for the Santuario Histórico and Urubamba province, and its licence | urubamba-roads 1 | open | GeoCAM `PQN_CAM_2022v2` and `pqncam_service` hold no Urubamba or La Convención features; extends A4 |
| R2 | Hyslop 1984 and 2014 widths and tampu spacing for this region | urubamba-roads 2 | open | Only second-hand |
| R3 | A continuous Inca road along the right bank Km 88 to Km 104 and below Chachabamba | urubamba-roads 3 | open | Mule road and railway overlie it; Bingham found none in Torontoy |
| R4 | Line and fabric of the Panticalla road (to Havaspampa) and the Patacancha road | urubamba-roads 4 | open | No Inca-tagged OSM geometry |
| R5 | Km 82 to Km 88 link: Inca date, line, Salapunku (Km 84) bridge | urubamba-roads 5 | open | |
| R6 | A bridge at Chilca; continuity of the Ollantaytambo to Km 82 left-bank road | urubamba-roads 6 | open | |
| R7 | Tread depth and counts of Classic Trail stairs (Phuyupatamarka, Intipunku, Wiñay Wayna) | urubamba-roads 7 | open | Extends MP32 |
| R8 | Which trail sites were tampu (Runkurakay, Sayacmarca, Wiñay Wayna, Phuyupatamarka) | urubamba-roads 8 | open | |
| R9 | How much of the Huayna Picchu stair is original | urubamba-roads 9 | open | |
| R10 | Whether the trail was in use or under repair in May 1520 | urubamba-roads 10 | open | |
| R11 | Geometry of the ten PIAISHM approach roads (Tomo II plates) | urubamba-roads 11 | open | |

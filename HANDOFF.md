# Handoff

State of the work on 29 December 2026, for whoever picks it up next. Details
are in `log/2026-12-22.md` to `log/2026-12-29.md`; how to work here is in `CLAUDE.md`.

## What went live with this push

- **Machu Picchu, 23 areas** (6.5 ha) drawn from the 2005 laser scan: nearly the
  whole llaqta, the Guardhouse and the farm terraces.
- **One walkable site**: every doorway, house and stair can be reached from the
  main gate (`tools/review/walk.mjs`), over 140 inferred steps and short flights;
  the ways people take are worn into the ground.
- **The Andes map** (M) redrawn: shaded relief, roads, smooth zoom and travel; it opens close about the player, and 27 villages and stops can be hovered, picked and travelled to.
- **The long-distance roads** relaid and built, from Ollantaytambo to the main
  gate: 46 km and 9 km of branches.
- The site opens at Machu Picchu (`src/start.js`).

- **Machu Picchu's water** (canal, sixteen fountains, drains; `water.json`,
  `parts/llaqta-water.mjs`), and walls and ground that meet what they touch, measured
  by `tools/review/seams.mjs` (run it with `walk.mjs` after any change to the llaqta).

On `claude/develop` since: the first outdoor trappings of 1520: the Main Plaza's
standing stone, the roofs' ties, the main gate's leaf, bars and fixtures, bars beside
three entrances (`parts/llaqta-trappings.mjs`, `trappings.json`, `llaqta/gables.mjs`).
The maize harvest on the farm terraces (`parts/llaqta-harvest.mjs`, `harvest.json`: which
areas are fields, and up to which height they are cut, in stooks or standing) and the
building works on the western side (`parts/llaqta-works.mjs`, `works.json`).
The yards (`parts/llaqta-yards.mjs`, `llaqta/kits.mjs`, `yards.json`): metalworkers,
ornament makers, looms, offerings, things by the house doors, kantu; and red or pale
plaster in the rooms where it is recorded (`plaster` in `yards.json`).

## Performance of the new terrain

Measured in software rendering only; no graphics card was available.

- Fragments shaded per pixel: 1.2 to 1.6 in the views measured, against 1.0 to
  1.2 with the old terrain. Fewer draw calls (103 against 189 in the plaza).
- Draw time in software: 1.2 times the old terrain on open slopes, about twice
  in the plaza, three times at the forest edge. A graphics card should do
  better, since it skips hidden tree fragments.
- Machu Picchu is ready to explore about 4 s later at 50 Mbit/s (11.7 s against
  7.5 s), Ollantaytambo about 1 s later. Part of that is shader compiling in
  software.
- Auto graphics (G) lowers sharpness and tree distances on slow machines.

**Wanted from a real machine:** `#stats` at the forest edge and in the Main
Plaza, and the table from `#bench`.

## Known faults

- Far shapes (`tools/bake/far.mjs`): on arriving at Ollantaytambo a few bright dots show on
  Pinkuylluna until its tiles are in; the valley from 5 km still draws 621k triangles.
- Machu Picchu: a mound in the trees at (-67, -128); a smooth 4 m wall just inside the main gate
  where the scan shows a low wall with rock above; terraces on the west flank
  mostly inferred; about 1,040 m² of small treads not reached on foot;
  1,970 m of upright breaks and 122 m² of stretched stone left in the masonry
  (`seams.mjs` lists the worst places); 9 m² of slivers one sees through, the largest
  at (59, 83), (151, 46) and (-32, -67) (`holes.mjs`; the pass that closes such edges
  is `tools/bake/llaqta/close.mjs`).
- Boulders seen at a grazing angle show stretched lichen.
- Rivers: the streams that run into the Urubamba are not cut (the Patakancha at Ollantaytambo and the
  Kusichaka above Patallaqta's upper bridge are colour on the ground); widths and levels are inferred from 10 m
  land cover and a 30 m elevation model; the banks are plain slopes, without cut terraces or trees leaning over.
- Water: the moat's spills hardly show, the bare earth uphill of the canal ends
  in a jagged edge, and the fountains' levels are estimates (MP340 to MP347).
- Close up, leaf clumps look solid and tree ferns crude; a dither shows where
  trees change form. North faces in shade are very dark.
- The valley between the sites has no individual trees (old terrain there).
- Sunlit walls are paler than in photographs (MP230).
- Roads: 247 m below Intipunku lie on a face of up to 65°; the Huayna Picchu
  stair falls and climbs on the model's coarse face (R21).
- Map: closing it after travel holds the page 0.3 to 1.5 s once (UI1 to UI4).

- The valley to Cusco: the road's line is inferred throughout (RU7), as is the bridge at Huayllabamba (RU10); trees stand only by the villages;
  streams are colour on the ground; scrub seen from near by is a flat pattern; the corridor's 45 m grid shows as soft hills close up.
- Villages between the valley and Cusco: every house is placed by rule, the hamlets are invented (`evidence: choice`); villages under
  a steep east side lie in shade at 09:00; paths are bare strips.
- Villages: the round houses' places are by rule, not surveyed; Markaqocha's lake is not built (RU15); single wall faces that catch the low sun show as
  pale triangles; terraces end in small steps of raw bank at the edge of a field.
- Qorikancha: which room was the Sun's, the place of the north door, the court's paving, heights and terraces are inferred (CU44 to CU49);
  the bank from Intipampa down to the foot of the curved wall and the ground east of the temple are plain earth.
- Cusco's streets: only the lines, some heights and Kusikancha's grid are recorded; houses, courts, doors and roofs are by rule (CU35 to CU42).
  Hatunkancha's lane is very dark.
- Cusco's palaces and round towers (29 December): courts, towers' widths, door, pool and serpents are our own design after Garcilaso, Pizarro, Sancho and Cobo
  (CU70 to CU73); the stones of Hatunrumiyoq are laid by rule, not drawn from the real wall.
- Cusco's plaza and centre (25 December): streets are today's lines, the houses, courts and lanes' levels are by rule (CU50 to CU54); 
  earth patches with stepped edges lie below Qolqampata.
- Cusco's outskirts (25 December): the districts lie near the spots that keep their names (some hundreds of metres), and every house, court, path and plot is by rule
  (CU55 to CU59); fewer houses than Garcilaso's households; the valley floor beyond the city carries plots as colour only; nothing moves in the lanes.
- Cusco: the zigzag stones carry no drains or bosses; Suchuna's grooves are finer than its ground grid (0.5 m); the basin's niches,
  water level and outlet are guesses by rule (CU32); two banks between the terraces of the slope are bare earth; Qolqampata's front
  looks south and is in shade at nine; one side of the square towers draws no joints (CU18 to CU34).

## Ready to build

0. **Cusco** (24 December): Saqsaywaman, Suchuna, the round basin, the slope and Qolqampata are built (`data/sites/cusco/README.md`;
   bake three and a half minutes). Qorikancha is built (`plan/qorikancha.json`, `parts/qorikancha.mjs`) with its terraces and a reach
   of the walled Saphi. The streets and blocks from Intipampa to the plaza are built (`plan/streets.json`, `parts/cusco-streets.mjs`,
   from `research/cusco/2026-12-24-streets-and-blocks-to-the-plaza.md`; the levels suggested
   there put Intipampa at 3390 m, the model has it at 3396 m from the elevation model). The double plaza and the rest of the centre are built
   (`tools/cusco/centre.py`, `plan/centre.json`, `parts/cusco-plaza.mjs`, views `cusco-centre.json`; a bake takes eight to nine minutes). The outskirts are built too: eleven districts, three villages, fields, rivers and the four great roads (`tools/cusco/outskirts.mjs`, views `cusco-outskirts.json`). Signs of daily life stand in the courts, the market of Kusipata and the plaza (`parts/cusco-life.mjs`, views `cusco-life.json`, bench `tools/review/kits.mjs`; places by rule, CU60 to CU69). The palaces round the plaza, the Sunturwasi, Qasana's towers and the wall of Hatunrumiyoq are built (`plan/streets.json`, `COURTS` in `tools/cusco/centre.py`, `round-tower.mjs`, views `cusco-landmarks.json`, bench `tools/review/roofs.mjs`). Next: state storehouses; then the shrines round the city (Q'enqo, Puka Pukara, Tambomachay), which need research first; the fountains below Qorikancha; people last. New parameters and sources of Cusco go in
   `src/shared/params/sites/cusco/{index,sources}.js`, which rebakes no other site.
   Single stones are laid by `tools/bake/dry-stone.mjs` (walls, niches, flights of steps). The plans of Mar, Matos and Beltrán-Caballero are not openly
   licensed: cite their reading, do not trace them.

1. **Outdoor trappings of 1520** (`research/machu-picchu/2026-12-22-lost-trappings.md`):
   the standing stone, gate and roof ties, the unfinished works on the west side and
   the harvest, the yards and the offerings are built; the list is finished but for things
   whose place is not known (the midden by the San Miguel road, cupules, pictograms). No outdoor motifs, gold, flags or
   fences: nothing supports them.
2. **Carved rock**: the Condor, the two mortars and the Sacred Rock are built
   (`tools/bake/llaqta/carved.mjs`, `tools/cast/plan/wrap.py`). Left: the stepped
   carvings elsewhere, for which no positions were found (MP373).
3. Outlying structures, after research: the terraces on Huayna Picchu's summit, the
   Temple of the Moon, Intipunku's two terrace groups (MP402), the gate, stores and
   corrals by the Inca Bridge (MP400). Intipunku's gate and the Inca Bridge are built
   (`data/sites/machu-picchu/approaches.json`, `tools/bake/approaches.mjs`,
   `tools/bake/parts/approaches.mjs`).
4. **The stops along the Inca Trail**: Patallaqta, Willkaraqay, Runkurakay, Sayacmarca, Conchamarca, Phuyupatamarka, Wiñay Wayna, Chachabamba and Choqesuysuy are built, by a builder that reads the plans
   (`tools/bake/stops.mjs`, `tools/bake/parts/stops.mjs`; a plan is built once it has a `model`
   block, see the README in `data/regions/urubamba/stops/`). The list of
   `research/empire/2026-12-23-trail-stops.md` is finished. The river roads are built too: both banks, the bridges at
   Km 104 and Km 111.5 and the climb from there to the llaqta (TS12), and the rivers themselves, the Urubamba through the whole region and the
   lower Kusichaka (`tools/river-levels.mjs`, `tools/bake/river.mjs`). Left: the gateway above Km 111.5 (no plan published), the way up the quebrada at Choqesuysuy. Where a road crosses a stop, end it at the site (`model.ends`) and re-lay that route alone with
   `tools/road-route.mjs <tile> --only <routes>`: a full run also moves the Inca Bridge's road by metres. A terraced stop is best laid out by a script, as the eight terraced ones are (`tools/stops/layout.py`:
   faces at one level each, a wall on every edge between two levels). The builder does not yet make the
   shapes `rect` and `round`. It builds on terrain v2 (Machu Picchu's tile) and on the corridor (Patallaqta, Willkaraqay: finer cells about
   the stop, the region's group `town`, loaded by the distance from it; a bake of two minutes; where the 45 m grid is too coarse, `beds.relief`).
   The guides on the horizon (`GUIDES` in `src/landmarks.js`) name the nearest place each way with its
   distance: add a stop's place there when it is built.
   The sky, the haze, the land out to the horizon, the clouds and the gorge's mist are built
   (`src/sky/`, `src/render/air.js`, computed beforehand by `tools/sky/`; article
   `encyclopedia/model/sky-and-horizon.md`, open questions SK1 to SK6): no bake input; a new time of day
   needs `tools/sky/` run again. Left: clouds cast no shadow on the corridor, a whitish seam where the
   corridor's 2021 glaciers end by Salkantay.
5. **Common people** (the owner's next theme): villages, farmsteads, country roads, bridges, as a patchwork over the land that now runs
   from Machu Picchu to Cusco. Research: `research/empire/2026-12-24-common-people-of-the-valley-and-cusco.md` (rules in its section 9, open
   questions RU1 to RU10). Simapuqio-Muyupata, Markaqocha and Pumamarka are built (`data/regions/urubamba/villages/`, plans written by
   `tools/villages/layout.mjs`; built by `tools/bake/parts/villages.mjs` with `tools/bake/village/`: houses, terraces, ground, things; parameters
   `src/shared/params/rural.js`; views `tools/review/views/villages.json`; RU11 to RU19). Ten more along the valley and on
   the plateau and thirty invented hamlets, with fields, trees and 136 km of paths, are in `data/regions/chinchero/villages/` (`tools/villages/valley.mjs`,
   views `villages-valley.json`). The roofs are rethought (straw maps, `town/thatch.mjs`, `town/lightRoof.mjs`, `village/houses.mjs`; bench `tools/review/roofs.mjs`) and the optimization pass is done (log 25 December). The trees and cactuses near by are redone (`tools/bake/vegetation/trees.mjs`, bench `tools/review/trees.mjs`), and the villages' ground and the maize stubble have levels. Later: villages inside Cusco's tile (Qhataqasapatallaqta, Qotakalli, Wimpillay), the country west of Ollantaytambo. A village builds in the
   scene its plan names as `frame`; so far `ollantaytambo`, `urubamba` and `chinchero`: `tools/bake/corridor.mjs` settles those of its own region.
   The valley itself is done: region `chinchero` (CLAUDE.md, Regions), the Inca road Ollantaytambo to Cusco (53 km, `valley-1` to `valley-6`), E flies along it.
6. Cheaper forest edge; Ollantaytambo's town file in two; terrain v2 for the
   valley and Ollantaytambo.

People and daily life at Machu Picchu wait until the structures are done (owner).

## Decisions for the owner

- Whether to write to Ricardo Mar and Alejandro Beltrán-Caballero for permission to use their plans of Inca Cusco (nothing waits for it: the palaces are our own design).
- (Settled on 22 December, left to judgement: the upper road keeps Fejos's
  line; Km 88 has a rope bridge; the trail's tunnel is built.)
- Whether to write to Ziółkowski and Kościuk for their section of the cave
  under the Torreón (MP260): its plan is inferred until then.

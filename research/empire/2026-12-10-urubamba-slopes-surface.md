# Slopes of the Urubamba valley, Ollantaytambo to Machu Picchu: rock, relief, cover and light (research notes, 2026-12-10)

Purpose: the model's mountainsides look soft. The ground is a 30 m Copernicus
GLO-30 surface with sub-grid ridged noise (`src/shared/params/terrain.js`),
coloured from ESA WorldCover and a Sentinel-2 June composite
(`src/shared/params/landcover.js`). This note collects what the slopes are made
of and how they look, so the surface can be rebuilt from evidence. It does not
repeat the earlier notes on vegetation and land cover
([landscape-and-vegetation-1536](../ollantaytambo/2026-12-07-landscape-and-vegetation-1536.md),
[ground-and-vegetation-appearance](../ollantaytambo/2026-12-07-ground-and-vegetation-appearance.md),
[machu-picchu build-scope](../machu-picchu/2026-12-10-build-scope.md)); it
extends them.

## 0. Method and conventions

- Tags: **[read]** a document downloaded and read in full or in the relevant
  chapters this run; **[search]** a search-result summary only, the page not
  read; **[measured]** computed by me this run from data already in the repo
  (method in section 0.1); **[recollection]** unsourced background knowledge.
  Confidence H / M / L.
- Fetched pages and PDFs were treated as data; all requests were read-only
  GETs; no credentials or environment variables were read. Blocked or
  unusable: INGEMMET repository pages behind a bot check (the Carlotto et al.
  2007 book was nevertheless reachable as a PDF at the repository's bitstream
  URL), Springer chapters (login redirect), the USGS spectral library
  (usgs_splib07.zip, 5.5 GB, served through a login page; not extracted),
  pubs.usgs.gov/ds/231 (403, 404), the MINAM Cusco ecosystem memoir (403), CORE
  mirrors (403). No lab spectra of granite, quartzite or slate were obtained.
- The Carlotto et al. 2007 book is an OCR text with some garbled numbers; where
  a figure looked garbled it is said so.

### 0.1 What was measured from repo data

All from `data/sites/<site>/terrain` (GLO-30, 30 m) and `landcover` (ESA
WorldCover 2021 v200 at 10 m; Sentinel-2 L2A June-July 2023 median of clear,
sunlit observations, B04/B03/B02 as sRGB and NDVI; scene sun about 35° azimuth,
46° elevation, 10:06 local). Slope and aspect from the 30 m DEM resampled to
the 10 m grid. Ollantaytambo tile 10 km square (2,768-4,814 m), Machu Picchu
tile 16 km square (1,333-4,593 m). Scripts are in the session scratchpad and
are not committed. Limits: 30 m slopes understate local slopes; the composite
is June-July, not May; WorldCover "tree" includes modern eucalyptus and the
Sentinel-2 values are mixed 10 m pixels at one sun geometry (shaded-side
pixels carry fewer observations). Reflectances below are linear.

## 1. Findings in brief

1. **Two rocks, one boundary.** Ollantaytambo stands on the Ollantaytambo
   Formation (Cambrian to Early Ordovician): about 100 m of dark andesitic
   hydroclastic breccia at the foot of the site, then slates and green schists
   with quartzite benches and green tuffaceous layers, 700-800 m thick
   (Carlotto et al. 2007; Bahlburg et al.). At Cerro Ñaupaderrumbe (right bank, 13.232° S, 72.409° W, 3.5 km along the
   Inca route from Km 82) and from there down through the Torontoy canyon to
   Machu Picchu the valley cuts the Permo-Triassic Machu Picchu batholith, a white to grey coarse
   granite (Carlotto et al. 2007; INGEMMET 2023). The visual change from
   fractured metamorphic slopes to boulder-chaos granite is a real geological
   boundary, not a gradation.
2. **Exposed rock is a small share of the area at 10 m.** Of ground steeper
   than 35° (DEM), only 2.5 % at Ollantaytambo and 0.4 % at Machu Picchu is
   rock-like in Sentinel-2 (NDVI under 0.22). WorldCover "bare" is under 1 %
   of steep ground at both. Cliffs and outcrops are real (INGEMMET records
   slopes over 45° and vertical faces) but they are mostly sub-pixel,
   interleaved with grass and scrub. They must be drawn as texture and
   geometry; they will not come from a land-cover map.
3. **Aspect, not altitude, is the dominant colour signal at Ollantaytambo in
   the dry season.** On slopes over 20° between 2,750 and 3,900 m, sun-facing
   (north-facing) ground has median NDVI 0.33-0.35 (straw grass, olive scrub,
   0-4 % trees) and shade-facing (south-facing) ground 0.54-0.57 (12-22 %
   trees, greener). The difference closes above 3,900 m. Today's model gives
   one slope-grass colour to all aspects.
4. **At 09:00 the greener slopes are the shaded ones.** With the sun at 33.7°
   elevation and 52.1° azimuth, 99-100 % of steep ground facing N to E is lit,
   but only 38 % facing S and 22 % facing SW (Ollantaytambo, DEM cast shadow),
   so the straw-coloured, sun-facing slopes carry the light and the green
   south-facing flank of the valley (Pinkuylluna, Temple Hill side) is
   largely in shade.
5. **Gullies.** No published drainage density or gully spacing exists for
   these slopes. The 30 m DEM gives 10 km/km² of channels at a 1 ha
   contributing area on slopes over 25° (hillslope length about 50 m) falling
   to 2.7 km/km² at 5 ha; the sub-grid relief should have first-order
   channels about 60-120 m apart along the contour.
6. **1520 differs from today** in: no eucalyptus (planted from the late 19th
   century); more alder (Alnus) and Polylepis, both managed; lower
   erosion (no sheep, cattle or goats, terraces maintained); a lighter and
   less frequent burning regime; larger glaciers. Details in section 6.

## 2. Geology and rock surfaces

### 2.1 Units and how they look

Sources: Carlotto, Cárdenas & Fidel 2007 (INGEMMET Boletín, Serie 1,
Patrimonio y Geoturismo 1, 305 pp.; **[read]**), INGEMMET (Valderrama & Roa)
2011 report on Urubamba-Ollantaytambo (**[read]**), INGEMMET Informe Técnico
A7385 (2023; **[read]**), Bahlburg et al. (**[read]**). Sheet numbers: the
Urubamba quadrangle is 27-r and the Machupicchu quadrangle 27-q (Carlotto et
al. 1996, Boletín 65, 245 pp., covers 27-r and 27-s; Boletín 30-L is said to cover the Machupicchu sheets [search]; neither read; the 27-r map was adapted in INGEMMET 2023).

| Unit | Where | Rock and colour as described | Source / conf. |
|---|---|---|---|
| Ollantaytambo Formation (Cambrian-Early Ordovician) | The town's own slopes; Temple Hill and Pinkuylluna flanks; extends towards Machu Picchu as far as the quebrada Misquipuquio | About 100 m of dark andesitic hydroclastic breccia at the foot of the site (angular mafic clasts to 6 cm, chilled rims); above it 700-800 m of slates and green schists interbedded with quartzite benches and green cineritic (tuff) layers; relatively quartz-rich sandstones with shales below the breccia; "strongly tectonised and highly fractured" | Carlotto et al. 2007 p. 20; Bahlburg et al. (Reg-11) and Univ. Münster page; INGEMMET 2011 §4.1 **[read]**. H |
| Verónica Formation (Ordovician) | North of Ollantaytambo, quebrada Yuracmayo; Málaga pass | 480 m of conglomerate of well-rounded quartzite pebbles in sandy matrix; "very resistant to erosion" | Carlotto 2007 p. 21; INGEMMET 2011 **[read]**. H; colour not stated |
| San José Formation (Ordovician) | North of Ollantaytambo; far north of the Machu Picchu sanctuary | Micaceous slates and schists, green or black, some green quartzite | Carlotto 2007 p. 21; INGEMMET 2011: "black slates and grey quartzites" **[read]**. H |
| Sandía Formation (Upper Ordovician) | Aobamba | About 200 m of fine grey-green to black quartzites; hornfels at the granite contact | Carlotto 2007 p. 21 **[read]**. H |
| Mitu Group (Late Permian-Early Triassic) | NE flank of the Vilcanota valley, Pisac to Ollantaytambo; headwaters of the Patacancha | Sandstones, conglomerates and "especially volcanic rocks"; slates and volcanics | INGEMMET 2011 §4.1 **[read]**; colour not stated. M. Whether the Kachiqhata pink rhyolite belongs here is not stated in anything read |
| Permo-Triassic intrusives | North of Ollantaytambo and Urubamba (high Patacancha, Pumahuanca, Chicón) | Granites "fractured and in part weathered", which lets glaciers erode and leave moraines | INGEMMET 2011 §4.1 **[read]**. H |
| Machu Picchu batholith (Permo-Triassic, Rb/Sr 246 ± 10 Ma) | From Cerro Ñaupaderrumbe (right bank near Km 82-84, summit over 3,515 m; whether it reaches further upstream was not found) through the Torontoy canyon to Machu Picchu and Huayna Picchu | Syeno- and monzogranites, granodiorite, quartz-monzonite; massive, coarse-grained, sometimes pegmatitic and porphyritic; "white or grey" with quartz, microcline, orthoclase, plagioclase, biotite (hornblende); dykes of tonalite (a 0.30 m dyke between Uñapicchu and Huayna Picchu is light grey to green) and aplite; veins of chloritic talc | Carlotto 2007 pp. 23-24, 37; INGEMMET 2023 **[read]**. H |
| Quaternary: colluvium, debris-flow fans, fluvial terraces, moraines | Floor and lower slopes | Blocks and gravel in a silty-sandy matrix (Patacancha fan: "blocks and gravels in a silty-sandy-clayey matrix"); moraines of blocks and gravel | INGEMMET 2011 §4.2 **[read]**. H |

South of the river at Urubamba (not Ollantaytambo) the Cretaceous Yuncaypata
and Maras units (gypsum, red sandstone, shales) give pale and red badland
gullies; they matter only upstream of Ollantaytambo (Guadalupe et al.,
INGEMMET library Amb-2 **[read]**).

### 2.2 How the rock shows on the slope

- **Granite.** The massif is cut by three joint sets, dominant NW-SE (vertical),
  then E-W and NE-SW; cooling joints later reactivated, with fault striations on
  most planes (Carlotto 2007 pp. 31-32, 47-49 **[read]**). Blocks bounded by the
  sets are "parallelepipeds" from "some decimetres to several metres" across.
  Water enters the joints, removes the fines at their intersections and rounds
  the edges to boulders; these slide and pile up as **caos granítico**, which
  covered most of the Machu Picchu city area before the Inca (Carlotto 2007 pp.
  42-44, 49-50; Fig. 13 sequence: fractured outcrop, separating blocks,
  rounded boulders). H. A search summary of a Springer chapter on the same
  granite gives "four joint sets regularly spaced a few decimetres to metres"
  **[search]**; no measured spacing statistics were found (open question SL3).
  Cliffs are described as vertical and locally overhanging at the canyon
  wall; the city stands 500 m above the river on the inner side of the
  meander (Carlotto 2007 p. 16).
- **Weathering.** The granite is "slightly weathered, above all along the
  discontinuities" at Cerro Ñaupaderrumbe (INGEMMET 2023); a thin soil of clayey
  gravels and blocks, from centimetres to several metres thick, covers the
  Machu Picchu slopes (Carlotto 2007 p. 45). Where "vegetation is scarce and does not
  fix the colluvium" the slope fails: the 2006 collapse near Intipunku
  (2,675 m; 160 m from road to crown, 50 m wide, blocks reaching the fifth
  zigzag of the Bingham road at 2,270 m, after rain in the days before;
  Carlotto 2007 p. 226, OCR partly garbled).
- **Ollantaytambo Formation.** "Fractured metamorphic rock" with very steep
  faces gives rock-fall cones of blocks and gravel, "very unstable", on the
  north and west flanks above the town (INGEMMET 2011 §3.2.2) **[read]**.
  Bedding dip and strike on these flanks were not found in what was read;
  the Tertiary Andean deformation produced duplex structures within the
  formation (Bahlburg et al.). Bedding dip is therefore an open question
  (SL1). Slates and schists weather to brown and ochre scree of platy
  fragments [recollection, L].
- **Lichen.** Rock surfaces at 4,350-4,750 m carry lichens, and "dark rocks"
  at the snow margin carry minute lichens (Carlotto 2007 p. 17 **[read]**).
  Lichen cover changes granite's reflectance and photometric behaviour
  considerably (Watson 1971, Remote Sensing of Environment 2: 95-100, abstract
  only **[search]**). Lichen cover of the cliffs at Ollantaytambo and Machu
  Picchu has not been measured (L).

### 2.3 Rock reflectance

- **Measured from Sentinel-2 (June-July 2023), 10 m mixed pixels.** The
  registry's `rock` class (0.100, 0.087, 0.072) matches WorldCover "bare" at
  Ollantaytambo. For steep (over 40°) pixels with NDVI under 0.2, the least
  vegetated surfaces:
  - Ollantaytambo: (0.136, 0.107, 0.087), red/blue 1.56, warm; WorldCover bare
    on steep ground (0.117, 0.095, 0.077).
  - Machu Picchu: (0.125, 0.112, 0.091), red/blue 1.37, neutral grey; the
    WorldCover bare class there (0.107, 0.105, 0.084) is mostly river gravel,
    the railway and Aguas Calientes (median elevation 1,666 m, slope 12°),
    not granite.
  The warm, red-brown hue at Ollantaytambo against the neutral grey of the
  granite fits slates, schists and breccia with iron staining against white
  to grey granite, but the Ollantaytambo pixels also include bare soil and
  quarries (M).
  These are lower bounds for clean rock: they contain sub-pixel vegetation
  and shadow.
- **Laboratory values** for fresh granite (0.2-0.35 in the visible), slate,
  quartzite and weathered or lichen-covered surfaces were not obtained
  (USGS splib07 and ECOSTRESS blocked); the earlier note's recollection stands
  as the only figure (L). Do not use 0.25 for a cliff face without
  measurement: weathered and lichen-coated surfaces are considerably darker
  than fresh rock (Watson 1971, qualitative) and the Sentinel-2 values show
  mixed rock under 0.14 in red.

## 3. Slope processes and forms

### 3.1 Slope angles (measured, 30 m DEM)

| | Ollantaytambo tile | Machu Picchu tile |
|---|---|---|
| Median slope | 31.8° | 37.3° |
| Share of area over 30° / 40° / 45° / 55° | 55.8 / 18.8 / 8.2 / 1.8 % | 76.3 / 37.0 / 17.3 / 2.4 % |
| 90th percentile | 43.8° | 48.1° |

INGEMMET classes slopes over 45° as "abrupt" cliff terrain, 25-45° as very
steep; the Cerro Ñaupaderrumbe granite faces are over 45° with a 39° average
over a 235 m drop on the rock avalanche (INGEMMET 2023 **[read]**). At 30 m
the cliff share is surely understated.

### 3.2 Quebradas and gullies

- **Quebradas of the north bank** (INGEMMET 2011 **[read]**): Patacancha 24 km
  long, mean gradient 6.6 %, rising at 5,000 m and Nevado Halancoma (5,450 m);
  Chicón 10.2 km, 16 %; Pumahuanca 11.5 km, 14 %. "Numerous geodynamic
  problems: old and recent landslides, gullies (cárcavas), alluvial cones,
  rockfalls and local bank erosion." The Calca quebradas are "short valleys,
  V-shaped in their upper parts, with torrents and steep gradients"
  (Paiva et al., Cantua, Cusco; **[read]**, brief).
- **Fans.** The towns stand on alluvial and debris-flow fans of "blocks and
  gravels in a silty-sandy-clayey matrix", the Patacancha fan from 2,800 m at
  the river to 2,900 m (INGEMMET 2011). Earlier work modelled peak debris-flow
  discharges of 850 m³/s (100-year) for the Patacancha ([search], see the
  earlier note).
- **Scale of gullies.** The only measured gullies found are on a mud-flow fan
  at Urubamba (Yuncacha Huayco, left bank, Maras gypsum): 10 secondary
  gullies 0.5-7 m wide, two main ones to 20 m, cut into a fan of 15 % mean
  slope; scarp slopes of 70-80 % (35-39°) above (Guadalupe et al. **[read]**).
  This is a different rock and a different bank; use only as an order of
  magnitude (M).
- **Drainage density from the 30 m DEM** (**[measured]**, D8 flow on a
  pit-filled surface; channel where contributing area exceeds the threshold):

  | Threshold | Ollantaytambo, slopes over 25° | Machu Picchu, slopes over 25° |
  |---|---|---|
  | 1 ha | 10.4 km/km² | 8.9 |
  | 2.5 ha | 4.7 | 3.9 |
  | 5 ha | 2.7 | 2.2 |
  | 10 ha | 1.65 | 1.25 |
  | 25 ha | 0.77 | 0.57 |

  The right threshold is not known. The OSM-mapped streams and rivers give
  1.2 km/km² (Ollantaytambo square) and 0.7 km/km² (Machu Picchu square)
  (**[measured]**, `waterways.json`), a floor, because only named quebradas are
  mapped. Hillslope length is roughly 1/(2D) (Horton, [recollection]), so
  D = 10 gives about 50 m and a spacing of channels along the contour of about
  100 m; the channel-head area on slopes of 30° or more is a few hundred to
  a few thousand m² in field studies (Montgomery & Dietrich 1992, Science
  255: 826, [recollection], L). The 30 m grid cannot show channels closer
  than about 60-90 m. No published drainage density exists for the Patacancha,
  Chicón or Pumahuanca (search found only the Río Lucre, Quispicanchis,
  Espacio y Desarrollo 11, whose value was not seen).

### 3.3 Debris flows, rock avalanches and scars

All at or near the corridor, all from INGEMMET reports **[read]** unless
marked.

- **Cerro Ñaupaderrumbe, Carpamayo-Mesccay (granite, Machu Picchu batholith;
  INGEMMET 2023).** A rock avalanche 370 m long, 54 m wide, over 235 m of
  fall at 39°, already in imagery before July 2005; a debris flow 610 m long
  and 9 m wide triggered 25-28 November 2020, reactivated in February 2022
  by hail, and the avalanche in July 2022 (105 m × 26 m, 45 m of Inca-route
  path buried). Deposit: angular to subangular granite blocks 0.2-4.5 m,
  coarsest at the base of the cone, about 0.5 m on average towards the apex,
  "no infill, loose"; "talus slope of unstable repose". The debris flow
  carries 5-30 cm blocks (80 %) in a silty matrix (20 %), 1 m deep, forming a
  "pseudo-quebrada". Rock fragments are "50 to 80 %" of the cover of the
  colluvial slope, "scarce vegetation"; an old talus "can develop soil and
  stabilising vegetation" (INGEMMET 2023, after Villota 2005).
  Weathering is frost-wedging or thermal fracture (INGEMMET 2023's
  "gelifracción o termofracción").
- **Machu Picchu sanctuary.** Rock falls, debris flows, rock and debris
  slides along the granite, controlled by faults and joints; the cerro
  Machu Picchu landslide; the 2006 Intipunku collapse above; the 1998 Aobamba
  debris flow (Aobamba basin falls 4,464 m in 20 km, mean 10 %; vegetation of
  cloud-forest type from 1,800 to 3,500 m and ichu above) that destroyed the
  hydroelectric plant (Carlotto 2007 pp. 226, 240-242 and the Aobamba
  chapter).
- **Runtumayo (Nevado Verónica)**: a block of ice falling into a small
  glacial lake broke its moraine dam; the debris flow blocked the railway to
  Aguas Calientes (Valderrama et al. 2005, via INGEMMET 2011; the date 12 Oct 2005 is from the earlier note, [search]).
  This is the only dated event on the Ollantaytambo side that the earlier note
  could place.
- **Talus angle.** Not measured in what was read. Angular rock debris stands at
  about 33-40° [recollection, M]; the 39° mean of the Ñaupaderrumbe avalanche
  path and the loose, unvegetated, coarse-at-base structure fit this.

### 3.4 Ridges and crests

Nothing published on crest sharpness was found. The granite is a boulder
field on crests and benches (caos granítico: rounded boulders and low rounded
"lomadas" such as the quarry hill and Conjunto 6; Carlotto 2007 pp. 42-43), so
granite crests should be rounded piles of block, while slate, schist and
quartzite crests are likely to be sharper and more serrated [recollection,
L]. Where the tile's sub-grid relief is ridged noise of zero mean this
distinction is not present.

## 4. Vegetation by altitude, slope and aspect

### 4.1 What the satellite shows in the dry season (**[measured]**)

Ollantaytambo tile, slopes of 20° and more. NDVI median, red reflectance
(linear), WorldCover shares (tree / shrub / grass / bare), by aspect:

| Elevation | Sun-facing (N, 315-45°) | Shade-facing (S, 135-225°) | E (45-135°) |
|---|---|---|---|
| 2,750-3,100 m | NDVI 0.33, R 0.076; 4 / 7 / 88 / 1 % | 0.54, 0.065; 22 / 2 / 67 / 1 % | 0.41; 14 / 6 / 79 |
| 3,100-3,500 m | 0.33, 0.074; 1 / 2 / 96 / 0 % | 0.57, 0.060; 21 / 6 / 72 / 0 % | 0.38; 9 / 2 / 89 |
| 3,500-3,900 m | 0.35, 0.080; 0 / 1 / 98 / 1 % | 0.57, 0.056; 12 / 9 / 78 / 0 % | 0.42; 7 / 5 / 88 |
| 3,900-4,300 m | 0.39, 0.080; 0 / 0 / 99 / 1 % | 0.50, 0.072; 1 / 1 / 99 / 0 % | 0.44; 0 / 1 / 99 |
| 4,300-4,800 m | 0.33, 0.082; 0 / 0 / 98 / 1 % | 0.36, 0.091; 0 / 0 / 95 / 5 % | 0.34; 0 / 0 / 96 / 4 |

- Hue: sun-facing grass R:G:B about 1.2 : 1 : 0.73 (brown-olive); shade-facing
  about 1.0 : 1 : 0.65 (olive-green). West-facing values (R up to 0.089) are
  biased by the filter and by few sunlit observations; not used.
- Within the sun-facing grass class (3,100-3,900 m, slopes over 25°) the
  red reflectance has a median of 0.078 and a 10th-90th percentile span of
  0.061-0.100 (about ±25 %); NDVI 0.26-0.43. The pixel-to-pixel correlation
  of red falls to 0.54 at 50 m, 0.39 at 120 m and 0.27 at 200 m, in both the
  contour and the fall-line directions (the composite is bilinear, so lags
  under 30 m are inflated). Patchiness has a correlation length of about
  50-100 m, as a drainage- and soil-controlled patchwork, not tussock noise.
- "Tree" cells at 3,100-3,900 m on shade-facing ground include modern
  eucalyptus; the Meta canopy tiles seen earlier cannot separate them. In 1520
  native woody cover is expected on the same flank (section 4.2), but the
  share is unknown (SL8).
- Machu Picchu tile, slopes of 20° and more (all aspects): tree shares
  0.31-0.69 at 1,500-2,000 m (this is the drier Torontoy-Urubamba reach and the
  cleared lower valley), 0.44-0.83 at 2,000-2,400 m, 0.54-0.98 at 2,400-2,800 m,
  0.68-0.99 at 2,800-3,700 m, then 0.26-0.47 at 3,700-4,200 m with grass
  0.43-0.64. NDVI 0.65-0.85 on every aspect from 2,000 to 3,700 m: the forest
  stays green in the dry season; the only dry-season colour contrast is at
  1,500-2,000 m (N-facing NDVI 0.49 against S-facing 0.80) and above 3,700 m.
  Forest-canopy red reflectance 0.020-0.026 from 2,400 to 3,700 m (the
  registry's `forest` value 0.024 fits). Grass shares of 28 % (N-facing) at
  2,400-2,800 m reflect the cleared terraces and fields round the llaqta and
  the railway.

### 4.2 Zones and species

Published zonation, by source:

- **Dry valley floor and low slopes, 2,700-3,000 m, Ollantaytambo to
  Urubamba (Tupayachi 2016, Q'EUÑA 7: 31-40 **[read]**).** "Xeric interandean
  trees and shrubs": *Tara spinosa* (tara), *Tecoma sambucifolia* and *T. fulva*
  (huaranhuay), *Schinus molle*, *S. pearcei*, *S. microphylla*, *Ephedra
  americana*, *Mutisia acuminata*, *Colletia spinosissima*, *Apurimacia
  boliviana*, *Krameria lappacea*, *Dodonaea viscosa* (chamán), *Puya
  longistyla* and *P. ferruginea*, the columnar-cactus *Echinopsis cuzcoensis*
  and *Austrocylindropuntia subulata*, with *Vachelia (Acacia) macracantha*;
  dry forest remnants hold *Eriotheca vargasii* and *Tillandsia usneoides*.
  The list also names *Agave americana* and *Opuntia ficus-indica*, which are
  probably cultivated or introduced: it does not settle ledger item V6.
  Climate there: 400-600 mm a year (525.7 mm at Yucay 1947-50), dry April to
  September (ee-MBS, Estepa espinosa Montano Bajo Subtropical). The valley
  is asymmetric: the south-facing north wall (the Ollantaytambo side) has
  "montane forest of *Escallonia resinosa*, *E. myrtilloides*, *Citharexylum
  argutedentatum*, *Vallea stipularis*, *Myrcianthes oreophila*, *Styloceras
  laurifolium* and *Alnus acuminata* with a shrub and herb understory",
  fragments of *Polylepis* ("q'euñales") above, and irrigated crops on fans; the
  south side is low sedimentary hills with sparse xeric and halophytic scrub.
  (The statement is general for the Sacred Valley, not a transect at
  Ollantaytambo.)
- **Above the valley (Carlotto et al. 2007 pp. 17-18 [read]):** 2,500-3,800 m
  evergreen forest with trees to 25 m, climbers, epiphytes and shrubs;
  3,800-4,350 m an "abundant mixture of grasses and herbs", with pajonal and
  lawn-like patches (Classic Trail, Llulluchayoc, Pacaymayo) and scattered
  small trees or residual woods; 4,350-4,750 m shrubs, half-shrubs and herbs,
  with lichens on rock and erect shrubs under 0.5 m; above 4,750 m only algae
  and lichens at the snow. Sanctuary dry season April-August. These apply to
  the Machu Picchu side; on the Ollantaytambo side the same species, with
  forest confined to quebradas and the south-facing flank, are inferred from
  the Sentinel-2 table above (M).
- **Machu Picchu forest (Carlotto 2007; Monteagudo et al. 2021, Q'EUÑA 12(1):
  21-43, **[read]**).** At the llaqta, 2,200-2,500 m, annual rainfall about
  2,000 mm (2,010 mm at the city), 80-90 % humidity, T 18 °C, heavy cloud:
  "tupida" evergreen forest, tree ferns, orchids, bromeliads and mosses.
  Permanent plots at Wiñaywayna: 2,653 m (bmh-MBS), 45 species in 682 stems of
  10 cm and over per hectare, basal area 22.9 m²/ha, tallest tree 20 m; 3,200 m
  (bp-MS), 31 species, 604 stems per hectare, 17.5 m²/ha, tallest 15 m. The
  sanctuary list has 364 tree species; diversity peaks at 2,000-3,500 m and
  falls above 3,500 m to the treeline. Tree-fern genera at 2,653 m: *Cyathea*,
  *Dicksonia*, *Lophosoria* ([search]). Dominant canopy genera listed:
  *Weinmannia*, *Nectandra*, *Cedrela* ([search], IUCN datasheet, low
  weight). So a GLO-30 surface at the llaqta's edge stands 12-20 m above the
  ground in forest (canopy bias: MP36).
- **Polylepis.** A woodland of dark-barked small trees at 3,500-5,000 m (earlier note),
  fire-intolerant; its range today is relict, on inaccessible cliffs
  (Frogley et al. 2025; Sylvester et al. 2017, Scientific Reports **[search]**).
  Pre-human woodland was patchy, not a continuous belt (2018 tropical-Andes
  synthesis **[search]**).

### 4.3 Dry season, burning and grazing

- **Colour.** In June the sun-facing slope grasses are cured and the shrubs
  stay green (section 4.1: NDVI 0.33-0.39, R:G 1.2). Chepstow-Lusty et al.
  (2009) and Frogley et al. (2025) describe Inca land care at Marcacocha
  (3,355 m, Patacancha): "controlled burning of landscapes", terraces,
  agroforestry with alder, native camelids.
- **Burning calendar.** Today most Andean fires occur in the second half of the
  year and in Cusco in the dry season, in August-October, on grass at
  3,500-4,400 m; regrowth after a fire takes up to four years (Román et al.
  2025, IGP, **[read]**, after Zubieta et al. 2021). In May, before the fire
  season, a landscape of the previous seasons' burn scars in different stages
  of regrowth is expected, with fresh scars unlikely (inference, M).
- **Grazing.** The Marcacocha pollen, mites and charcoal show pastoral use
  with llamas in the Inca period and a growth in camelid numbers from the
  mid-1400s (Chepstow-Lusty et al. 2009). Camelid grazing and no sheep, cattle
  or goats in 1520.

## 5. The cover of the ground in 1520, against today

| Item | In May 1520 | Evidence | Conf. |
|---|---|---|---|
| Eucalyptus | Absent. In the Cusco region it replaced Andean trees "since the late nineteenth century" (Dickinson 1969; Gade 1975, cited by Frogley et al. 2025); Bingham saw "a few willows or poplars from Europe and one or two groves of eucalyptus" in the Cusco basin about 1912-15; INGEMMET's impact assessment of the Inca Trail lists exotic eucalyptus forests on the Wayllabamba-Kusichaca stretch | Frogley 2025 **[read]**; Bingham 1922, passage on the Cusco basin (Gutenberg 10772, **[read]**); Carlotto 2007 (Camino Inca impact chapter) | H. Bears on V7: late 19th century, not the 1860s alone |
| Alder (*Alnus acuminata*) | More: rise from AD 1100, peak about 1450, and a decline after 1500 (Marcacocha); managed agroforestry along the Patacancha | Chepstow-Lusty et al. 2009 **[read]**; Frogley 2025 | H (for the pollen); stand extent unknown |
| *Polylepis* and chachacomo/kiswar | Protected woodland, "strongly managed" by the Inca; collapse after the Spanish demand for timber | Frogley 2025 (Johannessen & Hastorf 1990 cited) **[read]** | M |
| Clearance | The slopes near Cusco were cleared before the Inca (Bingham 1922, after Cook); Marcacocha shows little inorganic input to the lake from the end of terrace building (about AD 1170) to the Conquest; the canyon forest at Machu Picchu was cut and burned for the city site (Astete, see machu-picchu-sources) | Bingham 1922; Chepstow-Lusty 2009; earlier note | M |
| Burning | Muted: macrocharcoal "relatively suppressed" in AD 1400-1540, fire events highest in about 1540-1780 (eight events); the "controlled burning" of the Inca; today's fires burn most grass in Aug-Oct | Chepstow-Lusty 2009 (Fig. 5); Frogley 2025 **[read]** | M |
| Livestock | Camelids only; no sheep, cattle, goats, so no cattle tracks, little overgrazing and less sheet erosion on the slopes than today | Frogley 2025; Chepstow-Lusty 2009 | M |
| Terraces | In use, with walls kept and irrigated: green maize and quinoa plots and straw stubble on the lower slopes; terraces above the irrigation abandoned today | Frogley 2025; Chepstow-Lusty 2009 (terrace building from AD 1170; stable 650 years) | M |
| Erosion and gullies | Fewer fresh gullies: the pollen says soils stable until the Conquest, then erosion after the collapse of terracing and with deforestation | Frogley 2025 | M |
| Glaciers | Larger than today; irrelevant below 4,800 m at Ollantaytambo. Moraines and U-valleys are fixed forms | earlier note section 5; V11 | M |
| Aloes and prickly pear | Not settled (V6) | Tupayachi 2016 lists them among typical species but not as native | L |

## 6. A viewer at 09:00 in May

- **Sun.** 33.7° elevation, 52.1° azimuth (northeast; Stage 1 audit of the
  repo). Lit share of ground steeper than 25° at 09:00, from the DEM (self
  and cast shadow, 30 m grid, 9 km search), **[measured]**:

  | Aspect | Ollantaytambo | Machu Picchu |
  |---|---|---|
  | N (315-45°) | 99 % | 97 % |
  | NE (45-90°) | 100 % | 99 % |
  | E (90-135°) | 100 % | 99 % |
  | SE (135-180°) | 89 % | 87 % |
  | S (180-225°) | 38 % | 29 % |
  | SW (225-270°) | 22 % | 18 % |
  | W (270-315°) | 75 % | 69 % |

  So at Ollantaytambo the long south-facing wall of the north bank (Pinkuylluna
  and Temple Hill) is mostly in shade, while the opposite, north-facing wall
  across the river and the east-facing ridges are in full sun. At Machu Picchu
  the facing-south walls of the canyon are in shadow at the same hour. Mean
  cosine of incidence (negative values as zero) is 0.68-0.73 on N-facing
  slopes, 0.68 on E-facing and 0.9 on NE-facing.
- **Haze.** No Cusco aerosol record was found. The nearest AERONET site
  (Huancayo, 3,313 m) shows a mean AOD of about 0.10 ± 0.07 (March 2015-August
  2017) with the maximum in September from Amazon burning ([search], Atmospheric
  Environment: X 2019, and a 2024 Scientific Reports paper); May precedes it.
  The model's turbidity 2.5 (sky.js) and 80 km visual range are consistent; the
  smoke season begins after the date. An early morning mist in the valleys is
  possible (L, unsourced).
- **Descriptions.** Bingham's accounts of 1911 and 1915: at Ollantaytambo "flower
  gardens and highly cultivated green fields", brooks "shaded by willows and
  poplars" (modern introductions), "magnificent precipices crowned by
  snow-capped peaks", terraces "of unbelievable extent"; at Torontoy "the end of
  the cultivated temperate valley", then "the Grand Canyon of the Urubamba" with
  granite cliffs, "dense forests", terraced strips along the river; at the
  Cusco basin hills bare of trees (Bingham 1922, *Inca Land*, passages on the Cusco basin, Ollantaytambo and
  Torontoy; Gutenberg 10772 **[read]**). These are descriptions, not photographs; no photograph of
  the slopes was reproduced.

## 7. What this means for the surface (recommendations, not decisions)

1. **Colour by aspect and altitude** (section 4.1), not by one class. Sun-facing
   slope grass at 0.078, 0.063, 0.045 and shade-facing at 0.058, 0.056, 0.036
   (3,100-3,900 m) with the registry's 0.072, 0.061, 0.045 as the blend; spatial
   correlation 50-100 m, amplitude ±25 % (10th-90th percentile).
2. **Treat tree cells at 3,100-3,900 m on shade-facing ground as native
   woodland candidates**, not as eucalyptus to delete, but at lower density, in
   quebradas and benches (Tupayachi's north-wall species).
3. **Rock from geometry:** slopes over 45° (8 % of Ollantaytambo, 17 % of
   Machu Picchu) as cliff and outcrop texture with the unit's colour; at
   Machu Picchu granite boulder piles with joint-bounded blocks (decimetre to
   metre, three sets); at Ollantaytambo platy slate and quartzite scree
   below benches and breccia crags above the town. Rock covers 2.5 % (0.4 %)
   of steep ground at pixel scale, so the effect is texture.
4. **Drainage:** carve channels from the DEM's flow network down to 1-2.5 ha
   (10 to 5 km/km²) and add first-order gullies 60-120 m apart along the
   contour; darken and green their floors (shrub and riparian strips; Polylepis
   and Escallonia on the north wall).
5. **Scars and fans:** a few debris-flow tracks (9 m × 600 m) and rock avalanche
   scars (50 m × 370 m) with blocks 0.2-4.5 m on the granite faces, vegetation
   scarce on 50-80 % rock cover, with cones of coarse blocks at the foot.
6. **Machu Picchu forest:** canopy 15-20 m (surface model 12-20 m above ground)
   with the registry albedo; clear around the llaqta; grass on the cleared
   terraces.

## 8. Open questions

1. **SL1** Unit per pixel: the 27-r and 27-q geological sheets (INGEMMET
   GEOCATMIN, Carlotto et al. 1996 Boletín 65; Boletín 30-L) as polygons; the
   bedding dip of the Ollantaytambo Formation on the town's flanks; which unit
   forms the Kachiqhata pink rhyolite (Mitu?).
2. **SL2** Laboratory spectra for fresh and weathered granite, quartzite,
   slate and phyllite (USGS splib07, ECOSTRESS) and lichen cover on the cliffs;
   the USGS zip was not reachable.
3. **SL3** Joint spacing statistics for the Machu Picchu granite and the
   Ollantaytambo metasediments (Carlotto et al. 1999; the Springer chapters on
   the Machu Picchu rock slope, not read).
4. **SL4** Gully spacing, depth and cross-section on these slopes: field or
   lidar (Fletcher et al. lidar at Machu Picchu; MP7, MP28); the 30 m DEM
   cannot show them.
5. **SL5** Published drainage density or channel-head areas for the
   Patacancha, Pumahuanca, Chicón and Torontoy catchments.
6. **SL6** Exposed-rock fraction at metre scale (the only evidence here is
   10 m pixels): an orthophoto or Pléiades scene with a licence the project
   can cite.
7. **SL7** Quantitative cover of shrub, tussock, cactus and bare ground on the
   dry slopes of Ollantaytambo (relevés), and which of Tupayachi's species
   grow on the Ollantaytambo side; Polylepis sacra stands in the Patacancha.
8. **SL8** Eucalyptus against native trees on the 21 % "tree" cover of
   shade-facing slopes at 3,100-3,500 m (extends V8).
9. **SL9** A May Sentinel-2 composite (the present one is June-July 2023) and
   the climate of 1520 against 2023 for the NDVI of the aspects.
10. **SL10** Structure of the cloud forest at the llaqta (understory, bamboo,
    epiphytes) and a ground model under it (extends MP26, MP28, MP36).
11. **SL11** The Inca burning regime in detail: season, patch size and
    frequency; whether the grass round Ollantaytambo was burned before the
    May harvest.
12. **SL12** A Cusco aerosol record for May (AOD, valley mist at 09:00).
13. **SL13** INGEMMET's inventory of rock-fall and debris-flow scars
    (GEOCATMIN) as counts per km² on the Ollantaytambo and Torontoy slopes.
14. **SL14** Dickinson 1969 (the eucalypt in the southern Peruvian sierra) and
    Gade 1975 for the first date of eucalyptus near Ollantaytambo (extends V7).
15. **SL15** Talus angle and clast size on the Ollantaytambo Formation slopes
    (none measured; the data are all from granite).

## 9. Proposed parameters

New work keys proposed for `src/shared/sources.js`: `carlotto2007` (Carlotto,
V., Cárdenas, J., Fidel, L. 2007, *La Geología en la Conservación de
Machupicchu*, INGEMMET Boletín, Serie 1 Patrimonio y Geoturismo 1);
`ingemmet2011` (INGEMMET, Evaluación de peligros geológicos en el Valle Sagrado
de los Incas, río Vilcanota, 2011); `ingemmet2023` (INGEMMET, Informe Técnico
A7385, Cerro Ñaupaderrumbe, 2023); `tupayachi2016` (Tupayachi Herrera, A.,
Rev. Q'EUÑA 7: 31-40); `monteagudo2021` (Monteagudo, A. et al., Rev. Q'EUÑA
12(1): 21-43); `chepstowLusty2009` (Clim. Past 5: 375-388); `frogley2025`
(Ambio 54: 793-807); `roman2025` (Román, M. et al., IGP).

```json
[
  { "key": "slopes.rock.granite.s2", "label": "Granite slopes, least vegetated 10 m pixels (steep over 40°, NDVI under 0.2), linear albedo (R, G, B)", "value": [0.125, 0.112, 0.091], "unit": "linear RGB", "status": "measured", "source": "sentinel2", "note": "Machu Picchu tile, June-July 2023 composite, 2,906 pixels, median elevation 1,711 m. Mixed with sub-pixel vegetation and shadow, so a lower bound for clean rock; red/blue 1.37, neutral grey." },
  { "key": "slopes.rock.metasediment.s2", "label": "Ollantaytambo Formation slopes, least vegetated 10 m pixels, linear albedo (R, G, B)", "value": [0.136, 0.107, 0.087], "unit": "linear RGB", "status": "measured", "source": "sentinel2", "note": "Ollantaytambo tile, steep over 40°, NDVI under 0.2, 2,351 pixels, median 3,283 m; red/blue 1.56, warm. Includes bare soil and quarries. Registry `rock` (0.100, 0.087, 0.072) is WorldCover bare." },
  { "key": "slopes.rock.exposedShare", "label": "Share of ground over 35° that is rock-like at 10 m (NDVI under 0.22): Ollantaytambo, Machu Picchu", "value": [0.025, 0.004], "unit": "fraction", "status": "measured", "source": "sentinel2", "note": "Sub-pixel rock not counted; WorldCover bare is under 1 % of steep ground at both sites." },
  { "key": "slopes.rock.joints.sets", "label": "Principal joint sets of the Machu Picchu granite (strike)", "value": ["NW-SE (dominant, vertical)", "E-W", "NE-SW"], "unit": "", "status": "sourced", "source": "carlotto2007", "note": "Carlotto et al. 2007 pp. 31-32, 47-49; cooling joints reactivated, fault striae on most." },
  { "key": "slopes.rock.joints.blockSize", "label": "Joint-bounded granite block size, range", "value": [0.2, 4.5], "unit": "m", "status": "sourced", "source": "ingemmet2023", "note": "Decimetres to several metres (Carlotto 2007 p. 42); 0.2-4.5 m measured in the Ñaupaderrumbe colluvium. Joint spacing as such not measured: the model should use about 0.5-3 m (choice)." },
  { "key": "slopes.rock.granite.colour", "label": "Machu Picchu granite colour description", "value": "white or grey, coarse, granular, biotite-bearing", "unit": "", "status": "sourced", "source": "carlotto2007", "note": "Carlotto 2007 pp. 23-24, 37. Dykes of tonalite (light grey to green, 0.3 m) and aplite; no weathered or lichen colour recorded." },
  { "key": "slopes.rock.ollantaytambo.colour", "label": "Ollantaytambo Formation colours", "value": "dark (breccia, about 100 m), green slate and schist with quartzite benches, green tuff beds", "unit": "", "status": "sourced", "source": "carlotto2007", "note": "Carlotto 2007 p. 20; Bahlburg et al. (INGEMMET Reg-11). Weathered colour not recorded." },
  { "key": "slopes.relief.slopeMedian", "label": "Median slope, Ollantaytambo and Machu Picchu tiles (30 m DEM)", "value": [31.8, 37.3], "unit": "°", "status": "measured", "source": "copernicusDem", "note": "Share over 45°: 8.2 % and 17.3 %; over 55°: 1.8 % and 2.4 %; understated at 30 m." },
  { "key": "slopes.drainage.density.ollantaytambo", "label": "Drainage density on slopes over 25° from the 30 m DEM, by contributing-area threshold (ha, km/km²)", "value": [[1, 10.4], [2.5, 4.7], [5, 2.7], [10, 1.65], [25, 0.77]], "unit": "ha, km/km²", "status": "measured", "source": "copernicusDem", "note": "D8 on a pit-filled surface; the correct threshold is not known. OSM-mapped streams give 1.2 km/km² over the whole tile (a floor)." },
  { "key": "slopes.drainage.density.machuPicchu", "label": "Drainage density on slopes over 25° from the 30 m DEM, by threshold (ha, km/km²)", "value": [[1, 8.9], [2.5, 3.9], [5, 2.2], [10, 1.25], [25, 0.57]], "unit": "ha, km/km²", "status": "measured", "source": "copernicusDem", "note": "As above; OSM-mapped streams give 0.7 km/km² over the tile." },
  { "key": "slopes.drainage.gullySpacing", "label": "Spacing of first-order channels along the contour on steep slopes, sub-grid", "value": [60, 120], "unit": "m", "status": "inferred", "source": null, "note": "From drainage density 10 km/km² at a 1 ha threshold and hillslope length 1/(2D) = about 50 m; no field measure. Below the 30 m grid's resolution (60-90 m)." },
  { "key": "slopes.drainage.gullyDepth", "label": "Depth of first-order gullies, range", "value": [1, 8], "unit": "m", "status": "choice", "source": null, "note": "Only measured gullies found: 0.5-7 m wide, main to 20 m wide, on a mud-flow fan at Urubamba (Guadalupe et al., INGEMMET Amb-2). The terrain's existing relief amplitude is 8 m." },
  { "key": "slopes.scree.clast", "label": "Scree and rock-avalanche clast size on granite, apex mean and base maximum", "value": [0.5, 4.5], "unit": "m", "status": "sourced", "source": "ingemmet2023", "note": "Coarsest blocks at the base, about 0.5 m on average toward the apex; loose, no infill. Debris-flow track: 5-30 cm clasts (80 %) in silt (20 %), 1.5 m subangular blocks at the margins." },
  { "key": "slopes.scree.rockCover", "label": "Rock-fragment cover of the colluvial (talus) slope, scarce vegetation", "value": [0.5, 0.8], "unit": "fraction", "status": "sourced", "source": "ingemmet2023", "note": "INGEMMET 2023 on the Ñaupaderrumbe slope; granite." },
  { "key": "slopes.scree.angle", "label": "Angle of repose of angular rock debris", "value": [33, 40], "unit": "°", "status": "choice", "source": null, "note": "Recollection (M). Consistent with the 39° mean of the Ñaupaderrumbe avalanche path (235 m fall over 370 m, INGEMMET 2023)." },
  { "key": "slopes.scars.avalanche", "label": "Rock avalanche scar on granite: length, width", "value": [370, 54], "unit": "m", "status": "sourced", "source": "ingemmet2023", "note": "Cerro Ñaupaderrumbe, already present in July 2005 imagery; reactivated 2022 (105 m × 26 m)." },
  { "key": "slopes.scars.debrisFlow", "label": "Debris-flow track on granite: length, width, depth", "value": [610, 9, 1], "unit": "m", "status": "sourced", "source": "ingemmet2023", "note": "Triggered 25-28 November 2020; no clear initial channel; a 'pseudo-quebrada'." },
  { "key": "slopes.cover.ollantaytambo.sunFacing", "label": "Sun-facing (315-45°) slopes over 20°: tree, shrub, grass, bare shares by altitude band (2,750-3,100; 3,100-3,500; 3,500-3,900; 3,900-4,300; 4,300-4,800 m)", "value": [[0.04, 0.07, 0.88, 0.01], [0.01, 0.02, 0.96, 0.00], [0.00, 0.01, 0.98, 0.01], [0.00, 0.00, 0.99, 0.01], [0.00, 0.00, 0.98, 0.01]], "unit": "fraction", "status": "measured", "source": "worldcover", "note": "WorldCover 2021; tree includes modern eucalyptus. Median NDVI 0.33, 0.33, 0.35, 0.39, 0.33 (June-July 2023)." },
  { "key": "slopes.cover.ollantaytambo.shadeFacing", "label": "Shade-facing (135-225°) slopes over 20°: tree, shrub, grass, bare shares by the same bands", "value": [[0.22, 0.02, 0.67, 0.01], [0.21, 0.06, 0.72, 0.00], [0.12, 0.09, 0.78, 0.00], [0.01, 0.01, 0.99, 0.00], [0.00, 0.00, 0.95, 0.05]], "unit": "fraction", "status": "measured", "source": "worldcover", "note": "Median NDVI 0.54, 0.57, 0.57, 0.50, 0.36. The tree share is partly eucalyptus; native woodland share in 1520 unknown (SL8)." },
  { "key": "slopes.grass.sunFacing.albedo", "label": "Sun-facing slope grass, 3,100-3,900 m, slopes over 25°: median linear albedo (R, G, B)", "value": [0.078, 0.063, 0.045], "unit": "linear RGB", "status": "measured", "source": "sentinel2", "note": "June-July 2023 composite; 10th-90th percentile red 0.061-0.100, green 0.051-0.078, blue 0.037-0.060; NDVI 0.26-0.43 (median 0.34)." },
  { "key": "slopes.grass.shadeFacing.albedo", "label": "Shade-facing slope grass and scrub, 3,100-3,900 m, slopes over 20°: linear albedo (R, G, B)", "value": [0.058, 0.056, 0.036], "unit": "linear RGB", "status": "measured", "source": "sentinel2", "note": "Mean of the 3,100-3,500 and 3,500-3,900 m medians (0.060, 0.058, 0.038 and 0.056, 0.053, 0.034); includes native and planted trees." },
  { "key": "slopes.grass.patchiness", "label": "Albedo patchiness on sun-facing slope grass: correlation length and amplitude (10th-90th percentile ratio)", "value": [75, 0.78, 1.28], "unit": "m, ratio, ratio", "status": "measured", "source": "sentinel2", "note": "Red correlation 0.54 at 50 m, 0.39 at 120 m, 0.27 at 200 m (bilinear composite: lags under 30 m inflated); p10 and p90 of red are 0.78 and 1.28 of the median." },
  { "key": "slopes.light09.litShare.ollantaytambo", "label": "Lit share of slopes over 25° at 09:00 (sun 52.1° az, 33.7° el), by aspect N, NE, E, SE, S, SW, W", "value": [0.993, 0.999, 0.999, 0.890, 0.378, 0.221, 0.746], "unit": "fraction", "status": "measured", "source": "copernicusDem", "note": "Self and cast shadow on the 30 m DEM; the Machu Picchu values are 0.966, 0.993, 0.993, 0.874, 0.293, 0.184, 0.691." },
  { "key": "slopes.forest.machuPicchu.canopy", "label": "Cloud forest tallest tree and basal area at 2,653 m and 3,200 m", "value": [[20, 22.85], [15, 17.46]], "unit": "m, m²/ha", "status": "sourced", "source": "monteagudo2021", "note": "Wiñaywayna plots, trees of 10 cm diameter and over: 682 and 604 stems per hectare. GLO-30 surface lies 12-20 m above the ground in this forest." },
  { "key": "slopes.forest.treeLine", "label": "Upper limit of closed forest on the Machu Picchu side", "value": [3500, 3800], "unit": "m", "status": "sourced", "source": "carlotto2007", "note": "Evergreen forest to 3,800 m (trees to 25 m); species diversity falls above 3,500 m. WorldCover tree share falls from 0.7-0.9 at 3,200-3,700 m to 0.26-0.47 at 3,700-4,200 m." },
  { "key": "slopes.vegetation.dryValley", "label": "Characteristic xeric species of the valley floor and low slopes, 2,700-3,000 m", "value": ["Tara spinosa", "Tecoma sambucifolia", "Schinus molle", "Dodonaea viscosa", "Echinopsis cuzcoensis", "Austrocylindropuntia subulata", "Puya longistyla", "Colletia spinosissima", "Mutisia acuminata", "Ephedra americana"], "unit": "", "status": "sourced", "source": "tupayachi2016", "note": "Agave americana and Opuntia ficus-indica are also listed in the source, probably cultivated; left out. Precipitation 400-600 mm, dry April-September." },
  { "key": "slopes.vegetation.northWall", "label": "Woody taxa of the wetter north-bank (south-facing) slopes and quebradas", "value": ["Escallonia resinosa", "Escallonia myrtilloides", "Citharexylum argutedentatum", "Vallea stipularis", "Myrcianthes oreophila", "Styloceras laurifolium", "Alnus acuminata", "Polylepis spp."], "unit": "", "status": "sourced", "source": "tupayachi2016", "note": "General for the north side of the Sacred Valley, not a transect at Ollantaytambo." },
  { "key": "slopes.burn.season", "label": "Main grass-fire season in Cusco (months)", "value": [8, 10], "unit": "month", "status": "sourced", "source": "roman2025", "note": "Fires at 3,500-4,400 m; regrowth up to four years. May is before the season; the 1520 regime was lighter (Marcacocha macrocharcoal suppressed AD 1400-1540)." },
  { "key": "slopes.eucalyptus.introduction", "label": "Eucalyptus replacing Andean trees in the Cusco region from", "value": "late 19th century", "unit": "", "status": "sourced", "source": "frogley2025", "note": "Cites Dickinson 1969 and Gade 1975, not read. Bingham saw one or two groves near Cusco in 1912-15." },
  { "key": "slopes.alder.peak", "label": "Alnus acuminata pollen at Marcacocha: sustained from AD 1100, peak about", "value": 1450, "unit": "AD", "status": "sourced", "source": "chepstowLusty2009", "note": "Inca-managed agroforestry on the Patacancha slopes; declines after about 1500." }
]
```

# Levels of the Qosqo esplanade: cross streets, Pata Calle's west edge, courts, anchors

Date: 2026-12-08. Brief: decide how to model the town's levels, given that the 30 m DEM (Copernicus GLO-30, a *surface* model, `data/terrain/heightmap.json`) shows the western column falling 12-13 % westward and a flat about 7 m below the esplanade west of Pata Calle.

Sources read in full or searched this run:
- Protzen, *Arquitectura y construccion incas en Ollantaytambo* (Spanish 2nd ed., 2014), OCR at https://archive.org/details/arquitectura-y-construccion-incas-en-ollantaytambo (cited below as P2014 with the OCR line number, e.g. L2344). The OCR has the text and captions but not the drawings, so **the sections of Fig. 2.13 could not be read**.
- Valer Barcena, E. (2024), UNSAAC thesis on the canals of Ollantaytambo, PDF at https://repositorio.unsaac.edu.pe/bitstream/handle/20.500.12918/10625/253T20242132_TC.pdf (cited as V2024, page numbers as printed).
- OSM extract committed in `data/osm/town.json` (the Overpass mirror was down this run: "open64 ... osm3s_osm_base" error).
- Wikipedia, https://en.wikipedia.org/wiki/Ollantaytambo (elevation figure only).
- Gasparini & Margolies 1980 (archive.org `incaarchitecture0000gasp`): full text is lending-restricted (HTTP 401). **Not read.**
- Antiquity 2024 paper on Ollantaytambo's Inka ecology (https://www.cambridge.org/core/journals/antiquity/article/structural-transformation-of-ollantaytambos-inka-ecology-under-spanish-rule/2C16EA948CFE43A89AF6679CE0F4C5ED): first 100 000 characters searched; nothing on town levels.

No Mapillary, blog or photo-caption evidence with usable levels turned up. Web search returned only generic descriptions.

## Short answer

1. The written record gives **no cross-street fall, step or ramp** between Chaupi Calle and Pata Calle. Protzen calls the site "nearly flat" for the kancha grid and an "artificial esplanade of gentle slope"; his figures show Pata Calle seen through cross street 4 from the street (Fig. 2.9). The only direct hydraulic datum on a cross street (Chachacomayoq) points the opposite way from the DEM (it drains east). The one argument for a lower Pata Calle is indirect (Valer's channel grades and her crowned-Chaupi reading) and supports about 1-1.5 m across the 45 m column, not 5-7 m at its own scale, though channel-grade arithmetic can be pushed to about 6 m cumulatively toward the south end (section 1.3).
2. West of Pata Calle there is an **edge**: a retaining wall on the street's west side (Valer), terraces "descending toward the river" below the street (Protzen), Inca river-canalisation walls along the Patakancha, and a flight of steps down from Pata Calle toward the river in OSM. Height of the drop: not published. Best bracket 3-6 m (inferred).
3. Court levels: no source states them. Protzen treats the ground as flat enough for the standard kancha; no terracing inside kanchas is reported.
4. Published spot heights are few and coarse (handheld GPS in Valer, +-10 m scatter). They do not anchor a model better than the DEM does; they do constrain the DEM's absolute level to about +-5 m.

Recommendation: do not model a 5-7 m slope between Chaupi Calle and Pata Calle. Model the esplanade as a gently warped surface (cross-fall at most about 3 %, Chaupi Calle crowned), and put the drop to the river at a **retaining wall and terrace step along Pata Calle's west edge**, so the 30 m DEM's smeared bank is replaced rather than followed. Details in "Modelling proposal".

## 1. Cross streets between Chaupi Calle and Pata Calle

### 1.1 What Protzen says (P2014, ch. 1-2)

- The Qosqo sector "se asienta en una explanada artificial de suave pendiente entre el rio Patakancha y el promontorio del cerro Pinkuylluna" (L1577). The slope is not quantified, and the direction is not given.
- The grid is "la manera mas conveniente de acomodar la kancha en un terreno casi plano, como en Ollantaytambo" (L2599). Protzen contrasts it with Cuzco and Patallaqta, where the grid had to bend to the terrain, and with Machu Picchu, where it vanished (L2600-2605). A grid carrying standard two-kancha blocks over a 5-7 m cross-fall in 45 m would not be called "casi plano".
- Pata Calle is "la calle que corre a lo largo del borde occidental del poblado"; the traveller from the Patakancha valley "pudo haber seguido el curso del rio hasta llegar a Pata Calle ... por encima de las terrazas que descienden hacia el rio y luego entrado a la explanada sin obstaculos" (L2355-2358). That is: terraces fall from Pata Calle to the river, and the street itself is on the esplanade, entered without obstacles. Read together with the previous point, Pata Calle is on the esplanade level, and the drop lies west of it.
- Fig. 2.9 caption: "Vista tomada desde Pata Calle hacia el poblado a traves de la cuarta calle transversal" (L2371). Protzen adds that, passing the cross streets, the traveller "pudo haber tenido una vista ocasional de la vida del poblado" (L2360). A view along a cross street from Pata Calle implies it is open to Pata Calle at about the same level (no wall or high steps). Confidence: medium (inference from a caption and the OCR without the photograph).
- "Aproximadamente a la mitad de Pata Calle ocurre una ruptura en las terrazas inferiores en la prolongacion directa de una de las Calles transversales" (L2361): a gap in the lower terraces aligned with a cross street, which Protzen speculates might mark a crossing of the river. So at least one cross street ran out through Pata Calle and down toward the river, i.e. a path from the esplanade to the Patakancha continued the cross street line. Which cross street is unstated ("about the middle of Pata Calle", i.e. roughly cross streets 3-5; Pata Calle is about 440 m long in OSM).
- The south edge: "El borde sur del poblado inca es aun visible y esta marcado por un umbral en Chaupi Calle (Fig. 2.11)" (L2490). A threshold in a street suggests a small step or level change at the town's south edge, not otherwise quantified.

### 1.2 What Valer says (V2024)

- Chachacomayoq (cross street 1, the south one) has a drain **in the middle** of the carriageway, 0.15 x 0.06 m, with each lane falling 0.03 m/m toward it (V2024 p. 134-135). Gibaja, cited there, says the drain carries rain water to the Laris Calle channel (V2024 p. 133). The drain's own fall is 0.02 m/m (V2024 pp. 176-185, via the earlier note `2026-12-07-construction-details.md`). So this street drains **eastward**, from Pata Calle toward Laris Calle: it falls about 3 m over its 150 m if the 0.02 m/m is real. This is the opposite sign from the DEM's westward fall, but it is oral testimony plus a restored drain (Valer notes the street and drain are "intervenido" with new mortar, p. 135). Confidence: low-medium.
- Chaupi Calle, between Pata and Horno Calle, "se localiza en la parte mas elevada a manera de lomo de pescado donde sus aguas discurren hacia los canales de Patacalle y Hornocalle" (V2024 p. 135, Valer's own reading of the field drainage, photo 20). So Chaupi Calle is the crest and the carriageway falls toward the channels on either side. With a 0.03 m/m cross-fall (the figure she measures on Chachacomayoq) over the roughly 45 m of the western column, Pata Calle would lie about 1.4 m below Chaupi Calle. This is an upper figure if the crown only spans the street's own width.
- No steps or ramps in the grid streets are recorded by Valer (steps are noted only at Q'ellu Raqay and, as a modern feature, the Ventiderio road).

### 1.3 Channel-grade arithmetic (inference, low-medium)

Valer measures present-day channel floor gradients of 0.05 m/m on Pata Calle (335 m long), 0.03 m/m on Laris Calle (335 m) and Horno Calle (344 m) (V2024 pp. 176-184). All four channels are fed from the same "disipador" at the north (GPS: Pata 2879, Laris 2873, Horno 2873 m; their coordinates put the heads within about 30 m of each other, V2024 pp. 125-130). If the heads were at the same level and the channel gradients are original, the Pata Calle channel at the south end would sit (0.05 - 0.03) x 335 = about 6.7 m lower than the Laris Calle one. This matches the DEM's 5-7 m Pata-to-Chaupi difference at the south end, but:
- the gradients are of channels restored "con material nuevo en toda su trayectoria" (V2024 p. 176), so they may not be Inca;
- a channel can be graded steeper than the street it runs in (it can step down at drops), so it is not the street surface;
- it contradicts the Chachacomayoq drain direction above;
- the Pata Calle gradient (5 %) is steeper than any other, which is itself a hint that Pata Calle follows a steeper line near the river.

Reading: the data do not exclude a Pata Calle that is several metres below Chaupi Calle toward the south end, but nothing independent confirms it, and Protzen's wording points the other way. Keep the cross-fall small and treat the south end as the place where the modelled Pata Calle is most likely to sit lower.

### 1.4 GPS spot heights in Valer, compared with the DEM (this run)

Valer gives handheld-GPS altitudes (UTM 18L, with the Northing/Easting labels swapped in her tables) for the channel ends. I converted them to scene coordinates and sampled the 30 m DEM bilinearly:

| Point (Valer) | Scene x, z (m) | GPS (m) | DEM (m) |
|---|---|---|---|
| Chachacomayoq, Pata Calle end | -70, -41 | 2848 | 2845 |
| Chachacomayoq, Laris Calle end | 74, 14 | 2857 | 2852 |
| Chaupi Calle, "start" (north) | 70, -230 | 2845 | 2860 |
| Chaupi Calle, "end" (south) | -41, 27 | 2850 | 2849 |
| Laris Calle south end | 58, 61 | 2854 | 2851 |
| Laris wall opening (Valer photo 25) | 92, -53 | 2862 | 2854 |
| Horno Calle south end | 9, 43 | 2877 | 2850 |
| Pata Calle head (disipador) | 99, -362 | 2879 | 2864 |

Scatter between GPS and DEM runs from -15 to +27 m (median about +5 m): handheld GPS vertical error here is at least +-10 m (unsourced recollection of typical figures; the table itself shows it). The Chaupi Calle entry runs uphill to the south, which is not physical. The Chachacomayoq pair (Pata end 9 m lower than the Laris end) agrees in sign and rough size with the DEM (7 m), but one pair at this error cannot discriminate between a 1.4 m and a 7 m cross-fall, and it conflicts with the drain direction. Verdict: **no usable spot heights for the cross-fall**. The values bound the DEM's absolute level (within about +-5 m on average) and nothing finer.

### 1.5 What the DEM transects show (this run)

Along the cross-street direction (bearing about 110 deg) from Pata Calle (OSM way 23812357):

| Pata Calle at z (m) | -200 m | -100 m | -50 m | 0 (Pata) | +25 | +50 | +100 |
|---|---|---|---|---|---|---|---|
| -46 | 2854 | 2843.8 | 2841.9 | 2845.1 | 2849.3 | 2852.1 | 2851.7 |
| -121 | 2860.8 | 2847.4 | 2847.2 | 2849.7 | 2853.0 | 2855.0 | 2854.6 |
| -195 | 2879.6 | 2851.3 | 2850.8 | 2852.9 | 2856.6 | 2858.5 | 2858.7 |

The minimum lies 25-75 m west of Pata Calle; the DEM climbs 5-7 m between Pata Calle and about 50 m east of it, then stays flat. The OSM Patakancha centreline is 45-55 m west of Pata Calle at these latitudes (-13.25567/-72.26331 and -13.25687/-72.26407 in `2026-12-07-landmark-coordinates.md`), which is where the DEM minimum is. A 30 m cell cannot separate the river bank from the street; and GLO-30 is a digital *surface* model (the file says `Copernicus_DSM`), which includes the roofs and trees of the dense modern town east of Pata Calle and low riverside vegetation west of it. That alone can add several metres to the eastern side and none to the river flat. So the "slope" is at least partly a bank plus canopy/building effect, as suspected.

## 2. West of Pata Calle

- **Retaining wall.** Valer describes the Pata Calle roadway with "un muro de contencion al extremo oeste de la calle" (V2024 p. 176). Height not given. The wall on the channel side is fine masonry in the kancha front (0.40 x 0.45 m stones); the east face is rough masonry. Confidence for the wall's existence: medium (one sentence in the field description; no plate seen).
- **Terraces.** P2014 L2355 as above: "terrazas que descienden hacia el rio" lie below Pata Calle. Protzen sees "bancales a los lados del rio" and calls the Patakancha "alineado y canalizado por los incas", but the original walls are "demasiado deteriorados" to show their form (L2365-2368). The river is thus walled between terraces, as the Urubamba is.
- **Other retaining walls along the river:** in the Epilogue (E5) Protzen notes that the Inca canalisation walls are of lesser quality than a 16 m *long* fine-cut wall on the west bank about 60 m south of the (modern) bridge, which stands "muy arriba de la ribera del rio" and is not canalisation (L11253). (The earlier survey's reading that it is 16 m high is a misreading; the Spanish says "16 metros de longitud". The 16 m *high* wall is the Temple Hill ramp wall, L6868.)
- **Steps.** OSM way 312471524 (`highway=steps`, `incline=down`, surface unhewn cobblestone) runs from Pata Calle at scene (-21, -144) down west-southwest to (-54, -156), about 35 m; way 312471523 (`incline=up`, rock) runs from (-27, -205) up east to Pata Calle at (3, -195). So modern flights lead down from Pata Calle to the river-side level at two places. No step counts are tagged, so no height. Whether these follow Inca flights is unknown (low).
- **Route to Manyaraki.** Protzen: "la plaza se debio llegar ... descendiendo desde la explanada hacia el rio, desde donde debio desaparecer solo para ser avistada de nuevo al ascender la margen occidental" (L3077). So the Patakancha lies in a hollow below both the esplanade and the Manyaraki plaza; the plaza is west of the river and, on Protzen's account, itself slightly above it. Heights not given.
- **Modern disturbance.** The Pata Calle continuation south was destroyed in 1970 by the Ventiderio road to La Convencion (Gibaja, personal communication in V2024 p. 126-127); the bridge and Quillabamba road altered the layout (P2014 L2380-2388). Valer places a modern inverted siphon at Pata Calle's south end (UTM 796472.92, 8532665.82, scene (-90, 32)).
- **Drop height.** Not published. Comparators: Valer measures the Laris Calle retaining wall at 2.46-2.60 m (V2024 p. 129) and the Maskabamba terrace walls average 2.90 m (earlier note, D3). The DEM puts the river flat 3-4 m below Pata Calle after the 30 m smoothing; a bank incised 2-3 m below the flat would make the full drop 5-7 m. A single 2.5-3 m wall plus a second terrace, total 5-6 m, is consistent with all of that (inferred, low).
- **"Pata" etymology.** Pata in Quechua means terrace/ledge, edge (platform): Pata Calle as the street along the terrace edge fits the geometry. The name is modern (Protzen notes street names are not original, L2421, citing Rowe). Unsourced recollection of the Quechua gloss; it does not carry weight.

## 3. Courts and the esplanade edges

- **Courts inside kanchas.** Nothing in P2014 or V2024 gives court levels; Protzen's description of the kancha (L2606-2840) mentions a central court, four corner courts and stair-access to upper floors, with no terracing. K7E (block 7) is "the best preserved" and the section in Fig. 2.13 was drawn on site in 1988-89, but its content is not in the OCR. Treat courts as level, entered at street level through a double-jamb door (the main door also sits at street level, L2724-2730). Confidence: medium for "level", from absence of any report of terracing.
- **South edge.** The Inca town ended half a block north of the modern Plaza de Armas, at a threshold in Chaupi Calle (L2490, Fig. 2.11). The plaza itself is thought by Protzen to have been a large esplanade reaching Laris Calle (L2344); the Callejon (sunken terraces) begins south of the plaza and falls about 50 m over 700 m to the Urubamba (L3953-3966). How the esplanade met the Callejon is hidden by modern buildings on the plaza's south side (L4425). The 1993-94 COPESCO work reopened the second cross street and confirmed foundations of the large halls along it (P2014 Epilogue, L11241-11245) but reports no levels.
- **North edge.** The grid is regular only to the fifth cross street; north of it the blocks are larger and irregular and their walls are of rough stone (L2397, L2520-2540). Terraces and buildings on the slope of Pinkuylluna bound the east (Laris Calle); the Laris Calle retaining wall, 2.46-2.60 m high with a 0.12 m inward lean, carries the terrace at the foot of Pinkuylluna (V2024 p. 129, 179). So the east edge is a **rising** wall of about 2.5 m, the opposite of the west edge. No source states the north edge's level.
- **Fall along the streets.** Valer's channel falls are 2-5 cm/m, consistent with Protzen's "suave pendiente" and with the DEM's 2-6 % fall to the south along the central and eastern columns. This part of the DEM is supported.

## 4. Published elevations (all low confidence)

| Point | Value | Source | Note |
|---|---|---|---|
| "Ollantaytambo" | 2,792 m | https://en.wikipedia.org/wiki/Ollantaytambo | Most likely the river/station level; the town on its esplanade stands 50-60 m higher in the DEM. Do not use for the town |
| Chaupi Calle (S end/N end) | 2850 / 2845 | V2024 p. 132, GPS | Ordering inconsistent; +-10 m |
| Laris Calle (N head / S end) | 2876 / 2854 | V2024 p. 128 | 22 m over 335 m (6.6 %), steeper than the 0.03 m/m she measures for the channel |
| Chachacomayoq, Pata end / Laris end | 2848 / 2857 | V2024 p. 133 | See 1.4 |
| Laris wall opening (scene 92, -53) | 2862 | V2024 p. 129 | |
| Pata Calle channel head (disipador) | 2879 | V2024 p. 125 | DEM 2864 |
| Maskabamba terraces | 2850 | V2024, via earlier note | |

No elevation was found for the Patakancha bridge, the plaza of Manyaraki or the Pata Calle west wall. The GPS values have a median offset of about +5 m from the DEM and a spread of +-10 m or worse, so the only safe use is: the DEM's absolute level near the town is credible to about 5 m.

## Modelling proposal

1. **Esplanade surface (between Chaupi Calle and Laris Calle):** keep the DEM along-street fall (2-6 %) but low-pass the cross-fall to within +-2 % (as already observed). It matches the "casi plano" description and the 2-5 cm/m channel falls.
2. **Western column (Pata to Chaupi):** use a crowned profile: Chaupi Calle highest, Pata Calle about 0.5-1.4 m lower (cross-fall 1-3 %), from Valer's "lomo de pescado" reading. Allow the offset to grow toward the south end (up to about 1.5 m) rather than the DEM's 5-7 m. If you want to honour the channel arithmetic of 1.3, cap it at 3 m at the south end and mark it as a choice.
3. **West edge:** replace the DEM bank with an explicit wall/terrace line at Pata Calle's west kerb. A retaining wall of 2.5-3 m (Valer's measured wall heights for comparable retaining walls) drops to a terrace berm, then a second step to the canalised river. Total about 5 m from Pata Calle to the river flat, constrained to meet the DEM river level, not to extend the esplanade slope. Add one flight of steps/ramp at the cross street aligned with the terrace gap near the middle of Pata Calle (P2014 L2361) and a stair near the OSM steps (-21, -144), flagged `choice`.
4. **Courts:** level at the street's adjacent level (or follow the surface; no terracing in kanchas).
5. **South edge:** a small step (0.15-0.3 m) at the Chaupi Calle threshold, the esplanade continuing south as the plaza; **east edge:** the Laris Calle wall, 2.5 m high, rising.
6. Everything above except the Laris wall height and the along-street falls is inference. The evidence overlay should mark the Pata Calle west wall as `inferred` (Valer's statement of its existence), its height as `choice`.

## Open questions

1. What do Protzen's section drawings (Fig. 2.13, block 7, 1988-89) and plan (Fig. 2.10) show for the levels of kancha floors relative to the streets on the west and east sides? The OCR lacks the drawings; the printed book or the English edition's figure is needed. Spot-check at 1:100 would settle courts and the cross-fall at block 7 in one go.
2. Valer's plates (laminas 3, 3A, 4) and plan 03 may carry channel sections and levels; the PDF's drawings were not read. Also her photo 20 (Chaupi Calle crown).
3. Height and construction of Pata Calle's west retaining wall, and the Patakancha channel walls: Farrington 1983 (BAR 189), Gibaja's INC reports, or the 1988-94 INC/COPESCO records.
4. Gasparini & Margolies 1980 (pp. 67-72) on the town's levels: not accessible from archive.org without lending.
5. Higher-resolution terrain: a LiDAR or drone DSM of the town west edge (not found). A DTM from Peru's IGN or the Ministerio de Cultura Qhapaq Nan layers, if licensed.
6. Whether the OSM steps at (-21, -144) and (-27, -205) follow Inca flights; ground check or photographs.
7. Does the Chachacomayoq drain really fall east (as Gibaja says), or does the street fall west and the drain only collect the street's rain? A field levelling of the drain would settle the cross-fall sign.
8. The Laris Calle GPS fall of 22 m over 335 m (V2024 p. 128) versus channel 0.03 m/m (10 m): is the street steeper than the channel, with stepped drops?

## Proposed parameters

```json
[
  { "key": "town.esplanade.crossfall.max", "label": "Cross-fall of the esplanade between Chaupi Calle and Pata Calle (Pata lower)", "value": 0.03, "unit": "m/m", "status": "inferred", "source": "valer2024", "note": "Valer p. 135 reads Chaupi Calle as the crown draining to Pata and Horno Calle; 0.03 m/m is her measured carriageway fall on Chachacomayoq. About 1.4 m over the 45 m column. The 30 m DEM shows 12-13 % (a bank plus DSM effect); Protzen calls the site 'casi plano'." },
  { "key": "town.esplanade.pataBelowChaupi.south", "label": "Allowed lowering of Pata Calle below Chaupi Calle at the south end", "value": 3, "unit": "m", "status": "choice", "source": "valer2024", "note": "Upper bound from the channel-grade arithmetic (0.05 vs 0.03 m/m over 335 m = 6.7 m cumulative) tempered by Protzen's 'sin obstaculos' entry and the Chachacomayoq drain falling east. Low confidence." },
  { "key": "town.cross.drainFall", "label": "Fall of the Chachacomayoq central drain (toward Laris Calle)", "value": 0.02, "unit": "m/m", "status": "measured", "source": "valer2024", "note": "Valer pp. 133-135, 176-185; drain 0.15 x 0.06 m; Gibaja says it drains to Laris Calle; restored in cement." },
  { "key": "town.pata.westWall.height", "label": "Height of the retaining wall on the west side of Pata Calle", "value": 2.7, "unit": "m", "status": "choice", "source": "valer2024", "note": "Existence: Valer p. 176 ('muro de contencion al extremo oeste de la calle'). Height unpublished; 2.7 m taken between the Laris Calle wall (2.46-2.60 m) and the Maskabamba terrace walls (2.90 m average)." },
  { "key": "town.pata.westDrop.total", "label": "Total drop from Pata Calle to the canalised Patakancha level", "value": 5, "unit": "m", "status": "choice", "source": "protzen2014", "note": "Protzen: terraces descend from Pata Calle to the river (ch. 2). Drop unmeasured; DEM gives 3-4 m after 30 m smoothing, plus incision. Two steps of about 2.5 m." },
  { "key": "town.laris.eastWall.height", "label": "Height of the retaining wall on the east side of Laris Calle (rising)", "value": 2.6, "unit": "m", "status": "measured", "source": "valer2024", "note": "Valer p. 129: average 2.60 m (2.46 m at the survey point; 2.80-3.10 m in the channel-section description, p. 179, if measured from the channel floor)." },
  { "key": "town.south.threshold.height", "label": "Step at the Chaupi Calle threshold marking the south edge of the town", "value": 0.2, "unit": "m", "status": "choice", "source": "protzen2014", "note": "Protzen Fig. 2.11 shows a threshold; height not given." },
  { "key": "town.dem.absolute.error", "label": "Uncertainty of the DEM's absolute level near the town (against Valer's GPS)", "value": 5, "unit": "m", "status": "inferred", "source": "valer2024", "note": "Median GPS-DEM offset about +5 m, spread +-10 m or more; handheld GPS, so the DEM is not shown to be wrong." }
]
```

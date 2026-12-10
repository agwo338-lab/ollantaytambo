# Fountains, channels and the Inkamisana at the foot of Temple Hill

Run of 2026-12-09. Builds on `2026-12-07-landmark-coordinates.md` sections 2.3-2.5 and `2026-12-09-temple-sector-location.md`.
Frame: WGS84 lon/lat; "scene" = model frame (origin -13.2581, -72.2633, x east, z south) from `lonLatToScene`.

## 0. Summary

- The water works at the foot of Temple Hill are one system, which the Wright Paleohydrological Institute calls **the Incamisana / Inkamisana water temple**: sixteen fountains (twelve working, four unfinished) in three groups (Upper and Lower Misana; the Fountain House with the King's Bath and a Rock Fountain; the Princess Fountain with the Upper Fountain), joined by buried conduits, open channels and drop structures. The famous "Baño de la Ñusta" is the **Princess Fountain**, the southernmost fountain, 70 m NNE of Manyaraki plaza. The "Templo del Agua" is the **Fountain House** that encloses the "King's Bath", a few metres to its NW.
- Position: Baño de la Ñusta about -13.25690, -72.26526 (scene x -212.7, z -133.1; OSM `natural=spring` node "Fuente Ceremonial", +-10 m); Fountain House (OSM "Templo del Agua") -13.25682, -72.26538 (scene -225.0, -142.0); the carved rock face and the Misana fountains at about -13.2559, -72.2649 (OSM "Inka Misana", scene -168, -244), 150 m north of Manyaraki (Protzen epilogue; OSM gives about 170 m).
- The fountains are a standard Inca type: a spout notch cut in a stone block, a thin sheet of water falling 1 to 1.3 m into a shallow stone basin with a floor drain. The Princess Fountain is the ornate case: a stepped (stair-fret) moulded frame cut in the face of a large block of light-grey andesite.
- Water: a canal from the Patacancha via the Huaca canal (modern route, probable ancient one), possibly the long Bandolista canal from Media Luna, and the Manyaraki canal for the southern group. Rainfall in June at Urubamba is about 2 mm; the supply is river and stream fed, not rain fed, so the fountains very probably ran on 11 June 1536 (inferred; no June 1536 evidence).
- The reliable numbers come from a University of Virginia thesis (Doran) that surveyed the site with the Wright Institute and Dr Arminda Gibaja Oviedo; the Wright et al. book (ASCE Press 2014) is the primary publication and could not be read (paywalled, 403). Protzen has almost nothing on these works beyond an epilogue and the Fortaleza fountains.

## 1. Sources and what was reached

| Source | Reached? | Used for |
|---|---|---|
| Protzen 2014 (Spanish 2nd ed.), `data/raw/protzen/protzen_djvu.txt`, PDF p. 477 for Figs. E7-E8 | yes | Inkamisana location and carving (Epilogue, "Inkamisana", about line 11340), Fortaleza fountains (ch. 3 "Fuentes", about line 3782), stone types (ch. 6, about line 5990), Manyaraki buildings (ch. 2) |
| Doran, B., *The Hydraulic Analysis and Simulation of the Inkamisana at Ollantaytambo, Peru*, MS thesis, Univ. of Virginia (advisors Miksad, Curran, Baber). https://libraetd.lib.virginia.edu/public_view/4t64gn39h (PDF via the download link of that page; year not printed in the abstract page, fieldwork "two summers", probably 2011-12) | yes, full text | fountain list, channel geometry, spout widths, drops, flows, layout of the complexes |
| Sollner, J., *Paleohydrology of the Incamisana Watershed and Mountain Canal System at Ollantaytambo, Peru*, MS thesis, Univ. of Virginia (advisor Miksad). https://libraetd.lib.virginia.edu/public_view/9019s265v | yes, full text | water sources, canal capacities, which canals are modern, flood, rainfall |
| Wright, K., Gibaja Oviedo, A., McEwan, G., Miksad, R., Wright, R., *Incamisana: Engineering an Inca Water Temple*, ASCE Press 2014, https://ascelibrary.org/doi/book/10.1061/9780784414163 (DOI 10.1061/9780784414163) | no (403); only the publisher synopsis seen through search snippets (open channels, buried conduits, drop structures, fountains, orifices; "well designed and balanced flow system") | cited as the authority; no figures taken |
| Gibaja Oviedo, A., *El sistema hidraulico prehispanico del Parque Arqueologico de Ollantaytambo, sectores Inkamisana y Manyaraqui* (INC report; title as cited in Sollner, English form "The Pre-Hispanic Hydraulic System of the Ollantaytambo Archaeological Park Inkamisana and Manyaraqui Sectors") | no | cited in Sollner as the basis of the canal maps |
| Gasparini & Margolies 1980 (archive.org `inca-architecture`, OCR read) | yes | nothing on fountains; the plaza of "Maniaraki" with adobe walls and monolithic lintels is on the west of the Patakancha (p. 68); no Inkamisana, no Ñusta fountain |
| Valer Barcena 2024 (UNSAAC), repository PDF | yes (the left-bank thesis: Qhoñaq Huaylla, Qosqo Ayllu, Q'ellorakay, Maskabamba) | only the general statement (p. 68 of the thesis) that prehispanic works included "canales soterrados que abastecia a las fuentes" for cult; it names no Inkamisana fountain; "Inkamisana" appears once, as the east boundary of its study sector |
| Wikimedia Commons file page "Ollantaytambo bath of the princess Stevage.jpg" (12-13 Jan 2009, CC BY-SA 3.0); also viewed `08-Ollantaytambo-nX-40.jpg` and Category:Princess's Bath (7 files) | yes | form of the Princess Fountain (estimated from photograph); no geotag, no scale |
| OSM read API, bbox -72.2680,-13.2575,-72.2640,-13.2545 (api.openstreetmap.org map call; overpass not used) | yes | node positions |
| Wikipedia (en, wikitext) | yes | the Baño caption "a fountain at the base of the ruins"; fountains located in the Middle sector (citing Protzen 1993) |
| Hyslop, Wright (earlier papers), Ministerio de Cultura reports, Kenneth Wright's Tipon papers | not reached | open question |

Rate limits: Commons API and Wikipedia API returned 429 once; not retried beyond file-page requests. Pages treated as data.

## 2. Locations

### 2.1 Points

| Feature | lon, lat (WGS84) | Scene x, z (m) | Basis | Confidence |
|---|---|---|---|---|
| Baño de la Ñusta / Princess Fountain | -72.2652627, -13.2568961 | -212.7, -133.1 | OSM node 1258424222 `natural=spring` name "Fuente Ceremonial"; Footway way 23768132 ends there; WP and Commons say "base of the ruins", north of Manyaraki | medium-high (+-10 m); that the node marks the Princess Fountain rather than the nearby Upper Fountain or Rock Fountain is inferred from its name and the footway terminus |
| Fountain House ("Templo del Agua") | -72.2653764, -13.256816 | -225.0, -142.0 | OSM node 5854838380 `building=yes` name "Templo del Agua", religion inca | medium (+-10 m); 15 m NW of the Fuente Ceremonial node; Doran Fig. 23 places the Upper and Princess Fountains NE of the Rock Fountain and Fountain House (from the labelled aerial, not measured) |
| Inkamisana (Misana fountains and carved rock face) | -72.2648511, -13.2558954 | -168.1, -243.8 | OSM node 5854838515 `building=yes` name "Inka Misana"; Protzen Epilogue: carved rocks at the foot of the east and north flanks of Cerro Bandolista "unos 150 metros al norte de Manyaraki" | medium (+-20 m; the node is a single point for a complex roughly 100 m long) |
| Plaza Manyaraki / Araqama (reference) | -72.26555136, -13.25743236 | -243.9, -73.8 | Wikidata Q138678476 | medium |
| Qolqas (OSM tourism node, storehouse ruins on the slope above Inkamisana) | -72.2652854, -13.2554386 | -215.1, -294.3 | OSM node 6577820785 | medium; the DSM at the node is 2916 m, 55 m above the Misana |
| Main ticket entrance (modern) | -72.2657796, -13.2573656 | -268.7, -81.2 | OSM node 4052298213 | high; modern |

The Inkamisana is not the same as the "Inkawatana" polygon (OSM way 416607523, on the hilltop north of the Temple sector, in the earlier landmark file) although the names are similar; Protzen writes both "Inkawatana" (the hill shrine with fountains) and "Inkamisana" (the carved rocks at the foot).

Distances (computed from the coordinates above, 1 deg lat = 111.0 km, 1 deg lon = 108.2 km at this latitude): Baño to Manyaraki plaza centre about 67 m (NNE); Inkamisana node to Baño about 135 m (N, slightly east); Inkamisana node to plaza about 170 m.

Ground (Copernicus DSM, 30 m posts, bilinear, +-5 m because of tree cover and cell size): Baño 2848 m, plaza 2842 m, Inkamisana node 2862 m, Patacancha at -13.2570,-72.2640 2845 m, Qolqas node 2916 m. The Temple forecourt is 2890 m (Protzen Fig. 3.8). So the Baño sits about 6 m above the plaza and the Misana about 20 m above it.

### 2.2 Relations

- Temple Hill (Cerro Bandolista) rises directly west and north-west of the Baño: the Pumatallis terraces (OSM way 679960713, centroid -13.25616,-72.26566) start about 80 m NW. Protzen ch. 3 names Manyaraki and "Inkamisana" as the two ends of the line of shrines "dispuestos en fila" at the foot of the Fortaleza, with "santuarios cavados en la roca, caras de roca esculpidas con esmero, obras hidraulicas" (Protzen, intro to Part 1, about line 1700).
- The Patacancha runs to the east of the Baño (the OSM river edge about 90 m east at this latitude, from the earlier landmark file; the modern river is canalised, so the ancient course is uncertain). Sollner/Doran: the Inkamisana lies on the **west (left) bank** of the Patacancha, "the same side as the Inkamisana" being the Bandolista / Media Luna side.
- Manyaraki plaza lies south of the Baño; Protzen locates the "llamado Templo del Agua y el famoso Bano de la Nusta" "inmediatamente al norte de la Plaza de Manyaraki" and mentions loose needle-like blocks "alrededor de la parte noreste de la plaza, cerca del llamado Bano de la Nusta" (ch. 6, about line 6554).

## 3. The Inkamisana: layout (Doran, Sollner, Protzen)

All of the following in this section is from Doran unless another source is named. Doran's control volumes:

1. **Control volume I (north end)**: eight terraces, a retention basin, the Huaca (a large stone), channels bringing water from up valley. Two feed channels: the **Bandolista canal** (runs along the left of the eight terraces) and the **Huaca canal** (from the Patacancha, past the Huaca stone at the north end of the terrace walls; there is an original carved Inca "notch" drop at the top of Terrace 3, the only original drop on the eight terraces; the rest of the terrace-side channels are modern, Sollner). The two join at the foot of Terrace 1.
2. **Control volume II, the Upper Misana**: a bifurcation point on the feed channel splits it. One branch feeds **Fountains 1, 2 and 3 in series** (a cascade; unique among the fountains in that they have "sheeting flow", not a jet). The other feeds **Fountain 4A** (finished) and the unfinished **4B and 4C**, all three with a cliff face as backdrop and their feed channels cut along the edge of the rock. "These first six fountains surround an area filled with the remains of house walls and ceremonial rocks." Outflows of 3, 4A and 4B join; 4C's outflow would have joined about 10 m further down. A "sacred rock" and "several niches" for ancestor remains lie in the complex; "dozens of mysterious rock carvings on the cliff face adjacent to the first four fountains" (Doran p. 4, 5).
3. **Control volume III, the Lower Misana**: three buried conduits (C10, C11, C12 = Conduits 1, 2, 3) carry both sources south under "three large grassy areas or platforms" and a large Sacred Rock. At the end of each platform there are drop structures (D3, D4 between platforms 1 and 2; D5 between 2 and 3), each falling about **1 m** into a basin. Conduit 2 feeds **Fountains 6A and 6B**, Conduit 3 feeds **7A and 7B**, Conduit 1 emerges at the side of 6A and is the likely feed of the unfinished **5A and 5B** (spouts left uncut). Each pair has a rectangular catch basin sloped slightly to one side, drained through an orifice into an underground channel. Doran notes that the three conduits are "sub grade; two travel under the three platforms and the third under a walkway adjacent to the platforms". During cleaning of channels C7 and C10 "a high status green rock was discovered lining the channel bottoms" (similar to green stone at Machu Picchu).
4. **Control volume IV, the Fountain House complex**: the **Fountain House** ("a large and elegant structure ... with several large windows that provide a view of the surrounding mountainside") encloses the **King's Bath**, a fountain of the same design as 4A and the Upper and Princess Fountains; next to it a "massive rock with three fountain channels carved into its top face", the **Rock Fountain** (RA, RB, RC); a modern channel now feeds the Rock Fountain. Outflows leave by underground channels. This is the OSM "Templo del Agua". Protzen (ch. 15) says this building has "nichos de doble marco del tamano de un portal que enmarcan una ventana" (Fig. 15.8), is of the Late Inca (Neo-Inca) style, and a ruined building stands east of it.
5. **Control volume V, the Princess Fountain complex**: independent of the others, "built in the final stages of Inca occupancy" (Doran, no source given; unverified), fed by the **Manyaraki canal** through a buried channel that splits to the **Upper Fountain** (large catch basin, buried feed, face flush with the adjacent wall) and the **Princess Fountain**. "The Princess Fountain has a series of four indentations carved into its front face. The design of the fountain is precise and distinguishes it from other fountains on site."
6. **Ground level**: Doran: the field between the lower Inkamisana and the Fountain House "is currently used for ceremonial celebrations"; its Inca ground level "was approximately 8 feet [2.4 m] below the current grade", buried by a flood in the "1600's" that also deposited over 8 ft of sediment near the King's Bath (Doran pp. 4, 20). The date and size of that flood is not sourced there. Consequence: the fountains seen today stand in ground raised about 2.4 m above the Inca floor, so the visible basins and the spouts' height above the Inca floor are not what a 1536 visitor saw (open question, section 8).
7. Excavation: Dr Arminda Gibaja Oviedo, INC, from 1980 to 1982 (Doran p. 5; Protzen's epilogue says since 1984 she has cleaned and partly excavated the esplanade at the foot of the rock and found channels, "algunos tallados en la cara rocosa y otros bajo tierra", which "una vez alimentaron fuentes y estanques"; a different year range; Protzen's own account of INC excavations at Inkamisana is "1981 y 1982", in ch. 14 near line 9701, which agrees with Doran). The UVA/Wright team worked in two one-week field seasons "over the summer of 2011 and the summer of 2012" (Sollner), which for the northern-hemisphere reader means June to August, i.e. Peruvian dry season (the month is not stated).

Doran's claim (p. 3-4) that "additional construction of fountain complexes began" in 1536 under Manco is unsourced and not adopted. His statement that sixteen fountains are "twelve operable, four under construction when the site was abandoned" is in the abstract and p. 5.

## 4. Carved rock face of the Inkamisana (Protzen)

Protzen's epilogue (2nd ed.), source text read in full:

- Location: the group of stones carved "en el perfil rocoso de la base de los flancos oriental y norte del cerro Bandolista, unos 150 metros al norte de Manyaraki" (so the face looks east and north-east).
- Three kinds of carving: **platforms**, **stair-like cuts** and **ritual or ornamental recesses**. The stair-like cuts "son de hecho juntas de asentamiento para primeras hiladas de muros"; that is, they are beds for the first courses of walls, so the rock face was built up with walls into "monumentales piezas de arquitectura" (Protzen's reading; the 'stairs' are not stairs).
- Fig. E.8: two platforms, one above the other, with "paredes de superficies muy lisas cortadas en la roca madre" at their back; the back wall of the lower platform has "las partes inferiores de nichos talladas en la roca viva", to be completed with stones above; a large flat stone lies at the base, perhaps a lintel for a doorway or part of an awning.
- Short cylindrical protrusions on the higher parts (like the stone pegs of kancha), conical bumps on some platform tops (Rowe: miniature usnu; Uhle: "intihuatana", altars to the Sun).
- Ornamental: a **rhombic pattern** (Fig. E9 / Fig. 10.8) made of two thin parallel grooves about 2.5 mm wide and 8 mm deep with a 5 mm ridge between, cut in 25-30 cm sections (saw or file; ch. 10, about line 7380), and a **double meandering channel** (Fig. E10).
- Masonry near Inkamisana: a wall built with wedge-shaped stones (Fig. 11.12, "piedras-cuna", surface-fitted joints "aplicada de manera tan sistematica como lo fue en Inkamisana", ch. 11); some buildings at Inkamisana are of **rhyolitic breccia** in partly dressed stones laid in clay mortar (like Fortaleza buildings D, E, K, M), the breccia in slabs 2-25 cm thick, ochre-yellow with pale grey (ch. 6, about line 5998); finely dressed **green altered andesite** blocks (like the Wall of the Twelve Ashlars) were also found there and under the ramp (ch. 3, about line 3912), and Doran found green stone lining channel floors. The INC excavations of 1981-82 "no arrojaron ningun esclarecimiento acerca de otras construcciones de andesita fuertemente alterada" (ch. 14, about line 9701).
- Protzen Fig. E.7 (PDF p. 477): a photograph of the rock face, a steep grey-brown crag with horizontal stepped benches, a recessed platform bounded by sharp-edged cuts, a stair-like notched ramp on the right, and fitted wall blocks along the bottom. No scale. From the photograph the carved face is perhaps 15-25 m high (estimated from the figure, which has a few people-sized blocks at the base; low confidence).
- Protzen: "Muy probablemente, las plataformas definian alguna suerte de espacios rituales, lugares donde los sacerdotes podian oficiar y presentar ofrendas" (his reading).

Dimensions of the whole face and the platforms are not published in anything read.

## 5. The Baño de la Ñusta (Princess Fountain)

### 5.1 What is measured (Doran, field measurements, Tables 34-35, 6)

| Quantity | Value | Note |
|---|---|---|
| Spout (weir) width | **8.5 cm** | Table 35, Princess Fountain |
| Depth of the water sheet on the spout | 2 cm | same table; Doran used 1/3 of the feed-channel depth as an assumption |
| Drop, spout lip (centre of flow) to basin floor | **1.33 m** | Table 35 "dh 133 cm" (drop height "measured from the center of the flow depth to the basin floor", Doran, method section; so the lip itself is about 1.34 m above the basin floor) |
| Horizontal throw of the jet | 0.33 m | Table 35 dx |
| Jet velocity | 0.64 m/s | Woodburn |
| Flow, bucket test (18 L) | 14.7 gpm = 0.93 L/s | Table 34 average 19.36 s per 18 L |
| Flow, Woodburn | 17.1 gpm = 1.08 L/s | Table 35 prints "Q (L/s) 17.12" but this is gpm (0.64 x 0.085 x 0.02 = 1.09 L/s) |
| Feed channel | buried; width and depth not given for the Princess feed (excavation ongoing) | combined capacity of the two feed channels of this complex 20-35 gpm at 50-80% depth |
| Upper Fountain | spout 8 cm wide, sheet 1 cm, drop 1.25 m, throw 0.45 m, flow 7.5 gpm (bucket), 11.3 gpm (Woodburn) | Table 35 |
| Fountains 6A / 6B | spout 9.5 cm, sheet 2.5 / 2.0 cm, drop 1.06 / 1.16 m, throw 0.42 / 0.41 m, flow 24-34 gpm / 22-25 gpm | Table 31 |
| Fountains 7A / 7B | spout 10 / 9 cm, sheet 2 cm, drop 1.05 / 0.97 m, throw 0.35 / 0.30 m | Table 33 |

Thus a fountain jet is a **thin ribbon 8 to 10 cm wide**, falling a metre or more, about 1 litre per second. Doran's own tests are modern flows from the modern supply canals.

### 5.2 Form (Commons photographs, estimated from the photograph; no scale in any image)

The Stevage photograph (CC BY-SA 3.0, 12 Jan 2009), and Commons `08-Ollantaytambo-nX-40.jpg`, show:

- A rectangular **block of grey stone** (smooth, finely pecked, fine hairline cracks; one diagonal vein), whose front face is carved with **two nested stair-fret frames** that step in at the shoulders: an outer flat margin, then a first recessed step band, then a second recessed step band, then a tall **trapezoidal panel** at the centre, narrower at the top than at the bottom (in the photo about 0.45 of the face width at the top, 0.65 at the bottom, where it meets the basin). The steps are three on each side. This is Doran's "series of four indentations".
- A **spout notch** in the top of the block, a V/U cut a few centimetres wide, at the top of the central panel, with a short horizontal channel on the block's top (the feed, buried behind, enters from the rear). The water leaves the notch and falls, without touching the panel for most of the drop, into the basin; the panel face is dark and wet (green-brown algae, orange mineral stain).
- Below it a **shallow rectangular basin** cut as a pool in slabs (two large slabs left and right with squared edges; floor slabs in front), about as wide as the panel's base, with a floor drain (Doran: orifice at one edge of the basin).
- A small square block projects from the face on the left edge (a peg stub or a repair; not documented).
- The block sits against fieldstone walling above (left and right in the upper corners are rounded uncut stones in mud mortar), consistent with Protzen's description of Inca fountains as made against a wall in a small enclosed space with a narrow entrance (see 6).

Estimated proportions from the Stevage photograph (frontal, mild perspective; scaled with the 1.33 m drop between the spout lip and the basin-floor impact point, which spans about 670 of the 1125 pixel image height): the whole carved block face is about **1.8 m wide and 1.3 to 1.5 m high** above the basin floor; the central panel is about 0.5 to 0.9 m wide; the basin about 0.9 m wide and its slab rim 0.3 to 0.5 m above the basin floor. These are rough (+-25%); there is no published plan of the block.

One travel-guide snippet found through search (not fetched, not verified) calls the Princess's Bath "carved from a single stone measuring 2.5 by 1.5 meters"; this fits the estimate in height and is larger in width. Low confidence; do not parameterise.

A blog guide's account (ollantaytambo-incas.blogspot.com, 10 July 2010, the guide's words) of three-level symbolism (condor, puma, snake) in the step carvings, and of a sand-filled upper pool that swirls the water, is tourist interpretation; no published source.

### 5.3 Stone

Protzen ch. 6 (about line 5990): the **light-grey unaltered biotitic andesite** was brought from elsewhere (no deposit near Ollantaytambo), "Solo se hicieron con ellas fuentes, mas no edificios". So the fountains' carved stone is light-grey andesite, not the local pink rhyolite; the guide-book claim of "granite" is not geological. The Princess Fountain block's grey colour in the photographs agrees. Confidence: medium-high for the material class (a general statement that Inca fountains at Ollantaytambo were made of this andesite, not specifically the Baño block).

### 5.4 Dating

- Doran: the Princess Fountain complex was "built in the final stages of Inca occupancy" (no source; his only fieldnote support is that the fountain complex is independent of the others and fed by the Manyaraki canal).
- Protzen (ch. 15): Manyaraki's buildings, the "Templo del Agua" and Tiyupunku gate belong to his Late Inca style, 'Gibaja dates Neo-Inca and post-conquest buildings from pottery' (1984, pp. 240-241); Protzen cannot evaluate her ceramics and suggests the dating is not safe from architecture alone, giving Wayna Qhapaq's Quispiguanca (built c. 34-35 years before the Conquest of Cusco, Rowe pers. comm.) as the same style. So "Late Inca" means a few decades before 1536, not 1530s only.
- Modern changes: the supply canals are modern/re-built (Sollner: "Huaca canal" and "Manyaraqui canal" are modern in the form seen; the Manyaraki canal's route in Inca times is "unknown"); Rock Fountain fed by a modern channel; flood sediment of about 2.4 m over the field (Doran); restoration by INC, with clay plugging of conduit cracks by the UVA team in 2011/12 (Doran p. 45).

## 6. Fountains elsewhere in the sector (Protzen 2014, "Fuentes", about line 3782; ch. 3 text near 3445 and 3676)

Not at the foot of the hill but part of the same water system, and in the scene:

- **Standard design** (MacLean 1986: 66, via Protzen): "un pequeno espacio cerrado, un acceso estrecho y un gran bloque de piedra con un canal esculpido sobre el por el cual fluia agua, que se vertia en una poza de poca profundidad cuyo drenaje estaba en el piso".
- **Fortaleza fountains f1-f4** (Middle sector): water arrives from the **quebrada de Rumira** by a canal entering the Fortaleza "a pocos metros debajo de la puerta" in the west wall, passes under Building O, empties into the **f1 complex**, descends a stair to **f2** and then by a channel to **f3** (south-east of buildings D and E1). How **f4** connects is unknown. Enclosure B was an open court with a fountain reached by a narrow stair "a lo largo de la cual descendia el agua". Fountains were fed by a channel Protzen could follow for more than **2 km** running parallel to the one feeding Inkawatana, at a lower elevation. Water also ran along the north edge of the Pumatallis terraces.
- **Pumatallis**: the only traces of the irrigation system are a fountain behind Building Ja, a short canal section along the rock base behind the row of green stones on the upper terrace, "y varias fuentes dispuestas en los muros de los cinco andenes mas inferiores" (several fountains in the walls of the five lowest terraces). Their number and positions are not given in the text read.
- **Inkawatana** (hill-top shrine): "fuentes alimentadas por un acueducto de largo recorrido y especialmente construido".
- Protzen suggests there were more fountains than survive; "las pocas que aun existen evocan el placer unico que estas debieron de haber brindado" (about line 1955).
- Wikipedia (citing Protzen 1993): "several fountains are in the Middle sector".

Along the plaza: no other fountain on Manyaraki plaza itself is reported in any source read. The channels at Manyaraki: Sollner states that the dimensions, aesthetics and route of the Manyaraki canal in Inca times are unknown. Protzen's account of Manyaraki (ch. 2, Fig. 2.27) mentions no fountain or channel in the plaza.

## 7. Channels and water supply

### 7.1 Sources

- **Huaca canal** (Rio Patacancha to the Eight Terrace complex, past the Huaca stone, terrace 2, to the bifurcation): currently the sole source of Fountains 1-4 (Sollner p. 24). Sollner concludes it "likely did originally" supply the Incamisana (a notch drop at Terrace 3 sits "at the perfect grade"; evidence for Inca origin: that single carved drop). Modern farmers maintain the canal for irrigation, and all terrace-side channels except one pre-Inca (Killke) canal on top of Terrace 8 are modern.
- **Bandolista canal**: a pre-Inca (Killke) canal fed by the Inca diversion (bocatoma) at the foot of the Media Luna (Puma Paqcha) terraces; brings stream water more than 2 km to the Eight Terrace complex; large sections destroyed by landslide. "There is no evidence that the Incamisana was fed by a spring source" (Sollner abstract), against the popular view of a mystical spring. Sollner says the Bandolista canal "may have provided water", through "an original Inca canal piece carved into the stone" at the north end of the seventh terrace. Fed by a mountain stream, so more variable in the dry season than the Patacancha (not measured).
- **Manyaraki canal**: branches from the Patacancha upvalley; second source of the Lower Misana (enters channels C9 and C12) and sole source of the Princess Fountain complex. Modern in form; Inca route unknown.
- Seasonality: Sollner states "The seasonal variability of the streams is unknown, but it is assumed that there is more flow in the summer [rainy] and less in the winter [dry]" and computed canal capacities at 100, 80, 50 and 30% of channel depth. The Inca canal Musk'a Puijho "is still flowing, even during the dry season" (Sollner, Musk'a Pujhio section). Urubamba rainfall in June is 2 mm (Sollner Table 4, from a tourist climate site), July 3 mm, August 7 mm, against 152 mm in January; in other words the field team worked in the dry months and measured the flows in Doran's tables; whether the thesis flows are dry-season flows is not stated.
- Hydrological finding (Sollner/Doran): at 50% depth the canal system could carry about 5 million gal/day (about 220 L/s) from the mountain streams to the valley; the Inkamisana's own demand for all fountains operating at once is about 155 gpm for the Lower Misana (about 10 L/s) and in total a few tens of L/s. In other words supply is not limiting.

### 7.2 Channel geometry (Doran, Table 4; w = width, d = depth, s = slope; all cut stone-lined with impervious slate on three sides, four when buried; n = 0.03 for stone)

| Channel | width cm | depth cm | slope | role (Doran) |
|---|---|---|---|---|
| H1 (Huaca canal upstream) | 65 | 36 | 0.001 | n = 0.05; open, modern in form |
| H2, H3 | 23, 24 | 10 | 0.01, 0.022 | upstream feed |
| C1 | 12.7 | 13.3 | 0.01 | feed after the bifurcation |
| C2 | 6.8 | 8 | 0.01 | to Fountains 1-3 |
| C3 | 8.5 | 9 | 0.02 | to Fountain 4A |
| C4 | 13 | 7 | 0.02 | |
| C5 | 14 | 12 | 0.04 | |
| C6 | 12 | 9 | 0.02 | |
| C7 | 17 | 14 | 0.02 | |
| C8, C9 | 14, 18 | 22, 12 | 0.02 | |
| C10, C11, C12 (Conduits 1-3) | 25, 18, 14 | 13, 25, 18 | 0.02 | buried conduits to Fountains 5-7 |
| C13, C14 | 20, 18 | 23, 16 | 0.01 | |
| C15, C16 | 10, 9 | 10, 4 | 0.01 | Fountain House feeds |
| C17, C18 | 18, 4 | 4, 3 | 0.02, 0.07 | |
| C19, C20 | 8, 8.5 | 8, 8.5 | 0.01 | |

Slopes "range from 1 to 7 percent" and Doran's capacities at 80% depth are 7 to 420 gpm. The typical Inca feed channel here is therefore **8 to 25 cm wide and 8 to 25 cm deep**, stone slabs on three sides, falling 1 to 2%; the buried conduits are roofed with slabs. Velocities in the channels are 0.2-0.8 m/s, sub-critical (Froude 0.4-0.9), and "self-cleaning".

### 7.3 Drops and basins

- Drops between platforms of about **1 m**, each ending in a basin and a continuing buried conduit (Doran, p. 14-15).
- Catch basin of each fountain pair is "slightly sloped" to one side, draining through an orifice into an underground channel; outflows join into one channel feeding the Fountain House complex.

## 8. Was water flowing on 11 June 1536?

- June is the middle of the dry season; Urubamba rainfall in June averages 2 mm. The Patacancha is a snow- and groundwater-fed perennial river; a water temple fed by canals taken directly from it and from mountain streams would run in June. The Doran/Sollner teams measured working fountains in their summer (June-August) fieldwork; the modern supply is the Huaca canal, which is a diversion of the Patacancha at the Eight Terraces.
- Whether the Inca supply route was the same is not demonstrated (modern canals).
- Against that: the Bandolista (mountain stream) source might dwindle; Sollner assumes less flow in the "winter" (dry season) and states the variability is unknown.
- Cobo's and other chroniclers' accounts of an annual water ceremony are not covered here (see `2026-12-08-ear-spools-meals-khipu-water.md`; no chronicle was found tying the Baño to a dated ritual).
- Verdict (inferred, medium): the fountains ran at 09:00 on 11 June 1536 as ribbon jets; flow smaller than today's cannot be excluded.

## 9. What to build

Concrete choices; all are `inferred` or `choice` unless a measured basis is named.

1. **Baño de la Ñusta (Princess Fountain)**, at -13.256896, -72.265263 (scene -212.7, -133.1). A grey-andesite block face 1.8 m wide, 1.4 m tall (estimate), set into a wall of fieldstone and clay mortar, the face turned toward the east/south-east (the visitor's side; the OSM footway reaches it from the south; orientation of the face is not recorded in any source: choice, SE, 135 deg; check against the OSM footway end and the basin photographs). Carved on the face: two nested stair-fret recesses (three steps each side, 3-4 cm deep per step) around a central trapezoidal panel, 0.5 m wide at the top and 0.8 m at the foot. A 8.5 cm-wide spout notch at the top centre, lip 1.34 m above the basin floor; a water ribbon 2 cm deep falling 1.33 m and landing 0.33 m out from the face. Below: a rectangular basin about 0.9 m wide and 0.6 m deep to a floor drain, cut in slabs, with slab rims 0.3-0.5 m above the floor. At the Inca floor level (not the modern one): the visible grade in 1536 was about 2.4 m lower than today in the field north of the Fountain House (Doran), so on ground that is raised today by flood silt, set the basin floor at the Inca floor, i.e. the modern basin is partly buried (open: this applies to the field; whether the Baño itself lies inside the silt is not documented).
2. **Upper Fountain**, beside it (Doran: the two are fed by one buried channel that splits): 8 cm spout, 1.25 m drop, large catch basin, face flush with the adjacent wall; plain (no moulded frame). Position within 10-15 m of the Baño; no coordinate source.
3. **Fountain House / Templo del Agua** at -13.256816, -72.265376 (scene -225.0, -142.0): a rectangular stone building with large windows within double-framed portal-size niches (Protzen Fig. 15.8, Late Inca style), enclosing the King's Bath (a fountain like 4A and the Princess Fountain); a ruined building east of it; plan unsurveyed in anything read, so model a mass of about 8 x 6 m (choice) and mark it `choice`.
4. **Rock Fountain** next to it: a large rock with three spout channels cut in its top face (RA, RB, RC; Doran Fig. 19; flows 3-25 gpm); three jets, each a few cm wide, falling about 1 m.
5. **Inkamisana** at -13.255895, -72.264851 (scene -168, -244): the carved rock face on the east and north flanks of the Bandolista hill, 100 m long (choice), with benches and platforms cut in the rock (smooth vertical back walls, lower niche parts, a few conical bumps and short pegs), wall courses added in fitted wedge-stone masonry in green andesite / rhyolitic breccia; 16 jets in total at positions only partly known: **Fountains 1-3** as a three-step cascade of sheets, **4A** (and the traced stubs of 4B, 4C) with jets from a cliff-edge channel, **6A/6B and 7A/7B** as paired jets 25-40 cm apart (spout 9-10 cm, drop 1.0-1.2 m) onto platforms above basins; **5A/5B** unfinished spouts (rough, no water). Three grassy platforms linked by 1 m drops. Use channel cross-sections 8-25 cm wide, 8-25 cm deep, in slab, with green-stone floors in C7 and C10.
6. **Channels**: a stone-lined open channel (slab bottom and sides, 10-25 cm square) along the foot of the hill from the Eight Terraces to the bifurcation, then 1-2% to the fountains; the main water routes run north to south at the foot of Temple Hill, east of the rock face.
7. **Flow state**: all twelve finished fountains running; the unfinished 4B, 4C, 5A, 5B dry. At 09:00 on a dry-season morning in strong direct sun (the sun rises over the eastern ridge, about 9 am local apparent solar time, so the east-facing rock face is lit), a jet 1 cm to 2 cm thick; render as a thin 8-10 cm ribbon, flow 0.5-1 L/s each, visible splash on the basin floor.
8. **Fortaleza fountains** f1-f4 (Middle sector), and a few fountains set in the walls of the five lowest Pumatallis terraces: small enclosed spaces with narrow entrance, a stone with a carved channel and shallow pool with a floor drain, per Protzen; positions only in his Fig. 3.12 (to be read from the figure in a later run).
9. Do not place an extra fountain on Manyaraki plaza; none is reported.

## 10. Open questions

1. Primary publication: Wright et al. 2014 (ASCE) has the survey plan, fountain dimensions and the site chronology; it was paywalled (403). Need its plan, the block dimensions of the Princess Fountain, the elevations, and Gibaja's excavation sections.
2. The coordinates of the individual fountains are not published in anything reached; only OSM points. A georeferenced plan (Doran's Figs. 24-25 and the appendix maps, or the Wright Institute CAD plan) is needed. The UVA thesis PDF has maps (Figs. 24, 25 and the appendix); not georeferenced in this run.
3. The flood: Doran gives 8 ft of silt, date "the 1600s"; no source. Did a post-1536 flood bury the Inca floor by 2.4 m? Affects every basin height at the foot of the hill and the ground in the plaza.
4. Whether the Princess Fountain and Fountain House are 1530s (Doran) or earlier; Protzen's Late Inca grouping; Gibaja's pottery dating is not available to us. Is the Manyaraki canal Inca at all (Sollner: unknown)?
5. The orientation and wall setting of the Baño block (what is behind and beside it); the OSM node may be a few metres off; no plan was found.
6. How many fountains lay in the five lowest Pumatallis terrace walls (Protzen, ch. 3) and where; Protzen's Fig. 3.12 and 3.2 should be read.
7. Dry-season flow of the Patacancha and the Media Luna stream: the theses give capacities, not measured June discharges; needs SENAMHI or ANA gauge data.
8. Chronicle evidence for water rituals at Ollantaytambo in June (the June solstice festival Inti Raymi) and for the "baño" function (the name "Ñusta" is a modern/tourist attribution; no sixteenth-century source found).
9. The size, height and orientation of the carved rock face (Protzen Fig. E.7 has no scale); whether the "stair" cuts are bedding joints of walls once built up (Protzen) and how tall those walls were.
10. Hyslop (1990), Kenneth Wright's papers on Ollantaytambo, DDC-Cusco reports and Valer Barcena's thesis (for the right-bank channels) were not reached; the channel network on the plaza side (Patacalle, Pata Calle channels) is in Valer.

## Proposed parameters

```json
[
  { "key": "waterworks.baño.position", "label": "Bano de la Nusta (Princess Fountain), lat/lon", "value": [-13.2568961, -72.2652627], "unit": "deg", "status": "inferred", "source": "osm", "note": "OSM node 1258424222 natural=spring 'Fuente Ceremonial'; scene x -212.7, z -133.1; +-10 m." },
  { "key": "waterworks.fountainHouse.position", "label": "Fountain House / Templo del Agua, lat/lon", "value": [-13.256816, -72.2653764], "unit": "deg", "status": "inferred", "source": "osm", "note": "OSM node 5854838380; scene -225.0, -142.0; +-10 m." },
  { "key": "waterworks.inkamisana.position", "label": "Inkamisana carved rock face and Misana fountains, lat/lon", "value": [-13.2558954, -72.2648511], "unit": "deg", "status": "inferred", "source": "osm", "note": "OSM node 5854838515 'Inka Misana'; Protzen epilogue says 150 m north of Manyaraki; scene -168, -244; +-20 m." },
  { "key": "waterworks.spoutWidth", "label": "Fountain spout width, Princess Fountain", "value": 0.085, "unit": "m", "status": "measured", "source": "doran-uva-thesis", "note": "Doran Table 35. Other fountains 0.08-0.10 m (Tables 31, 33)." },
  { "key": "waterworks.spoutDrop", "label": "Drop from spout to basin floor, Princess Fountain", "value": 1.33, "unit": "m", "status": "measured", "source": "doran-uva-thesis", "note": "Table 35, measured from the centre of the flow depth. Upper Fountain 1.25 m, 6A/6B 1.06/1.16 m, 7A/7B 1.05/0.97 m." },
  { "key": "waterworks.jetThrow", "label": "Horizontal throw of the jet, Princess Fountain", "value": 0.33, "unit": "m", "status": "measured", "source": "doran-uva-thesis", "note": "Table 35; modern flow." },
  { "key": "waterworks.sheetDepth", "label": "Depth of water sheet on the spout, Princess Fountain", "value": 0.02, "unit": "m", "status": "measured", "source": "doran-uva-thesis", "note": "Table 35; Upper Fountain 0.01 m; depends on the flow of the day." },
  { "key": "waterworks.fountainFlow", "label": "Flow of the Princess Fountain (modern supply)", "value": 0.93, "unit": "L/s", "status": "measured", "source": "doran-uva-thesis", "note": "Bucket test 14.7 gpm; Woodburn 17.1 gpm = 1.08 L/s. Inca-period flow in June 1536 unknown." },
  { "key": "waterworks.princessBlockFace", "label": "Princess Fountain, carved block face width x height", "value": [1.8, 1.4], "unit": "m", "status": "inferred", "source": "commons-stevage-photo", "note": "Estimated from the Stevage photograph scaled by the 1.33 m drop; +-25%. A travel-guide snippet gives a single stone 2.5 x 1.5 m (unverified)." },
  { "key": "waterworks.princessBasinWidth", "label": "Princess Fountain, basin width", "value": 0.9, "unit": "m", "status": "inferred", "source": "commons-stevage-photo", "note": "Photograph estimate, +-25%." },
  { "key": "waterworks.fountainStone", "label": "Fountain stone", "value": "light-grey unaltered biotitic andesite", "unit": "", "status": "sourced", "source": "protzen2014", "note": "Ch. 6: not local; used only for fountains, not buildings." },
  { "key": "waterworks.channelWidthRange", "label": "Feed channel width, fountain complex", "value": [0.07, 0.25], "unit": "m", "status": "measured", "source": "doran-uva-thesis", "note": "Table 4, channels C2-C20 (C10 widest 25 cm; C18 4 cm excluded as a small branch); modern measurement of Inca-cut channels where preserved." },
  { "key": "waterworks.channelDepthRange", "label": "Feed channel depth, fountain complex", "value": [0.07, 0.25], "unit": "m", "status": "measured", "source": "doran-uva-thesis", "note": "Table 4." },
  { "key": "waterworks.channelSlope", "label": "Channel gradient", "value": 0.02, "unit": "m/m", "status": "measured", "source": "doran-uva-thesis", "note": "Typical; range 0.01-0.07 (Table 4); Sollner: 1-2% in canals generally." },
  { "key": "waterworks.platformDrop", "label": "Drop between Lower Misana platforms", "value": 1.0, "unit": "m", "status": "sourced", "source": "doran-uva-thesis", "note": "Doran p. 14, 'approximately one meter', each ending in a basin and buried conduit." },
  { "key": "waterworks.fountainCount", "label": "Fountains at the Inkamisana, Fountain House and Princess complexes", "value": 16, "unit": "count", "status": "sourced", "source": "doran-uva-thesis", "note": "Twelve operable, four unfinished (4B, 4C, 5A, 5B)." },
  { "key": "waterworks.interiorFloorOffset", "label": "Inca ground below present grade in the field north of the Fountain House", "value": -2.4, "unit": "m", "status": "sourced", "source": "doran-uva-thesis", "note": "'approximately 8 feet below the current grade' (flood silt); unsourced in Doran; applies to the field, not necessarily the Baño." },
  { "key": "waterworks.inkamisanaRockCarvings", "label": "Inkamisana carved rock face, location relative to Manyaraki", "value": 150, "unit": "m north", "status": "sourced", "source": "protzen2014", "note": "Epilogue 'Inkamisana'; on the east and north flanks of Cerro Bandolista." },
  { "key": "waterworks.runningInJune", "label": "Fountains running on 11 June 1536", "value": true, "unit": "", "status": "inferred", "source": "doran-uva-thesis", "note": "Dry-season river-fed supply; modern field measurements in June-August; Inca flow rate and route not demonstrated (Sollner)." }
]
```

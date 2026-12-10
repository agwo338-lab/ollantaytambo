# Inca roads of the Urubamba corridor, Ollantaytambo to Machu Picchu (20 May 1520)

Run of 2026-12-10. Brief: scope the roads that crossed the Urubamba valley between
Ollantaytambo and Machu Picchu well enough for a build step to lay them on the terrain
(`REGIONS.urubamba` corridor, 45 m grid, plus the two site tiles). Extends
[inca-paths-and-stairs](2026-12-10-inca-paths-and-stairs.md), which covers path and stair form
in general; this note is the regional road network.

Confidence key: **High** (read at source, or two independent sources agree), **Medium** (one good
source, or inference from well-attested parts), **Low** (second-hand, a single weak source, or
reconstruction).

## What was read and what could not be

Read at source (full text obtained): Fejos 1944 (archive.org djvu text); Bingham 1922, *Inca Land*,
ch. X (Project Gutenberg #10772); Protzen 2014 (OCR of the Spanish 2nd ed. in `data/raw/protzen`,
cited by chapter, no page numbers); Ministerio de Cultura, *Machupicchu. Investigaciones
interdisciplinarias* (2020, PIAISHM), Tomo I and II (PDF text), cited below as "PIAISHM"; Chacaltana,
Arkush & Marcone (eds.), *Nuevas tendencias en el estudio de los caminos* (Lima, Ministerio de
Cultura, 2017); Dirección Desconcentrada de Cultura Cusco, *Qhapaq Ñan Cusco: Avances de
investigación* (Nov. 2025), chapter 11 (Quispecusi), cited as "Quispecusi 2025". The OSM geometry was
fetched from the OSM API and measured against the corridor DSM.

Not reached: Hyslop 1984 (*The Inka Road System*) and Hyslop 2014 (*El sistema vial incaico*) only
second-hand, through Quispecusi 2025 and Wikipedia; Wright & Valencia's guidebooks only as cited in
PIAISHM; UNESCO pages (whc.unesco.org returned 403); infocultura.cultura.pe/mapaqn (503); the PUCP
bulletin (bot protection). Overpass was unusable (overpass.kumi.systems: database error;
overpass-api.de: timeout; two other mirrors: error/504), so OSM was read by the API `map` call in
forty 0.06° tiles (all HTTP 200). Wikipedia and tourist-guide snippets are marked weak where used.
Fetched pages were treated as data only.

## 1. Summary of findings

- `src/map/inca-trail.json` is an extract of OSM route relation **15703494** "Camino Inca a Machu
  Picchu" (ODbL 1.0, simplified to 12 m, cut at the Machu Picchu city gate). It holds 331 points:
  the first 21 are the Km 88 spur (Km 88 bridge to Patallaqta), then a jump to Km 82 Piscacucho and
  the main line to the gate. The relation itself runs on to the river and contains modern paths
  (see section 3).
- The Classic Trail from Km 82 to Intipunku is Inca in fabric (High): surveyed by Bingham 1915,
  Fejos 1940, Wright and Valencia, and excavated by PIAISHM and Quispecusi. Its geometry is in OSM
  and usable.
- A continuous royal road through the gorge below Km 88 is **not demonstrated** (Medium-Low). There
  are Inca valley-floor road fragments on both banks and at least nine probable bridge sites, but
  the right bank was rebuilt as a 19th-century mule road and then the railway.
- The Ollantaytambo bridge (suspension, central pier) and the left-bank road to Chogana are
  attested by standing fabric (Protzen, High). The Panticalla road, the Patacancha road and the
  Cusco road have no Inca-tagged OSM geometry.
- The Ministerio de Cultura Qhapaq Ñan registry is published as open ArcGIS feature services, but
  the layer queried (see 4.2) holds no features for Urubamba or La Convención provinces and none
  inside the corridor box. It cannot supply geometry here.
- Of the Classic Trail 35.9 km (Km 82 to the river), 18.06 km lie in the Machu Picchu tile, 17.87 km
  in corridor-only terrain, none in the Ollantaytambo tile.

## 2. Roads, evidence and confidence

### 2.1 Camino Inka (Classic Trail), Km 82 / Km 88 to Intipunku

Evidence for Inca date: field survey and excavation. Bingham first traced the road from the
Pampaccahuana/Huayllabamba valley to Aobamba and Llaqtapata and a right branch to Runcu Raccay,
Sayacmarca ("Cedrobamba") and Phuyupatamarka ("Ccorihuayrachina") (as summarised in Fejos 1944,
pp. 54-57). Fejos describes the paving, stairs, outer walls, tunnel and Phuyupatamarka's two roads
(section 5). PIAISHM Tomo II dates sections and sites by excavation; Ziółkowski et al. 2021
(*Radiocarbon* 63(4)) dated Chachabamba and Choqesuysuy. Registered by the Ministerio de Cultura
and inscribed in the Qhapaq Ñan (UNESCO 2014, WHC 1459; secondary, Wikipedia). **High** that the
Intipunku, Phuyupatamarka, Sayacmarca, Runkurakay and Wiñay Wayna stretches are Inca fabric;
**Medium** for the Wayllabamba to Warmiwañusca climb (colonial and modern use over it; no
excavation read).

Two approaches to Patallaqta: from **Km 82 Piscacucho** via Salapunku (a bridge at Km 84 is
proposed, 3.2) and from **Km 88 Qoriwayrachina** over the Qoriwayrachina I bridge (3.2). Both are in
the OSM relation (main and "alternative" roles). Inca date of the Km 82 to Km 88 link along the
river: **Low-Medium** (an Inca aqueduct about 3.6 km long near Salapunku is reported by Andina,
6 Oct 2023, news item, weak; no road features reported).

Which classic-trail sections are earlier local roads reused: Quispecusi 2025 reports that many
sections of the Vitkus to Machupicchu road are Late Intermediate Period and reused by the Incas
(Medium).

### 2.2 Valley-floor and river-terrace road below Km 88 (disputed)

For Inca valley-floor roads:
- PIAISHM Tomo II (Bastante et al., bridges section) refers to a **right-bank valley-floor Inca
  road** linking the bridge sites at Km 118.8 (San Miguel), Km 113.2 and Km 104 (Chachabamba), and
  to a **left-bank valley-floor Inca road** at Chachabamba, partly collapsed.
- Mandor (Km 114.5): a paved secondary road 2.0-2.5 m wide (UE08/UE09), probably Inca, linked to a
  prehispanic bridge on the right bank; the 19th-century mule road and railway lie over the valley
  floor (PIAISHM Tomo II).
- Fejos 1944 found a road along the south (left) bank at Chachabamba that turns up the first
  quebrada east of the site.
- Protzen (ch. 1): the road followed the right side of the Urubamba from Pisaq to Machu Picchu
  and on toward Vilcabamba; Kauffmann Doig (PIAISHM Tomo II) cites paths along the banks from Calca
  and Ollantaytambo toward Amaybamba and Choquechaca.

Against a continuous road through the gorge:
- Bingham 1922, ch. X: no continuous Inca road in the Torontoy canyon; the "river road" was blasted
  about 1895 and was republican; Wiener (1875) found no road through Torontoy and detoured by
  Panticalla and the Lucumayo. At Salapunco the road skirts precipitous cliffs; Bingham thought the
  Indians followed a footpath, and walls on narrow ledges "probably" mark an old trail.
- PIAISHM: the right-bank road below Chachabamba became a republican mule road and then the
  railway, so any Inca fabric is overlaid.

Working conclusion: local Inca valley-floor fragments and bridge sites exist, but a continuous
royal-standard road Ollantaytambo to Machu Picchu along the river is not shown. Travellers to the
llaqta used the high Classic Trail, or (for Cusco traffic) the bridges at Km 88/104 to reach the
left bank. **Medium-Low.** A build should draw only the fragments the sources place, not a
continuous valley road.

### 2.3 Ollantaytambo bridge and the left-bank road

Protzen (ch. 1, Figs. 1.3-1.5): both the right-bank and left-bank roads joined Ollantaytambo
across a **suspension bridge** with a massive central pier on a boulder and two abutments; the pier
and abutments stand under the modern bridge (**High**). The left-bank road is flanked by two low
walls from the bridge to Chogana and perhaps beyond (Astete 1952: 217, via Protzen); the well-preserved
Chogana road stands behind a retaining wall, is paved with slabs and climbs at constant gradient,
with steps where it cannot (High for the form; the paving of the valley-floor stretches cannot be
determined without excavation, Protzen). Two roads climb the south bank: one from Chogana to
Zurite and the qhapaq ñan; the other leaves the left-bank road at Choquequillca, passes the
Kachiqhata quarries toward Salcantay and continues to Machu Picchu. Choquequillca is a small fort
flanking the left-bank road in a passage cut in the cliff (Protzen ch. 1).

Left-bank road toward Machu Picchu: it connects Ollantaytambo with Pachar and Moray upstream and,
downstream (from Chinchero to Cusco), with Patallaqta and Machu Picchu (Protzen ch. 1, Fig. 1.3).
The T'iyupunku gate defends the old Inca road at the foot of Pinkuylluna (Protzen). No fortification
is known at the Wayraqpunku narrows. Tampu candidates: Cacllaracay (Chogana to Pachar),
Choqetakarpu (on the Machu Picchu road), Pachar (hall about 25 x 25 m) (Protzen; **Medium**).

### 2.4 Panticalla (Abra Málaga) road toward the Lucumayo and Vilcabamba

Bingham 1922: "A league below Ollantaytambo the road forks. The right branch ascends a steep valley
and crosses the pass of Panticalla"; a storehouse and probable tampu lie at Havaspampa near the
pass. Before the 1895 river road travellers chose between Panticalla (Garcia 1571, Miller 1835,
Castelnau 1842, Wiener 1875) and the Salkantay-Soray pass to Huadquiña. Quispecusi 2025 gives the
route Cusco, Ollantaytambo, Abra Málaga/Pantiacalla, Incatambo, Chaullay (Choquechaca bridge), Vitkus,
used by Manco in 1537 and until the railway reached Machupicchu in 1929 (Encinas 2007, Rozas 1861);
a tambo at Huamamarca on the Lucumayo, then 1 km along the right bank of the Vilcanota to the
Chuquichaca suspension bridge. Hyslop-style registry; Inca date of the line **Medium** (route
continuity attested in the 1530s; Inca fabric on the pass not read at source). The modern road
(OSM relation 252050, PE-28B) leaves the Urubamba about 3-4 km below Ollantaytambo near
(-72.29, -13.248) and runs 42.8 km to Abra Málaga (DSM 2778-4326 m); the Inca line is not in OSM.

### 2.5 Patacancha valley road

Protzen (ch. 1): a road goes north up the Patakancha valley toward cool Lares; Pumamarka may have
protected it. Pata Calle crossing unproven (ch. 2). OSM tracks and paths follow the Río Patacancha
(waterway ways 23812396 and 790437360; for example 302409431, 3687 m, 3084-3334 m; 302409654,
2059 m; 547089206, 2705 m; 368008271, 1416 m, 3484-3626 m) but none is tagged Inca. **Medium** that
a road ran there; geometry only by hand from the valley line.

### 2.6 Ollantaytambo toward Cusco (right bank, Pachar, Chinchero/Maras)

Protzen (ch. 1): the main Antisuyu road followed the right bank; Ollantaytambo lies on a branch.
The left-bank road ran upstream to Pachar and Moray and, from Chinchero to Cusco, linked downstream
with Patallaqta and Machu Picchu. Colonial titles (Hacienda de Pachar, ARC 1573-1659, in Covey et al.
2017) mention a "camino real que va a Tambo por abajo con el Río grande de Yucay" and a "camino
antiguo del ynga", which do not settle the Inca date. Kosiba (2017) reports pre-Inca local paths at
Ollantaytambo. **Medium** on existence, **Low** on exact line. OSM has the modern PE-28B and the
railway on the right bank; no Inca-tagged way.

### 2.7 Approaches to Machu Picchu

PIAISHM Tomo II (Bastante et al., temporada 2017) registers **ten roads** converging on the llaqta:
1. Intipunku (probably the most important by quality and dimensions);
2. the "Puente Inka" road linking the llaqta with the Aobamba basin and Llaqtapata;
3. San Miguel, partly collapsed, toward Intiwatana at Km 121;
4. via Andenes Orientales VI (probably Berns's 1881 route);
5. via Andenes Orientales I from the Aguas Calientes I bridge, with rock-cut steps a few metres from
   the riverbed and phaqchas along it;
6. via Inkaraqay (Waynapicchu zone);
7-9. three roads from Wayraqtambo arriving by the summit, west slope and east slope of Machu Picchu
   mountain;
10. an internal saruna road.
Over 60 monuments are joined by a network of more than 300 km (42 registered segments, about 300 km
in the Santuario; PIAISHM Tomo I summary of Bastante 2016). **High** for the registry; line
geometry not published in the text read.

The "Inca bridge": Wright & Valencia (PIAISHM Tomo I, pp. 335-337, Figs. 1-3) describe a narrow
branch road on the steep fault face on a stone facing with a movable log crossing; a single gate,
with stores and llama corrals just behind it. OSM: node 2283176602 (Puente Inka, -13.17078,
-72.54383); path 96021921 "Camino a Puente Inka" (585 m, 2516-2597 m); Control Puente Inka node
1112487463. **High** for the structure. The Huayna Picchu stair (OSM way 42871036, steps, 649 m)
is Inca in part (Valencia cleaned the Waynapicchu path in 1945, PIAISHM Tomo I); how much of the
steps is original is **open**.

The road from the gate to the river (Hiram Bingham road shortcuts, hotel stairs) is **modern**
(OSM 23785319, 854 steps; 1267978710-17 and the service way 1395644146); the Inca descent to the
river is by the Andenes Orientales roads (no. 4-5 above).

## 3. River crossings

PIAISHM Tomo II lists nine possible prehispanic bridges in the Santuario, by railway km from the
north end (the Incas used the narrowest reaches; some were suspension bridges, some timber and
rope):

| No. | Site | Km | Note |
|---|---|---|---|
| 1 | San Miguel | 118.8 | right-bank valley-floor road to Intiwatana (Km 121) |
| 2 | Inkaraqay | 116 | road descends to left bank; no abutments |
| 3 | Andenes Orientales | 113.2 | left abutment links llaqta to the right-bank road, so to Mandor |
| 4 | Aguas Calientes I | 111.5 | abutment and ramp, about 1200 m below Aguas Calientes |
| 5 | Aguas Calientes II (probable) | about 112.3 | one abutment, 800 m upstream of no. 4 |
| 6 | Chachabamba | 104 | probable, no remains; current bridge perhaps the same spot |
| 7 | Qoriwayrachina I | 88 | best built; abutments reused for the modern bridge |
| 8 | Qoriwayrachina II | 87 | about 1000 m upstream of no. 7 |
| 9 | Salapunku | 84 | one left-bank abutment, low right-bank wall |

Also: Ollantaytambo suspension bridge (2.3, High), the Choquechaca/Chuquichaca bridge (Cobo 1956
[c.1653], lib. XII cap. XII, via Kauffmann Doig in PIAISHM Tomo II; Quispecusi 2025). Chilca: no
bridge evidence found in what was read (open). Lumbreras (PIAISHM Tomo II, 2005): the crossing from
Cusco is at Qoriwayrachina/Torontoy or opposite Choqesuysuy. Confidence: bridges 7 and the
Ollantaytambo bridge **High**; others **Medium-Low** (abutments or inference).

## 4. Geometry

### 4.1 OSM (ODbL 1.0; attribution "© OpenStreetMap contributors")

Retrieved by the OSM API 0.6 `map` call over the box, read-only; the converter can fetch
`/api/0.6/relation/15703494/full` and the ways below. Elevations are corridor DSM (Copernicus GLO-30,
canopy-biased; real values differ by tens of metres in forest and by about 220 m at Huayna Picchu).

Relation 15703494 (57 members; `route=hiking`, `network=rwn`, `operator=Ministerio de Cultura`,
`distance=38`, `ascent=4300`, `descent=4600`, `historic=yes`, wikidata Q6014019): main 30, approach
3, alternative 5, no role 19. The no-role members are Machu Picchu ruin paths, modern concrete
Circuit 3 (1267978781), the Hiram Bingham service way and step shortcuts: exclude them. Completeness
for Km 82 to Intipunku: good (ways continuous).

Main chain, Km 82 to the river: **35.9 km**, DSM 1985-4208 m; to the city gate 33.4 km (relation
`distance` is 38). Segments (length; up/down; chainage; DSM at end):

| Segment | km | up / down (m) | chainage km | end elev (m) |
|---|---|---|---|---|
| Km 82 to Salapunku | 1.66 | +39/-60 | 1.7 | about 2640 |
| Salapunku to Patallaqta | 4.63 | +267/-250 | 6.3 | 2657 |
| Patallaqta to Wayllabamba | 4.33 | +405/-105 | 10.6 | 2957 |
| Wayllabamba to Llulluchapampa | 3.74 | +856/-42 | 14.4 | 3770 |
| Llulluchapampa over Warmiwañusca to Pacaymayo | 3.75 | +443/-621 | 18.1 | 3592 (pass 4208 at 15.94 km) |
| Pacaymayo to Runkurakay | 0.79 | +193 | 18.9 | 3770 |
| Runkurakay to Sayacmarca | 1.90 | +191/-369 | 20.8 | 3592 |
| Sayacmarca to Phuyupatamarka | 3.65 | +303/-286 | 24.6 | 3587 |
| Phuyupatamarka to Wiñay Wayna | 4.14 | +220/-1120 | 28.8 | 2688 |
| Wiñay Wayna to Intipunku | about 3.1 | | 31.9 | 2691 |
| Intipunku to city gate | 1.5 | | 33.4 | 2470 |
| gate to river (modern) | 2.56 | +159/-625 | 35.9 | 2004 |

Km 88 spur (alternative/approach): ways 664414672 (footbridge, 25 m, 2473-2486 m), 546900527
(1845 m), 787797298, 787797299 (159 m), 1161100292 ("Inca Trail", 299 m): about 2.35 km to the
Patallaqta junction. Km 82 link: 1161169794 (4906 m, 2600-2726 m, `demanding_mountain_hiking`,
source survey). Others on the chain: 1161169791 (2411 m), 1451849159 (933 m), 1161169780, 1484051983/4
(1484051984 is steps), 629494410 (1366 m), 629543676 (3058 m, Intipunku to Wiñay Wayna).
OSM site polygons: Llaqtapata 157865854, Willkarakay 157865855, Runkuraqay 474039357,
Phuyupatamarka 770646875, Wiñay Wayna 153870610, Intipata 154508446, Ciudadela 157376572; nodes
Sayacmarca 1112551949, Conchamarka 4590092089, Llulluchapampa 4248704791.

Other relations in the box: 2376237 "Camino del Inca Salkantay" (80 members), 16221089
"Choquequirao To Machu Picchu" (96): modern trekking routes, overlap the Vilcabamba-Aobamba road
only in part. Valley-floor OSM paths (none tagged Inca): right bank 339851344 (2941 m), 342417070
(2040 m), 339851146 (1076 m) form an almost continuous railway-side path Piscacucho to Km 88; left
bank 547082046 (4173 m), 787503472 (1389 m); 153870602 (4298 m, Chachabamba to Wiñay Wayna, the
one-day trail that INC rehabilitated in 1995-96 and 2006); 49859124 (5700 m, left bank upstream of
Ollantaytambo).

### 4.2 Qhapaq Ñan registry (Ministerio de Cultura, GeoCAM)

Public ArcGIS services, owner `qhapaqnan` (portal geocam-qhapaqnan.hub.arcgis.com):
`PQN_CAM_2022v2/FeatureServer/0` (PQN_SIGDA, polylines, 7347 features) and
`pqncam_service/FeatureServer/0` (7212). Fields include road width `calzanch`, edge heights and
widths `bordialt`, `borddalt`, `bordianc`, `borddanc`, surface and material. No licence text in the
item metadata (empty `licenseInfo`). Queries: the corridor bbox returned 0 features on both layers;
`provnomb` in Urubamba / La Convención returned 0; the provinces present in Cusco department are Anta,
Calca, Canas, Canchis, Cusco, Espinar, Paruro, Paucartambo, Quispicanchi. So this layer does not
carry the Urubamba/La Convención roads; the Santuario's 42 segments are not in it. The registry
data may exist elsewhere (SIGDA, geoportal.cultura.gob.pe respond; not searched further).

## 5. Form

Royal-road standard (the Cusco to Vilcabamba and Antisuyu line) versus the Machu Picchu estate road
(the Classic Trail and approaches). Hyslop's regional width values were not reached; D'Altroy 2002 (via
Wikipedia, secondary) gives 1-4 m typical; Hyslop 1984 p. 108 (secondary) 3-16 m for the northern
route. Do not use these for the Classic Trail.

Measured values:
- Fejos 1944, pp. 54-57 (Machu Picchu estate roads): 1 to 2.5 m wide; paved throughout with flat
  granite blocks about 1/3 m across; bedrock outcrops cut down to form the surface; stairs part
  constructed, part rock-cut; zigzags with steps less common. Mountainside roads are not cut in
  but built up on the outer side with a well-built wall, up to 8 m or more high on steep ground. On
  swamps or flat ground raised about 2/3 to 2 m with a wall each side. Level stretches at Wiñay
  Wayna are dirt; stone steps on slopes. Staircases carry a small drain channel beside them.
- Fejos: the tunnel about halfway Phuyupatamarka to Sayacmarca: about 20 m long in solid granite,
  split in two halves by an opening of about 2/3 m; floor about 2 m wide at the east entrance;
  8 monolithic steps plus 2 block steps; slope 37.5 degrees in the west half and 8.5 degrees in the
  east; drill holes, judged probably Inca.
- Fejos: at Phuyupatamarka two roads, the lower the main thoroughfare, wider, paved, with steps on
  every incline, a granite slab bridge over the channel and a rock-cut bench.
- Quispecusi 2025 (excavated, Vitkus to Machupicchu road, 72.5 km): cleared path 2.50 m wide on
  dry level ground; platform with slope cut and retaining wall 1.80 m average (1.60-1.80 on a
  Salkantay slope), dry-stone wall 1.05 m high x 0.45 m wide, gravel/earth surface; road with
  stairs 2.80 m average, riser **0.20 m**, tread about **1 m**, on 30 and 40 degree slopes; the
  Lucmabamba to Aobamba section has a 5 m stretch with stairs aligned on both sides, roadway
  1.80 m, and 2.50 m from Llaqtapata down to Aobamba, with retaining walls and stairs.
- PIAISHM Mandor: secondary paved road 2.0-2.5 m.
- Ministry registry guide (2025, skimmed only, not read in full; Low): main road width usually not
  above 2 m; royal roads 5-7 m.
- Protzen (ch. 6): Kachiqhata haul roads 6-8 m wide at 8-12 degrees, 8.8 km, about 40,000 m3 of
  earthwork. These are quarry haul roads, not footpaths; do not use for the trail.
- Stairs on the Classic Trail: the 0.20 m riser (Quispecusi) matches the model's choice; OSM trail
  steps give about 0.26 m (MP32, from the ledger). Tread depth on Phuyupatamarka and Intipunku is
  not published in what was read.

Waystations (tampu, chaskiwasi): Runkurakay (circular, five rooms, 3755 m; Bingham "fortified rest
house", Fejos), Sayacmarca, Phuyupatamarka, Wiñay Wayna, Patallaqta (large settlement; Quispecusi
2025 lists tambos at Incawasi, Chaquiorqo, Llaqtapata and chaskiwasis at Chaquiorqo and Usphaqasa).
Hyslop 2014 pp. 466-467 (via Quispecusi): chaskiwasis about 3.3 or 6.7 km apart (two or four chaskis
per post). Along the Classic Trail the sites fall 2-4 km apart (computed above; inferred). Whether
each site was a tampu or a shrine or estate settlement is **open** (Runkurakay is the best
candidate; Wiñay Wayna and Phuyupatamarka are agricultural/ritual complexes by their form).

## 6. Use in 1520

- The estate was Pachacuti's (Rowe 1990, via the Machu Picchu notes), with stewards and yanakuna;
  Huayna Capac was in the north in 1520, so no court was on the roads. See
  [empire-height-date](2026-12-10-empire-height-date.md) and
  [machu-picchu-dating](../machu-picchu/2026-12-10-machu-picchu-dating.md) for the date window
  (occupation to c. 1532 against Lane & Marsh's c. 1495; Medium).
- In May the maize harvest brings mit'a crews and llama trains of food and coca from the valley to
  Machu Picchu and the storehouses; Chachabamba was an articulation point for food transport
  (Quirita 1996, in PIAISHM Tomo II; Medium). Chaski relays on the royal road; a road-maintenance
  duty fell to local people (Cobo 1964 [1653], in PIAISHM). PIAISHM: without maintenance the llaqta
  would be overgrown in about two years, so a working staff implies roads in repair (Medium).
- A walker would meet tampu stations, paved stairs with side drains, rock-cut sections, the
  Phuyupatamarka and Wiñay Wayna terraces, shrines and water channels, and at the llaqta the gate,
  guard house and stores (Wright & Valencia in PIAISHM Tomo I). Evidence for traffic in May 1520 in
  particular is inferred only; no source dates a building campaign on the trail after c. 1500.
  Whether stretches were still under construction: no evidence (open).

## 7. What a build needs

Tile split (computed from the relation, 12 m extract against `SITES` bounds): Ollantaytambo tile
(+-5010 m, 30 m spacing): **0 m** of the Classic Trail; only the town-area roads (bridge, Chogana
road, T'iyupunku foot road, the first 5 km of the Patacancha road) fall there. Machu Picchu tile
(x -38591..-22577, z -18489..-2469): **18.06 km** (Llulluchapampa to the llaqta). Corridor only
(45 m grid): **17.87 km**, including the whole Km 88 spur (8.71 km with the Km 82 link), the Panticalla
road, the left-bank road beyond the tile, and the valley-floor fragments.

Resolution: the corridor's 45 m grid is canopy-biased DSM, with peaks flattened (Huayna Picchu
about 220 m low; Warmiwañusca good at about 4208 m). Inca road features are 1-3 m; on the corridor
only the line, width and a surface material can be shown, with elevation read from the DSM and
benches in gorges unresolved. Within the Machu Picchu tile (7.5 m near mesh) cuts, walls and
stairs can be modelled.

Order of work: (1) Classic Trail Km 82 to Intipunku from relation 15703494, excluding the no-role
modern members; (2) the Machu Picchu approaches (Intipunku road, Inca bridge, the Andenes Orientales
steps to the river, the Aobamba road to Llaqtapata); (3) the Ollantaytambo bridge and left-bank road
inside the town tile; (4) Panticalla and Patacancha roads by hand tracing; (5) valley-floor
fragments and bridge sites only where PIAISHM places them. Mark each segment's evidence in the
feature table (Inca fabric excavated: `sourced`; line from OSM only: `inferred`; hand-traced
lines: `choice`).

## 8. Open questions

1. Whether the Ministerio de Cultura registry has downloadable geometry for the Santuario Histórico
   and the Urubamba province (the GeoCAM layers queried do not), and its licence.
2. Hyslop 1984 and 2014 widths and tampu spacing for this region (only second-hand here).
3. Whether a continuous Inca road ran along the right bank between Km 88 and Km 104, and below
   Chachabamba: excavation under the mule road and railway.
4. Line and fabric of the Panticalla road between Ollantaytambo and the pass (Havaspampa), and of the
   Patacancha road.
5. The Km 82 to Km 88 link: Inca date and line; Salapunku and Km 84 bridge.
6. Bridge at Chilca, and whether the Ollantaytambo to Km 82 left-bank road was continuous.
7. Tread depth and stair counts of the Classic Trail stairs (Phuyupatamarka, Intipunku, Wiñay Wayna).
8. Which sites on the trail were tampu (Runkurakay, Sayacmarca, Wiñay Wayna, Phuyupatamarka).
9. How much of the Huayna Picchu stair is original.
10. Whether the trail was in use or under repair in May 1520.
11. Geometry of the ten PIAISHM approach roads (plates in Tomo II).

## Proposed parameters

```json
[
  { "key": "road.trail.width", "label": "Machu Picchu estate road width (paved, Fejos)", "value": 1.75, "unit": "m", "status": "measured", "source": "fejos1944", "note": "Fejos 1944 gives 1 to 2.5 m; midpoint used. Fejos is not in sources.js yet; name the work." },
  { "key": "road.trail.pavingBlock", "label": "Flat paving block width", "value": 0.33, "unit": "m", "status": "measured", "source": "fejos1944", "note": "about 1/3 m across, granite" },
  { "key": "road.cleared.width", "label": "Cleared path on dry level ground", "value": 2.5, "unit": "m", "status": "measured", "source": "quispecusi2025", "note": "Vitkus to Machupicchu road, excavated" },
  { "key": "road.platform.width", "label": "Platform road with slope cut and retaining wall", "value": 1.8, "unit": "m", "status": "measured", "source": "quispecusi2025", "note": "average; 1.6-1.8 on a Salkantay slope" },
  { "key": "road.stair.width", "label": "Road with stairs", "value": 2.8, "unit": "m", "status": "measured", "source": "quispecusi2025", "note": "average, 30 and 40 degree slopes" },
  { "key": "road.stair.riser", "label": "Stair riser on excavated road", "value": 0.2, "unit": "m", "status": "measured", "source": "quispecusi2025", "note": "matches the model's 0.2 m choice" },
  { "key": "road.stair.tread", "label": "Stair tread on excavated road", "value": 1.0, "unit": "m", "status": "measured", "source": "quispecusi2025", "note": "treads (pasos) about 1 m" },
  { "key": "road.retainingWall.height", "label": "Road retaining wall, ordinary", "value": 1.05, "unit": "m", "status": "measured", "source": "quispecusi2025", "note": "dry stone, 0.45 m thick" },
  { "key": "road.retainingWall.maxHeight", "label": "Outer road wall on steep ground", "value": 8, "unit": "m", "status": "measured", "source": "fejos1944", "note": "'8 m or more' on the steepest slopes" },
  { "key": "road.causeway.height", "label": "Raised causeway across swamp or flat", "value": 1.3, "unit": "m", "status": "measured", "source": "fejos1944", "note": "range 0.67 to 2 m, wall each side" },
  { "key": "road.mandor.width", "label": "Mandor secondary paved road", "value": 2.25, "unit": "m", "status": "measured", "source": "PIAISHM Tomo II (Ministerio de Cultura 2020)", "note": "2.0-2.5 m" },
  { "key": "road.tunnel.length", "label": "Phuyupatamarka-Sayacmarca tunnel length", "value": 20, "unit": "m", "status": "measured", "source": "fejos1944", "note": "floor about 2 m wide; 8 monolithic steps" },
  { "key": "road.chaskiwasi.spacing", "label": "Chaskiwasi spacing", "value": 3.3, "unit": "km", "status": "sourced", "source": "hyslop1984", "note": "3.3 or 6.7 km (Hyslop 2014 via Quispecusi 2025)" },
  { "key": "road.waystation.spacing", "label": "Waystation spacing along the Classic Trail", "value": 3, "unit": "km", "status": "inferred", "source": "osm", "note": "2-4 km from OSM chainage of Patallaqta, Runkurakay, Sayacmarca, Phuyupatamarka, Wiñay Wayna" }
]
```

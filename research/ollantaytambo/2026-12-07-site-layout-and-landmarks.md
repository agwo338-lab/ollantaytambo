# Ollantaytambo, June 1536: site layout and landmarks (research notes, 2026-12-07)

## 0. Read this first: limits of this run

- **WebFetch was blocked for every host tried** (en.wikipedia.org, en.m.wikipedia.org, wikidata.org, commons.wikimedia.org, mapcarta.com all failed DNS: "outside the session's allowed network domains"). Only WebSearch worked, and it returns short summaries, not page text. So nothing below was read from a full page, and Protzen (1993) was **not** consulted directly.
- Claims marked **[search]** come from a search-result summary that names the URL. Claims marked **[recollection]** are the researcher's background knowledge with no source checked this run; treat them as hypotheses.
- Only two coordinate sets could be sourced (town centre, Pinkuylluna). All other coordinates are rough placeholders. Do not model from them without checking against DEM hillshade or satellite imagery.
- To finish this properly, allow en.wikipedia.org, commons.wikimedia.org, wikidata.org and mapcarta.com in the session network settings and re-run.

## 1. Landmark coordinates (WGS84)

| Landmark | Lat, Lon | Source / confidence |
|---|---|---|
| Town centre (Plaza de Armas) | -13.25806, -72.26333 (13°15'29"S 72°15'48"W) | Wikipedia Ollantaytambo, https://en.wikipedia.org/wiki/Ollantaytambo [search]. High (it is the scene origin). |
| Pinkuylluna (storehouse hill, N/NE of town) | -13.25611, -72.26111 (Wikipedia, 13°15'22"S 72°15'40"W); other values: -13.25763, -72.262398 (map-data entry), 13°15'27"S 72°15'45"W | https://library.futurelabz.dev/content/wikipedia_en_all_maxi_2026-02/Pinkuylluna, https://www.wikiloc.com/hiking-trails/archaeological-site-pinkuylluna-ollantaytambo-199238156 [search]. Medium: sources differ by ~0.0015 deg (~170 m), likely because the hill is large. The storehouses (qollqa) sit on the slope above the Inca town. |
| Temple Hill (Wall of Six Monoliths, Pumatallis terrace flight) | Not found. Placeholder ~-13.2575, -72.2650, i.e. a few hundred metres WNW/W of the plaza at the base of the hill west of the Patakancha-fed town | [recollection]. Low. Get from imagery: the terrace flight faces the town, the monolith wall is at the top-south ("Temple sector") per https://www.annees-de-pelerinage.com/ollantaytambo-ruins-peru/ [search]. |
| Plaza Mañaraqay / Manyaraki | Not found. Located west of the main town across the Patakancha, in the Araqhama sector, surrounded by adobe/semi-cut-stone buildings (kids.kiddle.co/Ollantaytambo, mirror of Wikipedia) [search]. Placeholder ~-13.2575, -72.2665. | Low. |
| Baño de la Ñusta | Not found. Described as north of Manyaraki, near the foot of the terraces (Wikipedia; travel listing) [search]. Placeholder ~-13.2569, -72.2668. | Low. |
| Inkawatana | Not found. A business listing "Inka Watana" gave -13.255381, -72.26695 but it is a tourism listing, not an archaeological coordinate [search, wanderboat.ai]. | Low. Treat as a hint only. |
| Inkapintay | Not found. Recollection: on the slope across the Urubamba, southeast of the town on the south/west side of the valley. | Very low. |
| Kachiqhata quarries | Not found. Protzen (1985, JSAH "Inca Quarrying and Stonecutting"): across the Urubamba, about 4 km (some sources 5-6 km by trail) southwest of the town, 700-900 m above the valley floor; ramps and large retaining walls against rockfall [search: https://stonewalls.ch/system/files/2025-04/1983%20Inca%20Quarrying%20and%20Stonecutting%20by%20Jean-Pierre%20Protzen.pdf]. | Distance/elevation medium; location low. The PDF itself is fetchable from other hosts if allowed and should contain a map. |
| Qosqo Ayllu (Inca town grid) | Centred on / around the town centre above. Extent not found. | See section 3. |
| Choqana, Inca bridge site | Nothing found. | Unknown. Bridge crossing probably near the Urubamba at the town's downstream/south edge; unverified. |

Rivers: Ollantaytambo lies on the Patakancha, near where it joins the Urubamba (locally also Willkanuta/Vilcanota) [search: https://en.wikipedia.org/wiki/Ollantaytambo]. Pinkuylluna lies between the Patakancha and the Willkanuta [search, futurelabz Wikipedia mirror above].

River canalisation: A 2024 Antiquity paper says the Inka built extensive retaining walls that guided the Urubamba and Patacancha rivers, with walled fields and terraces along the valley, and that the estate's core (palace and temple complex) is at the Patacancha-Urubamba confluence, citing Protzen 1992. A 15 km canal served the Pukaraqhay reservoir (defunct). Source: https://www.cambridge.org/core/journals/antiquity/article/structural-transformation-of-ollantaytambos-inka-ecology-under-spanish-rule/2C16EA948CFE43A89AF6679CE0F4C5ED [search]. Confidence medium. Exact line of the canalised channels not found.

## 2. State of the site in 1536

- Royal estate attributed to Pachacuti [search, Wikipedia; exact dates not confirmed]. Medium.
- **Unfinished at abandonment**: unfinished structures and many stone blocks litter the site, showing construction was ongoing when it was abandoned (Wikipedia summary) [search]. Temple Hill's Sun Temple is described as uncompleted; some blocks seem to have been removed from finished walls, suggesting remodelling. High that parts were unfinished.
- **Why construction stopped (positions)**: Protzen lists, without choosing, (a) a rebellion of the Qolla workers, (b) the Waskhar-Ataw Wallpa civil war, (c) the Spanish invasion; Wikipedia says the cause is unknown and adds Manco Inca's retreat to Vilcabamba [search: https://go.gale.com/ps/i.do?asid=89e84616&id=GALE%7CA15621311, https://en.wikipedia.org/wiki/Ollantaytambo]. Popular sites (satyori.com, historicalchristian.faith) assert specific causes; low reliability. A reasonable model position: work stopped somewhere in 1532-1537 with no certain date; "tired stones" along the ramp were left where hauling ceased [recollection of Protzen; term not confirmed in search].
- **Manco's fortifications and the battle**: Manco Inca held Ollantaytambo's terraces against Hernando Pizarro's column. The battle is dated January 1537 by most sources (some say 1536) [search: https://en.wikipedia.org/wiki/Battle_of_Ollantaytambo, https://military-history.fandom.com/wiki/Battle_of_Ollantaytambo]. Defenders held the terraces; Pedro Pizarro's chronicle mentions a walled gate as the only passage (one summary says eleven terraces rather than the "seventeen" often cited) [search]. The plain was flooded by diverting water; the traditional story blames the Patakancha, but Protzen's hypothesis is that it was the Urubamba [search, same sources]. Medium. Specific wall additions by Manco (e.g. at the Temple Hill gate, the Pinkuylluna defensive walls, wall at Choqana) are **not confirmed** here; [recollection] they are usually attributed to the 1536-37 rebellion, and likely date from mid-1536 to January 1537. Low.
- **Manco's location**: The siege of Cusco ran from about 6 May 1536 to early March 1537 [search: https://en.wikipedia.org/wiki/Siege_of_Cusco]. One summary says Pizarro's attack targeted Manco's headquarters "now at Ollantaytambo"; another says he retreated to Ollantaytambo in 1537. A search summary reported that one source places Manco at Calca (after rebelling in 1534 per that source, which looks wrong). The Calca question is **unresolved**. [recollection] Hemming (The Conquest of the Incas, 1970) has Manco directing the siege from Calca, then moving to Ollantaytambo after the failed assault on Cusco (about mid-1536 onward); this is the standard account but unverified this run. For a 11 June 1536 scene: Manco's army was besieging Cusco, so Ollantaytambo should be lightly garrisoned or in transition; confidence low.

## 3. Town-plan facts

- Orthogonal grid, four long streets crossed by seven parallel streets [search: https://kids.kiddle.co/Ollantaytambo, mirroring Wikipedia]. Medium.
- Blocks in the southern half all follow one design: each block has two kanchas; each kancha is a walled compound with four one-room buildings around a central courtyard. The northern half is more varied and poorly preserved [same source]. Medium-high.
- Large central plaza possibly up to four blocks big, open to the east, enclosed on other sides by halls and blocks [same source]. Low-medium.
- Water channels run along street centres or edges; some streets still carry water (cuscoperu.com, tourist-level) [search]. Medium.
- **Not found** (search gave no figures): block dimensions, street widths. Guess in the brief (40 x 90 m block, ~4 m street) is unconfirmed. Protzen 1993 and Gasparini and Margolies, Inca Architecture (1980), are the places to check.
- Materials: Araqhama/Mañaraki buildings in adobe and semi-cut stone [search]; fine pink rhyolite ashlar on the Temple Hill [search]. Town buildings fieldstone with adobe upper courses and thatch roofs, trapezoidal doors and niches are standard Inca practice [recollection]. Medium-low.
- Terraces: Pumatallis; visitor reports cite 16-17 terraces and ~260 steps (low reliability; tripadvisor). Monolith wall: six slabs up to ~4 m tall (low reliability, tourist/megalith sites).
- Callejón sunken terraces ~700 x 60 m [search, kiddle/Wikipedia]. Low-medium.

## 4. Modern features to remove from the DEM

No source consulted. [recollection]: the Cusco-Machu Picchu railway runs along the Urubamba past the town (station at the town's south/east edge); the highway and bridge to Urubamba/Cusco; modern town expansion beyond the Inca grid, plaza buildings; river re-channelisation and flood walls along the Urubamba; terraces reused as farmland. All low confidence; confirm with imagery. Note GLO-30 is a surface model, so buildings and tree canopy are included.

## 5. Open questions

1. Actual coordinates for Temple Hill, Mañaraki, Baño de la Ñusta, Inkawatana, Inkapintay, Kachiqhata, Choqana, bridge: need Wikipedia/Wikidata/Commons or Protzen's maps.
2. Block and street dimensions of the Qosqo Ayllu grid.
3. Where Manco was in June 1536 (Calca vs Ollantaytambo): check Hemming, Pedro Pizarro, Titu Cusi Yupanqui.
4. Which defensive walls are Manco-era and their dates.
5. Cause and date of work stoppage (see section 2).
6. Which river was diverted for the 1537 flooding.

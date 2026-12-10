# Landscape, vegetation and sky at Ollantaytambo, June 1536 vs today (research notes, 2026-12-07)

Purpose: guidance for editing the GLO-30 terrain (a DSM) and for colouring/skying the scene. Scene origin 13.2581 S, 72.2633 W; model is a 10 km square (half-width 5 km).

## 0. Limits of this run and conventions

- WebFetch worked for en.wikipedia.org and cambridge.org (first ~100k characters) and frontiersin.org; many other pages came back only as search summaries. Protzen 1993, the INGEMMET hazard reports and the glacier inventories were **not read in full**.
- Tags: **[fetched]** = read on the cited page this run; **[search]** = from a search-result summary naming the URL; **[recollection]** = background knowledge, no source checked. Confidence: H / M / L.
- No source gave map coordinates for modern features other than what is stated. Locate everything in the DEM by inspection (hillshade of the 30 m grid, plus imagery) before editing.
- Bearings and distances below are my own computation from sourced coordinates using the scene's equirectangular approximation (flat-earth, adequate at this scale).

## 1. Modern features to remove or flatten

| Feature | What is known | Source / confidence |
|---|---|---|
| Urubamba valley floor, town, plaza | Town elevation 2,792 m; pop. 3,050 (2017). Main settlement on the left bank of the Patakancha, 'Araqhama on the right. Plaza ringed by colonial and republican buildings. | https://en.wikipedia.org/wiki/Ollantaytambo [fetched]. H |
| Railway (Cusco - Machu Picchu line) | Follows the Urubamba from Ollantaytambo downstream to Aguas Calientes; Ollantaytambo is the junction station. Construction of the Cusco-Santa Ana line began 1901 [search, tour-operator pages, weak]. Location of the station and alignment on the DEM not sourced. Railway bridges on the Urubamba downstream were buried by the 12 Oct 2005 Runtumayo debris flow [search]. | https://www.perurail.com/destinations/ollantaytambo/ [search]; Spanish search summary of INGEMMET material (see section 1.2). Alignment: [recollection] a narrow embankment on the river's right (north-east) bank, entering the town's south-east side; L. Treat the exact station position as unknown. |
| Roads | Three road routes from Cusco serve the town, including via Chinchero, Pisac and Anta; the Anta route is often blocked by landslides in the rainy season. | https://www.perurail.com/blog-en/history-of-the-town-of-ollantaytambo/ [fetched]. M. Highway and bridge positions not sourced [recollection: Cusco-Urubamba road along the north/right bank; bridge(s) near the town; L]. |
| Modern town expansion | Not mapped in any source. Recollection: fills the Patakancha fan and spreads east along the road; L. In the DEM it appears as roof-height bumps; flatten to a smooth fan surface. |
| Terraces still farmed | The Inca terraces (Callejon terraces ~700 x 60 m, Pumatallis) survive; the 30 m grid does not resolve them. Callejon terraces extend down to the Urubamba. | https://en.wikipedia.org/wiki/Ollantaytambo [fetched]. M |
| Tree canopy | Eucalyptus and willow/poplar lines in the DSM; see section 3. | M |

### 1.1 River channels and flood defences

- Inca retaining walls, kilometres long, protected fields and "channelled the Urubamba and Patacancha rivers" (Antiquity article, fetched): https://www.cambridge.org/core/journals/antiquity/article/structural-transformation-of-ollantaytambos-inka-ecology-under-spanish-rule/2C16EA948CFE43A89AF6679CE0F4C5ED [fetched]. H that the walls existed; their exact lines not given.
- Modern flood defences (gabions, embankments) on the Urubamba and Patakancha: not sourced. The 2016 thesis cited in 1.2 modelled the Patacancha through the urban and archaeological reach of Ollantaytambo, implying a channelled urban stream [search]. [recollection] the Patakancha is now stone-lined through the town (the Inca channel is largely preserved, though modern); L.
- The Patakancha joins the Urubamba at the palace complex (Antiquity article, fetched). Modern course through the town: left-bank main settlement, 'Araqhama on the right bank (Wikipedia, fetched). Whether the confluence has moved since 1536 is not sourced.

### 1.2 Hazards: debris flows and floods

- INGEMMET/CENEPRED hazard work modelled Patakancha debris flows for Ollantaytambo with peak discharges of 850 m3/s (100-year) and 450 m3/s (50-year) [search; https://sigrid.cenepred.gob.pe/sigridv3/documento/363/descargar and https://app.ingemmet.gob.pe/biblioteca/pdf/TE0083.pdf]. A 2016 thesis modelled the quebrada Patacancha with HEC-RAS and IBER (same search). M. These imply an alluvial fan at the Patakancha mouth shaped by repeated flows, but no dated historical event was found.
- 12 Oct 2005: debris flow in the quebrada Runtumayo (Ollantaytambo district) partly dammed the Vilcanota/Urubamba and buried railway bridges [search, same results]. Runtumayo is on the Machu Picchu side, i.e. downstream and (probably) outside the square; location not verified. M.
- INGEMMET/CENEPRED: Urubamba and Ollantaytambo sit on the right bank of the Vilcanota at the mouths of the Chicon, Pumahuanca (Urubamba) and Patacancha (Ollantaytambo) quebradas; Urubamba town is built on aluvial fans [search]. M. Modelling implication: the town stands on a fan, not an Inca-era flat; a 1536 fan would be similar in form but lower where modern fill/embankments sit (L).
- No inventory of landslides since 1536 inside the square was found. Open question.

### 1.3 Hydro and irrigation works

- Inca canals: a defunct 15 km canal (Pukaraqhay) fed the Pukaraqhay reservoir; the Inca built extended canal networks, and the Markaqocha wetland core lies up the Patacancha valley (Antiquity article, fetched). Prehispanic canals on the left bank of the Patacancha are the subject of a UNSAAC thesis (https://repositorio.unsaac.edu.pe/bitstream/handle/20.500.12918/10625/253T20242132_TC.pdf) [search, title only].
- Modern hydro plants: not investigated. [recollection] the Machu Picchu hydro plant intake is downstream near Aguas Calientes, outside the square; L.

## 2. Inca-era rivers

- Urubamba (Vilcanota/Willkanuta): walls along the river controlled its course (see 1.1). In 1537 the plain was flooded by diverting water; the traditional story blames the Patakancha, Protzen's hypothesis is the Urubamba (see 2026-12-07-site-layout-and-landmarks.md, section 2). Hence the Inca flood-control works were able to divert flow at will; terrain should show a deliberately controlled, near-straight channel hugging the south-west side of the valley floor (M by logic; no map). [recollection]
- Width and colour in June: not sourced. [recollection] At low water the Urubamba at Ollantaytambo is a braided or single gravel-bed stream roughly 20-40 m wide, shallow, clear-ish to pale grey-green/brown with suspended sediment; the colour darkens to brown in the wet season. L. Use pale grey-green water with cobble banks. The DEM has water-surface elevation only (SRTM/GLO-30 water is flattened), so no bathymetry is available.
- Patakancha: Inca-built channel through town carries water along street axes (see layout notes). Upstream, fields reached far up the valley (Antiquity article, fetched). Natural flow in June: a small stream, a few metres wide, clear. L (recollection).

## 3. Vegetation, 1536 vs today

### 3.1 Introduced taxa absent in 1536

- Eucalyptus globulus: introduced from Australia in the 1860s according to one source (https://surp.calpoly.edu/?p=9405 [search]; Luzar, ethnobotanyjournal.org/index.php/era/article/download/121/107/438 [search]); widely planted from the 1960s and especially after the 1969-70s agrarian reform (https://scholarspace.manoa.hawaii.edu/items/826d2b3f-f718-405f-9747-34a5dbc67481 [search]). M. Cusco is now the department with the most plantations (https://es.mongabay.com/2022/02/eucalipto-una-especie-exotica-que-causa-controversia-en-peru/ [search]). Remove all eucalyptus canopy from the DSM and replace with open ground, native scrub, or crops.
- Wheat, barley, broad beans, alfalfa, fruit trees, oxen/plough, sheep, cattle, horses, donkeys, pigs: Old World introductions. The Antiquity article (fetched) notes introduced livestock grazing on terraces and wheat adoption after Spanish rule. H. Visual effect: no flocks of sheep on the slopes; llamas/alpacas instead (recollection). Also absent: Pinus radiata and Cupressus macrocarpa plantations, Cortaderia, Spanish broom (Spartium), and prickly-pear/agave as hedges, though Opuntia and Agave are American natives and were present. [recollection] L for each.
- Willows/poplars along watercourses are mostly European introductions (Salix babylonica, Populus) [recollection]; native Salix humboldtiana may line rivers (L).

### 3.2 Native tree and shrub cover

- Polylepis (queñua): the species Polylepis sacra is named for the Sacred Valley, where it is well distributed, at ~3,300-4,600 m in relatively dry valleys (https://publication.plazi.org/GgServer/html/83766B617154295B5441BE256E13D606 [search]). Genus generally 3,500-5,000 m, forming woodlands above normal treeline, thick fire-resistant bark, now depleted by firewood, pasture and seedling grazing, surviving on inaccessible slopes (https://en.wikipedia.org/wiki/Polylepis [fetched]). In Inca times Polylepis woodlands were strictly protected and Buddleja extensively used (Ecoan report, https://bioone.org/journals/mountain-research-and-development/volume-25/issue-3/0276-4741(2005)025[0287:MOBALU]2.0.CO;2/Management-of-Biodiversity-and-Land-Use-in-Southern-Peru/10.1659/0276-4741(2005)025[0287:MOBALU]2.0.CO;2.full [search]). M. So in 1536 expect more, continuous Polylepis patches in side-quebradas above ~3,400 m than today's relict stands.
- Alnus acuminata (aliso): named among the representative species of Sacred Valley relict forest (Q'EUNA journal, https://revistas.unsaac.edu.pe/index.php/RQ/article/download/459/474 [search]); ecology [recollection]: along streams and moist quebradas ~2,500-3,500 m. M-L.
- Schinus molle (molle): native range from the Peruvian Andes to southern Brazil; the Incas made a drink and syrup from the fruit and used leaf oil in mummification; evergreen, drought-tolerant, aromatic (https://en.wikipedia.org/wiki/Schinus_molle [fetched]). Present in 1536, on the dry valley floor and lower slopes; evergreen grey-green with pinkish fruit. H for presence.
- Buddleja (kiswar/q'euna, e.g. B. coriacea, B. incana), Escallonia (chachacomo), Gynoxys, Kageneckia, Tecoma (tecomas along the Urubamba): [recollection] typical Cusco inter-Andean tree genera. Only Buddleja coriacea is named in a Sacred Valley source (pollen study, found in search; mention only). L-M. Kiswar was planted around Inca towns (Ecoan report above, via search; "used extensively") M-L.
- Slope cover on dry-facing slopes: [recollection] thorny/xeric scrub (Mimosa, Acacia macracantha, Dodonaea viscosa, Colletia, cacti Echinopsis/Trichocereus, Agave, Opuntia) on the lower valley sides, grassland (Stipa ichu, Festuca) above. L. Valley floor of Ollantaytambo at 2,800 m is a rain-shadow, quite dry in the inter-Andean sense.
- Upper treeline: nominally ~3,800-4,200 m with Polylepis patches up to 4,600 m (Plazi above; Wikipedia Polylepis, fetched). Anthropogenic burning has lowered it; 1536 treeline would be locally higher than today's, but the Inca also cleared and grazed (camelids). L-M. Above ~4,000 m: puna grassland (ichu bunchgrass), bofedales (wet cushion mires) in hollows such as the Markaqocha wetland core up the Patacancha valley (Antiquity article, fetched).
- Antiquity pollen record: regional tree cover did not drop sharply across the Inca-to-colonial sequence; ruderal Asteraceae and Tilesia increased after the Spanish, suggesting eroded soils or pasture [fetched]. M. Supports "native cover similar in the Inca period; more terrace stability".

### 3.3 June colouring

- Dry season runs May-September; June is among the driest months (weather-and-climate.com/ollantaytambo-cusco-pe-June-averages and travel climate summaries [search]; see section 6). [recollection] grasses cure to straw-gold/tan, shrub scrub goes olive-grey, evergreens (molle, Polylepis, Escallonia) stay dark/blue-green, alders may be partly bare or yellowing; irrigated valley floor stays green where watered. L-M. Slopes above the terraces are brown-ochre against dark rhyolite/schist rock outcrops; bare red-brown terrace soil where harvested.

## 4. Agriculture in June

- Inca agricultural calendar: maize harvested at physiological maturity in May-June; new cycle starts in August with ploughing and early planting of maize and potatoes (https://www.tierrasvivas.com/en/the-inca-ceremonial-and-agriculture-calendar [search]). Modern highland potato harvest March-May, peak April; chuño freezing in July-August (peruforless / travel sources in search). M-L: all general, none Ollantaytambo-specific.
- So on 11 June 1536: [inference] maize harvest at ~2,800 m ending or just ended on the valley floor and low terraces; cut stalks stacked or stubble standing, cobs drying on roofs, in kanchas and on the ground; potato harvest at 3,300-4,000 m (Patakancha valley, upper terraces) largely done, chuño-making about to start as frosts get hard; fallow/bare brown fields. L-M. Maize at this low altitude can be harvested slightly earlier than at Cusco (3,400 m); I could not verify.
- Maize needed significant irrigation and drainage investment (Antiquity article, fetched) so valley-floor fields were canal-fed and walled; the valley fields around Ollantaytambo were royal maize lands [recollection; widely stated, e.g. tourism sources call it "the most important corn production" area]. The Smithsonian NK360 pages on Inca agriculture and water (https://americanindian.si.edu/nk360/inka-water/agricultural/agricultural [search, not opened]) are a lead.
- After 1536: oxen and ploughs favoured broad flat valley-floor fields (Antiquity article, fetched); wheat displaced maize in places. So the flat floor was less intensively ploughed before 1536 than later, but terrace edges were crisp and walled.
- Irrigation channels: Inca canals along terrace heads and field edges, fed from the Patakancha (see sections 1.3, layout notes).

## 5. Snow and glaciers

Coordinates sourced; distance and bearing computed from the scene origin.

| Peak | Coordinates | Height | Distance, bearing (from town) | Within 10 km square? |
|---|---|---|---|---|
| Veronica (Wakay Willka) | 13.16417 S, 72.32583 W (https://en.wikipedia.org/wiki/Veronica_(mountain) [fetched]) | 5,893 m (Wikipedia; also Frontiers 2022 [fetched]) | ~12.4 km, ~327 deg (NNW-NW), elevation angle ~14 deg above a 2,850 m viewpoint | No (~7 km beyond the edge); needs a distant backdrop |
| Salkantay | 13.3336 S, 72.5444 W (https://en.wikipedia.org/wiki/Salkantay [fetched]) | 6,271 m (other sources 6,264 m; GPS 6,279 m) | ~31.6 km, ~255 deg (WSW) | No. Whether it is visible past nearer ridges is not verified |
| Chicon | 13.23667 S, 72.05611 W (https://en.wikipedia.org/wiki/Nevado_Chicón [fetched]) | 5,530 m | ~22.6 km, ~84 deg (E) | No; beyond the Urubamba/Vilcanota reach, bearing east |

- Veronica is "to the NW of Ollantaytambo" per Wikipedia; incatrailmachu.com says it is visible from the Sacred Valley route to Machu Picchu [search]. In the DEM it lies outside the square, so the nearest ridges on the NNW skyline within the 10 km square (4,000-4,800 m) rise only a few km away and will hide the lower flanks; only the upper ~1,000+ m of Veronica show above them (L, depends on ridge profile; check with a line-of-sight test in the DEM). Tallest model-edge elevation is 4,814 m.
- Which peaks are actually visible from the town centre requires a viewshed test on a larger DEM (GLO-30 tiles S13 W073 and S14 W072/W073). Open.
- Glacier extent: Cordillera Urubamba glaciers shrank 66.9 -> 24.2 km2 (-64%) 1975-2020; Vilcabamba 226.1 -> 98.9 km2 (-56%); Vilcanota 540.6 -> 246.8 km2 (-54.3%) (Frontiers in Earth Science 2022, https://www.frontiersin.org/articles/10.3389/feart.2022.863933 [fetched]). H. Veronica's own area was not given.
- Little Ice Age (LIA): the Frontiers paper gives no LIA extent for these ranges [fetched]. Vilcabamba (13 deg 20'S) 10Be dating shows an early Holocene advance and a smaller late-LIA advance; progress-report abstract gives an inner moraine of AD 1810 +/- 20 in the Rio Blanco valley (https://ui.adsabs.harvard.edu/abs/2009AGUFMPP53A..05L/abstract [search]); a 2011 regional abstract places the LIA maximum early in the LIA with retreat dominating the 18th-19th centuries, and unweathered terminal moraines several hundred metres beyond modern ice (https://ui.adsabs.harvard.edu/abs/2011AGUFMPP34A..07B/abstract [search]). M-L. Conclusion: 1536 ice was at or near LIA maximum, so more extensive than the 1975 area by a wide margin and than today's by perhaps 3x or more (inference from -64% since 1975 plus pre-1975 loss; L). Colour the upper flanks of Veronica, Salkantay and Chicon as largely white with ice tongues reaching several hundred metres lower than today. Snowline in June (dry-season) in the Cusco region ~5,000-5,200 m [recollection; L].

## 6. June weather and sky

- Climate summaries disagree: highs 13-21 C (most about 18-21 C at the valley floor), lows -1 to 2 C, rainfall 4-41 mm for the month, ~8 h/day sunshine (~203 h/month), humidity ~77% falling to July, high UV (weather-and-climate.com, nomadseason.com, tripbase.com [search; low-quality aggregators]). Direction: clear, dry, sunny, cold nights, frost possible. M for direction, L for numbers.
- Cloud: [recollection] mostly clear in June; occasional thin cirrus, small cumulus over ridges in afternoon; early-morning valley mist possible along the river. At 09:00 local solar time on 11 June, sun elevation is low-moderate and the valley's east side casts shade (see 2026-12-07-anchor-date-and-sun.md).
- Haze: [recollection] dry-season smoke from grass burning (quemas) on slopes in the Andes raises haze from about July-September, less in June; typical visibility is >50 km, very clean at 2,800 m with deep blue zenith. L. In 1536 there would be no vehicle/town pollution; hearth smoke from Ollantaytambo itself and cooking fires could form a thin low haze at 09:00, with cold-air pooling. Suggest a low fog density and a pale blue-grey horizon band, with a saturated deep-blue zenith. These are art-direction guesses, not data.

## 7. Open questions

1. Positions of the modern railway, station, road, bridges, flood walls in the DEM (inspect hillshade; get OSM/imagery).
2. Where the Inca river-wall lines ran; whether Urubamba/Patakancha courses and the confluence have shifted since 1536 (Protzen 1993, Gasparini and Margolies 1980, Hunter dissertation at https://knowledge.uchicago.edu/record/3463/files/Hunter_uchicago_0330D_15932.pdf [found, not opened]).
3. Dated debris-flow/landslide record for the Patakancha fan and other quebradas in the square (INGEMMET, Carreno Collatupa on P'isaq/Ollantaytambo hazards).
4. Historical date and extent of eucalyptus introduction in the Cusco valleys (the 1860s date is single-sourced).
5. Veronica's glacier extent c.1536 and visibility from town (viewshed test; LIA moraine mapping of the Urubamba range).
6. Ollantaytambo-specific harvest dates for maize and potatoes in June; actual 1536 field state (ethnohistory: Cieza de Leon, Guaman Poma, Garcilaso).
7. Dry-season haze and burning calendars for the Sacred Valley; reliable June climate normals (SENAMHI station data).
8. Native vegetation zonation by altitude from a Sacred Valley vegetation study (e.g. relict forests, Polylepis sacra monograph in PhytoKeys 2022).

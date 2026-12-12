# Machu Picchu: the cloud forest and its edge (vegetation run)

Run of 2026-12-12, answering MP25, MP26, MP28, MP36 (and SL10) from
`research/OPEN-QUESTIONS.md`. Follows `2026-12-10-build-scope.md` (§3.4, §5.6)
and `../empire/2026-12-10-urubamba-slopes-surface.md` (its Machu Picchu forest
paragraph, which this file extends, does not replace).

Confidence marks: **H** read at source and stated there; **M** read at source
but a proxy (another site, another variable) or a secondary report; **L**
search summary only, or unsourced recollection. "[read]" means I extracted the
text of the document myself in this run. Fetched pages and PDFs were treated as
data.

## Summary for the model

1. There is **no pollen, charcoal or phytolith core from Machu Picchu or the
   Sanctuary** that I could find. The nearest Inca-period record is
   Marcacocha (3,355 m, about 12 km north of Ollantaytambo, a different
   catchment and a dry-valley setting). What grew round the llaqta in 1520 has
   to be inferred from the Inca terrace record, from Bingham's 1911 account of a
   forest that had retaken the ruins in about 370 years, and from the modern
   forest's own structure (plots that the authors describe as young). 
2. **Inferred 1520 picture (M/L):** a cleared and terraced ring round the
   llaqta (the core 11.5 ha site plus agricultural terraces below and to the
   east); the terrace complexes of the Inca Trail (Intipata, Wiñaywayna,
   Phuyupatamarka, Choqesuysuy, Chachabamba, Intipunku, Sayaqmarka, Runkurakay)
   likewise cleared and in use; and between them and above, closed evergreen
   forest on the steep ground. Not open pasture: the pajonal is a product of
   fire and grazing above about 3,100 m.
3. **Forest structure to model at the llaqta (2,400-2,600 m):** evergreen,
   15-25 m canopy (Plan Maestro system for 1,900-2,900 m), stem density about
   680 per ha for trees of 10 cm and over, tree ferns, dense understory,
   epiphytes on every limb, bamboo (Chusquea) in gaps and cleared margins.
4. **DEM bias:** GLO-30 stands at the top of this canopy, so the ground lies
   roughly 12-20 m below the DEM under closed forest (earlier estimate stands;
   now with a mechanism and a lidar comparison, §4). No ground model has been
   published; the Fletcher lidar is not released and penetrated only partly.

## 1. What grew on the slopes round the llaqta in the 1520s (MP25)

### Evidence

| Claim | Source | Conf. |
|---|---|---|
| No lake, bog or terrace pollen core from Machu Picchu was found. Searches of the Sanctuary literature turn up only Cummings' 1999 "Exploratory pollen analysis on terraces at Machu Picchu" (a tDAR record; the file could not be opened here, 403) and no published core. | tDAR record 378414 (title only); web search | L (absence from a search, not proof) |
| The regional Inca-period record is Marcacocha: alder (*Alnus*) pollen rises from about AD 1100 and stays high to the Conquest, macrocharcoal is low to moderate during the Inca century, and sediment input falls after terrace building (about AD 1170). The authors read it as managed agroforestry and stable slopes on a terraced catchment. This is a high-Andean valley at 3,355 m, not cloud forest. | Chepstow-Lusty et al. 2009, *Climate of the Past* 5: 375-388, https://cp.copernicus.org/articles/5/375/2009/cp-5-375-2009.pdf [read, text searched] | H for Marcacocha, M as a proxy |
| Northern-Peruvian cloud-forest cores (Laguna de los Cóndores, Chachapoyas) show forest cleared and maize grown in dry spells, with forest regrowth in wet spells and a renewed clearing AD 1000-1200. A proxy for how cloud forest answered Late Intermediate Period farmers; not for Machu Picchu. | Search summary of Nature Ecology & Evolution 2019 (https://www.nature.com/articles/s41559-019-1056-2) | L (not read) |
| Bingham saw the ridge in July 1911: the Indian farmers had "chopped down and burned over" "a forest of large trees" to clear Inca terraces ("each two hundred yards long and ten feet high", about 180 m by 3 m), and beyond them the houses stood "in the dense shadow, hiding in bamboo thickets and tangled vines", "covered with trees and moss". "Some walls were actually supporting trees ten and twelve inches in diameter" (about 25-30 cm). So after about 370 years of abandonment the forest on the terraces had trees to about 30 cm trunk diameter on the walls and bamboo thickets between. | Bingham, *Inca Land* (1922), Project Gutenberg #10772, chapter on Machu Picchu [read, text searched] | H as testimony of 1911; M for 1520 |
| The terraces were on a scale that implies the slope was cleared: lidar covers 5,000 ha (50 km²) from a helicopter and shows terrace systems in 20 groups in the survey area: the llaqta (groups P-T), Intipunku (A, B), Intipata (C-E), Choqesuysuy (F, G), Chachabamba (H), Wiñaywayna (Y), Phuyupatamarka (J-L), Sayaqmarka (M, N), Runkurakay (O). Terraces are "the most extensive cultural feature" of the landscape. | Fletcher, Hofer & Mudbidri, "Avances preliminares de la investigación con lidar en Machupicchu", in *Machupicchu: Historia, sacralidad e identidad* (Ministerio de Cultura, Cusco, 2021), pp. 383-392, https://www.machupicchu.gob.pe/wp-content/uploads/2022/02/13-Art.-Avances-preliminares-de-la-investigación-con-lidar-en-Machupicchu.pdf [read] | H |
| The PIAISHM zone I-III terraces, the OSM walls and Wright & Valencia's 4.9 ha of field tread bound the cleared ground near the llaqta; none gives a clearance limit in the forest. | Earlier notes (build-scope, stage1-audit) | M |
| The Sanctuary's Plan Maestro states that the forest system of 1,200-2,100 m (basimontane, *Juglans*) "has been destroyed and replaced totally or partly" by secondary forest and crops, and that the pajonal at 3,100-3,900 m is "secondary vegetation of mainly anthropic origin" from deforestation, cultivation, fire and stock. | Plan Maestro SHM, diagnosis (SERNANP / Ministerio de Cultura), Cuadro 2 and ecological-system descriptions, https://www.machupicchu.gob.pe/wp-content/uploads/2024/05/1-11-DIAGNOSTICO-Y-ANEXOS-PLAN-MAESTRO-DEL-SHM.pdf [read] | H as a statement of the managers; M as history |
| The two RAINFOR plots at Wiñaywayna: the authors read the 2,653 m plot's imbalance of mortality and recruitment as a young forest "that at some time has suffered human intervention"; no age is given. | Alfaro et al. 2018, *Arnaldoa* 25(2): 631-652, http://doi.org/10.22497/arnaldoa.252.25217 [read] | M |

### Reading for 1520 (inference)

- **Cleared and terraced:** the llaqta ridge, the agricultural terraces on the
  west and east flanks (PIAISHM zones I and III) and the Inca Trail complexes
  listed above, each a few hectares to tens of hectares (L; sizes not
  measured here). Clearance at Machu Picchu itself was by cutting and burning
  (Bingham saw the same method used by his farmers; Astete in the earlier
  sources note has the Inca doing it; L for the method).
- **Forest, not scrub, beyond the terraces:** the rain forest of the montane
  belt does not need fire to persist and is steep (30-40° on the Kosñipata
  comparison, Asner et al. 2014), so there is no reason to expect the Inca to
  have removed it outside the building and farming ground. The Plan Maestro
  gives grass only where forest was destroyed above 3,100 m (M).
- **Forest edge round the terraces would have been kept cut back** (Inca
  fields needed light and, for a settlement at the edge of a forest, the
  walls needed wood for roofs and fuel). A belt of felled or coppiced regrowth
  at the margin is likely; its width is unknown (L). The Andean trees that
  Cook found "sprout readily from the stumps and survive repeated pollarding"
  (Bingham 1922, quoting Cook, an observation from Cusco's cleared slopes,
  not from this forest; M).
- **Today's cleared area is the archaeological park's, not the Inca's:** the
  site is mown to the OSM outline (11.5 ha), but the fields of Bingham's
  farmers extended only over the llaqta's terraces in 1911, and the modern
  clearing round Intipata and the Inca Trail complexes was done in the
  twentieth century (L, general knowledge of the Sanctuary's management). The
  1520 cleared ground was therefore probably larger than the 11.5 ha core, by
  the extent of the farmed terraces on the flanks, which stand at the
  traced walls in the OSM extract (6 km of retaining wall).
- **Not a bare, grassy hill.** The "open grassy slope" look of the site's
  setting is modern (lawns, cleared terraces). I found nothing that puts
  grass or scrub, other than the terraces and the margin belt, round the
  llaqta in 1520.

## 2. The cloud forest at 2,000-3,000 m (MP26, SL10)

### Systems (Plan Maestro, ecological systems of the Sanctuary) [read]

| System | Elevation | Canopy | Notes |
|---|---|---|---|
| Basimontane humid pluviseasonal forest (*Juglans neotropica*, *J. boliviana*) | 1,200-2,100 m | not given | "Diverse and multi-layered"; reduced to patches in the west, replaced by crops and secondary forest |
| Subhumid montane forest of the yungas | 2,100-2,900 m | 20-25 m | Semideciduous, multi-layered, "abundant woody lianas"; in rain-shadow quebradas (Torontoy etc.), 4-5 dry months |
| **Humid pluviseasonal montane forest** | **1,900-2,900 m** | **15-25 m** | The llaqta's system (2,400-2,500 m). Canopy of "pinos de monte" (*Podocarpus*, *Prumnopitys*) and *Weinmannia*; 2-3 dry months |
| Pluviseasonal altimontane forest | 2,900-3,600 m | 10-15 m | Evergreen, dark sclerophyllous leaves |
| Pluvial altimontane forest | 2,900-3,500 m | 10-15 m | "Abundant epiphytes"; north of the Sanctuary only |
| *Polylepis* altimontane forest | 3,100-3,900 m (potential) | low | Largely replaced by secondary pajonal |

All H as the managers' classification; the heights are generalised, not
measured. The Plan Maestro puts the llaqta in the montane system (the
llaqta itself at about 2,430 m, the forest below at 2,000-2,400 m).

### Plot data at Wiñaywayna (Inca Trail side, 3 to 5 km from the llaqta) [read]

Alfaro et al. 2018; Monteagudo et al. 2021, *Q'EUÑA* 12(1): 21-43,
https://eprints.whiterose.ac.uk/179695/ (censuses 2013 and 2016, trees of 10 cm
d.b.h. and over, 1 ha each).

| | Intipunku plot, 2,653 m | Kantupata plot, 3,200 m |
|---|---|---|
| Coordinates | 13°10'37" S 72°32'13" W | 13°12'11.3" S 72°32'03.5" W |
| Species / genera / families | 45 / 36 / 26 | 31 / 28 / 22 |
| Stems per ha | 682 | 604 |
| Basal area, m²/ha | 22.85 | 17.46 |
| Tallest tree, m | 20 | 15 |
| Largest d.b.h., cm | 61.7 | 56.3 |
| Aboveground biomass, Mg/ha | 146 | 101 |
| Mean wood density, g/cm³ (max) | 0.82 | 0.79 |

Conf. H (plot values). The plot canopy is lower than the Plan Maestro range
(tallest 20 m against 15-25 m); both are for the Inca Trail side (a drier,
more disturbed stretch), M for the llaqta.

**Composition at 2,653 m** (stems of 10 cm and over, per ha; Alfaro 2018,
Table 4) [read]: *Meliosma peytonii* (Sabiaceae) 104; *Hieronyma oblonga*
73; *Gordonia fruticosa* 55 (with *Aniba coto* the largest biomass, 19 t/ha
each); *Myrcia fallax* 49; *Mollinedia repanda* 47; *Myrsine latifolia* 40;
*Aniba coto* 38; *Cinchona pubescens* 32; *Meriania tomentosa* 31; tree ferns
(*Cyathea*, six morphotypes) 37 in all; *Alchornea grandis* 15; *Miconia*
(media, saltuensis, theaezans) 39; *Weinmannia* (auriculata, pubescens) 10;
*Clethra castaneifolia* 22; *Clusia trochiformis* 6; *Ceroxylon
pityrophyllum* (a wax palm) 2; *Cecropia tacuna* 2 (a pioneer); *Alnus* 0.
Importance values (IVI): *Meliosma peytonii* 33.5 %, *Hieronyma oblonga*
29.2 %, *Gordonia fruticosa* 28.4 %. The most diverse families: Cyatheaceae
(6 species), Melastomataceae (5), Rubiaceae (4), Euphorbiaceae (3).

**Composition at 3,200 m**: *Weinmannia crassifolia* 162 stems per ha (IVI
70.8 %, about 32 t/ha of biomass), *Hedyosmum angustifolium* 85, *Ilex
andicola* 76, *Escallonia myrtilloides* 58, *Myrsine coriacea* 46,
*Hesperomeles ferruginea* 28, *Clethra ferruginea* 23, *Weinmannia bangii*
18, *Prunus integrifolia* 13, *Vallea stipularis* 9, *Schefflera herzogii*
10, *Alnus acuminata* 1 (a single stem; no alder stand).

The Sanctuary list has 364 tree species, 160 genera (Valenzuela et al. 2014
via Monteagudo et al. 2021) (H); *Podocarpus glomeratus* 2,100 m and *P.
oleifolius* 2,200 m, *Prumnopitys harmsiana* 1,800-2,300 m and *P. montana*
2,380 m, *Weinmannia* spp. 2,300-4,150 m, *Alnus acuminata* 2,485 m, *Ilex
boliviana* 2,400 m, *Hedyosmum* spp. 2,400-2,740 m are in the checklist
(elevations are collection localities) (H as records). Missing from the
Sanctuary as Monteagudo et al. note: *Retrophyllum*, *Magnolia*, *Alzatea*
and other genera common at similar elevations in Manu, which they put down
to disturbance over "hundreds of years" or isolation (M).

### By altitude and aspect

- **Altitude:** diversity peaks at 2,000-3,500 m and falls above (H, via the
  earlier note). Plot data above show canopy height, basal area and richness
  falling between 2,650 and 3,200 m (H). Over a larger gradient in the
  Kosñipata (Manu side, same eastern-Andes flank), mean canopy height
  measured by airborne lidar is 14.1 m at 2,719 m, 9.0 m at 2,868 m, 12.9 m
  at 2,990 m and 8.9 m at 3,379 m, standard deviations 5.6-6.7 m,
  slopes 29-38°, with a groundward shift of the foliage (peak-to-top ratio
  0.08-0.13 against 0.5-0.6 in lowland forest: most foliage is within a few
  metres of the ground) and "some trees approaching and exceeding 30 m"
  standing in a matrix of shorter (3-6 m) vegetation at the highest sites
  (Asner et al. 2014, *Biogeosciences* 11: 843-856, Table 2,
  https://bg.copernicus.org/articles/11/843/2014/bg-11-843-2014.pdf [read]).
  Those are means over all canopy pixels including gaps (H for Kosñipata,
  M for here). The Kosñipata forest is wetter than Machu Picchu's.
- **Aspect:** the Plan Maestro puts the rain-shadow (subhumid, 20-25 m,
  lianas, semideciduous) forest in the quebradas on the leeward side
  (Torontoy etc.), the humid montane forest in the quebradas near the
  Urubamba-Aobamba junction and the Aguas Calientes valley. The llaqta's own
  ridge faces the gorge on three sides; I found no aspect-resolved structure
  data (L). Sentinel-2 NDVI is 0.65-0.85 on every aspect from 2,000 to 3,700 m
  (earlier note): the forest stays green in May.

### Layers a walker sees

- **Tree ferns:** *Cyathea* is the most species-rich family in the 2,653 m
  plot (37 stems of 10 cm and over per ha, 5 % of stems); *Dicksonia* and
  *Lophosoria* are also reported (earlier note). A quarter of Peru's fern
  diversity is said to be recorded at Machu Picchu (Inkaterra, a hotel's
  research page; L).
- **Epiphytes:** orchids, bromeliads, mosses and lichens are abundant
  (Plan Maestro: "abundantes epífitas" in the altimontane forest; Inkaterra;
  L). Orchid estimates for the Sanctuary run near 400 species and about
  50-60 % are epiphytes (Inkaterra and an orchid survey summary; L; the
  Sanctuary has 14 life zones and 38,448 ha in the Ministerio de Cultura's
  garden publication, L).
- **Bamboo:** *Chusquea scandens* dominates the regrowth after tourism
  clearance at Kantupata (search summary of Alfaro et al. 2018 (not found in
  the text I read; L). Bingham met "bamboo thickets" over the ruins in 1911
  (H as testimony). In the Kosñipata, bamboo dominance goes with lower tree
  density and basal area (Forest Ecology and Management 2021; search summary;
  L). *Chusquea* is a recollection as the usual scrambling bamboo of Andean
  cloud-forest gaps and edges (L, unsourced).
- **Pioneers:** *Cecropia tacuna* and *Alchornea* stems at 2,653 m are
  consistent with a forest of regrowth (M).
- **Crown size:** I found no published crown diameters for these species.
  For the model: crowns of 5-10 m across for the canopy trees and 2-4 m for
  the understory are a choice (L, recollection of montane forest structure).
  Tallest 20 m, but most stems are far shorter.

## 3. What a walker sees at the edge (answer for modelling)

Sources here are descriptive and thin; most of this section is inference (L).

- **At the terrace edge:** the retaining walls end in a margin of cut or
  coppiced growth: shrubs and small trees of the cloud forest (Melastomataceae
  such as *Miconia*/*Meriania*, *Hedyosmum*, *Myrsine*, *Clethra*,
  *Baccharis*-like composites), **bamboo** (*Chusquea*), tall herbs and
  ferns, moss-covered stones. That is what Bingham saw in 1911 at the live
  edge (walls "hiding in bamboo thickets and tangled vines").
- **Behind the margin:** evergreen forest with 15-20 m trees, a layer of
  tree ferns at 3-8 m, a thick understory and many epiphytes; the trees
  lean downslope and many boles are curved and mossy (the cloud-forest look;
  trail descriptions in the Inca Trail sources: "twisting trees,
  moss-covered branches", L).
- **Open grass** is not part of the 1520 edge: grass turns up on the
  cleared terraces and above 3,100 m (Plan Maestro; WorldCover grass share
  23 % on the tile is largely above the forest and on cleared ground).
- **Ground and sky:** with 2,000 mm of rain a year and 80-90 % humidity at
  the city (earlier note) the slope below the walls is damp and shaded; in
  May (dry season) the forest stays green (NDVI 0.65-0.85).
- **Trail sections** (Intipunku to Wiñaywayna) have "denser, lush,
  jungle-like" vegetation and the terraces of Intipata, Wiñaywayna etc. are
  surrounded by forest (travel sources; L).

## 4. GLO-30 canopy bias and ground models (MP28, MP36)

| Claim | Source | Conf. |
|---|---|---|
| GLO-30 is Copernicus DEM, a TanDEM-X X-band surface model: its radar phase centre lies in the canopy, below the top, so it reads tree height only in part. | Search summary of a Chalmers study and a mangrove paper; Simard et al. 2024 (below) | M |
| Over bare ground GLO-30 has bias below 0.05 m and RMSE below 0.55 m; vegetation bias grows about linearly with canopy height and follows the lidar RH50 (median height) metric. | Simard et al. 2024, *J. Geophys. Res. Biogeosciences* (abstract via search summary; not read) | M |
| Where canopy cover exceeds 50 %, the median error of GLO-30 is 12.95 m (MERIT 2.95 m; FABDEM 0.45 m); mean absolute error in forests is 5.15 m for GLO-30 and 2.88 m for FABDEM. Region not stated in the abstract; the FABDEM paper reads "larger errors in tails of the distribution, especially under dense canopy". | Hawker et al. 2022, *Environ. Res. Lett.* 17: 024016, https://iopscience.iop.org/article/10.1088/1748-9326/ac4d4f (fetched summary of the paper) | M |
| FABDEM (Forest And Buildings removed Copernicus 30 m DEM) is a free product but licensed CC BY-NC-SA 4.0 (non-commercial): check before committing it to the repository (the bake needs committed inputs). | gee-community-catalog.org and the paper (search results) | M |
| An independent UAV-lidar check in a forested mountain catchment found FABDEM reduced the RMSE by 24 % and the bias by 135 % against GLO-30. | Search summary (a 2023 validation; not read) | L |
| Airborne lidar over the Peruvian Andes-to-Amazon gradient gives mean canopy height 8.9-14.1 m at 2,720-3,380 m (§2). GLO-30's penetration is partial: the surface at the llaqta's edge should stand 8-15 m above the ground at the mean and up to 20 m in tall stands, taking the median error 12.95 m for dense canopy as a ceiling-ish value. The earlier note's 12-20 m is within this range. | Asner et al. 2014 [read]; Hawker et al. 2022 | M (estimate, not measured here) |
| The Fletcher lidar (helicopter, 5,000 ha, LASTools filtering, DTM) found that "the great density of the vegetation" allowed only partial penetration and that "the combination of steep slopes and dense vegetation tends to obscure the ground". The article gives no point density, no DTM resolution and no canopy figures. No DTM is published. | Fletcher et al. 2021 [read] | H |
| Other lidar: a drone-lidar scan at Chachabamba (about 70 points/m²) found a dozen structures beneath the canopy; the Peru Lidar Project flew a limited airborne survey over the Machu Picchu Archaeological Park in 2016. Neither has a public canopy model that I found. | Search summaries (Cmielewski et al.; Archaeology magazine, 2019/2022) | L |
| Global canopy height maps (Meta/WRI 1 m, ETH 10 m, GLAD/GEDI 30 m) exist; I did not extract a value at Machu Picchu, and the earlier note found that the Meta tiles cannot separate eucalyptus from native trees on the Ollantaytambo side. | Earlier note; recollection for the products | L |

Not answered: a value of GLO-30 minus ground at a point at the llaqta. The
cleanest test is the DEM against ground levels the model already fits at the
walls and the OSM footpaths in the forest (Inca Trail steps), taking the
difference between the DEM and the walk level where the forest is closed.

## 5. Colours and reflectances (question 5)

- **Canopy, measured:** Sentinel-2 L2A June-July 2023 composite over the
  WorldCover tree pixels of the tile (1.5 million sunlit pixels): median
  reflectance [0.024, 0.034, 0.019] in red, green, blue (registered as
  `forest`); red 0.021-0.028 from 3,200 m to below 2,200 m (earlier notes,
  H). This mixes crowns, gaps and shadow; leaf-level values are higher.
- **Leaf level:** I found no published leaf or bark reflectance for the
  Sanctuary's species. For comparison the Ollantaytambo registry takes leaf
  values a little above the satellite medians (dark evergreen *Escallonia*/
  *Buddleja* [0.042, 0.052, 0.031]; olive scrub [0.046, 0.054, 0.032]).
  For the cloud forest I'd keep the canopy median for far crowns and use
  leaf values of about [0.034, 0.048, 0.026] up close (a choice, after the
  registry's dark evergreen and *Polylepis* values; L).
- **Bark:** not published for these species. Wet, mossed boles in this forest
  read dark: the registry's fissured bark [0.070, 0.056, 0.045] is a
  ceiling; mossed and lichen-covered limbs would be greener and darker (L,
  recollection). Tree-fern trunks are dark brown, fibrous.
- **Moss and epiphyte cover:** colour on trunks and walls is a modelling
  choice (green-grey, about 0.04-0.06 green); no measurement found.

## 6. How this fits the model

- Ollantaytambo's vegetation part grows trees from per-species rules
  (`src/shared/params/vegetation.js`: stems, limbs, clump counts, albedo) and
  places them by land-cover class and slope (`tools/bake/vegetation/`). A
  cloud-forest species table would carry: tree fern (*Cyathea*), a
  *Weinmannia*/*Hedyosmum* type for the upper slopes, a rounded dense-crown
  *Hieronyma*/*Meliosma*/*Myrsine* type for the canopy, *Miconia*-type
  understory shrubs, bamboo clumps (*Chusquea*), and the edge belt. Nothing
  of the dry-valley set applies: *Alnus* has no stand here.
- Because the DEM surface is the crown surface, trees placed on it must be
  raised from the surface down (crowns at the surface, trunks to a ground
  lowered by the bias), not stood on it. A near-field forest of modelled
  trees would need the ground lowered inside the belt by roughly 10-15 m
  and the DEM kept for distant crowns (a choice to settle in the bake).
- The edge belt: treat the zone within about 300 m of the walls as the part
  that needs modelled trees (build-scope 5.6), with 1520 clearing as the
  terraces plus a cut margin of 20-40 m (choice, L).

## Open questions

1. Any pollen, charcoal or phytolith record from the Sanctuary (peat or lake
   on the Salkantay side, the "Lagunas sagradas de Salkantay" underwater
   project; terrace soils; Cummings 1999 for Machu Picchu terraces). Cummings'
   tDAR record could not be read.
2. Date and extent of the forest that regrew on the terraces (Bingham's
   trees of 10-12 inches: age, species) and whether 1911 clearing
   corresponded to the Inca clearing's limits.
3. Crown diameters, tree and understory heights and bamboo cover for the
   2,000-2,600 m forest from a source (Valenzuela et al. 2014 *Árboles de
   Machu Picchu*; Perez & Linares 2021 for Río Abiseo is a comparison only).
4. GLO-30 minus ground at the llaqta: request the Fletcher DTM from the
   Sanctuary management or the Peru Lidar Project; or derive from Inca Trail
   levels. FABDEM licence suits a committed input?
5. Chusquea at the Sanctuary (species, extent): the Kantupata statement came
   from a search summary and was not found in the text I extracted.
6. Foliage and bark reflectance of *Hieronyma*, *Meliosma*, *Weinmannia*,
   *Cyathea*; a May Sentinel-2 composite (extends SL9).
7. Whether the Inca retained forest on the steep ground of the terraces' upper
   edge for timber and fuel and how wood was supplied to the llaqta (roof
   timber; Astete).
8. Which forest fraction near the llaqta is secondary: Alfaro et al. read the
   2,653 m plot as young; a 14C or dendrochronology check is absent.

## Proposed parameters

```json
[
  { "key": "mp.forest.canopyHeight.montane", "label": "Humid montane forest canopy height, 1,900-2,900 m", "value": [15, 25], "unit": "m", "status": "sourced", "source": "planMaestroShm", "note": "Plan Maestro SHM, system CES409.051 (Podocarpus, Prumnopitys, Weinmannia in the canopy); generalised class, not measured. The llaqta (about 2,430 m) is in this class." },
  { "key": "mp.forest.canopyHeight.subhumid", "label": "Subhumid montane forest canopy height (rain-shadow quebradas), 2,100-2,900 m", "value": [20, 25], "unit": "m", "status": "sourced", "source": "planMaestroShm", "note": "CES409.921: semideciduous, multi-layered, many woody lianas; Torontoy-type quebradas." },
  { "key": "mp.forest.canopyHeight.altimontane", "label": "Altimontane forest canopy height, 2,900-3,600 m", "value": [10, 15], "unit": "m", "status": "sourced", "source": "planMaestroShm", "note": "CES409.043/.044; abundant epiphytes in the pluvial type." },
  { "key": "mp.forest.tallestTree", "label": "Tallest tree in the plots at 2,653 m and 3,200 m", "value": [20, 15], "unit": "m", "status": "measured", "source": "monteagudo2021", "note": "Wiñaywayna RAINFOR plots, 1 ha each, trees of 10 cm and over; the same plots as slopes.forest.machuPicchu.canopy." },
  { "key": "mp.forest.stemDensity", "label": "Stems of 10 cm and over per hectare at 2,653 m and 3,200 m", "value": [682, 604], "unit": "stems/ha", "status": "measured", "source": "monteagudo2021", "note": "Basal area 22.85 and 17.46 m2/ha; largest d.b.h. 61.7 and 56.3 cm." },
  { "key": "mp.forest.canopyHeight.kosnipataMean", "label": "Mean canopy height (lidar, all pixels incl. gaps) at 2,719, 2,868, 2,990, 3,379 m, Kosñipata", "value": [14.1, 9.0, 12.9, 8.9], "unit": "m", "status": "sourced", "source": "asner2014", "note": "Airborne lidar, 25 ha landscapes, slopes 29-38 degrees, SD 5.6-6.7 m. Manu side of the same eastern flank, wetter than Machu Picchu; a proxy for the mean (not the top) of the canopy. Peak foliage near the ground (P:H 0.08-0.13)." },
  { "key": "mp.forest.dsmBias", "label": "Height of the GLO-30 surface above the ground under closed forest at the llaqta's edge", "value": [10, 20], "unit": "m", "status": "inferred", "source": "hawker2022", "note": "From GLO-30's median error of 12.95 m where canopy cover exceeds 50 % (Hawker et al. 2022) and the lidar canopy means above; the earlier note's 12-20 m. Not measured here (MP36 open)." },
  { "key": "mp.forest.treeFernShare", "label": "Tree-fern (Cyathea) share of stems of 10 cm and over at 2,653 m", "value": 0.054, "unit": "fraction", "status": "measured", "source": "alfaro2018", "note": "37 of 682 stems, six morphotypes; the genus counts as the most species-rich family in the plot." },
  { "key": "mp.forest.dominants.lower", "label": "Dominant canopy genera near 2,650 m", "value": ["Meliosma", "Hieronyma", "Gordonia", "Myrcia", "Mollinedia", "Myrsine", "Aniba", "Cinchona", "Meriania", "Miconia", "Cyathea"], "unit": "genera", "status": "measured", "source": "alfaro2018", "note": "By stems per ha in the Intipunku plot, 2,653 m; Weinmannia is minor there (10 stems) and dominant (162) at 3,200 m." },
  { "key": "mp.forest.dominants.upper", "label": "Dominant canopy genera near 3,200 m", "value": ["Weinmannia", "Hedyosmum", "Ilex", "Escallonia", "Myrsine", "Hesperomeles", "Clethra"], "unit": "genera", "status": "measured", "source": "alfaro2018", "note": "Kantupata plot; W. crassifolia IVI 70.8 %. Alnus acuminata one stem." },
  { "key": "mp.forest.crownDiameter", "label": "Crown diameter of canopy trees and understory trees", "value": [[5, 10], [2, 4]], "unit": "m", "status": "choice", "source": null, "note": "No published value found; recollection of montane forest structure. Canopy trees to 20 m, most stems well below." },
  { "key": "mp.forest.leafAlbedo", "label": "Cloud-forest leaf albedo (RGB), near crowns", "value": [0.034, 0.048, 0.026], "unit": "reflectance", "status": "choice", "source": null, "note": "After the registry's dark evergreen (Escallonia/Buddleja 0.042, 0.052, 0.031) and Polylepis values and the tree-class Sentinel-2 median [0.024, 0.034, 0.019] that mixes crowns and shadow; no leaf measurement found." },
  { "key": "mp.forest.edgeMargin", "label": "Width of cut or coppiced margin between terrace walls and closed forest in 1520", "value": [20, 40], "unit": "m", "status": "choice", "source": null, "note": "Shrubs, ferns, Chusquea and small trees; Bingham 1911 saw bamboo thickets at the live edge. No source gives a width." },
  { "key": "mp.forest.regrowthTrunk1911", "label": "Trunk diameter of trees growing on Machu Picchu walls in 1911", "value": [25, 30], "unit": "cm", "status": "sourced", "source": "bingham1922", "note": "'Ten and twelve inches in diameter' after about 370 years of abandonment; testimony, not measurement." },
  { "key": "mp.forest.terraceGroups", "label": "Inca terrace groups analysed in the Sanctuary lidar", "value": 20, "unit": "groups", "status": "sourced", "source": "fletcher2021", "note": "Llaqta, Intipunku, Intipata, Choqesuysuy, Chachabamba, Wiñaywayna, Phuyupatamarka, Sayaqmarka, Runkurakay; 5,000 ha surveyed; partial penetration of the forest." }
]
```

Sources to add to `src/shared/sources.js` if promoted: `planMaestroShm`
(SERNANP / Ministerio de Cultura, Plan Maestro del SHM, diagnosis),
`asner2014`, `hawker2022`, `alfaro2018`, `fletcher2021`, `bingham1922`
(`monteagudo2021` is already cited in the slopes note).

# Roof structure and thatch: understructure, ichu covering, eaves, ridge, gables, references for modelling (research notes, 2026-12-08)

Run of 2026-12-08. Brief: the model's thatched roofs are plain slabs; the modeller wants (a) the timber understructure visible from inside houses, under eaves and in open-fronted halls, and (b) the thatch at higher resolution. Builds on `2026-12-07-construction-details.md` section 6 (roofs) and section 3 (pegs), and on open questions T6 and T9; it does not repeat their pitch, peg and gable figures. Current registry values read first: `town.roofPitch` 57.5 deg, `town.eave` 3.0 m, `town.eaveC` 4.6 m, great hall `eave` 4.5 m, `town.vent` 0.3 m, `thatch` albedo [0.19, 0.15, 0.08] (choice); no thatch-thickness or eave-overhang parameter exists in the registry (the 0.35 m in T6 sits in code).

Confidence: **High / Medium / Low**. "Recollection" means my own unsourced memory.

## 0. What was read and what was not

Read at source (full OCR text, local copies only):

- **Protzen**, *Arquitectura y construccion incas en Ollantaytambo*, Lima: PUCP, 2nd Spanish ed. (archive.org `arquitectura-y-construccion-incas-en-ollantaytambo`, `_djvu.txt`): ch. 2 (kancha buildings), ch. 5 (Pachar, Pinkuylluna stores), ch. 7 (materials: timber, fibres), ch. 10 (tie loops), ch. 13 "Los techos" and "Otros detalles", figure captions 13.14-13.23. The OCR text has no page numbers, so citations are by chapter and figure. Figure drawings are not in the OCR; Fig. 13.16's drawing labels survive partly garbled.
- **Cobo**, *Historia del Nuevo Mundo*, Sevilla ed. (Jimenez de la Espada, 1890-93), tomo IV, archive.org `historiadelnuev01cobogoog`, Bk. 14 ch. 3 ("De las casas ..."), pp. 165-168 of the volume, read in full for roofs. Key `cobo1895`.
- **Guaman Poma**, `poma.kb.dk`: p. 1160 image viewed (section 4). Only that page, plus pp. 1050 and 1100 (not relevant), were viewed.

Not reached (state plainly; do not treat the gaps as negative evidence):

- **Gasparini & Margolies**, *Arquitectura inka* (1980), roof chapter pp. 300-315. The archive.org Spanish OCR (`pdf-arquitectura-inka-graziano-gasparini-luise-margolies_compress`) stops after about page 71; the English edition (`incaarchitecture0000gasp`) is lending-only (HTTP 401). All G&M statements below are as relayed by Protzen.
- **Lee 1988a** (*The Lost Half of Inca Architecture*, Sixpac Manco, Wilson, Wyoming) and **Lee 1998** ("Reconstructing the Great Hall at Inkallacta", *Andean Past* 5: 35-71). The Andean Past site (journals.maine.edu) returned an anti-bot "Access Denied" page and its Digital Commons mirror has been shut down; I did not try to get round the block. Lee 1998 is known to me only from a search-result excerpt (section 2.4).
- **Nair, Archila and Hastorf 2018**, "The Lost Half of Andean Architecture: Eighteenth-Century Roofing Traditions and Environmental Use at Chinchero, Peru", *Latin American Antiquity* 29(2), doi:10.1017/laq.2018.4: only the abstract is open (Cambridge Core). It is the best published source for a documented Cusco-region roof's timber species, lashings and thatch, so T6 stays partial.
- **Gose 1991**, "House Rethatching in an Andean Annual Cycle", *American Ethnologist* 18(1): 39-66 (Huaquirca, Apurimac): citation confirmed by search, text not reached.
- **Garcilaso**, Bk. VI ch. IV (cited by Protzen for thick ichu roofs): not read; Protzen cites vol. II, bk. VI, ch. IV, p. 16 of the 1976 ed.
- **Bingham 1930**, **Bouchard 1976/1983**, **Agurto 1987/1988**, **Rowe 1946 pp. 222-224**, **Squier 1877**: not read; relayed by Protzen where stated.

## 1. Understructure

### 1.1 What is documented

| Element | Evidence | Source | Conf. |
|---|---|---|---|
| Roof types | Gabled (dos aguas) and hipped (cuatro aguas); pitch 60 +/- 3 deg from standing gables | Protzen ch. 13 "Los techos", Fig. 13.14 | High |
| Covered widths | 2.80-4.50 m in most buildings; kancha north and south buildings up to about 6.5 m; town halls about 7.55 m; Manyaraki Hall A 11.10 m (ridge about 10 m above eaves, rafters "casi 12 m", roof surface over 800 m2, more than twice the floor area) | Protzen ch. 13 | High |
| No survivor | "ninguno ha sobrevivido"; any reconstruction rests on eyewitness accounts and the details left along the eaves | Protzen ch. 13 | High |
| Eave support | Long-wall heads are rebated lengthwise so the inner half sits lower than the outer, forming a ledge (repisa) | Lee at Inkawasi, via Protzen ch. 13, Fig. 13.15 | High (as a description of Inkawasi); Medium for town kanchas |
| Wall plate | Notches in the gable bases at the four corners take a "vigueta" that rests on the outer wall head; at Pinkuylluna P31-P33 the notches are absent | Protzen ch. 13 | High / Medium |
| Primary frame | Series of tripods of round timbers (Bouchard 1976; Lee) standing on the inner ledges; Agurto converted the tripod to a four-post frame able to span 11 m and more; Bingham's 1930 drawing (gable-to-gable joists) is judged the least practical | Protzen ch. 13 | Medium (reconstruction, not find) |
| Secondary members | "Viguetas" (rafter-purlins) rest on the tripods and are tied to horizontal stone pegs on the inner face of the gable slope; the gable slope is rebated so the viguetas' tops lie flush with the outer gable head | Protzen ch. 13 | Medium |
| Mat | A woven mat is stretched over the viguetas and tied to the stone tie loops (horquillas) on the outer gable head; the thatch is "cosida" (sewn) to the mat. Outer pegs anchor the mat and thatch at the gable eave against wind | Protzen ch. 13 after Lee 1988a: 14-18 | Medium |
| Ridge | "Viga cumbrera" anchored in the gable-tip notches at Inkawasi | Protzen ch. 13 (end of the wind-uplift paragraph) | Medium |
| Fig. 13.16 labels (Lee's drawing; OCR partial) | "thatch", "ridge ... finished with decorative cap of ... material", "woven rattan [sic] mat", "tied to ... purlin", "floor mat over decking of small sticks" | Protzen Fig. 13.16, OCR | Low (garbled) |
| No nails, no tie beams | Cobo: "no se gasta clavazon"; tie beams unfamiliar to the Incas (G&M p. 312 via Protzen), so spreading thrust is carried by the long walls | Cobo 1895 vol. IV p. 167; Protzen ch. 13 | High |
| Tie loops | Pinkuylluna P31-P33: loops about 90 cm apart on both halves of the gable slope, long shanks sunk into the gable core, eyes boxed flush with the slope. Outside stone pegs 12 cm diameter, projecting about 20 cm, 65 cm apart. Outer slope head set back about 25 cm from the building edge | Protzen ch. 13, Figs. 13.17, 13.18 | High |
| Which gables have what | Loops and outer pegs: Inkawasi yes/yes; P31-P33 yes/yes; other type-2 stores and Fortaleza gabled buildings no/yes; Vista Alegre stores no/no; Pachar type-1 stores no/no. Most gable slopes are plain single planes; outer pegs are recurrent but not universal | Protzen ch. 13 table "Comparacion de las configuraciones de hastiales" | High |
| Inner long-wall pegs | G&M p. 317 fig. 308 (via Protzen): stone pegs inside long walls may have held beams or tripod legs; P31-P33 lack them | Protzen ch. 13 | Medium |
| Corner stakes | Wooden stakes 8-12 cm diameter set diagonally across the inner corners at about 2 m above the floor, 0.30-1.30 m long, in sockets (Fortaleza Building N, all four corners, Figs. 13.19, 13.20); only in clay-mortar masonry, sometimes replaced by stone cylinders; Protzen doubts they were structural | Protzen ch. 13 "Otros detalles" | High (existence); Low (function) |
| Wall-top pegs under the eave | Gable pegs "along the eaves" in K7E building D; one survives on the west gable of the south building | Protzen ch. 2 | High |
| Partition walls as supports | At Pachar the cell dividing walls may have risen to gable height to help carry the roof | Protzen ch. 5 | Low |
| Verandah columns | Stores P1, P2, P5 at Pinkuylluna have a row of columns in front; an outer roofed structure on the columns is one possibility, too damaged to reconstruct | Protzen ch. 5, Fig. 5.13 | Low |
| Wind | Strong winds at Ollantaytambo load roofs dynamically by one or two orders of magnitude over dead load; uplift may exceed roof weight, so thatch must be fixed throughout; Protzen could not say what held the P31-P33 roofs down | Protzen ch. 13 | Medium |

### 1.2 Timber and lashing

- **Cobo's general rule.** Houses of the Indians have "no se hallan vigas gruesas, sino canas y varas delgadas" (Bk. 6 ch. 1, quoted by Protzen ch. 7, "Troncos de madera"; Protzen cites Cobo 1964 [1653] part I, bk. VI, ch. I, 235); thick timber was felled only for rafts and for the buildings of lords (ibid. 236). High as a statement; it describes house timber in general.
- **Alder.** Aliso (*Alnus jorullensis*) is the most sought-after building timber (Betanzos 1551, quoted by Protzen: alder logs "largos e derechos"); the commonest tree in Peru in Cobo's day (Cobo bk. VI ch. II, 238, via Protzen); straight trunks 12-15 m tall giving long beams (Yacovleff and Herrera 1934: 295, via Protzen); a sample from a lintel box in the Callejon wall segment I was identified as *Alnus jorullensis*, and Protzen thinks most surviving lintels are alder (Fig. 7.3). High for lintels; Medium for rafters (alder is the only species named for Ollantaytambo and the only one with beams long enough for 6-12 m spans).
- **Maguey/cabuya stalks.** Flower stalks of *Furcraea andina* (3-4 m, straight) make "excelentes postes en la construccion de techos y pisos"; farmers around Ollantaytambo use them in their houses today (Protzen ch. 7; Cobo bk. V ch. XX, 211). High (modern use), Medium (Inca use). Stalks of 3-4 m fit the small 2.8-4.5 m houses as purlins or tripod legs.
- **Other species.** Chachacomo (*Escallonia*), q'euña (*Polylepis*), eucalyptus (introduced after 1860; modern roofs only): no source in the texts read ties them to Inca roofs. Recollection: *Polylepis* and *Escallonia* are the usual high-valley hardwoods in modern Cusco carpentry. Low. In particular a modern reconstructed qollqa uses eucalyptus logs, canes from Calca and ichu from several places (Diario Correo, "Mil momentos para recordar visita a la Qollqa Mater", via a search summary; not opened): evidence of modern practice only.
- **Lashings.** Ichu cord is weak but good for binding lintels under plaster (Protzen ch. 7 "Fibras vegetales"; lintel binding visible in Figs. 7.3, 13.12, 13.13). Strong rope for bridges, trunk lashing and hauling was *Furcraea* (cabuya) fibre (ibid.; Cobo bk. V ch. XX). Cobo's roof: on the beams or poles "atan y tejen con cuerdas y ramales delgados un zarzo de canas o de varillas y rama" (tomo IV p. 167): thin cords and thin withes. Llama-hide thongs: Protzen mentions raw leather only as possible cordage material ("quiza el cuero sin trabajar", ch. 7); no source ties it to roofs. Choice: cabuya cord for frame joints, ichu cord and thin withes for mat and thatch.
- **Mat or lath layer.** Cobo's "zarzo de canas o de varillas y rama" = a hurdle of canes or rods and brush (Cobo tomo IV p. 167, High). Lee's drawing calls it a woven mat. "Canas" are probably *Arundo donax*/caña brava or *Chusquea* (carrizo/chuqlla in the valley); the OCR gives no species. Which one served at Ollantaytambo is unknown. Low.
- **Sizes: nothing documented for rafters.** No source read gives a rafter diameter, rafter spacing, purlin spacing or ridge-pole diameter for any Inca roof. Anchors for scale: floor beams 18-25 cm diameter, resting on 10-20 cm ledges (Protzen ch. 13 "Los pisos"; registry `town.floor.beam` 0.215); corner stakes 8-12 cm; Furcraea stalks about 10 cm at the base (recollection, Low); outer gable pegs 65 cm apart; loops 90 cm apart. Every size in "Proposed parameters" is therefore inferred or choice, except the measured peg, loop and stake values.

### 1.3 Reasoning for the dimensions the model needs

- **Rafter length.** Slope length for half-span s at pitch 60 deg = s / cos 60 = 2 s. Spans 4.0, 5.0, 6.5, 7.55 and 11.10 m give 4.0, 5.0, 6.5, 7.6 and 11.1 m slope lengths; Protzen's "casi 12 m" for the Manyaraki rafters (span 11.10) includes the eave projection and is consistent with a 2 x 5.55 = 11.1 m slope plus about 0.9 m overhang **[derived]**. At 57.5 deg: 1.86 s.
- **Rafter pair spacing.** If the outer gable pegs (65 cm) mark where rafters meet the gable, the rafter pitch is about 0.65 m; if the loops (90 cm) do, about 0.9 m. Inference only (the pegs are on the gable face, not necessarily aligned with rafters). Low.
- **Tripod versus rafter pair.** For the 2.8-4.5 m houses, which are the large majority, a rafter pair with a ridge pole and a wall-plate ledge is simpler than a tripod; Protzen says no single reconstruction fits all. For the 6.5 m kancha buildings and 7.55 m halls a tripod or four-post frame is the Lee/Agurto proposal. Medium as a modelling choice.

### 1.4 Open-fronted halls and kallanka

- **Protzen on open-fronted buildings in the kancha (K7W etc.):** no evidence of the roof type; no gables; he assumes a hipped roof (ch. 2, on Fig. 2.23-2.24). The six back-wall niches have stone pegs at lintel level. High (assumption stated). Whether a front post line stood on the open side is not stated and not evidenced there.
- **Manyaraki Hall A:** span 11.10 m, rafters near 12 m, ridge near 10 m above eaves; "Se desconoce como los incas armaban y construian tan enormes techados" (Protzen ch. 13). Walls: mortared stone base 1.2-1.5 m, adobe or tapia above (construction-details section 2).
- **Lee 1998 (Inkallacta great hall), from a search-result excerpt only:** the hall's roof was rounded over the ridge, not peaked; posts in rows of holes (cf. the Morris and Thompson reconstruction drawing for Huanuco Pampa) carried the roof. Medium-Low; unverified because the paper was not reachable. This is the best lead for interior posts in a very wide hall; whether Manyaraki had interior post holes is not stated in anything read.
- **Cobo's lowland analogue** (tomo IV p. 164): yunga houses in the Andes foothills are "una pieza o Galpon muy largo y descubierto por los lados, sin mas cerca que los dichos postes" with posts or forked uprights (horcones) carrying the roof, thatched with leaves or cane tops "con sus caballetes o coronas encima bien labradas" (ridge crowns). Not highland and not Inca stone architecture; a comparison for an open-sided long hall. Low as to Ollantaytambo.
- Modelling reading **[choice]**: hipped roof for open-fronted buildings; four hip rafters at the corners, common rafters on the long sides, a short ridge pole; a front beam on the lintel line or a row of posts is optional and unevidenced.

## 2. Thatch

### 2.1 Grass and cordage

- **Ichu** (Protzen writes *Stipa ichu*; the accepted name today is *Jarava ichu*; recollection) is the roofing grass (Protzen ch. 7 intro and "Fibras vegetales"; Cobo bk. XIV ch. III; Garcilaso bk. VI ch. IV via Protzen: "gruesas capas de ichu"). Cobo says there are several kinds of ichu, each with its use (bk. IV ch. CVI, 198, via Protzen); the one that matters here served for roofing and cord. High. Other grasses (*Festuca*, *Calamagrostis*) are modern alternatives; no source here. Low.
- **Durability.** "A menos que se prendiese por accion del fuego, el ichu proveia de un cobertor bastante duradero" (Protzen ch. 7). Burnt roofs: Protzen says many roofs were burned in the wars after the Conquest (ch. 13). The model date (11 June 1536) precedes the burning of the town; Manco's forces fired Cuzco in 1536.
- **Renewal.** Search summary: community rethatching in Marcapata (Quispicanchi) every four years (not opened; Low). Gose 1991 describes an annual-cycle rethatching in Huaquirca (not read). An unevenly weathered roof (patched sections) is therefore plausible for a town that was not rethatched in the weeks before.

### 2.2 Thickness (T6)

- **Cobo, Bk. 14 ch. 3, tomo IV p. 167, read at source.** The passage is about the ordinary rectangular houses of the highlands ("La otra suerte de casas ... puestas en cuadro, con sus moginetes ... a dos aguas. Las mas comunes son pequenas, puesto que tambien hay algunas grandes"); "cubrianlas antiguamente con tanta cantidad deste Hicho, que he visto casas de estas antiguas, cuya cubierta tiene de grueso mas de dos codos". It says nothing about royal houses: it explicitly excludes the Incas' cut-stone buildings ("No hablo aqui de las fabricas de canteria suntuosas de los Incas"). **This corrects construction-details section 6**, which read it as "old (royal) houses": the claim is about *old plebeian/provincial sierra houses, in the past tense ("antiguamente")*, as Cobo saw them in the early 17th century. Neither a measurement nor a statement about stone-walled Inca town houses. Page ref: Cobo 1895 tomo IV pp. 166-167, not the 1964 BAE page 241-242 (Protzen cites bk. IV ch. III there; the Sevilla edition places it in Bk. 14 ch. 3, which Protzen's ch. 7 notes also cite as "libro XIV, cap. III, 242").
- A cubit (codo) of 0.42-0.57 m makes "over two" 0.85-1.1 m; but a thatch roofing that thick on a house with 0.8-1.0 m walls and 2.8-4.5 m span would be a very heavy load; Cobo's wording may describe the accumulated layers on a roof rethatched repeatedly over generations, or a loose-packed measurement taken at the ridge/eave. Interpretive; Low.
- **Modern values (recollection; Low):** Cusco-highland ichu roofs are commonly 15-30 cm thick when fresh, thickest at the eave, thinner on the upper slope, and lose 30-50 percent in a few years. No measurement source reached.
- **Visual implication.** Whatever the figure, the eave edge is where thickness shows. With a thick edge the thatch skirt hangs well below the mat; with a thin one the cane mat and rafter ends show. A choice of 0.30 m at the eave, thinning to 0.20 m at the ridge, is within every constraint and shows rafter ends only inside. Choice.

### 2.3 Laying, fixing, ridge, eave, gable

None of the following is documented for Ollantaytambo. Items marked (recollection) are my general knowledge of Andean thatching and need checking against Gose 1991 and Nair 2018.

| Element | Reading | Source | Conf. |
|---|---|---|---|
| Fixing | Thatch sewn to the mat (Lee reconstruction); Cobo: cords and withes tie and weave the zarzo; no mention of how the ichu is held on | Protzen ch. 13; Cobo p. 167 | Medium |
| Bundles and courses | Ichu is laid in bundles (manojos) from the eave upward, each course overlapping the one below, butts down, tips pointing downslope; courses are bound to the mat or lath with ichu rope | recollection | Low |
| Ridge | Bundles folded over the ridge and tied, or a capping of ichu with ropes; Lee's drawing labels a "decorative cap" at the ridge; Cobo (yunga houses) "caballetes o coronas bien labradas" | Fig. 13.16 label (OCR); Cobo p. 164 | Low |
| Surface | Roped or netted surface (cords over the thatch, weighted by stones) is a feature of some Andean roofs today; nothing in the Inca sources; the gable pegs may have anchored cords crossing the roof (uplift note above) | recollection, Protzen ch. 13 inference | Low |
| Eave | Overhang beyond the wall face not documented. Squier on the Azangaro dome (via G&M p. 311, via Protzen): ichu "depends like heavy fringe outside the walls". The ledge sits on the wall head, so the rafters' lower ends and thatch project beyond the wall face; a drip-protecting overhang of about 0.4-0.6 m is plausible. Choice | Protzen/G&M | Low |
| Gable | Stone gables rise to the roof slope and stop at it; the outer slope head is set back about 25 cm from the wall face (P31-P33), so the thatch edge sits at or just beyond the gable face, and the outer pegs (12 cm x 20 cm, every 65 cm) project along the slope; the thatch edge was tied to them against wind. Does the thatch overhang the gable by a skirt? Unknown. | Protzen ch. 13 | Medium (geometry), Low (overhang) |
| Gable vent | 30 cm square window under the gable apex or under the eave at the front-wall centre (K7E B and D) | Protzen ch. 2 | High |
| Hip | The corner of a hipped roof is a hip rafter with thatch folded around it; no source | inference | Low |

### 2.4 Colour of ichu (albedo; no measurement)

- No reflectance measurement of ichu thatch was found. Dry straw in daylight is a light yellow-tan when new and grey-brown when weathered (recollection; visible in the photographs in section 4, not measured).
- Choice for the model (linear RGB, daylight-illuminated surface, 06-09 h June dry season): **new or recently patched ichu: [0.30, 0.22, 0.10]** (sRGB about 149, 128, 89; the golden-straw end); **weathered roof: [0.16, 0.13, 0.09]** (grey-brown); the current registry [0.19, 0.15, 0.08] sits between and stays a sensible mean. In June (dry season) the pasture grass is golden to tan (recollection; consistent with the ground-cover note `2026-12-07-ground-and-vegetation-appearance.md`). Choice, Low.
- Cut stalk ends at the eave are brighter than the weathered face; the underside (inside the roof) is darker and smoke-blackened over hearths (see `2026-12-07-household-objects-dimensions.md` for the hearth). Smoke staining of the inner mat and rafters: choice; Cobo says the houses had no chimney or smoke outlet ("ni aun respiraderos para el humo", tomo IV p. 168), so soot on the underside is well grounded for ordinary houses. Medium.

## 3. What a modeller can build, in order of evidence

1. **Inside a gabled house (2.8-4.5 m span):** two rafter slopes at 57-60 deg from a ledge on each long-wall head to a ridge pole in the gable notches; cross-laid thin poles (about 0.3 m apart) or a cane mat tied over them; ichu above. Inner gable face: stone pegs at the sloped edge; small square vent below the apex; corner stakes at 2 m in the four corners if clay-mortar masonry. Soot-darkened underside. (Cobo p. 167; Protzen ch. 13; Lee as relayed.)
2. **Large houses and kancha north/south buildings (6.5 m) and halls (7.55 m):** add one or two tripods or four-post frames per bay on the inner ledges; viguetas between them tied to inner pegs.
3. **Hipped halls:** as 2 with hips; interior posts optional.
4. **Under the eave:** the ledge and the rafter ends (round, about 0.10 m) projecting about 0.4-0.5 m, the mat edge and the thatch cut edge 0.25-0.30 m thick. The wall head is rebated (see construction-details).
5. **Do not model:** tie beams, nails, roof tiles, gutters, chimneys, boarded ceilings.

## 4. Figures and photographs

| What | Where | Shows | Licence | Conf. |
|---|---|---|---|---|
| Protzen Fig. 13.14 | ch. 13 | Standing gables, Building O, Temple Hill; pitch 60 +/- 3 deg | book | High |
| Protzen Fig. 13.15 | ch. 13 | Inkawasi (Punkuyoq) gable base notches and ledges, photo by V. Lee | book | High |
| Protzen Fig. 13.16 | ch. 13 | Lee's reconstruction section/gable drawing with member names (courtesy V. Lee); the key drawing for the understructure | book | High |
| Protzen Figs. 13.17, 13.18 | ch. 13 | P31-P33 gable, tie loop (author's drawing; loose long-shank loop) | book | High |
| Protzen Figs. 13.19-13.21 | ch. 13 | Corner stake boxes (Fortaleza N), stakes, wall collapse pattern | book | High |
| Protzen Figs. 2.19, 2.20, 2.21, 2.22 | ch. 2 | Kancha K7E building D: vents under eave, eroded gable with window, niche pattern | book | High |
| Protzen Figs. 2.23, 2.24 | ch. 2 | Open-fronted building and its pegs | book | High |
| Protzen Fig. 5.12, 5.13 | ch. 5 | Pachar gables; verandah columns at Pinkuylluna | book | High |
| Protzen Fig. 7.3 | ch. 7 | Lintel of lashed logs with fibre cord | book | High |
| G&M | pp. 300-315 and figs. 308 etc. (relayed by Protzen: p. 311 Azangaro, p. 312 no tie beams, p. 317 fig. 308 inner pegs) | not seen | book | Low (unseen) |
| Guaman Poma p. 1160 (drawing for July, "Zara papa apaycuy aymo") | https://poma.kb.dk/permalink/2006/poma/1160/en/text ; image http://img.kb.dk/ha/manus/POMA/poma550/POMA1160.jpg | A storehouse at left: a steep single-roof gable with a small square window in the apex and a plain, untextured roof; a person inside a doorway; carriers with loads and llamas. Roof pitch steeper than 55 deg as drawn. No rope, net or ridge detail. | Royal Library Copenhagen, public domain image (manuscript c. 1615) | High (seen) |
| Guaman Poma, other house and storehouse drawings | not located; a catalogue description (linkgua-ediciones visual page) says the "Royal Palaces" drawing shows slanted thatched roofs with some windows (secondary, unseen by me) | | | Low |
| Wikimedia Commons: Thatch Roof Machu Picchu Peru 2336 | https://commons.wikimedia.org/wiki/File:078_Thatch_Roof_Machu_Picchu_Peru_2336_(14976812030).jpg | Thatch roof, Machu Picchu, photographed 22 Aug 2014, 4320 x 3240; the Commons page gives no description; I have not examined the image | CC BY 2.0, bobistraveling | Not inspected |
| Commons: 077 Thatch Roof Machu Picchu Peru 2335 | https://commons.wikimedia.org/wiki/File:077_Thatch_Roof_Machu_Picchu_Peru_2335_(14976802860).jpg | companion frame | CC BY 2.0 | Not inspected |
| Commons: Roof Peak in Machu Picchu.JPG | https://commons.wikimedia.org/wiki/File:Roof_Peak_in_Machu_Picchu.JPG | Gable peak with protruding cylindrical stones that secure the thatch; 2816 x 2112; Kevstan, 9 Sep 2006 | CC BY-SA 3.0 (or GFDL 1.2+) | Description from the Commons page; not examined |
| Commons: Nacia Arkeologia Parko Ollantaytambo 23.jpg | https://commons.wikimedia.org/wiki/File:Nacia_Arkeologia_Parko_Ollantaytambo_23.jpg | Roof in the Ollantaytambo archaeological park, 7 Aug 2014, 3264 x 2448 | CC BY-SA 4.0, RG72 | Not inspected |
| Commons category | https://commons.wikimedia.org/wiki/Category:Thatched_roofs_in_Peru (one Ollantaytambo file) ; Category:Houses at Machu Picchu | | | |

Searches for photographs of the *understructure* of reconstructed roofs (Machu Picchu guardhouse interior, Inkallajta) on Commons returned nothing usable. The modeller should photograph or find interior views of the reconstructed Machu Picchu guardhouse roof and of modern Quechua thatched houses in the Sacred Valley (openly licensed images were not located).

## 5. Corrections to earlier notes

- `2026-12-07-construction-details.md` section 6 reads Cobo's "more than two codos" as describing "old royal houses". Cobo's text (tomo IV p. 167) concerns ordinary highland houses of the past and expressly excludes the Incas' stone buildings. T6 stays open; the 0.9 m parameter `town.roof.thatchCobo` there should be labelled a non-Inca-town figure.
- The same section cites Cobo "bk. IV, ch. III" after Protzen's chapter 13; Protzen's own ch. 7 notes cite "libro XIV, cap. III"; the Sevilla edition has the passage in Bk. 14 ch. 3.

## Open questions

1. Rafter and purlin diameters and spacings, and the timber species, for a documented Inca-period roof in the Cusco region (Nair et al. 2018, Chinchero, colonial but traditional; Lee 1988a).
2. Whether the ordinary kancha buildings used tripods, rafter pairs or both (Protzen: no single reconstruction fits).
3. How thick Inca-period thatch really was on stone-walled houses; whether Cobo's two codos is an accumulation of layers.
4. How ichu was laid and fixed (bundle size, courses, rope net, ridge cap); needs Gose 1991, Nair 2018, or an ethnographic text on Cusco thatching.
5. Eave overhang and whether the thatch overhung the gables.
6. Interior posts or hip structure in the open-fronted buildings and in Manyaraki Hall A (Lee 1998 reportedly: posts at Inkallacta; verify).
7. G&M pp. 300-315 (roof chapter, figs.): a scanned copy is needed.
8. A measured reflectance of dry ichu thatch, new and weathered.
9. Guaman Poma drawings of houses and storehouses beyond p. 1160, with the number of drawings that show ridge detail.
10. Photographs of the understructure of the reconstructed roofs at Machu Picchu and Inkallajta with an open licence.

## Proposed parameters

New source key (define in `src/shared/sources.js`): `lee1988` = Lee, Vincent R. 1988. *The Lost Half of Inca Architecture*. Wilson, Wyoming: Sixpac Manco Publications (as relayed by Protzen 2014 ch. 13; not read directly). Existing keys used: `protzen2014`, `cobo1895`, `cobo1653`. Cobo tomo IV pp. 164-168 is `cobo1895` (Sevilla ed.).

```json
[
  { "key": "town.roof.rafterDiameter", "label": "Rafter (round timber) diameter, ordinary house", "value": 0.1, "unit": "m", "status": "choice", "source": "protzen2014", "note": "No measured Inca rafter diameter found. Scale anchors: corner stakes 8-12 cm (ch. 13), floor beams 18-25 cm (ch. 13). Alder (Alnus jorullensis) assumed; Cobo bk. 14 ch. 3 says house timber was thin poles and canes." },
  { "key": "town.roof.rafterSpacing", "label": "Rafter pair spacing along the ridge", "value": 0.65, "unit": "m", "status": "inferred", "source": "protzen2014", "note": "Inferred from outer gable-peg spacing 65 cm (ch. 13, P31-P33); loop spacing 90 cm is the alternative. Low confidence." },
  { "key": "town.roof.ridgePoleDiameter", "label": "Ridge pole diameter", "value": 0.15, "unit": "m", "status": "choice", "source": "lee1988", "note": "Lee's reconstruction has a ridge beam in the gable-tip notches (Protzen ch. 13); no diameter given." },
  { "key": "town.roof.purlinSpacing", "label": "Spacing of cross poles or lath under the mat", "value": 0.3, "unit": "m", "status": "choice", "source": "cobo1895", "note": "Cobo tomo IV p. 167: canes or rods and brush woven over the beams with thin cords. Spacing not documented." },
  { "key": "town.roof.rafterOverhang", "label": "Rafter projection beyond the wall face (eave overhang)", "value": 0.5, "unit": "m", "status": "choice", "source": "protzen2014", "note": "Not documented. Ledge on the wall head (Lee via Protzen ch. 13); Squier's 'heavy fringe outside the walls' at Azangaro (G&M p. 311 via Protzen). Gable slope head set back 25 cm from the wall edge at P31-P33." },
  { "key": "town.roof.thatchThickness", "label": "Thatch thickness at eave and at ridge", "value": [0.3, 0.2], "unit": "m", "status": "choice", "source": "cobo1895", "note": "T6. Cobo's 'mas de dos codos' (about 0.85-1.1 m) is for old ordinary highland houses (tomo IV p. 167), not stone Inca houses. 0.35 in the code stays within a reasonable range." },
  { "key": "town.roof.thatchAlbedoNew", "label": "Albedo of new or patched ichu thatch", "value": [0.3, 0.22, 0.1], "unit": "linear RGB", "status": "choice", "source": "protzen2014", "note": "Unmeasured. Dry golden straw. Registry town thatch albedo [0.19, 0.15, 0.08] is the middle of the new and weathered values." },
  { "key": "town.roof.thatchAlbedoWeathered", "label": "Albedo of weathered ichu thatch", "value": [0.16, 0.13, 0.09], "unit": "linear RGB", "status": "choice", "source": "protzen2014", "note": "Unmeasured. Grey-brown weathered straw; darker with soot underneath." },
  { "key": "town.roof.cornerStake", "label": "Diagonal corner stakes: diameter, height above floor", "value": [0.1, 2.0], "unit": "m", "status": "measured", "source": "protzen2014", "note": "Ch. 13 'Otros detalles': 8-12 cm diameter, about 2 m above ground, length 0.3-1.3 m, in clay-mortar masonry only (Fortaleza Building N, four corners)." },
  { "key": "town.roof.tieLoopSpacing", "label": "Tie loops (horquillas) along the gable slope", "value": 0.9, "unit": "m", "status": "measured", "source": "protzen2014", "note": "Ch. 13 (Pinkuylluna P31-P33): about 90 cm on both halves of the slope, eyes boxed flush; outside pegs 12 cm x 20 cm at 65 cm (already in the registry)." },
  { "key": "town.roof.gableSetback", "label": "Outer gable slope head set back from the wall face", "value": 0.25, "unit": "m", "status": "measured", "source": "protzen2014", "note": "Ch. 13, P31-P33." },
  { "key": "town.roof.hallRafterLength", "label": "Manyaraki Hall A rafter length", "value": 12, "unit": "m", "status": "sourced", "source": "protzen2014", "note": "Ch. 13: 'vigas de casi 12 metros'; ridge about 10 m above eaves, roof surface over 800 m2." }
]
```

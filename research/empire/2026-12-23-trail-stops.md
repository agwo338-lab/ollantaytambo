# Stops between Ollantaytambo and Machu Picchu: findings and designs

2026-12-23. Scope: the Inca sites along the built roads that have no structures in the
model, and plans for a builder. Earlier runs: [urubamba-inca-roads](2026-12-10-urubamba-inca-roads.md)
(course), [inca-road-principles](2026-12-22-inca-road-principles.md) (road fabric),
[intipunku-and-inca-bridge](../machu-picchu/2026-12-23-intipunku-and-inca-bridge.md) (not repeated here).

Plans: `data/regions/urubamba/stops/*.json` (schema in its README). Drawings:
`research/empire/figures/stops/*.svg`, redrawn from the sources; no published figure or
photograph is committed. Outlines from OpenStreetMap are © OpenStreetMap contributors, ODbL 1.0.

## Sources

- **F** Fejos, P. 1944. *Archeological Explorations in the Cordillera Vilcabamba.* Viking Fund
  Publications in Anthropology 3. Read in full, pp. 20-55, from a scanned copy; figures by number.
- **P1, P2** Bastante, J. M. (ed.) 2020. *Machupicchu. Investigaciones interdisciplinarias*, vols I-II.
  DDC Cusco. <https://www.machupicchu.gob.pe/documents/2020/12_diciembre/MACHUPICCHU-INVESTIGACIONES-INTERDISCIPLINARIAS-TOMO-II.pdf>
- **Ch** Bastante, J. M., Sieczkowska, D. and Deza, A. "Investigaciones en el monumento arqueológico
  Chachabamba". <https://www.machupicchu.gob.pe/wp-content/uploads/2022/02/29-Art.-Investigaciones-en-el-monumento-arqueol%C3%B3gico-Chachabamba.pdf>
- **Q** Page on the Q'ente complex (a travel firm; weak).
  <https://www.cuscoperu.com/en/travel/inca-trail/archaeological-centers/archaeological-complex-of-qente>
- **PA** Page on Paucarcancha (a travel firm; weak). <https://www.incatrailmachu.com/en/travel-blog/paucarcancha-archaeological-site>
- **OSM** OpenStreetMap, read 2026-12-23 through its map API.

Not reached: Kendall's Cusichaca studies (1974, 1976, 1985), Bingham's 1913-1930 plates (not reread),
the COPESCO restoration reports. Wikidata, Wikimedia Commons and Openverse refused requests
(HTTP 429) and were left alone; photographs come from Flickr under open licences.

## The stops

Positions are OSM or survey coordinates (WGS84). "Road" is the distance from the built road's line.
"Tile" is the Machu Picchu tile (30 m DEM, forest lowered; terrain v2 has 1 m heights along roads
and 4 m images inside its detail box); "corridor" is the 45 m grid. Ground figures are from
`tools/stops/ground.mjs`.

| Stop | lat, lon | alt. (m) | road (m) | ground | plan | evidence |
|---|---|---|---|---|---|---|
| Wiñay Wayna | -13.19295, -72.53656 | 2650-2670 (F, OSM) | 83 | tile, detail box; 34° | yes | good: OSM terraces, F sketch, photographs |
| Phuyupatamarka | -13.20622, -72.53168 | 3580-3620 (model, OSM) | 16 | tile; 28° | yes | very good: F scaled plan, OSM |
| Patallaqta | -13.23123, -72.42503 | about 2630 (model) | 52 | corridor; 22° | yes | fair: OSM outlines, photographs |
| Sayacmarca | -13.22801, -72.51692 | about 3590 (model) | 151 | tile; 40° | yes | very good: F scaled plan |
| Runkurakay | -13.22835, -72.50153 | 3755 (F), 3760 (site sign) | 21 | tile; 27° | yes | very good: F plan, OSM within 2 m |
| Chachabamba | -13.18640, -72.51032 | 2170 (Ch, P2) | 2900 | tile; 8° | yes | the best: survey plan |
| Conchamarca | -13.22675, -72.51562 | about 3560 (model) | 20 | tile; 44° | yes | good: F scaled plan |
| Intipata | -13.18614, -72.54131 | 2790-2910 (F) | 10 | tile, detail box | no | F plan (48 terraces) |
| Choqesuysuy | about -13.188, -72.531 (P2 grid) | not fixed | about 500 | tile, detail box | no | survey plan in P2, not yet traced |
| Wayllabamba | -13.25745, -72.44368 | not fixed | 51 | corridor | no | no plan found |
| Paucarcancha | -13.28038, -72.45037 (Wikidata) | 3133 (PA) | 1770 | corridor | no | no plan found |
| Qoriwayrachina (Km 88) | -13.22480, -72.43358 (hamlet) | not fixed | 190 | corridor | no | no plan found |
| Salapunku (Km 84) | not fixed | 2625 at its foot (P1) | not fixed | corridor | no | no plan found |

### What stood at each

**Wiñay Wayna** (OSM way 153870610). Over forty terraces counted and perhaps twice as many; about
thirty house or storage buildings and fifteen baths on a spur north of a stream (F 49). Upper group on
a wall of the largest, finely fitted polygonal blocks of the area; a double-jamb gateway, a few steps, a
small court; a very wide rectangular house with two doors, niches, outside pegs and once two storeys;
facing it a building with a semicircular back, open front and niches; two small buildings and two baths
to the west (F 50-51). A long stair with a row of ten baths joins the lower group (F 49-50): south side,
rectangular gabled houses with one door facing south-east, at least two with attics shown by beam
holes; three baths beside the upper two; north side, rooms on terraces with windows to the canyon,
gabled side walls and an open back to a passage, roofing of the passage unknown; a small plaza with
open-fronted buildings north and west; a winding passage to a walled lookout terrace ending in a ledge
(F 51). Photographs show the gables standing and pale coursed stonework (fl-4523129867,
fl-8330877894). Use in May 1520: taken as in use; F reports only Cuzco Plain ware.

**Phuyupatamarka** (OSM way 770646875). Fifteen buildings in four house groups, a terrace house, two
plazas, six baths, two roads, 21 stairs, two masonry channels for the stream, three walled caves and a
round lookout 100 m above (F 20-28). Plaza 1 paved with decomposed granite round a carved boulder
with two seats a side; Plaza 2 a smoothed outcrop held by a finely fitted curved wall. Groups 1 and 2:
one rectangular house each, door to the valley, niches, three pegs on the back wall, outbuildings and
an enclosure running to a rounded point with three windows. Groups 3 and 4: irregular curved
buildings on ledges. White granite in rough courses, walls vertical, ending level at 1.5-2.5 m, so
presumably hipped roofs (F 23). Terrace walls 0.60-0.74 m thick, battered 15-20° (F 28). The lower
road is the main one, paved, stepped, with a slab bridge (F 25). Cuzco sherds (F 28): in use.

**Sayacmarca** (OSM ways 614953139; node 1112551949). Twenty-one rooms and three baths on a
narrow spur, three or four terraces on the north (F 29-33). Entrance from the east into a court; on its
west a large curved building, probably roofed, with small windows in the curved back; a masonry
channel from a spring along the south. Five house groups; only group 2 has gables with pegs; group 2
has an alcove with four niches, one with a stone basin sill, and drilled door posts; a carved white
granite boulder beside it; group 4 has seven buildings round the largest court, a double-door north
building and open-fronted ones; stairs with stone handholds; spouts draining terrace to terrace.
In use: inferred.

**Conchamarca**. Three rectangular houses in an enclosed court on the second terrace above the road,
200 m north of Sayacmarca (F 52, Fig. 14), with niches and a small back room with a stair. Plan only;
roofs and heights are inferred.

**Runkurakay** (OSM way 474039357). A round building about 20 m across with one entrance, five
rooms about a round court, interior niches and no bar holds; a rectangular house some 20 m south-east
(F 53-55, Fig. 15). Below the pass, south of a stream. Roof not recorded. Use: a post on the road,
inferred (open question R8).

**Patallaqta** (OSM way 157865854; also Llaqtapata). A gridded block of fieldstone houses with gable
ends, niches and small windows on a flight of broad terraces above the Kusichaka, with high winding
walls toward the river (photographs fl-15984307869, fl-15548006764). OSM maps 31 buildings in the
block; the photographs show more rooms than that, joined into compounds. Kendall found regular
kanchas here (cited in P1) and terraces producing well beyond local need (cited in P2). A round-walled
structure on rock by the river (OSM way, about 13 m) is taken to be Pulpituyoq; that identification is
unsourced. **Willkaraqay**, on the shelf to the south-east: more than thirty enclosures and a
semicircular tower (Q, weak); OSM traces its walls, which the plan uses. Use in 1520: farming
settlement, inferred from the Late Horizon date of Kendall's work (second-hand).

**Chachabamba**. Four sectors, 2.8 ha; in sector A a carved granite outcrop with steps and two altars,
walled on three sides and open to the plaza and Salkantay; fourteen baths, seven a side, fed by stone
channels; a double wayrana between two courts; two building phases; textile work and maize (Ch).
Fejos saw: a small stuccoed building on top of the boulder; a two-storey gabled central building with a
partition, open fronts with a central pier and four windows; matching flanking buildings with a pillar,
four windows, four niches an end, gables with pegs; on the upper plaza, 1.5 m higher, gabled houses
with one wide door; storerooms; a round reservoir; late Cuzco Inca pottery (F 37-41). The plan's
assignment of Fejos's buildings to the survey's numbered rooms is this run's reading (rooms 3 and 5
flanking, 4 and 8 the double wayrana, 10 and 11 the wide-door houses); confidence medium-high.
Wall heads restored 1995-97 (Ch). In use in 1520: yes (Ch).

**Intipata** (not designed). 2790-2910 m; 48 terraces mapped, averaging 2.5 m wide, four sunk stairs,
six house groups of 23 buildings (two mirrored pairs; three two-storey gabled houses), one bath and
channel, step-stones in zigzags; no road found (F 33-37, Fig. 10). Seen from the trail as a bare flight of
terraces: the terraces alone would give most of its effect.

**Choqesuysuy** (not designed). Two ornamental facades, six house groups of about 25 rooms, six
baths and a fountain with a granite slab basin, 23 terrace rows east of the gully and 24 west, round
pits, a lookout; three building phases (F 41-49, Fig. 12). P2 prints a georeferenced survey plan
(Figure 2 of its chapter; UTM 18S 767550-767800 E, 8540600-8540850 N) with kanchas, 27 round
structures and five fountains: the next design to make.

**Wayllabamba, Paucarcancha, Qoriwayrachina, Salapunku** (not designed). Paucarcancha: rectangular
rooms with niches and battered walls, a trapezoidal door, terraces (PA, weak). Salapunku: rock art and
a walled site, excavated by the Machu Picchu programme (P1, P2); no plan read. Kusichaka burials at
Paucarcancha and Patallaqta are noted in P1. No plan of Wayllabamba or Qoriwayrachina was found.

**The upper road and small places.** Above Intipata: the "Fortress", two well-built houses on
consecutive terraces, and a ruin on the ridge (F 51-52). Between Phuyupatamarka and Sayacmarca: one
gabled, half-sunk house with niches, the road passing its door on steps; its thatch in 1940 was modern
(F 52). Above Phuyupatamarka: a round lookout terrace (F 28). None has a position good enough to build
from; the house could be placed by eye on the road.

## Modern work to leave out

Modern thatch (the isolated house); rebuilt wall heads at Chachabamba (Ch) and, unsourced, at
Wiñay Wayna and Patallaqta; handrails, camps and toilets (OSM buildings east of Phuyupatamarka and
the hamlets south and north-east of Patallaqta are modern and are not in the plans); the stone stairs
below Phuyupatamarka are of unsettled date (R13).

## Build order

Ranked by what is seen from the road and the sites, the evidence, and the work.

1. **Wiñay Wayna.** The most seen from the last day's road, in the detail box; terraces already
   traced. Most work: some 25 terrace walls, 17 buildings, baths.
2. **Phuyupatamarka.** The road runs through it; baths and curved terraces; scaled plan.
3. **Patallaqta.** First thing seen on the trail and in a flight down the valley; needs the corridor's
   ground dressed; the terraces give most of it cheaply.
4. **Sayacmarca**, with Conchamarca. A silhouette on its spur; scaled plan.
5. **Runkurakay.** Small and cheap: the best first trial of a builder for these plans.
6. **Chachabamba.** Best evidence, but in the valley bottom with no built road to it.

### Build notes

Common: nothing reads the plans yet, but as files under `data/` they already change the input
hash of all three bake targets; until a builder reads them, `tools/bake/cache.mjs` could leave
`data/regions/*/stops/` out. Build plans as parts (a part a stop, under `tools/bake/parts/`), footprints claimed so that
forest and roads keep out; anchor each plan's datum to the model at its origin; level the ground under
buildings and courts as the town's platforms do, and let terrace walls take their feet from the ground
where it lies below the planned foot. The 30 m DEM cannot hold a terrace: the walls must carry the
steps, with fill behind each. `ground.medianGroundMinusPlan` and `rmsAfterShift` in each plan say how
far the model's ground is from the plan (worst at Sayacmarca, 13 m rms, a knife-edge spur the DEM
rounds off: its outer walls need footings drawn down to the ground).

- **Wiñay Wayna:** terraces first, top to bottom, cutting them where a building stands; add walls
  between the traced ones where the step exceeds 3.5 m; then the lower group's gabled shells, the upper
  group on its polygonal wall (needs the fine-polygonal stone map), the stair and baths; check the view
  from Intipunku's road.
- **Phuyupatamarka:** move the built road onto `lower-road` (change the route guide) before anything;
  then the two plazas and baths with water, the curved terraces, the houses.
- **Patallaqta:** move the road below the outer wall; build the traced walls, then fit the nine
  interpolated terraces to the corridor ground; houses last, as one tile with levels of detail.
- **Sayacmarca:** platform per house group, the curved building, the boulder, channel; stairs with risers
  from the built levels.
- **Runkurakay:** level a disc of 11 m radius; ring walls, ring roof sectors, the house.
- **Chachabamba:** the ground is nearly right (1 m rms); needs a path to it, which the model lacks.

## Photographs looked at

Downloaded to `data/raw/photos/<stop>/` (not committed). The Chachabamba one is labelled so by its
uploader and fits the description, but is not confirmed.

| stop | page | author | licence | title |
|---|---|---|---|---|
| chachabamba | https://www.flickr.com/photos/63704136@N00/31031216441/ | WasifMalik | CC BY 2.0 | The Chachabamba ruins in Peru |
| intipata | https://www.flickr.com/photos/17616316@N00/4289454400/ | Emmanuel Dyan | CC BY 2.0 | Intipata, Inca Trail (Third Day), Peru |
| intipata | https://www.flickr.com/photos/7831824@N04/44341687854/ | Bex.Walton | CC BY 2.0 | Intipata Inca site |
| intipata | https://www.flickr.com/photos/49293046@N08/4523128483/ | Bex.Walton | CC BY-SA 2.0 | The Intipata terraces |
| intipata | https://www.flickr.com/photos/49293046@N08/4523129193/ | Cédric Liénart | CC BY-SA 2.0 | Inca ruins of Intipata |
| intipata | https://www.flickr.com/photos/24265317@N00/8265816796/ | Emmanuel Dyan | CC BY 2.0 | View from Intipata |
| intipata | https://www.flickr.com/photos/18519136@N00/8329800499/ | Cédric Liénart | CC BY 2.0 | Intipata |
| patallaqta | https://www.flickr.com/photos/21822583@N08/15548006764/ | John Hayes (gravelboy) | CC BY 2.0 | Inca Trail Patallacta 1 |
| patallaqta | https://www.flickr.com/photos/21822583@N08/15984307869/ | CMoravec | CC BY 2.0 | Inca Trail Patallacta 2 |
| patallaqta | https://www.flickr.com/photos/17616316@N00/4288275701/ | Emmanuel Dyan | CC BY 2.0 | Patallacta, Inca Trail (First Day), Peru |
| patallaqta | https://www.flickr.com/photos/17616316@N00/4288286697/ | Emmanuel Dyan | CC BY 2.0 | Patallacta, Inca Trail (First Day), Peru |
| patallaqta | https://www.flickr.com/photos/30884221@N02/4308307873/ | AHLN | CC BY-SA 2.0 | Patallacta |
| patallaqta | https://www.flickr.com/photos/24265317@N00/8264743483/ | James Preston | CC BY 2.0 | Patallacta |
| phuyupatamarka | https://www.flickr.com/photos/91725525@N00/325118904/ | dgynn | CC BY 2.0 | Phuyupatamarca |
| phuyupatamarka | https://www.flickr.com/photos/32357017@N03/3653485681/ | Anthony Letmon | CC BY 2.0 | 66 |
| phuyupatamarka | https://www.flickr.com/photos/30884221@N02/4321441813/ | celineon | CC BY-SA 2.0 | Cloud-Level Town |
| phuyupatamarka | https://www.flickr.com/photos/23228996@N05/4385512534/ | Xtremizta | CC BY 2.0 | ¡Phuyupatamarca-queopariu! |
| phuyupatamarka | https://www.flickr.com/photos/35237097169@N01/44381863/ | John Hayes (gravelboy) | CC BY-SA 2.0 | Phuyupatamarca |
| phuyupatamarka | https://www.flickr.com/photos/38959579@N00/516664485/ | celineon | CC BY 2.0 | P1030243 |
| phuyupatamarka | https://www.flickr.com/photos/30898991@N06/8131953341/ | mmmaps | CC BY 2.0 | 2256_Phuyupatamarca_LookingDown |
| phuyupatamarka | https://www.flickr.com/photos/30898991@N06/8131980068/ | mmmaps | CC BY 2.0 | 2257_Phuyupatamarca_LookingUp |
| runkurakay | https://www.flickr.com/photos/96739854@N00/24561591905/ | robertluna3 | CC BY 2.0 | Runkurakay |
| runkurakay | https://www.flickr.com/photos/41488773@N00/5541402409/ | John Hayes (gravelboy) | CC BY 2.0 | Runkurakay |
| runkurakay | https://www.flickr.com/photos/62177177@N08/6219367579/ |  | CC BY 2.0 | Inca Trail 388 |
| runkurakay | https://www.flickr.com/photos/97788971@N00/7408429754/ | kvn.jns | CC BY 2.0 | Runkurakay |
| runkurakay | https://www.flickr.com/photos/30898991@N06/8131914651/ | Iancochrane | CC BY 2.0 | 2211_RunkuRakay |
| runkurakay | https://www.flickr.com/photos/18519136@N00/8330818240/ | John Hayes (gravelboy) | CC BY 2.0 | Runkurakay |
| sayacmarca | https://www.flickr.com/photos/30783433@N06/4210661488/ | Julie Edgley | CC BY-SA 2.0 | The Oval Room at Sayac Marca |
| sayacmarca | https://www.flickr.com/photos/30884221@N02/4310622119/ | Julie Edgley | CC BY-SA 2.0 | The Dramatic Setting of Sayac Marca |
| sayacmarca | https://www.flickr.com/photos/78904630@N08/52391485405/ | sufw | CC BY-SA 2.0 | Sayacmarca Inca site, Inca Trail, Peru |
| sayacmarca | https://www.flickr.com/photos/7942389@N04/6075094961/ | sergejf | CC BY-SA 2.0 | Sayacmarca ruins |
| sayacmarca | https://www.flickr.com/photos/7942389@N04/6075631982/ | sufw | CC BY-SA 2.0 | Sayacmarca ruins at sunrise |
| sayacmarca | https://www.flickr.com/photos/7942389@N04/6075634034/ | sergejf | CC BY-SA 2.0 | Sayacmarca ruins |
| sayacmarca | https://www.flickr.com/photos/89075592@N00/8235732703/ | Nagyman | CC BY-SA 2.0 | Sayacmarca |
| sayacmarca | https://www.flickr.com/photos/89075592@N00/8235733319/ | Nagyman | CC BY-SA 2.0 | Sayacmarca |
| winay-wayna | https://www.flickr.com/photos/75484543@N00/15973066668/ | shri_ram_r | CC BY 2.0 | inca-trail-day3-48 |
| winay-wayna | https://www.flickr.com/photos/27237408@N03/16172406776/ | elbragon | CC BY-SA 2.0 | Wiñay Wayna |
| winay-wayna | https://www.flickr.com/photos/23228996@N05/4384742913/ | shri_ram_r | CC BY 2.0 | Wiñay Wayna |
| winay-wayna | https://www.flickr.com/photos/23228996@N05/4384743761/ | kvn.jns | CC BY 2.0 | Wiñay Wayna |
| winay-wayna | https://www.flickr.com/photos/23228996@N05/4385507562/ | Cédric Liénart | CC BY 2.0 | Vista de Wiñay Wayna |
| winay-wayna | https://www.flickr.com/photos/49293046@N08/4523129867/ | kvn.jns | CC BY-SA 2.0 | Inca ruins of Wiñay Wayna |
| winay-wayna | https://www.flickr.com/photos/89075592@N00/8236832152/ | apardavila | CC BY-SA 2.0 | Wiñay Wayna |
| winay-wayna | https://www.flickr.com/photos/18519136@N00/8330877894/ | shri_ram_r | CC BY 2.0 | Wiñay Wayna |

## Open questions

Carried in the ledger as TS1-TS12; they extend R5, R8, R13, R16 and R20.

1. Patallaqta: a surveyed plan of the block and terraces (Kendall).
2. The built road crosses terraces at Phuyupatamarka and Patallaqta: new route guides.
3. True altitudes on the ridge, against the model's and OpenStreetMap's.
4. Roofs at Runkurakay, Phuyupatamarka and Sayacmarca.
5. A measured plan of Wiñay Wayna (Fejos's is a sketch at small scale).
6. Plans of Salapunku, Paucarcancha, Wayllabamba, Qoriwayrachina.
7. Chachabamba: which breaks in the survey are doors or windows; rooms 1, 2 and 12; the circles of sector B.
8. Pulpituyoq's identification.
9. Sayacmarca's orientation (Fejos's arrow against the OSM outline).
10. Which ridge sites were occupied in 1520: no excavated dates seen.
11. Choqesuysuy: trace the P2 survey.
12. How a traveller reached Chachabamba and Choqesuysuy in the model, which has no road to them.

## Proposed parameters

```json
[
  { "key": "stops.wall.thickness", "label": "House wall at the trail sites", "value": 0.65, "unit": "m", "status": "measured", "source": "fejos1944", "note": "Read from the scaled plans, Figs. 3, 9, 14, 15: 0.6-0.85 m" },
  { "key": "stops.wall.height", "label": "House wall to the eave", "value": 2.3, "unit": "m", "status": "measured", "source": "fejos1944", "note": "1.5-2.5 m at Phuyupatamarka (p. 23)" },
  { "key": "stops.terrace.thickness", "label": "Terrace wall", "value": 0.68, "unit": "m", "status": "measured", "source": "fejos1944", "note": "60-74 cm (p. 28)" },
  { "key": "stops.terrace.batter", "label": "Terrace batter from vertical", "value": 17, "unit": "deg", "status": "measured", "source": "fejos1944", "note": "15-20 degrees (p. 28); Wiñay Wayna drawn steeper, 12, a choice" },
  { "key": "stops.niche.sill", "label": "Sill of a niche above the floor", "value": 1.1, "unit": "m", "status": "inferred", "source": "fejos1944", "note": "Door-post drillings at 1.05 m beside niches at Sayacmarca (p. 31)" },
  { "key": "stops.roof.pitch", "label": "Gable roof pitch", "value": 55, "unit": "deg", "status": "choice", "source": "choice", "note": "Gables stand at Wiñay Wayna and Chachabamba; pitch not measured in this run" }
]
```

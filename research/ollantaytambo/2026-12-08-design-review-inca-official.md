# Design review in the voice of an Inca official (research notes, 2026-12-08)

A review of the model as it stands today (commit b2d2c68 on the branch, bake
served at localhost:4173), written as a steward of the royal estate would
react to it, then assessed out of character. Basis: the 27 screenshots of the
first review set, 30 further views taken for this note (plaza, gate, hall,
courts, house floors, river, town edges, low aerials), ART-DIRECTION.md, the
parameter registry, the encyclopedia and the research notes, in particular
the three of today on walls, roofs and kancha entrances.

Sourcing: I had no library access during this run beyond what the repository
already holds. Citations are bibliographic references I know; page numbers are
given only where the repository's own notes give them. Anything I state from
memory without being able to point to a passage is marked **recollection**.
Confidence is high / medium / low for the historical claim, not for the
screenshot observation.

No files other than this one were changed. The index (`research/README.md`)
and the ledger (`OPEN-QUESTIONS.md`) still need this note merged.

## 1. Walk-through (the steward speaking)

**The road.** I come up from the bridge on the great river and I do not know
where I am. The valley floor is one skin of pale sand from mountain to
mountain. Where are the walls of the fields? Where are the terraces of the
Inca, with the maize stubble and the stooks, the canals running along their
feet? There is no road under my feet, no wall of niches along the way in, no
bridge behind me. The town stands on the sand like a box a trader has set
down. Even the Patakancha is a blue stain on the ground with no bed and no
walls to hold it.

**Looking up.** I look west for the house of the Sun and the great
stairs of terraces below it, and there is a round bare hill, soft as a dune of
the coast. I look east at Pinkuylluna for the storehouses, which every child
here can point to, and there is a dark smooth slope. The mountains have no
rock in them.

**The plaza.** It is the right place and the halls stand where they should,
long, many-doored, facing the open ground. But the ground is empty in the way
a threshing floor is empty. A paved lane with a kerb runs through the middle of
it as if the plaza were two fields with a path between. One hall is red and
its twin is yellow; who ordered that? People kneel on the open ground with
their hands held out before them; that is not how we sit, and I do not know to
whom they are praying. An old man with yellow hair holds a staff. The llamas
and their drivers are right. Nobody is counting the loads, and this is an
estate: nothing moves here that is not knotted on a cord.

**A street.** Narrow, walled, the water running at the foot of the wall: this
is home, this is good. But the walls are smooth mud from the ground up, the
colour of a ripe squash, without a stone showing; where is the fitted stone at
the foot of the wall, as high as my chest, that the masons spent years on? The
tops of the walls are flat and bare to the rain. The gate has its double jamb,
but it is made of the same mud as everything else.

**A kancha.** Inside, the court is a hillside. I stand at the door of one
house and look down on the threshold of the one opposite. No Inca mason leaves
a court like this; we cut and fill until the ground is level and step it where
we must. The houses are right in their places, the open hall behind the gate,
the two long houses facing, the tall house at the back. The maize on its mat
is right, and the woman at the grinding stone. But it is the hour of the
morning meal and not one roof is smoking, no one is eating, no jar of chicha
stands open. The roofs are the yellow of new straw on every house in the town
at once, as if the whole town had been thatched yesterday, and their edges are
cut square like adobes. Against the wall lean great pale clubs taller than a
man; if those are maize stalks I have never seen maize.

**A house.** Dark. That is right, a house is dark, and I am glad of the niches
and the stove behind the door. But this is the dark of a sealed tomb. My eyes
would open to it in a few breaths, and there would be a glow at the mouth of
the stove and a blue haze under the thatch with the sun cutting through it
from the door.

**The valley.** No smoke anywhere, no field, no herd on the slopes, no one on
the roads, in the fifth week of the war. The estate feeds the army at Cuzco.
The roads should be busy.

## 2. Findings

Ranked by how much each would jar him and how costly it becomes to change
later. S = small (hours), M = medium (a day or two), L = large (several days
or a research run first).

### A. Structural

**1. The town stands alone on a bare plain: no terraces, no field walls, no
road, no bridge.**
- Sees: views 08, 10, `m-arrive-south`, `r-north-edge`. The kancha blocks end
  in a raw edge on smooth tan ground. The ground-cover model paints "fields"
  as albedo only.
- Reaction: "This is not the estate. Where are the andenes?"
- Expects: walled terraces on the fan around and below the town, stepping to
  the Urubamba; field walls and canals; the road from the bridge with the long
  niched wall; terrace walls against the town on the south and east.
- Assessment: **high**. Protzen devotes whole chapters to the terrace systems
  of the valley floor and the fan (the encyclopedia's own *Inca town planning*
  cites him: terraces "cover the Patakancha fan on which the town stands").
  Pedro Pizarro's account of the attack on Tambo describes the Spaniards
  facing high terraces full of defenders (Pizarro 1571; read by the people-1536
  run). The repository already holds values: Maskabamba terrace walls average
  2.90 m, the wall above Laris Calle 2.46–2.60 m (Valer 2024, ledger D3). The
  Avenida de las Cien Ventanas is in `landmark-coordinates`. The ledger marks
  D2/D3 open, but the absence is the single largest departure from the place.
- Change: before more detail goes into the houses, add a `terrace` feature
  kind and trace (from OSM/imagery, coordinates only) at least: (a) the
  terrace wall east of Laris Calle, (b) the terraces south of the town down
  to the Cien Ventanas line, (c) the Cien Ventanas wall itself, (d) the main
  road line from the bridge to the south-east corner of the town as a 3–4 m
  earth road between field walls. Walls 2.5–2.9 m, fieldstone, status
  `sourced` for heights, `inferred` for lines traced from the present
  landscape. Give harvested terraces stubble and stooks (Guaman Poma's May and
  June pages, already cited in daily-life §3.1). Effort: **L**. Even a coarse
  first pass (walls as extruded lines on the edited ground) removes the "box
  on sand" look.

**2. Temple Hill, the Pumatallis terraces and the Pinkuylluna storehouses are
absent.**
- Sees: `k-west-templehill`, `l-east-pinkuylluna`, 09. Both hills are smooth
  30 m DEM.
- Reaction: "Where is the house of the Sun? Where are the qollqa?"
- Assessment: **high** that both existed and dominated every view from the
  plaza. The repository knows this (temple-hill article: "not yet modelled").
  For the storehouses Protzen ch. 5 gives plans and gable details (already
  mined in the roof note: P31–P33 loops, pegs). I rank it second only because
  it is already planned.
- Change: do not wait for D1/D2 to be fully answered. Place massing first:
  the Pumatallis flight as 17 or so stepped terraces (count to be checked
  against Protzen Fig. 3.2; **recollection**, low on the number), the
  platform outline, and the Pinkuylluna qollqa as long narrow gabled buildings
  stepping up the slope at their surveyed positions (`landmark-coordinates`),
  thatched, status `inferred` for form and `choice` for anything not on a
  plan. The storehouse silhouettes on the cliff are what a resident would
  look for first. Effort: **L** (massing **M**).

**3. The courts are hillsides (0.9–6.5 m fall, median 2.8 m); the western
blocks tilt at about 13 %.**
- Sees: `a-court3-objs`, 04-court-20-a, `q-court20-down`: ground heaving
  between houses, platforms blended into slopes. Camera heights give 2848.1 m
  on Pata Calle and 2854.5 m one street east, about 6 m in 50 m.
- Reaction: "No one builds a court on a slope. Cut it level."
- Assessment: **medium–high** that this is a data artefact, not the town. The
  model's own sources say the esplanade "keeps a gentle fall" and Valer's
  channels fall 2–5 cm/m *along* the long streets; that gives 0.4–1.0 m over a
  20 m court lengthwise and almost nothing across. A 13 % cross-fall in the
  western column is the 30 m DEM smearing the Patakancha's bank into the town.
  The log rejected "one level per court" because it needed 3 m cuts; the cuts
  are large only because the base surface is wrong. Pata Calle's name (*pata*,
  terrace or ledge) fits a street on the edge of a retained platform above the
  river (**recollection** for the retaining wall on the river side; medium).
- Change: add a `surface` edit for the whole esplanade: a smooth surface
  fitted to the street-node elevations of the *eastern and central* long
  streets, constrained to fall 2–5 cm/m to the SSW along the grid's long axis
  and at most 1 cm/m across it, extended west to Pata Calle; take up the
  difference with a retaining wall (2–4 m, fieldstone) on the west side of
  Pata Calle above the river. Then one level per court becomes cheap (cuts
  under 0.5 m) and the platform/apron device can shrink to a sill step. New
  parameters below. Effort: **M**. This should precede the wall and gate work,
  because sill heights and the dressed-base height hang on it.

**4. The mountains are dunes.**
- Sees: every wide view. Slopes are smooth, with blurred 10 m colour, no
  rock, no scree, no terracing; shaded Pinkuylluna is a featureless dark mass.
- Reaction: "These are not my mountains; these are the sand hills of the
  Yungas."
- Assessment: **high** as an observation of the place (Pinkuylluna and the
  Temple Hill spur are bare rock faces and cliffs); the DEM cannot carry it.
- Change: within the art direction (no post effects), add sub-grid relief to
  the terrain mesh near the town: displace by slope-keyed noise where slope
  exceeds about 35°, and modulate albedo between the measured class value and
  a rock value by slope and noise (status `choice`, recorded). Keep the
  Sentinel means so the measured reflectance survives on average. Effort:
  **M**.

**5. Northern blocks split north–south.**
- The entrances note ranks the current N–S split last ("no support in the
  text") and prefers W/E compounds divided by a N–S alley with a channel, with
  open ground in their southern parts and gates straight into the court.
- Reaction in character: "A house yard is entered from the long street where
  the water runs, as everywhere in this town."
- Assessment: I agree with the note's option 1 plus the block-15 type for
  14–16 (**medium**; rests on Protzen's epilogue as the note reads it). One
  caution: gates straight into the court are documented elsewhere (Gasparini &
  Margolies 1980: 184–187, as the note cites), but in this town the surviving
  pattern is the gate behind hall A; keep direct gates for the north only and
  mark them `inferred`.
- Change: as the note proposes. Do it together with finding 3. Effort: **M**.

### B. Surfaces, colour, light

**6. Walls are smooth ochre mud from ground to top; no stone shows anywhere.**
- Sees: 03-street-9, `c-gate-front`, 02. Flat saturated yellow and salmon,
  untextured; the double-jamb gate is the same material.
- Reaction: "Where is the fitted stone? Who plasters over it?"
- Assessment: the walls note recommends plaster over the dressed tuff base,
  following Protzen's "probably", with medium confidence. I would hold this
  one more loosely than the note does. Arguments against full cover: the base
  is cut and fitted to 0.8–2.2 m specifically on the *outer* street faces and
  nowhere else, which is effort spent on being seen; in Cuzco fitted masonry on
  street faces was left exposed (**recollection**; Gasparini & Margolies treat
  plaster as the finish of fieldstone and adobe, not of fitted work; low–medium
  for Ollantaytambo). Arguments for: Protzen's own judgement and the flush
  junction. This is genuinely open (ledger C3). The note's compromise, a worn
  foot showing stone, is the weakest reading visually: it shows neither a
  finished stone base nor a finished plastered wall.
- Change: decide it as an explicit registry flag rather than a blend:
  `town.wall.baseExposed` = 1 on street faces (my recommendation, status
  `choice`, both views in the note), with the base height varying by block in
  0.8–2.2 m (sourced range) and plaster above. Whatever the flag, leave gate
  jambs, lintels and sills as bare dressed stone (the note agrees), and give
  plaster a low-contrast mottling and a darker splash zone. Compound-wall tops
  between buildings need a coping (a thatch-and-clay cap or flat stones); a
  flat bare top on a clay-plastered wall does not survive one rainy season
  (**recollection** of Andean practice; low on the form). Effort: **M**.

**7. Plaster colours are too saturated and assigned as a patchwork.**
- Sees: 02, `c-plaza-south`, 05: a salmon-pink cube beside a mustard one; the
  two plaza halls in different colours.
- Reaction: "The clay is the clay of this valley. Why is my neighbour's house
  another colour?"
- Assessment: two clays, pinkish red and yellow ochre, are sourced (Protzen
  via the walls note, high). How they were distributed is unknown (T4, M7).
  Random per kancha is the choice least likely to match any real rule; by
  function or by coat is more plausible (**my inference**, low). Earth
  plasters are low in chroma.
- Change: pull both albedos toward the measured soil: ochre about
  [0.21, 0.15, 0.085], red about [0.20, 0.115, 0.075] (choice). Assign by
  block for street faces (the walls note's suggestion), same colour for both
  plaza halls; allow the second clay on interiors and on individual buildings
  inside courts. Effort: **S**.

**8. Every roof is the same new-straw yellow, flat and square-edged.**
- Sees: all sunlit roofs read custard yellow, brighter than the ground;
  eaves are crisp slabs; no ridge, no courses, no variation between houses.
- Reaction: "Thatch is grey. Only a roof laid this season is yellow."
- Assessment: **medium**. Ichu weathers to grey-brown within a few years; the
  roof note itself proposes [0.16, 0.13, 0.09] for weathered and
  [0.30, 0.22, 0.10] for new, without a measurement. Rethatching was periodic
  and by household or work party, so a town shows a spread of ages
  (**recollection**; the note cites Gose 1991 unread). ART-DIRECTION asks for
  unevenness between kanchas.
- Change: make weathered the default. Per building, seeded: 70 % weathered
  [0.15, 0.125, 0.09], 20 % intermediate (the present value), 10 % recent, plus
  patches on some. Darken the upper third slightly over houses with a stove
  (smoke seeps through thatch; Cobo "ni aun respiraderos para el humo", roof
  note). Round the eave edge and the ridge (a ridge roll 0.15–0.2 m proud),
  taper thickness 0.30 to 0.20 m as the note proposes, and break the eave line
  with a slight sag. On gables with pegs, show cords from the pegs over the
  verge: tying the roof to the pegs is the function Bingham (1930) and Gasparini
  & Margolies assign them (medium). Effort: **M**.

**9. Roof-note direction: mostly right; two cautions.**
- Rafter pairs for the 2.8–4.5 m houses and tripods or frames for 6.4 m and
  the halls: agreed; no tie beams, no boards.
- Caution 1: do not spend geometry on the understructure everywhere. It is
  visible only from inside, where it is nearly black. Build it for the open
  halls A (seen from the court in daylight) and the plaza halls first.
- Caution 2: the plaza halls at 7.55 m with a 57.5° pitch have very large
  roofs; they look right. Keep the pitch. If interior posts are added, mark
  them `choice`: the note has no evidence for post holes there.

**10. Interiors are black.**
- Sees: 06-house-*-in, `i-house40-floor`: only door-lit patches visible; the
  objects on the floor cannot be seen.
- Reaction: dark is right; *this* dark is not.
- Assessment: no windows beyond 30 cm vents and no smoke outlet is sourced
  (Protzen; Cobo Bk. 14 ch. 3–4, both in the repository), **high**. The
  blackness on screen is the fixed outdoor exposure. A person, or a camera
  carried indoors, adapts by five or more stops. The art direction says "one
  exposure"; applied literally it makes a third of the modelled content
  invisible.
- Change: (a) amend ART-DIRECTION to allow one *automatic* exposure, as a
  camera has: exposure follows the log-average baked irradiance around the
  player, slowly (2–3 s), clamped to a recorded range. Physical, and not a
  grade. (b) Add the stove mouth as a small emitter in the bake for houses with
  a fire (see 14). (c) Check the interior bounce: one bounce from a door patch
  on a dark earth floor leaves far walls at zero; a second bounce indoors
  would be more honest than none. Effort: **M**.

### C. Buildings and layout details

**11. The plaza is an empty floor with a kerbed paved lane through it.**
- Sees: 01, `c-plaza-south`: a paved carriageway crossing the open plaza.
- Reaction: "A plaza is one ground."
- Assessment: nothing is known of the plaza surface (ledger T2, C1); a street
  continuing as a raised paved strip across a plaza has no parallel I know of
  (**recollection**, low–medium; Hyslop 1990 on plazas as undivided open
  spaces). I do not recommend an usnu: none is recorded at Ollantaytambo and
  the type belongs to state centres more than estates (Hyslop 1990; low–medium).
- Change: end the paving at the plaza edges; if the channel must cross, run
  it as a stone-lined channel flush with the earth. Fill the plaza with use
  rather than monuments (see 15). Effort: **S**.

**12. Great pale clubs against the house fronts; hurdles like planks.**
- Sees: 07-house-5-front, `a-court3-objs`, `q-court20-down`: the maize-stalk
  bundles (`stalks`) read as 2 m bowling pins; the cane hurdles as pale striped
  boards.
- Reaction: "What is that thing?"
- Assessment: an execution problem, not a historical one. Stalk bundles and
  cane door hurdles are both defensible (Cobo on door closures, via the
  repository's notes).
- Change: stalks as a leaning sheaf of 8–12 thin crossed cylinders with a
  tie, dull tan-green [0.20, 0.17, 0.09], 1.8–2.2 m; hurdle as visible canes
  with two or three cross ties, darker. Effort: **S**.

**13. Door proportions and the gate.**
- Doors 1.0/0.8 × 2.1 m and gate 1.6/1.35 × 2.6 m read well and Inca. Keep.
  He would miss the stone sill and the barhold/cord fasteners being visible;
  those are in the notes already. No change beyond finding 6.

### D. People, animals, life

**14. No smoke, no meal, at the hour of the morning meal.**
- Sees: no smoke anywhere; nobody eating; stoves unlit.
- Reaction: "Is the town fasting?"
- Assessment: Cobo (Bk. 14 ch. 5) and Rowe (1946) give two meals a day, the
  first in the morning at about eight or nine (**recollection** for the hour;
  medium; verify against the Spanish text the household-objects run used). The
  ledger already settles that there is no fire ban (M3) and "keeps hearth
  smoke", but none is rendered.
- Change: for 60–80 % of houses with a stove: a faint haze volume cannot be
  baked, so use (a) soot-darkened thatch above the stove (finding 8), (b) a
  thin semi-transparent smoke card or particle wisp seeping from the ridge and
  gable vents, static, low opacity, labelled `inferred`; (c) in a third of the
  courts a family group seated on the ground eating: husband and wife back to
  back (Cobo Bk. 14 ch. 5, already quoted in daily-life), pot and plates on
  the ground, a kero and an open chicha jar. This needs a ruling on whether a
  smoke card counts as an "effect"; I would argue it is content. Effort: **M**.

**15. No accounting, no water-drawing, little sign of the war.**
- Sees: plaza groups talk or sit; nobody at the channels; two officials, three
  armed men.
- Reaction: "Who is counting those loads? Who fetched the water this morning?"
- Assessment: khipu accounting of stores is as well attested as anything in
  Inca administration (Guaman Poma's drawing of the storehouses with the
  administrator holding a khipu, p. 335 [337] of the Copenhagen manuscript;
  Cobo Bk. 12; high in general, medium for the page number from memory). The
  supply channels served "consumption" (Valer, in the registry). On the war:
  the repository's reading (men levied away, no garrison) is sound; what
  follows from it is traffic *out* of the estate, not soldiers in it.
- Change: add (a) a khipukamayuq beside the llama train with a khipu in hand
  and a second man with a counting tray or pebbles, loads set down in rows;
  (b) women and children filling jars at the supply channels in Pata, Horno
  and Laris Calle (2–3 per street), carrying aryballoi on the back by a rope
  through the handles and over the lug; (c) a second train on the road once
  finding 1 exists; (d) at one hall door, sacks and bundles being stacked.
  All `choice` with the sources above. Effort: **S–M**.

**16. People kneel upright with hands held out on open ground.**
- Sees: 01, `b-plaza-west`, `f-person-close`: figures kneeling with forearms
  raised, reading as Christian prayer.
- Reaction: "That is how the bearded men pray."
- Assessment: kneeling is right for women at the grinding stone and for
  weavers. At rest, men squat with the knees drawn up under the tunic and
  cloak, and women sit on the ground with the legs together to one side or
  folded under (Guaman Poma's seated figures throughout; Rowe 1946;
  **recollection**, medium). Reverence (*mocha*) was shown standing, bowing
  with the arms stretched forward (Cobo Bk. 13; **recollection**, medium).
- Change: restrict the kneel pose to grind/weave/sort anchors; for "seated
  talking" use squat (men) and side-sit (women); lower the forearms of
  talking figures to the lap or one hand gesturing. Effort: **S**.

**17. Dress reads as blocks of bright colour.**
- Sees: a full royal-blue dress, a bright yellow child, emerald green; an old
  man whose white hair renders straw-blond.
- Reaction: "Whole cloths of blue on a woman carrying a load? And who is the
  yellow-haired one?"
- Assessment: the registry's dyed share (0.25) is reasonable; the problem is
  that dye is applied to whole garments at full chroma. Plain cloth (*awasca*)
  was mostly natural camelid colours with dyed stripes; saturated all-over
  colour belongs to fine cloth and rank (Murra 1962, "Cloth and its functions
  in the Inca state", *American Anthropologist* 64: 710–728; Rowe 1946; high
  for the distinction, medium for proportions).
- Change: commoner garments: base always undyed; the dyed colour goes to the
  belt, head cloth, shawl stripes and tunic hem/neck bands (the separate rings
  already built). Whole dyed garments only for the officials and a few women's
  shawls, at reduced chroma (indigo about [0.035, 0.05, 0.10], not screen
  blue). Grey hair albedo about [0.25, 0.24, 0.22] rather than cream. Effort:
  **S**.

**18. Only two men wear ear spools in a town of the Inca's own estate.**
- Reaction: "I see almost no one of standing here."
- Assessment: Garcilaso lists the people of Tampu among those granted the
  ear-piercing privilege, with a smaller opening and ornaments of lesser
  material (Comentarios Reales, Part 1, Bk. I ch. 23; **from memory, verify**;
  Guaman Poma also counts the Tambo among the Incas by privilege; medium).
  Protzen holds that the kanchas housed people of higher status (in the
  encyclopedia). If both hold, most adult men resident in the kanchas would
  have pierced ears with modest plugs and cropped hair with a llautu.
- Change: give all resident adult men a short crop and llautu (most have it),
  and 50–70 % small ear plugs (2–3 cm, wood or reed colour); keep large gold
  spools for the two officials. Status `inferred`, with the Garcilaso passage
  checked first. Effort: **S**.

**19. Trees look planted and foreign.**
- Sees: 03-street-2, `o-river`: narrow conical crowns on bare trunks in rows,
  reading as poplar or cypress.
- Assessment: species are argued in the landscape notes; the forms are the
  issue. Molle is broad with drooping foliage, aliso irregular and upright
  along water, chachacomo low and gnarled (**recollection**, medium).
- Change: three crown templates by taxon instead of scaled cones; cluster
  along water, none in straight lines. Effort: **S–M**.

**20. The river is paint.**
- Sees: `o-river`, `r-north-edge`: a blue-grey strip on a smooth slope.
- Assessment: the Patakancha beside the town ran (and runs) in a walled
  channel; Inca canalisation of both rivers is in the ledger (D3, Farrington
  1983 unread). Medium.
- Change: with finding 3: cut a bed 2–3 m deep and 5–8 m wide with fieldstone
  walls beside the town, cobble bed, shallow dry-season water; one or two log
  footbridges to the west bank (form `choice`). Effort: **M**.

### E. Things I checked and would not change

- Steep roofs (57.5°) and their dominance over the walls: startling to modern
  eyes, sourced, and right.
- The darkness of doorways from outside and the deep, hard shadows: physical
  at this altitude and hour.
- 382 people with few adult men: consistent with the levy.

## 3. What he would find right (keep)

- Narrow straight streets between blank compound walls, with the channel at
  the foot of the wall and the paving falling to it.
- The kancha plan: gate through an open hall, two long houses facing across
  the court, the tall house at the back on the party wall.
- Trapezoidal doors and niches, the row of niches inside, pegs on the gables,
  small vents, no windows.
- Wall batter; steep gables; hipped roofs on the open halls.
- The long many-doored halls on the plaza.
- The clay stove behind the door, pots, the mat and blanket, sacks, the
  Mamasara bundle, goods in some niches.
- Maize drying on mats in several colours; potato heaps; grinding stones by
  the doors; women kneeling to grind and weaving at staked looms.
- Women spinning as they walk; loads carried on the back in a cloth; babies
  on the back.
- Llamas loaded with paired sacks, led and not ridden; dogs; guinea pigs in
  the kitchens; no corrals in the courts; no horses.
- No Manco, no fortifications, no festival: argued and labelled.
- The evidence readout itself: he would approve of everything being accounted
  for.

## 4. Open questions

1. Was the dressed tuff base on street faces plastered (C3)? A site photograph
   of a protected stretch, or Protzen's wording in the English edition, would
   settle the flag proposed in finding 6.
2. Real levels of the esplanade: is there a retaining wall on the river side
   of Pata Calle, and how high? A handful of spot heights (OSM has none; a
   municipal survey or the Fig. 2.13 section) would replace the fitted plane.
3. Garcilaso Bk. I ch. 23 and Guaman Poma on the Tambo as Incas by privilege:
   check the wording and what ornament they were allowed (finding 18).
4. Hour of the morning meal in Cobo Bk. 14 ch. 5 (finding 14).
5. Number and widths of the Pumatallis terraces (D2) and which Pinkuylluna
   storehouses were roofed in 1536.
6. Surface of the plaza and whether Chaupi Calle's line crossed it as a
   channel (T2, C1; the COPESCO 1993–94 excavations).
7. Rule for the two plaster clays: by coat, by building type, or by block (T4,
   M7).
8. Is Veronica's snow visible from the plaza (V11)? If so the skyline needs it.
9. Where the estate's lord lodged (Q'ellu Raqay, or a compound in the town):
   the steward would look for it; nothing in the model marks it.
10. Whether static smoke wisps and automatic exposure are acceptable under
    ART-DIRECTION, or need it amended.

## Proposed parameters

```json
[
  { "key": "town.esplanade.fallAlong", "label": "Fall of the town esplanade along the long streets", "value": 0.035, "unit": "m/m", "status": "inferred", "source": "valer2024", "note": "Mid-range of the channel falls (2-5 cm/m). Used to fit a smooth surface under the town in place of the 30 m DEM, which tilts the western blocks at about 13 %." },
  { "key": "town.esplanade.fallAcross", "label": "Greatest fall of the esplanade across the long streets", "value": 0.01, "unit": "m/m", "status": "choice", "source": null, "note": "Courts in the model fall 0.9-6.5 m; an Inca court is level or stepped. Difference to the river taken up by a retaining wall west of Pata Calle." },
  { "key": "town.wall.baseExposed", "label": "Dressed tuff base left unplastered on street faces", "value": 1, "unit": "flag", "status": "choice", "source": "protzen2014", "note": "Protzen thinks the base was probably plastered (walls note, C3). The review prefers exposed: fitted work confined to outer faces. Unresolved; gates bare stone either way." },
  { "key": "town.wall.coping", "label": "Coping on free-standing compound wall tops, height", "value": 0.15, "unit": "m", "status": "choice", "source": null, "note": "Thatch-and-clay or flat-stone cap; no evidence at the site." },
  { "key": "town.albedo.plasterOchre", "label": "Plaster albedo, yellow ochre clay (less saturated)", "value": [0.21, 0.15, 0.085], "unit": "linear RGB", "status": "choice", "source": "protzen2014", "note": "Replaces the first and third hues; assigned per block on street faces." },
  { "key": "town.albedo.plasterRed", "label": "Plaster albedo, pinkish red clay (less saturated)", "value": [0.20, 0.115, 0.075], "unit": "linear RGB", "status": "choice", "source": "protzen2014", "note": "As above." },
  { "key": "town.albedo.thatchWeathered", "label": "Thatch albedo, weathered (default)", "value": [0.15, 0.125, 0.09], "unit": "linear RGB", "status": "choice", "source": null, "note": "Roof note section 2.4 gives 0.16/0.13/0.09 as a choice; no measurement." },
  { "key": "town.thatch.ageShares", "label": "Shares of roofs weathered, intermediate, recent", "value": [0.7, 0.2, 0.1], "unit": "", "status": "choice", "source": null, "note": "Periodic rethatching by household; shares a choice." },
  { "key": "people.earPlugShare", "label": "Share of resident adult men with small ear plugs", "value": 0.6, "unit": "", "status": "inferred", "source": null, "note": "Garcilaso Bk. I ch. 23 on Tampu among the Incas by privilege (from memory; verify before promoting)." },
  { "key": "life.hearth.litShare", "label": "Share of stoves alight at 09:00", "value": 0.7, "unit": "", "status": "choice", "source": "cobo1895", "note": "Morning meal (Cobo Bk. 14 ch. 5; hour to be verified). No fire ban (M3)." }
]
```

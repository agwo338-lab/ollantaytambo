# Reconstructing Machu Picchu

The **reconstruction of Machu Picchu** is the model's rendering of the Inca
llaqta (town) of [Machu Picchu](machu-picchu.md) as it stood in 1520, built
from three datasets and the published record: a terrestrial laser scan of the
site made in July 2005, the walls, stairs and buildings that OpenStreetMap
contributors have traced from aerial imagery, and the Copernicus GLO-30
elevation model.[^cast][^osm][^copdem] None of them describes the llaqta
alone. The scan measures the ground in about a third of the site and draws
none of its walls as lines; the traces draw the walls but carry no heights
and lie up to several metres off the scan; the elevation model covers
everything but cannot resolve a terrace. The model therefore draws the
llaqta as a plan before it builds anything. The traced lines are cleaned into
one network of walls; each face of the network is given one level, from the
scan where it sees the face; a retaining wall stands on every edge between
faces at different levels; and the hillside between the works is fitted to
the scan's ground. Where the sources disagree the scan prevails over a
trace, and where two traced lines stand for one wall and the scan cannot
choose between them, rules drawn from Inca building decide. The llaqta has been redrawn area by
area from the scan's own walls, in 23 areas, 6.5 ha together, from the
agricultural terraces and the Guardhouse in the south to the group of the
Sacred Rock in the north. Of their 555 levelled faces 391 carry a level
measured by the scan; the others are inferred from the walls and faces beside
them. Every house and nearly all of the ground can be walked to from the main
gate.

![The flow from the sources through the steps of the build to the model](figures/llaqta-flow.svg "Figure 1. The steps of the llaqta's build, the sources each reads and what each produces, with the evidence status the model records for it (the colours of the model's evidence overlay).")

## Sources

### Laser scan

The Instituto Nacional de Cultura, the Center for Advanced Spatial
Technologies of the University of Arkansas and the Cotsen Institute of
Archaeology of the University of California, Los Angeles scanned the llaqta
from six stations on 5–8 July 2005 with an Optech ILRIS-3D scanner. The
registered cloud holds 78,937,589 points, joined with a global registration
error of 0.016 m, in the frame of the first scan: it is neither levelled nor
georeferenced, and the package holds no survey control.[^cast] The model
levels it by the most common orientation of its floor patches, a tilt of
1.27°; the two halves of the cloud give the same tilt to within 0.01°, and
the treads left after it share a residual fall of about 0.5°, so levels more
than 100 m apart may differ by up to about a metre while levels within one
sector agree to about 0.1 m. The cloud's own positions, at the scale of one, are
the frame of the model, since three meshes scanned
independently in 2009 fit the cloud at scales of 1.0000 to 1.0004; where the whole lies on the Earth was
fitted once to the traced walls and buildings. Its
heights are tied to the elevation model at eleven nodes over open ground
(standard deviation 1.7 m); on that datum the passage of the first fountain,
which Wright gives at 2,437 m, reads 2,436.6 to 2,439.5 m.[^wright2021]

Read on a 0.5 m grid, with walls, wall heads and vegetation removed, the scan
sees the ground in 4.2 of the 11.5 ha inside the site's outline: 82 % of the
Main Plaza sector, 73 % of the Intihuatana and western terraces, 28 % of the
eastern agricultural terraces. The plazas and most building floors are seen;
the dry moat, the narrow stairs, the lower eastern terraces and the
Torreón's interior are mostly holes. On the agricultural terraces it sees
the risers well and the treads in strips. Besides the ground, the cloud
yields the drop across each traced wall at one-metre stations, the floor of
each building it looks into, and 57 retaining walls and platform edges and
three stairs that the traces lack. On the Intihuatana hill, where the
terraces stand 1.5 to 3 m apart, a finer 0.25 m surface yields the heads of
99 risers, the feet of three slopes and the stair from the Sacred Plaza to
the summit.

### OpenStreetMap

OpenStreetMap's contributors trace 161 retaining walls inside the site's
outline, about 5.7 km of wall, 18 stairs, 93 ruined buildings and six other
building outlines (among them the Guardhouse and the Torreón), and the
outline of the site itself.[^osm] The traces are drawn from imagery, and
their placement against the scan varies by sector: the median distance from
the traced walls and buildings to the scan's wall points is 0.25 to 0.7 m in
most sectors but 1.1 to 2.2 m in the Sacred Plaza, by the Sacred Rock and on
the eastern terraces; the sectors are displaced by up to 3 m, and by 6 to
9 m at the Sacred Rock, in a pattern that makes the traced llaqta about 5 %
smaller than the scan. The model moves each trace onto the scan by its
sector's displacement, blended between sectors. Even so, only a third of the
built wall that follows a trace runs within a metre of a parallel wall in
the scan, against a fifth for the same walls displaced at random, so outside
the redrawn areas the traces give the plan's outline rather than its walls. By OpenStreetMap's convention a retaining wall has its lower side
on the right of its line. The model checks each wall against the fall of the
elevation model across it and reverses two drawn the wrong way round; where
the model is too flat to tell, a wall of a flight of parallel walls takes the
direction of the flight's summed fall, which reverses six walls on the
north-east side of the Intihuatana hill that the map draws facing the Main
Plaza. Most walls of the agricultural terraces, which Wright and
Valencia give as 4.9 ha, are not traced.[^wright2000]

### Elevation model

The Copernicus GLO-30 model has cells of one arc-second, about 30 m, and is
a surface model: it records the forest canopy as ground.[^copdem] It smooths
the ridge under the llaqta, reading the Intihuatana hill, the southern group
and the slope below the Guardhouse 10 to 15 m below the scan, and against
the scan its relief is compressed to about 0.69 of the measured relief. In
the reconstruction it supplies the height datum, the ground beyond the plan
(moved onto the scan's ground by up to 13 m round the llaqta and fading out
120 m beyond its outline), and the shape of the ground in the scan's holes,
where the difference between the scan and the model, blurred over 15 m, is
carried in from the ground round each hole.

### Published descriptions

Fernando Astete's account of the construction gives the model its premise
that the plan came before the masonry: the builders cleared the ridge, fixed
the line of the canal, the plazas and the compounds, kept the largest
boulders as foundations or shrines, and then built the retaining walls from
the bottom up, followed by the platforms and terraces, the canal and the
buildings.[^astete] The sizes of
the Main Plaza and the Plaza del Pisonay, 90 × 25 m and 35 × 17 m, are his;
the model draws the Main Plaza's outline to his size between the traced
walls that bound it, and takes the Pisonay's from OpenStreetMap's
lawn.[^astete] The batter of the walls, 4° from the vertical, is Puelles's
measurement on the site's buildings.[^puelles]

### Photographs

Openly licensed photographs of the llaqta are compared with views of the
model rendered from the place each was taken. Each camera's position,
orientation and focal length are fitted to points in view whose place is
known: summits, the corners of mapped buildings as vertical edges, and the
edges of treads at the levels the scan measures. Where enough such points
spread in depth, the fit's residual falls to a pixel or less, the model's
walls can be drawn over the photograph wall by wall, and a point of the
photograph can be cast back along its ray onto the scanned ground to find
where it lies in plan. The photographs settle what connects to
what, how many terraces or tiers there are and what a feature is, never a
level the scan measures. Seen so, the terraces that rise from the Main
Plaza's lowest lawn to the Temple of the Three Windows, and the three tiers
of the plaza's north-east edge below its row of buildings, stand as the
scan's levels give them.[^fung][^bob] Two photographs of the terraces on the
east side of the plaza's southern end show a single stair climbing them
beside a granite outcrop;[^leclercq][^pululante] the scan sees its ground as
a strip rising about 12 m over 23 m between measured treads. Cast back from
the two photographs, the flight lies about 1.7 m west of the strip first
read for it, which is the outcrop's sloping face, and the stair is drawn
there; the same photographs count five retaining walls above the lawn's low
wall, as the scan's treads and the model have them. Both show the stair
climbing on past the highest of those treads to the foot of the building
platform's wall, but both look north up it, so their rays to its upper steps
run nearly parallel and the scan has a hole there: where that upper flight
lies is not settled.

## The plan

### Areas drawn from the scan

The cloud shows more than ground: seen from above, its vertical faces draw
the walls of the llaqta, with their doorways, windows, gables and stairs.
Each redrawn area starts from a sketch of what stands where, read from the
cloud by eye. The sketch's lines are then fitted to the scanned faces: a
retaining wall to its face, a free-standing wall to both faces, a house to
its four outer walls, a doorway to the gap in them. The faces between the
lines take their levels from the ground the scan sees in them. The result is
kept as the area's plan, and the build adds nothing to it and removes
nothing from it; at the area's outline the lines of the wall network
described below are cut and joined to it.

The first area, 0.33 ha at the southern end of the Main Plaza, holds the
eight houses and the courts of the Group of the Mortars, the platforms that
climb from the plaza to the north-east, and the stair between them, 22.5 m
long. The five windows in the wall between the plaza and the group are
placed and sized from the scan, and the granite beside the stair, which two
photographs also show,[^leclercq][^pululante] has the scan's surface. The
levels of its faces lie within 0.04 m of the scan's at the median and its
ground within 0.17 m. The second area, 0.20 ha directly south of it, holds
the Plaza del Pisonay, the terrace, lane and platform west of the plaza, and
four houses behind the long wall above them; its levels lie within 0.05 m of
the scan's at the median and its ground within 0.14 m. The scan sees little
of the floors of the houses and yards there, whose levels are inferred from
the walls and terraces beside them. About fifteen niches that the scan shows
in the plaza's east wall are not built.

The third area, 0.13 ha between the upper terrace and the lane at the
southern end of the llaqta, holds eleven houses in three rows, one above the
other: four on the upper terrace, five below them and two narrow ones against
the terrace face above the lane. Its levels lie within 0.11 m of the scan's
at the median, and its ground within 0.20 m where wall heads are left out.
The gables and the back walls with their windows are the scan's; the fronts
of the two upper rows are hidden from it, and their doorways are inferred. Two
houses at the northern end of the middle row have level wall heads on all
sides in the scan. They are built with gables like their neighbours, though
hipped roofs would fit the level heads as well.

The fourth area, 0.43 ha, is the northern part of the Main Plaza: the
lawn, the bastion that stands into it from the west, the low wall with regular
gaps at its north-eastern foot, and the two long terraces above it to the
east. Its levels lie within 0.05 m of the scan's at the median and its ground
within 0.10 m. A long stone that the scan shows lying on the lawn is left out
as fallen since.

The fifth area, 0.22 ha, holds the compounds above those terraces: fifteen
houses round walled courts, a lane along the ledge before them, a second lane
on the east and a stair passage from the south. Its levels lie within 0.10 m of
the scan's at the median, and its ground within 0.17 m where wall heads are
left out. The scan sees the court floors in patches and none of the fronts of
the houses on the ledge, which are inferred. The sixth area, 0.07 ha south of
the Plaza del Pisonay, holds the stair beside the fountains with the small
courts along it, the heads of the long terraces below the high wall, and the
short flight up to the plaza. Its levels lie within 0.08 m of the scan's and
its ground within 0.10 m. The floors of the fountains' basins are hidden from
the scan; how they and the channels between them are drawn is described in
[Water works of Machu Picchu](water-works-of-machu-picchu.md).

The seventh area, 0.09 ha, is the Sacred Plaza with the ground its temples
stand on, the house on its south side and the two curved walls that hold it up
on the west. Its levels lie within 0.07 m of the scan's at the median and its ground
within 0.17 m where wall heads are left out. The house, 11 by 10 m, is wider
than any other so far redrawn; its gables are drawn at 38°, not the usual 55°,
which would raise them 8 m, a choice. The eighth area, 0.07 ha, is the Torreón with
the lanes, courts and five houses round it. Its courts and lanes lie within
0.1 m of the scan's where the scan sees their ground; the yard and the climb
north of the tower and the landing at its stair it hardly sees, and their
levels are inferred from the walls and steps beside them.

The tenth and eleventh areas are the agricultural terraces. The tenth, 1.51 ha,
holds the fields between the main gate and the eastern edge, with 3.6 km of
terrace wall, the stair strip that divides them and five storehouses. The
scanners stood below and across from these fields, so the scan holds the
walls nearly whole and the treads only in strips. The walls are therefore
followed along their faces and their heads read every metre, and each tread
takes its level from the head of the wall that holds it. Where the scan does
see a tread, the two readings agree within about 0.3 m on nearly all. The
eleventh area, 0.40 ha, is the shoulder of the Guardhouse: the curved flight of
terraces on the west, the stepped platforms on the north, the two stairs by
which the Inca trail comes down to the gate, and the Guardhouse on its
terrace. The house is drawn with three walls and open to the terrace behind
it. The ground behind the terrace, which the elevation model puts 4 to 8 m too
low, is the scan's. The eastern foot of the fields, hidden by bushes, and the
bedrock under the western ends of the curved flight are inferred.

The remaining twelve areas close the plan: the upper houses with the main
gate, the quarry, the lawns between the two plazas, the group of the Temple of
the Condor with the houses below it, the Group of the Three Doorways, the
northern compounds and lawns with the Sacred Rock, and the terraces on the
western, eastern and north-eastern flanks. Those of the north-eastern flank and
most of the western the scan does not see; they are inferred from the terraces
above them.

Roofs, plaster and the heads of walls the scan shows broken follow the
evidence for Inca building in general, as elsewhere.

### Wall network

Outside the redrawn areas, the 161 traced walls, the lines traced from the
scan and the two plaza outlines are straightened to within 0.3 m, the scatter of the scan on the
wall edges, so that walls run straight between corners. Two lines that run
within 1 m and 15° of each other for at least a metre are one wall drawn
twice: the line that the scan's step edge follows more closely keeps the
stretch, and the other yields it. A line that stops up to 2.5 m short of
another is carried on to it, joined to another loose end at the corner their
directions make, or returned to the nearest wall behind it; Astete describes
the llaqta's terraces as ending in returns of masonry, not in slopes of
earth.[^astete] A tread that no line closes behind its wall is closed by a
return at each end and a back line where it runs into the hillside, 2 to
12 m behind the wall. The first pass merges 56 stretches of double-drawn
wall, 260 m in all; the network draws 57 corners, 166 runs-on and 288
returns, and 617 tread closures.

Where the scan cannot rank two lines for one wall, three rules decide, each
a reading of how Inca terraces were laid out. An OpenStreetMap line that
crosses a line traced from the scan at 5 to 25° stands for the same wall
where the two lie within 1.5 m, since the walls of one flight run parallel.
Two terrace walls within 1.6 m and 25° of each other are read against the
scan across them: where the ground beside one line and the strip between
them lie level (within 0.25 m) while the other line holds a riser of at least
0.5 m, the first line is the same wall drawn twice and yields, since a tread
is laid deep enough to use and a flight takes its drop in whole risers;
where the scan shows a riser at both, both stand, as on the narrow treads of
the western flank. Where the scan says nothing, the line nearer the
direction of the terrace lines within 6 m round it is kept, then the
straighter one. These rules decide only between candidate lines that already
stand for one wall: they never move a line, add a wall, or remove one the
scan shows. Where the scan resolves a flight, a fourth rule lets its risers
define it: an OpenStreetMap line that runs between two of the scan's riser
lines standing so close together that no third riser fits between them, and
across which the scan shows no riser of its own, lies on a tread of that
flight and yields that stretch to the nearer riser. Below the eastern
plateau's edge, where OpenStreetMap draws one line for every two or three of
the risers, often midway between them, the finer pass finds 73 riser lines;
those the traced lines stand for are dropped as their duplicates, and the
rest join the network, which takes the flight there from the scan. In the current build they settle 11 stretches by the scan's
risers (89 m) and three by the flight's direction (15 m), and decide the
course of 125 m of built wall.

### Faces and levels

The network divides the worked area into 725 levelled faces (treads,
lanes, courts, plazas and building platforms) and 14 faces of open hillside.
Each traced building outside the redrawn areas stands on a level platform, as Astete describes the platforms
being built before the houses:[^astete] on the face it lies in, where the
face is one level within 0.25 m of the floor the scan measures, or else on a
platform of its own, its outline grown by up to 1.2 m and drawn into the
network (48 platforms of their own, for 58 of the 61 outlines).

Every levelled face has one level, solved for all faces together by weighted
least squares. A face the scan sees takes the median of the scan's ground
over it, weighted by its spread; each plaza is one plane at its measured
level, and a building platform stands at the floor the scan measures. A face
the scan does not see is placed by the profiles across its walls, where the
scan sees the ground on the other side; failing that, by the model's design
rules: a face stands at least 1.2 m above the field terrace below it, or
0.3 m above the platform below it, on the side its traced wall holds up, and
faces behind one wall share its level; only the unmeasured face moves to meet
a rule. The hillside under a face, which in the scan's holes is the
elevation model's shape, counts as a weak prior. Neighbouring faces within
0.25 m of each other are made one level. Where the scan shows one face on two
levels at least 0.5 m apart along a line no trace draws, and the split
explains at least 60 % of the face's spread, a straight line is fitted along
the step and the face is divided: 69 such lines, about 0.8 km. Of the 725
levelled faces, 537 take their level from the scan, 68 from the design
rules, 30 from single corrections and 90 from the prior alone.

### Walls and stairs

Every edge of the network between two faces whose levels differ by more than
0.25 m is a retaining wall exactly as high as the step, its face to the lower
side; a traced edge between two faces at one level is not built. Where a face
meets the hillside along an edge no line traces, a cut wall holds the
hillside where it stands more than 1 m above the face, and a return wall ends
the face where the scan sees the ground more than 2 m below it; elsewhere the
face meets the hillside in a bank. A face more than 1 m above bare rock is
held by a wall founded on the rock; rock standing above a face holds itself.
The walls are battered 4° and built of coursed granite.[^puelles] The
build has 1,221 walls, 11.6 km together; of their length about 2.3 km
is under 1 m high, 3.5 km 1 to 2 m, 2.7 km 2 to 3 m, 1.6 km 3 to 4 m,
1.0 km 4 to 6 m and 0.3 km higher.

The 27 stairs, the last stretch of the Inca Trail inside the works among
them, follow their axes, with landings on the treads they cross and flights at
the walls, in steps of 0.2 m. In the redrawn areas a flight climbs as the scan
measures it and runs from wall to wall where the scan shows it between two
walls; elsewhere it is no steeper than 0.75 in rise over run and has a coursed
side wall each side.

### Ways through the llaqta

The scan and the photographs show 45 stairs in the redrawn areas, a few of
them completed by inference. They do not show how every terrace, court and
lawn was reached: many of the walls between them are hidden, broken or
rebuilt. The model tests the plan by walking it. From the main gate every
patch of ground is reached that lies no more than 0.6 m above or below its
neighbour and is not closed off by a wall. With the recorded stairs alone,
64 % of the ground is reached.

Where a terrace or court has no recorded way in, one is added, and marked as
inferred. On the terraces it is a row of long stones let into the face of the
retaining wall, one above another, of the kind Hiram Bingham described at the
site in 1913.[^bingham1913] In the courts and on the lawns it is a short
flight between side walls, set into the terrace it climbs. There are 114 of
the first and 38 of the second. Each stands where the climb is lowest and
nearest to the last, so that the climbs of a flight of terraces follow one
another; which walls had such steps in 1520 is not known. With them 98 % of
the ground and every house is reached.

The ground is worn where people would have walked. The ways are the ones of
least effort between each doorway, the gate, the fountains, the nearest open
place and the neighbouring houses, those already used being preferred. They
gather into two streets: one from the gate down past the fountains and north
along the eastern side of the plazas, the other from the gate to the Sacred
Plaza. The wear is an inference from the plan, not a record.

### Stonework

Photographs of the site show several kinds of masonry.[^ut2][^gh2][^ts1][^mg2]
The terrace walls are of irregular split granite, most stones 0.15 to 0.5 m
long with a few over a metre, laid dry with small stones packed in the gaps.
The house walls are of more even, roughly squared stones in clearer courses
with clay in the joints. The lower part of some walls is of large blocks
fitted to one another.[^pululante] The finest work is the
coursed ashlar of the temples. Everywhere the corners are of larger squared stones laid long and
short in turn, and the doorways have jambs of large dressed blocks under a
single lintel.

The model draws the first three kinds from maps of laid stones generated by
its own code, in which the large stones are set first, the rest from the bottom
up, and packing stones last. The stones run on round the bends of a wall. The
fitted blocks stand on the house on the hill, where a photograph shows
them,[^pululante] and, as an inference from Puelles's description, in the
Group of the Mortars and the group of the Three Doorways.[^puelles] Sizes were
read by eye against people in the photographs, which show the restored ruin.
The colour of the granite is a satellite mean over rock with its crust and
joints; how weathered the walls were in 1520 is not known. The steps of the
stairs are rows of two to five squared blocks.

### The temples

The Principal Temple with the Sacristy behind it, the Temple of the Three
Windows and the Torreón are built stone by stone and not from the maps. Two
of them were scanned separately in 2009, the Principal Temple and the
Torreón,[^cast2009] and those scans were placed on the scan of 2005 to 3 and
5 cm. The lines and lean of the walls, the heights of the courses, the
windows, niches, pegs and great blocks are read from the scans; most upright
joints between them are too fine to be read and are drawn by rule. The great
blocks between the three windows follow photographs.[^tw1][^tw2] The rock
under the Torreón has the scanned shape on the two sides the scan sees.

The Principal Temple has no roof. Bingham saw no sign that it had been
covered,[^bingham] and its inner faces were still being dressed when work
stopped; Puelles argues from the sockets in its side walls that a gabled roof
was intended.[^puelles] Its north-eastern corner, which has sunk by up to
0.4 m, is drawn at its first height, since the date of the settling is not
known. The Temple of the Three Windows carries a thatched gabled roof, open to
the plaza, after Puelles's reading of its gables and beam
sockets.[^puelles] No source settles whether the Torreón was roofed;
Lumbreras supposes a conical roof,[^lumbreras] but no seat for one has been found on the
curved wall, and the model leaves it open.

Under the Torreón's boulder lies a cave, known as the Royal Tomb. Neither scan
sees into it. Its floor, its length of about 4.5 m and its ceiling are read
off two published sections through the tower,[^ziolkowski] good to 0.2 to
0.4 m; its width, the two fitted walls with four tall niches, the ledge and
pegs, and the carved steps at the mouth follow photographs and Gavazzi's
drawing of the chamber.[^gavazzi] The boulder's overhanging edge above the
mouth is the scan's. The whole is recorded as inferred. Bingham and Lumbreras
take the cave for a royal tomb,[^bingham][^lumbreras] Reinhard for a shrine to
the mountains;[^reinhard] no burial is reported from it, and it stands empty
in the model.

### The Intihuatana hill

The hill is terraced on three sides and bare on the fourth. Its terraces were
first drawn by the scan itself: patches of level ground are grown until they
meet, and a line runs where two meet; the lines were then straightened by
hand. On the plaza side three long terraces run the length of the hill, and
above them nine treads a metre deep, each 1.1 to 1.5 m above the last, climb
to the summit. On the river side the terraces run in short lengths at uneven
levels, with a wall across wherever one steps down to the next.

Three stairs are built step by step from the scan: the flight from behind the
Sacristy, 14 m long, to a landing 5 m below the platform; a second flight that
bends round the platform to the enclosure; and a straight flight 23 m long up
the north-western flank. South of the narrow tiers under the enclosure the
hill is the granite it stands on, drawn with the scan's own surface.

The Intihuatana stone is cut from the living rock. Its 33 facets were drawn on
the scan of 2009[^cast2009] and fitted to it, to 2 cm in the middle case; the
pillar stands 0.6 m above its block and 1.7 m above the ground beside it.

### The Condor, the mortars and the Sacred Rock

The two rocks of the Temple of the Condor overhang its court, which a scan from
above cannot show. The scan of 2009[^cast2009] sees them from the court, and lies
on the scan of 2005 to 4 cm; their standing faces are read off it by direction
and height, at 0.3 m, and built as solid bodies. The masonry
on them stands where the scan shows it. That it formed a room on the northern
rock and a gabled wall on the southern, and the level it rose to, are inferences. The
condor on the floor has the body, head and ruff of the scan; the
groove round its head follows photographs.

Two shallow round basins cut from the floor, called mortars since Bingham and
water mirrors by others, stand in the southern of the halls with three
doorways, whose inside agrees with the scanned room. The Sacred Rock is a single
slab with the crest the scan sees; its foot, its thickness and its flat face
towards the court are inferred from published descriptions.

### Hillside and rock

The ground between the works is one surface fitted on the 0.5 m grid. Each
node is drawn to the scan's ground, smoothed over a metre, with a weight of 8
where the scan sees the ground and 0.15 three metres into a hole, and tied to
its neighbours as a membrane, so that a hole is filled by the smoothest
surface between the measured ground round it and the elevation model's
facets do not stand as mounds. The walls bound it: the surface stays below
the head of every wall it lies before and above the face below every cut
wall it lies behind, except where the scan sees the ground otherwise.

The surface is then classed. Where the scan sees ground steeper than 45°
over 10 m² or more, clear of the masonry, it is granite outcrop, on the
reasoning that earth and rubble fill do not stand that steep. A face the
scan sees whole but never as ground, whose lowest surface is that steep, is
rock too; the east face of the Intihuatana hill above the Main Plaza, which
falls at 63° with no treads, no vegetation and the strongest laser returns
on the hill, is the largest. The llaqta was built on a granite boulder field.[^astete] Ground
within a bank's reach of a face's open edge, or steeper than about 31°, is
grass and scrub; gentler ground is grass; small courts the works enclose are
trodden lanes. Where a posed photograph shows what the scan cannot tell, a
recorded correction sets the class within an outline: the granite outcrop
east of the stair on the terraces at the Main Plaza's southern end, which
the scan sees only as wall feet and steps sloping at about 35°, too gentle
for the rock rule to tell from a bank of fill, is bare rock on the scan's
surface, and the stair runs against it without a side wall, as the two
photographs show.[^leclercq][^pululante] Inside the site's outline the hillside covers 4.1 ha: 1.66 ha
of grass, 2.30 ha of banks, 0.14 ha of rock and 0.02 ha of lanes.

## Provenance and fit

![Plan of the llaqta, its walls coloured by what placed each line and its ground by what set each level](figures/llaqta-sources.svg "Figure 2. The source plan of the current build. Walls are coloured by what placed their line (OpenStreetMap, the scan, a line fitted to a step in the scan, a design tie-break, a closure, the hillside and rock rules, or an outline of a platform or plaza); faces and hillside by what set their level. Shares are of the built wall and of the area inside the site's outline. The bake draws the plan from the build itself, so it changes with the model.")

Of the 15.2 km of built wall, 65 % follows a wall or edge read from the scan,
12 % an OpenStreetMap trace and 3 % a line fitted to a step in the scan; 7 %
is the outline of a building platform or plaza, 8 % a closure drawn by the
network, 5 % a cut, return or rock wall set by the hillside and rock rules,
and under 1 % a line chosen by a design tie-break. The outline of the works is
OpenStreetMap's, grown round the redrawn areas it cuts through. Of the 12.0 ha
inside it, 37 % carries a level measured by the scan and 12 % is hillside on
the scan's own ground; 2 % is levelled by the design rules, 5 % by single
corrections, 17 % takes the elevation model's shape in the scan's holes, 2 %
is rock and banks, 1 % stairs, and 25 % lies beyond the worked plan, on the
elevation model moved onto the scan.

The levels of the faces lie within 0.08 m of the scan's at the median. The
figures that follow are of the build before the agricultural terraces were
redrawn. Measured against the scan, the built ground lies within 0.31 m of the scan's
ground cells at the median (28,414 cells; 10 % of them more than 1.0 m above
the scan and 10 % more than 1.5 m below), from 0.15 m in the Sacred Plaza
sector to 0.68 m in the southern group. The 68 building floors and plazas the
scan measures stand at their measured levels. Along the traced walls, at the
scan's 5,113 stations, the ground above a wall lies within 0.60 m of the scan
and the ground below within 0.56 m at the median. Measured at the positions
of the traced lines, the treads above them are 0.86 m off at the median and
the risers 1.3 m lower than the scan's: a traced line that yields to the
scan's riser beside it is scored where it was drawn, not where the wall
stands.

The network's own quality is measured on its lines. The 362 traced lines
run side by side, one wall drawn twice or two walls close together, for 539 m;
after cleaning the network keeps 120 m of this and the built walls 209 m, in
126 pairs, among them the walls of the fountains' courts, 1 to 2 m apart.
Of the built walls' ends, 95 stop short of another wall ahead of them, and
104 pieces are shorter than 1.5 m. The hillside stands above the head of the
wall before it along 54 m of wall, and it is heaped more than 0.5 m above a
wall's foot along 1 m.

## Open questions and known faults

**Registration.** Outside the redrawn areas most walls that follow a trace
lie more than a metre from the scan's walls, and readings across them mix two
levels. Whether the 0.5° fall
left in the treads after levelling is drainage or an error of levelling is
not known, and the relief of the scan as a whole, which puts the southern
group 30 m and the upper agricultural terraces 30 to 40 m above the Main
Plaza, 10 to 15 m more than the elevation model, has no independent check.

**The scan's holes.** In the dry moat, the lower eastern terraces, the
ground below the Guardhouse and the narrow ridges between the eastern
houses, the levels rest on the design rules and the elevation model's shape,
and the hillside keeps the model's relief, which may be rock, fill or slope.
Between the main gate and the Guardhouse the scan shows terrace steps that
neither source traces; those its ground cells leave out, under plants and on
the flights, are not fitted as lines.

**The cave under the Torreón.** No published plan of the chamber was found: its
width, the number and size of its niches and the level of the court before it
are estimates, and whether its mouth was closed by a door is not known.

**The Intihuatana hill.** Five tiers half a metre deep, each 1.0 to 1.4 m high,
stand between the enclosure and the granite face; they are built as the scan
shows them, and whether they carried planting or only held the rock is
unresolved. At the inner ends of the plaza side's terraces the scan has a
strip of shadow 2 m wide, where a further stair may climb; walls close it in
the model. The small building on the enclosure's southern corner stands to
2 m on three sides, with windows that the model does not have yet; its floor
and its roof are not known. Part of the
hill's walls were rebuilt by Eulogio Cabada in 1956.[^astete2020i]

**Walls and levels.** Along 54 m of wall the scan sees the hillside above
the wall's head; whether the face's level, the wall's direction or a low
parapet is at fault is open. The raised terraces at the Main Plaza's edges,
whose treads stand 1.7 to 3.2 m above its lawn, are built as platforms inside
the plaza's outline; how many levels the plaza had is not settled. A strip
about 3 m wide between the platforms of the southern group, which the scan
shows about 5 m below the platform edge beside it, is built as a passage;
whether it was a passage, a drain or a terrace is not known.

**Cover.** What covered the open ground between the works in May 1520, kept
grass, scrub or trodden earth, is not recorded; the model grasses it in the
colour of the site's lawns today at the end of the rains. The plazas and
platforms are closed lawn, as photographs of the Main Plaza show it,[^bob]
worn thin along paths that turn across them, where the grass is trodden
flat over damp earth; the lanes and the ground round the houses are trodden
earth. The Sacred Plaza in front of the Principal Temple and the Temple of
the Three Windows is packed earth with grass only along the wall
feet, as it is today;[^laskar][^savage] Reinhard reads it as strewn with
white sand brought in, as the main square of Cusco was,[^reinhard] an
interpretation that no excavated floor confirms, and the sand is not
modelled. The granite outcrops are drawn as weathered rock: grey, crusted
with dark lichen over about half their surface, broken along exfoliation
sheets and a few steep joints into rounded slabs.

## References

[^cast]: Instituto Nacional de Cultura; Center for Advanced Spatial Technologies, University of Arkansas; Cotsen Institute of Archaeology, UCLA (2005). Machu Picchu 2005: Optech ILRIS-3D terrestrial laser scans of the llaqta, registered cloud MP2005_GR.txt, with the scan matrices and metadata. tDAR doi:10.6067/XCV8H70GPJ. CC BY-NC 3.0.
[^osm]: OpenStreetMap contributors. Ways tagged barrier=retaining_wall, highway=steps, building=ruins and building=yes, and the site outline (way 157376572), round Machu Picchu, retrieved 10 December 2026; licensed under the Open Database License 1.0. The convention for retaining walls is on the wiki page Tag:barrier=retaining_wall.
[^copdem]: Copernicus DEM GLO-30. European Space Agency and Airbus. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model
[^astete]: Astete Victoria, José Fernando (2020). "Llaqta de Machupicchu: sacralidad y proceso constructivo". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 313–325.
[^puelles]: Puelles Escalante (2020). Structural survey of the buildings of Machu Picchu. In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 418–437.
[^wright2000]: Wright, Kenneth R.; Valencia Zegarra, Alfredo (2020 [2000]). "Machu Picchu, maravilla de la ingeniería civil" (chs. 2 and 5). In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 335–352.
[^reinhard]: Reinhard, Johan (2020). "Machu Picchu: el centro sagrado". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 289–311; fig. 8, p. 296.
[^fung]: Steve FUNG (2025). "Temple of Three Windows & Intihuatana". Photograph, 21 June 2025. Wikimedia Commons, CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Temple_of_Three_Windows_%26_Intihuatana.jpg
[^bob]: bobistraveling (2014). "149 View from Intiwatana Machu Picchu Peru 2412". Photograph, 22 August 2014. Wikimedia Commons, CC BY 2.0. https://commons.wikimedia.org/wiki/File:149_View_from_Intiwatana_Machu_Picchu_Peru_2412_(14977296607).jpg
[^leclercq]: Leclercq, Pierre André (2011). "Machu Picchu, la maison du Gardien". Photograph, 16 November 2011. Wikimedia Commons, CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Machu_Picchu,_la_maison_du_Gardien.jpg
[^laskar]: Láscar, Jorge (2009). "The Principal Temple". Photograph, 6 January 2009. Wikimedia Commons, CC BY 2.0. https://commons.wikimedia.org/wiki/File:Lascar_The_Principal_Temple_(4548107947).jpg
[^savage]: Savage, McKay (2012). "Peru - Machu Picchu 023 - broken wall in the sacred square". Photograph, 28 May 2012. Wikimedia Commons, CC BY 2.0. https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_023_-_broken_wall_in_the_sacred_square_(7367110798).jpg
[^pululante]: pululante (2013). "Machu Picchu, Peru-21Sept2013 (19)". Photograph, 21 September 2013. Wikimedia Commons, CC BY 2.0. https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru-21Sept2013_(19).jpg
[^ut2]: bobistraveling (2014). "051 Terraces Machu Picchu Peru 2309". Photograph, 22 August 2014. Wikimedia Commons, CC BY 2.0. https://commons.wikimedia.org/wiki/File:051_Terraces_Machu_Picchu_Peru_2309_(14976522589).jpg
[^gh2]: RG72 (2014). "Domo de la Gardistoj (Maĉupikĉuo) 01". Photograph, 6 August 2014. Wikimedia Commons, CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Domo_de_la_Gardistoj_(Ma%C4%89upik%C4%89uo)_01.jpg
[^ts1]: Laslovarga (2017). "Machu Picchu, Peru - Laslovarga (63)". Photograph, 5 October 2017. Wikimedia Commons, CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(63).jpg
[^mg2]: Codas (2025). "Main gate (Machu Picchu) 03". Photograph, 17 May 2025. Wikimedia Commons, CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Main_gate_(Machu_Picchu)_03.jpg
[^bingham1913]: Bingham, Hiram (1913). "In the Wonderland of Peru". *National Geographic Magazine* 24(4): 387–573.
[^wright2021]: Wright, Kenneth R. (2021). "The masterful water engineers of Machu Picchu". *Water* 13(21): 3049. doi:10.3390/w13213049.
[^cast2009]: Center for Advanced Spatial Technologies, University of Arkansas; Cotsen Institute of Archaeology, UCLA; Instituto Nacional de Cultura (2009). Machu Picchu: Optech ILRIS-3D scans as meshes of the Principal Temple, the Intihuatana, the Temple of the Sun and other parts of the llaqta. https://gmv.cast.uark.edu/scanning-2/data/machu-picchu-3d-data/. CC BY-NC 3.0.
[^tw1]: Savage, McKay (2012). "Peru - Machu Picchu 081 - Temple of the Three Windows". Photograph, 28 May 2012. Wikimedia Commons, CC BY 2.0. https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_081_-_Temple_of_the_Three_Windows_(7367154016).jpg
[^tw2]: Arabsalam (2018). "Machu Picchu Peru 16". Photograph, 13 January 2018. Wikimedia Commons, CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Machu_Picchu_Peru_16.jpg
[^bingham]: Bingham, Hiram (1922). *Inca Land: Explorations in the Highlands of Peru*. Boston and New York: Houghton Mifflin, ch. XVII.
[^lumbreras]: Lumbreras, Luis Guillermo (2020). "Machu Piqchu, el mausoleo del emperador". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. II. Lima: Ministerio de Cultura, pp. 201–220, here p. 202.
[^ziolkowski]: Ziółkowski, Mariusz; Kościuk, Jacek (2020). "The Torreón of Machu Picchu: an astronomical observatory?". *Teka Komisji Urbanistyki i Architektury* 48, fig. 2. https://ph.pollub.pl/index.php/teka/article/view/2451
[^gavazzi]: Gavazzi (2020), in Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, fig. 14, p. 374.
[^astete2020i]: Astete, F.; Bastante, J. M. (eds.) (2020). *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, chapter on the Intihuatana, caption of fig. 2 ("muros reconstruidos por Eulogio Cabada, 1956").

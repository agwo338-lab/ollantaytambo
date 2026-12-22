# Drawing an area of Machu Picchu from the scan

The llaqta is rebuilt one area at a time from the 2005 laser scan
(`research/machu-picchu/2026-12-21-build-process-review.md` has the reasons).
Each area has a **sketch** (what stands where, drawn by eye), from which
`fit.py` makes a **plan** (the same lines on the scanned faces, with measured
levels), which the bake builds as it is:

    sketches/<area>.json  →  fit.py  →  data/sites/machu-picchu/plan/<area>.json  →  bake

The bake decides nothing inside a planned area. Where the plan is wrong, fix
the sketch and fit again; never edit the plan by hand, and never add a rule
to the builder for one place. Outside the plans' rings the older rules still
build from the traced lines (`tools/bake/llaqta/network.mjs`), and
`tools/bake/llaqta/plan.mjs` joins the two.

Done so far: `mortars` (the Main Plaza's south end and the Group of the
Mortars), which is also the example to read, `pisonay` (the Plaza del
Pisonay and the compounds west of it), `south-rows` (the house rows at the
southern end), `plaza-north` (the rest of the Main Plaza's lawn and the
terraces east of it), `east-compounds` (the house compounds above those
terraces), `fountains` (the stair of the fountains and the long terraces below the
high wall), `sacred-plaza` and `torreon` (the ground of the sacred core),
`intihuatana` (the terraced hill with its summit and bare granite; the example
for terraces and rock), `farm` and `guardhouse` (the agricultural
terraces), `quarry` (boulders on a `rough` slope), `west-lawns`,
`north-east-terraces`, `upper-houses` (with the main
gate), `west-terraces` and `gate-terraces`, `north-lawn` (with the Sacred
Rock), `north-houses`, `three-doorways`, `condor` and `condor-lower`.

## Set up

Run from the repository root; `<s>` is a scratch folder (about 2 GB, once for
all areas). The cloud is `data/raw/cast/tdar` (not committed; CC BY-NC 3.0,
credit in `data/sites/machu-picchu/levels/README.md`). Renderings of it are
for looking, never for committing.

| Command | Takes | Writes |
|---|---|---|
| `python3 tools/cast/plan/unpack.py <s>` | 26 s | the cloud in the scene frame, `cloud/*.npy` |
| `python3 tools/cast/plan/grid.py <s>` | 3 s | `grid.npz`: 0.2 m cells, lowest and highest surface, tallest vertical face |
| `python3 tools/cast/plan/lines.py <s> -185,-195,250,430` | 8 s | `segs-all.json`: straight wall lines (only `score.py` needs them) |
| `python3 tools/cast/plan/view/cloud.py <s> <box>` | 5 s | the cloud over the area, for the views below; boxes are `x0,z0,x1,z1` |

All coordinates are scene metres: x east, z **south**, y above sea level.

## 1. Look

- **Sheets:** `python3 tools/cast/plan/sheet.py <s> <box> <px/m> out.png grid,levels`
  draws the area from above: orange where a vertical face stands (redder is
  taller), grey ground, black where the scan saw nothing, a line every 10 m
  and the ground's height every 5 m (metres over 2400). Start with the whole
  area at 12 px/m, then boxes of about 40 × 40 m at 26–34 px/m. Read
  coordinates off these.
- **Heights:** the same command with `grid,heights=2426:2444` colours the
  lowest surface by height: the quickest way to see which patches are one level.
- **Sections:** `python3 tools/cast/plan/section.py <s> x0,z0,x1,z1 out.png`
  cuts the cloud with a vertical plane (white) and, once step 4 has run, the
  model with it (red). Use it for every floor, parapet, sill and terrace
  edge you are unsure of. It reads `view/cloud.py`'s box.
- **Elevations:** `python3 tools/cast/plan/elev.py <s> x0,z0,x1,z1 out.png`
  shows one wall straight on: its head, foot, doorways and windows.
- **Views:** step 4's side-by-side views, before the model is right, for what
  a thing is.

- **Shaded ground:** `python3 tools/cast/plan/shade.py <s> <box> out.png --px 60
  --levels` draws the cloud from above as a lit surface at 5 cm: single steps,
  small courts, narrow treads.

**Terraced slopes: let the scan draw first.** `python3 tools/cast/plan/draft.py
<s> ring.json out.json --draw out.png` grows every patch of level ground until
it meets the next and draws a line where two meet (10 s for the Intihuatana
hill). It follows the walls to about 0.3 m. Straighten its corners by hand on
`shade.py`'s plots, name the faces, add stairs, then fit. It is no help among
houses or rubble.

**Fields of terraces: trace the walls, then assemble.** On the farm terraces the
scan sees the walls well and the treads in strips, so the plan is built from
the walls (all of it for 2 ha runs in under a minute):

1. `walls.py <s> <box> walls.json --draw out.png` follows every terrace wall
   along its face and reads its head and foot every metre.
2. A spec (keys at the head of `terraces.py`) names the ring, the lines that
   cross the walls (stairs, field edges), traces to join or drop, and houses.
3. `terraces.py <s> spec.json walls.json sketches/<area>.json` carries every
   wall to the next line, closes the faces and gives each one its level from
   the heads of the walls that hold it (`along`): a tread stands level with
   its wall's head and rises by `tilt` behind it. It prints wall ends that meet
   nothing and faces without a level; name those in the spec.
4. `fit.py` as below. A face whose ground the scan sees in enough places is
   moved onto it; where the two disagree it says so.

What the marks mean:

- A line of faces with ground at two heights is a **retaining wall**; with
  ground at the same height on both sides, a **free-standing wall**.
- Two parallel lines 0.7–0.9 m apart are the two faces of one wall. Four such
  walls round a black patch are a house: the scanners stood outside, so
  floors and inner faces are often missing.
- Loose orange speckle without straight edges is a plant or rubble. A bush
  also lifts the ground read below it.
- A gap of about 1 m in a house wall is a doorway.

## 2. Sketch

`sketches/<area>.json`. Points need only be within about 0.5 m: the fit moves
them. Give a point where a wall turns or another meets it.

| Key | What |
|---|---|
| `sector`, `label`, `source`, `note` | the file's name, the area's name, `cast2005`, how it was read |
| `ring` | the area's outline, `[[x, z], …]`, not closed. Follow walls where you can |
| `lines` | retaining walls and edges between two levels: `{ "name": [[x, z], …] }`, each with a name of its own. An outline repeats its first point |
| `faces` | one entry for every patch of ground the ring and lines close: `{ name, at: [x, z], kind, tilt?, y? }`; `at` is any point well inside it. `kind`: `tread` (terrace or platform, grass), `plaza`, `lane` (court, lane or passage, earth), `pad` (a small floor). `tilt: true` fits a plane; `slope: [[x, z, y], [x, z, y]]` gives one by two points read off the sheets, where shadow or rubble throws the fit off. `y` only where the scan sees no ground; it is then marked inferred. Optional `label` (its name in the viewer) and `ground: "earth"` (packed earth, not grass) |
| `houses` | `{ id, label, corners: 4 points, doors: [{ at, width?, evidence? }], on?, open?, pillars?, windows?, form?, y?, eave?, pitch?, note? }`. `pitch`: degrees, where the usual 55° cannot be (a very wide house). `eave`: metres over the floor, read off the gables' shoulders; give it where the builder's (the walls' tops, at least 2.5 m) stands too high, as where only gables are seen along a side. Corners are the walls' outer faces, in order round the house; side *i* runs from corner *i* to *i* + 1. `on: { "3": "stair-east" }` puts side 3 on that line. `open: [i]` a side without a wall. A door the scan does not show has `evidence: "inferred"` and a reason in `note` |
| `free` | walls standing above the ground on both sides: `{ name, points, thickness?, on?, toward?, inset?, top? }`; see below. Where the scan does not see one: `inferred: true`, `label`, `note`, `top` |
| `stairs` | `{ name, points: [foot, …, head], width, against?, head?, foot?, note? }`, or along a line: `along: [line, segment], offset, from, to`. `against: "left" \| "right" \| "both"` (going up) where it runs along a wall with no side wall of its own. `side`: the thickness of its side walls (0.6 m unless given). Ends take the level of the face beyond them; a reading that breaks the climb is dropped. `head`: the level its top step reaches; `foot` with it, for a flight the scan does not see, climbs evenly between the two |
| `plants` | outlines where the scan's ground grid stands on bushes: the hillside is not fitted to it there |
| `slopes` | `[[x, z, y], …]`: the hillside just outside the ring where the scan does not see it (inferred) |
| `flank` | `[[x, z, y], …]`: points on the open slope further off (inferred), which only steer the 30 m elevation grid: for a flank the grid carries a neighbour's lift onto |
| `rocks` | a wide face: `{ name, bed, step, note }`, the scan's surface over the whole face named `bed`, whose own level is let down under it, carried 1 m behind the walls round it. A strip beside a line: `{ name, along: [line, segment], from, to, offsets: [a, b], step, rise, note }`. A wide rock that overhangs also has a `wrap`: run `wrap.py <area>` after `fit.py` (its head says what goes in), which reads the standing faces off a 2009 mesh by bearing and height; the bake makes a solid of them (`tools/bake/rock.mjs`). Its masonry is drawn as `free` walls |
| `boulders` | loose blocks on a face: `{ name, at, least?, small?, scatter?, note? }` draws every block standing `least` m (0.55) out of the face's ground, `small` m² (0.5) or larger, as a convex stone through its scanned points (`rough.py`); `scatter: 1` strews the same stones, as thickly, where the scan is in shadow (inferred). One stone: give its outline, `ring`, and `base`, the level of its foot, where it stands across a wall's line. Unseen, by hand: `stones`, a list of convex blocks by their corners `[x, y, z]`, with `label` and `note` (inferred) |

A face with `rough: true` is a slope, not a level: a smooth surface through the
ground the scan sees between boulders and plants (with `ground: "slope"`, grass
and scrub). Where a `"seam"` parts it from ground within 1.3 m of its own height
the slope runs through to it and no wall is built. `python3 tools/cast/plan/rough.py
<s> <box> out.png` shows what it reads as ground and as blocks.

An area the scan does not see (`north-east-terraces`) is drawn on other sources:
give it `source`, `evidence: "inferred"` and `basis`, a sentence on what its
lines and levels rest on, and a `y` on every face.

`"open"` is a seam where no wall may be built although the levels differ,
because something the plan does not draw stands there (the Torreón's rock,
with the cave under it).

**Beyond the outline.** The scan's ground grid stops at OpenStreetMap's outline.
When a ring crosses it, run `estate.py` (the outline of the works grown round
the plans) and `ground.py <s>` (the ground beyond it in 3 m cells, with the
sketches' `slopes`), so that the hillside meets the area's edge.

A third entry `"pin"` keeps a point where it is drawn: give it to a corner that
several lines share, and to edges under 0.6 m apart, which the fit would
confuse.

A third entry `"seam"` in a point marks the segment that starts there as
**not a wall**: the fit leaves it where it is drawn. Use it where the ring
crosses open ground, and wherever ground changes without a wall you can see.

**Free walls.** A retaining wall ends level with the ground it holds. Where
the scan's face goes on above that ground (a parapet, a court's wall), add a
`free` wall `on` the same line: its outer face is the line and its body lies
towards the point `toward`, which is nearly always the higher ground. Its head
is read from the scan; give `top` where a plant or a broken stretch misleads
it. Without `on`, both faces are fitted and the points run along the middle.
Do not add one along a house's side: the house has that wall. Free walls
cannot have windows or niches yet; note where the scan shows them.

**Seam or unseen wall?** `"seam"` where the ground runs on at one level, or
changes without a wall. Where two levels clearly meet but the face is in
shadow, leave out `"seam"`: a wall is built, and the fit's `NOT ON A FACE` is
then expected; say so in `note`.

**Floors the scan does not see** (house and yard interiors): from the wall
round them, in this order: the foot of a doorway or of the wall's inner face
in a section; a stair's or lane's level at the door; niche sills less 1.1 m;
eaves less 2.5 m. Give `y` and say which. The same where the few returns are
wall tops, which the fit would take for the floor (a level 2 to 4 m above
its neighbours, few square metres seen).

`windows`: `{ along: [line, segment], s, width, sill, head }`, `s` metres
along that line's segment, read off an elevation of it.

**Stairs between walls.** Most flights run from wall to wall. Draw the wall
lines on both sides, a sloping face between them, and give the stair
`against: "both"`; without it the builder adds a side wall 0.6 m wide on each
side, which the scan rarely shows.

**Small courts** (1 to 3 m across) read best on a shaded height plot of the
cloud at 5 cm a cell. Give their levels: too little floor is seen to fit one.

**Ruins.** Before drawing loose stubs, test whether they lie on one house:
turn the view to the walls' direction and see if the fragments fall on the
four sides of a rectangle, with a gap about 1 m wide for a doorway. A stub
that belongs to nothing is rarely right.

**Beside a finished area**, take the shared stretch of ring from its *plan*
(the fitted points, not the sketch's), every segment marked `"seam"`. The
finished area's wall stands there already.

**Beside ground not drawn yet**, the old rules' walls are cut at the ring and
their stairs stop short of it. End the ring on a wall the scan shows, not in
the middle of a stair or a group of small structures; what looks torn just
outside it is the next area's work.

## 3. Fit

    python3 tools/cast/plan/fit.py <s> <area> --draw out.png --px 20

It prints what every line and level rests on. Work through it until each
warning is gone or explained in the sketch's `note`:

- `NOT ON A FACE: segments [i]`: no scanned face there. Either the point is
  off, or there is no wall (`"seam"`).
- `seen` under about 60 %: look at that stretch on the sheet again.
- `moved up to` over 0.7 m: it probably took the wrong wall.
- `loose end`: a line that stops in open ground; run it to the wall it meets.
  Where two fitted lines just miss each other, give both the same corner point.
- `no level for a face of … m² round x, z`: ground without an entry in
  `faces`. A tiny one means two lines cross that should meet.
- `the same face as …`: a line is missing between the two.
- a level with a wide `p10..p90` (over 0.4 m, untilted): two levels in one
  face, or plants.

Look at the drawing: cyan lines on orange faces, everywhere.

## 4. Build and compare

    node tools/cast/plan/model-parts.mjs <s> <box>        # 40 s: the model as the bake builds it
    python3 tools/cast/plan/compare.py <s> out.png '[["name",[eye],[target],fov], …]'

`compare.py` puts model and cloud side by side from the same cameras. Take at
least six: two from above at an angle, one along each main wall or stair at
eye height, one of each house front. Look for holes, floating or buried
walls, slabs the scan does not have, and anything the scan has that the
model lacks. Roofs and gables stand in the model only.

Then cut at least three sections right across the area, through every kind
of wall in it: red must lie on white, faces and thickness as well as levels.
(The first two areas had every parapet a wall's thickness too far out, which
no view from a distance showed.)

Then the numbers over the area:

    node tools/review/llaqta.mjs --log --box <box>        # 75 s

## Temples: stone by stone

Fine ashlar is not drawn from the stone maps. A monument is a file in
`data/sites/machu-picchu/monuments/` (chains of wall with courses, lean,
openings, niches and pegs; `blocks`, single stones), built by
`tools/bake/parts/llaqta-monuments.mjs`; its area's plan holds only the ground.

- `python3 tools/cast/place_mesh.py <s> <mesh> x,z --write` places a CAST 2009
  mesh on the cloud where its building is known to stand.
- `python3 tools/cast/plan/ortho.py <mesh> x0,z0,x1,z1 out.png` shows one wall
  straight on at any scale; more points unroll a curved wall. Read courses and
  openings off it.
- `python3 tools/cast/plan/facets.py <monument> <mesh>` fits the hand-drawn
  `facets` of a carved stone (the Intihuatana) to its mesh.
- `python3 tools/cast/plan/skirt.py <monument> <mesh>` fills in the rock under a
  wall (`skirts`) and inside it (`mounds`).

## 5. An area is done when

- the fit's list is clean or every exception is explained;
- `llaqta.mjs`: level − scan median |d| at most 0.1 m, ground − scan at most
  0.2 m (among close-set houses leave out the cells where the scan stands
  over 1.2 m above the model: they are wall heads), and the whole-site lint (hillside above a wall top, doubled walls)
  no worse than before;
- the build prints no warning naming the area (`no face of the plan at …`);
- the views and sections show no difference you cannot explain, and none of
  the faults above;
- `npm test` passes.

Where the scan shows nothing, fill in as an Inca builder would and mark it
(`evidence: "inferred"`, `y`, `note`); do not leave a hole.
`score.py <s>` (after `model-plan.mjs <s>`) says how much of all the model's
walls lies on a scanned one, beside chance.

## Ways between the areas

A plan draws only the stairs the scan or a photograph shows, so finished areas
can stand cut off from one another. After fitting an area:

1. `LINKS=0 node tools/review/walk.mjs <dir>` walks the bare plans.
2. `node tools/cast/plan/links.mjs <dir>` adds the least it takes to reach the
   rest, into `data/sites/machu-picchu/links.json`: stones let into the wall's
   face on the terraces, short flights elsewhere, all inferred. An entry with
   `"hand": true` is kept by later runs; edit or add one there, not in the bake.
3. `node tools/review/walk.mjs <dir2>` checks the result, and
   `node tools/cast/plan/ways.mjs <dir2> --write` draws the worn ways
   (`ways.json`), along which the bake wears the ground.

A house the walk does not reach usually has its doorway on a drop: look at the
door first, before adding a way to it.

# Stop plans

Designs of the Inca sites along the roads between Ollantaytambo and Machu
Picchu, one JSON a site. The bake builds those with a `model` block
(`tools/bake/stops.mjs`, `tools/bake/parts/stops.mjs`). Findings,
sources, photographs and build notes: `research/empire/2026-12-23-trail-stops.md`.

    node tools/stops/draw.mjs [--out dir] [--local] data/regions/urubamba/stops/x.json
    node tools/stops/ground.mjs [--list] [--write] data/regions/urubamba/stops/x.json

`draw.mjs` draws to `research/empire/figures/stops/` (north up; `--local`
keeps the plan's axes, those of the published figure). `ground.mjs` compares
the plan's levels with the model's ground and writes the `ground` block.

## Frame

`origin`: `lat`, `lon`, `bearing` (compass bearing of local +v; +u is 90°
clockwise of it) and `datum` (metres above sea level of local height 0).
Points are `[u, v]` in metres. All heights (`floor`, `foot`, `head`, `y`,
`top`) are metres above the datum. `tools/stops/plan.mjs` converts to and
from longitude and latitude. `frame` names the model ground the stop stands
on (`machu-picchu` tile or `urubamba` corridor).

The datum is chosen to fit the model's ground, which differs from the true
altitude by up to tens of metres. Levels within a plan are relative: anchor
the plan to the model at its origin and keep the differences.

A stop whose `frame` is `urubamba` is built by the region's own bake (`tools/bake/corridor.mjs`): the 45 m cells its
ground reaches are drawn at 2.25 m, and the viewer loads what stands there within 3 km of it.

## Items

Every item has `id`, `evidence` (`measured`, `sourced`, `inferred`,
`choice`), `source` (a key of `SOURCES` below) and `ref`. `evidence` is that of
its place and plan shape. `fills: [{fields, evidence, why}]` lists the
attributes whose evidence differs. `measured` means traced from a published
survey or measured plan; its accuracy is that of the plan (Fejos's sketches:
about a metre).

| list | fields |
|---|---|
| `buildings` | shape: `outline` (wall centre line), `rect {c, l, w, a}` or `round {c, r}`; `floor`, `height` (wall), `thick`, `batter` (degrees from vertical); `roof {type: gable, hip, ring, shed or none; pitch; eave; thatch; centre, ridge (ring: radius)}`; `openings [{type: door, front (an open side), window or niche; at [u, v] on the wall; width; height; sill; depth; jambs: single or double}]`; `storeys`; `stone` (`rustic`, `coursed`, `fine-coursed`, `fine-polygonal`); `plaster: clay`; `pegs`; `pillar` [u, v]; `walls: "listed"` where the walls are items of `walls` and the building only carries floor and roof |
| `walls` | `kind` (`terrace`, `retaining`, `enclosure`, `house`, `division`, `gate`); `line`; `thick`; `foot`, `head` (a number, or one a vertex); `batter`; `stone`; `face: left or right` (the downhill side, walking the line); `windows` [points] |
| `stairs` | `from [u, v, y]`, `to [u, v, y]`, `width`, `risers`, `material` (`stone`, `rock-cut`); `handholds`, `channel` |
| `floors` | `kind` (`court`, `plaza`, `terrace`, `path`, `platform`); shape; `y`; `surface` (`earth`, `paved`, `gravel`, `grass`) |
| `water` | `kind` `fountain` (`at`, `size [u, v]`, `y`, `depth`) or `channel` (`line`, `width`, `y`, `depth`, `covered`) |
| `rocks` | shape, `top`, `carved`, `cave` |
| `roads` | `line` with `width` and `surface` (the site's own way), `y0`, `y1` (its level where it starts and ends away from a road); or `built {file, id}` (the model's road, for reference) |

A trapezoidal opening narrows by the usual Inca taper unless the source says
otherwise; `width` is at the sill.

## Into the model

`model` sets the plan into the bake of the site named by `frame`:

- `floor`: the scene's level of local height 0 (this replaces `datum`).
- `pads`: the ground, levelled and shaped. Each has a centre `c`, a level `y`,
  its edge `r`, the `step` of the ground just beyond the edge (down behind a
  revetment, up before a bank's wall) and `fade`, the metres over which it
  gives way to the model's hillside: `r`, `step` and `fade` by compass bearing
  from `c`, `[[bearing, metres], …]` ascending.
- `beds` instead of `pads`, for a stop built in terraces, whose floors and walls
  cover their whole ground: under the `floors` and `bays` (`{outline, y}`, the
  ground under a flight of steps) the model's ground lies below the lowest
  floor about it; along each of the `aprons` (`{line, w, y}`, just outside
  the outer walls) it takes the level `y`; from there to `fade` m away it goes
  over into the hillside.
- `beds.relief` (`{u0, v0, s, n, m, dy}`): metres to add to the corridor's ground on a grid of the plan, nothing round its edge, where that ground's 45 m grid
  is too coarse for the site; `tools/stops/relief.py` makes it from the 30 m elevation model.
- `grain`: metres; for a stop that covers a whole hillside (Patallaqta), the size of its floors' triangles.
  Its sun textures are coarser too.
- `ring`: one roof bent round over the rooms of a round building: `outer` and
  `inner` radius of the walls' faces, `head` (the walls' top) and `sector`,
  two points between whose directions, clockwise, it runs.
- `roofs`: `{c, r, y}`, where a roof keeps the sky from the ground.
- `open`: `[u, v, radius]`, ground kept clear of forest.
- `ends`: `{road, at, y}`, where a road of `../roads/routes.json` stops at the site's own
  roads and at what level; give the route the same point as its `first` or `last`.

A floor of kind `platform` is ground only, unless it has `lay`. A building
whose `walls` are `listed` stands on the lines of `walls`; else its outline is
built, cut at its doors. A niche opens into the building that lists it.

A building with a `gable` roof is built as the llaqta's houses are
(`tools/bake/parts/llaqta-houses.mjs`): `outline` is then its four outer corners,
the ridge running along the first side; an opening of type `front` leaves
that side open on a pillar (`pillar: false`: without one; `pillars`: how many). With `beds`, the `line` of a `terrace` or `retaining`
wall runs half its thickness inside the edge it holds, which its face meets at the
head and stands out from towards the foot by `batter`. `level` is that of the ground
it holds, down to which its back is built. A wall with a `door` is a gate.
A `fountain` with a `spout` (metres over its floor `y`) has a basin of `size` cut before
the wall, which stands `wall` m behind `at`; `bearing` is the way the water leaves
and `run` the length of its groove. A `channel` with a `fall` (metres down at its end) is a
bay of a race; with `fall` 0 it runs level, without falling water. A `pool` is standing water
in its `outline`, with its surface at `y`.

An opening of type `window` goes through the wall, and so do the `windows` of a free wall. A `hip`
roof lies on the building's outline, or, over walls that are not a rectangle, on its `rect`. A rock
with half axes `r` is built as jointed granite: `at`, `turn` (degrees clockwise of +v), `top`, `foot`,
`lean` (how fast the top rises towards +v), `low` or `slab`; with `cuts` (`{u, v, y}`, in metres from
`at` across and along `turn`, `y` over its `foot`) it is one smooth mass with those seats and steps cut out of it. A floor with the surface `rock` is
worked granite. A building may not share its id with a floor or a wall.

`winay-wayna.json`, `phuyupatamarka.json`, `patallaqta.json`, `sayacmarca.json`, `conchamarca.json`, `chachabamba.json`, `willkaraqay.json` and `choqesuysuy.json` are written by the
script of the same name in `tools/stops/` from the traced lines: change them there. `tools/stops/layout.py` lays a site
out as faces, each at one level (the first named wins where two overlap), and puts one wall on every edge
where a face stands over its neighbour. It fills in the short stretches that would be left without one, and names any
part of the outer edge that still has none. Each script takes the model's ground as a grid
(`ground.mjs --grid`; a plan with an `extent`, `[u0, v0, u1, v1]`, gets the grid 70 m beyond it).

## Sources

Each plan cites by key:

- `fejos1944`: Fejos, P. (1944). *Archeological Explorations in the Cordillera
  Vilcabamba, Southeastern Peru.* Viking Fund Publications in Anthropology 3.
- `piaishm2`: Bastante, J. M. (ed.) (2020). *Machupicchu. Investigaciones
  interdisciplinarias*, vol. II. Dirección Desconcentrada de Cultura de Cusco.
- `osm`: © OpenStreetMap contributors, ODbL 1.0. Plans that carry OSM
  geometry (`source: "osm"`) must keep this credit where they are used.
- `photos`: openly licensed photographs, listed in the research note.
- `choice`: a design decision.

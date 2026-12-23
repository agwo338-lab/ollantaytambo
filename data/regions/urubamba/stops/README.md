# Stop plans

Designs of the Inca sites along the roads between Ollantaytambo and Machu
Picchu, one JSON a site, for a builder. Nothing bakes them yet. Findings,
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
| `roads` | `line` with `width` and `surface` (the site's own way), or `built {file, id}` (the model's road, for reference) |

A trapezoidal opening narrows by the usual Inca taper unless the source says
otherwise; `width` is at the sill.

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

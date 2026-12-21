# Feature layers: Machu Picchu

Format and schema as for Ollantaytambo (`../../ollantaytambo/features/README.md`,
`src/shared/features/schema.js`). Each layer's `layer` member gives its
source, method and licence.

| Layer | Kinds | Made by |
|---|---|---|
| `llaqta-terraces` | `terrace` (161, `use` field or platform by the PIAISHM sectors: I agricultural and III Andenes Orientales field, II urban platform; MP34), `path` with `surface: steps` (18) | `node tools/osm-terraces.mjs` from `osm/llaqta.json` (OpenStreetMap, ODbL); each wall's direction checked against the surface model (MP24) |
| `llaqta-buildings` | `claim` (99: 93 `historic=ruins`, 6 `building=yes` ways read as ruins, among them the Guardhouse, Torreón and Temple of the Condor) | the same tool; each claim stands on a level pad, its floor exported for the buildings stage (`llaqta.floors` from `tools/bake/sites/machu-picchu.mjs`) |
| `llaqta-plazas` | `platform` (3) | drawn after Astete (Tomo I p. 321); the Pisonay from an OpenStreetMap lawn |
| `llaqta-cast` | `terrace` (155) and `path` with `surface: steps` (4): retaining walls, platform edges and stairs the CAST 2005 scan shows and OpenStreetMap lacks, each with `top` (the measured upper level) and `use` (from the nearest OSM wall); on the Intihuatana hill and its flanks also the denser pass's edges (`cast-step-N`), the feet of slopes (`cast-foot-N`: the ground on their left is the slope, not a tread they hold, so they carry no `top`, and the build closes no tread behind them) and the stair from the Sacred Plaza to the Intihuatana (`cast-stair-hill-1`, evidence `inferred`: its axis read off the scan's surface, width and profile measured); and lines read off the ground grid by hand where an openly licensed photograph shows a structure the detectors miss (`cast-photo-N`, from `../levels/cast-photo-lines.geojson`: drawn only along ground cells that carry it, the photograph saying what it is and cited in the feature's `ref`; evidence `sourced`; the poses in `tools/review/views/machu-picchu-photos.json`) | `BAKE_SITE=machu-picchu node tools/cast/structures.mjs` from `../levels/cast-structures.geojson`, `../levels/cast-steps.geojson` and `../levels/cast-photo-lines.geojson` (`cast2005`, CC BY-NC 3.0): high-confidence lines only, moved into OSM's frame by the sector shifts, cut out of building outlines, duplicates of OSM walls dropped and ends snapped to the OSM walls they meet (MP100; the hill's pass with a tighter duplicate test and snap, MP106) |
| `inca-roads` | `path` (11: the Inca Trail by section from the tile's edge to the city gate, its tunnel with `structure: tunnel`, the Inca bridge road and the Huayna Picchu stair) | `node tools/osm-roads.mjs` from `../../../regions/urubamba/osm/inca-trail.json` (`node tools/fetch-roads.mjs`, OpenStreetMap API, ODbL): the route relation's members with roles main, approach and alternative, cut at the waystations; sections from Runkurakay on and the bridge road `sourced` (Fejos 1944; Wright and Valencia), the rest `inferred` |

Every layer here stands in the 2005 scan's positions, not OpenStreetMap's: on
2026-12-21 all traced coordinates were moved by the scan's sector shifts
(median 0.76 m, most 6.2 m at the Sacred Rock; `reframe.mjs` in that commit's
`tools/cast/plan/`). The tools above write OpenStreetMap's own positions, so
their output must be moved the same way before it replaces a layer.

Build order: the llaqta is built from its plan (`tools/bake/llaqta/`,
through `tools/bake/parts/llaqta.mjs`). The traced terrace walls of
`llaqta-terraces` and `llaqta-cast` and the plazas' outlines are drawn as one
wall network and cleaned by fixed rules (straightened, lines drawn twice
merged, loose ends run on into corners, Ts and returns, stubs dropped); the
treads the walls hold are closed where no line does. Each face of the
network is one level, solved as one least-squares network from the scan's
ground over it, the scan's profiles across its walls and the measured
plazas and floors (`../levels/`, `tools/bake/measured.mjs`); faces of open
hillside keep the measured ground. Each building outline stands on its face
where that is level within 0.25 m of its measured floor, otherwise on a
platform of its own (neighbours on one level sharing one), whose outline
joins the network before the faces are levelled again. Every edge between
faces that differ in level is a retaining wall as tall as the step; the
ground is cut to the faces and into the near terrain.

`llaqta-edits.json` (not a feature layer: the loader skips it) holds the few
corrections the network's rules cannot settle, as GeoJSON features with
`properties: { id, action, target?, level?, evidence, source?, ref }`:
`drop` leaves the traced line `target` (a feature key, `layer:id`) out,
`keep` makes it win every merge, `free` stands it as a free-standing wall,
`level` (a Point) sets the level of the face at the point, and `surface`
(with `class` `rock`, `bank` or `grass`) sets the hillside's surface class
within a Polygon, whose outline joins the network so the faces inside it are
hillside (rock keeps the scan's lowest surface, and a stair beside it gets
no side wall there), or over the hillside face at a Point; `ref` gives the
reason and `evidence` is `inferred` or `choice`. Format and loader:
`tools/bake/llaqta/edits.mjs`.

The roads are built after the llaqta and stop short of its ground patch
(`tools/bake/parts/inca-roads.mjs`, `tools/bake/road.mjs`): in the near
terrain each road takes a profile of flights, a bench cut into the ground
and its walls; beyond it, a strip draped on the coarse terrain
(`tools/bake/drape.mjs`).

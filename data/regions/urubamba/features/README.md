# Feature layers: the Urubamba corridor

Format and schema as for the sites (`../../../sites/ollantaytambo/features/README.md`,
`src/shared/features/schema.js`).

| Layer | Kinds | Made by |
|---|---|---|
| `inca-roads` | `path`: the Inca Trail by section over the Warmiwañusca pass to the Machu Picchu tile, its branch from Km 88, and the left-bank road from the Ollantaytambo tile to Km 82 (`left-bank-2`), all `inferred` | `node tools/road-route.mjs urubamba` from `../roads/traced-corridor.geojson` and `../roads/routes.json` |
| `inca-bridges` | `path` with `structure: bridge` and `bridge: logs`: the two crossings of the Kusichaka (`choice`) | by hand, on the road's line |

`../roads/routes.json` says for each road of the region which traced lines
or points guide it, how far it may leave them, and why; `drop` lists traced
ways that are not Inca, with the reason. `tools/road-route.mjs` lays each on
the model's ground by least cost (gradient, slope across, sheer faces, river,
distance from the guide; weights in `ROADS.route`) and writes the
`inca-roads` layer of one tile (`urubamba`, `machu-picchu`, `ollantaytambo`):
do not edit those layers by hand. The attribute `line` says how a line was
found: `fitted` (a traced line laid on the ground) or `routed` (only its
points known); `moved` is its greatest distance (m) from the guide. The
traced lines come from `node tools/fetch-roads.mjs` and
`node tools/osm-roads.mjs` (OpenStreetMap API, ODbL).

The corridor bake builds the roads on its own triangles, with their paving,
steps, walls and culverts (`benchRoads`, `tools/bake/parts/inca-roads.mjs`),
and drapes a strip under them (`trail-drape`, `tools/bake/drape.mjs`) for the
eye far off. `node tools/review/roads.mjs --site urubamba` measures them.

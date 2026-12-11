# Feature layers: the Urubamba corridor

Format and schema as for the sites (`../../../sites/ollantaytambo/features/README.md`,
`src/shared/features/schema.js`).

| Layer | Kinds | Made by |
|---|---|---|
| `inca-roads` | `path` (9: the Inca Trail by section from Km 82 and Km 88 over the Warmiwañusca pass to the Machu Picchu tile, all `inferred`: the line of the trek, with no published excavation) | `node tools/osm-roads.mjs` from `../osm/inca-trail.json` (`node tools/fetch-roads.mjs`, OpenStreetMap API, ODbL), the same run as Machu Picchu's layer |

The corridor bake draws the trail as a strip draped on its 45 m terrain
(`tools/bake/drape.mjs`, part `trail-drape` in `tools/bake/corridor.mjs`),
lit with the corridor's own light; the parts of the line inside a member's
tile are drawn by that site's bake.

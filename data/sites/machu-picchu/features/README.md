# Feature layers: Machu Picchu

Format and schema as for Ollantaytambo (`../../ollantaytambo/features/README.md`,
`src/shared/features/schema.js`). Each layer's `layer` member gives its
source, method and licence.

| Layer | Kinds | Made by |
|---|---|---|
| `llaqta-terraces` | `terrace` (161, `use` field or platform by the PIAISHM sectors: I agricultural and III Andenes Orientales field, II urban platform; MP34), `path` with `surface: steps` (18) | `node tools/osm-terraces.mjs` from `osm/llaqta.json` (OpenStreetMap, ODbL); each wall's direction checked against the surface model (MP24) |
| `llaqta-buildings` | `claim` (99: 93 `historic=ruins`, 6 `building=yes` ways read as ruins, among them the Guardhouse, Torreón and Temple of the Condor) | the same tool; each claim stands on a level pad, its floor exported for the buildings stage (`llaqta.floors` from `tools/bake/sites/machu-picchu.mjs`) |
| `llaqta-plazas` | `platform` (3) | drawn after Astete (Tomo I p. 321); the Pisonay from an OpenStreetMap lawn |
| `inca-roads` | `path` (11: the Inca Trail by section from the tile's edge to the city gate, its tunnel with `structure: tunnel`, the Inca bridge road and the Huayna Picchu stair) | `node tools/osm-roads.mjs` from `../../../regions/urubamba/osm/inca-trail.json` (`node tools/fetch-roads.mjs`, OpenStreetMap API, ODbL): the route relation's members with roles main, approach and alternative, cut at the waystations; sections from Runkurakay on and the bridge road `sourced` (Fejos 1944; Wright and Valencia), the rest `inferred` |

Build order: the terrace builder (`tools/bake/terraces.mjs`, through
`tools/bake/parts/llaqta.mjs`) levels the treads behind the walls (each plaza one plane with the walls
whose treads lie in it), then puts every claim on a level pad (the tread's or
plaza's level, or set into the ground round it, neighbours sharing one), then
cuts its ground into the near terrain.

The roads are built after the llaqta and stop short of its ground patch
(`tools/bake/parts/inca-roads.mjs`, `tools/bake/road.mjs`): in the near
terrain each road takes a profile of flights, a bench cut into the ground
and its walls; beyond it, a strip draped on the coarse terrain
(`tools/bake/drape.mjs`).

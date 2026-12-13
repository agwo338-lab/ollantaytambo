# Feature layers: Machu Picchu

Format and schema as for Ollantaytambo (`../../ollantaytambo/features/README.md`,
`src/shared/features/schema.js`). Each layer's `layer` member gives its
source, method and licence.

| Layer | Kinds | Made by |
|---|---|---|
| `llaqta-terraces` | `terrace` (161, `use` field or platform by the PIAISHM sectors: I agricultural and III Andenes Orientales field, II urban platform; MP34), `path` with `surface: steps` (18) | `node tools/osm-terraces.mjs` from `osm/llaqta.json` (OpenStreetMap, ODbL); each wall's direction checked against the surface model (MP24) |
| `llaqta-buildings` | `claim` (99: 93 `historic=ruins`, 6 `building=yes` ways read as ruins, among them the Guardhouse, Torreón and Temple of the Condor) | the same tool; each claim stands on a level pad, its floor exported for the buildings stage (`llaqta.floors` from `tools/bake/sites/machu-picchu.mjs`) |
| `llaqta-plazas` | `platform` (3) | drawn after Astete (Tomo I p. 321); the Pisonay from an OpenStreetMap lawn |
| `llaqta-cast` | `terrace` (57) and `path` with `surface: steps` (3): retaining walls, platform edges and stairs the CAST 2005 scan shows and OpenStreetMap lacks, each with `top` (the measured upper level) and `use` (from the nearest OSM wall) | `node tools/cast/structures.mjs` from `../levels/cast-structures.geojson` (`cast2005`, CC BY-NC 3.0): high-confidence lines only, moved into OSM's frame by the sector shifts, cut out of building outlines, duplicates of OSM walls dropped and ends snapped to the OSM walls they meet (MP100) |
| `inca-roads` | `path` (11: the Inca Trail by section from the tile's edge to the city gate, its tunnel with `structure: tunnel`, the Inca bridge road and the Huayna Picchu stair) | `node tools/osm-roads.mjs` from `../../../regions/urubamba/osm/inca-trail.json` (`node tools/fetch-roads.mjs`, OpenStreetMap API, ODbL): the route relation's members with roles main, approach and alternative, cut at the waystations; sections from Runkurakay on and the bridge road `sourced` (Fejos 1944; Wright and Valencia), the rest `inferred` |

Build order: the terrace builder (`tools/bake/terraces.mjs`, through
`tools/bake/parts/llaqta.mjs`) solves the llaqta's levels as one network:
each wall is cut where the scan shows its upper level step, every tread,
plaza and building floor is one level, measured ones (`../levels/`,
`tools/bake/measured.mjs`) weighted by their spread, walls with both sides
measured fix the drop between them, and the hillside (the 30 m model moved
onto the scan's ground) is a weak prior where the scan has holes. It then
puts every claim on a level pad (its measured floor, or the tread's or
plaza's level, or set into the ground round it, neighbours sharing one), and
cuts its ground into the near terrain.

The roads are built after the llaqta and stop short of its ground patch
(`tools/bake/parts/inca-roads.mjs`, `tools/bake/road.mjs`): in the near
terrain each road takes a profile of flights, a bench cut into the ground
and its walls; beyond it, a strip draped on the coarse terrain
(`tools/bake/drape.mjs`).

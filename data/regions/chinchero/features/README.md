# Feature layers: Chinchero and the upper valley

Format and schema as for the sites (`../../../sites/ollantaytambo/features/README.md`), the roads as in
`../../urubamba/features/README.md`.

| Layer | Kinds | Made by |
|---|---|---|
| `inca-roads` | `path`: the road from Urubamba by Huayllabamba, Urquillos, Chinchero and Lake Piuray towards Cusco (`valley-3` to `valley-5`; `valley-1`, `valley-2` and `valley-6` lie on the tiles of Ollantaytambo, the Urubamba corridor and Cusco), all `inferred` | `node tools/road-route.mjs chinchero` from `../../urubamba/roads/routes.json`; do not edit by hand |
| `inca-bridges` | `path` with `structure: bridge`: the rope bridge at Huayllabamba (`inferred`) | by hand, square across the river |

`../osm/lakes.json` holds the lakes' outlines (`tools/fetch-waterways.mjs`, OpenStreetMap, ODbL), `../river.json` the
Urubamba's falling line (`node tools/river-levels.mjs`), which ends at the level where the Urubamba corridor's begins.

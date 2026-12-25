# Cusco

The scene's origin is Haukaypata, the main plaza. Built so far: Saqsaywaman
with Suchuna and the round basin, the slope down to Qolqampata, Qorikancha with its terraces, the streets and
blocks from there to the plaza, the double plaza itself and the centre round it, and the districts, rivers and
fields about the city.

| File | Holds | Made by |
|---|---|---|
| `terrain/heightmap.*` | Copernicus DEM over the tile, 30 m | `BAKE_SITE=cusco npm run fetch-dem` |
| `terrain/survey.*` | The 2024 laser survey of the hill, cleaned, 1 m | `tools/saqsaywaman/plan.py` |
| `terrain/works.*` | The walls and the summit, 0.5 m, stepping inside each wall | `tools/saqsaywaman/plan.py` |
| `plan/saqsaywaman.json` | Zigzag, terrace, platform and basin walls with foot and retained height at every corner; the gates; `areas`: bare rock, the basin's ring, fields | `tools/saqsaywaman/plan.py` from `sketch.py` |
| `plan/hilltop.json` | Towers and halls on the surveyed foundations | by hand, in the survey's metres |
| `plan/qolqampata.json` | Qolqampata's terraces, halls and niched wall, the way up, the carved seats of Suchuna | by hand, in its own frame (along the front, into the hill) |
| `plan/qorikancha.json` | Qorikancha: outline, rooms, terraces, the Saphi's channel, in its own frame (u metres west along the north wall, v south) | by hand, from the published measurements of Ziółkowski and Kościuk 2018 |
| `plan/streets.json` | The streets from Intipampa to the plaza and the blocks between them: corners in metres of two frames, wall heights, gates, kanchas and halls with their reasons (`ref`) | by hand, on OpenStreetMap's lines |
| `plan/centre.json` | The double plaza (sand, stage, terraces) and the rest of the centre: street lines with their walled rivers, 15 blocks and their kanchas, levels | `tools/cusco/centre.py`, on OpenStreetMap's lines and the elevation model; houses are laid out by rule in the bake |
| `../../regions/chinchero/villages/cusco-*.json` | The eleven districts, Qotakalli, Qhataqasapatallaqta, Wimpillay and the walled rivers below the city, as village plans (`../../regions/urubamba/villages/README.md`) | `BAKE_SITE=cusco node tools/cusco/outskirts.mjs` (`HOLES=<file>` keeps the cells the city draws between runs) |
| `features/inca-roads.geojson` | The road from Chinchero and the four great roads out of the city | `node tools/road-route.mjs cusco` |
| `features/inca-bridges.geojson` | The log bridge over the Chunchullmayo | by hand |
| `landcover/`, `osm/` | As at the other sites | `tools/fetch-*.mjs` |

The survey is N. Abate's elevation model (Zenodo, doi:10.5281/zenodo.18920925,
CC BY 4.0), modified: trees, shelters, stone rows and a monument taken out
(`MODERN` in `sketch.py`), heights shifted to EGM2008. The raster itself is not
committed; `survey.py` says where it is read from.

To change a wall, edit its line in `sketch.py` and run `plan.py` (about a
minute, it needs the raster); a building, edit `hilltop.json`. Then
`BAKE_SITE=cusco node tools/bake-sites.mjs --quick` (about three minutes).
The walls of the slope between the summit and Qolqampata are drawn along its
contours (`SLOPE`), and three pieces of the basin's wall close its round
(`QOCHA_REST`): both `inferred`. Nothing is traced from the plans of Mar and Beltrán-Caballero, which are not
openly licensed: their reading of the buildings is cited in the `ref` fields.

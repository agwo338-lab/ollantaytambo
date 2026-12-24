# Cusco

The scene's origin is Haukaypata, the main plaza. Built so far: Saqsaywaman,
and a stand-in for the city as it shows from there.

| File | Holds | Made by |
|---|---|---|
| `terrain/heightmap.*` | Copernicus DEM over the tile, 30 m | `BAKE_SITE=cusco npm run fetch-dem` |
| `terrain/survey.*` | The 2024 laser survey of the hill, cleaned, 1 m | `tools/saqsaywaman/plan.py` |
| `terrain/works.*` | The walls and the summit, 0.5 m, stepping inside each wall | `tools/saqsaywaman/plan.py` |
| `plan/saqsaywaman.json` | Zigzag, terrace and platform walls with foot and retained height at every corner; the gates | `tools/saqsaywaman/plan.py` from `sketch.py` |
| `plan/hilltop.json` | Towers and halls on the surveyed foundations | by hand, in the survey's metres |
| `landcover/`, `osm/` | As at the other sites | `tools/fetch-*.mjs` |

The survey is N. Abate's elevation model (Zenodo, doi:10.5281/zenodo.18920925,
CC BY 4.0), modified: trees, shelters, stone rows and a monument taken out
(`MODERN` in `sketch.py`), heights shifted to EGM2008. The raster itself is not
committed; `survey.py` says where it is read from.

To change a wall, edit its line in `sketch.py` and run `plan.py` (about a
minute, it needs the raster); a building, edit `hilltop.json`. Then
`BAKE_SITE=cusco node tools/bake-sites.mjs --quick` (about a minute).
Nothing is traced from the plans of Mar and Beltrán-Caballero, which are not
openly licensed: their reading of the buildings is cited in the `ref` fields.

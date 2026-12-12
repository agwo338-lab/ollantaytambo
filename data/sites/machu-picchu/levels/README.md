# Measured levels: Machu Picchu

Levels of the llaqta's built surfaces measured from the CAST laser scans, for
the level-network stage. The bake does not read this folder yet.

Data: Instituto Nacional de Cultura, Center for Advanced Spatial Technologies
(University of Arkansas) and Cotsen Institute of Archaeology (UCLA), CC BY-NC
3.0 (`cast2009` in `src/shared/sources.js`). The scans themselves are not
committed; these are numbers and traced lines derived from them.

## What was measured

The six OBJ meshes CAST publishes (Principal Temple, Intiwatana, Temple of the
Sun, Temple of the Condor with the Plaza del Pisonay, Water Mirrors Room, Knob
Room; 50 % resolution). They cover about 0.2 ha of the llaqta's 11.5 ha: six
patches in the hanan core and the Condor/Mortars sector, none of the Main
Plaza, the fountains, the urban terraces outside them or the agricultural
sector. The whole-site point cloud (`cast2005`, 2005) could not be read: the
copy served since 2024 is corrupted (see
`research/machu-picchu/2026-12-12-cast-levels.md`).

## Files

| File | Content |
|---|---|
| `cast-ground.png` | 16-bit grey, 0.5 m grid: the built surface per cell (floor, tread, plaza, ground), in cm above `grid.base`; 0 = no data |
| `cast-top.png` | the same grid and coding: the highest dense surface per cell (wall tops) |
| `cast-mask.png` | 8-bit: 0 no data, 1 ground, 2 edge (a wall foot or step inside the cell; the ground value is the lowest dense surface), 3 wall top (no ground seen), 4 vegetation or overhang |
| `cast-levels.json` | the grid header (`grid`: `x0`, `z0`, `res`, `width`, `height`, `base`), the datum, each mesh's registration (`meshes`: transform, fit residuals, levelling, the rotation chosen and why, confidence) and per-feature levels (`features`) |
| `cast-structures.geojson` | retaining walls, platform edges and walls the meshes show that OpenStreetMap does not trace; the feature layers' format (`../features/README.md`), source `cast2009` |

Grid: cell `(row j, column i)` covers scene x `x0 + i·res … x0 + (i+1)·res`
and z `z0 + j·res … z0 + (j+1)·res` (rows north to south). A value `v > 0`
is the height `base + v / 100` m.

Per-feature records (`features`), each with `key` (layer:id), `kind`, the
meshes it lies in and the lowest of their registration confidences:

- `claim`, `platform`: `measured` (median, p10, p90 and count of ground cells
  inside the outline, shrunk 0.6 m for claims to keep off the walls),
  `coverage` (share of the outline with data), `model` (the same statistic on
  the current build's ground) and, for claims, `model_floor` (the floor the
  terrace builder gives the claim) and `wall_top_max` (p90 of the tops).
- `terrace`: along the wall at 1 m stations, the wall found as the largest
  drop within 4 m of the traced line; `upper`, `lower`, `riser`, the wall's
  `offset` from the OSM line (m, positive to the upper side), and the wall
  top above the ground on each side; `model` the same on the build.

## Datum and accuracy

Each mesh was levelled (its floors, or its walls' batter where the floors
disagree), placed in plan by a fit to the OSM outline of its structure
(median wall-to-outline distance 0.35-0.65 m; the Condor 4 m) and given the
median height of the Copernicus model under it. So:

- within one mesh, relative levels are measured: about 0.05 m, plus up to
  about 2° of levelling error over its extent (0.3 m over 10 m);
- the Water Mirrors and Knob rooms share one scanner frame, so their relative
  levels are measured too;
- between meshes, and against sea level, the levels carry the 30 m model's
  error at that place: a few metres, more on the Intihuatana hill, which the
  model smooths away.

Regenerate (raw files in `data/raw/cast/`, see `tools/cast/`):

```sh
python3 -I tools/cast/read_obj.py data/raw/cast/obj
python3 -I tools/cast/register.py
BAKE_SITE=machu-picchu node tools/cast/model-levels.mjs <scratch>/model
python3 -I tools/cast/measure.py <scratch> <scratch>/model
```

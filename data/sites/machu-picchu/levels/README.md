# Measured levels: Machu Picchu

Levels of the llaqta's built surfaces measured from the CAST laser scans, for
the level network. The bake reads the grids and `cast-levels.json` through
`tools/bake/measured.mjs` (levels of walls, floors and plazas, the ground
round the llaqta and profiles across the walls); `cast-structures.geojson`
and `cast-steps.geojson` enter as the `llaqta-cast` feature layer
(`tools/cast/structures.mjs`).

Data: Instituto Nacional de Cultura, Center for Advanced Spatial Technologies
(University of Arkansas) and Cotsen Institute of Archaeology (UCLA), CC BY-NC
3.0 (`cast2005`, with `cast2009`, in `src/shared/sources.js`). The scans
themselves are not committed; these are numbers and traced lines derived from
them. Research notes: `research/machu-picchu/2026-12-13-cast-whole-site.md`
(this dataset) and `2026-12-12-cast-levels.md` (the first, mesh-only one).

## What was measured

The registered 2005 cloud from tDAR (doi:10.6067/XCV8H70GPJ,
`MP2005_GR.txt`: 78,937,589 points from six Optech ILRIS-3D stations, 5–8
July 2005, registered in PolyWorks with a 0.016 m global error), merged with
three of the six 2009 OBJ meshes that fit it to within 10 cm (Intiwatana,
Principal Temple, Temple of the Condor with the Plaza del Pisonay; the Temple
of the Sun, Water Mirrors and Knob Room meshes did not fit and are left out).

Coverage: the 0.5 m ground grid has ground in 4.2 ha of the 11.5 ha OSM
outline (37 % of its cells); by sector, the Main Plaza 82 %, Condor and
Pisonay 76 %, Intihuatana and the western terraces 73 %, Sacred Rock and the
north plaza 65 %, Royal Residence and Torreón 56 %, Sacred Plaza 48 %,
southern group and main gate 46 %, Guardhouse and upper agricultural
terraces 39 %, eastern group 38 %, eastern agricultural terraces 28 %. Inside
buildings the floors are seen where the scanners looked over the walls; the
narrow stairs, the dry moat and the lower eastern terraces are mostly holes.
On the agricultural terraces the cloud sees the risers well and the treads
in strips.

## Files

| File | Content |
|---|---|
| `ground-beyond.json` | ground beyond the outline the grids stop at, 3 m cells from the same cloud round the Guardhouse and the ridge behind it, with points set by hand from the plans (`tools/cast/plan/ground.py`) |
| `cast-ground.png` | 16-bit grey, 0.5 m grid: the built surface per cell (floor, tread, plaza, ground: the lowest dense surface, walls and vegetation removed), in cm above `grid.base`; 0 = no data or outside the outline |
| `cast-top.png` | the same grid and coding: the highest dense surface per cell (wall tops) |
| `cast-mask.png` | 8-bit: 0 no data, 1 ground, 2 edge (a wall foot or step in the cell; ground is its lowest dense surface), 3 wall top (no ground seen), 4 vegetation or overhang, 5 outside the llaqta outline (OSM way 157376572) |
| `cast-levels.json` | the grid header (`grid`), the cloud's registration (`registration`: levelling, rotation, offset, datum, plan fit and residuals per sector), the 2009 meshes' fit to the cloud (`meshes_2009`), coverage, and per-feature levels (`features`) |
| `cast-structures.geojson` | retaining walls, platform edges, walls and stairs the cloud shows that OpenStreetMap does not trace, in the feature layers' format (`../features/README.md`), source `cast2005`, each with a `confidence` (high: a clean line; medium: a ragged one) |
| `cast-peaks.png`, `cast-peaks.json` | Huayna Picchu and Huchuy Picchu beyond the llaqta's northern end (scene x −250 to 250, z −800 to −180): 16-bit grey, 5 m cells, the median height of the cloud's points in each cell (five or more), spikes and lone cells dropped, then a 3 × 3 median; same coding as the grids above (`tools/cast/peaks.py`). The llaqta's stations saw the peak's south and south-east faces to the summit and station 5 stood on Huchuy Picchu; the bake sets the terrain on it (`tools/bake/sites/machu-picchu.mjs`, `scanPeaks`) |
| `cast-steps.geojson` | on the Intihuatana hill and its flanks and on the eastern flank below the plateau's edge, where the risers stand 1.5–3 m apart and the 0.5 m grids hold the edges only in pieces: the heads of the risers (`cast-step-N`), the feet of slopes with no riser above them (`cast-foot-N`) and the stair from the Sacred Plaza to the Intihuatana (`cast-stair-hill-1`), traced from a 0.25 m lowest surface of the cloud (`tools/cast/steps.py`; method in the file's `layer`) |

Grid: 884 × 1272 cells; cell `(row j, column i)` covers scene x
`x0 + i·res … x0 + (i+1)·res` and z `z0 + j·res … z0 + (j+1)·res` (rows north
to south), with `x0` −190, `z0` −200, `res` 0.5. A value `v > 0` is the height
`base + v / 100` m, `base` 2,300.

Per-feature records (`features`), each with `key` (layer:id) and `kind`, for
every claim, platform, terrace wall and stair in the site's feature layers:

- `claim`, `platform`: `measured` (median, p10, p90 and count of ground cells
  inside the outline, shrunk 0.6 m for claims to keep off the walls),
  `coverage` (share of the outline with data), `model` (the same statistic on
  the current build's ground), and for claims `model_floor`, `wall_top`
  (p90 of the tops inside and its height above the floor) and `outside` (the
  ground in a 1–4 m ring outside each side: a building's platform edge).
- `terrace`: along the wall at 1 m stations, the wall found as the largest
  drop within 4 m of the traced line; `upper`, `lower`, `riser`, the wall's
  `offset` from the OSM line, the wall top above the ground on each side, and
  `use` (field or platform); `model` the same on the build.
- `path` (stairs): top, bottom, length, and step count and riser where the
  raw points along the stair resolve them; `model` the build's ends.

## Registration, datum and accuracy

- Levelled by the mode of the floor normals (1.27° of tilt; the two halves
  of the cloud agree to 0.01°). Treads and floors left after it show a common
  residual of about 0.5°, so levels far apart (over 100 m) carry up to about
  1 m of tilt error; within a sector, relative levels are good to about
  0.1 m.
- Plan: rotation and offset fitted to OSM building outlines and walls by ICP,
  scale held at 1 (the 2009 meshes fit the cloud at scale 1.0000–1.0004).
  OSM-to-cloud median distance 0.25–0.7 m in most sectors, 1.1–2.2 m in the
  Sacred Plaza, the north plaza and the eastern terraces; regional shifts up
  to 3 m (6–9 m at the Sacred Rock). The shifts and a free-scale fit
  (0.944) put OSM's llaqta about 5 % smaller than the scan, not larger as
  first written (MP100). The site's frame is the scan's: the traced features
  were moved onto it by their sectors' shifts on 2026-12-21, and the bake
  reads the grid where it stands (`tools/bake/measured.mjs`).
- Datum: the median of the Copernicus GLO-30 model at its nodes over open
  ground inside the llaqta (11 nodes, sd 1.7 m): so about ±0.5 m on the
  whole. Fountain #1 (2,437 m, Wright 2021) could not be identified in the
  cloud as a structure; the passage it sits in reads 2,436.6–2,439.5 m on
  this datum, consistent with it.

Regenerate (raw files in `data/raw/cast/`, see `tools/cast/`; the cloud
reader writes a 1 GB memmap to the scratch directory):

```sh
python3 -I tools/cast/read_cloud.py <tdar>/MP2005_GR.txt <scratch>/cloud
CAST_CLOUD=<scratch>/cloud python3 -I tools/cast/register_cloud.py
CAST_CLOUD=<scratch>/cloud python3 -I tools/cast/check_meshes.py
BAKE_SITE=machu-picchu node tools/cast/model-levels.mjs <scratch>/model
CAST_CLOUD=<scratch>/cloud python3 -I tools/cast/measure_cloud.py <scratch> <scratch>/model
CAST_CLOUD=<scratch>/cloud python3 -I tools/cast/steps.py <scratch>
BAKE_SITE=machu-picchu node tools/cast/structures.mjs
python3 -I tools/cast/review_cloud.py <scratch> <scratch>/model [E0 N0 E1 N1 name ...]
```

`check_meshes.py` needs the 2009 meshes (`read_obj.py`, `register.py`, as
before).

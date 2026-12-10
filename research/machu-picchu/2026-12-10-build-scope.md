# Machu Picchu: build scope after the site setup (working notes, 2026-12-10)

Scoping run written while setting Machu Picchu up as the project's second
site. It starts from what the setup measured on the committed data (DEM,
land cover, OpenStreetMap extract), from the two earlier runs
([machu-picchu-sources](2026-12-10-machu-picchu-sources.md), cited below as
*sources §n*, and [machu-picchu-dating](2026-12-10-machu-picchu-dating.md)),
and from a read of the bake code for what carries over from Ollantaytambo.
No new web sources were consulted beyond OpenStreetMap's REST API (read-only)
for three summit nodes. Confidence is marked where it matters; numbers
computed here are reproducible from the committed files in
`data/sites/machu-picchu/`.

## 1. Where the site stands after the setup

- **Frame.** `machu-picchu` in `SITES` (`src/shared/config.js`): origin
  13.16333° S, 72.54556° W (Wikidata Q676203's point for the site, in the
  middle of the llaqta), a 16 km square tile at 30 m (535 × 535 nodes, 1,333–4,593 m),
  and a 7.5 m near mesh over x −1,800…2,100, z −1,500…1,800 m (the ridge,
  Huayna Picchu, Putucusi, the river loop and the slope to Intipunku).
- **Why 16 km.** A horizon trace over the Copernicus tile (scratch script,
  1° azimuth steps) from the main plaza: the horizon gains at most 2.3° from
  terrain beyond 8 km and at most 1° beyond 10 km. From the Guardhouse and
  the Intihuatana a gap to the west-south-west (azimuth 240–266°) opens onto
  peaks 14–18 km out that add 3–4°. 16 km (8 km each side) keeps those
  within or at the tile's edge; 20 km would cost 56% more coarse vertices
  for under a degree of horizon. (Confidence: high for the DEM; the
  horizon itself is the DEM's.)
- **Terrain.** Copernicus GLO-30 (same tile as Ollantaytambo, S14 W073). The
  core reads 2,437–2,444 m, which matches Wright's 2,437 m for fountain 1
  (sources §2.3). Three narrow summits read low: the highest node within
  200 m of each OSM summit lies 144 m (Huayna Picchu, 2,549 against OSM
  `ele=2693`), 61 m (Machu Picchu mountain, 3,000 against 3,061.28) and
  101 m (Putucusi, 2,519 against 2,620) below; at the summit points
  themselves the deficit is 224, 69 and 116 m. The bake now raises each
  summit to its OSM height with a correction that falls off with the square
  of the distance to zero at 250 m (`mp.terrain`, peaks `sourced` from OSM,
  radius `choice`). Without it Huayna Picchu, the mountain every view of
  the llaqta is framed on, sat as a rounded knoll barely above the ridge.
  OSM nodes: 1696000048, 1337820969, 966961221 (read 2026-12-10 through the
  OSM API).
- **Land cover.** ESA WorldCover 2021 and six Sentinel-2 L2A scenes of June–July 2023
  on tile 18LYL. The eastern orbit's swath ends at about 72.538° W at this
  latitude (its scenes are 61% no-data), so the site uses the western
  orbit (about 13% no-data); the composite covers 87.4% of the tile.
  WorldCover classes on the 16 km tile: tree 68.6%, grass 23.1%, shrub
  7.2%, bare 0.5%, water 0.3%, built 0.2%. Tree cover by height band:
  71% at 2,200–2,700 m, 88% at 2,700–3,200 m, 84% at 3,200–3,700 m; grass
  takes 52% above 3,700 m and 38% of the ground below 2,200 m (burnt and
  cleared lower slopes, the railway and Aguas Calientes). Medians of the
  sunlit Sentinel-2 composite (linear reflectance, R G B): tree
  [0.024, 0.034, 0.019], grass [0.063, 0.056, 0.036], shrub
  [0.041, 0.047, 0.026]. The Urubamba's WorldCover water pixels give a mean
  channel width of about 7 m within 2.5 km of the site against 32 m at
  Ollantaytambo: the gorge and the forest hide the river from a 10 m
  classifier, so the river width is a parameter (20 m, `choice`).
- **Cover rules** (`src/shared/params/sites/machu-picchu/landcover.js`, all
  `choice`): trees stay montane forest (a new FOREST class with the measured
  tree albedo); built-up land returns to forest or riparian growth; inside
  the OSM outline of the archaeological site (way 157376572, 11.5 ha)
  everything but water and rock becomes worked terrace, untinted by today's
  mown lawns. Tree crowns are *not* lowered (the DEM's canopy surface stands
  for the forest) and no trees are placed: the dry-valley species of
  Ollantaytambo would be wrong here.
- **OSM extract** (`data/sites/machu-picchu/osm/llaqta.json`, bbox
  72.550–72.532° W, 13.172–13.154° S): 515 ways and 22 tagged points. By
  tag: 183 `barrier=retaining_wall` (6,075 m in all, median 26 m),
  93 `building=ruins`, 43 `landuse=grass`, 39 footways, 36 `highway=steps`,
  36 `building=yes` (modern), 19 paths, 18 `barrier=wall`, 9 ridges,
  6 cliffs, 1 ditch. Waterways for the tile (78 ways, Río Urubamba,
  Ahobamba and their streams) in `osm/waterways.json`.
- **Bake cost.** Terrain only: 286,225 coarse and 229,761 near vertices,
  999,312 triangles exported, 7.0 MB GLB. A quick bake from nothing took
  41 s (trace 30 s on 4 threads; 58% of trace time on the near mesh's sun
  texture). After the summit correction a relight retraced 6% of vertices
  and 17% of texels in 9 s, but the dirty-cell check took 97 s: the check,
  not the trace, dominated.

## 2. What carries over from Ollantaytambo

| Piece | Where | Carries over? | Work needed |
|---|---|---|---|
| Terrain, near mesh, sun texture, sub-grid relief | `tools/bake/parts/terrain.mjs`, `relief.mjs` | Yes (in use) | Site hooks now exist: `heights`, `shape`, `keep`, `clear`, `estate` (`configureTerrain`). |
| Feature layers, schema, loader, `_FEATURE` table | `src/shared/features/schema.js`, `tools/bake/features.mjs` | Yes | Kinds `terrace`, `platform`, `fountain`, `canal`, `path`, `block`, `surface`, `claim` exist in the schema. |
| Ground edits (`surface`: level, offset, blend) | `tools/bake/ground.mjs` | Yes | Edits must lie inside the near region less 60 m. |
| Surveyed walls and buildings | `tools/bake/parts/surveyed.mjs` | Mostly | Builds only `wall` and `building`; its list of layers built by other parts (`OWN_PART`) names Ollantaytambo's layers and should become per site. |
| Building typology: walls with batter, gables, niches, doors, pegs | `tools/bake/parts/town.mjs` (`addBuilding`), `tools/bake/town/shapes.mjs` | Yes for the building itself | The typology's kancha layout and street grid (`town/grid.mjs`, `town/streets.mjs`) are tied to Ollantaytambo's orthogonal plan and do not apply: Machu Picchu's buildings follow the contours and the bedrock. Use `addBuilding` with traced footprints only. |
| Thatch | `tools/bake/town/thatch.mjs` | Yes | Puelles's 55° gable average (sources §3.4) as a site parameter; *yunka ichu* noted by him. |
| Terraces | `tools/bake/parts/pumatallis.mjs` | The method, not the code | Pumatallis is one flight in a (u, v) frame, on its own 0.5 m ground patch cut into the near mesh. Machu Picchu has about 180 wall runs over 4.9 ha of farm terraces plus the urban platforms; it needs a generic `terrace` builder from feature lines (see §4). |
| Fountains, canals | `tools/bake/parts/water.mjs`, `water/` | The forms | The Princess Fountain complex is laid out in its own frame; the fountain and canal shapes can be lifted into functions of a `fountain` / `canal` feature. |
| Life layer | `tools/bake/parts/life.mjs`, `tools/bake/life/*` | Objects and figures yes; placement no | It anchors on the houses and courts the town builders record (`anchors`). Machu Picchu's houses would need to record anchors the same way. The 1520 switch is changing this layer now; wait for it. |
| Vegetation | `tools/bake/vegetation/` | No | Species and rules are the dry valley's; the cloud forest needs its own (see §3). |
| Map, minimap, labels | `src/map/`, `src/minimap.js`, `src/landmarks.js` | Yes (in use) | The map's Urubamba detail image ends a few kilometres west of the site. |

## 3. What is new at Machu Picchu

1. **Terrain at terrace scale on a ridge.** The llaqta is a staircase of
   platforms and terraces (risers 1.8–5.5 m, Burger; up to about 4 m,
   Wright 2021; sources §3.5) on a ridge whose 30 m DEM is a smooth hump.
   The DEM agrees on the mean level (±7 m) but holds none of the steps. The
   terraces have to be built entirely from traced walls plus levels fitted
   to the DEM, as at the Pumatallis, but over about 13 ha instead of about
   1 ha.
2. **Buildings on carved bedrock.** The Torreón stands on a carved outcrop;
   the Intihuatana, Sacred Rock, Condor and the Royal Tomb are carved living
   rock; Astete describes boulders kept as supports and wakas (sources
   §5). The bake has no rock part. A first version: a `block`-like
   `outcrop` feature (outline polygon, top height, worked faces as planes)
   built as a faceted solid, with the building's walls sitting on it. The
   shapes need photographs or the CAST scans (non-commercial; for checking
   dimensions only, never committed; sources §2.3).
3. **Fine masonry upper town.** Torreón, Royal Residence, Principal Temple,
   Three Windows in fine ashlar; polygonal "cellular" masonry with mortar in
   the lower town (Puelles; sources §3.3). Ollantaytambo's Temple of the Sun
   part (`tools/bake/parts/temple.mjs`) has the fine-masonry joints; the
   lower town's fieldstone matches the typology.
4. **Cloud-forest vegetation.** Ollantaytambo's species list (willow,
   molle, kiswar, cacti) and its placement rules do not apply. The forest
   currently shows as the DSM canopy surface coloured with the measured
   tree albedo, which reads correctly from a distance and as a smooth
   green carpet up close. Trees along the llaqta's edge and on the slopes
   below the walls are what a walker sees; they need a species and
   structure research run first (the earlier runs did not cover it).
5. **Unfinished works** as a visible state (western retaining walls, the
   cutting yard in conjuntos 12–13, the ushnu ramp, the second canal
   branch; Astete, sources §5), each `inferred`.
6. **The gorge.** The river 450 m below on three sides is a large part of
   every view. The river channel, its boulders and the riparian strip are
   new at this scale; the existing river code (`RIVER_WIDTH`, riparian
   classes) only paints them.

## 4. Data to trace, and how

| Data | Source | Method | Evidence |
|---|---|---|---|
| Terrace and platform walls (183 runs) | OSM `barrier=retaining_wall` in `llaqta.json` | Convert each way to a `terrace` feature (OSM's convention puts a retaining wall's lower side on the right of the way, by my recollection of the OSM wiki; check against the DEM's fall line and flip where they disagree). Tread levels: fit to the DEM as at the Pumatallis, one level per wall, constrained by the riser ranges above. | geometry `sourced` (OSM, ODbL); levels `inferred` |
| Building footprints (93) | OSM `building=ruins` | `building` features with wall thickness 0.80–0.90 m and batter 86°–86°20′ (Puelles, measured; sources §3.4); heights from Puelles's table where the building matches, else the typology. | outline `sourced`, height and roof `inferred` |
| The ~80 buildings OSM lacks; conjunto numbers | PIAISHM plates in Tomo I (Bastante et al., pp. 141–236) | Georeference each plate on OSM corners (similarity transform, as Protzen's Fig. 2.13 at Ollantaytambo), trace by hand, record `ref` and RMSE in the layer. | `sourced` |
| Plazas and platform levels | Astete Tomo I p. 321 (Plaza Principal 90 × 25 m, Pisonay 35 × 17 m, Guardhouse platform 60 × 30 m) and the OSM lawns | `platform` polygons with levels from the DEM mean, `surface` edits to level them. | outline `sourced`, level `inferred` |
| Stairs and paths | OSM `highway=steps` (36), footways (39), paths | `path` features with `surface: steps`; flight heights from the terrace levels they join. | `sourced` |
| Canal and 16 fountains | Wright & Valencia Figs. 6–8 (Tomo I), Wright 2021 Fig. 7, the OSM ditch (40 m) | Trace the canal line and fountain points from the figures, georeferenced on OSM buildings; canal section 13 × 12 cm, slope 2.5–4.8% (sources §3.6). | `sourced` |
| Outer and inner walls, main gate | OSM `barrier=wall` (18); Wright & Valencia Fig. 2 | `wall` features. | `sourced` |
| Carved outcrops | Photographs (Commons), CAST scans for dimensions | `outcrop` outlines and heights. | `inferred` |
| Summit heights | OSM `ele` (done); a national 1:25,000 sheet would be better | — | `sourced` |

Order of tracing follows the build stages below. Keep each tracing a layer
in `data/sites/machu-picchu/features/`, with OSM-derived layers marked ODbL
in `layer.notes`.

## 5. Build stages

1. **Ground of the llaqta (recommended first step).** A generic `terrace`
   builder (feature lines → walls with stone heads and level treads; one
   ground patch for the llaqta at 1 m, cut into the near mesh as the
   Pumatallis and water works are), fed by a layer converted from the 183
   OSM retaining walls, plus `platform` levels for the three plazas and the
   stairs as `path` features. It reuses `surface` edits, the hole mechanism
   in `terrainParts`, the sun texture for treads and the atlas for wall
   faces. This one step changes every view of the site (the staircase
   silhouette against Huayna Picchu is the image of Machu Picchu), rests
   on the best data (OSM walls, measured riser ranges), and is the ground
   every later stage stands on. The `estate` reading already reserves the
   outline for it.
2. **Buildings from OSM footprints**, roofed with thatch at the 55° gable
   pitch, using `addBuilding` with Machu Picchu's parameters
   (`mp.wall.*`, `mp.roof.*` from sources' proposed parameters).
   `OWN_PART` in `surveyed.mjs` made per site.
3. **The hanan core** (Torreón on its rock, Royal Residence, Principal
   Temple, Three Windows, Intihuatana, Sacred Rock) with the outcrop
   feature and the fine-masonry joints of `temple.mjs`.
4. **Water**: canal and the 16 fountains, flowing in the dry season
   (Wright 2021: spring 23–125 L/min).
5. **Hurin, gate and guardhouse** (Morteros, Tres Portadas, Condor; the
   kallanka and stores inside the gate), and the PIAISHM tracings of the
   missing buildings.
6. **Cloud-forest edge**: trees and shrubs on the slopes within about 300 m
   of the walls, after a vegetation research run; distant forest stays the
   coloured canopy surface.
7. **Unfinished works** (`inferred`).
8. **Life layer** at Machu Picchu (after the 1520 switch settles): up to 750
   people in the dry season (Burger; Salazar 2023), stature from Verano,
   maize-heavy cooking, metalworking, llama strings at the gate.
9. **Later**: Huayna Picchu path, summit terraces and Temple of the Moon;
   the Inca Trail to Intipunku; the Inca bridge.

## 6. Risks

- **Trace cost.** Ollantaytambo's town is the bake's cost centre; Machu
  Picchu packs more vertical surface (terrace faces, steps) into a smaller
  area. Terrace faces and treads must go through the atlas and sun texture,
  not dense meshes, and the life layer stays `minor`. The dirty-cell check
  took longer than the trace on the terrain-only relight (97 s against
  9 s); with more parts it will matter on the CI runner.
- **Terrace direction and levels.** OSM retaining walls carry no height and
  their direction may be inconsistent. A wrong flip makes a terrace climb
  the wrong way; check every wall against the DEM slope and log the
  flips. Tread levels fitted to a 30 m DEM over a 2–5 m staircase are
  inferences; keep the riser range as a constraint.
- **The DEM is a surface model.** Outside the cleared ruin it is the forest
  canopy, 10–30 m above the ground (recollection, not measured here). The
  terraces outside the outline (east flank, the slopes below the
  Guardhouse) sit under forest in the DEM; building them there means
  lowering the ground first, without a ground model to lower it to.
- **Summit correction.** OSM elevations are of unknown provenance
  (probably national maps or GPS) and Huayna Picchu is also published at
  about 2,720 m. The correction is a shape choice; a finer DEM would
  replace it.
- **Date.** The occupation's end is contested (dating run: defensible, not
  safe, for the 1520s). The model's date moves to 20 May 1520; an earlier date is, if
  anything, less exposed to the contested end (c. 1495, Lane & Marsh).
- **Imagery.** The land-cover colour is today's; inside the outline it is
  replaced by a uniform terrace colour that reads as a bare tan surface
  until stage 1 builds the terraces.
- **Copyrighted plans.** Plates from Tomo I and Wright's books can be
  traced (coordinates only) but not committed as images.

## 7. Recommended first build step

Stage 1: the generic `terrace` builder and a feature layer converted from
the OSM retaining walls, with plaza `platform` levels from Astete and the
stairs from OSM. Start with the agricultural sector south of the main gate
(a regular flight, closest to the Pumatallis case), then extend to the urban
platforms.

## Open questions

1. Summit heights: national 1:25,000 sheet values for Huayna Picchu,
   Machu Picchu mountain and Putucusi, and the vertical datum of the OSM
   `ele` tags; is a 250 m correction radius right for each?
2. OSM retaining-wall direction: is it consistent in this extract? A
   per-wall check against the DEM is the first task of stage 1.
3. How far the Inca clearance and terracing extended beyond today's
   cleared outline (east flank, below the Guardhouse, the Huayna Picchu
   saddle) and what grew on the slopes in the 1520s: secondary growth,
   managed forest or open ground (Astete says the whole cover was cut and
   burnt before building).
4. Cloud-forest species, structure and canopy height on the slopes round
   the llaqta, and what a walker on the terraces would see at their edge
   (needs a vegetation research run).
5. Shapes and dimensions of the carved outcrops (Intihuatana, Sacred Rock,
   Condor, the Torreón's rock, the Royal Tomb).
6. Ground surface under the forest canopy: is there any ground model
   (the Fletcher et al. lidar DTM) or a canopy-height product to lower the
   DSM outside the ruin?
7. The Urubamba at the site: channel width and state in May, and the
   boulder bed below Puente Ruinas.
8. A dirty-cell check that scales with texels (97 s for a terrain-only
   relight here).

## Proposed parameters

The setup's own values (cover rules, the summit correction) are already in
the registry (`src/shared/params/sites/machu-picchu/`). Values for stage 1
remain those proposed in the sources run (`mp.terraces.*`, `mp.plaza.*`,
`mp.wall.*`). One new value:

```json
[
  { "key": "mp.landcover.forestAlbedo", "label": "Montane cloud forest canopy, linear albedo (R, G, B)", "value": [0.024, 0.034, 0.019], "unit": "", "status": "measured", "source": "sentinel2", "note": "Median of the sunlit Sentinel-2 composite (June-July 2023) over WorldCover tree pixels on the Machu Picchu tile. Promoted as `forest` in src/shared/params/landcover.js." }
]
```

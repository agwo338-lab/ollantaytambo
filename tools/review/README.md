# Review kit

Shared tools for looking at a change: screenshots of named views, contact
sheets, the llaqta's numbers without a bake, and the hashes that show what a
change left alone. Use and extend these rather than writing new scripts in
the scratchpad; a view set worth keeping goes in `views/`.

Run them from the repository root. Playwright and Chromium are global
(`npm root -g`); the tools find them without `NODE_PATH`.

| Tool | What it does |
| --- | --- |
| `shoot.mjs` | Loads the viewer once per region, moves the camera to each named view, waits until streaming and the eye's adaptation have settled (`world.busy()`, `src/world.js`), writes `<name>.png` and `shots.json` (where each view landed, settle time; with `--stats` frame times, draws and triangles from the `#stats` overlay). Exits 1 on page errors. |
| `sheet.mjs` | One labelled PNG: a grid of one folder, or folders side by side by name (before \| after); `--photos <views>` starts each row with the view's photograph, `--overlay` adds the photograph at 50 % over the last folder's shot, `--grid` a tenths grid to read places off. |
| `photos.mjs` | Photographs as views: `views` turns a research run's photo list into views at its estimates, `fetch` downloads the photographs from Wikimedia Commons (about one request a second) into `data/raw/photos/<site>/` (gitignored; never commit them) with their EXIF, `fit` solves each view's pose from control points (a perspective-n-point fit: bearing and tilt from two, the position from three, roll and focal length from six observations or more; points on vertical edges and lines count once; prints each point's residual in pixels of 1280 and flags outliers), `vary` writes candidate positions to shoot side by side, `search` lists openly licensed geotagged Commons files near given points, `overlay` draws the model's wall network (`llaqta.mjs --lines`), coloured by source as in `llaqta-sources.svg` and hidden where the model hides it, over the photograph (or with `--on <shots>` over the model's own shot), `grid` and `plan` help read control points off, `scan` prints the scan's ground round a point (heights for control points: only scan-measured heights should pin a pose), `pick` casts photo pixels back onto the scan from the fitted pose (where a photographed structure lies in plan). |
| `llaqta.mjs` | Builds Machu Picchu's parts as the bake does, without tracing (about a minute); prints the llaqta's lint, wall length by height and kind, levels against the scan; `--box` narrows these, `--dump` writes the plan in the box as JSON; `--save`/`--compare` every part's geometry, albedo and feature hashes; `--lines <dir>` writes the wall network's edges, corners and an occluder for `photos.mjs overlay`; `--profile x0,z0,x1,z1` prints the scan and the built ground along a section with the walls it crosses. |
| `kits.mjs` | `kits.mjs out.png '[["load"],["goods","pots"]]'` photographs things of daily life alone (`kits.html`), as the builders in `tools/bake/life/` (objects, tasks, trade) make them: a list of builder names with their arguments after the random generator. No bake needed; prints each one's triangles |
| `roofs.mjs` | `roofs.mjs <dir>` photographs thatched roofs alone (`roofs.html`): the town's gable and hip, new to old, and the villages' long and round houses, from the bake's own builders in the viewer's material, with sun and sky but no shadows. No bake needed. `air-20` to `air-200` look down on courts of Cusco. `views/roofs.json` and `views/cusco-roofs.json` show them in place. |
| `trees.mjs` | `trees.mjs <dir>` photographs the trees, scrub and cactuses of the bake's rules alone (`trees.html`), near by, in the viewer's material, with a few light rays traced in the page. No bake needed; `--x 20000` stands them far from the origin. |
| `stones.mjs` | `stones.mjs <dir>` draws the stone maps of Machu Picchu's masonry (`src/render/stones.js`, as the viewer's worker does) and writes each kind lit by a raking sun as `stones-<kind>.png`, with its drawing time, mean multiplier, stone counts and joint share. Compare beside photographs and iterate here before the viewer. |
| `flight.mjs` | A scripted flight (`flights/*.json`: waypoints in a site's frame, each `up` m above the ground) at `--speed` m/s, by the page's clock (a slow frame covers more ground) or, with `--fps`, a fixed step a frame; records each frame's interval, the callback from the viewer's update to the end of the render call, terrain v2's and the vegetation's update, what is still waiting; then the worker's time per chunk and memory (JS heap, the scene's buffers and textures, terrain v2's and the vegetation's own counts). Prints p50/p95/max. |
| `glide.mjs` | A flight by the E key: plans it from a point to a named place (along the roads where they lead there), prints its length, the metres of road, the least and usual height over the ground and where it ends, and takes pictures on the way. |
| `arrive.mjs` | Arriving at a site: loads the page at one site of a region, flies into another from outside streaming distance and samples the main thread (CDP profiler). Prints the frame times, the browser's long tasks and every stretch that held the thread, with the functions that took it. |
| `load.mjs` | Loading a build (`npx vite build --outDir <dir>`), served as Vercel does (Brotli, immutable assets) over a line of `--net` Mbit/s and `--rtt` ms: the stages of the loading card, when exploring can start, the first frame, when streaming has settled, the main thread's long tasks and the request waterfall; `--warm` again from the disk cache, `--cpu 4` a slow main thread, `--profile` by function. Compiling shaders in software takes seconds of all cores here: `--flat` leaves it out. Give two builds separated by a comma and `--runs 3` to compare: they take turns, and the medians are printed. |
| `roads.mjs` | The Inca roads in numbers, planned but not built: length, climb, gradient, the hillside's cross-slope, cut and fill, wall heights, sharp turns, dips at gullies and the distance from the traced line, with the worst places of each; `--dump` writes every station, `--walk views.json --step 400` a view set along the roads at eye height. The standing views are `views/inca-roads-machu-picchu.json` and `views/inca-roads-corridor.json`. |
| `cost.mjs` | What a frame costs, in numbers that hold on any machine: per view (`views/cost.json`) draws, triangles, fragments shaded per pixel by surface, and parts; then the scene's texture and buffer memory and, with `--walk s`, the main thread's time a frame by function. `--eval js` runs an experiment in the page first. Its draw ms are software rendering: for comparing two builds here only. For a real card's times open the page with `#bench` or `#stats`. |
| `limits.mjs` | Every shader program's textures, attributes and uniform vectors against what WebGL 2 promises on any card, and page errors at start, for both sites; exits 1 if one is over. The software renderer here allows twice as many textures as most cards: run it after changing a shader. |
| `walk.mjs <dir>` | Whether Machu Picchu can be walked: floods the site's parts from the gate by the player's own rules (step, width, height), both ways; map `walk.png` and `walk.json` (pieces cut off and their nearest gap, doorways, stairs, planned faces). It also gives the walk between the main places against the straight line. 1 min 40 s; `--reuse` walks the last build again, 20 s. Run it before a push that touches the llaqta: every house reached, and no less ground than the log's last figure |
| `holes.mjs <out.json> --url <built page>` | Where one sees through Machu Picchu's models: from eyes on the walked ways and above them, the pixels that show the back of a face or nothing at all, with the area, the place and the two parts that should meet. `--every n` thins the eyes; run a few processes side by side. Thin sheets (roofs, stubble) are listed too and are no faults |
| `seams.mjs <dir>` | Where Machu Picchu's pieces do not fit each other, measured on the built geometry: fill standing out over wall heads, walls and ground seen from behind (sight lines from the walked ways), earth standing upright, masonry smeared or broken by upright steps; area or length of each and the worst places. `--kinds`, `--at x,z`, `--back x,z` look closer. Two minutes; run it with the output to a file |
| `ridges.mjs [count]` | Blades and pits in Machu Picchu's ground: places where it stands 0.7 m above or below both sides, worst first |
| `route.mjs <walk dir> <out.json> <name> x,z x,z …` | The way between places as someone walks it: its length, and views along it at eye level for `shoot.mjs` (`--every` metres apart). 3 s |
| `land.mjs` | `land.mjs <dir>` draws the landscape's patterns (`src/render/landMaps.js`: canopy, rock, relief, leaves) and writes each lit as `land-<name>.png`, with drawing times and the canopy's mean light by slope. |
| `diff.mjs` | Pixel differences between two folders of shots, view by view: share of pixels differing at all, by more than 8 and 24 levels, mean; `--out` writes difference images. |
| `s2-lawns.mjs` | Machu Picchu's lawns (OpenStreetMap landuse=grass) in Sentinel-2 L2A scenes of chosen dates (`--set may` or `dry`, or `--scenes`): per scene and for their median, the lawns' B04/B03/B02, NDVI spread and mixing line against NDVI; windows cached in `data/raw/machu-picchu/s2-lawns/`. Numbers for the parameters' notes; the bake reads nothing from it. |
| `hashes.mjs` | Every bake target's input hash and whether its bake is fresh; `--parts <site>` hashes a site's parts instead; `--save`/`--compare` (exit 1 on a difference). |
| `ui.mjs` | The interface's states from one page load, at `--scale` device pixels: start card (loading, four window sizes), readout over bright and dark ground, flight speed, legend (U), article panel (Q), map (M) and its card, an article page. Prints how far the card scrolls. |
| `stands.mjs` | Where travel by the map puts the player down at each small place: tries points on the roads, paths and open ground near by in the viewer, prints the best `stand` for `src/landmarks.js` and photographs the arrival (`--only "a,b"`; `--check` photographs the ones in use). |
| `map.mjs` | The map (M) in use: opens it, zooms, drags, picks a site, closes; the main thread's time a frame and the frames' intervals in each; photographs it at several places and zooms (`--shots only`, `none`; `--scale`, `--size`). |
| `lib.mjs` | Arguments, Chromium on SwiftShader, part hashes. |

```sh
node tools/review/shoot.mjs tools/review/views/machu-picchu-survey.json $SCRATCH/after --url http://localhost:4193/
node tools/review/sheet.mjs $SCRATCH/sheet.png $SCRATCH/before $SCRATCH/after --labels before,after --width 480
node tools/review/llaqta.mjs --box -20,-80,60,20 --save $SCRATCH/parts-before.json
node tools/review/hashes.mjs --save $SCRATCH/hashes-before.json   # later: --compare
node tools/review/photos.mjs fetch tools/review/views/machu-picchu-photos.json
node tools/review/shoot.mjs tools/review/views/machu-picchu-photos.json $SCRATCH/photos --url http://localhost:4193/
node tools/review/sheet.mjs $SCRATCH/photos.png $SCRATCH/photos --photos tools/review/views/machu-picchu-photos.json --overlay
node tools/review/diff.mjs $SCRATCH/before $SCRATCH/after --out $SCRATCH/diff
node tools/review/cost.mjs tools/review/views/cost.json $SCRATCH/cost.json --url http://localhost:4193/ --walk 15
node tools/review/load.mjs $SCRATCH/dist-before,$SCRATCH/dist-after $SCRATCH/load.json --site ollantaytambo --warm --runs 3 --flat
node tools/review/flight.mjs tools/review/flights/machu-picchu-gorge-trail.json $SCRATCH/flight.json --url http://localhost:4193/ --query terrain=v2 --speed 1100
node tools/review/llaqta.mjs --lines $SCRATCH/lines
node tools/review/photos.mjs fit tools/review/views/machu-picchu-photos.json --only ih2
node tools/review/photos.mjs overlay tools/review/views/machu-picchu-photos.json $SCRATCH/lines $SCRATCH/ov --only ih2 --crop 0,0.45,1,1
node tools/review/photos.mjs pick tools/review/views/machu-picchu-photos.json ih2 0.64,0.80
```

## Views

A view file is `{ "site": "<id>", "note": "...", "views": [ ... ] }` (or a
bare array whose views each name their `site`). Each view:

- `name` (by place: `main-plaza-west`, not `v3`), optional `site`, `note`;
- the eye at `x`, `z` in the site's own scene frame (m, x east, z south;
  as `src/landmarks.js` and the features give them) or at `lon`, `lat`;
  `y` absolute (m a.s.l.) or `up` above the first surface below (default
  1.6, standing);
- `yaw`, `pitch` (radians; yaw 0 looks north, π/2 west), or `bearing`,
  `tilt` (degrees: compass bearing, up positive), or `look`:
  `[x, z]` or `[x, z, y]` (or `{ lon, lat, y? }`), aimed `lookUp` (default
  1.6) above the ground there when `y` is not given;
- optional `fov` (horizontal, degrees; the viewer's own is 70° vertical)
  and `size` (`"WxH"`, the shot's size for this view).

A photo view (`photos.mjs`) adds `photo` (id, page, author, licence, date,
`file` under `data/raw/photos/`), `points` (control points: `px` the place
in the photograph as fractions of width and height, `at` where it is,
`what`) and `fit` (`quality`, `note`, the residual). For reading terraces a pose needs
control points the scan measures: building corners as vertical edges (plan
only), and tread edges as lines at the scan's tread level; a pose of a few
pixels' residual from points spread in depth can then be read wall by wall.
The pose is fitted
in rounds: shoot, `photos.mjs fit` (bearing and tilt from the points; a
far peak and a mapped landmark are usually enough), shoot again, and look
at `sheet.mjs --photos --overlay`; where the place itself is uncertain,
`vary` and compare the candidates. Ground under the points comes from the
shots (`shots.json`), so a point needs no height of its own.

`shoot.mjs` places a site's coordinates in the frame the page draws with
`siteFrame` (`src/shared/config.js`) and checks it against the viewer's own
`world.toFrame`; never hard-code a region offset.

Sets here: `machu-picchu-survey.json` (ten sectors, two obliques and an
eye view each), `machu-picchu-intihuatana.json`, `machu-picchu-photos.json`
(photographs of the Intihuatana hill, the Main Plaza and the Sacred Plaza,
fitted), `machu-picchu-peaks.json`
(Huayna Picchu and Huchuy Picchu from the llaqta and the air), `machu-picchu-forest.json`
(terrain v2's forest), `ollantaytambo.json`, `landscape.json`
(the open ground by distance, from a forest's edge to the horizon, along the
flight from Ollantaytambo to Machu Picchu; `near-`, `mid-` and `far-` views
in v2, the default, and with `--query terrain=v1`), `horizon.json` (the sky, the far land, the
clouds and the mist, from both sites and the air).

## Conventions

- `--scale 1` (1280×720) for shots only you look at; `--scale 2` for ones a
  person will see. The viewer is loaded with `?res=fixed`, so its dynamic
  resolution does not soften shots; it settles at half density and draws
  each shot at full.
- Shots, sheets and dumps go to the scratchpad, never into the repository.
- Before and after: shoot the same view file into two folders, `before`
  before you change anything (or from a worktree on the base), then
  `sheet.mjs` them side by side.
- Shots show what is baked: `hashes.mjs` says which bakes are stale
  against the tree; rebake the site you are changing before judging it.
- `--stats` numbers under SwiftShader compare one build with another on the
  same machine; they are not frame rates on a GPU. Frame intervals come in
  steps of the display's 16.7 ms and the machine is shared: `drawMs` (the
  draw waited for, median of ten) is steadier, and a before/after is best
  shot close together, from two servers (a copy of the base on another
  port). `--hide 'vegetation far'` hides objects by name to see what one
  part costs.

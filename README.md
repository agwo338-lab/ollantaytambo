# Tawantinsuyu

Walkable, flyable reconstructions of Inca sites in the browser, with lighting
baked ahead of time (three.js); the browser only combines stored light with
surface colour. The first site is Ollantaytambo in Peru's Sacred Valley;
Machu Picchu, where the page opens, is the second, Cusco the third. Each site is its own scene; the three
stand in one land, so one can fly from Machu Picchu up the gorge to Ollantaytambo and on by Chinchero
to Cusco (about 100 km by the Inca roads) without a reload, over a coarser corridor terrain
between them that loads as one comes near, and the map (M) travels between them. The [encyclopedia](encyclopedia/README.md), published with the
site at `/encyclopedia/`, documents the sites and the model; `ART-DIRECTION.md`
states the visual rules.

Every site is shown at 09:00 local apparent solar time on 20 May 1520 (Julian
calendar; 30 May proleptic Gregorian), in the maize harvest under Huayna
Capac.

## Running

```bash
npm install
```

```bash
npm run dev
```

`npm run dev` and `npm run build` bake the lighting first when anything the
bake reads has changed since the last bake (bake code, `src/shared/`, `data/`,
locked dependencies). To rebake by hand:

```bash
npm run bake
```

`npm run bake:quick` uses fewer sky samples for faster iteration; `npm run
build` always replaces a quick bake with a full one. The bake runs on all
cores (`-- --threads=N` to limit it) and bakes each site in turn
(`BAKE_SITE=<id>` limits it to one), then each region's corridor terrain
(`BAKE_SITE=urubamba` or `chinchero`, written to `baked/<region>/`). Per site it writes one file per part
group and moment, `baked/<site>/<moment>/<group>.glb`, plus
`baked/<site>/manifest.json` (moments, files, lighting, input hash).
`?site=<id>` in the URL picks the site (where you start, for a site in a
region), `?moment=<id>` the moment.

Append `#stats` to the URL for frame time, the scene pass's GPU time (median and minimum over half a second; Chrome and Edge, where the browser offers `EXT_disjoint_timer_query_webgl2`), its CPU submission time, draw calls, triangles and the drawing-buffer size. Compare builds by the GPU minimum at the same place and view, with other GPU work closed. `?depth=standard` switches the reversed depth buffer off for comparisons; `?noise=tex` takes the surface patterns' noise from a texture instead of a sine hash (on trial).
Open `#bench` to time this machine's graphics card: six still views, each with both kinds of noise, shown as a table once everything has loaded.
A still view is not redrawn unless a river runs in it (`?idle=0` draws every frame; `#stats` and `?res=fixed` do too, the rivers standing still in the latter; `?water=<seconds>` holds them at a moment), and tiles behind the mountains are not drawn (`?horizon=0` draws them).

## Controls

| Input | Action |
|---|---|
| Click | Capture the mouse |
| WASD / arrows | Move |
| F, or double-tap W | Sprint |
| Space | Jump |
| Double-tap Space | Toggle flight |
| Space / Ctrl or Shift (flying) | Rise / sink; altitude holds when released |
| Ctrl or Shift (walking) | Crouch: slower, eye 0.55 m lower, and low enough for a village door |
| Mouse wheel | Flight speed (25% to 5000%, shown under the crosshair); back to 100% as soon as you let go of the movement keys. Away from the sites flight is up to 12× faster again, the higher above the ground the faster (shown in the readout) |
| U | Tint the scene by evidence class (measured, documented, inferred, choice) |
| Q | Show or hide the encyclopedia article for where you stand, in a panel on the left; it follows you as you move |
| L | Show or hide the floating names over the places near by, and the guides on the horizon: the nearest places in each direction with their distance in kilometres |
| E | Fly to the place whose name you look at, on the horizon or over the land: along the Inca roads that lead there, bends and passes included, about 100 m above them, and to a stop before it (an arc over the mountains where no road goes, or it is near). The wheel makes the flight faster or slower, any movement key takes over, and the mouse looks about on the way |
| M | Map of the Andes: the Inca roads, the model's sites (Ollantaytambo, Machu Picchu, Cusco), the villages and stops round them and where you stand. It opens close about you; drag to pan, wheel to zoom, click a place (or its name in the list) for its card and *Travel here*, M or Esc to close. Travel within the valley needs no reload |
| G | Graphics: auto (fits the picture to what the machine manages and remembers it), low, high; edge smoothing follows at the next visit |
| Esc | Release the mouse (to scroll and follow links in the panel); again to close the panel |

Flight is close to Minecraft's creative mode: horizontal movement ignores the
view's pitch. Only a double-tap of Space ends it; touching the ground does
not, you skim over it. Flight passes
through walls but not the ground; if flight ends inside a wall you are put
at the nearest point outside it.

The disc at the top right is a minimap turned the way you face, with the
compass points on its rim and your bearing beneath; it is the scene itself
drawn from above, and widens while you fly.

## Layout

| Path | Contents |
|---|---|
| `src/shared/` | Code used by both the bake and the browser: the site registry and scene frames (`config.js`), solar position, sky, parameter and source registries (site-specific parameters in `params/sites/<site>/`), feature schema |
| `src/player/` | Player physics (pure, tested) and DOM input |
| `src/world.js` | The scenes the viewer draws: a site, or a region's members placed in its frame with the corridor terrain; streaming of groups by distance |
| `src/files.js`, `src/fetchWorker.js` | The scenes' files, fetched in a worker; `tools/early.mjs` (a Vite plugin) has the built page start the first ones before the program has loaded |
| `src/render/` | Baked-scene shader, sky dome, evidence overlay, `#stats` readout |
| `src/map/` | The map (M): its ground (`ground/`), camera, lines, names and panel; sites, places and roads as data in `places.js`. Loaded when first opened, or when the page is idle |
| `tools/fetch-dem.mjs` | Downloads the DEM tile and resamples it to `data/sites/<site>/terrain/` (or a region's corridor grid to `data/regions/<region>/terrain/`) |
| `tools/map/` | Makes the map's ground, by hand, output committed: `fetch.py` (ETOPO 2022, Copernicus DEM, WorldCover), `draw.py` (the relief sheets and shores), `lines.mjs` (rivers and the roads of unknown course); a new site's sheet is one line in `sheets.py`. `roads-plugin.mjs` takes the roads the model lays from their feature layers at build time |
| `tools/fetch-osm.mjs` | Downloads OpenStreetMap features of the site's core (streets, walls, ruins, land use) to `data/sites/<site>/osm/` |
| `tools/fetch-waterways.mjs` | Downloads OpenStreetMap waterways for the whole tile to `data/sites/<site>/osm/waterways.json` |
| `tools/fetch-landcover.mjs` | Downloads ESA WorldCover and a June Sentinel-2 composite, resampled to `data/sites/<site>/landcover/` |
| `tools/road-route.mjs` | Lays the Inca roads of `data/regions/urubamba/roads/routes.json` on the model's ground and writes each tile's `features/inca-roads.geojson` |
| `tools/bake-sites.mjs` | Runs the bake for each site (what `npm run bake` calls) |
| `tools/bake.mjs` | Ray-traced light bake of one site (`BAKE_SITE`); writes `baked/<site>/` |
| `tools/bake/sites/` | One module per site that assembles its parts and spawn point |
| `tools/bake/corridor.mjs` | A region's corridor terrain: the grid between its sites, with holes and seams at their tiles |
| `tools/bake/` | Lighting kernel and worker, exporter, input hash, ground cover (`landcover.mjs`), feature layers and the edited ground (`features.mjs`, `ground.mjs`) |
| `tools/bake/parts/` | Scene parts the sites assemble: terrain, typological town, surveyed structures, vegetation, Inca roads, life |
| `tools/bake/vegetation/` | Where trees, shrubs and cacti stand |
| `tools/bake/town/` | Street grid from OpenStreetMap; building geometry |
| `data/sites/<site>/terrain/` | Resampled heightmap (committed) |
| `data/sites/<site>/osm/` | OpenStreetMap extracts: the town or llaqta, and waterways over the tile (committed; ODbL) |
| `data/sites/<site>/landcover/` | Land cover and surface reflectance on a 10 m grid (committed) |
| `data/sites/<site>/features/` | Surveyed and traced features (GeoJSON), each with source and evidence; see its README |
| `data/regions/<region>/` | A region's corridor (`urubamba`, and `chinchero` from the upper valley to Cusco): heightmap (45 m), waterways, lakes, roads and land cover on the same grid (committed) |
| `research/` | Working notes from research runs, in folders: `empire/` (shared and empire-wide), one per site |
| `log/` | Running project log, one file per day |
| `encyclopedia/` | Articles, in folders by subject: one per site, `inca/`, `model/`; rendered to HTML by `tools/encyclopedia.mjs` |
| `tests/` | `npm test` |

## Terrain data

The terrain is resampled from the Copernicus GLO-30 digital elevation model:
produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence
and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and
ESA; all rights reserved. `npm run fetch-dem` regenerates `data/sites/<site>/terrain/` from
the source tile.

## Land-cover data

Ground colours and vegetation follow modern land cover, corrected to the Inca
period by the bake. `npm run fetch-landcover` regenerates `data/sites/<site>/landcover/` from ESA
WorldCover 10 m 2021 v200 (© ESA WorldCover project 2021 / Contains modified
Copernicus Sentinel data (2021) processed by ESA WorldCover consortium; CC BY
4.0) and six clear Sentinel-2 L2A scenes of June and July 2023 (contains
modified Copernicus Sentinel data 2023), read from the Earth Search catalogue.
`npm run fetch-waterways` regenerates `data/sites/<site>/osm/waterways.json` (© OpenStreetMap
contributors, ODbL 1.0). Raw downloads are cached in `data/raw/` (per site
under `data/raw/<site>/`; the DEM tile is shared). Each fetch works on the
site or region `BAKE_SITE` names (default: the first site). At Machu Picchu the land cover
is read by cloud-forest rules (`src/shared/params/sites/machu-picchu/landcover.js`).

# Ollantaytambo, 1536

A walkable, flyable reconstruction of Ollantaytambo in Peru's Sacred Valley as
it stood on the June solstice of 1536 (11 June, Julian calendar), at 09:00
local solar time. It runs in the browser with three.js. All lighting is baked
ahead of time; the browser only combines stored light with surface colour.
The [encyclopedia](encyclopedia/README.md), published with the site at
`/encyclopedia/`, documents the site and the model; `ART-DIRECTION.md` states
the visual rules.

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
cores (`-- --threads=N` to limit it) and writes one file per part group and
moment, `baked/<moment>/<group>.glb`, plus `baked/manifest.json` (moments,
files, lighting, input hash). `?moment=<id>` in the URL picks a moment.

Append `#stats` to the URL for frame time, draw calls and triangle counts.

## Controls

| Input | Action |
|---|---|
| Click | Capture the mouse |
| WASD / arrows | Move |
| F, or double-tap W | Sprint |
| Space | Jump |
| Double-tap Space | Toggle flight |
| Space / Ctrl or Shift (flying) | Rise / sink; altitude holds when released |
| Ctrl or Shift (walking) | Crouch: slower, eye 0.35 m lower |
| Mouse wheel | Flight speed (25% to 3200%, shown under the crosshair); back to 100% when you come to rest |
| U | Tint the scene by evidence class (measured, documented, inferred, choice) |
| Q | Show or hide the encyclopedia article for where you stand, in a panel on the left; it follows you as you move |
| L | Show or hide the floating names over the sites (town, plazas, Temple of the Sun, fountains, storehouses) |
| M | Map of the Andes: the Inca roads, the model's sites (Ollantaytambo; Machu Picchu, planned) and where you stand; drag to pan, wheel to zoom, M or Esc to close |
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
| `src/shared/` | Code used by both the bake and the browser: scene constants, solar position, sky, parameter and source registries, feature schema |
| `src/player/` | Player physics (pure, tested) and DOM input |
| `src/render/` | Baked-scene shader, sky dome, evidence overlay, `#stats` readout |
| `tools/fetch-dem.mjs` | Downloads the DEM tile and resamples it to `data/terrain/` |
| `tools/make-map.py` | Makes the map's base images in `src/map/` (Natural Earth relief, and the Urubamba valley from the DEM); run by hand, output committed |
| `tools/fetch-osm.mjs` | Downloads OpenStreetMap streets and waterways for the town to `data/osm/` |
| `tools/fetch-waterways.mjs` | Downloads OpenStreetMap waterways for the whole tile to `data/osm/waterways.json` |
| `tools/fetch-landcover.mjs` | Downloads ESA WorldCover and a June Sentinel-2 composite, resampled to `data/landcover/` |
| `tools/bake.mjs` | Ray-traced light bake; writes `baked/` |
| `tools/bake/` | Lighting kernel and worker, exporter, input hash, ground cover of 1536 (`landcover.mjs`), feature layers and the edited ground (`features.mjs`, `ground.mjs`) |
| `tools/bake/parts/` | Scene parts the bake assembles: terrain, typological town, surveyed structures, vegetation |
| `tools/bake/vegetation/` | Where trees, shrubs and cacti stand |
| `tools/bake/town/` | Street grid from OpenStreetMap; building geometry |
| `data/terrain/` | Resampled heightmap (committed) |
| `data/osm/` | OpenStreetMap extracts: the town, and waterways over the tile (committed; ODbL) |
| `data/landcover/` | Land cover and surface reflectance on a 10 m grid (committed) |
| `data/features/` | Surveyed and traced features (GeoJSON), each with source and evidence; see its README |
| `research/` | Working notes from research runs |
| `log/` | Running project log, one file per day |
| `encyclopedia/` | Articles on the site, the period and the model; rendered to HTML by `tools/encyclopedia.mjs` |
| `tests/` | `npm test` |

## Terrain data

The terrain is resampled from the Copernicus GLO-30 digital elevation model:
produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence
and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and
ESA; all rights reserved. `npm run fetch-dem` regenerates `data/terrain/` from
the source tile.

## Land-cover data

Ground colours and vegetation follow modern land cover, corrected to 1536 by
the bake. `npm run fetch-landcover` regenerates `data/landcover/` from ESA
WorldCover 10 m 2021 v200 (© ESA WorldCover project 2021 / Contains modified
Copernicus Sentinel data (2021) processed by ESA WorldCover consortium; CC BY
4.0) and six clear Sentinel-2 L2A scenes of June and July 2023 (contains
modified Copernicus Sentinel data 2023), read from the Earth Search catalogue.
`npm run fetch-waterways` regenerates `data/osm/waterways.json` (© OpenStreetMap
contributors, ODbL 1.0). Raw downloads are cached in `data/raw/`.

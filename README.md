# Ollantaytambo, 1536

A walkable, flyable reconstruction of Ollantaytambo in Peru's Sacred Valley as
it stood on the June solstice of 1536 (11 June, Julian calendar), at 09:00
local solar time. It runs in the browser with three.js. All lighting is baked
ahead of time; the browser draws unlit vertex colours.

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
cores (`-- --threads=N` to limit it) and writes `baked/scene.glb` plus
`baked/scene.json` (input hash).

Append `#stats` to the URL for frame time, draw calls and triangle counts.

## Controls

| Input | Action |
|---|---|
| Click | Capture the mouse |
| WASD / arrows | Move |
| Double-tap W | Sprint |
| Space | Jump |
| Double-tap Space | Toggle flight |
| Space / Shift (flying) | Rise / sink; altitude holds when released |
| Shift (walking) | Sneak |
| Mouse wheel | Flight speed (×0.25 to ×32) |
| Esc | Release the mouse |

Flight works like Minecraft's creative mode: horizontal movement ignores the
view's pitch, and touching the ground while flying lands you.

## Layout

| Path | Contents |
|---|---|
| `src/shared/` | Code used by both the bake and the browser: scene constants, solar position |
| `src/player/` | Player physics (pure, tested) and DOM input |
| `src/render/` | Sky dome, `#stats` readout |
| `tools/fetch-dem.mjs` | Downloads the DEM tile and resamples it to `data/terrain/` |
| `tools/fetch-osm.mjs` | Downloads OpenStreetMap streets and waterways for the town to `data/osm/` |
| `tools/bake.mjs` | Ray-traced light bake; writes `baked/scene.glb` |
| `tools/bake/` | Lighting kernel and worker, exporter, input hash |
| `tools/bake/parts/` | Scene parts the bake assembles: terrain, town |
| `tools/bake/town/` | Street grid from OpenStreetMap; building geometry |
| `data/terrain/` | Resampled heightmap (committed) |
| `data/osm/` | OpenStreetMap extract for the town (committed; ODbL) |
| `research/` | Working notes from research runs |
| `encyclopedia/` | Articles on the site, the period and the model |
| `tests/` | `npm test` |

## Terrain data

The terrain is resampled from the Copernicus GLO-30 digital elevation model:
produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence
and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and
ESA; all rights reserved. `npm run fetch-dem` regenerates `data/terrain/` from
the source tile.

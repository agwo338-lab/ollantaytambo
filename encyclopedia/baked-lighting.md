# Baked lighting

The **baked lighting** of the Ollantaytambo reconstruction is computed once,
offline, for the scene's fixed moment of 09:00 local apparent solar time on
11 June 1536. The browser applies no lighting: every surface is drawn with the
final colour stored in its vertices.

## Method

`tools/bake.mjs` builds all scene geometry, indexes it in a bounding volume
hierarchy, and computes for every vertex:

- **Direct sunlight.** Visibility of the sun is tested with rays from five
  points spread across the area the vertex represents, projected onto the
  surface. The average softens shadow edges that would otherwise follow the
  triangle grid.
- **Skylight.** 48 rays in a cosine-weighted hemisphere sample an analytic
  clear sky, deep blue at the zenith and pale at the horizon, with slight
  brightening towards the sun.
- **One bounce.** Rays that hit terrain instead of sky take the albedo of the
  surface they hit, multiplied by its direct sunlight and an ambient term.

The total is multiplied by the surface albedo, scaled by an exposure factor
and tone-mapped with a filmic curve (the Narkowicz fit to ACES). The result is
stored as 16-bit vertex colours in `public/baked/scene.glb`, with the
`KHR_materials_unlit` material extension.

The bake also writes the colours of the zenith, the horizon and the sun disc
through the same tone curve, and the browser uses them for the sky dome and
distance fog, so the sky matches the ground.

## Surface colours

Terrain albedo depends on slope and height. Gentle slopes are dry-season
grass; steep slopes grade to rock; ground above about 4,000 m turns to the
tan of high grassland; and the highest summits carry snow.

## Running

`npm run bake` performs a full bake in about 15 seconds. `npm run bake --
--quick` uses 12 sky rays instead of 48. The parameters are in
`tools/bake/lighting.mjs`.

## Limitations

Lighting is stored per vertex, so detail finer than the mesh spacing, 30 m on
the terrain, is lost. Structures will need denser meshes or lightmaps.

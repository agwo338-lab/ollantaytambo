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
  brightening towards the sun. On level ground the sky contributes about 15%
  of the light the sun does, a value typical of a clear sky at high altitude,
  where diffuse light makes up 10–15% of global irradiance.
- **One bounce.** Rays that hit a surface instead of sky take the albedo of the
  surface they hit, multiplied by its direct sunlight and an ambient term.

The bake stores this total, the irradiance, for each vertex. The browser
multiplies it by the surface albedo, blends in distance fog, scales the result
by an exposure factor and tone-maps it with a filmic curve. The curve is the
Narkowicz fit to ACES with its linear coefficient raised from 0.03 to 0.10,
which lifts the toe so that ground in shade keeps visible detail.

The bake also records the radiance of the zenith, the horizon and the sun
disc. The browser draws the sky dome from them through the same exposure and
curve, and fades distant ground towards the horizon radiance before tone
mapping, so the sky matches the ground.

## Surface colours and exposure

Albedos are surface reflectances. On the terrain they come from the
[ground-cover model](ground-cover-model.md) and lie mostly between 0.04 and
0.13, the values Sentinel-2 records for this ground in June. Earthen plaster,
stone, thatch and trodden earth in the [town](inca-town-of-ollantaytambo.md)
use reflectances on the same scale, between 0.06 and 0.24 per channel. With
such dark ground the exposure is set as a camera would set it for a dark
landscape in sun: dry grass on a slope facing the sun appears in the middle of
the display range, and the sky remains darker than white.

## Running and output

`npm run bake` performs a full bake in about 105 seconds on four processor
cores; the vertices are shared out among worker threads. `npm run bake:quick`
uses 12 sky rays instead of 48. The parameters are in
`tools/bake/lighting.mjs`. Traced irradiance is kept between runs and reused
while geometry and lighting are unchanged, so a change to albedos, exposure or
the tone curve takes a few seconds; the bounce term then still reflects the
previous albedos until the next full trace.

The result is written to `baked/scene.glb`, with albedo and irradiance stored
as two 16-bit vertex attributes. Each part is cut into square
tiles so that the browser can skip those out of view; positions are stored as
16-bit integers on a common grid (`KHR_mesh_quantization`), so that tiles and
parts meet without gaps, and the buffers are compressed with meshopt. The
scene of about 1.3 million vertices occupies 15.8 MB.

## Limitations

Lighting is stored per vertex, so detail finer than the mesh spacing is lost:
30 m on the outer terrain, 10 m around the town and 1 m in it. Tree shadows on
the 10 m mesh are therefore blurred, and the ground under crowns is darkened
in its albedo instead.

# Baked lighting

The **baked lighting** of the Ollantaytambo reconstruction is computed once,
offline, for the scene's fixed moment of 09:00 local apparent solar time on
[20 May 1520](../ollantaytambo/morning-of-20-may-1520.md) (Julian). The browser applies no lights of its own: every surface is drawn
from light stored in its vertices and, for direct sun on upward-facing
ground and roofs, in shadow textures.

## Method

`tools/bake.mjs` builds all scene geometry, indexes it in a bounding volume
hierarchy, and computes for every vertex:

- **Direct sunlight.** Visibility of the sun is tested with rays from five
  points spread across the area the vertex represents, projected onto the
  surface. The average softens shadow edges that would otherwise follow the
  triangle grid.
- **Skylight.** 48 rays in a cosine-weighted hemisphere sample the clear-sky
  model of Preetham, Shirley and Smits (1999), which gives the sky's
  luminance and colour in every direction from the sun's position and the
  atmosphere's turbidity. The model sets the sky's distribution and colour;
  its overall brightness is scaled so that skylight on level ground is 0.163
  of the direct sun on it. Both the turbidity of 2.5, between the model's
  "very clear" and "clear", and the brightness ratio are modelling choices,
  listed with the other [model parameters](model-parameters.md); the ratio
  keeps the calibration of the [ground-cover model](ground-cover-model.md).
- **One bounce.** Rays that hit a surface instead of sky take the albedo of the
  surface they hit, multiplied by its direct sunlight and an ambient term.

The bake stores this total, the irradiance, for each vertex. The browser
multiplies it by the surface albedo, blends in distance fog, scales the result
by an exposure factor and tone-maps it with a filmic curve. The curve is the
Narkowicz fit to ACES with its linear coefficient raised from 0.03 to 0.10,
which lifts the toe so that ground in shade keeps visible detail.

The browser evaluates the same sky model for the sky dome, with the
coefficients the bake used, and draws it through the same exposure and curve.
It fades distant ground towards the mean radiance of the horizon before tone
mapping, so the sky matches the ground.

## Shadow textures

Per-vertex sunlight cannot carry a shadow edge sharper than the mesh spacing.
For ground and roofs, whose shadows are the most visible, direct sunlight on
surfaces facing upward comes instead from a texture seen from above: 0.25 m
per texel over the town, 2 m over the surrounding valley floor and slopes.
Each texel is sampled at 4 × 4 points in the town and 2 × 2 outside, each
tested for sight of the sun from the highest surface of the part beneath it.

The texture does not store the lit fraction of each texel. Interpolated
between texels, a lit fraction turns a straight shadow edge into a row of
scallops one texel apart. It stores instead the signed distance from the
texel centre to the nearest shadow edge, computed from the samples with an
exact Euclidean distance transform (Felzenszwalb and Huttenlocher, 2012).
Distance to a straight edge varies linearly, so interpolation preserves it,
and the browser draws the edge where the interpolated distance is zero. The
technique is the one Green (2007) described for magnifying glyphs. In the
town the edge falls within 2 cm of its traced position, and it is
anti-aliased over about one screen pixel. The sun's disc of 0.53° gives real
shadows here penumbrae of a few centimetres, narrower than a texel, so the
edges are drawn hard.

## Surface colours and exposure

Albedos are surface reflectances. On the terrain they come from the
[ground-cover model](ground-cover-model.md) and lie mostly between 0.04 and
0.13, the values Sentinel-2 records for this ground in June. Earthen plaster,
stone, thatch and trodden earth in the [town](../ollantaytambo/inca-town-of-ollantaytambo.md)
use reflectances on the same scale, between 0.06 and 0.24 per channel. With
such dark ground the exposure is set as a camera would set it for a dark
landscape in sun: dry grass on a slope facing the sun appears in the middle of
the display range, and the sky remains darker than white.

## Running and output

`npm run bake` performs a full bake in about 150 seconds on four processor
cores; vertices and texels are shared out among worker threads. `npm run bake:quick`
uses 12 sky rays instead of 48. The parameters are in
`tools/bake/lighting.mjs`. Traced irradiance is kept between runs and reused
while geometry and lighting are unchanged, so a change to albedos, exposure or
the tone curve takes a few seconds; the bounce term then still reflects the
previous albedos until the next full trace.

The result is written as one glTF file per group of parts (terrain, town,
vegetation) for each moment the bake lights, with albedo and irradiance
stored as two 16-bit vertex attributes and the shadow textures as greyscale
PNG images. A manifest lists the files in loading order with each moment's
exposure and sky; the browser starts once terrain and town have loaded and
adds the vegetation afterwards. Each part is cut into square tiles so that
the browser can skip those out of view; positions are stored as 16-bit
integers on a common grid (`KHR_mesh_quantization`), so that tiles and parts
meet without gaps, and the buffers are compressed with meshopt. The scene of
about 1.1 million vertices occupies 15.8 MB, of which the town takes 7.0 MB.

## Limitations

Skylight and bounced light are stored per vertex, so their detail is limited
to the mesh spacing: 30 m on the outer terrain, 10 m around the town and 1 m
in it. Walls and vegetation also take their sunlight from the vertices.
Beyond the 4 × 3 km around the town the terrain carries no shadow texture;
there, tree shadows are represented by darkening the ground's albedo under
and beside each crown. A shadow texture holds one value per point seen from
above, so a surface under an overhang, such as ground beneath eaves, takes
the sunlight of the surface over it.

## References

- Felzenszwalb, P. F.; Huttenlocher, D. P. (2012). "Distance transforms of
  sampled functions". *Theory of Computing* 8: 415–428.
  doi:10.4086/toc.2012.v008a019.
- Green, C. (2007). "Improved alpha-tested magnification for vector textures
  and special effects". *SIGGRAPH 2007 Courses*. Valve Corporation.
- Preetham, A. J.; Shirley, P.; Smits, B. (1999). "A practical analytic
  model for daylight". *Proceedings of SIGGRAPH 99*: 91–100.
  doi:10.1145/311535.311545.

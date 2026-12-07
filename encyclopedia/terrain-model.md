# Terrain model

The **terrain model** is the ground surface of the Ollantaytambo
reconstruction: a 10,020 m square heightfield centred on the town, sampled
every 30 m from the Copernicus GLO-30 digital elevation model.[^copdem]

## Source data

GLO-30 is a global digital surface model with a grid of one arc-second (about
30 m) and heights referenced to the EGM2008 geoid.[^copdem] The site falls in
tile `S14 W073`. As a surface model it records the tops of buildings and
vegetation, so the modern town, the railway along the Urubamba and present-day
tree cover are part of the data.

## Processing

`tools/fetch-dem.mjs` downloads the tile and resamples it by bilinear
interpolation onto a regular metric grid of 335 × 335 points. Geographic
coordinates are converted to metres with an equirectangular projection about
the scene origin at 13.2581° S, 72.2633° W, which is accurate to well under a
metre over the 5 km half-width. The grid is stored in `data/terrain/` as 32-bit
floats, rows running from north to south.

Heights within the tile range from 2,768 m on the floor of the Urubamba valley
to 4,814 m on the ridges. At the scene origin the model gives 2,852 m.

## Meshes

The bake draws the surface as three meshes. The full grid, at 30 m, covers
the square except for a rectangle of 4.02 by 3 km around the town, which a
mesh with vertices every 10 m covers instead; inside that, the ground of the
[Inca town](inca-town-of-ollantaytambo.md) is a third mesh at 1 m. The finer
meshes lie on the same surface as the coarse one: their heights are taken on
the 30 m triangles and their normals interpolated as the coarse mesh shades
them. They exist to carry finer colour and shadow, as lighting is stored per
vertex (see [baked lighting](baked-lighting.md)); colours come from the
[ground-cover model](ground-cover-model.md).

## Scene frame

The scene uses x for east, y for height above sea level in metres and z for
south, so that north is the camera's default forward direction (−z).

## Limitations

- At 30 m the grid does not resolve Inca terraces, walls or streets, which
  need to be modelled separately.
- Modern features, including buildings, the railway and river embankments, are
  not yet removed.
- Mountains beyond the 10 km square are absent, so the far horizon and its
  shading are incomplete.

## References

[^copdem]: Copernicus DEM GLO-30. European Space Agency and Airbus. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model

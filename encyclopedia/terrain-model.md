# Terrain model

The **terrain model** is the ground surface of the Ollantaytambo
reconstruction: a 10,020 m square heightfield centred on the town, sampled
every 30 m from the Copernicus GLO-30 digital elevation model.[^copdem]

## Source data

GLO-30 is a global digital surface model with a grid of one arc-second (about
30 m) and heights referenced to the EGM2008 geoid.[^copdem] The site falls in
tile `S14 W073`. As a surface model it records the tops of buildings and
vegetation, so the roofs of the modern town and present-day tree cover are
part of the data.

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

## Modern earthworks

The model applies no corrections for the railway, roads and station, because
the grid does not resolve them. The Santa Ana railway from Cusco follows the
right bank of the Urubamba past the town, with its station at the mouth of
the Patakancha,[^osm] and runs at grade on the floodplain upstream and
downstream. Past the south edge of the town it lies on a bench cut into the
foot of the scarp between the Patakancha fan and the river. The grid's nodes
fall on the scarp, at 2,806 to 2,819 m on the line, while the floodplain at
either end of that stretch lies at about 2,802 m, so the surface follows the
slope as it was before the cut. On open ground no railway or road embankment
stands more than about 1.5 m above the surrounding surface in the grid. The
station yard does not stand out from the toe of the fan. The Incas confined
the Urubamba between retaining walls;[^antiquity] beside the railway, where
such walls and modern fill cannot be told apart in the grid, the river bank
is left as the data give it.

## Scene frame

The scene uses x for east, y for height above sea level in metres and z for
south, so that north is the camera's default forward direction (−z).

## Limitations

- At 30 m the grid does not resolve Inca terraces, walls or streets, which
  need to be modelled separately.
- Modern buildings and tree crowns are not removed. A grove between the
  railway and the Urubamba 1.4 km west of the town stands 10 to 16 m above
  the floodplain in the grid.
- Mountains beyond the 10 km square are absent, so the far horizon and its
  shading are incomplete.

## References

[^copdem]: Copernicus DEM GLO-30. European Space Agency and Airbus. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model
[^osm]: OpenStreetMap contributors, ways 5404247, 520915783 and 46162876 (Ferrocarril Santa Ana) and node 7179907919 (Ollantaytambo station), data retrieved 2026 (ODbL). https://www.openstreetmap.org/way/520915783
[^antiquity]: "Structural transformation of Ollantaytambo's Inka ecology under Spanish rule". *Antiquity* (2024). https://www.cambridge.org/core/journals/antiquity/article/structural-transformation-of-ollantaytambos-inka-ecology-under-spanish-rule/2C16EA948CFE43A89AF6679CE0F4C5ED

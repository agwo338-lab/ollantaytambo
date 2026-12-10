# Terrain model

The **terrain model** is the ground surface of the reconstructions. For
Ollantaytambo it is a 10,020 m square heightfield centred on the town, sampled
every 30 m from the Copernicus GLO-30 digital elevation model,[^copdem] with
the crowns of trees on the valley floor removed.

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
metre over the 5 km half-width. The grid is stored in `data/sites/ollantaytambo/terrain/` as 32-bit
floats, rows running from north to south.

Heights within the tile range from 2,768 m on the floor of the Urubamba valley
to 4,814 m on the ridges. At the scene origin the model gives 2,852 m.

## Tree crowns

Because GLO-30 records the crowns of trees, wooded patches on the valley floor
stand above the fields around them. The largest near the town, a grove
between the railway and the Urubamba 1.4 km west of the town (about
13.2599° S, 72.2760° W), reached 2,815 m in the grid, against 2,793 to
2,797 m on the floodplain around it. The bake lowers such patches before any
mesh is built, using the tree class of the ESA WorldCover map.[^worldcover]

A grid point counts as wooded where tree pixels cover at least a fifth of the
50 m square around it and no water pixel falls in its central 30 m. Only
wooded points on the valley floor are considered: those no more than 35 m
above the lowest point within 300 m, on ground no steeper than 10° measured
across 180 m, a baseline wider than the groves so that their own flanks do
not count as slope. Adjacent wooded points form a patch. The open ground in
a 60 m ring around each patch is fitted with a plane, discarding points more
than 2.5 m off it and fitting again. Where at least 60% of the ring fits, its scatter
about the plane is at most 1.5 m and the plane is no steeper than 6°, and the
patch stands at least 3 m above the plane, each wooded point is lowered to
1 m above the plane: in full where tree pixels cover half of its square or
more, in proportion below that. No point is raised. Around terrace risers,
the scarp below the town and the foot of the slopes the ring is not level, and
the grid there is left as the data give it. The thresholds are listed among
the [model parameters](model-parameters.md).

Over the whole square the correction lowers 55 grid points in seven patches.
In the grove west of the town 25 points come down by up to 17 m, leaving the
ground there at 2,794 to 2,800 m, level with the floodplain; elsewhere near
the town no point drops by more than 3 m. Because the
[ground-cover model](ground-cover-model.md) reads slope from the corrected
surface, the grove's former flanks count as valley floor, where modern trees
away from water stand for fields; the riparian woodland along the river is
kept.

## Meshes

The bake draws the surface as three meshes. The full grid, at 30 m, covers
the square except for a rectangle of 4.02 by 3 km around the town, which a
mesh with vertices every 10 m covers instead; inside that, the ground of the
[Inca town](../ollantaytambo/inca-town-of-ollantaytambo.md) is a third mesh at 1 m. The finer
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

## Machu Picchu

The Machu Picchu scene uses the same tile, resampled onto a 16,020 m square
of 535 × 535 points about its own origin at 13.1633° S, 72.5456° W. The
square is wider than Ollantaytambo's because the peaks that close the view to
the west-south-west from the upper part of the site stand 14 to 18 km away.
Heights range from 1,333 m in the Urubamba gorge to 4,593 m. The site's core
reads 2,437 to 2,444 m, close to the 2,437 m surveyed at its first
fountain.[^wright2021]

The 30 m cells average narrow summits with the slopes round them. The highest
grid points near Huayna Picchu, Machu Picchu mountain and Putucusi lie 144, 61
and 101 m below the heights OpenStreetMap records for the summits (2,693,
3,061 and 2,620 m).[^osmpeaks] The model raises each summit point to its
recorded height and adds the same correction, falling off with the square of
the distance, out to 250 m, so the ridges and saddles further out keep their
measured heights. Tree crowns are not removed here: the slopes are forested
and no trees are modelled yet, so the canopy surface stands for the forest.

## Limitations

- At 30 m the grid does not resolve Inca terraces, walls or streets, which
  need to be modelled separately.
- Modern buildings are not removed. Tree crowns are removed only from
  patches on level valley-floor ground; crowns on slopes, at the foot of
  slopes and beside the river remain, as do the edges of crowns that reach
  beyond the pixels WorldCover maps as trees.
- Mountains beyond the 10 km square are absent, so the far horizon and its
  shading are incomplete.

## References

[^copdem]: Copernicus DEM GLO-30. European Space Agency and Airbus. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model
[^worldcover]: Zanaga, D. et al. (2022). *ESA WorldCover 10 m 2021 v200*. Zenodo. https://doi.org/10.5281/zenodo.7254221. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. CC BY 4.0.
[^osm]: OpenStreetMap contributors, ways 5404247, 520915783 and 46162876 (Ferrocarril Santa Ana) and node 7179907919 (Ollantaytambo station), data retrieved 2026 (ODbL). https://www.openstreetmap.org/way/520915783
[^antiquity]: "Structural transformation of Ollantaytambo's Inka ecology under Spanish rule". *Antiquity* (2024). https://www.cambridge.org/core/journals/antiquity/article/structural-transformation-of-ollantaytambos-inka-ecology-under-spanish-rule/2C16EA948CFE43A89AF6679CE0F4C5ED
[^wright2021]: Wright, Kenneth R. (2021). "The masterful water engineers of Machu Picchu". *Water* 13(21): 3049. doi:10.3390/w13213049.
[^osmpeaks]: OpenStreetMap contributors, nodes 1696000048 (Huayna Picchu), 1337820969 (Machu Picchu mountain) and 966961221 (Putucusi), data retrieved 2026 (ODbL). https://www.openstreetmap.org/node/1696000048

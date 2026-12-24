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
mesh with vertices every 7.5 m covers instead; inside that, the ground of the
[Inca town](../ollantaytambo/inca-town-of-ollantaytambo.md) is a third mesh at 1 m. The finer
meshes lie on the same surface as the coarse one, except on the slopes (see
below): their heights are taken on the 30 m triangles and their normals
interpolated as the coarse mesh shades them. They exist to carry finer colour and shadow, as lighting is stored per
vertex (see [baked lighting](baked-lighting.md)); colours come from the
[ground-cover model](ground-cover-model.md).

## Slopes below the grid

At 30 m the elevation model draws the valley's flanks as smooth humps folded
along the edges of its triangles, while the slopes are ribbed with spurs and
cut by gullies tens of metres apart. On the slopes of the near mesh the model
therefore departs from the measured surface by a few metres, keeping its
heights on average:

- The heights are interpolated bicubically through the measured points
  (Catmull–Rom splines) instead of on the 30 m triangles, so that a slope
  bends instead of folding.
- Gullies are cut where water gathers. The surface, perturbed by a metre or
  two, is routed with a multiple-flow-direction algorithm, which shares each
  cell's water among its lower neighbours in proportion to the drop raised
  to a power;[^holmgren1994] a channel begins where 1 ha drains through a
  point and deepens with the area drained, to at most 6 m, with sides at
  about 39°. Measured on the 30 m model, slopes steeper than 25° round
  Ollantaytambo carry about 10 km of such channels per km² at a 1 ha
  threshold, a channel about every 100 m. The cut less its average over
  about 40 m is subtracted, so that the spurs between gullies rise as the
  gullies sink.
- A ridged noise of up to 3 m roughens what is left.

The ground cover of the slopes follows the same surface. Bare rock comes
through on ground steeper than about 42°, more on convex crests and spurs and
less in hollows and gully floors, which are drawn darker and greener. Rock
exposures are mostly smaller than the satellite imagery's 10 m pixels: only
about 2.5 % of the ground steeper than 35° round Ollantaytambo, and 0.4 %
round Machu Picchu, reads as rock in it, so the outcrops are drawn from the
slope's shape rather than taken from the land-cover map. The land-cover map
decides only how much of it shows: all of it on grass and scree, little under
shrubs, and almost none under woodland and the cloud forest round Machu
Picchu, whose steep slopes are rooted over rather than bare. Round
Ollantaytambo their colour is that of the least vegetated steep pixels in the
imagery,[^sentinel2] warm grey on the slates, schists and quartzites of the
Ollantaytambo Formation, a value for mixed pixels. On the granite of the
Machu Picchu batholith[^carlotto2007] the same pixels, unmixed into
laboratory spectra of granite, soil and grass, hold the rock at about a third
of a fresh granite's reflectance; taken as nine tenths of the pixel's
area, the rock's own surface reflects about two fifths as much as the fresh
stone, a grey of about (0.088, 0.084, 0.075) in linear sRGB, darker than a
light grey granite under dark crusts of lichen over two thirds of it, and
about as much darker than the terrace walls as photographs show it.[^ecostress]
The granite is drawn in exfoliation sheets that follow the slope, their
edges along the contours and bent, cut by joints of its dominant north-west
to south-east set, half of them closed, so that it breaks into long, rounded
slabs rather than blocks; hairline fissures, dark crusts over about half the
surface and paler spalled patches vary it, around the same mean. The gully spacing, depths and rock thresholds
are modelling choices; no measured values for these slopes have been
published.

## The landscape at a distance

Between the 10 m cells of the land-cover data and the 30 or 45 m between the
vertices of the outer meshes nothing is measured, and seen from a few hundred
metres that is the scale at which forest reads as trees and a cliff as rock.
The viewer draws it. The outer ground's colour, and a scale that runs from
bare rock through open ground to closed forest, are stored as images of one
point every 15 m at the sites and 45 m in the corridor, and the borders
between covers are displaced by noise down to the width of a crown. On forest
the viewer draws crowns 6 to 10 m wide with their lit and shaded sides and
the shadow each throws on the next; where the forest thins, single crowns
stand on open ground. Rock is drawn as slabs of about 2, 6 and 19 m divided
by joints, with plants on some of the ledges, and open slopes with rills,
spurs and scattered shrubs. On faces steeper than about 56° the patterns are
laid out across and up the face instead of from above.

Each pattern has a mean of one, so that the ground keeps the colour the
satellite measured, and gives way to that mean as a pixel comes to cover more
than one crown or slab. Crown sizes, slab sizes and the share of ledges under
plants are modelling choices, listed among the [model
parameters](model-parameters.md); no survey of either on these slopes is
known.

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
grid points near Machu Picchu mountain and Putucusi lie 61 and 101 m below
the heights OpenStreetMap records for the summits (3,061 and 2,620
m).[^osmpeaks] The model raises each summit point to its recorded height and
adds the same correction, falling off with the square of the distance, out
to 250 m, so the ridges and saddles further out keep their measured heights.
Huayna Picchu and Huchuy Picchu, which a terrestrial laser scan of the llaqta
sees from 300 to 800 m away, take its surface instead: the median of the
scan's heights in each 5 m cell where it sees the surface, and
elsewhere the elevation model plus the scan's difference from it, spread
smoothly from the cells it sees and falling off as exp(−(d/50 m)²) with the
distance d from them, so that the faces turned away from the llaqta drop
from the scan's edge to the elevation model about as steeply as the faces it
sees. The elevation model reads the faces the scan sees a median 130 m low
and puts Huayna Picchu's highest point 130 m north of the summit: on needle
peaks a radar surface model loses the steep faces to shadow and layover.[^cast2005] Tree crowns are not removed here: the slopes are forested
and no trees are modelled yet, so the canopy surface stands for the forest.

### Terrain drawn from images

A second model of the Machu Picchu tile, offered for comparison, replaces
the baked meshes of the open ground with images held in a pyramid of
tiles, each 128 × 128 points, the points of level *k* 2<sup>*k*</sup> m
apart. Heights are stored every metre within 16 m of the Inca roads over the
whole tile, every 2 m within 250 m of the roads and the llaqta (40 m of the
roads farther out), every 4 m over a box from the
llaqta and the river loop south to Wiñay Wayna, and every 8 m over the
whole tile, with coarser levels filtered from these. Each level is blended
into the next coarser one near its edge, so the two agree where one ends.
Beside the heights the tiles hold the ground's albedo and soil cover, the
sky and once-reflected light traced at points every 8 m over the box and
32 m beyond it, and the sun's shadow as a field of signed distances to its
edge, traced on two meshes of the same ground (4 m in the box and 16 m beyond
it, both refined to 1 m along the roads) against which the buildings are also lit.

The surface model records the top of the cloud forest rather than the
ground beneath it: where canopy cover exceeds half, the median error of
Copernicus GLO-30 against the ground is about 13 m.[^hawker2022] In this
model each grid point is lowered by 13 m times the share of WorldCover tree
pixels within 50 m of it, that share smoothed over about 90 m so that the
correction tapers at the forest's edge. The correction fades to nothing
over the last kilometre to the tile's edge, where the corridor joins it,
and within 60 to 260 m of the llaqta, whose terraces stand on the measured
surface. The value is an estimate: canopy heights on this flank range from
about 9 to 25 m, and the radar return lies partly within the canopy. The
summits are raised to their recorded heights after the correction.

The relief finer than the grid, with its drainage gullies, covers the whole
tile in this model, and the roads are written into the heights: the
designed tread, shoulders, cut banks and fills of each road replace the
ground along it. Where the trail crosses a re-entrant up to 40 m wide, its
line is judged from rim to rim: it bends into the re-entrant, up to 12 m,
until that line stands no more than 4 m above the floor, and keeps its
grade across on a causeway walled on both sides with a culvert at the
lowest point, rather than descending into the re-entrant and climbing out
again.[^fejos][^wright2021]

The viewer draws this ground as nested square rings of 160 × 160 cells
about the camera, each ring's cells twice the size of the one inside it,
the finest 1 m, and each ring shaded from images twice as fine as its
cells. Near its outer edge each ring blends its heights into the
next ring's surface, so the rings meet without gaps and detail changes
without visible steps. About 770,000 trees and shrubs are placed on it by
rule, in five forms (canopy tree, emergent, understory tree, tree fern and
bamboo), and beyond a few hundred metres the ground itself rises to the height
of the canopy. The number of triangles drawn stays at or below
about 360,000 wherever the camera is. Shading is computed per pixel from the images, with
the same soil pattern and atmospheric haze as the baked ground. Walking and
picking read the heights the finest ring draws.

## Urubamba corridor

Ollantaytambo and Machu Picchu lie 32 km apart in a straight line, joined by
the gorge of the Urubamba. The two scenes form one region, and the ground
between and around them is a third terrain, the corridor, which covers a
rectangle of 51.7 by 31.5 km from 4 km beyond the east edge of
Ollantaytambo's square to 4 km beyond the west edge of Machu Picchu's, and
4 km beyond both squares to the north and south. The margin takes in the
skyline beyond the squares; the Salkantay massif, which closes the view south
of the gorge, lies inside it. The corridor is resampled from the same GLO-30
tile[^copdem] onto a 45 m grid of 1,149 by 702 points about Ollantaytambo's
origin, with heights from 1,271 m in the gorge below Machu Picchu to 6,225 m
on the summit of Salkantay.

Each site keeps its own frame, an equirectangular projection about its own
origin, and its own mesh. In the region's frame Machu Picchu's scene is moved
30.58 km west and 10.48 km north, and stretched east–west by a factor of
0.99961, the ratio of the cosines of the two origins' latitudes. Both
projections are linear in longitude and latitude, so this reproduces the
region's projection exactly. The
corridor leaves a hole where each site's square lies. Between the corridor's
grid and the edge of the square, a band of triangles joins the corridor's
vertices to the square's own edge vertices, which therefore belong to both
meshes and leave no gap; a 20 m vertical strip hangs below that edge to hide
any crack the depth buffer might open at distance.

Ground colour in the corridor follows the [ground-cover
model](ground-cover-model.md), read from ESA WorldCover[^worldcover] and the
same Sentinel-2 composite on the corridor's grid. The gorge passes from the
dry inter-Andean valley around Ollantaytambo into montane cloud forest. In
WorldCover, trees cover 17 to 28% of the ground below 2,800 m from
Ollantaytambo to 72.38° W and 50 to 89% west of it, while cropland falls from
38–72% to 0–2% over the same step; the corridor applies Ollantaytambo's rules
east of 72.37° W, Machu Picchu's west of 72.40° W, and between them one or the
other in irregular patches. No trees or shrubs stand in the corridor; its
woods are drawn as crowns on the ground (see [the landscape at a
distance](#the-landscape-at-a-distance)). Within 300 m of a site's square
the corridor's colour passes gradually into the site's own ground cover,
which is computed from 10 m data and with the site's own colour statistics,
so that fields, rivers and woods run on across the edge rather than stopping
at it. Snow and ice, which WorldCover maps on Salkantay and the summits of
the Vilcabamba range, are drawn as snow (see [ground-cover
model](ground-cover-model.md)), at their 2021 extent. In the Little Ice Age
the glaciers of the tropical Andes stood lower than today, at their largest
in the second half of the seventeenth century;[^rabatel2008] their extent
around 1520 in these ranges has not been reconstructed, and the model keeps
the modern one.

The corridor is lit for the same moment as the sites, with the same sun and
sky, but with a quarter of their sky rays per vertex. Each site, in turn, is
lit with the corridor's ground around its square out to 8 km, on a 90 m
grid, as an obstacle to sunlight and skylight that is never drawn: ridges
beyond the square cast their shadows into it and hide part of its sky, as
the ground within the square does for the corridor. Shadows therefore
continue across the edge of a square. The corridor's vertices stand for a
larger patch of ground than the sites', so the soft edge of a shadow is
wider on the corridor's side, and where a shadow edge meets the seam the two
sides can differ in brightness over a few tens of metres. Along the seam
itself the corridor takes the site's own surface normals, so both sides are
shaded alike.

## Chinchero and the upper valley

A second corridor continues the first to Cusco, 31 km east and 29 km south of Ollantaytambo. It covers a rectangle
of 39.0 by 47.3 km that begins where the Urubamba corridor ends, 9,045 m east of Ollantaytambo, and takes in
the upper valley, the plateau of Chinchero and the hills round Cusco, with heights from 2,825 m on the river to
5,696 m. It is made in the same way, on the same 45 m grid: the two corridors share the vertices of their
common edge, and Cusco's square is joined to it as the other sites' squares are to theirs. Ground
colour passes from Ollantaytambo's rules to Cusco's between 13.40° and 13.43° S. The earthworks of the airport begun near
Chinchero in 2019, which the imagery of 2023 shows bare, are read as open grass.

The lakes of Piuray and Huaypo are drawn as sheets of still water at the level the elevation model gives them, within
their outlines in OpenStreetMap.[^osm] The [road from Cusco to
Ollantaytambo](../inca/road-from-cusco-to-ollantaytambo.md) crosses the corridor.

The three sites and the two corridors together would be too large to load at once. The viewer keeps the whole land in memory
as simplified blocks, 8 km wide in the corridors, and loads the full ground of a site or a corridor when the observer comes within
6 km of it. Near the observer the outer ground is drawn with the same grass, stones and earth as the ground of the sites.

## Earth curvature

The scenes are built flat. Over a site the Earth's curvature lowers the
ground by at most a metre or two below a plane through the observer, but over
the corridor the drop reaches tens of metres. A ray of light bends towards
the ground in the lower atmosphere, which makes the Earth appear flatter: with
a refraction coefficient *k*, the apparent drop at a horizontal distance *d*
is *d*²(1 − *k*)/2*R*. The model takes *R* as 6,371,008.8 m, the mean radius
of the GRS 80 ellipsoid,[^moritz2000] and *k* as 0.13, the standard value of
geodetic levelling; measured values range from below zero over sun-heated
ground to above 0.2 under inversions.[^hirt2010] The drop is then 1.7 m at
5 km, 61 m at 30 km and 110 m at 40 km. The viewer applies it to every vertex
it draws, relative to the camera, so that the far ridges sink as they do for
an observer; walking, collision and the readouts use the flat scene.

Distant ground fades into the colour of the horizon sky as the line of sight
lengthens, by Koschmieder's law of visual range,[^koschmieder1924] with a
visual range of 80 km chosen for a clear dry-season morning: a dark ridge
10 km away keeps about 60% of its contrast against the sky, the mountains
round Machu Picchu seen from Ollantaytambo about 23%.

## Limitations

- At 30 m the grid does not resolve Inca terraces, walls or streets, which
  need to be modelled separately.
- Modern buildings are not removed. Tree crowns are removed only from
  patches on level valley-floor ground; crowns on slopes, at the foot of
  slopes and beside the river remain, as do the edges of crowns that reach
  beyond the pixels WorldCover maps as trees.
- Beyond the corridor's rectangle no ground is drawn, so the horizon is
  incomplete to the north-east, the south and the north-west. The sites
  are shaded by the corridor's ground only within 8 km of their squares.
- The gullies are drawn only on the sites' near meshes; on the corridor's
  45 m grid the slopes keep the measured surface.
- At 45 m the corridor's grid shows the gorge's walls in facets when flying
  low, and the river and the railway cannot be seen in it.

## References

[^copdem]: Copernicus DEM GLO-30. European Space Agency and Airbus. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model
[^worldcover]: Zanaga, D. et al. (2022). *ESA WorldCover 10 m 2021 v200*. Zenodo. https://doi.org/10.5281/zenodo.7254221. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. CC BY 4.0.
[^osm]: OpenStreetMap contributors, ways 5404247, 520915783 and 46162876 (Ferrocarril Santa Ana) and node 7179907919 (Ollantaytambo station), data retrieved 2026 (ODbL). https://www.openstreetmap.org/way/520915783
[^antiquity]: "Structural transformation of Ollantaytambo's Inka ecology under Spanish rule". *Antiquity* (2024). https://www.cambridge.org/core/journals/antiquity/article/structural-transformation-of-ollantaytambos-inka-ecology-under-spanish-rule/2C16EA948CFE43A89AF6679CE0F4C5ED
[^wright2021]: Wright, Kenneth R. (2021). "The masterful water engineers of Machu Picchu". *Water* 13(21): 3049. doi:10.3390/w13213049.
[^cast2005]: Instituto Nacional de Cultura; Center for Advanced Spatial Technologies, University of Arkansas; Cotsen Institute of Archaeology, UCLA (2005). Machu Picchu 2005: Optech ILRIS-3D terrestrial laser scans of the llaqta, registered cloud MP2005_GR.txt. tDAR doi:10.6067/XCV8H70GPJ. CC BY-NC 3.0. Surface derived in data/sites/machu-picchu/levels/cast-peaks.png.
[^osmpeaks]: OpenStreetMap contributors, nodes 1696000048 (Huayna Picchu), 1337820969 (Machu Picchu mountain) and 966961221 (Putucusi), data retrieved 2026 (ODbL). https://www.openstreetmap.org/node/1696000048
[^moritz2000]: Moritz, H. (2000). "Geodetic Reference System 1980". *Journal of Geodesy* 74 (1): 128–133. doi:10.1007/s001900050278.
[^hirt2010]: Hirt, C.; Guillaume, S.; Wisbar, A.; Bürki, B.; Sternberg, H. (2010). "Monitoring of the refraction coefficient in the lower atmosphere using a controlled setup of simultaneous reciprocal vertical angle measurements". *Journal of Geophysical Research* 115: D21102. doi:10.1029/2010JD014067.
[^rabatel2008]: Rabatel, A.; Francou, B.; Jomelli, V.; Naveau, P.; Grancher, D. (2008). "A chronology of the Little Ice Age in the tropical Andes of Bolivia (16°S) and its implications for climate reconstruction". *Quaternary Research* 70 (2): 198–212. doi:10.1016/j.yqres.2008.02.012.
[^holmgren1994]: Holmgren, P. (1994). "Multiple flow direction algorithms for runoff modelling in grid based elevation models: an empirical evaluation". *Hydrological Processes* 8 (4): 327–334. doi:10.1002/hyp.3360080405.
[^sentinel2]: Copernicus Sentinel-2 Level-2A surface reflectance, tile 18LYL, June–July 2023. Contains modified Copernicus Sentinel data (2023).
[^carlotto2007]: Carlotto, V.; Cárdenas, J.; Fidel, L. (2007). *La geología en la conservación de Machupicchu*. Boletín, Serie I: Patrimonio y Geoturismo 1. Lima: INGEMMET.
[^fejos]: Fejos, Paul (1944). *Archeological Explorations in the Cordillera Vilcabamba, Southeastern Peru*. Viking Fund Publications in Anthropology 3. New York: The Viking Fund, pp. 54–57.
[^hawker2022]: Hawker, L.; Uhe, P.; Paulo, L.; Sosa, J.; Savage, J.; Sampson, C.; Neal, J. (2022). "A 30 m global map of elevation with forests and buildings removed". *Environmental Research Letters* 17 (2): 024016. doi:10.1088/1748-9326/ac4d4f.
[^koschmieder1924]: Koschmieder, H. (1924). "Theorie der horizontalen Sichtweite". *Beiträge zur Physik der freien Atmosphäre* 12.
[^ecostress]: Meerdink, S. K.; Hook, S. J.; Roberts, D. A.; Abbott, E. A. (2019). "The ECOSTRESS spectral library version 1.0". *Remote Sensing of Environment* 230: 111196. https://doi.org/10.1016/j.rse.2019.05.015. Granite and lichen spectra (with Kokaly, R. F. et al. 2017, *USGS Spectral Library Version 7*, U.S. Geological Survey Data Series 1035, https://doi.org/10.3133/ds1035).

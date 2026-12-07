# Ground-cover model

The **ground-cover model** of the Ollantaytambo reconstruction decides what
covers each part of the terrain in June 1536, what colour it is, and where
trees, shrubs and cacti stand. It starts from modern satellite land cover and
imagery and replaces the features that did not exist in 1536.

## Source data

Two datasets are resampled onto a 10 m grid aligned with the
[terrain model](terrain-model.md):

- **ESA WorldCover 10 m 2021**, a global land-cover map in eleven classes
  derived from Sentinel-1 and Sentinel-2 data.[^worldcover]
- **Sentinel-2 surface reflectance** (processing level L2A) from six nearly
  cloud-free scenes of tile 18LYL taken between 3 June and 3 July 2023,
  read from the Earth Search catalogue.[^earthsearch] For each cell the model
  keeps the median red, green, blue and near-infrared reflectance of the
  scenes in which the cell was clear and sunlit. Observations of ground that
  faced away from the sun at acquisition, or lay in the cast shadow of a
  ridge, are discarded; about 14% of cells, mostly steep slopes facing south
  and west, have no observation left.

Watercourses come from OpenStreetMap.[^osm] `tools/fetch-landcover.mjs` and
`tools/fetch-waterways.mjs` regenerate the data in `data/landcover/` and
`data/osm/`.

## Cover in 1536

Each cell's modern class is mapped to a cover of 1536 using its height, slope
and distance to the nearest river or stream:

| Modern class | Cover in 1536 |
|---|---|
| Cropland on slopes under 10° | Valley-floor fields after the maize harvest |
| Cropland on steeper slopes | Terraced fields |
| Built-up land | Fields on gentle ground, grass on steep ground |
| Trees within 30–50 m of water | Riparian woodland |
| Trees on the valley floor, away from water | Fields |
| Trees on slopes | Native scrub woodland |
| Shrubland | Shrubland, or riparian woodland near water |
| Grassland | Grass and scrub; fields where nearly level below 3,300 m |
| Bare ground, snow | Rock and scree |
| Water | River |

The mapping removes the modern town and roads, and the eucalyptus
plantations that now cover much of the wooded ground on the slopes.
*Eucalyptus globulus*, native to south-eastern Australia, was planted in Peru
only from the nineteenth century.[^eucalyptus] Valley-floor fields stand for
the irrigated maize lands of the Inca period, which in June lay harvested or
fallow (see [Landscape of Ollantaytambo in 1536](landscape-of-ollantaytambo-in-1536.md)).

## Colour

Each cover has a base albedo, the median June reflectance of that cover in the
imagery. These are 10 m averages that include the shadows of tussocks, shrubs
and stones, which the [baked lighting](baked-lighting.md) cannot resolve:

| Cover | Red | Green | Blue |
|---|---|---|---|
| Field stubble | 0.094 | 0.081 | 0.053 |
| Bare field soil | 0.130 | 0.103 | 0.075 |
| Slope grass, 2,800–3,900 m | 0.072 | 0.061 | 0.045 |
| Shrubland | 0.045 | 0.044 | 0.032 |
| Rock | 0.100 | 0.087 | 0.072 |

Fields take a shade between bare soil, stubble and a few green plots according
to the June vegetation index of the modern field in the same place, so the
pattern of the modern plots survives. Elsewhere the imagery modulates the base
colour: each cell's brightness relative to its cover's median, limited to
between 0.6 and 1.6 times, and a hue shift of at most 15%. Covers that replace
modern features, and cells without an observation, take the smoothed
modulation around them plus fine detail copied from observed ground a few
hundred metres away. Terrain steeper than 38° grades towards rock.

Below the 10 m resolution of the data, fractal noise varies brightness by
about 8% over wavelengths of 3 to 400 m and hue over 25 to 800 m; wavelengths
shorter than about three times a mesh's vertex spacing are left out, so the
30 m outer terrain does not alias. River channels narrower than a grid cell
are drawn from the OpenStreetMap centrelines at each mesh's own resolution:
18 m for the Urubamba and 6 m for the Patakancha. Water has an albedo of
0.046, 0.056, 0.060, its measured reflectance raised to stand for the sky it
reflects at a low viewing angle.

## Vegetation

About 11,000 plants are placed on the grid in a rectangle reaching 3.5 km
east and west and 2.5 km north and south of the town; shrubs and cacti are
placed only within 2 km and 1.5 km. The expected number per cell depends on cover, height,
slope, aspect and distance to water; plants of most species are grouped by a
coarse random field. All species are native:

| Plant | Where placed | Form in the model |
|---|---|---|
| Willow, *Salix humboldtiana* | Within about 30 m of water, below 3,300 m | Narrow crown, about 11 m |
| Alder, *Alnus acuminata* | Beside water, 2,800–3,200 m | Ovoid crown, about 12 m, yellowing |
| Molle, *Schinus molle* | Fields, terraces and lower slopes below 3,150 m | Broad drooping crown, about 6 m, grey-green |
| Kiswar and chachacomo, *Buddleja*, *Escallonia* | Scrub woodland and moist gullies, 3,000–4,000 m | Small dark tree, about 4 m |
| *Polylepis* | Scrub woodland, shrubland and gullies, 3,500–4,400 m | Twisted small tree with red bark, about 5 m |
| Shrubs | Shrubland and woodland; scattered on grass, more on dry slopes | Low rounded bush |
| Columnar cacti | Slopes steeper than about 15° facing north, 2,750–3,300 m | Stem of 1.5–3.5 m, sometimes with arms |

Willow grows along watercourses up to 3,300 m and reaches 25 m;[^salix]
*Alnus acuminata* grows at 1,500–3,200 m;[^alnus] the molle is evergreen and
drought-tolerant;[^molle] *Buddleja coriacea* grows at 3,000–4,350 m;[^buddleja]
*Escallonia resinosa* at 2,600–4,200 m;[^escallonia] and *Polylepis* mostly
at 3,500–5,000 m.[^polylepis] Densities are modelling choices, as no survey of
the valley's woody cover in the sixteenth century is known. Spanish broom
(*Spartium junceum*), a Mediterranean shrub now invasive in the Andes, is not
included.[^spartium]

Crowns are clusters of 12- or 42-vertex ellipsoids and trunks four-sided
prisms, lit by the same bake as the terrain. Because the 10 m terrain mesh
cannot hold a crown's shadow, the ground's albedo is darkened by up to half
under each crown and the shadow it casts.

## Limitations

- The imagery records the modern valley. Field shades follow modern crops,
  and slopes that are now grazed or burned keep their present colour.
- Inca terraces and field walls are not modelled as geometry.
- The extent of woodland in 1536, and the density of each species, are not
  documented; placement follows present-day ecology.

## References

[^worldcover]: Zanaga, D. et al. (2022). *ESA WorldCover 10 m 2021 v200*. Zenodo. https://doi.org/10.5281/zenodo.7254221. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. CC BY 4.0.
[^earthsearch]: Element 84. Earth Search STAC catalogue, collection `sentinel-2-l2a`. https://earth-search.aws.element84.com/v1. Contains modified Copernicus Sentinel data (2023).
[^osm]: OpenStreetMap contributors. Waterways in the 10 km square around Ollantaytambo, retrieved December 2026. ODbL 1.0. https://www.openstreetmap.org/copyright
[^eucalyptus]: "Eucalyptus globulus". *Wikipedia*. https://en.wikipedia.org/wiki/Eucalyptus_globulus; Cal Poly Summer Undergraduate Research Program, report on eucalyptus in Peru. https://surp.calpoly.edu/?p=9405
[^salix]: "Salix humboldtiana". *Wikipedia*. https://en.wikipedia.org/wiki/Salix_humboldtiana
[^alnus]: "Alnus acuminata". *Wikipedia*. https://en.wikipedia.org/wiki/Alnus_acuminata
[^molle]: "Schinus molle". *Wikipedia*. https://en.wikipedia.org/wiki/Schinus_molle
[^buddleja]: "Buddleja coriacea". *Wikipedia*. https://en.wikipedia.org/wiki/Buddleja_coriacea
[^escallonia]: "Escallonia resinosa". *Wikipedia*. https://en.wikipedia.org/wiki/Escallonia_resinosa
[^polylepis]: "Polylepis". *Wikipedia*. https://en.wikipedia.org/wiki/Polylepis
[^spartium]: "Spartium junceum". *Wikipedia*. https://en.wikipedia.org/wiki/Spartium_junceum

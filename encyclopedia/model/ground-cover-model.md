# Ground-cover model

The **ground-cover model** of the reconstruction decides what covers each
part of the terrain at the model's date,
[20 May 1520](../ollantaytambo/morning-of-20-may-1520.md) (Julian; 30 May
in the Gregorian calendar), what colour it is, and where trees, shrubs and
cacti stand. It starts from modern satellite land cover and imagery and
replaces the features that did not exist then. The sections below describe
it for Ollantaytambo; Machu Picchu, in the cloud forest, follows its own
rules (see [Machu Picchu](#machu-picchu)).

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
`tools/fetch-waterways.mjs` regenerate the data in `data/sites/ollantaytambo/landcover/` and
`data/sites/ollantaytambo/osm/`.

## Cover in the Inca period

Each cell's modern class is mapped to an Inca-period cover using its height,
slope and distance to the nearest river or stream:

| Modern class | Inca-period cover |
|---|---|
| Cropland on slopes under 10° | Valley-floor fields after the maize harvest |
| Cropland on steeper slopes | Terraced fields |
| Built-up land | Fields on gentle ground, grass on steep ground |
| Trees within 30–50 m of water | Riparian woodland |
| Trees on the valley floor, away from water | Fields |
| Trees on slopes | Native scrub woodland |
| Shrubland | Shrubland, or riparian woodland near water |
| Grassland | Grass and scrub; fields where nearly level below 3,300 m |
| Bare ground | Rock and scree |
| Snow and ice | Glaciers and snowfields |
| Water | River |

The mapping removes the modern town and roads, and the eucalyptus
plantations that now cover much of the wooded ground on the slopes.
*Eucalyptus globulus*, native to south-eastern Australia, was planted in Peru
only from the nineteenth century.[^eucalyptus] Valley-floor fields stand for
the irrigated maize lands of the Inca period, shown harvested or fallow (see [Landscape of Ollantaytambo](../ollantaytambo/landscape-of-ollantaytambo.md)).

WorldCover maps no snow or ice within either site's square; the class occurs
only on the summits of the Urubamba corridor (see [terrain
model](terrain-model.md#urubamba-corridor)). It takes an albedo of 0.70, that
of old clean dry snow, at the low end of the range of 0.70–0.85 given for it,
against 0.50–0.65 for firn and 0.34–0.51 for clean glacier ice.[^cuffey2010]
The Sentinel-2 composite cannot supply it, since its few snow observations
leave the rock beneath showing in the median.

## Colour

Each cover has a base albedo, the median June reflectance of that cover in the
imagery. These are 10 m averages that include the shadows of tussocks, shrubs
and stones, which the [baked lighting](baked-lighting.md) cannot resolve.

Sentinel-2's red, green and blue bands (B04, B03 and B02, centred near 665,
560 and 490 nm) are not the primaries of the sRGB colour space in which the
model's colours are stored. For a smooth spectrum such as soil or rock the
two nearly agree, but a green leaf reflects little in the red band, which
falls in the chlorophyll absorption trough, and much more in the orange and
yellow that the eye's red response also takes in: for green grass the sRGB
red is about 1.5 times B04, the green 0.88 times B03 and the blue 0.65 times
B02.[^usgs] The vegetated covers are therefore converted rather than used as
the bands read them. Each cover's three band values are unmixed, by
non-negative least squares on the members' own Sentinel-2 band values, into
laboratory spectra of a closed canopy of green leaves (grass, broadleaf or
evergreen shrub leaves, taken through an isotropic multiple-scattering
canopy), dry grass litter and brown soil;[^usgs][^ecostress] each member's
colour is computed with the CIE 1931 standard observer under illuminant D65,
and the cover's colour is the same mixture of them. Bare soil, rock and snow
are left as measured.

| Cover | Bands (B04, B03, B02) | Linear sRGB | Mixture |
|---|---|---|---|
| Field stubble | 0.094, 0.081, 0.053 | 0.095, 0.074, 0.034 | grass 0.39, litter 0.32, soil 0.06 |
| Green irrigated plots | 0.042, 0.057, 0.030 | 0.050, 0.051, 0.018 | grass 0.80, litter 0.06, soil 0.06 |
| Slope grass, 2,800–3,900 m | 0.072, 0.061, 0.045 | 0.072, 0.056, 0.030 | grass 0.26, litter 0.29 |
| Puna grassland | 0.074, 0.061, 0.042 | 0.074, 0.056, 0.027 | grass 0.21, litter 0.29 |
| Shrubland | 0.045, 0.044, 0.032 | 0.050, 0.040, 0.022 | shrub 0.22, litter 0.14 |
| Montane forest (Machu Picchu) | 0.024, 0.034, 0.019 | 0.023, 0.030, 0.013 | broadleaf 0.34, litter 0.04, soil 0.02; canopy's hue |
| Bare field soil | 0.130, 0.103, 0.075 | as measured | |
| Rock (Ollantaytambo) | 0.100, 0.087, 0.072 | as measured | |

The mixture shares are fractions of each member's reflectance, not of area:
shade within a pixel lowers them all. The converted covers are less green
and more yellow than the bands suggest, because the satellite's red band
misses the light a leaf reflects between 580 and 640 nm; in the dry season
the slopes' grass is a mixture of green blades and cured litter. The forest's
red is higher than a canopy of green leaves gives at its green, from bark,
epiphytes, dead leaves and the shade between crowns, or from a residual of
the atmospheric correction over a dark target, which the unmixing cannot
tell apart. Since the forest, like a lawn, is mostly seen across its canopy
rather than down through its gaps, it keeps the unmixed green but takes the
hue of the closed canopy of leaves. Soil itself would read about a quarter less blue in sRGB than in
B02; bare ground is not yet converted.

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
| Willow, *Salix humboldtiana* | Within about 30 m of water, below 3,300 m | Leaning trunk dividing into a few steep limbs; narrow crown with hanging twigs; about 10 m |
| Alder, *Alnus acuminata* | Beside water, 2,800–3,200 m | Straight stem through an open, narrow crown; limbs in tiers with tufts of partly yellowed leaves; about 11 m |
| Molle, *Schinus molle* | Fields, terraces and lower slopes below 3,150 m | Short trunk dividing low into spreading limbs; broad crown with pendulous branchlets; about 6.5 m tall and 9 m wide, grey-green |
| Kiswar and chachacomo, *Buddleja*, *Escallonia* | Scrub woodland and moist gullies, 3,000–4,000 m | Kiswar many-stemmed with a dense rounded crown, about 4 m; chachacomo a short twisted trunk with flat-topped tufts in tiers, about 5 m |
| *Polylepis* | Scrub woodland, shrubland and gullies, 3,500–4,400 m | Several twisted, leaning stems with red, peeling bark; leaves in tufts at the branch tips; about 5 m |
| Shrubs | Shrubland and woodland; scattered on grass, more on dry slopes | Two to four low, uneven mounds |
| Columnar cacti | Slopes steeper than about 15° facing north, 2,750–3,300 m | Ribbed stem of 1.5–3.5 m, often with arms that leave it low and curve upwards |

Willow grows along watercourses up to 3,300 m and reaches 25 m;[^salix]
*Alnus acuminata* grows at 1,500–3,200 m;[^alnus] the molle is evergreen and
drought-tolerant;[^molle] *Buddleja coriacea* grows at 3,000–4,350 m;[^buddleja]
*Escallonia resinosa* at 2,600–4,200 m;[^escallonia] and *Polylepis* mostly
at 3,500–5,000 m.[^polylepis] Densities are modelling choices, as no survey of
the valley's woody cover in the sixteenth century is known. Spanish broom
(*Spartium junceum*), a Mediterranean shrub now invasive in the Andes, is not
included.[^spartium]

Each tree is grown from seeded rules for its species: a trunk or several
stems, main limbs that run out to the edge of the crown, and foliage as
irregular clumps set along the limbs, with hanging clumps for the drooping
twigs of willow and molle. The crown therefore has a broken outline, with sky
between the clumps and the limbs showing where it is open. The growth habits
behind the rules (how a crown divides, the angle of its limbs, where the
foliage hangs) are modelling choices; sizes and habits are listed among the
[model parameters](model-parameters.md). Detail falls with distance from the town: within 350 m each
clump is drawn as a spray of smaller ones, to 900 m as two or three, and
beyond as a few large clumps that keep the tree's proportions. Plants are lit
by the same bake as the terrain. Because the 10 m terrain mesh cannot hold a
crown's shadow, the ground's albedo is darkened by up to half under each crown
and the shadow it casts.

## Machu Picchu

At [Machu Picchu](../machu-picchu/machu-picchu.md) the same data cover a
16 km square, from six scenes of the same tile taken between 1 June and
31 July 2023 on the orbit whose swath covers the whole site.[^earthsearch]
WorldCover marks about 69% of that square as trees, most of them montane
forest on the slopes of the Urubamba gorge between 2,200 and 3,700 m; grass
takes over above about 3,700 m.[^worldcover] The dry-valley rules do not
apply there, and the mapping is different:

| Modern class | Cover at the model's date |
|---|---|
| Trees | Montane forest; riparian woodland within 30 m of water |
| Built-up land | Montane forest, or riparian woodland on the floor beside the river |
| Trees inside the outline of the archaeological site | Montane forest, to 5 m from the terraces and buildings |
| Anything else but water and bare rock inside that outline | Grass, where the terraces and platforms leave the hillside |
| Grassland, shrubland, cropland outside the site | As today |

The forest takes its albedo from the median of the tree cells in the
imagery, (0.024, 0.034, 0.019) in the bands and (0.023, 0.030, 0.013) in
linear sRGB. Bare rock, which ESA WorldCover maps on the cliffs of Huayna
Picchu, Putucusi and the gorge, takes the colour of the weathered granite
(see [terrain model](terrain-model.md)) rather than the warmer rock and scree
of Ollantaytambo. At Machu Picchu the ground under
closed forest is lowered by 13 m, the height at which the elevation model
reads the canopy above it, and individual trees are placed on it; beyond
2.5 km, and along the valley between the sites, the forest's surface is its
crowns. Inside the site the colour of today's lawns is not used.

Grass, scrub and the trees beside the river take medians of the same tile
rather than those of the dry valley: in linear sRGB 0.059, 0.052, 0.020 for
grass, 0.046, 0.041, 0.015 for scrub and 0.028, 0.029, 0.013 for the
riverside trees, which are about half as bright as the willows and scrub of
Ollantaytambo's banks. The imagery is of June and July and the model's date is
late May, soon after the rains, so grass and scrub are read from the greener
half of their pixels. The imagery's modulation is held within 0.7 to 1.35
times the median brightness on forest and 0.65 to 1.4 elsewhere, with a hue
shift of at most 5 and 8%, since its brightest and reddest cells there are
the scars of recent fires and landslides.

## Limitations

- The imagery records the modern valley. Field shades follow modern crops,
  and slopes that are now grazed or burned keep their present colour.
- Apart from the Pumatallis flight below Temple Hill, Inca terraces and
  field walls are not modelled as geometry.
- The extent of woodland in the Inca period, and the density of each
  species, are not documented; placement follows present-day ecology.
- The valley-floor fields are all shown after the harvest, although the
  model's date falls in the month of the maize harvest; only the Pumatallis
  terraces show the harvest in progress.

## References

[^worldcover]: Zanaga, D. et al. (2022). *ESA WorldCover 10 m 2021 v200*. Zenodo. https://doi.org/10.5281/zenodo.7254221. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. CC BY 4.0.
[^earthsearch]: Element 84. Earth Search STAC catalogue, collection `sentinel-2-l2a`. https://earth-search.aws.element84.com/v1. Contains modified Copernicus Sentinel data (2023).
[^osm]: OpenStreetMap contributors. Waterways in the 10 km square around Ollantaytambo and the 16 km square around Machu Picchu, retrieved December 2026. ODbL 1.0. https://www.openstreetmap.org/copyright
[^usgs]: Kokaly, R. F. et al. (2017). *USGS Spectral Library Version 7*. U.S. Geological Survey Data Series 1035. https://doi.org/10.3133/ds1035. Public domain. Spectra Lawn_Grass_GDS91 (green), Grass_Golden_Dry_GDS480, leaves of aspen, maple, oak, walnut, manzanita, blackbrush and juniper; Sentinel-2 spectral response functions.
[^ecostress]: Meerdink, S. K.; Hook, S. J.; Roberts, D. A.; Abbott, E. A. (2019). "The ECOSTRESS spectral library version 1.0". *Remote Sensing of Environment* 230: 111196. https://doi.org/10.1016/j.rse.2019.05.015. Eight brown loams of the USDA collection (Johns Hopkins University) and a light grey granite.
[^cuffey2010]: Cuffey, K. M.; Paterson, W. S. B. (2010). *The Physics of Glaciers*, 4th ed. Amsterdam: Academic Press (Elsevier). ISBN 978-0-12-369461-4. Table 5.2.
[^eucalyptus]: "Eucalyptus globulus". *Wikipedia*. https://en.wikipedia.org/wiki/Eucalyptus_globulus; Cal Poly Summer Undergraduate Research Program, report on eucalyptus in Peru. https://surp.calpoly.edu/?p=9405
[^salix]: "Salix humboldtiana". *Wikipedia*. https://en.wikipedia.org/wiki/Salix_humboldtiana
[^alnus]: "Alnus acuminata". *Wikipedia*. https://en.wikipedia.org/wiki/Alnus_acuminata
[^molle]: "Schinus molle". *Wikipedia*. https://en.wikipedia.org/wiki/Schinus_molle
[^buddleja]: "Buddleja coriacea". *Wikipedia*. https://en.wikipedia.org/wiki/Buddleja_coriacea
[^escallonia]: "Escallonia resinosa". *Wikipedia*. https://en.wikipedia.org/wiki/Escallonia_resinosa
[^polylepis]: "Polylepis". *Wikipedia*. https://en.wikipedia.org/wiki/Polylepis
[^spartium]: "Spartium junceum". *Wikipedia*. https://en.wikipedia.org/wiki/Spartium_junceum

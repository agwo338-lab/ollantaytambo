# Sky, haze and horizon

The **sky, haze and horizon** of the reconstruction are what lies beyond its
[baked scenes](baked-lighting.md): the clear sky, the air between the eye and
distant ground, the land from the edge of the modelled valley out to the
horizon, and the clouds and mist of a dry-season morning. They are computed
ahead of time for the scenes' moment, 09:00 local apparent solar time on
[20 May 1520](../ollantaytambo/morning-of-20-may-1520.md), and load after the
site can be explored. Nothing in them moves.

## Sky

The light of the sky is worked out in a spherical atmosphere for an eye at
2,600 m, between Machu Picchu and Ollantaytambo. Sunlight is scattered by air
molecules and aerosol and absorbed by ozone, wavelength by wavelength from 380
to 730 nm, with multiple scattering after Hillaire.[^hillaire2020] The aerosol's
optical depth of 0.08 rests on the record of Huancayo in the central Andes,
whose mean is about 0.10 with its maximum in September.[^huancayo] The ground's
baked light comes from the older fit of Preetham, Shirley and Smits, which was
made for sea level. Against the physical model that fit is a third too bright
overhead and about half as bright near the horizon; the light the two give to
level ground agrees within 2 %, and the sky is scaled to the baked value.

## Haze

Haze takes away light from distant ground and adds that of the horizon sky on
the same bearing. Molecules thin with height by a factor of *e* in 8 km,
aerosol in 1.5 km above 2,000 m, and both take more blue light than red. At
Machu Picchu's height the visual range is 79 km; at 3,000 m it is 108 km and at
5,000 m about 280 km.

## The far land

Beyond the modelled corridors, from Machu Picchu to Cusco, the land continues for 250 km as
one mesh of 331,000 triangles, taken from the Copernicus elevation
model.[^dem] Its grid is 80 m wide at the corridor's edge and widens with the
distance, so that a triangle covers about the same angle in the eye everywhere.
Its innermost vertices are those of the corridor's own edge. One picture on the
same grid holds the light each point sends out: the reflectance of its land
cover,[^worldcover] taken from the corridor's own ground by class and height, times
the sun, with the shadows of the ranges and clouds, and the sky.

The skyline drawn from the Main Plaza of Machu Picchu and from the plaza of
Ollantaytambo lies within 0.1° of the elevation model's on average. From the
Main Plaza 8 % of it is far land. The only high summit seen there is Pumasillo,
31 km to the west-south-west; nearer ridges hide Salkantay and Veronica from both
plazas.

Glaciers and snowfields stand at a lower limit than today. Glaciers in the
Cordillera Vilcabamba near Salkantay have lost 165 to 200 m of equilibrium-line
altitude since the late Little Ice Age,[^taggart] and the model lowers the
margin of 2021 by 180 m. The snow beyond the corridors grows from 553 to
1,154 km². Within the corridor the extent of 2021 is kept.

## Clouds and mist

Satellite scenes set the amount and height of cloud. In 120 Sentinel-2 images of
15 May to 15 June, taken near 10:05 local solar time in 2017 to 2026, cloud
covered a median of 17 % of the ground within 8 km of Machu Picchu and 3 % round
Ollantaytambo.[^scl] In scenes of broken cloud the gorge floor was nearly free,
with 2 %, and the ground above 3,500 m covered by 36 %. Cloud over the high
Andes is least frequent in June at all hours, and more frequent on the forested
eastern slope.[^halladay] The reconstruction draws 281 small cumulus on the ridges that
reach their base, at about 3,350 m on the forested side and 4,700 m on the dry
side. High thin cloud covered 2 % or less in the images and is left out.

Each cloud is a volume of heaped bubbles divided into soft discs, which carry
the sunlight that reaches them through the cloud and the light of the sky. The
baked ground is lit by a clear sky. Clouds over the corridor therefore stand only
where at least a third of their shadow falls on slopes already in shade, and none
shades either site. Clouds beyond the corridor shade the far land.

Mist lies in the gorge below Machu Picchu, up to about 150 m above the river and
280 m below the city. In 28 % of the images cloud lay over part of the gorge floor
near the city, and in 24 % over half of it or more. The mist's place within the gorge is a modelling
choice. It is drawn as a sheet whose opacity follows the depth of mist along the
line of sight, so that it thins out against the slopes.

## Limitations

Clouds over the corridor cast no shadow on it, and part of the shadow that
theirs would be falls on sunlit slopes. The glaciers of 1520 are not dated near
the sites, and the change of their limit is taken from the late eighteenth
century. The snow steps from its modern to its lowered limit within 2.5 km of
the corridor's edge on the range of Salkantay.

## References

[^hillaire2020]: Hillaire, S. (2020). "A Scalable and Production Ready Sky and Atmosphere Rendering Technique". *Computer Graphics Forum* 39 (4): 13–22. doi:10.1111/cgf.14050.
[^huancayo]: Estevan, R.; Martínez-Castro, D.; Suarez-Salas, L.; Moya, A.; Silva, Y. (2019). "First two and a half years of aerosol measurements with an AERONET sunphotometer at the Huancayo Observatory, Peru". *Atmospheric Environment: X* 3: 100037. doi:10.1016/j.aeaoa.2019.100037.
[^dem]: Copernicus GLO-30 Digital Elevation Model. European Space Agency and Airbus.
[^worldcover]: Zanaga, D. et al. (2022). ESA WorldCover 10 m 2021 v200. doi:10.5281/zenodo.7254221.
[^taggart]: Taggart, J. R. (2009). *Developing a 'Little Ice Age' glacial chronology in the southern Peruvian Andes using lichenometry and cosmogenic beryllium-10 surface exposure dating*. MS thesis, University of New Hampshire. Abstract. https://scholars.unh.edu/thesis/498
[^scl]: Copernicus Sentinel-2 Level-2A scene classification, tile 18LYL, 15 May to 15 June 2017–2026.
[^halladay]: Halladay, K.; Malhi, Y.; New, M. (2012). "Cloud frequency climatology at the Andes/Amazon transition: 1. Seasonal and diurnal cycles". *Journal of Geophysical Research: Atmospheres* 117. doi:10.1029/2012JD017770. Abstract.

// Works and data cited only by the sky, the far land, the clouds and the mist
// (src/shared/params/air.js, farLand.js, clouds.js). They live here and not in
// src/shared/sources.js, which the bakes read (tools/bake/cache.mjs).
export const SKY_SOURCES = {
  huancayoAod: {
    kind: 'work',
    cite: 'Estevan, R.; Martínez-Castro, D.; Suarez-Salas, L.; Moya, A.; Silva, Y. (2019). "First two and a half years of aerosol measurements with an AERONET sunphotometer at the Huancayo Observatory, Peru". *Atmospheric Environment: X* 3: 100037. doi:10.1016/j.aeaoa.2019.100037.',
  },
  ziemke2011: {
    kind: 'work',
    cite: 'Ziemke, J. R. et al. (2011). "A global climatology of tropospheric and stratospheric ozone derived from Aura OMI and MLS measurements". *Atmospheric Chemistry and Physics* 11: 9237–9251. doi:10.5194/acp-11-9237-2011.',
  },
  taggart2009: {
    kind: 'work',
    cite: 'Taggart, Jean R. (2009). *Developing a \'Little Ice Age\' glacial chronology in the southern Peruvian Andes using lichenometry and cosmogenic beryllium-10 surface exposure dating*. MS thesis, University of New Hampshire. https://scholars.unh.edu/thesis/498',
  },
  taylor2022: {
    kind: 'work',
    cite: 'Taylor, L. S. et al. (2022). "Multi-Decadal Glacier Area and Mass Balance Change in the Southern Peruvian Andes". *Frontiers in Earth Science* 10: 863933. doi:10.3389/feart.2022.863933.',
  },
  halladay2012: {
    kind: 'work',
    cite: 'Halladay, K.; Malhi, Y.; New, M. (2012). "Cloud frequency climatology at the Andes/Amazon transition: 1. Seasonal and diurnal cycles". *Journal of Geophysical Research: Atmospheres* 117. doi:10.1029/2012JD017770.',
  },
  hillaire2020: {
    kind: 'work',
    cite: 'Hillaire, Sébastien (2020). "A Scalable and Production Ready Sky and Atmosphere Rendering Technique". *Computer Graphics Forum* 39 (4): 13–22. doi:10.1111/cgf.14050.',
  },
  sentinel2Scl: {
    kind: 'dataset',
    cite: 'Copernicus Sentinel-2 Level-2A scene classification, tile 18LYL, 15 May–15 June 2017–2026 (120 scenes), via Earth Search (Element 84); tools/sky/s2-clouds.py.',
    licence: 'Copernicus open data licence',
  },
};

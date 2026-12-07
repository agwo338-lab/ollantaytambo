// Works and datasets the model draws on. Parameters cite these by key
// (src/shared/params/), and the overlay's attribution lines are built from the
// datasets' `attribution`, so licence notices cannot fall behind the data.

export const SOURCES = {
  protzen2014: {
    kind: 'work',
    cite: 'Protzen, Jean-Pierre (2014). *Arquitectura y construcción incas en Ollantaytambo* (2nd ed.). Lima: Fondo Editorial PUCP.',
  },
  gasparini1980: {
    kind: 'work',
    cite: 'Gasparini, Graziano; Margolies, Luise (1980). *Inca Architecture*. Translated by Patricia J. Lyon. Bloomington: Indiana University Press.',
  },
  copernicusDem: {
    kind: 'dataset',
    cite: 'Copernicus GLO-30 Digital Elevation Model, tile Copernicus_DSM_COG_10_S14_00_W073_00_DEM.',
    licence: 'Copernicus DEM licence',
    attribution: 'Terrain: Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA.',
  },
  worldcover: {
    kind: 'dataset',
    cite: 'Zanaga, D. et al. (2022). ESA WorldCover 10 m 2021 v200. doi:10.5281/zenodo.7254221.',
    licence: 'CC BY 4.0',
    attribution: 'Land cover: © ESA WorldCover project 2021 (CC BY 4.0).',
  },
  sentinel2: {
    kind: 'dataset',
    cite: 'Copernicus Sentinel-2 Level-2A surface reflectance, tile 18LYL, June–July 2023, via Earth Search (Element 84).',
    licence: 'Copernicus open data licence',
    attribution: 'Contains modified Copernicus Sentinel data (2021, 2023).',
  },
  valer2024: {
    kind: 'work',
    cite: 'Valer Barcena, Erika (2024). *Importancia del recurso hídrico e identificación de canales prehispánicos de Ollantaytambo*. Thesis, Escuela Profesional de Arqueología, Universidad Nacional de San Antonio Abad del Cusco.',
  },
  preetham1999: {
    kind: 'work',
    cite: 'Preetham, A. J.; Shirley, Peter; Smits, Brian (1999). "A practical analytic model for daylight". *Proceedings of SIGGRAPH 99*: 91–100. doi:10.1145/311535.311545.',
  },
  osm: {
    kind: 'dataset',
    cite: 'OpenStreetMap contributors. Streets and waterways of Ollantaytambo, retrieved 2026.',
    licence: 'ODbL 1.0',
    attribution: 'Streets and waterways: © OpenStreetMap contributors (ODbL).',
  },
};

export const attributions = () => Object.values(SOURCES).filter((s) => s.attribution).map((s) => s.attribution);

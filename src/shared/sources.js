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
  cobo1653: {
    kind: 'work',
    cite: 'Cobo, Bernabé (1964 [1653]). *Historia del Nuevo Mundo*, Bk. 14. Biblioteca de Autores Españoles 91–92. Madrid: Atlas. Read through the quotations in Bray (2003).',
  },
  cobo1895: {
    kind: 'work',
    cite: 'Cobo, Bernabé (1890–95 [c. 1653]). *Historia del Nuevo Mundo*, ed. Marcos Jiménez de la Espada, 4 vols. Seville: Sociedad de Bibliófilos Andaluces. Bk. 13 ch. 27 and Bk. 14 chs. 2, 4, 11 (vol. 4).',
  },
  rowe1946: {
    kind: 'work',
    cite: 'Rowe, John H. (1946). "Inca culture at the time of the Spanish conquest". In Steward, J. H. (ed.), *Handbook of South American Indians*, vol. 2, Bureau of American Ethnology Bulletin 143. Washington: Smithsonian Institution, pp. 183–330.',
  },
  bingham1915: {
    kind: 'work',
    cite: 'Bingham, Hiram (1915). "Types of Machu Picchu pottery". *American Anthropologist* 17(2): 257–271.',
  },
  bray2003: {
    kind: 'work',
    cite: 'Bray, Tamara L. (2003). "Imperial pottery, commensal politics, and the Inca state". In Bray, T. L. (ed.), *The Archaeology and Politics of Food and Feasting in Early States and Empires*. New York: Kluwer Academic/Plenum, pp. 93–142.',
  },
  garcilaso1609: {
    kind: 'work',
    cite: 'Garcilaso de la Vega, Inca (1609). *Comentarios reales de los Incas*. Lisbon. Cited from the Emecé edition (Buenos Aires), tomo II.',
  },
  guamanPoma1615: {
    kind: 'dataset',
    cite: 'Guaman Poma de Ayala, Felipe (c. 1615). *El primer nueva corónica y buen gobierno*. Royal Danish Library, GKS 2232 4to; digital edition at https://poma.kb.dk/.',
    licence: 'Public domain (manuscript c. 1615); Royal Danish Library digitisation',
  },
  metCollection: {
    kind: 'dataset',
    cite: 'The Metropolitan Museum of Art, Open Access collection records for Inca objects, via the Met Collection API (collectionapi.metmuseum.org), accessed 2026-12-07.',
    licence: 'CC0 1.0 (Met Open Access)',
    attribution: 'Object data: The Metropolitan Museum of Art, Open Access (CC0).',
  },
  pennMuseum: {
    kind: 'dataset',
    cite: 'Penn Museum (University of Pennsylvania Museum of Archaeology and Anthropology), online collection records of Inca ceramics, objects 31016, 31041, 31972, 62883, 31091, 31099, 31113 and others (collections.penn.museum), accessed 2026-12-07.',
  },
  osm: {
    kind: 'dataset',
    cite: 'OpenStreetMap contributors. Streets and waterways of Ollantaytambo, retrieved 2026.',
    licence: 'ODbL 1.0',
    attribution: 'Streets and waterways: © OpenStreetMap contributors (ODbL).',
  },
};

export const attributions = () => Object.values(SOURCES).filter((s) => s.attribution).map((s) => s.attribution);

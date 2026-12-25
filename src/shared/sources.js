// Works and datasets the model draws on. Parameters cite these by key
// (src/shared/params/), and the overlay's attribution lines are built from the
// datasets' `attribution`, so licence notices cannot fall behind the data.

import { CUSCO_SOURCES } from './params/sites/cusco/sources.js';

export const SOURCES = {
  ...CUSCO_SOURCES,
  protzen2014: {
    kind: 'work',
    cite: 'Protzen, Jean-Pierre (2014). *Arquitectura y construcción incas en Ollantaytambo* (2nd ed.). Lima: Fondo Editorial PUCP.',
  },
  hanzalova2014: {
    kind: 'work',
    cite: 'Hanzalová, K.; Klokočník, J.; Kostelecký, J. (2014). "New knowledge in determining the astronomical orientation of Incas object in Ollantaytambo, Peru". *The International Archives of the Photogrammetry, Remote Sensing and Spatial Information Sciences* XL-5: 273–278. doi:10.5194/isprsarchives-XL-5-273-2014.',
  },
  gasparini1980: {
    kind: 'work',
    cite: 'Gasparini, Graziano; Margolies, Luise (1980). *Inca Architecture*. Translated by Patricia J. Lyon. Bloomington: Indiana University Press.',
  },
  lee1988: {
    kind: 'work',
    cite: 'Lee, Vincent R. (1988). *The Lost Half of Inca Architecture*. Wilson, Wyoming: Sixpac Manco Publications. As relayed by Protzen (2014, ch. 13).',
  },
  doranThesis: {
    kind: 'work',
    cite: 'Doran, B. *The Hydraulic Analysis and Simulation of the Inkamisana at Ollantaytambo, Peru*. MS thesis, University of Virginia (fieldwork 2011–2012). https://libraetd.lib.virginia.edu/public_view/4t64gn39h',
  },
  sollnerThesis: {
    kind: 'work',
    cite: 'Sollner, J. *Paleohydrology of the Incamisana Watershed and Mountain Canal System at Ollantaytambo, Peru*. MS thesis, University of Virginia. https://libraetd.lib.virginia.edu/public_view/9019s265v',
  },
  commonsStevage: {
    kind: 'work',
    cite: 'Stevage (2009). "Ollantaytambo bath of the princess Stevage.jpg", photograph, 12 January 2009. Wikimedia Commons, CC BY-SA 3.0. https://commons.wikimedia.org/wiki/File:Ollantaytambo_bath_of_the_princess_Stevage.jpg',
  },
  moritz2000: {
    kind: 'work',
    cite: 'Moritz, H. (2000). "Geodetic Reference System 1980". *Journal of Geodesy* 74 (1): 128–133. doi:10.1007/s001900050278.',
  },
  cuffeyPaterson2010: {
    kind: 'work',
    cite: 'Cuffey, K. M.; Paterson, W. S. B. (2010). *The Physics of Glaciers*, 4th ed. Amsterdam: Academic Press (Elsevier). ISBN 978-0-12-369461-4. Table 5.2, typical albedo values.',
  },
  rabatel2008: {
    kind: 'work',
    cite: 'Rabatel, A.; Francou, B.; Jomelli, V.; Naveau, P.; Grancher, D. (2008). "A chronology of the Little Ice Age in the tropical Andes of Bolivia (16°S) and its implications for climate reconstruction". *Quaternary Research* 70 (2): 198–212. doi:10.1016/j.yqres.2008.02.012.',
  },
  hirt2010: {
    kind: 'work',
    cite: 'Hirt, C.; Guillaume, S.; Wisbar, A.; Bürki, B.; Sternberg, H. (2010). "Monitoring of the refraction coefficient in the lower atmosphere using a controlled setup of simultaneous reciprocal vertical angle measurements". *Journal of Geophysical Research* 115: D21102. doi:10.1029/2010JD014067.',
  },
  hawker2022: {
    kind: 'work',
    cite: 'Hawker, L.; Uhe, P.; Paulo, L.; Sosa, J.; Savage, J.; Sampson, C.; Neal, J. (2022). "A 30 m global map of elevation with forests and buildings removed". *Environmental Research Letters* 17 (2): 024016. doi:10.1088/1748-9326/ac4d4f.',
  },
  copernicusDem: {
    kind: 'dataset',
    cite: 'Copernicus GLO-30 Digital Elevation Model, tile Copernicus_DSM_COG_10_S14_00_W073_00_DEM.',
    licence: 'Copernicus DEM licence',
    attribution: 'Terrain: Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA.',
  },
  naturalEarth: {
    kind: 'dataset',
    cite: 'Natural Earth. Cross Blended Hypso with Shaded Relief and Water, 1:50m (HYP_50M_SR_W), version 2.0. https://www.naturalearthdata.com/',
    licence: 'public domain',
    attribution: 'Map relief: Natural Earth (public domain).',
  },
  hyslop1984: {
    kind: 'work',
    cite: 'Hyslop, John (1984). *The Inka Road System*. New York: Academic Press. Map of the network (fig. 1.2), as reproduced in later surveys.',
  },
  wikipediaCoords: {
    kind: 'work',
    cite: 'Coordinates of sites and towns from the English Wikipedia articles of each place, retrieved 10 December 2026 through the Wikimedia REST API (page summaries).',
  },
  worldcover: {
    kind: 'dataset',
    cite: 'Zanaga, D. et al. (2022). ESA WorldCover 10 m 2021 v200. doi:10.5281/zenodo.7254221.',
    licence: 'CC BY 4.0',
    attribution: 'Land cover: © ESA WorldCover project 2021 (CC BY 4.0).',
  },
  carlotto2007: {
    kind: 'work',
    cite: 'Carlotto, V., Cárdenas, J. and Fidel, L. (2007). La geología en la conservación de Machupicchu. Boletín, Serie I: Patrimonio y Geoturismo 1. Lima: INGEMMET.',
  },
  holmgren1994: {
    kind: 'work',
    cite: 'Holmgren, P. (1994). Multiple flow direction algorithms for runoff modelling in grid based elevation models: an empirical evaluation. Hydrological Processes 8 (4): 327-334.',
    url: 'https://doi.org/10.1002/hyp.3360080405',
  },
  sentinel2: {
    kind: 'dataset',
    cite: 'Copernicus Sentinel-2 Level-2A surface reflectance, tile 18LYL, June–July 2023 (six scenes per site), via Earth Search (Element 84).',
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
  sarmiento1572: {
    kind: 'work',
    cite: 'Sarmiento de Gamboa, Pedro (1907 [1572]). *History of the Incas*, trans. and ed. Clements R. Markham. Hakluyt Society, 2nd series 22. London. (Spanish text: *Historia índica*.)',
  },
  polo1571: {
    kind: 'work',
    cite: 'Polo de Ondegardo, Juan (1873 [1571]). Report on the lineage of the Incas and their conquests, tribute and harvests. In Markham, C. R. (ed. and trans.), *Narratives of the Rites and Laws of the Yncas*. London: Hakluyt Society.',
  },
  molina1575: {
    kind: 'work',
    cite: 'Molina, Cristóbal de (1873 [c. 1575]). *An Account of the Fables and Rites of the Yncas*. In Markham, C. R. (ed. and trans.), *Narratives of the Rites and Laws of the Yncas*. London: Hakluyt Society.',
  },
  gasparini1977es: {
    kind: 'work',
    cite: 'Gasparini, Graziano; Margolies, Luise (1977). *Arquitectura inka*. Caracas: Universidad Central de Venezuela, Facultad de Arquitectura y Urbanismo.',
  },
  rowe1946: {
    kind: 'work',
    cite: 'Rowe, John H. (1946). "Inca culture at the time of the Spanish conquest". In Steward, J. H. (ed.), *Handbook of South American Indians*, vol. 2, Bureau of American Ethnology Bulletin 143. Washington: Smithsonian Institution, pp. 183–330.',
  },
  bingham1913: {
    kind: 'work',
    cite: 'Bingham, Hiram (1913). "In the Wonderland of Peru". *National Geographic Magazine* 24 (4): 387–573.',
  },
  bingham1915: {
    kind: 'work',
    cite: 'Bingham, Hiram (1915). "Types of Machu Picchu pottery". *American Anthropologist* 17(2): 257–271.',
  },
  bingham1922: {
    kind: 'work',
    cite: 'Bingham, Hiram (1922). *Inca Land: Explorations in the Highlands of Peru*. Boston and New York: Houghton Mifflin, ch. XVII. Project Gutenberg eBook #10772. https://www.gutenberg.org/ebooks/10772',
  },
  bray2003: {
    kind: 'work',
    cite: 'Bray, Tamara L. (2003). "Imperial pottery, commensal politics, and the Inca state". In Bray, T. L. (ed.), *The Archaeology and Politics of Food and Feasting in Early States and Empires*. New York: Kluwer Academic/Plenum, pp. 93–142.',
  },
  wright1999: {
    kind: 'work',
    cite: 'Wright, Kenneth R.; Valencia Zegarra, Alfredo; Lorah, William L. (1999). Ancient Machu Picchu Drainage Engineering. *Journal of Irrigation and Drainage Engineering* (ASCE). As quoted at waterhistory.org; volume and pages not checked.',
  },
  wright2021: {
    kind: 'work',
    cite: 'Wright, Kenneth R. (2021). The Masterful Water Engineers of Machu Picchu. *Water* 13(21), 3049. https://doi.org/10.3390/w13213049',
  },
  sancho1534: {
    kind: 'work',
    cite: 'Sancho de la Hoz, Pedro (1534). *Relación para S. M. de lo sucedido en la conquista y pacificación de estas provincias de la Nueva Castilla*. Madrid 1962, pp. 89–91; quoted from Mar and Beltrán-Caballero 2014.',
  },
  squier1877: {
    kind: 'work',
    cite: 'Squier, E. George (1877). *Peru: Incidents of Travel and Exploration in the Land of the Incas*. New York: Harper & Brothers. Pp. 392–395, the Sondor-huasi at Azángaro, with Garcilaso and Cieza on Inca roofs; pp. 505–508, the bridge of Ollantaytambo and the road down the left bank; p. 545, the bridge over the Apurímac.',
  },
  commonsThatch2014: {
    kind: 'work',
    cite: 'RG72 (2014). Photographs on Wikimedia Commons, CC BY-SA 4.0: "Domo kun fragmittegmento en Maĉupikĉuo.jpg" (6 Aug 2014, a reconstructed thatched roof at Machu Picchu) and "Nacia Arkeologia Parko Ollantaytambo 23.jpg" (7 Aug 2014, an aged thatched roof in the Ollantaytambo park). Used as visual reference only.',
  },
  abate2026: {
    kind: 'dataset',
    cite: 'Abate, Nicodemo (2026). *NCN OPUS 24 project, no. 577798. The Origins of the Inca Capital: LiDAR derivates*. Zenodo, doi:10.5281/zenodo.18920925. CC BY 4.0. Elevation model of Saqsaywaman at 16 cm; trees, houses and shelters taken out for the model.',
    licence: 'CC BY 4.0',
    attribution: 'Elevation of Saqsaywaman: N. Abate, NCN OPUS 24 project no. 577798, CC BY 4.0 (doi:10.5281/zenodo.18920925), modified',
  },
  marBeltran2014: {
    kind: 'work',
    cite: 'Mar, Ricardo and J. Alejandro Beltrán-Caballero (2014). El conjunto arquitectónico de Saqsaywaman (Cusco, Perú): una aproximación a su arquitectura. *Revista Española de Antropología Americana* 44(1), 9–38, doi:10.5209/rev_REAA.2014.v44.n1.47633.',
  },
  markham1912: {
    kind: 'work',
    cite: 'Markham, Clements R. (1912). *The Incas of Peru*. London: Smith, Elder & Co. Ch. XVIII, the terraces and the palace of Colcampata. https://en.wikisource.org/wiki/The_Incas_of_Peru/Chapter_18',
  },
  commonsColcampata: {
    kind: 'work',
    cite: 'Photographs "Qolqampata 01" to "04" and "N° 346. Cúzco. Palacio de Manco Cápac", Wikimedia Commons, https://commons.wikimedia.org/wiki/Category:Colcampata. Used as visual reference only.',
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
  verano2003: {
    kind: 'work',
    cite: 'Verano, John W. (2003). "Human skeletal remains from Machu Picchu: a reexamination of the Yale Peabody Museum\'s collections". In Burger, R. L.; Salazar, L. C. (eds.), *The 1912 Yale Peruvian Scientific Expedition Collections from Machu Picchu: Human and Animal Remains*. Yale University Publications in Anthropology 85, pp. 65–117. Read in the Spanish reprint (Ministerio de Cultura, 2020).',
  },
  tituCusi1570: {
    kind: 'work',
    cite: 'Titu Cusi Yupanqui (1916 [1570]). *Relación de la conquista del Perú y hechos del Inca Manco II* [the *Instrucción* to Lope García de Castro], ed. H. H. Urteaga. Colección de libros y documentos referentes a la historia del Perú 2. Lima: Sanmartí.',
  },
  relacionSitio1879: {
    kind: 'work',
    cite: 'Anonymous (1879 [1535–39]). "Relación del sitio del Cuzco y principio de las guerras civiles del Perú". In *Varias relaciones del Perú y Chile*, Colección de libros españoles raros ó curiosos 13. Madrid: Ginesta, pp. 1–195.',
  },
  pizarro1571: {
    kind: 'work',
    cite: 'Pizarro, Pedro (1986 [1571]). *Relación del descubrimiento y conquista de los reinos del Perú*, ed. G. Lohmann Villena. Lima: Pontificia Universidad Católica del Perú, Fondo Editorial.',
  },
  cano2012: {
    kind: 'work',
    cite: 'Cano Z., L.; Rosadio A., R.; Maturrano H., L.; Dávalos R., R.; Wheeler, J. C. (2012). "Caracterización fenotípica y análisis de ADN mitocondrial de llamas de Marcapomacocha, Perú". *Revista de Investigaciones Veterinarias del Perú* 23(3): 388–398.',
  },
  condor2022: {
    kind: 'work',
    cite: 'Condor, J. R.; Paucar, Y.; Paucar, R. (2022). "Caracterización morfológica, parámetros productivos y características textiles en llamas (*Lama glama*) K\'ara en Huancavelica". *Revista de Investigaciones Agropecuaria Science and Biotechnology* 2(3): 21–31. doi:10.25127/riagrop.20223.846.',
  },
  butkiewicz2023: {
    kind: 'work',
    cite: 'Butkiewicz, A. F.; Kaźmierczak, P.; Frąckowiak, H.; Zdun, M. (2023). "Preliminary biometric characteristics of Huacaya alpacas". *Animal Science and Genetics* 19(2): 59–71. doi:10.5604/01.3001.0053.7570.',
  },
  rofes2000: {
    kind: 'work',
    cite: 'Rofes, Juan (2000). "El sacrificio de cuyes en El Yaral, comunidad prehispánica del extremo sur peruano". *Bulletin de l\'Institut français d\'études andines* 29(1).',
  },
  pennMuseum: {
    kind: 'dataset',
    cite: 'Penn Museum (University of Pennsylvania Museum of Archaeology and Anthropology), online collection records of Inca ceramics, objects 31016, 31041, 31972, 62883, 31091, 31099, 31113 and others (collections.penn.museum), accessed 2026-12-07.',
  },
  arriaga1621: {
    kind: 'work',
    cite: 'Arriaga, Pablo José de (1621). *Extirpación de la idolatría del Pirú*. Lima: Gerónymo de Contreras.',
  },
  betanzos1551: {
    kind: 'work',
    cite: 'Betanzos, Juan de (1987 [1551]). *Suma y narración de los Incas*, ed. M. del C. Martín Rubio. Madrid: Atlas.',
  },
  cane2011: {
    kind: 'work',
    cite: 'Cane, Rebecca M. (2011). *Changing Xauxa Foodways: A Paleoethnobotanical Study of Domestic Structures in the Mantaro Valley, Peru, Before and After the Inka Conquest*. PhD dissertation, University of California, Berkeley. https://escholarship.org/uc/item/44t6h1qd',
  },
  cornejo2022: {
    kind: 'work',
    cite: 'Cornejo Sueros, L. P. and Umeres Macutela, J. N. (2022). Thesis on Jatun Poques and Juchuy Poques, Universidad Nacional de San Antonio Abad del Cusco. https://repositorio.unsaac.edu.pe/bitstream/handle/20.500.12918/6867/253T20220347_TC.pdf (quoting Niles 1980 and Kendall on Pumamarka).',
  },
  pumamarkaPhotos: {
    kind: 'work',
    cite: 'Justortitri, photographs of Pumamarka, Flickr 13386432613 and 13386318185 (CC BY-NC-SA 2.0); looked at, not reproduced.',
  },
  garciaLuna2020: {
    kind: 'work',
    cite: 'García Luna, and Romoacca Carlos (2020). Thesis on the Inca villages of Chimaraqay and Raqaraqayniyoq, San Jerónimo, Cusco. Universidad Nacional de San Antonio Abad del Cusco, pp. 66–134. https://repositorio.unsaac.edu.pe/handle/20.500.12918/5664',
  },
  heffernan1989: {
    kind: 'work',
    cite: 'Heffernan, Kenneth J. (1989). *Limatambo in Late Prehistory: Landscape Archaeology and Documentary Images of Inca Presence in the Periphery of Cusco*. PhD thesis, Australian National University. https://openresearch-repository.anu.edu.au/items/81e5e221-8544-4219-bc29-98faa3fd6dc8',
  },
  bauerCovey2002: {
    kind: 'work',
    cite: 'Bauer, Brian S.; Covey, R. Alan (2002). "Processes of State Formation in the Inca Heartland (Cuzco, Peru)". *American Anthropologist* 104 (3): 846–864.',
  },
  covey2025: {
    kind: 'work',
    cite: 'Covey, R. Alan, et al. (2025). *Antiquity* (settlement surveys of the Cusco region). https://doi.org/10.15184/aqy.2024.236',
  },
  minceturQotakalli: {
    kind: 'work',
    cite: 'Ministerio de Comercio Exterior y Turismo, Peru. Inventario Nacional de Recursos Turísticos, ficha 12766: Qotakalli.',
  },
  arnoldGonzales2025: {
    kind: 'work',
    cite: 'Arnold and Gonzales Corrales (2025), on the excavations at Qhataqasapatallaqta, Cusco (known here from summaries only).',
  },
  hunter2021: {
    kind: 'work',
    cite: 'Hunter, Raymond Alexander Cameron (2021). *Colonial Agrarianism: A Historical Archaeology of Land and Labor in Cusco, Peru*. PhD dissertation, University of Chicago. https://knowledge.uchicago.edu/records/7gps5-yp552',
  },
  huQuave2020: {
    kind: 'work',
    cite: 'Hu, Di; Quave, Kylie E. (2020). "Prosperity and prestige: archaeological realities of unfree laborers under Inka imperialism". *Journal of Anthropological Archaeology* 59: 101201.',
  },
  morris2013: {
    kind: 'work',
    cite: 'Morris, Craig (2013). *El palacio, la plaza y la fiesta en el Imperio inca*. Lima: Instituto de Estudios Peruanos / Fondo Editorial PUCP (Colección Estudios Andinos). Reprints his Huánuco Pampa papers.',
  },
  burger2020: {
    kind: 'work',
    cite: 'Burger, Richard L. (2020). "Nuevos alcances científicos sobre la vida diaria en Machu Picchu". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 77–106.',
  },
  cieza1553: {
    kind: 'work',
    cite: 'Cieza de León, Pedro (1553). *Crónica del Perú, Primera parte*. Madrid: Calpe, 1922 (archive.org lacrnicadelper00ciez).',
  },
  vargasFaulbaum2019: {
    kind: 'work',
    cite: 'Vargas Faulbaum, Felipe (2019). "Chicha de jora: cauim de milho germinado nos Andes". *Equatorial* (UFRN, Natal) 6(11). https://periodicos.ufrn.br/equatorial/article/view/16400 (modern Cusco ethnography, comparison only).',
  },
  sillar2000: {
    kind: 'work',
    cite: 'Sillar, Bill (2000). "Dung by preference: the choice of fuel as an example of how Andean pottery production is embedded within wider technical, social, and economic practices". *Archaeometry* 42(1): 43–60.',
  },
  floraWiki: {
    kind: 'work',
    cite: 'Wikipedia, articles "Salix humboldtiana", "Alnus acuminata", "Schinus molle", "Buddleja coriacea", "Escallonia resinosa" and "Polylepis", accessed 2026-12-07 (heights, crown and habit).',
  },
  piaishm2: {
    kind: 'work',
    cite: 'Astete, Fernando; Bastante, José M. (eds.) (2020). *Machupicchu. Investigaciones interdisciplinarias*, vol. II. Lima: Ministerio de Cultura (the bridges of the Santuario by railway kilometre).',
  },
  astete2020: {
    kind: 'work',
    cite: 'Astete Victoria, José Fernando (2020). "Llaqta de Machupicchu: sacralidad y proceso constructivo". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 313–325. https://www.machupicchu.gob.pe/documents/2020/12_diciembre/MACHUPICCHU-INVESTIGACIONES-INTERDISCIPLINARIAS-TOMO-I.pdf',
  },
  wrightValencia2000: {
    kind: 'work',
    cite: 'Wright, Kenneth R.; Valencia Zegarra, Alfredo (2000). *Machu Picchu: A Civil Engineering Marvel*. Reston: ASCE Press. Chapters 2 and 5 in the Spanish edition (UNI, 2006), reprinted in Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I (Lima: Ministerio de Cultura, 2020), pp. 335–352.',
  },
  bastante2020: {
    kind: 'work',
    cite: 'Bastante, José M.; Astete, Fernando; Fernández, Alicia; Usca, Alex I. (2020). "Estado de la cuestión: historia y arqueología de la llaqta de Machupicchu". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura. The PIAISHM plans of the llaqta by sector and zone (DDC-Cusco, 2018) are its Figs. 63–71, pp. 222–230.',
  },
  puelles2020: {
    kind: 'work',
    cite: 'Puelles Escalante, Jesús (2020). "Ingeniería inka de Machupijchu". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 409–455.',
  },
  ziolkowski2020: {
    kind: 'work',
    cite: 'Ziółkowski, Mariusz; Kościuk, Jacek (2020). "The Torreón of Machu Picchu: an astronomical observatory?". *Teka Komisji Urbanistyki i Architektury* 48. https://ph.pollub.pl/index.php/teka/article/view/2451',
  },
  gibaja2020: {
    kind: 'work',
    cite: 'Gibaja Oviedo, Arminda M. (2020). Chapter on the plasters and paints of the llaqta. In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 329–330 read (conjunto 14 room 17, conjuntos 23 and 36).',
  },
  reinhard2020: {
    kind: 'work',
    cite: 'Reinhard, Johan (2020). "Machu Picchu: el centro sagrado". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 289–311 (from Reinhard 1991, *Machu Picchu: The Sacred Center*).',
  },
  outworks2020: {
    kind: 'work',
    cite: 'Astete, Fernando; Bastante, José M. (eds.) (2020). *Machupicchu. Investigaciones interdisciplinarias*, vol. II. Lima: Ministerio de Cultura (sector list of the 2017 season, p. 238; the road and its posts, pp. 164 and 261); and openly licensed photographs of Intipunku and the Inca Bridge by Mx. Granger (CC0), Steve Fung (CC BY-SA 4.0), bobistraveling, Pavel Špindler (CC BY 3.0), MacJewell, beggs, kanjiroushi, pellaea (CC BY 2.0) and Bruno Girin (CC BY-SA 2.0).',
  },
  bastanteFernandez2020: {
    kind: 'work',
    cite: 'Bastante, José M.; Fernández Flórez, Alicia (2020). "Avances de las investigaciones interdisciplinarias en Machupicchu". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 269–288.',
  },
  osmWikiRetainingWall: {
    kind: 'work',
    cite: 'OpenStreetMap Wiki, "Tag:barrier=retaining_wall", read 2026-12-10: "Lower side is right (direction of OSM way)". https://wiki.openstreetmap.org/wiki/Tag:barrier%3Dretaining_wall',
  },
  osm: {
    kind: 'dataset',
    cite: 'OpenStreetMap contributors. Streets and waterways of Ollantaytambo and Cusco; waterways, ruins, retaining walls, stairs and the site outline of Machu Picchu; the Inca Trail (route relation 15703494), the Inca bridge road and the Huayna Picchu stair; retrieved 2026.',
    licence: 'ODbL 1.0',
    attribution: 'Streets, waterways, walls, stairs and the Inca Trail: © OpenStreetMap contributors (ODbL).',
  },
  cast2005: {
    kind: 'dataset',
    cite: 'Center for Advanced Spatial Technologies (University of Arkansas) and Cotsen Institute of Archaeology (UCLA), with the Instituto Nacional de Cultura (2005). Machu Picchu 2005: Optech ILRIS-3D terrestrial laser scans of the llaqta from six scan locations (5–8 July 2005), registered in PolyWorks IMAlign V10 by point pairs and a global registration (error 0.016 m) into one gridded cloud of 78,937,589 points, MP2005_GR.txt, with the single scans (E57), their matrices and a scan plan. tDAR doi:10.6067/XCV8H70GPJ ("Machu_Picchu_2005.zip"). The copy of the PolyWorks project served at https://gmv.cast.uark.edu/scanning-2/data/machu-picchu-3d-data/ since October 2024 is corrupted; the tDAR package is intact. Levels measured from it: data/sites/machu-picchu/levels/ (tools/cast).',
    licence: 'CC BY-NC 3.0',
    attribution: 'Laser scans of Machu Picchu (2005, 2009): Instituto Nacional de Cultura, Center for Advanced Spatial Technologies (University of Arkansas) and Cotsen Institute of Archaeology (UCLA), CC BY-NC 3.0.',
  },
  cast2009: {
    kind: 'dataset',
    cite: 'Center for Advanced Spatial Technologies (University of Arkansas) and Cotsen Institute of Archaeology (UCLA), with the Instituto Nacional de Cultura (2009). Machu Picchu: Optech ILRIS-3D scans as OBJ meshes at 50 % resolution of the Principal Temple, Intiwatana, Temple of the Sun (collected 2009), Temple of the Condor, Water Mirrors Room and Knob Room (year not stated). https://gmv.cast.uark.edu/scanning-2/data/machu-picchu-3d-data/. Placed in the 2005 cloud and used with it: data/sites/machu-picchu/levels/ (tools/cast). Credited in the overlay with cast2005.',
    licence: 'CC BY-NC 3.0',
  },
  fejos1944: {
    kind: 'work',
    cite: 'Fejos, Paul (1944). *Archeological Explorations in the Cordillera Vilcabamba, Southeastern Peru*. Viking Fund Publications in Anthropology 3. New York: The Viking Fund. The roads of the Machu Picchu estate, pp. 54–57.',
  },
  commonsMasonry: {
    cite: 'Openly licensed photographs of the masonry of Machu Picchu on Wikimedia Commons (research/machu-picchu/2026-12-16-photo-sources.md, ids UT2, ET2, GH2, SR3, IH2, TS1, TW2, MG1–MG3): terraces (bobistraveling, 2014, CC BY 2.0), Guardhouse and its terraces (RG72, 2014, CC BY-SA 4.0), Intihuatana hill (pululante, 2013, CC BY 2.0), Torreón and Royal Residence (Laslovarga, 2017, CC BY-SA 4.0), main gate (Codas, 2025, CC BY-SA 4.0; McKay Savage, 2012, CC BY 2.0). Looked at, not reproduced: the stone maps are drawn by the project\'s own code. Sizes were read by eye against people in the pictures, and the photographs show the restored ruin.',
  },
  commonsSacredPlaza: {
    kind: 'work',
    cite: 'Láscar, Jorge (2009). "The Principal Temple", photograph, 6 January 2009, https://commons.wikimedia.org/wiki/File:Lascar_The_Principal_Temple_(4548107947).jpg; Savage, McKay (2012). "Peru - Machu Picchu 023 - broken wall in the sacred square", photograph, 28 May 2012, https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_023_-_broken_wall_in_the_sacred_square_(7367110798).jpg. Wikimedia Commons, both CC BY 2.0 (photo views PT1 and PT2, tools/review/views/machu-picchu-photos.json).',
  },
  usgsSplib07: {
    kind: 'dataset',
    cite: 'Kokaly, R. F.; Clark, R. N.; Swayze, G. A.; et al. (2017). *USGS Spectral Library Version 7*. U.S. Geological Survey Data Series 1035. doi:10.3133/ds1035. Spectra convolved to the ASD spectrometer (ASCIIdata_splib07b_cvASD) and the Sentinel-2 MSI spectral response functions (ASCIIdata_splib07b_rsSentinel2), https://www.sciencebase.gov/catalog/item/586e8c88e4b0f5ce109fccae. Used for the true colour of the Sentinel-2 albedos (tools/review/s2-srgb.mjs).',
    licence: 'Public domain (U.S. Government work)',
  },
  ecostress2019: {
    kind: 'dataset',
    cite: 'Meerdink, S. K.; Hook, S. J.; Roberts, D. A.; Abbott, E. A. (2019). "The ECOSTRESS spectral library version 1.0". *Remote Sensing of Environment* 230: 111196. doi:10.1016/j.rse.2019.05.015; with Baldridge, A. M.; et al. (2009), "The ASTER spectral library version 2.0", *Remote Sensing of Environment* 113: 711–715. The JHU soil spectra (USDA soil samples) and granites, https://speclib.jpl.nasa.gov/.',
  },
  quispecusi2025: {
    kind: 'work',
    cite: 'Quispecusi, chapter 11 in Dirección Desconcentrada de Cultura Cusco (2025). *Qhapaq Ñan Cusco: Avances de investigación*. Cusco: Ministerio de Cultura (excavated sections of the Vitkus to Machupicchu road).',
  },
};

export const attributions = () => Object.values(SOURCES).filter((s) => s.attribution).map((s) => s.attribution);

// The air the viewer draws the sky and the haze through (tools/sky/air.py,
// src/sky/). Imported by path and not from ./index.js: the bakes light the
// ground with SKY (./sky.js) and must not see these.
import { p } from './schema.js';

export const AIR = {
  title: 'Air',
  eye: p('Height at which the sky is worked out', 2600, 'm', 'choice', null,
    'Between Machu Picchu\'s Main Plaza (2,430 m) and Ollantaytambo (2,850 m).'),
  aod: p('Optical depth of the aerosol at 550 nm, above the valley floors', 0.08, '', 'inferred', 'huancayoAod',
    'The mean at Huancayo (3,313 m, central Andes) is about 0.10 with a peak in September from Amazonian burning; late May comes before the burning season. No record for Cusco was found (SL12). At Machu Picchu\'s height it gives a visual range of 80 km, the haze\'s own figure; the air thins with height, so that at 3,000 m the range is 110 km and at 5,000 m some 300 km.'),
  angstrom: p('Ångström exponent of the aerosol', 1.4, '', 'choice', null, 'Continental background aerosol of small particles.'),
  aerosolAlbedo: p('Single-scattering albedo of the aerosol', 0.94, '', 'choice', null, 'Little soot: hearths and no smoke from the plains in May.'),
  aerosolAsymmetry: p('Asymmetry of the aerosol\'s scattering', 0.68, '', 'choice', null, 'Henyey and Greenstein\'s function; usual for continental aerosol at 550 nm.'),
  aerosolBase: p('Height below which the aerosol is even', 2000, 'm', 'choice', null, 'The floor of the Urubamba gorge below Machu Picchu.'),
  aerosolDepth: p('Height over which the aerosol thins to a third', 1500, 'm', 'choice', null, 'The mixing layer over mountain valleys.'),
  ozone: p('Ozone column', 250, 'DU', 'sourced', 'ziemke2011', 'The tropical column, about the same all year.'),
  ground: p('Reflectance of the land as the sky sees it', 0.12, '', 'inferred', 'copernicusS2', 'The broadband reflectance of this country\'s grass and scrub in the model\'s Sentinel-2 composite, 0.10 to 0.16.'),
};

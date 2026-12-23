// The clouds and the mist of the morning (tools/sky/clouds.py, src/sky/).
// Imported by path and not from ./index.js: no bake reads them.
import { p } from './schema.js';

export const CLOUDS = {
  title: 'Clouds and mist',
  coverHigh: p('Cloud over high ground (above 3,500 m) on the wet side of the range', 0.3, '', 'inferred', 'sentinel2Scl',
    '120 Sentinel-2 scenes of 15 May to 15 June, 2017–2026, taken near 10:05 local solar time. Within 8 km of Machu Picchu a median 17 % of the ground lay under cloud; in scenes with 2 to 35 % of cloud, 2 % of the gorge floor, 28 % at 3,000–3,500 m and 36 % above. The model shows such a morning, less full an hour earlier.'),
  coverDry: p('Cloud over high ground on the dry side, round Ollantaytambo', 0.1, '', 'inferred', 'sentinel2Scl',
    'Within 8 km of Ollantaytambo the median scene had 3 % of cloud; in scenes with 2 to 35 %, 6 % over the valley floor and 23 to 27 % above 4,000 m.'),
  baseWet: p('Height of the clouds\' base on the forested side', 3350, 'm', 'inferred', 'sentinel2Scl',
    'Between the ground under 3,000 m, seldom covered, and the ridges above 3,000–3,500 m, often covered. Air at 14 °C and 70 % relative humidity at 2,430 m condenses some 700 m higher.'),
  baseDry: p('Height of the clouds\' base over the dry valleys and the plateau', 4700, 'm', 'inferred', 'sentinel2Scl', 'Cover grows above 4,000–4,500 m round Ollantaytambo.'),
  extinction: p('Extinction in the clouds', 0.03, '1/m', 'choice', null, 'Small cumulus: 0.3 g/m³ of water in drops of 10 to 15 µm.'),
  asymmetry: p('Asymmetry of scattering by drops', 0.85, '', 'choice', null, 'The usual figure for water clouds in visible light.'),
  mistTop: p('Top of the mist above the river in the gorge', 150, 'm', 'choice', null,
    'Machu Picchu stands 430 m above the river. In 28 % of the Sentinel-2 scenes cloud lay over part of the gorge floor near the city and in 24 % over most of it, an hour after the model\'s moment; the mist is drawn on the part, where the sun has not come down to it.'),
  mistExtinction: p('Extinction in the mist', 0.018, '1/m', 'choice', null, 'Thin fog breaking up: a visual range of some 200 m within it.'),
  cirrus: p('High cloud', 0, '', 'inferred', 'sentinel2Scl', 'The scenes\' cirrus class covers 0 to 2 % of the ground at this season; none is drawn.'),
};

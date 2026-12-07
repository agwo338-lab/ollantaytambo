// The Inca town: street grid, kancha buildings, the plaza halls, surfaces.
import { p } from './schema.js';

export const TOWN = {
  title: 'Town',
  streetWidth: p('Street width', 1.8, 'm', 'sourced', 'protzen2014', 'Measurement by Gibaja, reported by Protzen.'),
  roofPitch: p('Roof pitch', 57.5, '°', 'sourced', 'protzen2014',
    'Protzen gives 55–58° as the approximate pitch of gables in the kancha (ch. 2, on K7W) and 60 ± 3° for standing gables in general (ch. 13, "Los techos", Fig. 13.14); 57.5° lies in both ranges. His Manyaraki hall figures (ridge about 10 m over an 11.10 m span) imply about 61°.'),
  perimeter: {
    thickness: p('Compound wall thickness', 1.0, 'm', 'sourced', 'protzen2014',
      'Protzen gives 95–100 cm for the kancha perimeter walls in the south of the town (ch. 12).'),
    height: p('Compound wall height', 3.0, 'm', 'choice'),
  },
  party: p('Party wall thickness', 1.0, 'm', 'inferred', 'protzen2014', 'Taken as equal to the compound walls.'),
  inner: p('Building front and end wall thickness', 0.8, 'm', 'sourced', 'protzen2014',
    'Mortared fieldstone walls are 65–90 cm thick, most about 80 cm; walls carrying an upper floor 1 m or more (Protzen ch. 12).'),
  foundation: p('Foundation trench depth', 0.4, 'm', 'sourced', 'protzen2014',
    'Trenches of 30–50 cm on unstable ground, the footing 8–15 cm wider than the wall on each face; on bedrock, a level seat cut in the rock (Protzen ch. 13).'),
  court: p('Open corner between buildings', 1.5, 'm', 'choice'),
  eave: p('Eave height, single-storey buildings', 3.0, 'm', 'choice'),
  eaveC: p('Eave height, two-storey house C', 4.6, 'm', 'choice'),
  spanA: p('Clear span, hall A', 4.0, 'm', 'choice'),
  spanB: p('Clear span, houses B and D', 5.0, 'm', 'choice'),
  spanC: p('Clear span per side, house C', 4.0, 'm', 'choice'),
  maxLength: p('Greatest building length in a kancha', 16, 'm', 'choice'),
  gate: {
    width: p('Gate width at the threshold', 1.6, 'm', 'choice'),
    topWidth: p('Gate width under the lintel', 1.35, 'm', 'choice'),
    height: p('Gate height', 2.6, 'm', 'choice'),
  },
  door: {
    width: p('Doorway width at the threshold', 1.0, 'm', 'choice'),
    topWidth: p('Doorway width under the lintel', 0.8, 'm', 'choice'),
    height: p('Doorway height', 2.1, 'm', 'choice', null,
      'Gasparini and Margolies give 2.70 m; Protzen describes doors as not much taller than modern ones.'),
  },
  hall: {
    span: p('Great hall span', 7.55, 'm', 'sourced', 'protzen2014', 'Hall of block 15.'),
    length: p('Great hall inner length', 37, 'm', 'inferred', 'protzen2014', 'From the reported floor area of 280 m² and span.'),
    doors: p('Great hall doorways', 7, '', 'sourced', 'protzen2014'),
    eave: p('Great hall eave height', 4.5, 'm', 'choice'),
    setback: p('Great hall setback from the street', 2.0, 'm', 'choice'),
  },
  albedo: {
    plaster: p('Plaster albedo (ochre, red, pale ochre)', [[0.22, 0.14, 0.06], [0.21, 0.09, 0.06], [0.24, 0.17, 0.09]], 'linear RGB', 'choice',
      null, 'Hues after pigments reported on Inca walls; reflectance scaled to the measured ground.'),
    thatch: p('Thatch albedo', [0.19, 0.15, 0.08], 'linear RGB', 'choice'),
    earth: p('Trodden earth albedo', [0.135, 0.10, 0.07], 'linear RGB', 'measured', 'sentinel2', 'Bare soil of the valley floor.'),
    plazaEarth: p('Plaza earth albedo', [0.16, 0.125, 0.09], 'linear RGB', 'choice'),
  },
};

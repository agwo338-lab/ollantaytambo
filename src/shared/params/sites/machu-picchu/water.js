// Machu Picchu's water: the spring's canal, the sixteen fountains, the drains
// (tools/bake/parts/llaqta-water.mjs; places in data/sites/machu-picchu/water.json;
// research/machu-picchu/2026-12-12-water-system.md and 2026-12-22-water-positions.md).
// Imported by path, not through ../../index.js, so that the other sites'
// bakes do not read it (tools/bake/cache.mjs).
import { p } from '../../schema.js';

export const MP_WATER = {
  title: 'Water: Machu Picchu',
  canal: {
    length: p('Canal: length from the spring to fountain 1', 749, 'm', 'sourced', 'wright2021'),
    section: p('Canal: width and depth of the channel', [0.13, 0.12], 'm', 'sourced', 'wright2021', 'Mean section, 13 × 12 cm, of cut stones.'),
    falls: p('Canal above the terraces: length and fall of each reach, going up', [[300, 0.01], [180, 0.025], [93, 0.048]], '(m, m/m)', 'inferred', 'wrightValencia2000',
      'About 1 % beside the terraces and 2.5–4.8 % on the steep run; the lengths of the reaches are not published and are set so that the spring stands 18 m above fountain 1.'),
    spring: p('Spring: height above the first fountain', 18, 'm', 'sourced', 'wrightValencia2000',
      'About 2,458 m in the published levels. The scan\'s heights at the fountains stand 4–5 m above them, so the spring here is at about 2,460 m.'),
    terrace: p('Canal terrace: width of its level top', 1.6, 'm', 'inferred', 'wright2021', 'A narrow terrace; the platform at the spring is 1.5–2 m wide.'),
    wallMax: p('Canal terrace: greatest height of its wall', 4, 'm', 'sourced', 'wright2021', 'Up to 4 m; Burger gives 1.8–5.5 m.'),
    water: p('Water in the canal: depth', 0.022, 'm', 'inferred', 'wright2021', 'Manning\'s formula for the May flow in the 13 cm channel at 1–2.4 %: 2–3.5 cm.'),
    flow: p('Flow of the spring in May', 95, 'L/min', 'measured', 'wright2021', 'Fig. 6; between 23 (September) and 125 L/min (February).'),
    kerb: p('Canal: edging stones, length, width and height over the ground', [0.3, 0.8, 0.14, 0.26, 0.03, 0.08], 'm', 'inferred', 'wright2021', 'Rough stones both sides of the channel in the photographs; least and greatest of each.'),
  },
  spring: {
    wall: p('Spring works: height of the permeable collection wall', 1.4, 'm', 'sourced', 'wright2021', 'Fig. 4.'),
    length: p('Spring works: length of the collection wall', 14.6, 'm', 'choice', null, '48 ft in a popular account (Omrania); not in the published papers read.'),
    trench: p('Spring works: width of the trench at its foot', 0.8, 'm', 'sourced', 'wright2021', 'Fig. 4: paved with slabs.'),
    outer: p('Spring works: height of the outer wall over the trench', 0.6, 'm', 'sourced', 'wright2021', 'Fig. 4.'),
    platform: p('Spring works: width of the access platform behind the outer wall', 1.6, 'm', 'sourced', 'wright2021', 'Fig. 4: 1.5–2 m.'),
  },
  fountain: {
    jet: p('Fountains: width of the jet at the lip', 0.075, 'm', 'inferred', 'fernandez2020', 'A cut lip that throws the water clear; the narrow notch of the photographs.'),
    throw: p('Fountains: distance of the jet\'s foot from the wall', 0.2, 'm', 'choice', null, 'About the middle of the basin; the initial speed follows from the drop.'),
    basin: p('Fountains: basin, width, length and depth', [0.46, 0.4, 0.13], 'm', 'inferred', 'fernandez2020', 'A small cut basin, about a third of the floor; no measured list is published.'),
    wall: p('Fountains: thickness of the side walls', 0.3, 'm', 'inferred', 'fernandez2020'),
    niche: p('Fountains: niches, width at the sill and head, height, depth', [0.3, 0.26, 0.36, 0.2], 'm', 'inferred', 'fernandez2020', 'Read by eye off the photographs.'),
  },
  drain: {
    outlets: p('Drain outlets in the town\'s walls', 129, '', 'sourced', 'wright1999'),
    area: p('Drain outlets: ground served by each', 200, 'm²', 'sourced', 'wright1999'),
    size: p('Drain outlets: width and height', [0.1, 0.13], 'm', 'sourced', 'wright1999'),
    house: p('Drain outlets: share in the walls of houses', 0.2, '', 'choice', null, 'Wright notes outlets at floor level in houses but gives no count.'),
    height: p('Drain outlets: height of the sill over the ground below', [0.12, 0.5], 'm', 'inferred', 'wright2021', 'Near the foot of the wall in most photographs; one in the Artisans\' Wall at half height.'),
    apart: p('Drain outlets: least distance between two', 6, 'm', 'choice', null),
    interceptor: p('Interceptor drain above the canal: length', 42, 'm', 'sourced', 'wright1999', 'Terrace strip f30 of the farm plan, 41 m long, at the foot of the long slope above the canal.'),
  },
  albedo: {
    granite: p('Cut granite of the fountains and channels', [0.15, 0.135, 0.112], 'linear RGB', 'choice', null, 'A little darker than the granite of the walls: damp and handled.'),
    rough: p('Edging stones of the canal', [0.145, 0.13, 0.105], 'linear RGB', 'choice', null),
    wet: p('Wet stone: albedo factor', 0.55, '', 'choice', null, 'As at Ollantaytambo\'s fountains.'),
    water: p('Water in channels and basins', [0.045, 0.055, 0.06], 'linear RGB', 'choice', null, 'As at Ollantaytambo\'s fountains: dark stone under a little reflected sky.'),
    jet: p('Falling water', [0.26, 0.28, 0.3], 'linear RGB', 'choice', null, 'Partly aerated; a diffuse stand-in.'),
    foam: p('Splash at the foot of a jet', [0.42, 0.44, 0.45], 'linear RGB', 'choice', null),
    hole: p('Mouth of a drain', [0.012, 0.011, 0.01], 'linear RGB', 'choice', null, 'The dark of a hole some decimetres deep, drawn on the wall\'s face.'),
  },
};

// The terraces and platforms of Machu Picchu's llaqta (tools/bake/parts/llaqta.mjs,
// built by the shared terrace builder tools/bake/terraces.mjs from the
// OpenStreetMap layer data/sites/machu-picchu/features/llaqta-terraces.geojson).
import { p } from '../../schema.js';

export const MP_TERRACES = {
  title: 'Terraces and platforms: Machu Picchu',
  walls: {
    count: p('Terrace and platform walls inside the site\'s outline', 161, 'OpenStreetMap ways', 'sourced', 'osm',
      'OpenStreetMap traces 183 retaining walls round the llaqta (5,650 m inside the outline of the archaeological site); 22 lie outside it, under the forest, where the surface model is the canopy and holds no ground to level them on. A wall-run count, not a count of terraces.'),
    direction: p('Direction of the traced walls', '138 agree with the fall of the surface model, 2 reversed; of 21 too flat to check alone, 10 agree with their flight, 6 reversed with it, 5 kept as drawn', '', 'sourced', 'osmWikiRetainingWall',
      'OpenStreetMap draws a retaining wall with its lower side on the right of the way. Checked against the Copernicus surface model\'s rise across each wall (8 m either side, at least 6 % to decide); where flatter, against the length-weighted rise of its flight (walls parallel within 3.5 m, at least 3 %; tools/osm-terraces.mjs). The six reversed with their flight are the walls on the north-east side of the Intihuatana hill, drawn facing the Main Plaza.'),
    riser: p('Terrace wall height, least and greatest', [1.8, 5.5], 'm', 'sourced', 'burger2020',
      'Burger (Tomo I pp. 95–96): the terrace that carries the canal beside the town is 1.8–5.5 m high. Wright (2021) gives agricultural walls "in some places 4 m"; Bingham (1922) saw the first terraces as about ten feet (3 m). The bake holds the fitted risers in this range (fields at most 4 m, fieldRiserMax; platforms from 0.8 m, platformRiserMin), except where walls bound the treads of one another round a loop: four platform risers come out at 6.1–6.9 m.'),
    platformRiserMin: p('Platform wall height in the urban sector, least', 0.8, 'm', 'choice', null,
      'The range above is measured on the terraces; inside the town, platforms on the flat hump of the ridge step by less (the walls round the Main Plaza stand about a metre high in photographs). Holding them at 1.8 m would stack the platforms metres above the ridge.'),
    fieldRiserMax: p('Agricultural terrace wall height, greatest', 4, 'm', 'sourced', 'wright2021', '"In some places 4 m" (via the article\'s summary; research/machu-picchu/2026-12-10-machu-picchu-sources.md §3.5).'),
    levels: p('Tread levels', 'one level per wall, fitted to the Copernicus surface model over the tread above it, risers held in the range above, treads that meet without a wall between them levelled together', '', 'inferred', 'copernicusDem',
      'The 30 m surface model agrees with the site\'s published levels to a few metres (fountain 1 at 2,437 m, Wright 2021; the model reads 2,437–2,444 m in the core) but holds none of the steps; where it is flat (the hump of the llaqta, the plazas) the risers come out at their least.'),
    batter: p('Terrace walls: lean of the face from vertical', 4, '°', 'inferred', 'puelles2020',
      'Puelles (Tomo I p. 432, Table 1) measured 86°–86°20′ from the horizontal on the sampled walls of the site (3.7–4°); taken for the terrace walls, whose lean is not given separately.'),
    top: p('Terrace walls: width of the stone head; buried body behind it', [0.6, 1.5], 'm', 'choice', 'astete2020',
      'Retaining walls backed by rubble fill, gravel and topsoil (Astete, Tomo I p. 322; Wright and Valencia p. 344); only the head course shows on the tread. The buried depth is what hides the step of the ground grid in the stone: at least two grid diagonals (1.41 m at 0.5 m). The traced walls of the agricultural flight stand 2.2–2.8 m apart, those of the western flank 1.2–1.5 m.'),
    side: p('Walls along stairs and down the slope: thickness', 1.2, 'm', 'choice', null, 'Walls that run down the fall line (the surface model rises more than half its slope along them) hold different levels on either side: their top follows the higher side.'),
  },
  stairs: {
    width: p('Stairs: width where OpenStreetMap gives none', 1.5, 'm', 'inferred', 'wright1999',
      'Granite stairs up to 3 m wide on the trails (Wright, Valencia and Lorah 1999); the stairs inside the llaqta are narrower; 1.5 m as for the storehouse path at Ollantaytambo.'),
    riser: p('Stairs: height of a step', 0.2, 'm', 'choice', null, 'No measured riser for Inca stairs was found (research/empire/2026-12-10-inca-paths-and-stairs.md); 0.18–0.22 m.'),
    gradient: p('Stairs: steepest flight', 0.75, 'rise/run', 'choice', null,
      'Steeper than the storehouse stair (0.55–0.65): the llaqta\'s stairs climb terrace walls of 2–3 m in a few metres. Each stair keeps level landings on the treads it crosses and climbs at the walls, half its rise cut into the terrace above and half standing out in front of the wall.'),
  },
  ground: {
    step: p('Ground of the llaqta: grid spacing', 0.5, 'm', 'choice', null,
      'One patch of ground over the llaqta, cut into the 7.5 m terrain mesh. The step between two treads smears over a grid diagonal (0.71 m), which the walls\' buried bodies (1.5 m) hide; a coarser grid would not leave the narrow treads of the flanks (1.2–1.5 m between walls) a level strip.'),
    cut: p('Treads: greatest depth of cut or fill against the surface model', 2.5, 'm', 'choice', null,
      'Beyond this a tread gives way to a bank down or up to the hillside (the surface model): where a top terrace runs into the slope above, or a platform\'s edge into the slope below.'),
    plazas: p('Plazas: sizes', 'Plaza Principal 90 × 25 m (fill 2.5 m); Plaza del Pisonay 35 × 17 m (fill 1.7 m, excavated to 3.6 m); platform before the Guardhouse 60 × 30 m (fill 3 m)', '', 'sourced', 'astete2020',
      'Astete, Tomo I p. 321: stone waste from the quarrying went into the fills. The outlines are drawn on the OpenStreetMap walls at these sizes; their levels are the fitted treads.'),
  },
  cover: {
    crop: p('Crop on the agricultural terraces', 'maize', '', 'inferred', 'burger2020',
      'Pollen from the agricultural terraces gave potato, an unidentified legume and maize (Burger, Tomo I p. 95, after Valencia and Wright); rainfall was "more than enough for maize and other crops" (p. 96). At about 2,400–2,450 m on an eastern slope maize is the expected crop; which crop stood on which terrace is not known.'),
    state: p('Agricultural treads on 20 May 1520', 'in the harvest: stubble, treads with the maize still standing dry on the stalk', '', 'choice', 'guamanPoma1615',
      'As at the Pumatallis (Guaman Poma\'s May: cutting, heaping and plucking the ears). The timing of the harvest at Machu Picchu is not recorded (ledger MP12).'),
    shares: p('Agricultural treads by state: cut, standing', [0.55, 0.45], 'share', 'choice', null, 'Drawn per tread from a seeded hash.'),
    plaza: p('Plazas and urban platforms: surface', 'short grass, worn to earth in patches', '', 'choice', 'reinhard2020',
      'No surface is recorded for the plazas or platforms; grass kept short, as on the open ground of a town in use, mixed with trodden earth (land-cover albedos). Reinhard (Tomo I pp. 290–291) reads the Sacred Plaza as strewn with white sand brought in, as Huacaypata at Cusco was: an interpretation, not an excavated floor, and not modelled until the Sacred Plaza is traced.'),
  },
  albedo: {
    granite: p('Granite of the walls and outcrops, albedo', [0.159, 0.14, 0.113], 'linear RGB', 'measured', 'sentinel2',
      'Median of the June–July 2023 Sentinel-2 composite over the ESA WorldCover bare-rock cells within 1.5 km of the llaqta with NDVI under 0.2 (64 cells: the granite cliffs of Huayna Picchu, Putucusi and the gorge). Weathered and lichened rock seen whole in 10 m cells, sunlit and shaded faces together; freshly worked faces would be lighter. No laboratory spectrum of the Machu Picchu granite was found (the ECOSTRESS and USGS libraries could not be reached).'),
  },
};

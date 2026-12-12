export { STATUS, entries, p, values } from './schema.js';
export { ANIMALS } from './animals.js';
export { LANDCOVER } from './landcover.js';
export { HOUSEHOLDS } from './households.js';
export { LIFE } from './life.js';
export { PEOPLE } from './people.js';
export { SKY } from './sky.js';
export { PUMATALLIS, STOREHOUSES } from './sites/ollantaytambo/storehouses.js';
export { TEMPLE } from './sites/ollantaytambo/temple.js';
export { TERRAIN } from './terrain.js';
export { TOWN } from './town.js';
export { VEGETATION } from './vegetation.js';
export { WATER } from './sites/ollantaytambo/water.js';
export { OT_COVER } from './sites/ollantaytambo/landcover.js';
export { MP_COVER } from './sites/machu-picchu/landcover.js';
export { MP_TERRAIN } from './sites/machu-picchu/terrain.js';
export { MP_TERRACES } from './sites/machu-picchu/terraces.js';
export { MP_BUILDINGS } from './sites/machu-picchu/buildings.js';
export { MP_LEVELS } from './sites/machu-picchu/levels.js';
export { UR_COVER } from './regions/urubamba.js';
export { EARTH, HAZE } from './earth.js';
export { ROADS } from './roads.js';
import { ANIMALS } from './animals.js';
import { LANDCOVER } from './landcover.js';
import { HOUSEHOLDS } from './households.js';
import { LIFE } from './life.js';
import { PEOPLE } from './people.js';
import { SKY } from './sky.js';
import { PUMATALLIS, STOREHOUSES } from './sites/ollantaytambo/storehouses.js';
import { TEMPLE } from './sites/ollantaytambo/temple.js';
import { TERRAIN } from './terrain.js';
import { TOWN } from './town.js';
import { ROADS } from './roads.js';
import { VEGETATION } from './vegetation.js';
import { WATER } from './sites/ollantaytambo/water.js';
import { OT_COVER } from './sites/ollantaytambo/landcover.js';
import { MP_COVER } from './sites/machu-picchu/landcover.js';
import { MP_TERRAIN } from './sites/machu-picchu/terrain.js';
import { MP_TERRACES } from './sites/machu-picchu/terraces.js';
import { MP_BUILDINGS } from './sites/machu-picchu/buildings.js';
import { MP_LEVELS } from './sites/machu-picchu/levels.js';
import { UR_COVER } from './regions/urubamba.js';
import { EARTH, HAZE } from './earth.js';

/** Each site's (and region's) rules for reading modern land cover (tools/bake/landcover.mjs), by id. */
export const COVER_RULES = { ollantaytambo: OT_COVER, 'machu-picchu': MP_COVER, urubamba: UR_COVER };

/** All parameter groups, in the order the parameter list presents them. */
export const GROUPS = [TOWN, TEMPLE, WATER, PUMATALLIS, STOREHOUSES, LIFE, HOUSEHOLDS, PEOPLE, ANIMALS, TERRAIN, LANDCOVER, OT_COVER, MP_COVER, MP_TERRAIN, MP_TERRACES, MP_BUILDINGS, MP_LEVELS, ROADS, UR_COVER, VEGETATION, SKY, EARTH, HAZE];

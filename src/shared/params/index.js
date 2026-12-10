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
import { VEGETATION } from './vegetation.js';
import { WATER } from './sites/ollantaytambo/water.js';

/** All parameter groups, in the order the parameter list presents them. */
export const GROUPS = [TOWN, TEMPLE, WATER, PUMATALLIS, STOREHOUSES, LIFE, HOUSEHOLDS, PEOPLE, ANIMALS, TERRAIN, LANDCOVER, VEGETATION, SKY];

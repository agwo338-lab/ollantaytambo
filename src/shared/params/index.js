export { STATUS, entries, p, values } from './schema.js';
export { LANDCOVER } from './landcover.js';
export { TOWN } from './town.js';
import { LANDCOVER } from './landcover.js';
import { TOWN } from './town.js';

/** All parameter groups, in the order the parameter list presents them. */
export const GROUPS = [TOWN, LANDCOVER];

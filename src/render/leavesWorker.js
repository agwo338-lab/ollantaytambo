// Draws the leaf maps (leaves.js) off the main thread.
import { drawLeaves, LEAF_LAYERS } from './leaves.js';

const maps = Array.from({ length: LEAF_LAYERS }, (_, i) => drawLeaves(i));
self.postMessage(maps, maps.map((m) => m.buffer));

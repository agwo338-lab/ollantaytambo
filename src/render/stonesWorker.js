// Draws the stone maps (stones.js) off the main thread.
import { drawStones, STONE_KINDS } from './stones.js';

const maps = STONE_KINDS.map((kind) => drawStones(kind).data);
self.postMessage(maps, maps.map((m) => m.buffer));

// Draws the straw maps (straws.js) off the main thread.
import { drawStraws, STRAW_KINDS } from './straws.js';

const maps = STRAW_KINDS.map((kind) => drawStraws(kind).data);
self.postMessage(maps, maps.map((m) => m.buffer));

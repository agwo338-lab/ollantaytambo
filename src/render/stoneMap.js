// The stone maps as one array texture, a layer a kind (stones.js), drawn in a
// worker the first time a scene with masonry asks for them. Until they are
// drawn the texture is their mean (flat faces of the stored albedo).

import * as THREE from 'three';
import { STONE_KINDS, STONE_PIXELS } from './stones.js';

const [W, H] = STONE_PIXELS;
const data = new Uint8Array(W * H * 4 * STONE_KINDS.length).fill(128);

export const stoneMap = new THREE.DataArrayTexture(data, W, H, STONE_KINDS.length);
stoneMap.wrapS = stoneMap.wrapT = THREE.RepeatWrapping;
stoneMap.magFilter = THREE.LinearFilter;
stoneMap.minFilter = THREE.LinearMipmapLinearFilter;
stoneMap.generateMipmaps = true;
stoneMap.anisotropy = 4;
stoneMap.colorSpace = THREE.NoColorSpace;
stoneMap.needsUpdate = true;

let state = 'idle';
let changed = () => {};

/** Whether the maps are being drawn (the viewer then is not settled). */
export const stonesPending = () => state === 'drawing';

/** Draws the maps, once; `onDone` when they are in the texture. */
export function loadStones(onDone = () => {}) {
  changed = onDone;
  if (state !== 'idle' || typeof Worker === 'undefined') return;
  state = 'drawing';
  const worker = new Worker(new URL('./stonesWorker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: maps }) => {
    maps.forEach((m, i) => data.set(m, i * W * H * 4));
    stoneMap.needsUpdate = true;
    state = 'ready';
    worker.terminate();
    changed();
  };
  worker.onerror = (e) => { console.warn('stone maps', e.message); state = 'failed'; };
}

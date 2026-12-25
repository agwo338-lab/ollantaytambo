// The leaf maps as one array texture (leaves.js), drawn in a worker at start.
// Until they are drawn the sprays are not there (coverage 0).

import * as THREE from 'three';
import { LEAF_LAYERS, LEAF_N as N } from './leaves.js';

const data = new Uint8Array(N * N * 4 * LEAF_LAYERS)
  .fill(128).map((v, i) => (i % 4 === 3 ? 0 : v));

export const leafMap = new THREE.DataArrayTexture(data, N, N, LEAF_LAYERS);
leafMap.wrapS = leafMap.wrapT = THREE.RepeatWrapping;
leafMap.magFilter = THREE.LinearFilter;
leafMap.minFilter = THREE.LinearMipmapLinearFilter;
leafMap.generateMipmaps = true;
leafMap.anisotropy = 4;
leafMap.colorSpace = THREE.NoColorSpace;
leafMap.needsUpdate = true;

let state = 'idle';

/** Whether the maps are being drawn (the viewer then is not settled). */
export const leavesPending = () => state === 'drawing';

/** Draws the maps, once; `onDone` when they are in the texture. */
export function loadLeaves(onDone = () => {}) {
  if (state !== 'idle' || typeof Worker === 'undefined') return;
  state = 'drawing';
  const worker = new Worker(new URL('./leavesWorker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: maps }) => {
    maps.forEach((m, i) => data.set(m, i * N * N * 4));
    leafMap.needsUpdate = true;
    state = 'ready';
    worker.terminate();
    onDone();
  };
  worker.onerror = (e) => { console.warn('leaf maps', e.message); state = 'failed'; };
}

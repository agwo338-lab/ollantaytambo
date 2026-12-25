// The straw maps as one array texture, a layer a kind (straws.js), drawn in a
// worker the first time a scene with thatch asks for them. Until they are
// drawn the texture is their mean (flat straw of the stored albedo).

import * as THREE from 'three';
import { STRAW_KINDS, STRAW_PIXELS as N } from './straws.js';

const data = new Uint8Array(N * N * 4 * STRAW_KINDS.length).fill(128);

export const strawMap = new THREE.DataArrayTexture(data, N, N, STRAW_KINDS.length);
strawMap.wrapS = strawMap.wrapT = THREE.RepeatWrapping;
strawMap.magFilter = THREE.LinearFilter;
strawMap.minFilter = THREE.LinearMipmapLinearFilter;
strawMap.generateMipmaps = true;
strawMap.anisotropy = 4;
strawMap.colorSpace = THREE.NoColorSpace;
strawMap.needsUpdate = true;

let state = 'idle';

/** Whether the maps are being drawn (the viewer then is not settled). */
export const strawsPending = () => state === 'drawing';

/** Draws the maps, once; `onDone` when they are in the texture. */
export function loadStraws(onDone = () => {}) {
  if (state !== 'idle' || typeof Worker === 'undefined') return;
  state = 'drawing';
  const worker = new Worker(new URL('./strawsWorker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: maps }) => {
    maps.forEach((m, i) => data.set(m, i * N * N * 4));
    strawMap.needsUpdate = true;
    state = 'ready';
    worker.terminate();
    onDone();
  };
  worker.onerror = (e) => { console.warn('straw maps', e.message); state = 'failed'; };
}

// Turns a streamed group's shadow images into one-channel data (redWorker.js).
import * as THREE from 'three';
import RedWorker from './redWorker.js?worker';

let worker = null, next = 0;
const waiting = new Map();

/** Resolves to a texture like `texture` holding its red channel as bytes, or to `texture` itself where a worker cannot. */
export async function redTexture(texture) {
  const image = texture.image;
  if (typeof OffscreenCanvas === 'undefined' || typeof ImageBitmap === 'undefined' || !(image instanceof ImageBitmap)) return texture;
  if (!worker) {
    worker = new RedWorker();
    worker.onmessage = ({ data }) => { waiting.get(data.id)(data.red); waiting.delete(data.id); };
  }
  const { width, height } = image, id = next++;
  const red = await new Promise((resolve) => { waiting.set(id, resolve); worker.postMessage({ id, image }, [image]); });
  const t = new THREE.DataTexture(red, width, height, THREE.RedFormat);
  for (const k of ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'flipY', 'generateMipmaps', 'channel']) t[k] = texture[k];
  t.unpackAlignment = 1;
  t.userData = texture.userData;
  return t;
}

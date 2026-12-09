// Bake worker: rebuilds the lighting kernel from shared data, then takes
// batches from a shared counter until none are left. A batch is either a
// range of a part's vertices, a range of a shadow texture's texels or a
// range of a sun atlas's triangles (or of a list of them, when the light
// cache keeps the rest).

import { parentPort, workerData } from 'node:worker_threads';
import { createKernel } from './radiance.mjs';

const { scene, sun, samples, parts, textures, batches, counter } = workerData;
const kernel = createKernel(scene, sun, samples);
const next = new Int32Array(counter);
const vertexOut = parts.map((p) => new Float32Array(p.out));
const texelOut = textures.map((t) => new Uint8Array(t.out));

for (;;) {
  const b = Atomics.add(next, 0, 1);
  if (b >= batches.length) break;
  const [kind, i, start, end] = batches[b];
  const t0 = performance.now();
  // With a list (what the light cache could not keep), the range runs over it.
  const list = kind === 'v' ? parts[i].todo : kind === 't' ? textures[i].todo : textures[i].atlasTodo;
  const bake = kind === 'v' ? (s, e) => kernel.bakeVertices(parts[i], s, e, vertexOut[i])
    : kind === 't' ? (s, e) => kernel.bakeTexels(textures[i], s, e, texelOut[i])
      : (s, e) => kernel.bakeAtlas(textures[i], s, e, texelOut[i]);
  if (list) for (let k = start; k < end; k++) bake(list[k], list[k] + 1);
  else bake(start, end);
  parentPort.postMessage({ kind, i, done: end - start, ms: performance.now() - t0 });
}

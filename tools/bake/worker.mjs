// Bake worker: rebuilds the lighting kernel from shared data, then takes
// batches from a shared counter until none are left. A batch is either a
// range of a part's vertices, a range of a shadow texture's texels or a
// range of a sun atlas's triangles.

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
  if (kind === 'v') kernel.bakeVertices(parts[i], start, end, vertexOut[i]);
  else if (kind === 't') kernel.bakeTexels(textures[i], start, end, texelOut[i]);
  else kernel.bakeAtlas(textures[i], start, end, texelOut[i]);
  parentPort.postMessage({ kind, i, done: end - start, ms: performance.now() - t0 });
}

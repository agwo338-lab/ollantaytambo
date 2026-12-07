// Bake worker: rebuilds the lighting kernel from shared data, then takes
// batches of vertices from a shared counter until none are left.

import { parentPort, workerData } from 'node:worker_threads';
import { createKernel } from './radiance.mjs';

const { scene, sun, samples, parts, batches, counter } = workerData;
const kernel = createKernel(scene, sun, samples);
const next = new Int32Array(counter);
const outputs = parts.map((p) => new Float32Array(p.irradiance));

for (;;) {
  const b = Atomics.add(next, 0, 1);
  if (b >= batches.length) break;
  const [pi, start, end] = batches[b];
  kernel.bakeRange(parts[pi], start, end, outputs[pi]);
  parentPort.postMessage({ done: end - start });
}

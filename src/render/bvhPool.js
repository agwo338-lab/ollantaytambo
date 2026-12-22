// A small pool of workers that build bounds trees for raycasting (ground,
// collision, the crosshair readout), so loading and streaming do not stall
// the frame. Each worker takes the job nearest to where it is needed next.
// Falls back to building on the main thread.
//
// The trees are indirect: they keep their own order of the triangles and
// leave the mesh's index as the export wrote it, in an order that reuses the
// GPU's transformed vertices. A tree that sorts the index itself made the
// town's tiles run the vertex shader for 25 to 40 % more vertices, and had
// every index sent to the GPU again when it was ready after the first draw.
import { MeshBVH } from 'three-mesh-bvh';
import BVHWorker from './bvhWorker.js?worker';

export function createBVHPool(size) {
  let workers;
  try {
    workers = Array.from({ length: size }, () => new BVHWorker());
  } catch {
    workers = [];
  }
  const waiting = []; // jobs not handed out yet
  // Each worker holds some jobs, so that it need not wait for a main thread busy drawing.
  const HELD = 16;
  const free = Array(HELD).fill(workers).flat();
  for (const w of workers) w.jobs = []; // handed out, answered in order
  let due = false;
  function next() {
    due = false;
    while (free.length && waiting.length) {
      let k = 0;
      for (let i = 1; i < waiting.length; i++) if (waiting[i].distance < waiting[k].distance) k = i;
      const job = waiting[k], worker = free.shift();
      waiting[k] = waiting.at(-1);
      waiting.pop();
      worker.jobs.push(job);
      // Positions may be interleaved (padded quantized vectors): a copy goes
      // as stored, and the worker unpacks it to floats in the attribute's units.
      const p = job.geometry.getAttribute('position'), index = job.geometry.index.array.slice();
      const array = (p.isInterleavedBufferAttribute ? p.data.array : p.array).slice();
      const position = { array, stride: p.isInterleavedBufferAttribute ? p.data.stride : p.itemSize, offset: p.offset ?? 0, count: p.count, normalized: p.normalized };
      worker.postMessage({ index, position }, [array.buffer, index.buffer]);
    }
  }
  for (const w of workers) {
    w.onmessage = ({ data }) => {
      const { geometry, resolve } = w.jobs.shift();
      geometry.boundsTree = MeshBVH.deserialize({ ...data, index: null }, geometry, { setIndex: false });
      free.push(w);
      next();
      resolve(geometry);
    };
  }
  /** Resolves when `geometry.boundsTree` is set; the smallest `distance` is built first. */
  return function build(geometry, distance = 0) {
    if (workers.length === 0) {
      geometry.computeBoundsTree({ indirect: true });
      return Promise.resolve(geometry);
    }
    return new Promise((resolve) => {
      waiting.push({ geometry, distance, resolve });
      // Once the caller has handed in all it has, so that the nearest goes first.
      if (!due) { due = true; queueMicrotask(next); }
    });
  };
}

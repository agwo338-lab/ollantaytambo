// A small pool of workers that build bounds trees for raycasting (ground,
// collision, the crosshair readout), so loading and streaming do not stall
// the frame. Falls back to building on the main thread.
import { MeshBVH } from 'three-mesh-bvh';
import BVHWorker from './bvhWorker.js?worker';

export function createBVHPool(size) {
  let workers = [];
  try {
    workers = Array.from({ length: size }, () => new BVHWorker());
  } catch {
    workers = [];
  }
  const pending = new Map();
  let next = 0, id = 0;
  for (const w of workers) {
    w.onmessage = ({ data }) => {
      const job = pending.get(data.id);
      pending.delete(data.id);
      job.geometry.boundsTree = MeshBVH.deserialize(data.tree, job.geometry);
      job.resolve(job.geometry);
    };
  }
  /** Resolves when `geometry.boundsTree` is set. */
  return function build(geometry) {
    if (workers.length === 0) {
      geometry.computeBoundsTree();
      return Promise.resolve(geometry);
    }
    return new Promise((resolve) => {
      // Positions may be interleaved (padded quantized vectors): a copy goes
      // as stored, and the worker unpacks it to floats in the attribute's units.
      const p = geometry.getAttribute('position');
      const array = (p.isInterleavedBufferAttribute ? p.data.array : p.array).slice();
      const position = { array, stride: p.isInterleavedBufferAttribute ? p.data.stride : p.itemSize, offset: p.offset ?? 0, count: p.count, normalized: p.normalized };
      const job = { id: id++, geometry, resolve };
      pending.set(job.id, job);
      workers[next++ % workers.length].postMessage({ id: job.id, index: geometry.index.array.slice(), position }, [array.buffer]);
    });
  };
}

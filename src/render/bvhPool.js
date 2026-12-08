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
      // Positions may be interleaved (padded quantized vectors): send them
      // packed, as floats in the attribute's own units.
      const p = geometry.getAttribute('position');
      const position = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        position[i * 3] = p.getX(i); position[i * 3 + 1] = p.getY(i); position[i * 3 + 2] = p.getZ(i);
      }
      const job = { id: id++, geometry, resolve };
      pending.set(job.id, job);
      workers[next++ % workers.length].postMessage({ id: job.id, index: geometry.index.array.slice(), position }, [position.buffer]);
    });
  };
}

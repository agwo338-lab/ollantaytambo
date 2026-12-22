// Builds a mesh's bounds tree off the main thread. Receives the index and
// positions as stored (copies), returns the tree's nodes and its order of the
// triangles; the index itself stays as it is (an indirect tree, bvhPool.js).
import { BufferAttribute, BufferGeometry, MathUtils } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

self.onmessage = ({ data: { index, position } }) => {
  const geometry = new BufferGeometry();
  const { array, stride, offset, count, normalized } = position;
  const packed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) { const v = array[i * stride + offset + k]; packed[i * 3 + k] = normalized ? MathUtils.denormalize(v, array) : v; }
  }
  geometry.setAttribute('position', new BufferAttribute(packed, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  const { version, roots, indirectBuffer } = MeshBVH.serialize(new MeshBVH(geometry, { indirect: true }), { cloneBuffers: false });
  self.postMessage({ version, roots, indirectBuffer }, [...roots, indirectBuffer.buffer]);
};

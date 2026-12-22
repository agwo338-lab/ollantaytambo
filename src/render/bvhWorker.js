// Builds a mesh's bounds tree off the main thread. Receives the index and
// positions as stored (copies), returns the serialized tree, whose index buffer
// replaces the mesh's (the build reorders triangles).
import { BufferAttribute, BufferGeometry, MathUtils } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

self.onmessage = ({ data: { id, index, position } }) => {
  const geometry = new BufferGeometry();
  const { array, stride, offset, count, normalized } = position;
  const packed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) { const v = array[i * stride + offset + k]; packed[i * 3 + k] = normalized ? MathUtils.denormalize(v, array) : v; }
  }
  geometry.setAttribute('position', new BufferAttribute(packed, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  const tree = MeshBVH.serialize(new MeshBVH(geometry), { cloneBuffers: false });
  self.postMessage({ id, tree }, [...tree.roots, tree.index.buffer]);
};

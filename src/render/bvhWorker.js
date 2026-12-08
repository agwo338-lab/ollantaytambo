// Builds a mesh's bounds tree off the main thread. Receives the index and
// packed positions (copies), returns the serialized tree, whose index buffer
// replaces the mesh's (the build reorders triangles).
import { BufferAttribute, BufferGeometry } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

self.onmessage = ({ data: { id, index, position } }) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  const tree = MeshBVH.serialize(new MeshBVH(geometry), { cloneBuffers: false });
  self.postMessage({ id, tree }, [...tree.roots, tree.index.buffer]);
};

// The first thing a ray meets among many static meshes. three-mesh-bvh takes
// every mesh in turn: it inverts the mesh's matrix and enters its tree even
// where the ray passes nowhere near it. Here each mesh is first tested
// against its bounding sphere in the world (computed once: nothing moves),
// and those the ray meets are taken nearest first, each only as far as the
// nearest hit so far.
import { Sphere } from 'three';

const spheres = new WeakMap(); // mesh -> its sphere in the world, or null (an object without a mesh, e.g. terrain v2)
function sphereOf(o) {
  let s = spheres.get(o);
  if (s === undefined) {
    if (o.geometry?.attributes?.position) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      s = new Sphere().copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    } else s = null;
    spheres.set(o, s);
  }
  return s;
}

const near = []; // { o, at }: candidates and the distance the ray enters their sphere (pooled)
let used = 0;
const hits = [];

/**
 * The nearest hit of `raycaster` (firstHitOnly, between its near and far)
 * among `objects`, or null; with `any`, whichever hit is found first.
 */
export function castFirst(raycaster, objects, any = false) {
  const { origin, direction } = raycaster.ray, far = raycaster.far;
  used = 0;
  for (const o of objects) {
    const s = sphereOf(o);
    let at = 0;
    if (s) {
      const x = s.center.x - origin.x, y = s.center.y - origin.y, z = s.center.z - origin.z;
      const along = x * direction.x + y * direction.y + z * direction.z;
      const h2 = s.radius * s.radius - (x * x + y * y + z * z - along * along);
      if (h2 < 0) continue;
      const half = Math.sqrt(h2);
      if (along + half < raycaster.near || along - half > far) continue;
      at = along - half;
    }
    if (used === near.length) near.push({ o: null, at: 0 });
    near[used].o = o; near[used++].at = at;
  }
  let best = null;
  // Few candidates remain: take the nearest left each time.
  for (let k = 0; k < used; k++) {
    let m = k;
    for (let i = k + 1; i < used; i++) if (near[i].at < near[m].at) m = i;
    const c = near[m]; near[m] = near[k]; near[k] = c;
    if (best && c.at > best.distance) break;
    hits.length = 0;
    raycaster.intersectObject(c.o, false, hits);
    if (hits.length && (!best || hits[0].distance < best.distance)) {
      best = hits[0];
      if (any) break;
      raycaster.far = best.distance;
    }
  }
  raycaster.far = far;
  for (let k = 0; k < used; k++) near[k].o = null;
  return best;
}

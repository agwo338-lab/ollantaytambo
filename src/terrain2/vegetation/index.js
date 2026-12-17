// Terrain v2's forest in the viewer (prototype, ?terrain=v2; ?t2veg=0
// leaves it out). No tree is downloaded: a worker (./worker.js) places the
// trees of each chunk of CHUNK m from the vegetation images the bake wrote
// (layer v) by the seeded pattern of src/shared/terrain2/forest.js, and
// reads their ground, sky and sun from the same tiles. Chunks are asked for
// within RANGE of the camera, nearest first, and let go beyond DROP.
//
// One species, three levels, each one instanced draw (./tree.js,
// ./impostor.js, ./material.js):
//   near  0 – BANDS.near   ~1.4k triangles
//   mid   – BANDS.mid      ~150 triangles
//   far   – RANGE          a camera-facing card from the impostor atlas,
//                          thinned beyond THIN by each tree's rank
// handing over by a shared dither within FADE of each boundary. Per frame,
// the chunks in the view (their boxes against the frustum) and in each
// level's band are gathered into the level's instance buffer, rebuilt only
// when that set changes. Beyond RANGE the ground itself is raised into the
// canopy (src/render/terrainMaterial.js), from 120 m on, so the far forest
// is the canopy's surface and the nearer trees stand out of it.
import * as THREE from 'three';
import { CHUNK } from '../../shared/terrain2/forest.js';
import { createImpostorAtlas } from './impostor.js';
import { createImpostorMaterial, createTreeMaterial } from './material.js';
import { buildTree } from './tree.js';
import VegetationWorker from './worker.js?worker';

const STRIDE = 16; // floats per instance (./worker.js)
// m, where the levels hand over; ?t2lod=near|mid|far draws one level at every distance (for checking them).
const ONLY = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('t2lod');
export const BANDS = ONLY === 'near' ? { near: 1e5, mid: 1e5 } : ONLY === 'mid' ? { near: 0.001, mid: 1e5 } : ONLY === 'far' ? { near: 0.001, mid: 0.002 } : { near: 40, mid: 220 };
const FADE = { near: 6, mid: 20 }; // m, half-width of the hand-over
export const RANGE = 2500; // m, the farthest trees
const THIN = 700; // m, beyond which the far level keeps (THIN / d)² of its trees
const FINE = 500; // m, within which chunks are placed on the finest heights
const DROP = 3200; // m, beyond which chunks are let go
const IN_FLIGHT = 24;

/**
 * @param info the moment's manifest entry (terrain2.vegetation: params, code)
 * @param root the site's group; tileUrl (layer, k, tx, tz) → url
 * @returns { update(camera, renderer), materials, stats() } or null without vegetation maps
 */
export function createVegetation({ info, root, fog, curvature, featureColors, tileUrl }) {
  const T = info.terrain2, V = T.vegetation;
  if (!V || !T.levels.v) return null;
  const P = V.params, bounds = T.bounds;
  const feature = T.codes[V.code] ?? 0;
  const opts = (band, thin = 0) => ({ lighting: info.lighting, sunDirection: info.sun.direction, fog, curvature, featureColors, feature, params: P, band, thin });
  // band: inner and outer distance, and the half-widths of the hand-over at each.
  const materials = [
    createTreeMaterial(opts([0, BANDS.near, 0, FADE.near])),
    createTreeMaterial(opts([BANDS.near, BANDS.mid, FADE.near, FADE.mid])),
  ];
  // The far level's material needs the atlas, made with the renderer at the first frame.
  let far = null;

  // --- The worker ---------------------------------------------------------------
  const worker = new VegetationWorker();
  const tiles = [];
  for (const layer of ['v', 'h', 'l', 's']) {
    for (const [k, list] of Object.entries(T.tiles[layer] ?? {})) {
      for (const [tx, tz] of list) {
        const url = tileUrl(layer, +k, tx, tz);
        if (url) tiles.push({ layer, k: +k, tx, tz, url: new URL(url, location.href).href });
      }
    }
  }
  worker.postMessage({ type: 'init', levels: T.levels, params: P, sun: info.sun.direction, crowns: V.crowns ?? null, tiles });
  const chunks = new Map();
  let inFlight = 0, fetched = 0, nextId = 0, made = 0;
  worker.onmessage = ({ data }) => {
    inFlight--;
    fetched = data.bytes;
    const c = chunks.get(`${data.cx},${data.cz}`);
    if (!c || c.id !== data.id) return; // let go meanwhile, or asked again
    c.state = 'ready'; c.fine = data.fine; c.data = data.data; c.count = data.count; c.canopy = data.canopy; made++;
    // Its box in the drawn frame, crowns overhanging the chunk by up to 8 m.
    const b = new THREE.Box3(new THREE.Vector3(c.cx * CHUNK - 8, data.ymin - 2, c.cz * CHUNK - 8), new THREE.Vector3((c.cx + 1) * CHUNK + 8, data.ymax + 2, (c.cz + 1) * CHUNK + 8));
    c.box = c.count ? b.applyMatrix4(root.matrixWorld) : null;
  };

  // --- Levels -------------------------------------------------------------------------
  const group = new THREE.Group();
  group.name = 'vegetation';
  group.matrixAutoUpdate = false;
  root.add(group);
  group.updateMatrixWorld(true);
  const levels = [];
  function makeLevel(name, geometry, material, band) {
    const g = new THREE.InstancedBufferGeometry();
    for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a);
    g.setIndex(geometry.index);
    g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `vegetation ${name}`;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    group.add(mesh);
    mesh.updateMatrixWorld(true); // static, in the site's frame (added after the group's matrices were set)
    const L = { name, mesh, band, capacity: 0, buffer: null, sig: -1, count: 0, triangles: geometry.index.count / 3 };
    grow(L, 4096);
    levels.push(L);
  }
  function grow(L, n) {
    L.capacity = n;
    L.buffer = new Float32Array(n * STRIDE);
    const ib = new THREE.InstancedInterleavedBuffer(L.buffer, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < 4; i++) L.mesh.geometry.setAttribute(`i${i}`, new THREE.InterleavedBufferAttribute(ib, 4, i * 4));
    // three caps the instances drawn by the first instance buffer's size, worked out once (WebGLBindingStates).
    delete L.mesh.geometry._maxInstanceCount;
    L.ib = ib;
  }
  function init(renderer) {
    const t0 = performance.now();
    const model = buildTree({ seed: 7, leaf: P.trees.leaf, bark: P.trees.bark, sigma: P.light.extinction, sunAltitude: info.sun.altitude });
    const atlas = createImpostorAtlas(renderer, model.near);
    far = createImpostorMaterial(opts([BANDS.mid, 0, FADE.mid, 0], THIN), atlas);
    far.uniforms.exposure.value = materials[0].uniforms.exposure.value;
    far.uniforms.evidenceMix.value = materials[0].uniforms.evidenceMix.value;
    materials.push(far);
    const card = new THREE.BufferGeometry();
    card.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    card.setIndex([0, 1, 2, 0, 2, 3]);
    makeLevel('near', model.near, materials[0], [0, BANDS.near + FADE.near]);
    makeLevel('mid', model.mid, materials[1], [BANDS.near - FADE.near, BANDS.mid + FADE.mid]);
    // (The far level's chunks beyond RANGE are not asked for.)
    makeLevel('far', card, far, [BANDS.mid - FADE.mid, RANGE]);
    initMs = performance.now() - t0;
    onMaterial?.(far);
  }
  let initMs = 0, onMaterial = null;

  // --- Per frame -------------------------------------------------------------------------
  const inv = new THREE.Matrix4(), local = new THREE.Vector3(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
  const corner = new THREE.Vector3();
  let updateMs = 0, lastSlow = 0;
  function update(camera, renderer) {
    if (!far) init(renderer);
    const t0 = performance.now();
    local.copy(camera.position).applyMatrix4(inv.copy(root.matrixWorld).invert());
    const ex = local.x, ez = local.z;
    // Twice a second at most: which chunks are wanted, asked for and let go.
    if (t0 - lastSlow > 100 || inFlight < IN_FLIGHT / 2) {
      lastSlow = t0;
      const want = [];
      const r = Math.ceil(RANGE / CHUNK) + 1, ccx = Math.floor(ex / CHUNK), ccz = Math.floor(ez / CHUNK);
      for (let cz = ccz - r; cz <= ccz + r; cz++) {
        for (let cx = ccx - r; cx <= ccx + r; cx++) {
          const x0 = cx * CHUNK, z0 = cz * CHUNK;
          if (x0 + CHUNK < bounds.x0 || x0 > bounds.x1 || z0 + CHUNK < bounds.z0 || z0 > bounds.z1) continue;
          const d = Math.hypot(Math.max(x0 - ex, ex - x0 - CHUNK, 0), Math.max(z0 - ez, ez - z0 - CHUNK, 0));
          if (d > RANGE) continue;
          const key = `${cx},${cz}`;
          let c = chunks.get(key);
          if (!c) chunks.set(key, (c = { cx, cz, state: 'idle', fine: false, data: null, count: 0, box: null, id: -1 }));
          c.d = d;
          const fine = d < FINE;
          if (c.state === 'idle' || (c.state === 'ready' && fine && !c.fine && d < FINE - 64)) want.push([c, fine]);
        }
      }
      for (const [key, c] of chunks) {
        const d = Math.hypot(Math.max(c.cx * CHUNK - ex, ex - c.cx * CHUNK - CHUNK, 0), Math.max(c.cz * CHUNK - ez, ez - c.cz * CHUNK - CHUNK, 0));
        if (d > DROP) chunks.delete(key);
      }
      want.sort((a, b) => a[0].d - b[0].d);
      const list = [];
      for (const [c, fine] of want) {
        if (inFlight + list.length >= IN_FLIGHT) break;
        c.id = nextId++;
        if (c.state === 'idle') c.state = 'loading';
        list.push({ id: c.id, cx: c.cx, cz: c.cz, fine });
      }
      if (list.length) { inFlight += list.length; worker.postMessage({ type: 'chunks', list, eye: { x: ex, z: ez } }); }
      pendingCount = want.length;
    }
    // The chunks in view, per level.
    // (As the renderer does: the depth buffer may be reversed, which changes the planes.)
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), THREE.WebGLCoordinateSystem, camera.reversedDepth);
    const cam = camera.position;
    for (const L of levels) L.list = [];
    for (const c of chunks.values()) {
      if (c.state !== 'ready' || !c.count || !c.box || !frustum.intersectsBox(c.box)) continue;
      const dmin = c.box.distanceToPoint(cam);
      let dmax = 0;
      for (let k = 0; k < 8; k++) {
        corner.set(k & 1 ? c.box.max.x : c.box.min.x, k & 2 ? c.box.max.y : c.box.min.y, k & 4 ? c.box.max.z : c.box.min.z);
        dmax = Math.max(dmax, corner.distanceTo(cam));
      }
      for (const L of levels) {
        if (dmax < L.band[0] || dmin > L.band[1]) continue;
        // The far level draws no understory (it stands under the canopy), and beyond THIN a share of the canopy.
        let n = c.count;
        if (L.name === 'far') n = dmin > THIN ? Math.min(c.canopy, Math.ceil(c.canopy * Math.min(1, (THIN / dmin) ** 2 + 0.1))) : c.canopy;
        if (!n) continue;
        L.list.push(c, n);
      }
    }
    // The near and mid levels take only the trees within their band (and
    // SLACK), checked again when the camera has moved SLACK / 2; the far
    // level takes whole chunks (its cards cost little), thinned by rank.
    const SLACK = 8, q = (v) => Math.floor(v / (SLACK / 2));
    const ly = local.y;
    for (const L of levels) {
      const each = L.name !== 'far';
      let sig = each ? Math.imul(q(ex), 73856093) ^ Math.imul(q(ez), 19349663) ^ Math.imul(q(ly), 83492791) : 0, total = 0;
      for (let i = 0; i < L.list.length; i += 2) { const c = L.list[i]; sig = (Math.imul(sig, 31) + c.id * 7919 + L.list[i + 1]) | 0; total += L.list[i + 1]; }
      if (sig === L.sig && (each || total === L.count)) continue;
      L.sig = sig;
      if (total > L.capacity) grow(L, Math.max(total, 2 * L.capacity));
      let o = 0;
      const lo = Math.max(0, L.band[0] - SLACK) ** 2, hi = (L.band[1] + SLACK) ** 2;
      for (let i = 0; i < L.list.length; i += 2) {
        const c = L.list[i], n = L.list[i + 1];
        if (!each) { L.buffer.set(n === c.count ? c.data : c.data.subarray(0, n * STRIDE), o); o += n * STRIDE; continue; }
        const D = c.data;
        for (let k = 0; k < n * STRIDE; k += STRIDE) {
          const dx = D[k] - ex, dy = D[k + 1] - ly, dz = D[k + 2] - ez, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < lo || d2 > hi) continue;
          L.buffer.set(D.subarray(k, k + STRIDE), o);
          o += STRIDE;
        }
      }
      total = o / STRIDE;
      L.count = total;
      L.mesh.geometry.instanceCount = total;
      L.ib.clearUpdateRanges();
      L.ib.addUpdateRange(0, total * STRIDE);
      L.ib.needsUpdate = true;
      uploads += total * STRIDE * 4;
    }
    updateMs = 0.9 * updateMs + 0.1 * (performance.now() - t0);
  }
  let pendingCount = 0, uploads = 0;

  return {
    update,
    materials,
    /** Called with the far level's material once it exists (it needs the renderer). */
    set onMaterial(f) { onMaterial = f; },
    stats: () => ({
      chunks: made, wanted: chunks.size, pending: pendingCount + inFlight, fetched, initMs, updateMs, uploads,
      instances: Object.fromEntries(levels.map((L) => [L.name, L.count])),
      triangles: levels.reduce((s, L) => s + L.count * L.triangles, 0),
    }),
  };
}

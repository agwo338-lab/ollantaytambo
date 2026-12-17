// Terrain v2's forest in the viewer (prototype, ?terrain=v2; ?t2veg=0
// leaves it out). No tree is downloaded: a worker (./worker.js) places the
// trees of each chunk of CHUNK m from the vegetation images the bake wrote
// (layer v) by the seeded pattern of src/shared/terrain2/forest.js, and
// reads their ground, sky and sun from the same tiles. Ten times a second
// the worker is sent the list of chunks wanted within RANGE of the camera,
// nearest and ahead first; it works down the latest list and drops what
// fell off it. Chunks are let go beyond DROP.
//
// One species, three levels, each one instanced draw (./tree.js,
// ./impostor.js, ./material.js):
//   near  0 – BANDS.near   ~1.4k triangles
//   mid   – BANDS.mid      ~150 triangles
//   far   – RANGE          a camera-facing card from the impostor atlas,
//                          thinned beyond THIN by each tree's rank
// handing over by a shared dither within FADE of each boundary. Per frame
// (only when the camera moved or a chunk came or went), the chunks in the
// view (their boxes against the frustum) and in each level's band are
// found. The near and mid levels gather the trees within their band and in
// view (each tree's bounding sphere) into their buffers, again when the
// camera has moved a few metres or turned; the far level keeps a range of
// its buffer per chunk (./slots.js), written when the chunk joins and
// marked dead when it leaves, so a chunk coming in uploads only its own
// trees. Beyond RANGE the ground itself is raised into the canopy
// (src/render/terrainMaterial.js), from 120 m on, so the far forest is the
// canopy's surface and the nearer trees stand out of it.
import * as THREE from 'three';
import { CHUNK } from '../../shared/terrain2/forest.js';
import { createImpostorAtlas } from './impostor.js';
import { createImpostorMaterial, createTreeMaterial } from './material.js';
import { buildTree, H0, W0 } from './tree.js';
import { createSlots } from './slots.js';
import { LEAN_MAX } from '../../shared/terrain2/crown.js';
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
const RENDER_ORDER = { near: -2, mid: -1, far: 1 };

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
  // Chunks by key; state idle | loading | ready. `want` is the id of the request out for
  // it (−1 for none), `id` that of the data it holds.
  const chunks = new Map();
  const keyOf = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
  let fetched = 0, nextId = 0, made = 0, workerBytes = 0, dirty = true;
  // The worker's time per chunk (placing and lighting, after its tiles are in), near (fine) and far,
  // and the time it spent placing chunks on the finest heights for the near chunks' neighbourhoods.
  const work = { fine: { n: 0, ms: 0, max: 0 }, coarse: { n: 0, ms: 0, max: 0 }, place: 0 };
  worker.onmessage = ({ data }) => {
    const c = chunks.get(keyOf(data.cx, data.cz));
    if (data.type === 'dropped') {
      if (c && c.want === data.id) { c.want = -1; if (c.state === 'loading') c.state = 'idle'; streamDirty = true; }
      return;
    }
    fetched = data.bytes;
    workerBytes = data.storeBytes ?? workerBytes;
    if (data.placeMs !== undefined) work.place = data.placeMs;
    if (data.ms !== undefined) { const w = work[data.fine ? 'fine' : 'coarse']; w.n++; w.ms += data.ms; w.max = Math.max(w.max, data.ms); }
    if (!c || c.want !== data.id) return; // let go meanwhile, or asked again
    if (c.far) freeFar(c);
    c.state = 'ready'; c.want = -1; c.id = data.id; c.fine = data.fine; c.data = data.data; c.count = data.count; c.canopy = data.canopy; made++;
    // Its box in the drawn frame, crowns overhanging the chunk by up to 8 m.
    const b = new THREE.Box3(new THREE.Vector3(c.cx * CHUNK - 8, data.ymin - 2, c.cz * CHUNK - 8), new THREE.Vector3((c.cx + 1) * CHUNK + 8, data.ymax + 2, (c.cz + 1) * CHUNK + 8));
    c.box = c.count ? b.applyMatrix4(root.matrixWorld) : null;
    dirty = true;
  };

  // --- Levels -------------------------------------------------------------------------
  const group = new THREE.Group();
  group.name = 'vegetation';
  group.matrixAutoUpdate = false;
  root.add(group);
  group.updateMatrixWorld(true);
  const levels = [];
  let farL = null, reach = null; // the far level; a tree's bounding sphere in the model's frame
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
    // The near and mid levels are drawn before everything else (they hide much of the ground,
    // whose fragments then fail the depth test before they are shaded), the far level after the
    // ground and buildings (which hide many of its cards: those cut out with discard pay for
    // every fragment they cover). three sorts opaque objects by renderOrder, then by material,
    // not by distance; the sky is drawn last (src/render/sky.js). Measured in software rendering:
    // 7–15 % off the frame in forest, nothing elsewhere; the other orders were slower.
    mesh.renderOrder = RENDER_ORDER[name];
    group.add(mesh);
    mesh.updateMatrixWorld(true); // static, in the site's frame (added after the group's matrices were set)
    const L = { name, mesh, band, capacity: 0, buffer: null, sig: -1, count: 0, triangles: geometry.index.count / 3, at: null };
    grow(L, 4096);
    levels.push(L);
    return L;
  }
  /** A buffer of n instances; the first `keep` carried over (the far level's ranges stay where they are). */
  function grow(L, n, keep = 0) {
    const old = L.buffer;
    L.capacity = n;
    L.buffer = new Float32Array(n * STRIDE);
    if (keep) L.buffer.set(old.subarray(0, keep * STRIDE));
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
    farL = makeLevel('far', card, far, [BANDS.mid - FADE.mid, RANGE]);
    farL.slots = createSlots(farL.capacity);
    // A tree's reach in the model's frame: the meshes' bounding spheres, for culling the near and mid levels by tree.
    const s = [model.near, model.mid].map((g) => g.boundingSphere);
    reach = { y: s[0].center.y, r: Math.max(...s.map((b) => b.radius + Math.hypot(b.center.x - s[0].center.x, b.center.y - s[0].center.y, b.center.z - s[0].center.z))), off: Math.max(...s.map((b) => Math.hypot(b.center.x, b.center.z))) };
    initMs = performance.now() - t0;
    onMaterial?.(far);
  }
  let initMs = 0, onMaterial = null;

  // --- The far level's ranges ---------------------------------------------------------
  // Each chunk drawn by the far level holds a range of its buffer with its
  // canopy trees of rank below what the shader keeps at the chunk's nearest
  // point, and those it will keep once the camera is FAR_AHEAD m nearer (so
  // a camera coming closer does not rewrite it every frame); the shader
  // thins each tree at its own distance, so a range holding more than that
  // changes nothing drawn. Ranges are written as chunks join (FAR_BUDGET
  // instances a frame at most, nearest first) and marked dead (a rank no
  // distance keeps) as they leave; once the camera holds still they are
  // packed again with only what each chunk needs (the dead and the spare
  // trees cost a vertex shader run each).
  const FAR_AHEAD = 128, FAR_BUDGET = 12000, DEAD = 1e9;
  const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z); // (Math.hypot is several times slower)
  const keepRank = (d) => (d <= THIN ? Infinity : Math.min(1.08, (THIN / d) ** 2));
  /** The chunk's trees of rank below r: they come first (sorted by rank). */
  function rankCount(c, r) {
    if (r === Infinity) return c.canopy;
    let lo = 0, hi = c.canopy;
    while (lo < hi) { const m = (lo + hi) >> 1; if (c.data[m * STRIDE + 7] < r) lo = m + 1; else hi = m; }
    return lo;
  }
  function markDead(start, n) {
    const B = farL.buffer;
    for (let k = start; k < start + n; k++) B[k * STRIDE + 7] = DEAD;
    farL.ib.addUpdateRange(start * STRIDE, n * STRIDE);
    farL.dirty = true;
  }
  function freeFar(c) {
    farCompact = false;
    farL.slots.free(c.far.start, c.far.n);
    markDead(c.far.start, c.far.n);
    c.far = null;
  }
  /** Writes the chunk's first n trees into a range of the far level's buffer. */
  function placeFar(c, n) {
    const S = farL.slots;
    let start = S.alloc(n);
    if (start < 0) {
      const used = S.end;
      grow(farL, Math.max(2 * farL.capacity, used + n + 4096), used);
      S.grow(farL.capacity - S.capacity);
      farL.full = true;
      start = S.alloc(n);
    }
    farL.buffer.set(c.data.subarray(0, n * STRIDE), start * STRIDE);
    if (!farL.full) farL.ib.addUpdateRange(start * STRIDE, n * STRIDE);
    farL.dirty = true;
    farWritten += n;
    farCompact = false;
    c.far = { start, n };
  }

  // --- Per frame -------------------------------------------------------------------------
  const inv = new THREE.Matrix4(), local = new THREE.Vector3(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
  const localFrustum = new THREE.Frustum(), lpv = new THREE.Matrix4(), forward = new THREE.Vector3(), sphere = new THREE.Sphere();
  const lastView = new THREE.Matrix4(), lastProj = new THREE.Matrix4();
  let updateMs = 0, lastSlow = 0, lastPosted = 0, farWritten = 0, farDeferred = 0, streamDirty = true;
  // Frames the camera has held still; whether the far level's ranges hold just what they need, end to end.
  let still = 0, farCompact = true;
  const STILL = 4;
  const lastStream = { x: Infinity, z: Infinity };

  /** Which chunks are wanted, asked for (nearest and ahead first) and let go. */
  function stream(ex, ez) {
    const want = [];
    const r = Math.ceil(RANGE / CHUNK) + 1, ccx = Math.floor(ex / CHUNK), ccz = Math.floor(ez / CHUNK);
    const fx = forward.x, fz = forward.z, fl = len(fx, fz) || 1;
    for (let cz = ccz - r; cz <= ccz + r; cz++) {
      for (let cx = ccx - r; cx <= ccx + r; cx++) {
        const x0 = cx * CHUNK, z0 = cz * CHUNK;
        if (x0 + CHUNK < bounds.x0 || x0 > bounds.x1 || z0 + CHUNK < bounds.z0 || z0 > bounds.z1) continue;
        const d = len(Math.max(x0 - ex, ex - x0 - CHUNK, 0), Math.max(z0 - ez, ez - z0 - CHUNK, 0));
        if (d > RANGE) continue;
        const key = keyOf(cx, cz);
        let c = chunks.get(key);
        if (!c) chunks.set(key, (c = { cx, cz, state: 'idle', fine: false, data: null, count: 0, canopy: 0, box: null, id: -1, want: -1, wantFine: false, far: null }));
        c.d = d;
        const fine = d < FINE;
        // Not yet asked for; asked for coarse but now near; or held coarse and now well within FINE.
        const upgrade = c.state === 'ready' && !c.fine && d < FINE - 64;
        if (c.state === 'idle' || upgrade || (c.want >= 0 && fine && !c.wantFine)) {
          if (c.want < 0 || (fine && !c.wantFine)) { c.want = nextId++; c.wantFine = fine; }
          if (c.state === 'idle') c.state = 'loading';
        }
        if (c.want < 0) continue;
        // Ahead of the camera first: behind it, as if half as far again.
        const cxm = x0 + CHUNK / 2 - ex, czm = z0 + CHUNK / 2 - ez, cl = len(cxm, czm) || 1;
        want.push(c, d * (1.25 - 0.25 * ((cxm * fx + czm * fz) / (cl * fl))));
      }
    }
    for (const [key, c] of chunks) {
      const d = len(Math.max(c.cx * CHUNK - ex, ex - c.cx * CHUNK - CHUNK, 0), Math.max(c.cz * CHUNK - ez, ez - c.cz * CHUNK - CHUNK, 0));
      if (d > DROP) { if (c.far) freeFar(c); chunks.delete(key); dirty = true; }
      else if (d > RANGE && c.want >= 0) { c.want = -1; if (c.state === 'loading') c.state = 'idle'; }
    }
    const order = [];
    for (let i = 0; i < want.length; i += 2) order.push(i);
    order.sort((a, b) => want[a + 1] - want[b + 1]);
    const list = new Int32Array(order.length * 4);
    order.forEach((i, k) => { const c = want[i]; list.set([c.want, c.cx, c.cz, c.wantFine ? 1 : 0], k * 4); });
    if (list.length || lastPosted) worker.postMessage({ type: 'want', list, eye: { x: ex, z: ez } }, [list.buffer]);
    lastPosted = order.length;
    pendingCount = order.length;
  }

  function update(camera, renderer) {
    if (!far) init(renderer);
    const t0 = performance.now();
    local.copy(camera.position).applyMatrix4(inv.copy(root.matrixWorld).invert());
    const ex = local.x, ez = local.z, ly = local.y;
    camera.getWorldDirection(forward).transformDirection(inv);
    // Ten times a second at most, and only while something is wanted, came or went, or the camera moved.
    if (t0 - lastSlow > 100 && (pendingCount || streamDirty || len(ex - lastStream.x, ez - lastStream.z) > 1)) {
      lastSlow = t0; streamDirty = false; lastStream.x = ex; lastStream.z = ez;
      stream(ex, ez);
    }
    // Nothing to do while the camera holds still and no chunk came or went.
    const moved = !camera.matrixWorldInverse.equals(lastView) || !camera.projectionMatrix.equals(lastProj);
    still = moved ? 0 : still + 1;
    if (!moved && !dirty && farDeferred === 0 && (farCompact || still < STILL)) { finish(t0); return; }
    lastView.copy(camera.matrixWorldInverse); lastProj.copy(camera.projectionMatrix);
    dirty = false;
    // The chunks in view, per level.
    // (As the renderer does: the depth buffer may be reversed, which changes the planes.)
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv, THREE.WebGLCoordinateSystem, camera.reversedDepth);
    localFrustum.setFromProjectionMatrix(lpv.multiplyMatrices(pv, root.matrixWorld), THREE.WebGLCoordinateSystem, camera.reversedDepth);
    const cam = camera.position;
    for (const L of levels) L.list = [];
    const farWant = [];
    for (const c of chunks.values()) {
      let inFar = false;
      if (c.state === 'ready' && c.count && c.box && frustum.intersectsBox(c.box)) {
        const b = c.box, dmin = b.distanceToPoint(cam);
        const dmax = len(Math.max(cam.x - b.min.x, b.max.x - cam.x), Math.max(cam.y - b.min.y, b.max.y - cam.y), Math.max(cam.z - b.min.z, b.max.z - cam.z));
        for (const L of levels) {
          if (dmax < L.band[0] || dmin > L.band[1]) continue;
          if (L === farL) {
            // The far level draws no understory (it stands under the canopy), and beyond THIN a share of the canopy.
            if (!c.canopy) continue;
            inFar = true;
            const need = rankCount(c, keepRank(dmin));
            if (!need) { inFar = false; continue; }
            c.farNeed = need;
            if (!c.far || c.far.n < need) farWant.push(c, rankCount(c, keepRank(dmin - FAR_AHEAD)), dmin);
            else if (c.far.n > 2 * need + 64) {
              // Much more than it needs (the camera went away): give back the tail.
              farL.slots.free(c.far.start + need, c.far.n - need);
              markDead(c.far.start + need, c.far.n - need);
              c.far.n = need;
              farCompact = false;
            }
            continue;
          }
          L.list.push(c);
        }
      }
      if (!inFar && c.far) freeFar(c);
    }
    // The far level: chunks that join or need more trees, nearest first, up to FAR_BUDGET trees a frame.
    const fo = [];
    for (let i = 0; i < farWant.length; i += 3) fo.push(i);
    fo.sort((a, b) => farWant[a + 2] - farWant[b + 2]);
    let budget = FAR_BUDGET;
    farDeferred = 0;
    for (const i of fo) {
      const c = farWant[i], n = farWant[i + 1];
      if (budget <= 0) { farDeferred++; continue; }
      if (c.far) freeFar(c);
      placeFar(c, n);
      budget -= n;
    }
    // The camera has held still for STILL frames: the far level's ranges rewritten end to end
    // with what each chunk needs from here (no gaps, no trees kept for a nearer camera).
    if (still >= STILL && !farCompact && !farWant.length) {
      const S = farL.slots;
      S.clear();
      for (const c of chunks.values()) {
        if (!c.far) continue;
        const start = S.alloc(c.farNeed);
        farL.buffer.set(c.data.subarray(0, c.farNeed * STRIDE), start * STRIDE);
        c.far = { start, n: c.farNeed };
      }
      farL.ib.clearUpdateRanges();
      farL.ib.addUpdateRange(0, S.end * STRIDE);
      farL.dirty = true;
      farCompact = true;
    }
    if (farL.full) { farL.ib.clearUpdateRanges(); farL.full = false; uploads += farL.slots.end * STRIDE * 4; }
    else if (farL.dirty) for (const r of farL.ib.updateRanges) uploads += r.count * 4;
    if (farL.dirty) {
      farL.dirty = false;
      farL.count = farL.slots.end;
      farL.mesh.geometry.instanceCount = farL.count;
      farL.ib.needsUpdate = true;
    }
    // The near and mid levels take only the trees within their band (and
    // SLACK) and in view (their bounding spheres, widened by CONE so that
    // a turn of the head does not rebuild them at once), checked again when
    // the camera has moved SLACK / 2, turned by TURN or the chunks changed.
    const SLACK = 8, CONE = Math.tan((3 * Math.PI) / 180), TURN = Math.cos((2 * Math.PI) / 180), q = (v) => Math.floor(v / (SLACK / 2));
    for (const L of levels) {
      if (L === farL) continue;
      let sig = Math.imul(q(ex), 73856093) ^ Math.imul(q(ez), 19349663) ^ Math.imul(q(ly), 83492791);
      for (const c of L.list) sig = (Math.imul(sig, 31) + c.id * 7919 + c.count) | 0;
      if (sig === L.sig && L.at && forward.dot(L.at) > TURN && L.proj.equals(camera.projectionMatrix)) continue;
      L.sig = sig;
      L.at = (L.at ?? new THREE.Vector3()).copy(forward);
      L.proj = (L.proj ?? new THREE.Matrix4()).copy(camera.projectionMatrix);
      let total = 0;
      for (const c of L.list) total += c.count;
      if (total > L.capacity) grow(L, Math.max(total, 2 * L.capacity));
      let o = 0;
      const lo = Math.max(0, L.band[0] - SLACK) ** 2, hi = (L.band[1] + SLACK) ** 2;
      for (const c of L.list) {
        const D = c.data;
        for (let k = 0; k < c.count * STRIDE; k += STRIDE) {
          const dx = D[k] - ex, dy = D[k + 1] - ly, dz = D[k + 2] - ez, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < lo || d2 > hi) continue;
          // The tree's bounding sphere: the model's, scaled by its width and height, leant and turned anywhere.
          const sxz = D[k + 4] / W0, sy = D[k + 5] / H0;
          sphere.center.set(D[k], D[k + 1] + reach.y * sy, D[k + 2]);
          sphere.radius = reach.r * Math.max(sxz, sy) + reach.off * sxz + LEAN_MAX * D[k + 5] + 1 + CONE * Math.sqrt(d2);
          if (!localFrustum.intersectsSphere(sphere)) continue;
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
    finish(t0);
  }
  function finish(t0) {
    lastUpdateMs = performance.now() - t0;
    updateMs = 0.9 * updateMs + 0.1 * lastUpdateMs;
  }
  let lastUpdateMs = 0, pendingCount = 0, uploads = 0;

  return {
    update,
    materials,
    /** Called with the far level's material once it exists (it needs the renderer). */
    set onMaterial(f) { onMaterial = f; },
    stats: () => ({
      chunks: made, wanted: chunks.size, pending: pendingCount + farDeferred + (farCompact ? 0 : 1), queued: pendingCount, deferred: farDeferred, fetched, initMs, updateMs, lastUpdateMs, uploads,
      work: JSON.parse(JSON.stringify(work)), workerBytes, farWritten,
      chunkBytes: [...chunks.values()].reduce((s, c) => s + (c.data?.byteLength ?? 0), 0),
      bufferBytes: levels.reduce((s, L) => s + L.buffer.byteLength, 0),
      instances: Object.fromEntries(levels.map((L) => [L.name, L.count])),
      triangles: levels.reduce((s, L) => s + L.count * L.triangles, 0),
    }),
  };
}

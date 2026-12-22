// Terrain v2 in the viewer: a site's open ground
// drawn by a clipmap from the image tiles its bake wrote
// (src/shared/terrain2.js, tools/bake/terrain2/).
//
// - Streaming: each layer's tiles are fetched while the camera is within
//   reach of the rings that read them (coarse levels first, then by
//   distance) and let go a little beyond it. Heights are kept as their
//   16-bit steps and light as RGBE bytes, read through tileValue.
// - The clipmap: rings L = Lmin ... LMAX, ring L a grid of RING quads 2^L m
//   apart about the camera (ring L > Lmin leaves a hole for ring L − 1); a
//   roughly constant number of triangles whatever the view. Each level has
//   its images in textures of N nodes a side, addressed modulo N, so when
//   the camera moves only the rows and columns that come into the level are
//   filled (from the finest loaded level of each layer, as fillNode does)
//   and uploaded as rectangles; a tile that comes in refills its own layer
//   where no level read before it covers. Only the heights stay on the CPU.
// - Walking and picking: `heightAt` is the finest ring's surface, from the
//   same values the textures hold; the terrain also stands in the
//   colliders and pickables as an object whose raycast marches along the
//   ray over those heights, so ground, labels, the crosshair and the reader
//   find it like any mesh.
// - The forest (./vegetation/, layer v): the trees are placed from the same
//   tiles in a worker; the rings raise the ground into the canopy with
//   distance (src/render/terrainMaterial.js); the finest two take the
//   crowns' shadows (layer c) near the camera, and the floor elsewhere
//   their mean.
import * as THREE from 'three';
import { createStore, decodeTileCompact, fillNode, readHeader, RING, spacing, TILE, tileValue, triangleHeight } from '../shared/terrain2.js';
import { createTerrainMaterial } from '../render/terrainMaterial.js';
import { createFill } from './fill.js';
import { arcRange, ringIndices, viewArc } from './rings.js';

const tileUrls = {
  ...import.meta.glob('../../baked/*/t2/*.bin', { query: '?url', import: 'default', eager: true }),
  ...import.meta.glob('../../baked/*/*/t2/*.bin', { query: '?url', import: 'default', eager: true }),
};

// Nodes a side of a level's textures: twice a ring's, so that ring L + 1
// is shaded from level L's images, at twice its vertices' density.
const N = 2 * RING + 8;
const PARALLEL = 8, PARALLEL_FIRST = 32; // tile fetches in flight; before the first picture

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * @param info the moment's manifest entry (with `terrain2`)
 * @param root the site's group (its frame in the drawn one)
 * @returns the terrain: { object (pseudo-collider), materials, update(camera), heightAt(x, z), ready, stats() }
 */
export function createTerrain2({ info, root, frame, featureColors, fog, curvature, rock, scene: sceneId, vegetation = true, horizon: land = null }) {
  const T = info.terrain2;
  const levels = T.levels, bounds = T.bounds;
  const tileUrl = (layer, k, tx, tz) => tileUrls[`../../baked/${T.paths[layer]}/${layer}${k}_${tx}_${tz}.bin`] ?? null;
  // The vegetation's images (cover and canopy height) for raising the far ground into the canopy.
  const withV = vegetation && !!levels.v && !!T.tiles.v;
  // The crowns' shadows (layer c, level 0 only; tools/bake/terrain2/crowns.mjs): with the trees only.
  const crowns = withV && levels.c && T.tiles.c ? T.vegetation?.crowns ?? null : null;
  const ALL = [...['h', 'm', 'l', 's'], ...(withV ? ['v'] : []), ...(crowns ? ['c'] : [])];
  // Layer c is read by the finest two rings (their finer images are level 0's).
  const layersOf = (L) => (L === 0 ? ALL : ALL.filter((l) => l !== 'c'));
  const store = createStore();
  const LMAX = Math.ceil(Math.log2(Math.max(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0) / (RING / 2)));

  // --- Tiles ----------------------------------------------------------------
  const catalogue = [];
  for (const [layer, byLevel] of Object.entries(T.tiles)) {
    if (!ALL.includes(layer)) continue;
    const ks = levels[layer];
    for (const [kk, list] of Object.entries(byLevel)) {
      const k = +kk, w = TILE * spacing(k), at = ks.indexOf(k);
      // The rings that read this level: from just above the next finer stored level to just below the next coarser.
      const lo = at > 0 ? ks[at - 1] + 1 : 0, hi = layer === 'c' ? k : at < ks.length - 1 ? ks[at + 1] - 1 : LMAX;
      for (const [tx, tz] of list) {
        const url = tileUrls[`../../baked/${T.paths[layer]}/${layer}${k}_${tx}_${tz}.bin`];
        if (!url) continue;
        catalogue.push({ layer, k, tx, tz, url, lo, hi, x0: tx * w, x1: (tx + 1) * w, z0: tz * w, z1: (tz + 1) * w, state: 'idle', reach: (RING / 2) * spacing(hi) * 1.25 + spacing(k) * 4 });
      }
    }
  }
  // How far about the eye the crown level's tiles reach (all of them alike).
  const crownReach = crowns ? catalogue.find((t) => t.layer === 'c')?.reach ?? 0 : 0;
  let inFlight = 0, loadedBytes = 0, loadedCount = 0, wantCount = 0;
  const dirty = []; // rects (site m) whose tiles came or went
  const waiting = new Set();
  function wanted(t, eye, Lmin) {
    if (t.hi < Lmin) return false;
    const d = Math.max(t.x0 - eye.x, eye.x - t.x1, t.z0 - eye.z, eye.z - t.z1, 0);
    return d < t.reach;
  }
  async function load(t) {
    t.state = 'loading'; inFlight++;
    try {
      const buf = new Uint8Array(await (await fetch(t.url)).arrayBuffer());
      loadedBytes += buf.length;
      const head = readHeader(buf);
      // Heights kept as their 16-bit steps and light as RGBE bytes (read as
      // decoded by tileValue): half and a third of the decoded floats.
      const values = decodeTileCompact(head, await inflate(buf.subarray(16)));
      if (t.state !== 'loading') return; // let go meanwhile
      store.set(t.layer, t.k, t.tx, t.tz, values);
      t.state = 'loaded'; loadedCount++;
      if (land && t.layer === 'h' && t.k === HORIZON_K) addToHorizon(t, values);
      dirty.push(t);
    } catch (e) {
      console.warn('terrain2: tile', t.url, e);
      t.state = 'failed';
    } finally { inFlight--; }
  }
  // The ground for the horizon (src/render/horizon.js): the coarsest level but one, whose few tiles are all
  // in while the eye is over the tile. Its nodes are means over some 64 m, so each is taken BELOW m lower.
  const HORIZON_K = levels.h[Math.max(0, levels.h.length - 2)], BELOW = 10;
  function addToHorizon(t, values) {
    const s = spacing(t.k), out = [];
    for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
      const x = t.x0 + i * s, z = t.z0 + j * s;
      if (x < bounds.x0 || x > bounds.x1 || z < bounds.z0 || z > bounds.z1) continue;
      out.push(frame.x + frame.scaleX * x, tileValue(values, j * TILE + i, 0, 1) - BELOW, frame.z + z);
    }
    land.add(Float32Array.from(out), 3, { x: 1, y: 1, z: 1 }, { x: 0, y: 0, z: 0 }, s);
  }
  function stream(eye, Lmin, parallel = PARALLEL) {
    const want = [];
    for (const t of catalogue) {
      const w = wanted(t, eye, Lmin);
      if (w && t.state === 'idle') want.push(t);
      else if (!w && t.state === 'loaded') {
        const d = Math.max(t.x0 - eye.x, eye.x - t.x1, t.z0 - eye.z, eye.z - t.z1, 0);
        // Let go a little beyond reach. The level windows keep its values
        // where they hold them (finer than what would replace them); a tile
        // that comes in later over them refills them, and the finest ring's
        // heights (heightAt) lie well within reach.
        if (d > 1.5 * t.reach + 64) { store.delete(t.layer, t.k, t.tx, t.tz); t.state = 'idle'; loadedCount--; }
      }
    }
    // Coarse levels first, then the nearest.
    want.sort((a, b) => b.k - a.k || (Math.abs((a.x0 + a.x1) / 2 - eye.x) + Math.abs((a.z0 + a.z1) / 2 - eye.z)) - (Math.abs((b.x0 + b.x1) / 2 - eye.x) + Math.abs((b.z0 + b.z1) / 2 - eye.z)));
    const started = [];
    for (const t of want) {
      if (inFlight >= parallel) break;
      started.push(load(t));
    }
    wantCount = want.length - started.length;
    return { pending: want.length, started };
  }

  // --- Level textures --------------------------------------------------------
  const order = (layer, L) => [...levels[layer].filter((k) => k <= L).reverse(), ...levels[layer].filter((k) => k > L)];
  // Only the heights are kept on the CPU (the normals are taken from them);
  // the other images are written into rectangles that are uploaded and let
  // go, the textures' storage allocated empty on the GPU.
  // Each image is one array texture, a layer a level: a graphics card reads
  // 16 textures in a shader (WebGL 2 promises no more), and with a texture a
  // level the rings' shader read 17 (tools/review/limits.mjs counts them).
  const tex = (format, type, filter, internal = null, depth = LMAX + 1) => {
    const t = new THREE.DataArrayTexture(null, N, N, depth);
    t.format = format;
    t.type = type;
    t.magFilter = t.minFilter = filter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    t.unpackAlignment = 1;
    if (internal) t.internalFormat = internal;
    t.source.dataReady = false;
    t.needsUpdate = true;
    return t;
  };
  const images = {
    H: tex(THREE.RedFormat, THREE.FloatType, THREE.NearestFilter, 'R32F'),
    A: tex(THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter), // sRGB albedo, code
    N: tex(THREE.RGFormat, THREE.FloatType, THREE.LinearFilter, 'RG16F'), // the normal's x, z
    L: tex(THREE.RGBAFormat, THREE.FloatType, THREE.LinearFilter, 'RGBA16F'), // sky and bounce light
    W: tex(THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter), // wet, rock, hollow
    S: tex(THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter), // the sun's distance field
    V: tex(THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter), // canopy cover, height, class
    C: crowns ? tex(THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter, null, 1) : null, // the crowns' shadows (level 0)
  };
  const lv = [];
  for (let L = 0; L <= LMAX; L++) {
    const h = new Float32Array(N * N).fill(NaN);
    lv.push({
      L, c: null, h,
      // What changed since the last upload: { tex, data, w, i0, i1, j0, j1 }
      // (data w nodes wide from node (i0, j0); the heights' straight from h).
      rects: [],
    });
  }
  const wrap = (i) => ((i % N) + N) % N;

  const fillLayer = createFill(store, levels, bounds);
  // The stands' height is stored on the vegetation's coarsest level only (src/shared/terrain2/forest.js).
  const fillHeight = withV ? createFill(store, { ...levels, v: levels.v.slice(-1) }, bounds) : null;

  /**
   * Fills level L's textures over its nodes i0 ≤ i < i1, j0 ≤ j < j1 (inside
   * its window) from `layers` (all by default; the normals follow the
   * heights).
   */
  function fillRect(V, i0, i1, j0, j1, layers = layersOf(V.L)) {
    if (i1 <= i0 || j1 <= j0) return;
    const w = i1 - i0, n = w * (j1 - j0);
    for (const layer of layers) {
      const X = fillLayer(layer, V.L, i0, i1, j0, j1);
      if (layer === 'h') {
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) V.h[wrap(j) * N + wrap(i)] = X[(j - j0) * w + (i - i0)];
        V.rects.push({ tex: images.H, data: null, i0, i1, j0, j1 });
        normals(V, i0, i1, j0, j1);
      } else if (layer === 'm') {
        const A = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
        for (let o = 0; o < n; o++) {
          for (let c = 0; c < 4; c++) A[o * 4 + c] = X[o * 7 + c];
          W[o * 4] = X[o * 7 + 4]; W[o * 4 + 1] = X[o * 7 + 6]; // wet, rock
          W[o * 4 + 2] = Number.isNaN(X[o * 7 + 5]) ? 127 : X[o * 7 + 5]; // hollow (none: below 0.5)
        }
        V.rects.push({ tex: images.A, data: A, w, i0, i1, j0, j1 }, { tex: images.W, data: W, w, i0, i1, j0, j1 });
      } else if (layer === 'l') {
        const D = new Float32Array(n * 4);
        for (let o = 0; o < n; o++) for (let c = 0; c < 3; c++) D[o * 4 + c] = Number.isNaN(X[o * 3 + c]) ? 0 : X[o * 3 + c];
        V.rects.push({ tex: images.L, data: D, w, i0, i1, j0, j1 });
      } else if (layer === 'v') {
        // Cover (r), the stand's height (g), class (b).
        const Hs = fillHeight('v', V.L, i0, i1, j0, j1), D = new Uint8Array(n * 4);
        for (let o = 0; o < n; o++) {
          D[o * 4] = Number.isNaN(X[o * 3 + 1]) ? 0 : Math.round(X[o * 3 + 1]);
          D[o * 4 + 1] = Number.isNaN(Hs[o * 3 + 2]) ? 0 : Math.round(Hs[o * 3 + 2]);
          D[o * 4 + 2] = Number.isNaN(X[o * 3]) ? 0 : Math.round(X[o * 3]);
        }
        V.rects.push({ tex: images.V, data: D, w, i0, i1, j0, j1 });
      } else {
        // The sun's field, or the crowns' (none stored: no crown shades).
        const D = new Uint8Array(n);
        for (let o = 0; o < n; o++) D[o] = Number.isNaN(X[o]) ? 255 : X[o];
        V.rects.push({ tex: layer === 'c' ? images.C : images.S, data: D, w, i0, i1, j0, j1 });
      }
    }
  }

  /** The normals over the rectangle and a node round it (inside the window), from the heights. */
  function normals(V, i0, i1, j0, j1) {
    const s = spacing(V.L), [ci, cj] = V.c, lo = (c) => c - N / 2, hi = (c) => c + N / 2 - 1;
    const a0 = Math.max(lo(ci), i0 - 1), a1 = Math.min(hi(ci), i1) + 1, b0 = Math.max(lo(cj), j0 - 1), b1 = Math.min(hi(cj), j1) + 1;
    const w = a1 - a0, D = new Float32Array(w * (b1 - b0) * 2), h = V.h;
    // Texel of each column and row offset of each row from a0 − 1 and b0 − 1, clamped to the window.
    const col = new Int32Array(w + 2), row = new Int32Array(b1 - b0 + 2);
    for (let i = 0; i < w + 2; i++) col[i] = wrap(Math.min(hi(ci), Math.max(lo(ci), a0 - 1 + i)));
    for (let j = 0; j < b1 - b0 + 2; j++) row[j] = wrap(Math.min(hi(cj), Math.max(lo(cj), b0 - 1 + j))) * N;
    for (let j = 0; j < b1 - b0; j++) {
      const r = row[j + 1], rn = row[j], rs = row[j + 2];
      for (let i = 0; i < w; i++) {
        const c = col[i + 1];
        const gx = (h[r + col[i + 2]] - h[r + col[i]]) / (2 * s), gz = (h[rs + c] - h[rn + c]) / (2 * s);
        const l = Math.hypot(gx, 1, gz) || 1, o = (j * w + i) * 2;
        D[o] = Number.isFinite(gx) ? -gx / l : 0;
        D[o + 1] = Number.isFinite(gz) ? -gz / l : 0;
      }
    }
    V.rects.push({ tex: images.N, data: D, w, i0: a0, i1: a1, j0: b0, j1: b1 });
  }

  /**
   * Whether level k of `layer` is all loaded over x0..x1, z0..z1 (site m),
   * so that nothing coarser in fillLayer's order is read there.
   */
  function covered(layer, k, x0, x1, z0, z1) {
    const w = TILE * spacing(k);
    for (let tz = Math.floor(z0 / w); tz <= Math.floor(z1 / w); tz++) {
      for (let tx = Math.floor(x0 / w); tx <= Math.floor(x1 / w); tx++) if (!store.has(layer, k, tx, tz)) return false;
    }
    return true;
  }

  /** Refills the level windows a tile that came or went is read in. */
  function refill(t) {
    for (const V of lv) {
      if (!V.c || !layersOf(V.L).includes(t.layer)) continue;
      const s = spacing(V.L), pad = 3 * spacing(t.k);
      const i0 = Math.max(V.c[0] - N / 2, Math.floor((t.x0 - pad) / s)), i1 = Math.min(V.c[0] + N / 2, Math.ceil((t.x1 + pad) / s));
      const j0 = Math.max(V.c[1] - N / 2, Math.floor((t.z0 - pad) / s)), j1 = Math.min(V.c[1] + N / 2, Math.ceil((t.z1 + pad) / s));
      if (i1 <= i0 || j1 <= j0) continue;
      // Not where a level read before this one (fillLayer's order) covers
      // the rectangle (and the filter's reach about it).
      const ks = order(t.layer, V.L), x0 = i0 * s - s, x1 = (i1 - 1) * s + s, z0 = j0 * s - s, z1 = (j1 - 1) * s + s;
      let skip = false;
      // (The vegetation's height comes from its coarsest level whatever covers it.)
      for (const k of t.layer === 'v' ? [] : ks) {
        if (k === t.k) break;
        if (covered(t.layer, k, x0, x1, z0, z1)) { skip = true; break; }
      }
      if (!skip) fillRect(V, i0, i1, j0, j1, [t.layer]);
    }
  }

  // Uploads what changed in level V's images, each rectangle split where it wraps.
  const box = new THREE.Box2(), at2 = new THREE.Vector3();
  const src = { isDataTexture: true, image: { data: null, width: 0, height: 0 } };
  let uploaded = 0;
  function upload(V, renderer) {
    for (const { tex: t, data, w, i0, i1, j0, j1 } of V.rects) {
      src.image.data = data ?? V.h; src.image.width = data ? w : N; src.image.height = data ? j1 - j0 : N;
      for (const [a0, a1] of splitWrap(i0, i1)) for (const [b0, b1] of splitWrap(j0, j1)) {
        // Where the piece starts in the source: the rectangle's own data, or h itself.
        if (data) { const da = (a0 - wrap(i0) + N) % N, db = (b0 - wrap(j0) + N) % N; box.min.set(da, db); box.max.set(da + a1 - a0, db + b1 - b0); }
        else { box.min.set(a0, b0); box.max.set(a1, b1); }
        at2.set(a0, b0, V.L);
        renderer.copyTextureToTexture(src, t, box, at2);
        uploaded += (a1 - a0) * (b1 - b0);
      }
    }
    V.rects.length = 0;
    src.image.data = null;
  }
  // [i0, i1) in nodes as ranges of texels [a, b) that do not wrap.
  function splitWrap(i0, i1) {
    const a = wrap(i0), b = a + Math.min(N, i1 - i0);
    return b <= N ? [[a, b]] : [[a, N], [0, b - N]];
  }

  /** Moves level L's window to centre c (its nodes), filling what came in. */
  function recentre(V, c) {
    const old = V.c;
    V.c = c;
    const [ci, cj] = c, i0 = ci - N / 2, i1 = ci + N / 2, j0 = cj - N / 2, j1 = cj + N / 2;
    if (!old || Math.abs(old[0] - ci) >= N || Math.abs(old[1] - cj) >= N) { fillRect(V, i0, i1, j0, j1); return; }
    const oi0 = old[0] - N / 2, oi1 = old[0] + N / 2, oj0 = old[1] - N / 2, oj1 = old[1] + N / 2;
    // Columns that came in (full height), then rows (the remaining width).
    if (i0 < oi0) fillRect(V, i0, oi0, j0, j1);
    if (i1 > oi1) fillRect(V, oi1, i1, j0, j1);
    const ki0 = Math.max(i0, oi0), ki1 = Math.min(i1, oi1);
    if (j0 < oj0) fillRect(V, ki0, ki1, j0, oj0);
    if (j1 > oj1) fillRect(V, ki0, ki1, oj1, j1);
  }

  // --- Rings ------------------------------------------------------------------
  const G = RING + 1;
  // The vertex's place in the ring (x, z; 0..RING) as its position.
  const gridAttr = new Float32Array(G * G * 3);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) gridAttr.set([i, 0, j], (j * G + i) * 3);
  const { indices, whole, holed } = ringIndices();
  const gridBuf = new THREE.BufferAttribute(gridAttr, 3);
  const indexBuf = new THREE.BufferAttribute(indices, 1);
  const holes = T.holes;
  const holeBits = Uint8Array.from(atob(holes.bits), (ch) => ch.charCodeAt(0));
  const holeData = new Uint8Array(holes.width * holes.height);
  for (let i = 0; i < holeData.length; i++) holeData[i] = (holeBits[i >> 3] >> (i & 7)) & 1 ? 255 : 0;
  const holeTex = new THREE.DataTexture(holeData, holes.width, holes.height, THREE.RedFormat, THREE.UnsignedByteType);
  holeTex.magFilter = holeTex.minFilter = THREE.NearestFilter;
  holeTex.needsUpdate = true;
  // How near a hole is: 1 in it and in the next cell, down to 0 two cells further, between cells linearly. The ground is
  // raised into the canopy only clear of the holes, or one would look in under its edge.
  const nearData = new Uint8Array(holeData.length);
  for (let r = 0; r < holes.height; r++) for (let c = 0; c < holes.width; c++) {
    let d = 9;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const cc = c + a, rr = r + b;
      if (cc >= 0 && rr >= 0 && cc < holes.width && rr < holes.height && holeData[rr * holes.width + cc]) d = Math.min(d, Math.max(Math.abs(a), Math.abs(b)));
    }
    nearData[r * holes.width + c] = d <= 1 ? 255 : d === 2 ? 128 : 0;
  }
  const holeNear = new THREE.DataTexture(nearData, holes.width, holes.height, THREE.RedFormat, THREE.UnsignedByteType);
  holeNear.magFilter = holeNear.minFilter = THREE.LinearFilter;
  holeNear.unpackAlignment = 1;
  holeNear.needsUpdate = true;
  const inHole = (x, z) => {
    const c = Math.floor((x - holes.x0) / holes.cell), r = Math.floor((z - holes.z0) / holes.cell);
    return c >= 0 && r >= 0 && c < holes.width && r < holes.height && holeData[r * holes.width + c] > 0;
  };
  const codeData = new Uint8Array(256 * 4);
  T.codes.forEach((f, i) => { codeData[i * 4] = f & 255; codeData[i * 4 + 1] = f >> 8; });
  const codeTex = new THREE.DataTexture(codeData, 256, 1);
  codeTex.needsUpdate = true;

  const group = new THREE.Group();
  group.name = 'terrain2';
  group.matrixAutoUpdate = false;
  root.add(group);
  const materials = [];
  let Lmin = 0, inside = true, hidden = false; // whether the eye is over the tile; whether nothing of it shows
  const ringAt = lv.map(() => 0);
  const rings = lv.map((V) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', gridBuf);
    geometry.setIndex(indexBuf);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    const material = createTerrainMaterial({
      lighting: info.lighting, sunDirection: info.sun.direction, rock, fog, featureColors, codes: codeTex,
      holes: { texture: holeTex, near: holeNear, ...holes }, bounds, frame, curvature, N,
      vegetation: withV ? T.vegetation.params : null, crowns, detail: T.detail,
    });
    // Heights: this level's, morphing to the next; images: the level below's
    // (twice as fine), blending into this level's where the heights morph.
    const C = lv[Math.min(LMAX, V.L + 1)], F = lv[Math.max(0, V.L - 1)];
    const u = material.uniforms;
    u.spacing.value = spacing(V.L);
    u.morphs.value = V.L < LMAX ? 1 : 0;
    u.layers.value.set(F.L, V.L, C.L);
    for (const k of ['H', 'A', 'N', 'L', 'S', 'W', 'V']) u[`im${k}`].value = images[k];
    u.shadeSpacing.value = spacing(F.L);
    // The crowns' shadows: the finest two rings' finer images.
    if (crowns && F.L === 0) u.imC.value = images.C;
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.name = `terrain2 ring ${V.L}`;
    mesh.raycast = () => {}; // the pseudo-collider answers for the terrain
    // Of a ring about the eye, only the quads on the bearings in view (./rings.js).
    mesh.onBeforeRender = (renderer, scene, camera) => {
      const v = mesh.userData.list, [start, count] = V.L > Lmin && inside ? arcRange(v, viewArc(camera)) : [v.start, v.count];
      geometry.setDrawRange(start, count);
    };
    // Drawn in turn with the tiles and the trees (src/main.js, setOpaqueSort), after what stands on it.
    mesh.userData.at = { distanceToSquared: () => ringAt[V.L] ** 2 };
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });
  group.updateMatrixWorld(true);

  // --- Heights for walking --------------------------------------------------------
  const fill0 = (i, j) => fillNode(store, 'h', levels.h, 0, i, j) ?? NaN;
  const inBounds = (x, z) => x >= bounds.x0 && x <= bounds.x1 && z >= bounds.z0 && z <= bounds.z1;
  /** The ground at (x, z), site m: the finest ring's surface; null off the tile, in the llaqta's patch, or before its tiles load. */
  function heightAt(x, z) {
    if (!inBounds(x, z) || inHole(x, z)) return null;
    const h = triangleHeight(fill0, x, z, 1);
    return Number.isFinite(h) ? h : null;
  }
  function featureAt(x, z) {
    const code = fillNode(store, 'm', levels.m, 0, Math.round(x), Math.round(z), 3);
    return code === undefined ? null : T.codes[Math.round(code)] ?? null;
  }

  // The terrain among the colliders: a raycast marching over heightAt.
  const object = new THREE.Object3D();
  object.name = 'terrain2';
  object.userData = { scene: sceneId, collide: 'ground' };
  const inv = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3(), p = new THREE.Vector3();
  object.raycast = (raycaster, intersects) => {
    inv.copy(root.matrixWorld).invert();
    o.copy(raycaster.ray.origin).applyMatrix4(inv);
    d.copy(raycaster.ray.direction).transformDirection(inv); // the frame's x scale is within 0.04 %
    const far = raycaster.far, near = raycaster.near;
    const at = (t) => p.copy(o).addScaledVector(d, t);
    let hit = null;
    if (Math.abs(d.y) > 0.9999) {
      // Straight down (or up): one look.
      const h = heightAt(o.x, o.z);
      if (h !== null && d.y < 0 && o.y >= h && o.y - h <= far && o.y - h >= near) hit = o.y - h;
    } else {
      let t = near, prev = near, steps = 0;
      while (t <= far && steps++ < 800) {
        at(t);
        const h = heightAt(p.x, p.z);
        if (h !== null && p.y <= h) {
          let a = prev, b = t;
          for (let k = 0; k < 12; k++) { const m = (a + b) / 2; at(m); const hm = heightAt(p.x, p.z); if (hm !== null && p.y <= hm) b = m; else a = m; }
          hit = b;
          break;
        }
        prev = t;
        t += Math.max(0.5, Math.min(200, h === null ? 20 : (p.y - h) * 0.5));
      }
    }
    if (hit === null) return;
    at(hit);
    const point = p.clone().applyMatrix4(root.matrixWorld);
    intersects.push({ distance: point.distanceTo(raycaster.ray.origin), point, object, face: null, feature: featureAt(p.x, p.z) });
  };

  // --- Per frame -------------------------------------------------------------------
  let lastEye = null;
  // Seen from outside the tile, the land in front of it may hide all of it: whether the horizon
  // (src/render/horizon.js) does is asked for the tile in SPLIT² squares, each as high as the coarsest
  // level's heights there and PEAK m, what that level's filter may take off a summit and the canopy adds.
  const SPLIT = 4, PEAK = 400;
  let squares = null, squaresOf = -1;
  function hiddenBy(horizon) {
    const V = lv[LMAX], s = spacing(LMAX);
    if (!V.c || wantCount + inFlight) return false;
    if (squaresOf !== loadedCount) {
      squaresOf = loadedCount;
      squares = [];
      const w = (bounds.x1 - bounds.x0) / SPLIT, d = (bounds.z1 - bounds.z0) / SPLIT;
      for (let r = 0; r < SPLIT; r++) for (let c = 0; c < SPLIT; c++) {
        const x0 = bounds.x0 + c * w, z0 = bounds.z0 + r * d;
        let top = -Infinity;
        for (let j = Math.floor(z0 / s); j <= Math.ceil((z0 + d) / s); j++) for (let i = Math.floor(x0 / s); i <= Math.ceil((x0 + w) / s); i++) {
          const h = V.h[wrap(j) * N + wrap(i)];
          if (h > top) top = h; else if (!(h <= top)) return (squares = null, squaresOf = -1, false); // not all in yet
        }
        squares.push({ x0: frame.x + frame.scaleX * x0, x1: frame.x + frame.scaleX * (x0 + w), z0: frame.z + z0, z1: frame.z + z0 + d, top: top + PEAK });
      }
    }
    return !!squares && squares.every((q) => horizon.hides(q));
  }
  const local = new THREE.Vector3();
  function update(camera, renderer = null, horizon = null) {
    local.copy(camera.position).applyMatrix4(inv.copy(root.matrixWorld).invert());
    const eye = { x: Math.min(bounds.x1, Math.max(bounds.x0, local.x)), z: Math.min(bounds.z1, Math.max(bounds.z0, local.z)) };
    const out = Math.hypot(local.x - eye.x, local.z - eye.z);
    const g = heightAt(eye.x, eye.z);
    const clearance = Math.max(out, g === null ? 0 : local.y - g);
    // The finest ring drawn: 1 m on the ground, coarser with height (each
    // ring spans 64 of its spacings either side of the camera).
    Lmin = Math.max(0, Math.min(LMAX, Math.floor(Math.log2(Math.max(1, clearance) / 100))));
    lastEye = eye;
    inside = out === 0;
    hidden = out > 2000 && !!horizon && hiddenBy(horizon);
    stream(eye, Lmin);
    if (crowns) crownWin.value.set(N, Lmin === 0 ? crownReach : 0, eye.x, eye.z);
    // Tiles that came in: fill the levels they touch.
    while (dirty.length) refill(dirty.pop());
    for (let L = 0; L <= LMAX; L++) {
      const V = lv[L], s = spacing(L);
      const c = [Math.round(eye.x / (2 * s)) * 2, Math.round(eye.z / (2 * s)) * 2];
      if (L >= Lmin - 1 && (!V.c || c[0] !== V.c[0] || c[1] !== V.c[1])) recentre(V, c);
      if (V.rects.length && renderer) upload(V, renderer);
      const mesh = rings[L];
      mesh.visible = L >= Lmin && !!V.c && !hidden;
      if (!mesh.visible) continue;
      const u = mesh.material.uniforms;
      u.centre.value.set(V.c[0], V.c[1]);
      u.eye.value.set(eye.x, eye.z);
      // Layer c's tiles are loaded within their reach of the eye while the finest ring is drawn.
      u.crownReach.value = crowns && Lmin === 0 && L <= 1 ? crownReach : 0;
      let v = whole;
      if (L > Lmin) {
        const F = lv[L - 1].c, ox = F[0] / 2 - V.c[0], oz = F[1] / 2 - V.c[1];
        v = holed[(oz + 1) * 3 + (ox + 1)];
      }
      mesh.userData.list = v;
      ringAt[L] = (RING / 2) * s;
      mesh.geometry.setDrawRange(v.start, v.count);
    }
  }

  /** Resolves when the tiles wanted at `p` (site m) are in. */
  async function ready(p) {
    const eye = { x: Math.min(bounds.x1, Math.max(bounds.x0, p.x)), z: Math.min(bounds.z1, Math.max(bounds.z0, p.z)) };
    for (;;) {
      const { pending, started } = stream(eye, 0, PARALLEL_FIRST);
      if (!pending && !inFlight) break;
      if (started.length) await Promise.race(started); else await new Promise((r) => setTimeout(r, 20));
    }
  }

  // The crowns' shadows on the site's built parts (src/render/bakedMaterial.js,
  // CROWNS): every material attached shares one window uniform, set per frame.
  const crownWin = { value: new THREE.Vector4(N, 0, 0, 0) };
  const crownBox = { value: new THREE.Vector4(...(T.detail ? [T.detail.x0, T.detail.z0, T.detail.x1, T.detail.z1] : [0, 0, 0, 0])) };
  function attachCrowns(material) {
    if (!crowns || !material.uniforms?.sunDir) return;
    material.defines = { ...material.defines, CROWNS: 1 };
    Object.assign(material.uniforms, { crownMap: { value: images.C }, crownHeights: { value: images.H }, crownLight: { value: images.L }, crownWin, crownBox });
    material.needsUpdate = true;
  }

  return {
    object, materials, update, heightAt, featureAt, ready, LMAX, tileUrl, attachCrowns,
    get Lmin() { return Lmin; },
    stats: () => ({ tiles: loadedCount, pending: wantCount + inFlight, bytes: loadedBytes, Lmin, eye: lastEye, uploaded,
      storeBytes: [...store.tiles.values()].reduce((s, t) => s + (t.byteLength ?? 0), 0),
      levelBytes: lv.reduce((s, V) => s + V.h.byteLength, 0),
      triangles: rings.reduce((s, m) => s + (m.visible ? m.geometry.drawRange.count / 3 : 0), 0),
      gpuBytes: lv.length * N * N * (4 + 4 + 4 + 8 + 4 + 1 + (withV ? 4 : 0)) + (crowns ? N * N : 0) + gridAttr.byteLength + indices.length * 2 }),
  };
}

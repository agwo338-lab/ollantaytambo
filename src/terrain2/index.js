// Terrain v2 in the viewer (prototype, ?terrain=v2): a site's open ground
// drawn by a clipmap from the image tiles its bake wrote
// (src/shared/terrain2.js, tools/bake/terrain2/).
//
// - Streaming: each layer's tiles are fetched while the camera is within
//   reach of the rings that read them (coarse levels first, then by
//   distance) and let go well beyond it.
// - The clipmap: rings L = Lmin ... LMAX, ring L a grid of RING quads 2^L m
//   apart about the camera (ring L > Lmin leaves a hole for ring L − 1); a
//   roughly constant number of triangles whatever the view. Each level has
//   its images in textures of N nodes a side, addressed modulo N, so when
//   the camera moves only the rows and columns that come into the level are
//   filled (from the finest loaded level of each layer, as fillNode does)
//   and the textures uploaded again.
// - Walking and picking: `heightAt` is the finest ring's surface, from the
//   same values the textures hold; the terrain also stands in the
//   colliders and pickables as an object whose raycast marches along the
//   ray over those heights, so ground, labels, the crosshair and the reader
//   find it like any mesh.
// Instanced rocks and vegetation (the next stage) will read the same store.
import * as THREE from 'three';
import { cr, createStore, decodeTile, fillNode, LAYERS, readHeader, RING, spacing, TILE, triangleHeight } from '../shared/terrain2.js';
import { createTerrainMaterial } from '../render/terrainMaterial.js';

const tileUrls = {
  ...import.meta.glob('../../baked/*/t2/*.bin', { query: '?url', import: 'default', eager: true }),
  ...import.meta.glob('../../baked/*/*/t2/*.bin', { query: '?url', import: 'default', eager: true }),
};

// Nodes a side of a level's textures: twice a ring's, so that ring L + 1
// is shaded from level L's images, at twice its vertices' density.
const N = 2 * RING + 8;
const PARALLEL = 8; // tile fetches in flight

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * @param info the moment's manifest entry (with `terrain2`)
 * @param root the site's group (its frame in the drawn one)
 * @returns the terrain: { object (pseudo-collider), materials, update(camera), heightAt(x, z), ready, stats() }
 */
export function createTerrain2({ info, root, frame, featureColors, fog, curvature, rock, scene: sceneId }) {
  const T = info.terrain2;
  const levels = T.levels, bounds = T.bounds;
  const store = createStore();
  const LMAX = Math.ceil(Math.log2(Math.max(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0) / (RING / 2)));

  // --- Tiles ----------------------------------------------------------------
  const catalogue = [];
  for (const [layer, byLevel] of Object.entries(T.tiles)) {
    const ks = levels[layer];
    for (const [kk, list] of Object.entries(byLevel)) {
      const k = +kk, w = TILE * spacing(k), at = ks.indexOf(k);
      // The rings that read this level: from just above the next finer stored level to just below the next coarser.
      const lo = at > 0 ? ks[at - 1] + 1 : 0, hi = at < ks.length - 1 ? ks[at + 1] - 1 : LMAX;
      for (const [tx, tz] of list) {
        const url = tileUrls[`../../baked/${T.paths[layer]}/${layer}${k}_${tx}_${tz}.bin`];
        if (!url) continue;
        catalogue.push({ layer, k, tx, tz, url, lo, hi, x0: tx * w, x1: (tx + 1) * w, z0: tz * w, z1: (tz + 1) * w, state: 'idle', reach: (RING / 2) * spacing(hi) * 1.25 + spacing(k) * 4 });
      }
    }
  }
  let inFlight = 0, loadedBytes = 0, loadedCount = 0;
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
      const values = decodeTile(head, await inflate(buf.subarray(16)));
      if (t.state !== 'loading') return; // let go meanwhile
      store.set(t.layer, t.k, t.tx, t.tz, values);
      t.state = 'loaded'; loadedCount++;
      dirty.push(t);
    } catch (e) {
      console.warn('terrain2: tile', t.url, e);
      t.state = 'failed';
    } finally { inFlight--; }
  }
  function stream(eye, Lmin) {
    const want = [];
    for (const t of catalogue) {
      const w = wanted(t, eye, Lmin);
      if (w && t.state === 'idle') want.push(t);
      else if (!w && t.state === 'loaded') {
        const d = Math.max(t.x0 - eye.x, eye.x - t.x1, t.z0 - eye.z, eye.z - t.z1, 0);
        if (d > 2 * t.reach + 500) { store.delete(t.layer, t.k, t.tx, t.tz); t.state = 'idle'; loadedCount--; }
      }
    }
    // Coarse levels first, then the nearest.
    want.sort((a, b) => b.k - a.k || (Math.abs((a.x0 + a.x1) / 2 - eye.x) + Math.abs((a.z0 + a.z1) / 2 - eye.z)) - (Math.abs((b.x0 + b.x1) / 2 - eye.x) + Math.abs((b.z0 + b.z1) / 2 - eye.z)));
    const started = [];
    for (const t of want) {
      if (inFlight >= PARALLEL) break;
      started.push(load(t));
    }
    return { pending: want.length, started };
  }

  // --- Level textures --------------------------------------------------------
  const order = (layer, L) => [...levels[layer].filter((k) => k <= L).reverse(), ...levels[layer].filter((k) => k > L)];
  const tex = (data, format, type, filter, internal = null) => {
    const t = new THREE.DataTexture(data, N, N, format, type);
    t.magFilter = t.minFilter = filter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    if (internal) t.internalFormat = internal;
    t.needsUpdate = true;
    return t;
  };
  const lv = [];
  for (let L = 0; L <= LMAX; L++) {
    const h = new Float32Array(N * N).fill(NaN), a = new Uint8Array(N * N * 4), n = new Float32Array(N * N * 4), l = new Float32Array(N * N * 4), s = new Uint8Array(N * N).fill(255);
    lv.push({
      L, c: null, h, a, n, l, s,
      tH: tex(h, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter, 'R32F'),
      tA: tex(a, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter),
      tN: tex(n, THREE.RGBAFormat, THREE.FloatType, THREE.LinearFilter, 'RGBA16F'),
      tL: tex(l, THREE.RGBAFormat, THREE.FloatType, THREE.LinearFilter, 'RGBA16F'),
      tS: tex(s, THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter),
      // What changed since the last upload: node rectangles [i0, i1, j0, j1]
      // (or `all` before the first). Uploaded as sub-images of the arrays,
      // through staging textures that wrap them and are never bound.
      rects: [], all: true,
      staging: [h, a, n, l, s].map((d) => ({ isDataTexture: true, image: { data: d, width: N, height: N } })),
    });
  }
  const wrap = (i) => ((i % N) + N) % N;

  /**
   * The values of `layer` at level L's nodes i0 ≤ i < i1, j0 ≤ j < j1, as
   * fillNode would give them, NaN where nothing is loaded (row-major, ch
   * channels).
   */
  function fillLayer(layer, L, i0, i1, j0, j1) {
    const ch = LAYERS[layer].channels, w = i1 - i0, hgt = j1 - j0;
    const out = new Float32Array(w * hgt * ch).fill(NaN);
    let left = w * hgt;
    for (const k of order(layer, L)) {
      if (!left) break;
      if (k < L && layer !== 'h') {
        // A finer level, filtered down ([1 2 1]² about each node, as the
        // bake filters its coarse levels) so thin features such as a road's
        // paint do not alias into dots; the feature code is the node's own.
        const st = 2 ** (L - k), d = st >> 1, acc = new Float32Array(ch);
        let ktx = null, ktz = null, tile = null;
        const base = (gi, gj) => { // offset of node (gi, gj) of level k, or -1
          const tx = Math.floor(gi / TILE), tz = Math.floor(gj / TILE);
          if (tx !== ktx || tz !== ktz) { tile = store.get(layer, k, tx, tz); ktx = tx; ktz = tz; }
          return tile ? ((gj - tz * TILE) * TILE + gi - tx * TILE) * ch : -1;
        };
        for (let j = 0; j < hgt; j++) {
          for (let i = 0; i < w; i++) {
            const o = (j * w + i) * ch;
            if (!Number.isNaN(out[o])) continue;
            const gi = (i0 + i) * st, gj = (j0 + j) * st;
            const c0 = base(gi, gj);
            if (c0 < 0) continue;
            const code = tile[c0 + 3];
            acc.fill(0);
            let wsum = 0;
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
              const b = base(gi + di * d, gj + dj * d);
              if (b < 0) continue;
              const wt = (2 - (di & 1)) * (2 - (dj & 1));
              for (let c = 0; c < ch; c++) acc[c] += wt * tile[b + c];
              wsum += wt;
            }
            for (let c = 0; c < ch; c++) out[o + c] = acc[c] / wsum;
            if (layer === 'm') out[o + 3] = code;
            left--;
          }
        }
        continue;
      }
      if (k <= L) {
        const st = 2 ** (L - k);
        let tile = null, ktx = null, ktz = null;
        for (let j = 0; j < hgt; j++) {
          const gj = (j0 + j) * st, tz = Math.floor(gj / TILE), lj = gj - tz * TILE;
          for (let i = 0; i < w; i++) {
            const o = (j * w + i) * ch;
            if (!Number.isNaN(out[o])) continue;
            const gi = (i0 + i) * st, tx = Math.floor(gi / TILE);
            if (tx !== ktx || tz !== ktz) { tile = store.get(layer, k, tx, tz); ktx = tx; ktz = tz; }
            if (!tile) continue;
            const src = (lj * TILE + gi - tx * TILE) * ch;
            for (let c = 0; c < ch; c++) out[o + c] = tile[src + c];
            left--;
          }
        }
        continue;
      }
      // A coarser level, interpolated: its nodes over the rectangle gathered first.
      const f = 2 ** (k - L), m = layer === 'h' ? 2 : 1;
      const a0 = Math.floor(i0 / f) - m, a1 = Math.floor((i1 - 1) / f) + m + 1, b0 = Math.floor(j0 / f) - m, b1 = Math.floor((j1 - 1) / f) + m + 1;
      const gw = a1 - a0 + 1, gh = b1 - b0 + 1, g = new Float32Array(gw * gh * ch).fill(NaN);
      for (let b = 0; b < gh; b++) {
        const gj = b0 + b, tz = Math.floor(gj / TILE), lj = gj - tz * TILE;
        let tile = null, ktx = null;
        for (let a = 0; a < gw; a++) {
          const gi = a0 + a, tx = Math.floor(gi / TILE);
          if (tx !== ktx) { tile = store.get(layer, k, tx, tz); ktx = tx; }
          if (!tile) continue;
          const src = (lj * TILE + gi - tx * TILE) * ch;
          for (let c = 0; c < ch; c++) g[(b * gw + a) * ch + c] = tile[src + c];
        }
      }
      const G = (a, b, c) => g[((b - b0) * gw + (a - a0)) * ch + c];
      for (let j = 0; j < hgt; j++) {
        const fz = (j0 + j) / f, bj = Math.floor(fz), v = fz - bj;
        for (let i = 0; i < w; i++) {
          const o = (j * w + i) * ch;
          if (!Number.isNaN(out[o])) continue;
          const fx = (i0 + i) / f, ai = Math.floor(fx), u = fx - ai;
          let ok = true;
          for (let c = 0; c < ch && ok; c++) {
            let val;
            if (layer === 'h') {
              const row = (bb) => (u === 0 ? G(ai, bb, c) : cr(G(ai - 1, bb, c), G(ai, bb, c), G(ai + 1, bb, c), G(ai + 2, bb, c), u));
              val = v === 0 ? row(bj) : cr(row(bj - 1), row(bj), row(bj + 1), row(bj + 2), v);
            } else {
              const p = G(ai, bj, c);
              val = u === 0 && v === 0 ? p : (p * (1 - u) + G(ai + 1, bj, c) * u) * (1 - v) + (G(ai, bj + 1, c) * (1 - u) + G(ai + 1, bj + 1, c) * u) * v;
            }
            if (Number.isNaN(val)) ok = false; else out[o + c] = val;
          }
          if (ok) left--; else for (let c = 0; c < ch; c++) out[o + c] = NaN;
        }
      }
    }
    return out;
  }

  /** Fills level L's textures over its nodes i0 ≤ i < i1, j0 ≤ j < j1 (inside its window). */
  function fillRect(V, i0, i1, j0, j1) {
    if (i1 <= i0 || j1 <= j0) return;
    const w = i1 - i0;
    const H = fillLayer('h', V.L, i0, i1, j0, j1), M = fillLayer('m', V.L, i0, i1, j0, j1);
    const Lt = fillLayer('l', V.L, i0, i1, j0, j1), S = fillLayer('s', V.L, i0, i1, j0, j1);
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        const o = (j - j0) * w + (i - i0), t = wrap(j) * N + wrap(i);
        V.h[t] = H[o];
        for (let c = 0; c < 3; c++) V.a[t * 4 + c] = M[o * 7 + c];
        V.a[t * 4 + 3] = M[o * 7 + 3];
        V.n[t * 4 + 2] = M[o * 7 + 4] / 255; // wet
        V.n[t * 4 + 3] = M[o * 7 + 6] / 255; // rock
        for (let c = 0; c < 3; c++) V.l[t * 4 + c] = Number.isNaN(Lt[o * 3 + c]) ? 0 : Lt[o * 3 + c];
        V.l[t * 4 + 3] = Number.isNaN(M[o * 7 + 5]) ? 0.5 : M[o * 7 + 5] / 255; // hollow
        V.s[t] = Number.isNaN(S[o]) ? 255 : S[o];
      }
    }
    // Normals over the rectangle and a node round it, from the heights.
    const s = spacing(V.L), [ci, cj] = V.c, lo = (c) => c - N / 2, hi = (c) => c + N / 2 - 1;
    for (let j = Math.max(lo(cj), j0 - 1); j <= Math.min(hi(cj), j1); j++) {
      for (let i = Math.max(lo(ci), i0 - 1); i <= Math.min(hi(ci), i1); i++) {
        const at = (a, b) => V.h[wrap(Math.min(hi(cj), Math.max(lo(cj), b))) * N + wrap(Math.min(hi(ci), Math.max(lo(ci), a)))];
        const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * s), gz = (at(i, j + 1) - at(i, j - 1)) / (2 * s);
        const l = Math.hypot(gx, 1, gz) || 1, t = wrap(j) * N + wrap(i);
        V.n[t * 4] = Number.isFinite(gx) ? -gx / l : 0;
        V.n[t * 4 + 1] = Number.isFinite(gz) ? -gz / l : 0;
      }
    }
    V.rects.push([Math.max(lo(ci), i0 - 1), Math.min(hi(ci), i1) + 1, Math.max(lo(cj), j0 - 1), Math.min(hi(cj), j1) + 1]);
  }

  // Uploads what changed in level V's arrays: whole textures the first time
  // (or when most changed), else each rectangle, split where it wraps.
  const box = new THREE.Box2(), at2 = new THREE.Vector2();
  let uploaded = 0;
  function upload(V, renderer) {
    const texs = [V.tH, V.tA, V.tN, V.tL, V.tS];
    const area = V.rects.reduce((s, [i0, i1, j0, j1]) => s + (i1 - i0) * (j1 - j0), 0);
    if (V.all || !renderer || area > (N * N) / 2) {
      for (const t of texs) t.needsUpdate = true;
      uploaded += N * N;
    } else {
      for (const [i0, i1, j0, j1] of V.rects) {
        for (const [a0, a1] of splitWrap(i0, i1)) for (const [b0, b1] of splitWrap(j0, j1)) {
          box.min.set(a0, b0); box.max.set(a1, b1); at2.set(a0, b0);
          texs.forEach((t, k) => renderer.copyTextureToTexture(V.staging[k], t, box, at2));
          uploaded += (a1 - a0) * (b1 - b0);
        }
      }
    }
    V.rects.length = 0; V.all = false;
  }
  // [i0, i1) in nodes as ranges of texels [a, b) that do not wrap.
  function splitWrap(i0, i1) {
    if (i1 - i0 >= N) return [[0, N]];
    const a = wrap(i0), b = a + (i1 - i0);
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
  const variants = [];
  const indices = [];
  const quad = (i, j) => { const v = j * G + i; indices.push(v, v + G, v + 1, v + 1, v + G, v + G + 1); };
  {
    let start = 0;
    for (let j = 0; j < RING; j++) for (let i = 0; i < RING; i++) quad(i, j);
    variants.push({ start, count: indices.length - start });
    for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
      start = indices.length;
      const q = RING / 4;
      for (let j = 0; j < RING; j++) for (let i = 0; i < RING; i++) {
        if (i >= q + ox && i < 3 * q + ox && j >= q + oz && j < 3 * q + oz) continue;
        quad(i, j);
      }
      variants.push({ start, count: indices.length - start });
    }
  }
  const gridBuf = new THREE.BufferAttribute(gridAttr, 3);
  const indexBuf = new THREE.BufferAttribute(new Uint16Array(indices), 1);
  const holes = T.holes;
  const holeBits = Uint8Array.from(atob(holes.bits), (ch) => ch.charCodeAt(0));
  const holeData = new Uint8Array(holes.width * holes.height);
  for (let i = 0; i < holeData.length; i++) holeData[i] = (holeBits[i >> 3] >> (i & 7)) & 1 ? 255 : 0;
  const holeTex = new THREE.DataTexture(holeData, holes.width, holes.height, THREE.RedFormat, THREE.UnsignedByteType);
  holeTex.magFilter = holeTex.minFilter = THREE.NearestFilter;
  holeTex.needsUpdate = true;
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
  const rings = lv.map((V) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', gridBuf);
    geometry.setIndex(indexBuf);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    const material = createTerrainMaterial({
      lighting: info.lighting, sunDirection: info.sun.direction, rock, fog, featureColors, codes: codeTex,
      holes: { texture: holeTex, ...holes }, bounds, frame, curvature, N,
    });
    // Heights: this level's, morphing to the next; images: the level below's
    // (twice as fine), blending into this level's where the heights morph.
    const C = lv[Math.min(LMAX, V.L + 1)], F = lv[Math.max(0, V.L - 1)];
    const u = material.uniforms;
    u.spacing.value = spacing(V.L);
    u.morphs.value = V.L < LMAX ? 1 : 0;
    u.hFine.value = V.tH; u.hCoarse.value = C.tH;
    u.aFine.value = F.tA; u.aCoarse.value = V.tA;
    u.nFine.value = F.tN; u.nCoarse.value = V.tN;
    u.lFine.value = F.tL; u.lCoarse.value = V.tL;
    u.sFine.value = F.tS; u.sCoarse.value = V.tS;
    u.shadeSpacing.value = spacing(F.L);
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.name = `terrain2 ring ${V.L}`;
    mesh.raycast = () => {}; // the pseudo-collider answers for the terrain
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
  let Lmin = 0, lastEye = null;
  const local = new THREE.Vector3();
  function update(camera, renderer = null) {
    local.copy(camera.position).applyMatrix4(inv.copy(root.matrixWorld).invert());
    const eye = { x: Math.min(bounds.x1, Math.max(bounds.x0, local.x)), z: Math.min(bounds.z1, Math.max(bounds.z0, local.z)) };
    const out = Math.hypot(local.x - eye.x, local.z - eye.z);
    const g = heightAt(eye.x, eye.z);
    const clearance = Math.max(out, g === null ? 0 : local.y - g);
    // The finest ring drawn: 1 m on the ground, coarser with height (each
    // ring spans 64 of its spacings either side of the camera).
    Lmin = Math.max(0, Math.min(LMAX, Math.floor(Math.log2(Math.max(1, clearance) / 100))));
    lastEye = eye;
    stream(eye, Lmin);
    // Tiles that came in: fill the levels they touch.
    while (dirty.length) {
      const t = dirty.pop();
      for (const V of lv) {
        if (!V.c) continue;
        const s = spacing(V.L), pad = 3 * spacing(t.k);
        const i0 = Math.max(V.c[0] - N / 2, Math.floor((t.x0 - pad) / s)), i1 = Math.min(V.c[0] + N / 2, Math.ceil((t.x1 + pad) / s));
        const j0 = Math.max(V.c[1] - N / 2, Math.floor((t.z0 - pad) / s)), j1 = Math.min(V.c[1] + N / 2, Math.ceil((t.z1 + pad) / s));
        fillRect(V, i0, i1, j0, j1);
      }
    }
    for (let L = 0; L <= LMAX; L++) {
      const V = lv[L], s = spacing(L);
      const c = [Math.round(eye.x / (2 * s)) * 2, Math.round(eye.z / (2 * s)) * 2];
      if (L >= Lmin - 1 && (!V.c || c[0] !== V.c[0] || c[1] !== V.c[1])) recentre(V, c);
      if (V.rects.length) upload(V, renderer);
      const mesh = rings[L];
      mesh.visible = L >= Lmin && !!V.c;
      if (!mesh.visible) continue;
      const u = mesh.material.uniforms;
      u.centre.value.set(V.c[0], V.c[1]);
      u.eye.value.set(eye.x, eye.z);
      let v = variants[0];
      if (L > Lmin) {
        const F = lv[L - 1].c, ox = F[0] / 2 - V.c[0], oz = F[1] / 2 - V.c[1];
        v = variants[1 + (oz + 1) * 3 + (ox + 1)];
      }
      mesh.geometry.setDrawRange(v.start, v.count);
    }
  }

  /** Resolves when the tiles wanted at `p` (site m) are in. */
  async function ready(p) {
    const eye = { x: Math.min(bounds.x1, Math.max(bounds.x0, p.x)), z: Math.min(bounds.z1, Math.max(bounds.z0, p.z)) };
    for (;;) {
      const { pending, started } = stream(eye, 0);
      if (!pending && !inFlight) break;
      if (started.length) await Promise.race(started); else await new Promise((r) => setTimeout(r, 20));
    }
  }

  return {
    object, materials, update, heightAt, featureAt, ready, LMAX,
    get Lmin() { return Lmin; },
    stats: () => ({ tiles: loadedCount, bytes: loadedBytes, Lmin, eye: lastEye, uploaded,
      triangles: rings.reduce((s, m) => s + (m.visible ? m.geometry.drawRange.count / 3 : 0), 0),
      gpuBytes: lv.length * N * N * (4 + 4 + 8 + 8 + 1) + gridAttr.byteLength + indices.length * 2 }),
  };
}

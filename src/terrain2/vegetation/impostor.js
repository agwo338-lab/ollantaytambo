// The far level of the tree (./material.js, createImpostorMaterial): the
// near mesh rendered once, orthographically, from 8 azimuths at 3
// elevations into three atlases of 128-pixel cells (8 × 4, the fourth row
// unused): albedo (as the square root of four times it, for precision in 8
// bits) and coverage; the model's normal and sky visibility; and the sun's
// visibility for the sun ahead of, right of, behind and left of each view
// (from the model's eight baked azimuths). Read back once to spread the
// colours of covered pixels into the uncovered ones round them, so that
// filtering at the cut-out's edge does not darken it, and mipmapped.
import * as THREE from 'three';
import { SUN_AZIMUTHS } from './tree.js';

const CELL = 128, AZ = 8, ELEVATIONS = [5, 35, 65];

export function createImpostorAtlas(renderer, geometry) {
  geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere;
  const R = radius * 1.02, W = CELL * AZ, H = CELL * 4;
  const target = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, type: THREE.UnsignedByteType });
  const material = new THREE.ShaderMaterial({
    defines: { SUN_N: SUN_AZIMUTHS },
    uniforms: { mode: { value: 0 }, viewAz: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 albedo;
      attribute float sky;
      attribute vec4 sun0, sun1;
      uniform float viewAz;
      varying vec3 vAlbedo, vNormal;
      varying float vSky;
      varying vec4 vSun;
      void main() {
        vAlbedo = albedo; vNormal = normal; vSky = sky;
        float s[8] = float[8](sun0.x, sun0.y, sun0.z, sun0.w, sun1.x, sun1.y, sun1.z, sun1.w);
        // The sun ahead (towards the camera's azimuth), right, behind and left of the view.
        for (int c = 0; c < 4; c++) {
          // The model's sun azimuths run from -z towards +x; the camera sits at azimuth viewAz from +z towards +x.
          float f = mod((3.14159265 - viewAz) / 6.2831853 * float(SUN_N) + float(c) * float(SUN_N) / 4.0, float(SUN_N));
          int a = int(floor(f)) % SUN_N, b = (a + 1) % SUN_N;
          vSun[c] = mix(s[a], s[b], fract(f));
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform int mode;
      varying vec3 vAlbedo, vNormal;
      varying float vSky;
      varying vec4 vSun;
      void main() {
        if (mode == 0) gl_FragColor = vec4(sqrt(vAlbedo * 4.0), 1.0);
        else if (mode == 1) gl_FragColor = vec4(normalize(vNormal) * 0.5 + 0.5, vSky);
        else gl_FragColor = vSun;
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-R, R, R, -R, 0.01, 4 * R);
  const prev = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), scissor: renderer.getScissorTest(), autoClear: renderer.autoClear };
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const out = [];
  for (let mode = 0; mode < 3; mode++) {
    material.uniforms.mode.value = mode;
    renderer.setRenderTarget(target);
    renderer.setScissorTest(false);
    renderer.clear(true, true, true);
    renderer.setScissorTest(true);
    for (let e = 0; e < ELEVATIONS.length; e++) {
      const el = (ELEVATIONS[e] * Math.PI) / 180;
      for (let a = 0; a < AZ; a++) {
        const az = (a / AZ) * Math.PI * 2;
        // The camera at azimuth az about +z towards +x (as the material picks views), elevation el.
        camera.position.set(center.x + Math.sin(az) * Math.cos(el) * 2 * R, center.y + Math.sin(el) * 2 * R, center.z + Math.cos(az) * Math.cos(el) * 2 * R);
        camera.up.set(0, 1, 0);
        camera.lookAt(center);
        camera.updateMatrixWorld();
        material.uniforms.viewAz.value = az;
        target.viewport.set(a * CELL, e * CELL, CELL, CELL);
        target.scissor.set(a * CELL, e * CELL, CELL, CELL);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      }
    }
    const px = new Uint8Array(W * H * 4);
    renderer.readRenderTargetPixels(target, 0, 0, W, H, px);
    out.push(px);
  }
  renderer.setRenderTarget(prev.target);
  renderer.setScissorTest(prev.scissor);
  renderer.setClearColor(prev.color, prev.alpha);
  renderer.autoClear = prev.autoClear;
  target.dispose();
  material.dispose();
  // Coverage from the albedo pass; colours spread outwards into uncovered pixels (a few rings).
  const cover = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) cover[i] = out[0][i * 4 + 3] > 0 ? 1 : 0;
  for (let k = 0; k < 3; k++) dilate(out[k], cover, W, H, k === 0 ? 3 : 4, 6);
  const tex = (data, keepCover = false) => {
    const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    if (keepCover) { t.mipmaps = mipChain(data, W, H); t.generateMipmaps = false; } else t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { A: tex(out[0], true), N: tex(out[1]), S: tex(out[2]), azimuths: AZ, elevations: ELEVATIONS, radius: R, centreY: center.y };
}

/**
 * The mipmaps of the albedo and coverage atlas, box-filtered, with each
 * cell's coverage scaled at every level so that the share of its texels
 * that pass the alpha test (0.5) stays the share at full size (Castaño 2010,
 * coverage-preserving mipmaps): with plain averaging a crown a few pixels
 * across, read from a coarse level, loses its edge to the test and the far
 * forest thins to specks.
 */
function mipChain(data, W, H) {
  const levels = [{ data, width: W, height: H }];
  const share = [];
  for (let cy = 0; cy < H / CELL; cy++) for (let cx = 0; cx < W / CELL; cx++) {
    let n = 0;
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (data[((cy * CELL + y) * W + cx * CELL + x) * 4 + 3] >= 128) n++;
    share.push(n / (CELL * CELL));
  }
  let w = W, h = H, src = data;
  while (w > 1 || h > 1) {
    const w2 = Math.max(1, w >> 1), h2 = Math.max(1, h >> 1), out = new Uint8Array(w2 * h2 * 4);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) for (let c = 0; c < 4; c++) {
      let sum = 0, k = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const xx = Math.min(w - 1, 2 * x + dx), yy = Math.min(h - 1, 2 * y + dy);
        sum += src[(yy * w + xx) * 4 + c]; k++;
      }
      out[(y * w2 + x) * 4 + c] = Math.round(sum / k);
    }
    // Rescale each cell's coverage (while a cell is still at least a texel).
    const cw = (CELL * w2) / W, ch = (CELL * h2) / H;
    if (cw >= 1 && ch >= 1) {
      const nx = W / CELL;
      for (let cy = 0; cy < H / CELL; cy++) for (let cx = 0; cx < nx; cx++) {
        const a = [];
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) a.push(out[((cy * ch + y) * w2 + cx * cw + x) * 4 + 3]);
        const want = Math.max(share[cy * nx + cx] > 0 ? 1 : 0, Math.round(share[cy * nx + cx] * a.length));
        if (!want) continue;
        const kth = a.slice().sort((p, q) => q - p)[want - 1];
        const scale = kth > 0 ? 128 / kth : 1;
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          const i = ((cy * ch + y) * w2 + cx * cw + x) * 4 + 3;
          out[i] = Math.min(255, Math.round(out[i] * scale));
        }
      }
    }
    levels.push({ data: out, width: w2, height: h2 });
    src = out; w = w2; h = h2;
  }
  return levels;
}

/**
 * Copies the first `channels` channels of covered pixels into uncovered
 * neighbours, `rings` times, then sets the rest of each cell to the mean of
 * its covered pixels, so the coarser mipmaps (which average the whole cell)
 * keep the crown's values rather than darkening towards zero.
 */
function dilate(px, cover, W, H, channels, rings) {
  let have = Uint8Array.from(cover);
  for (let r = 0; r < rings; r++) {
    const next = Uint8Array.from(have);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (have[i]) continue;
      const sum = [0, 0, 0, 0];
      let n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        // Not across a cell's edge.
        if (xx < 0 || yy < 0 || xx >= W || yy >= H || Math.floor(xx / CELL) !== Math.floor(x / CELL) || Math.floor(yy / CELL) !== Math.floor(y / CELL)) continue;
        const j = yy * W + xx;
        if (!have[j]) continue;
        for (let c = 0; c < channels; c++) sum[c] += px[j * 4 + c];
        n++;
      }
      if (!n) continue;
      for (let c = 0; c < channels; c++) px[i * 4 + c] = Math.round(sum[c] / n);
      next[i] = 1;
    }
    have = next;
  }
  for (let cy = 0; cy < H / CELL; cy++) for (let cx = 0; cx < W / CELL; cx++) {
    const sum = [0, 0, 0, 0];
    let n = 0;
    for (let y = cy * CELL; y < (cy + 1) * CELL; y++) for (let x = cx * CELL; x < (cx + 1) * CELL; x++) {
      const i = y * W + x;
      if (!cover[i]) continue;
      for (let c = 0; c < channels; c++) sum[c] += px[i * 4 + c];
      n++;
    }
    if (!n) continue;
    for (let y = cy * CELL; y < (cy + 1) * CELL; y++) for (let x = cx * CELL; x < (cx + 1) * CELL; x++) {
      const i = y * W + x;
      if (have[i]) continue;
      for (let c = 0; c < channels; c++) px[i * 4 + c] = Math.round(sum[c] / n);
    }
  }
}

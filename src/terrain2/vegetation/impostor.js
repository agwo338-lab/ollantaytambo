// The far level of the tree (./material.js, createImpostorMaterial): the
// near meshes of the canopy's three forms rendered once, orthographically,
// from 8 azimuths at 3 elevations into three atlases of 128-pixel cells
// (8 × 9), the leaves' pattern on them: albedo (as the square root of four times it, for precision in 8
// bits) and coverage; the model's normal and sky visibility; and the sun's
// visibility for the sun ahead of, right of, behind and left of each view
// (from the model's eight baked azimuths). Read back once, for the worker to
// spread the colours of covered pixels into the uncovered ones round them, so
// that filtering at the cut-out's edge does not darken it, and to mipmap it
// (./atlasMaps.js). One row of views is drawn a frame.
import * as THREE from 'three';
import { CELL } from './atlasMaps.js';
import { SUN_AZIMUTHS } from './tree.js';
import { LEAVES } from './leaves.js';
import { landUniforms } from '../../render/landscape.js';

const AZ = 8;
export const AZIMUTHS = AZ, ELEVATIONS = [5, 35, 65];
export const ROWS = 3; // forms in the atlas: the canopy's (src/shared/terrain2/crown.js, FORM 0–2), 3 elevations each

/**
 * @param geometries the near meshes, one per row of the atlas
 * @param finish (layers, W, H) => Promise of finishAtlas's result, off the main thread
 */
export async function createImpostorAtlas(renderer, geometries, finish) {
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const W = CELL * AZ, H = CELL * 3 * ROWS;
  const forms = geometries.map((geometry) => {
    geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere;
    // How far the model reaches across and up from its centre, in radii: the cards are cut to it.
    const p = geometry.getAttribute('position'), R = radius * 1.02;
    let across = 0, up = 0;
    for (let i = 0; i < p.count; i++) {
      across = Math.max(across, Math.hypot(p.getX(i) - center.x, p.getZ(i) - center.z));
      up = Math.max(up, Math.abs(p.getY(i) - center.y));
    }
    return { geometry, center, R, across: across / R + 0.02, up: up / R + 0.02 };
  });
  const target = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, type: THREE.UnsignedByteType });
  const material = new THREE.ShaderMaterial({
    defines: { SUN_N: SUN_AZIMUTHS },
    uniforms: { mode: { value: 0 }, viewAz: { value: 0 }, landMap: landUniforms.landMap },
    vertexShader: /* glsl */ `
      attribute vec4 albedo;
      attribute float sky;
      attribute vec4 sun0, sun1;
      uniform float viewAz;
      varying vec4 vAlbedo;
      varying vec3 vNormal, vModel, vView;
      varying float vSky;
      varying vec4 vSun;
      void main() {
        vAlbedo = albedo; vNormal = normal; vModel = position; vView = (viewMatrix * vec4(normal, 0.0)).xyz; vSky = sky;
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
      varying vec4 vAlbedo;
      varying vec3 vNormal, vModel, vView;
      varying float vSky;
      varying vec4 vSun;
      ${LEAVES}
      void main() {
        vec3 tilt;
        vec4 leaf = leavesAt(vModel, vNormal, tilt);
        if (vAlbedo.a > 0.5 && 0.35 * leaf.y + 0.65 * leaf.z < 0.62 * smoothstep(0.75, 0.05, abs(normalize(vView).z)) + 0.05) discard;
        if (mode == 0) gl_FragColor = vec4(sqrt(vAlbedo.rgb * 4.0 * mix(1.0, leaf.x, vAlbedo.a)), 1.0);
        else if (mode == 1) gl_FragColor = vec4(normalize(normalize(vNormal) + 0.45 * vAlbedo.a * tilt) * 0.5 + 0.5, vSky);
        else gl_FragColor = vSun;
      }`,
  });
  const mesh = new THREE.Mesh(forms[0].geometry, material);
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 4);
  // One row of views, all in one go so that the viewer's own frames find the renderer as they left it.
  function drawRow(mode, row, e, first) {
    const prev = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), scissor: renderer.getScissorTest(), autoClear: renderer.autoClear };
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    material.uniforms.mode.value = mode;
    if (first) {
      target.viewport.set(0, 0, W, H); target.scissor.set(0, 0, W, H);
      renderer.setRenderTarget(target);
      renderer.setScissorTest(false);
      renderer.clear(true, true, true);
    }
    const { geometry, center, R } = forms[row], y0 = (row * 3 + e) * CELL;
    mesh.geometry = geometry;
    Object.assign(camera, { left: -R, right: R, top: R, bottom: -R, far: 4 * R });
    camera.updateProjectionMatrix();
    const el = (ELEVATIONS[e] * Math.PI) / 180;
    for (let a = 0; a < AZ; a++) {
      const az = (a / AZ) * Math.PI * 2;
      // The camera at azimuth az about +z towards +x (as the material picks views), elevation el.
      camera.position.set(center.x + Math.sin(az) * Math.cos(el) * 2 * R, center.y + Math.sin(el) * 2 * R, center.z + Math.cos(az) * Math.cos(el) * 2 * R);
      camera.up.set(0, 1, 0);
      camera.lookAt(center);
      camera.updateMatrixWorld();
      material.uniforms.viewAz.value = az;
      target.viewport.set(a * CELL, y0, CELL, CELL);
      target.scissor.set(a * CELL, y0, CELL, CELL);
      target.scissorTest = true;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    }
    target.scissorTest = false;
    renderer.setRenderTarget(prev.target);
    renderer.setScissorTest(prev.scissor);
    renderer.setClearColor(prev.color, prev.alpha);
    renderer.autoClear = prev.autoClear;
  }
  const out = [];
  for (let mode = 0; mode < 3; mode++) {
    for (let i = 0; i < 3 * ROWS; i++) { drawRow(mode, Math.floor(i / 3), i % 3, i === 0); await frame(); }
    const px = new Uint8Array(W * H * 4);
    await renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H, px);
    out.push(px);
  }
  target.dispose();
  material.dispose();
  const { layers, levels } = await finish(out, W, H);
  const tex = (data, mips = null) => {
    const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    if (mips) { t.mipmaps = mips; t.generateMipmaps = false; } else t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { A: tex(layers[0], levels), N: tex(layers[1]), S: tex(layers[2]), forms: forms.map(({ R, center, across, up }) => [R, center.y, across, up]) };
}

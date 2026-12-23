// The mist that a clear night leaves in the gorge below Machu Picchu: one
// sheet at its upper surface (tools/sky/clouds.py), whose picture holds how
// deep the mist is under each point, the sun on it and how
// high it lies. What it hides grows with the way the eye's ray takes through
// it, so that it thins out against the slopes instead of ending at a line.
import * as THREE from 'three';
import { AIR_GLSL, airUniforms } from '../render/air.js';
import { TONEMAP_GLSL } from '../render/tonemap.js';
import { CLOUDS } from '../shared/params/clouds.js';
import { fetchFile } from '../files.js';
import { bytesOf, float, PHASE_GLSL } from './clouds.js';
import M from './data/mist.json';
import pictureUrl from './data/mist.avif?url';

const BACK = 0.75 * (1 - CLOUDS.asymmetry.value);

export function createMist({ group, evidence, curvature, exposure, toe, light, sunDirection }) {
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  blank.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    name: 'mist',
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      ...airUniforms,
      exposure: { value: exposure }, toe: { value: toe }, curvature: { value: curvature }, picture: { value: blank },
      sunLight: { value: new THREE.Vector3(...light.sun) }, skyLight: { value: new THREE.Vector3(...light.sky) }, sunDir: { value: new THREE.Vector3(...sunDirection) },
      evidenceMix: { value: 0 }, evidence: { value: new THREE.Vector3(...evidence) },
    },
    vertexShader: /* glsl */ `
      uniform float curvature;
      varying vec2 vAt;
      varying vec3 vRel;
      void main() {
        vAt = (position.xz - vec2(${float(M.x)}, ${float(M.z)})) * ${float(1 / (M.texel * M.size))};
        vRel = position - cameraPosition;
        vec3 world = position;
        world.y -= dot(vRel.xz, vRel.xz) * curvature;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D picture;
      uniform vec3 sunLight, skyLight, sunDir;
      uniform float exposure, toe, evidenceMix;
      uniform vec3 evidence;
      varying vec2 vAt;
      varying vec3 vRel;
      ${TONEMAP_GLSL}
      ${AIR_GLSL}
      ${PHASE_GLSL}
      void main() {
        vec4 t = texture2D(picture, vAt);
        float deep = t.r * t.r * 250.0 * ${float(CLOUDS.mistExtinction.value)}, d = length(vRel);
        vec3 dir = vRel / d;
        if (deep < 0.004) discard;
        // Nearly level rays leave through the sheet's waves again.
        float way = deep / max(0.22, abs(dir.y)), alpha = (1.0 - exp(-way)) * smoothstep(20.0, 160.0, d);
        // Two-stream: what comes back from above, or through from below, of the sun on the sheet (green: its n·S).
        float back = ${float(BACK)} * deep, sun = dir.y < 0.0 ? 0.3 + 0.6 * back / (0.5 + back) : 0.7 / (1.0 + back);
        vec3 light = sunLight * t.g * (sun + 0.5 * once(dir) * exp(-way)) + skyLight * 0.8;
        gl_FragColor = vec4(tonemap(haze(light, vRel), exposure, toe), 1.0);
        if (evidenceMix > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, evidence * (0.3 + 1.2 * dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722))), evidenceMix);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
      }`,
  });

  async function load(data) {
    const image = await fetchFile(pictureUrl, M.picture);
    if (!image || !data) return null;
    const bitmap = await createImageBitmap(new Blob([image], { type: 'image/avif' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const tops = new Uint16Array(bytesOf(data.tops).buffer), cells = bytesOf(data.cells), at = new Map(), place = [], index = [], size = M.step * M.texel;
    const vertex = (r, c) => {
      const k = r * M.rows + c;
      if (!at.has(k)) { at.set(k, place.length / 3); place.push(M.x + (c * M.step + 0.5) * M.texel, 1500 + tops[k] / 10, M.z + (r * M.step + 0.5) * M.texel); }
      return at.get(k);
    };
    for (let i = 0; i < cells.length; i += 2) {
      const [r, c] = [cells[i], cells[i + 1]], a = vertex(r, c), b = vertex(r + 1, c), d = vertex(r, c + 1), e = vertex(r + 1, c + 1);
      index.push(a, b, d, d, b, e);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(place), 3));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius += size;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'mist';
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 3e6; // nearer than any cloud
    const texture = new THREE.Texture(bitmap);
    texture.flipY = false; texture.premultiplyAlpha = false; texture.colorSpace = THREE.NoColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter; texture.anisotropy = 4;
    texture.needsUpdate = true;
    return { textures: [texture], show() { material.uniforms.picture.value = texture; group.add(mesh); } };
  }
  return { material, load };
}

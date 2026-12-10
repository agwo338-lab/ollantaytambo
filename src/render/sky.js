// Sky dome drawn from the sky model the bake used (src/shared/sky.js),
// through the same display transform as the scene, so sky and ground match.
// Camera-centred.

import * as THREE from 'three';
import { SKY_GLSL } from '../shared/sky.js';
import { TONEMAP_GLSL } from './tonemap.js';

export function createSky({ model, sunDisc }, sunDirection, { exposure, toe = 0.03 }, reversedDepth = false) {
  const uniforms = {
    exposure: { value: exposure },
    toe: { value: toe },
    sunDisc: { value: new THREE.Color().setRGB(...sunDisc) },
    sunDir: { value: new THREE.Vector3(...sunDirection).normalize() },
  };
  for (const [k, v] of Object.entries(model)) {
    uniforms[k] = { value: Array.isArray(v) && v.length === 3 ? new THREE.Vector3(...v) : v };
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: reversedDepth ? { REVERSED_DEPTH: 1 } : {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        // At the far plane: depth 1, or 0 with a reversed depth buffer.
        #ifdef REVERSED_DEPTH
        gl_Position = vec4(p.xy, 0.0, p.w);
        #else
        gl_Position = p.xyww;
        #endif
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sunDisc, sunDir;
      uniform float exposure, toe;
      varying vec3 vDir;
      ${SKY_GLSL}
      ${TONEMAP_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = skyRadiance(d);
        col += sunDisc * smoothstep(0.99995, 0.99999, dot(d, sunDir));
        gl_FragColor = vec4(tonemap(col, exposure, toe), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), material);
  mesh.frustumCulled = false;
  // Drawn last, at the far plane: the depth test then skips every pixel the
  // land already covers, so the sky's shader runs only where it shows.
  mesh.renderOrder = 1e6;
  return mesh;
}

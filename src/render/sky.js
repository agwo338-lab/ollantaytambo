// Sky dome drawn from the radiances the bake used, through the same display
// transform as the scene, so sky and ground match. Camera-centred.

import * as THREE from 'three';
import { TONEMAP_GLSL } from './tonemap.js';

export function createSky({ zenith, horizon, horizonSunward, sunDisc }, sunDirection, { exposure, toe = 0.03 }) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      exposure: { value: exposure },
      toe: { value: toe },
      zenith: { value: new THREE.Color().setRGB(...zenith) },
      horizon: { value: new THREE.Color().setRGB(...horizon) },
      horizonSunward: { value: new THREE.Color().setRGB(...horizonSunward) },
      sunDisc: { value: new THREE.Color().setRGB(...sunDisc) },
      sunDir: { value: new THREE.Vector3(...sunDirection).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww; // at the far plane
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith, horizon, horizonSunward, sunDisc, sunDir;
      uniform float exposure, toe;
      varying vec3 vDir;
      ${TONEMAP_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        vec2 hs = normalize(sunDir.xz);
        float sunward = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), hs);
        vec3 hor = mix(horizon, horizonSunward, sunward * sunward);
        vec3 col = mix(hor, zenith, sqrt(max(d.y, 0.0)));
        if (d.y < 0.0) col = hor * 0.9;
        float c = dot(d, sunDir);
        col += sunDisc * smoothstep(0.99995, 0.99999, c);
        col += sunDisc * 0.04 * pow(max(c, 0.0), 300.0);
        gl_FragColor = vec4(tonemap(col, exposure, toe), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

// The sky dome: the clear sky of a physical model (./air.js) through the same
// display transform as the scene. Camera-centred.

import * as THREE from 'three';
import { TONEMAP_GLSL } from './tonemap.js';

/** @param texture the sky's light by direction (setAir, ./air.js) */
export function createSky(texture, sunDisc, sunDirection, { exposure, toe = 0.03 }, reversedDepth = false) {
  const { width, height } = texture.image;
  const material = new THREE.ShaderMaterial({
    name: 'sky',
    uniforms: {
      exposure: { value: exposure },
      toe: { value: toe },
      sky: { value: texture },
      sunDisc: { value: new THREE.Color().setRGB(...sunDisc) },
      sunDir: { value: new THREE.Vector3(...sunDirection).normalize() },
    },
    defines: reversedDepth ? { REVERSED_DEPTH: 1 } : {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        // At the far plane: depth 1, or 0 with a reversed depth buffer.
        #ifdef REVERSED_DEPTH
        gl_Position = vec4(p.xy, 0.0, p.w);
        #else
        gl_Position = p.xyww;
        #endif
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D sky;
      uniform vec3 sunDisc, sunDir;
      uniform float exposure, toe;
      varying vec3 vDir;
      ${TONEMAP_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        // Rows by the root of the height's sine, columns by the bearing from the sun; below the horizon, the horizon.
        float u = acos(clamp(dot(d.xz, sunDir.xz) / max(1e-5, length(d.xz) * length(sunDir.xz)), -1.0, 1.0)) / 3.14159265;
        vec2 at = vec2(u, sqrt(max(0.0, d.y)));
        vec3 col = texture2D(sky, (at * vec2(${width - 1}.0, ${height - 1}.0) + 0.5) / vec2(${width}.0, ${height}.0)).rgb;
        col += sunDisc * smoothstep(0.99995, 0.99999, dot(d, sunDir));
        gl_FragColor = vec4(tonemap(col, exposure, toe), 1.0);
        #include <colorspace_fragment>
        // Half a step of grain keeps the smooth gradient from breaking into bands of one display value.
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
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

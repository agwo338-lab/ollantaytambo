// Shading for the baked scene: albedo × baked irradiance, distance fog in
// radiance space, then exposure and the ACES curve the bake's sky uses. Kept
// separate from the stored data so albedo, exposure and fog can change
// without tracing rays again.

import * as THREE from 'three';
import { TONEMAP_GLSL } from './tonemap.js';

export function createBakedMaterial({ exposure, toe = 0.03, irradianceScale }, fog) {
  return new THREE.ShaderMaterial({
    uniforms: {
      exposure: { value: exposure },
      toe: { value: toe },
      irradianceScale: { value: irradianceScale },
      fogColor: { value: new THREE.Color().setRGB(...fog.color) },
      fogNear: { value: fog.near },
      fogFar: { value: fog.far },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;      // albedo, linear
      attribute vec3 irradiance; // baked, divided by irradianceScale
      varying vec3 vAlbedo;
      varying vec3 vIrradiance;
      varying float vDepth;
      void main() {
        vAlbedo = color;
        vIrradiance = irradiance;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float exposure, toe, irradianceScale, fogNear, fogFar;
      uniform vec3 fogColor;
      varying vec3 vAlbedo;
      varying vec3 vIrradiance;
      varying float vDepth;
      ${TONEMAP_GLSL}
      void main() {
        vec3 radiance = vAlbedo * vIrradiance * irradianceScale;
        radiance = mix(radiance, fogColor, smoothstep(fogNear, fogFar, vDepth));
        gl_FragColor = vec4(tonemap(radiance, exposure, toe), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Shading for the baked scene. Per vertex the bake stores albedo and
// irradiance: RGB is sky and bounce light (plus the shadowed sun, where the
// vertex carries it), A is n·S on faces whose sun visibility comes from the
// part's top-down shadow texture. The shader adds that sun term, multiplies
// by albedo, applies distance fog in radiance space, then exposure and the
// tone curve the sky uses. Keeping these apart from the stored data lets
// albedo, exposure and fog change without tracing rays again.
//
// Each vertex also carries the index of its entry in the scene's feature
// table (the part, or the surveyed feature it was built from); the evidence
// overlay looks up that entry's colour in `featureColors`.

import * as THREE from 'three';
import { TONEMAP_GLSL } from './tonemap.js';

const NO_SUN_MAP = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
NO_SUN_MAP.needsUpdate = true;

/**
 * The overlay colours of a feature table (manifest.features), as a texture
 * the shader indexes with each vertex's feature id.
 */
export function featureColorTexture(table, colorOf) {
  const width = Math.min(1024, Math.max(1, table.length));
  const height = Math.ceil(table.length / width) || 1;
  const data = new Uint8Array(width * height * 4);
  const c = new THREE.Color();
  table.forEach((entry, i) => {
    c.setRGB(...colorOf(entry), THREE.SRGBColorSpace); // to linear; the output pass encodes
    data.set([c.r, c.g, c.b, 1].map((v) => Math.round(v * 255)), i * 4);
  });
  const texture = new THREE.DataTexture(data, width, height);
  texture.needsUpdate = true;
  return texture;
}

/**
 * @param lighting scene extras: { exposure, toe, irradianceScale, sunRadiance }
 * @param fog { color (radiance), near, far }
 * @param sunMap optional { texture, bounds: [x0, z0, width, height] }
 * @param featureColors texture of the feature table's overlay colours
 *   (linear RGB, entry i at texel (i % width, i / width)), shown when the
 *   `evidenceMix` uniform is above 0 (src/render/evidence.js).
 */
export function createBakedMaterial({ exposure, toe = 0.03, irradianceScale, sunRadiance = [0, 0, 0] }, fog, sunMap, featureColors) {
  if (sunMap) {
    sunMap.texture.colorSpace = THREE.NoColorSpace; // visibility, not colour
    sunMap.texture.needsUpdate = true;
  }
  const b = sunMap?.bounds ?? [0, 0, 1, 1];
  return new THREE.ShaderMaterial({
    uniforms: {
      exposure: { value: exposure },
      toe: { value: toe },
      featureColors: { value: featureColors },
      evidenceMix: { value: 0 },
      irradianceScale: { value: irradianceScale },
      sunRadiance: { value: new THREE.Vector3(...sunRadiance) },
      sunMap: { value: sunMap?.texture ?? NO_SUN_MAP },
      sunBounds: { value: new THREE.Vector4(b[0], b[1], 1 / b[2], 1 / b[3]) },
      fogColor: { value: new THREE.Color().setRGB(...fog.color) },
      fogNear: { value: fog.near },
      fogFar: { value: fog.far },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;      // albedo, linear
      attribute vec4 irradiance; // rgb / irradianceScale; a = n·S for shadow-mapped faces
      attribute float feature;   // index into the feature table
      uniform vec4 sunBounds;    // x0, z0, 1/width, 1/height
      flat varying int vFeature;
      varying vec3 vAlbedo;
      varying vec4 vIrradiance;
      varying vec2 vSunUv;
      varying float vDepth;
      void main() {
        vAlbedo = color;
        vIrradiance = irradiance;
        vFeature = int(feature + 0.5);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vSunUv = (world.xz - sunBounds.xy) * sunBounds.zw;
        vec4 mv = viewMatrix * world;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float exposure, toe, irradianceScale, fogNear, fogFar, evidenceMix;
      uniform vec3 fogColor, sunRadiance;
      uniform sampler2D sunMap, featureColors;
      flat varying int vFeature;
      varying vec3 vAlbedo;
      varying vec4 vIrradiance;
      varying vec2 vSunUv;
      varying float vDepth;
      ${TONEMAP_GLSL}
      // The texture holds the signed distance to the nearest shadow edge
      // (128/255 on the edge, larger in sun; tools/bake/shadowfield.mjs).
      // Penumbrae here are centimetres wide, so the shadow is the edge
      // contour of the filtered field, anti-aliased over about a pixel.
      float sunVisibility(vec2 uv) {
        float c = texture2D(sunMap, uv).r - 128.0 / 255.0;
        float w = max(fwidth(c), 1e-4);
        return smoothstep(-w, w, c);
      }
      void main() {
        vec3 E = vIrradiance.rgb * irradianceScale;
        if (vIrradiance.a > 0.0) E += sunRadiance * vIrradiance.a * sunVisibility(vSunUv);
        vec3 radiance = mix(vAlbedo * E, fogColor, smoothstep(fogNear, fogFar, vDepth));
        vec3 color = tonemap(radiance, exposure, toe);
        // Evidence overlay: the feature's class colour, shaded by the scene's brightness.
        if (evidenceMix > 0.0) {
          int w = textureSize(featureColors, 0).x;
          vec3 evidence = texelFetch(featureColors, ivec2(vFeature % w, vFeature / w), 0).rgb;
          float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
          color = mix(color, evidence * (0.3 + 1.2 * l), evidenceMix);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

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
// overlay looks up that entry's colour in `featureColors`, whose alpha names
// a surface pattern (1: street paving) that modulates the albedo.

/** Surface patterns by name, as stored in the feature colour texture's alpha. */
export const PATTERNS = { paving: 1 };

import * as THREE from 'three';
import { TONEMAP_GLSL } from './tonemap.js';

const NO_SUN_MAP = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
NO_SUN_MAP.needsUpdate = true;

/**
 * The overlay colours of a feature table (manifest.features), as a texture
 * the shader indexes with each vertex's feature id.
 */
export function featureColorTexture(table, colorOf, patternOf = () => 0) {
  const width = Math.min(1024, Math.max(1, table.length));
  const height = Math.ceil(table.length / width) || 1;
  const data = new Uint8Array(width * height * 4);
  const c = new THREE.Color();
  table.forEach((entry, i) => {
    c.setRGB(...colorOf(entry), THREE.SRGBColorSpace); // to linear; the output pass encodes
    data.set([c.r, c.g, c.b].map((v) => Math.round(v * 255)), i * 4);
    data[i * 4 + 3] = patternOf(entry);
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
export function createBakedMaterial({ exposure, toe = 0.03, irradianceScale, sunRadiance = [0, 0, 0] }, fog, sunMap, featureColors, pavingSize = 0.2) {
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
      pavingSize: { value: pavingSize },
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
      varying vec2 vWorldXZ;
      varying float vDepth;
      void main() {
        vAlbedo = color;
        vIrradiance = irradiance;
        vFeature = int(feature + 0.5);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vSunUv = (world.xz - sunBounds.xy) * sunBounds.zw;
        vWorldXZ = world.xz;
        vec4 mv = viewMatrix * world;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float exposure, toe, irradianceScale, fogNear, fogFar, evidenceMix, pavingSize;
      uniform vec3 fogColor, sunRadiance;
      uniform sampler2D sunMap, featureColors;
      flat varying int vFeature;
      varying vec3 vAlbedo;
      varying vec4 vIrradiance;
      varying vec2 vSunUv;
      varying vec2 vWorldXZ;
      varying float vDepth;
      ${TONEMAP_GLSL}
      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }
      // Small flat stones in clay mortar (street paving): jittered cells of
      // about pavingSize with joints of the darker mortar. The pattern's mean
      // is close to the stored albedo, which the bounce light was traced
      // with, and it fades to that mean where cells shrink to a few pixels.
      vec3 paving(vec3 albedo, vec2 xz) {
        vec2 p = xz / pavingSize;
        vec2 i = floor(p), f = fract(p);
        float d1 = 8.0, d2 = 8.0;
        vec2 id = vec2(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          float d = length(g + 0.15 + 0.7 * hash2(i + g) - f);
          if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d;
        }
        float px = length(fwidth(p));
        float joint = 1.0 - smoothstep(0.08 - px, 0.08 + px, d2 - d1);
        vec2 h = hash2(id + 17.0);
        vec3 stone = albedo * (0.82 + 0.4 * h.x) * vec3(1.0, 0.96 + 0.08 * h.y, 0.93 + 0.12 * h.y);
        vec3 c = mix(stone * 1.06, albedo * 0.7, joint);
        return mix(c, albedo, smoothstep(0.15, 0.4, px));
      }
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
        int w = textureSize(featureColors, 0).x;
        vec4 entry = texelFetch(featureColors, ivec2(vFeature % w, vFeature / w), 0);
        vec3 albedo = vAlbedo;
        if (int(entry.a * 255.0 + 0.5) == 1) albedo = paving(albedo, vWorldXZ);
        vec3 E = vIrradiance.rgb * irradianceScale;
        if (vIrradiance.a > 0.0) E += sunRadiance * vIrradiance.a * sunVisibility(vSunUv);
        vec3 radiance = mix(albedo * E, fogColor, smoothstep(fogNear, fogFar, vDepth));
        vec3 color = tonemap(radiance, exposure, toe);
        // Evidence overlay: the feature's class colour, shaded by the scene's brightness.
        if (evidenceMix > 0.0) {
          vec3 evidence = entry.rgb;
          float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
          color = mix(color, evidence * (0.3 + 1.2 * l), evidenceMix);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

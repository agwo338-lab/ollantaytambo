// The display transform, shared by the scene and the sky. Must match
// `tonemap` in tools/bake/lighting.mjs: exposure, then the ACES fit of
// Narkowicz (2015), giving display-linear values.

export const TONEMAP_GLSL = /* glsl */ `
  vec3 tonemap(vec3 x, float exposure) {
    x *= exposure;
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }`;

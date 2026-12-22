// The leaves on the trees' foliage (./material.js and the impostors' atlas,
// ./impostor.js): the pattern of src/render/landMaps.js, layer 3.
import { LAND_N, LAND_TEXEL } from '../../render/landMaps.js';

/** The leaves' pattern on a clump at model position p (m) with model normal n: tone (mean 1), tilt along the axis plane, and depth in the foliage (0 deepest). */
export const LEAVES = /* glsl */ `
  uniform highp sampler2DArray landMap;
  vec4 leavesAt(vec3 p, vec3 n, out vec3 tilt) {
    vec3 a = abs(n), dx = dFdx(p), dy = dFdy(p);
    vec2 q, gx, gy; vec3 U, V;
    if (a.y > a.x && a.y > a.z) { q = p.xz; gx = dx.xz; gy = dy.xz; U = vec3(1.0, 0.0, 0.0); V = vec3(0.0, 0.0, 1.0); }
    else if (a.x > a.z) { q = p.zy; gx = dx.zy; gy = dy.zy; U = vec3(0.0, 0.0, 1.0); V = vec3(0.0, 1.0, 0.0); }
    else { q = p.xy; gx = dx.xy; gy = dy.xy; U = vec3(1.0, 0.0, 0.0); V = vec3(0.0, 1.0, 0.0); }
    const float s1 = ${(1 / (LAND_N * LAND_TEXEL[3])).toFixed(5)}, s2 = ${(1 / (5.3 * LAND_N * LAND_TEXEL[3])).toFixed(5)};
    vec4 t = textureGrad(landMap, vec3(q * s1, 3.0), gx * s1, gy * s1), b = textureGrad(landMap, vec3(q.yx * s2 + 0.3, 3.0), gx.yx * s2, gy.yx * s2);
    vec2 g = (t.gb - 0.5) * 2.0 + (b.bg - 0.5) * 2.4;
    tilt = U * g.x + V * g.y;
    return vec4((2.0 * t.r) * mix(1.0, 2.0 * b.r, 0.8), t.a, b.a, 0.0);
  }
`;

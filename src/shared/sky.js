// Clear-sky radiance after Preetham, Shirley & Smits (1999), "A practical
// analytic model for daylight", SIGGRAPH 99, Appendix A.2: the Perez et al.
// (1993) distribution with coefficients linear in turbidity T, and zenith
// luminance and chromaticity from T and the sun's zenith angle. Shared by
// the bake (skylight on every vertex) and the browser (the sky dome), so
// both see the same sky. Output is linear sRGB (D65), scaled by `scale`
// (relative units: the bake normalises it, see tools/bake/lighting.mjs).

// [slope, intercept] per coefficient A-E, multiplying [T, 1].
const PEREZ = {
  Y: [[0.1787, -1.4630], [-0.3554, 0.4275], [-0.0227, 5.3251], [0.1206, -2.5771], [-0.0670, 0.3703]],
  x: [[-0.0193, -0.2592], [-0.0665, 0.0008], [-0.0004, 0.2125], [-0.0641, -0.8989], [-0.0033, 0.0452]],
  y: [[-0.0167, -0.2608], [-0.0950, 0.0092], [-0.0079, 0.2102], [-0.0441, -1.6537], [-0.0109, 0.0529]],
};
// Zenith chromaticity: [T², T, 1] · M · [θs³, θs², θs, 1].
const ZENITH_X = [[0.0017, -0.0037, 0.0021, 0.0], [-0.0290, 0.0638, -0.0320, 0.0039], [0.1169, -0.2120, 0.0605, 0.2589]];
const ZENITH_Y = [[0.0028, -0.0061, 0.0032, 0.0], [-0.0421, 0.0897, -0.0415, 0.0052], [0.1535, -0.2676, 0.0667, 0.2669]];

// Directions at or below the horizon take the radiance just above it; the
// Perez formula diverges at θ = 90°.
export const MIN_COS = 0.01;

const perez = ([A, B, C, D, E], cosTheta, gamma) =>
  (1 + A * Math.exp(B / cosTheta)) * (1 + C * Math.exp(D * gamma) + E * Math.cos(gamma) ** 2);

const zenithChroma = (M, T, ts) => {
  const t = [T * T, T, 1], s = [ts ** 3, ts ** 2, ts, 1];
  let v = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) v += t[i] * M[i][j] * s[j];
  return v;
};

/**
 * The sky for a sun direction (unit, y up) and turbidity. Returns the Perez
 * coefficients per channel (Y, x, y), each channel's value at the zenith
 * divided by F(0, θs) (`norm`), and the sun direction: everything the shader
 * needs as uniforms.
 */
export function preethamSky(sunDir, turbidity, scale = 1) {
  const T = turbidity;
  const coeffs = Object.fromEntries(Object.entries(PEREZ).map(([k, rows]) => [k, rows.map(([a, b]) => a * T + b)]));
  const thetaS = Math.acos(Math.min(1, Math.max(MIN_COS, sunDir[1])));
  const chi = (4 / 9 - T / 120) * (Math.PI - 2 * thetaS);
  const Yz = (4.0453 * T - 4.9710) * Math.tan(chi) - 0.2155 * T + 2.4192; // kcd/m²
  const zenith = { Y: Yz, x: zenithChroma(ZENITH_X, T, thetaS), y: zenithChroma(ZENITH_Y, T, thetaS) };
  const norm = {};
  for (const k of ['Y', 'x', 'y']) norm[k] = zenith[k] / perez(coeffs[k], 1, thetaS);
  return { coeffs, norm, sunDir: [...sunDir], scale };
}

/** Linear sRGB radiance from direction d (unit, y up). Sun disc excluded. */
export function skyRadianceFrom(sky, d, out = [0, 0, 0]) {
  const cosTheta = Math.max(MIN_COS, d[1]);
  const s = sky.sunDir;
  const gamma = Math.acos(Math.min(1, Math.max(-1, d[0] * s[0] + d[1] * s[1] + d[2] * s[2])));
  const Y = sky.norm.Y * perez(sky.coeffs.Y, cosTheta, gamma) * sky.scale;
  const x = sky.norm.x * perez(sky.coeffs.x, cosTheta, gamma);
  const y = sky.norm.y * perez(sky.coeffs.y, cosTheta, gamma);
  const X = (x / y) * Y, Z = ((1 - x - y) / y) * Y;
  out[0] = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  out[1] = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  out[2] = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
  return out;
}

/** GLSL counterpart of skyRadianceFrom; uniforms are set by skyUniforms(). */
export const SKY_GLSL = /* glsl */ `
  uniform float skyCY[5], skyCx[5], skyCy[5];
  uniform vec3 skyNorm; // Y, x, y
  uniform vec3 skySun;
  uniform float skyScale;
  float skyPerez(float c[5], float cosTheta, float gamma) {
    float cg = cos(gamma);
    return (1.0 + c[0] * exp(c[1] / cosTheta)) * (1.0 + c[2] * exp(c[3] * gamma) + c[4] * cg * cg);
  }
  vec3 skyRadiance(vec3 d) {
    float cosTheta = max(${MIN_COS.toFixed(3)}, d.y);
    float gamma = acos(clamp(dot(d, skySun), -1.0, 1.0));
    float Y = skyNorm.x * skyPerez(skyCY, cosTheta, gamma) * skyScale;
    float x = skyNorm.y * skyPerez(skyCx, cosTheta, gamma);
    float y = skyNorm.z * skyPerez(skyCy, cosTheta, gamma);
    vec3 XYZ = vec3(x / y * Y, Y, (1.0 - x - y) / y * Y);
    return mat3(3.2406, -0.9689, 0.0557, -1.5372, 1.8758, -0.2040, -0.4986, 0.0415, 1.0570) * XYZ;
  }
`;

/** Uniform values for SKY_GLSL, as plain arrays. */
export function skyUniforms(sky) {
  return {
    skyCY: sky.coeffs.Y, skyCx: sky.coeffs.x, skyCy: sky.coeffs.y,
    skyNorm: [sky.norm.Y, sky.norm.x, sky.norm.y], skySun: sky.sunDir, skyScale: sky.scale,
  };
}

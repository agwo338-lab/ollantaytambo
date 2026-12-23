// The air between the eye and what it sees: the sky's light by direction and
// the haze on distant ground, one physical model behind both (tools/sky/air.py,
// parameters in src/shared/params/air.js).
//
// Units. The bakes store irradiance E and the viewer draws a surface as
// albedo × E, which is π times its radiance. The sky is therefore drawn at π
// times its radiance too; the bakes' own sky (the scene's `extras`), which
// lights the ground, is not touched, and this one gives level ground the
// same skylight.
//
// Haze. Molecules thin with height by a third every 8 km, aerosol every
// `depth` m above `base`, and both take more from blue than from red. What
// they take is replaced by the light of the horizon sky on that bearing, so
// that land fades into the sky behind it whichever way one looks.
import * as THREE from 'three';
import { skyRadianceFrom } from '../shared/sky.js';
import AIR from '../sky/data/air.json';

const { rows: ROWS, columns: COLS } = AIR;

function decode() {
  const bytes = Uint8Array.from(atob(AIR.sky), (c) => c.charCodeAt(0)), q = new Uint16Array(bytes.buffer), [low, high] = AIR.log2;
  return Float32Array.from(q, (v) => 2 ** (low + ((high - low) * v) / 65535));
}

// The table drawn finer, by Catmull-Rom splines on its logarithm, so that the card's straight lines between texels do not show.
const FINE = 4;
function refine(table) {
  const w = (COLS - 1) * FINE + 1, h = (ROWS - 1) * FINE + 1;
  const weights = (t) => [-0.5 * t + t * t - 0.5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, 0.5 * t + 2 * t * t - 1.5 * t ** 3, -0.5 * t * t + 0.5 * t ** 3];
  const W = Array.from({ length: FINE }, (_, i) => weights(i / FINE));
  const log = table.map(Math.log2), out = new Uint16Array(w * h * 4);
  // Beyond the table's ends: the bearings mirror; the rows go on in a straight line.
  const at = (r, c, k) => {
    c = c < 0 ? -c : c >= COLS ? 2 * (COLS - 1) - c : c;
    if (r < 0) return 2 * at(0, c, k) - at(-r, c, k);
    if (r >= ROWS) return 2 * at(ROWS - 1, c, k) - at(2 * (ROWS - 1) - r, c, k);
    return log[(r * COLS + c) * 3 + k];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.floor(y / FINE), c = Math.floor(x / FINE), wy = W[y % FINE], wx = W[x % FINE];
    for (let k = 0; k < 3; k++) {
      let v = 0;
      for (let i = 0; i < 4; i++) if (wy[i]) for (let j = 0; j < 4; j++) if (wx[j]) v += wy[i] * wx[j] * at(r + i - 1, c + j - 1, k);
      out[(y * w + x) * 4 + k] = THREE.DataUtils.toHalfFloat(2 ** v);
    }
    out[(y * w + x) * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

const vec = (v) => new THREE.Vector3(...v);
/** Shared by every material the haze lies on. */
export const airUniforms = {
  airMolecules: { value: vec(AIR.extinction.molecules) },
  airAerosol: { value: vec(AIR.extinction.aerosol) },
  airHorizon: { value: [vec(AIR.horizon.a), vec(AIR.horizon.b), vec(AIR.horizon.c)] },
  airSun: { value: new THREE.Vector3(0, 1, AIR.horizon.k) }, // the sun's bearing (x, z) and the fit's k
};

/**
 * Sets the air for a scene's sun; returns the sky's texture. The table holds
 * for the moment it was made for; for another, the bake's own sky model
 * stands in, at the same scale, until tools/sky/air.py is run for it.
 */
export function setAir(sunDirection, model) {
  const s = sunDirection, h = Math.hypot(s[0], s[2]);
  airUniforms.airSun.value.set(s[0] / h, s[2] / h, AIR.horizon.k);
  let table = decode();
  if (s[0] * AIR.sun[0] + s[1] * AIR.sun[1] + s[2] * AIR.sun[2] < Math.cos(0.02)) {
    console.warn('No sky table for this sun (tools/sky/air.py)');
    const sky = { coeffs: { Y: model.skyCY, x: model.skyCx, y: model.skyCy }, norm: { Y: model.skyNorm[0], x: model.skyNorm[1], y: model.skyNorm[2] }, sunDir: s, scale: model.skyScale };
    table = table.map((_, i) => 0);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const y = (r / (ROWS - 1)) ** 2, f = Math.sqrt(1 - y * y) / h, a = (c / (COLS - 1)) * Math.PI, co = Math.cos(a), si = Math.sin(a);
      table.set(skyRadianceFrom(sky, [(s[0] * co - s[2] * si) * f, y, (s[2] * co + s[0] * si) * f]).map((v) => Math.max(1e-3, v * Math.PI)), (r * COLS + c) * 3);
    }
    const mean = [0, 1, 2].map((k) => { let m = 0; for (let c = 0; c < COLS; c++) m += table[c * 3 + k] / COLS; return m; });
    airUniforms.airHorizon.value[0].set(...mean); airUniforms.airHorizon.value[1].set(0, 0, 0); airUniforms.airHorizon.value[2].set(0, 0, 0);
  }
  return refine(table);
}

/** haze(light, v): what is left of a surface's light, and what the air adds, over the way v (m) from the eye, in the drawn frame. */
export const AIR_GLSL = /* glsl */ `
  uniform vec3 airMolecules, airAerosol, airHorizon[3], airSun;
  vec3 airLight(vec3 v) {
    float u = dot(v.xz, airSun.xy) / max(length(v.xz), 1e-3);
    return airHorizon[0] + airHorizon[1] * u + airHorizon[2] * exp(airSun.z * (u - 1.0));
  }
  vec3 airThrough(vec3 v) {
    float a = max(0.0, cameraPosition.y - ${AIR.extinction.base.toFixed(1)}) / ${AIR.extinction.depth.toFixed(1)}, b = max(0.0, cameraPosition.y + v.y - ${AIR.extinction.base.toFixed(1)}) / ${AIR.extinction.depth.toFixed(1)};
    // The aerosol's mean along the way: exact for its fall with height, the middle's where the way is nearly level.
    float d = b - a, m = abs(d) < 0.05 ? exp(-0.5 * (a + b)) : (exp(-a) - exp(-b)) / d;
    return exp(-length(v) * (airMolecules * exp(-(cameraPosition.y + 0.5 * v.y) / 8000.0) + airAerosol * m));
  }
  vec3 haze(vec3 light, vec3 v) {
    vec3 through = airThrough(v);
    return light * through + airLight(v) * (1.0 - through);
  }`;

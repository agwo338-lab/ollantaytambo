// The lighting model. The bake uses it to compute irradiance; exposure and
// the tone curve are applied at runtime (src/render/tonemap.js mirrors
// `tonemap` below). All radiance values are linear RGB in arbitrary units.

export const LIGHTING = {
  // Clear dry-season sky at ~2,800 m: a deep zenith and a pale horizon.
  sunColor: [1.0, 0.94, 0.84],
  sunIntensity: 3.2,
  skyZenith: [0.16, 0.30, 0.62],
  skyHorizon: [0.52, 0.62, 0.76],
  skyIntensity: 1.0,
  exposure: 0.42, // runtime only: changing it needs no ray tracing
  // Bounce light: the hit surface's own sky light is approximated as this
  // fraction of the mean sky radiance.
  bounceSky: 0.6,
  // Rays per vertex for sky visibility and one-bounce indirect light.
  skySamples: 48,
  // Sun visibility is averaged over this many points across each vertex's
  // footprint (see a part's `footprint`), which softens shadow edges.
  sunSamples: 5,
  // Origin offset along the normal, to avoid self-hits (metres).
  bias: 0.5,
};

/** Sky radiance arriving from direction d (unit, y up). Sun disc excluded. */
export function skyRadiance(d, sunDir, out = [0, 0, 0]) {
  const up = Math.max(0, d[1]);
  const t = Math.sqrt(up);
  // Mild circumsolar brightening.
  const cosSun = d[0] * sunDir[0] + d[1] * sunDir[1] + d[2] * sunDir[2];
  const halo = 1 + 0.6 * Math.max(0, cosSun) ** 8;
  for (let i = 0; i < 3; i++) {
    out[i] = (LIGHTING.skyHorizon[i] * (1 - t) + LIGHTING.skyZenith[i] * t) * LIGHTING.skyIntensity * halo;
  }
  return out;
}

/** ACES filmic fit (Narkowicz 2015) with exposure; same as the runtime shader. */
export function tonemap(c) {
  return c.map((x) => {
    x *= LIGHTING.exposure;
    return Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)));
  });
}

// The lighting model. The bake uses it to compute irradiance; `exposure` and
// `toe` are passed to the runtime display transform (src/render/tonemap.js:
// the ACES fit of Narkowicz 2015, whose linear coefficient, 0.03 there, is
// `toe`). All radiance values are linear RGB in arbitrary units.

export const LIGHTING = {
  // Clear dry-season sky at ~2,800 m: a deep zenith and a pale horizon.
  // Skylight on level ground is about 15% of the direct sun on it, as for a
  // clear sky at altitude (a diffuse fraction of 10-15% of global irradiance).
  sunColor: [1.0, 0.94, 0.84],
  sunIntensity: 3.2,
  skyZenith: [0.10, 0.24, 0.62],
  skyHorizon: [0.50, 0.62, 0.80],
  skyIntensity: 0.8,
  // Albedos are measured surface reflectances (0.04-0.13 for this ground),
  // so the exposure is set like a camera's on a dark landscape: sunlit dry
  // grass lands in the middle of the display range. The toe is lifted from
  // the ACES fit's 0.03 so that shade keeps some detail.
  // exposure and toe are applied at runtime: changing them needs no ray tracing.
  exposure: 0.8,
  toe: 0.10,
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

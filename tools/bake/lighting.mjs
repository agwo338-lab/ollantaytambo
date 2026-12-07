// The lighting model. The bake uses it to compute irradiance; `exposure` and
// `toe` are passed to the runtime display transform (src/render/tonemap.js:
// the ACES fit of Narkowicz 2015, whose linear coefficient, 0.03 there, is
// `toe`). Radiance and irradiance are linear RGB in arbitrary units: the sun
// delivers sunColor·sunIntensity on a surface facing it.

import { values, SKY } from '../../src/shared/params/index.js';
import { preethamSky, skyRadianceFrom } from '../../src/shared/sky.js';

export const LIGHTING = {
  sunColor: [1.0, 0.94, 0.84],
  sunIntensity: 3.2,
  // The sky: Preetham's clear sky at this turbidity, scaled so that
  // skylight on level ground is skyToSun times the direct sun on it.
  ...values(SKY),
  // Albedos are measured surface reflectances (0.04-0.13 for this ground),
  // so the exposure is set like a camera's on a dark landscape: sunlit dry
  // grass lands in the middle of the display range. The toe is lifted from
  // the ACES fit's 0.03 so that shade keeps some detail.
  // exposure and toe are applied at runtime: changing them needs no ray tracing.
  exposure: 0.8,
  toe: 0.10,
  // Bounce light: the hit surface's own skylight is approximated as this
  // fraction of the skylight on level ground.
  bounceSky: 0.6,
  // Rays per vertex for sky visibility and one-bounce indirect light.
  skySamples: 48,
  // Sun visibility is averaged over this many points across each vertex's
  // footprint (see a part's `footprint`), which softens shadow edges.
  sunSamples: 5,
  // Origin offset along the normal, to avoid self-hits (metres).
  bias: 0.5,
};

const luminance = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Irradiance on an upward surface from the sky radiance function f(d). */
export function horizontalIrradiance(f, n = 64) {
  const e = [0, 0, 0], r = [0, 0, 0];
  const dTheta = Math.PI / 2 / n, dPhi = Math.PI / n;
  for (let i = 0; i < n; i++) {
    const th = (i + 0.5) * dTheta;
    for (let j = 0; j < 2 * n; j++) {
      const ph = (j + 0.5) * dPhi;
      f([Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], r);
      const w = Math.cos(th) * Math.sin(th) * dTheta * dPhi;
      for (let k = 0; k < 3; k++) e[k] += r[k] * w;
    }
  }
  return e;
}

/**
 * The sky for sun direction S, in the bake's units: a model for
 * src/shared/sky.js, and its irradiance on level ground (`horizontal`).
 */
export function createSky(S) {
  const unit = preethamSky(S, LIGHTING.turbidity);
  const sunOnGround = luminance(LIGHTING.sunColor) * LIGHTING.sunIntensity * Math.max(0, S[1]);
  const e = horizontalIrradiance((d, out) => skyRadianceFrom(unit, d, out));
  const sky = preethamSky(S, LIGHTING.turbidity, (LIGHTING.skyToSun * sunOnGround) / luminance(e));
  return { model: sky, horizontal: horizontalIrradiance((d, out) => skyRadianceFrom(sky, d, out)) };
}

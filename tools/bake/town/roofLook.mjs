// The age, colour and form of a thatched roof, drawn from the registry.
import { TOWN, values } from '../../../src/shared/params/index.js';

const { roof: R, albedo: { thatch: THATCH } } = values(TOWN); // THATCH: [old, one to three years, new]
const rand = (seed) => {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

// The thatch's albedo by newness, through the three registry colours.
export function thatchColour(k) {
  const [a, b, t] = k < 0.5 ? [THATCH[0], THATCH[1], k / 0.5] : [THATCH[1], THATCH[2], (k - 0.5) / 0.5];
  return a.map((v, i) => v + (b[i] - v) * t);
}
// The form of a roof's thatch (./thatch.mjs), drawn from the registry
// by its age; `colour` is its albedo, for the tint of patches of new straw.
export function roofLook(seed, k, colour = thatchColour(k)) {
  const r = (i) => rand(seed * 131 + i * 7919 + 17);
  const lerp = (a, b, t) => a + (b - a) * t;
  const wear = 1 - k;
  const weathered = k < 0.2;
  // Most roofs are trimmed; some weathered ones are left ragged (roof.neglect).
  const neglected = weathered && r(1) < R.neglect;
  const [fLo, fHi] = R.fringe;
  return {
    wear,
    lip: lerp(R.thatchLip[0], R.thatchLip[1], r(2)),
    layers: r(3) < 0.5 ? R.eaveLayers[0] : R.eaveLayers[1],
    round: R.eaveRound,
    wisps: lerp(R.wisps[0], R.wisps[1], wear) * (neglected ? 1.3 : 1),
    wobble: R.eaveWave[0] * (0.6 + 0.4 * wear),
    waveLength: R.eaveWave[1] * (0.7 + 0.6 * r(4)),
    fringe: neglected ? [0.04, lerp(0.08, fHi, r(5))] : [0.015, lerp(fLo, 0.08, r(5) * (0.4 + 0.6 * wear))],
    bulge: lerp(R.slopeBulge[0], R.slopeBulge[1], r(6)),
    course: lerp(R.cordRowSpacing[0], R.cordRowSpacing[1], r(7)),
    mound: lerp(R.moundAmplitude[0], R.moundAmplitude[1], wear) * (0.85 + 0.3 * r(8)),
    lump: 0.7, // m: noise lattice of the bundles' lumps along a course, about 0.5-0.8 m from crest to crest
    lowFreq: 0.01 + 0.025 * wear,
    slumps: weathered && r(9) < R.slumpShare ? (r(10) < 0.3 ? 2 : 1) : 0,
    slumpDepth: R.slump,
    sag: lerp(R.sag[0], R.sag[1], 0.3 * r(11) + 0.7 * wear),
    ridgeWave: lerp(R.ridgeWave[0], R.ridgeWave[1], wear),
    cap: { width: lerp(R.ridgeCap[0][0], R.ridgeCap[0][1], r(12)), height: lerp(R.ridgeCap[1][0], R.ridgeCap[1][1], r(13) ** 2) },
    straws: { height: R.ridgeStraws, perMetre: lerp(R.ridgeStrawDensity[0], R.ridgeStrawDensity[1], wear) * (neglected ? 1.3 : 1) },
    capCords: r(14) < R.ridgeCords ? lerp(R.ridgeCordSpacing[0], R.ridgeCordSpacing[1], r(15)) : 0,
    cordRadius: R.fieldCord * 1.5,
    verge: R.verge,
    stain: lerp(0.93, R.stain, wear),
    patch: weathered && r(16) < R.patches ? THATCH[2].map((v, i) => (v / colour[i]) * 0.95) : null,
  };
}

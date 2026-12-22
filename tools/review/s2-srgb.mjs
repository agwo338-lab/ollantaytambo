// Sentinel-2 reflectances as linear sRGB albedos. The composites give each
// ground-cover class as B04, B03, B02 (stored as R, G, B), but the bands are
// not sRGB's primaries: the eye's (CIE 1931) red takes in the orange and
// yellow where a leaf reflects more than in B04's chlorophyll trough, its
// green the blue-green and yellow either side of B03's green peak. For a
// smooth spectrum (soil, rock, litter) the bands and sRGB nearly agree; for
// green leaves they do not.
//
// The method: each class's three bands are unmixed into laboratory spectra
// of a green canopy, dry litter and soil (non-negative least squares over
// the end-members' own Sentinel-2 bands, by the bands' spectral responses),
// each end-member's colour taken through the CIE 1931 2° observer under
// D65 into linear sRGB, and the class's sRGB is the same mixture of those
// colours plus what the mixture leaves of the bands (taken as it is). The
// green canopy is the leaf spectrum through an isotropic multiple-scattering
// canopy (Hapke: R = (1 − γ)/(1 + γ), γ = √(1 − ω), ω = 2ρ), as for the
// llaqta's sward. Shade in a pixel scales the mixture; it is neutral here.
//
//   node tools/review/s2-srgb.mjs fetch    downloads the spectra (about 30 MB) into data/raw/spectra/
//   node tools/review/s2-srgb.mjs [--class a,b] [--members]
//
// Spectra: USGS Spectral Library Version 7 (Kokaly et al. 2017, U.S.
// Geological Survey Data Series 1035, doi:10.3133/ds1035; public domain):
// the spectra convolved to the ASD's 1 nm channels, and its Sentinel-2
// spectral response functions; ECOSTRESS Spectral Library 1.0 (Meerdink et
// al. 2019, Remote Sensing of Environment 230: 111196; the JHU soils of
// Baldridge et al. 2009). CIE 1931 2° colour-matching functions and D65 at
// 5 nm (CIE 015:2018, as tabulated by colour-science 0.4). A review tool:
// the values go into the parameters by hand, nothing here is read by the
// bake.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { args } from './lib.mjs';

const A = args(process.argv.slice(2), ['members']);
const RAW = 'data/raw/spectra';
const USGS = `${RAW}/usgs-splib07`, ECO = `${RAW}/ecostress`;
const SB = 'https://www.sciencebase.gov/catalog/file/get/586e8c88e4b0f5ce109fccae?f=__disk__';
const ZIPS = {
  asd: `${SB}6f%2F81%2F62%2F6f8162500e6f3d250883a27b3def74cb77b927fc`, // ASCIIdata_splib07b_cvASD.zip
  s2: `${SB}b4%2Fc4%2Ffd%2Fb4c4fdcbfcda3a1d8bdf8d9823278349b3b294e2`, // ASCIIdata_splib07b_rsSentinel2.zip
};
// ECOSTRESS soils (brown loams of the USDA collection, JHU) and granites.
const SOILS = ['inceptisol.haplumbrept.none.all.88p4699', 'inceptisol.haplumbrept.none.all.86p4561', 'inceptisol.xerumbrept.none.all.87p325',
  'inceptisol.dystrochrept.none.all.88p2535', 'inceptisol.cryumbrept.none.all.87p3855', 'mollisol.hapludoll.none.all.87p764',
  'utisol.hapludult.none.all.87p707', 'entisol.ustifluvent.none.all.82p2230'];
const ROCKS = ['igneous.felsic.solid.all.granite_h3', 'igneous.felsic.fine.all.granite_h1'];

if (A._[0] === 'fetch') {
  mkdirSync(ECO, { recursive: true });
  for (const [k, url] of Object.entries(ZIPS)) {
    const zip = `${USGS}/${k}.zip`;
    mkdirSync(`${USGS}/${k}`, { recursive: true });
    if (!existsSync(zip)) execFileSync('curl', ['-sSL', '--max-time', '900', '-o', zip, url], { stdio: 'inherit' });
    execFileSync('unzip', ['-q', '-o', zip, '-d', `${USGS}/${k}`], { stdio: 'inherit' });
  }
  for (const [kind, names] of [['soil', SOILS], ['rock', ROCKS]]) for (const n of names) {
    const f = `${ECO}/${kind}.${n}.txt`;
    if (!existsSync(f)) execFileSync('curl', ['-sSL', '--max-time', '60', '-o', f, `https://speclib.jpl.nasa.gov/ecospeclibdata/${kind}.${n}.jhu.becknic.spectrum.txt`], { stdio: 'inherit' });
  }
  console.log(`spectra in ${RAW}`);
  process.exit(0);
}

// --- Spectra on a 1 nm grid, 380-1000 nm ---------------------------------------------------
const W0 = 380, W1 = 1000, N = W1 - W0 + 1;
const grid = (pairs) => {
  // pairs [[nm, value]] ascending; linear interpolation, held flat beyond the ends.
  const out = new Float64Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const w = W0 + i;
    while (j < pairs.length - 2 && pairs[j + 1][0] < w) j++;
    const [a, va] = pairs[j], [b, vb] = pairs[j + 1];
    out[i] = w <= a ? va : w >= b ? vb : va + ((vb - va) * (w - a)) / (b - a);
  }
  return out;
};
const numbers = (file) => readFileSync(file, 'utf8').split('\n').slice(1).map(Number).filter((v, i, a) => i < a.length && Number.isFinite(v));
const asdDir = `${USGS}/asd/ASCIIdata_splib07b_cvASD`;
const asdW = numbers(`${asdDir}/s07_ASD_Wavelengths_ASD_0.35-2.5_microns_2151_ch.txt`).map((u) => u * 1000);
const usgs = (name) => {
  const ch = readdirSync(`${asdDir}/ChapterV_Vegetation`).includes(`s07_ASD_${name}.txt`) ? 'ChapterV_Vegetation' : 'ChapterS_SoilsAndMixtures';
  const v = numbers(`${asdDir}/${ch}/s07_ASD_${name}.txt`);
  return grid(asdW.map((w, i) => [w, v[i]]).filter(([, r]) => r > -1));
};
const eco = (kind, name) => {
  const pairs = readFileSync(`${ECO}/${kind}.${name}.txt`, 'utf8').split('\n').map((l) => l.trim().split(/\s+/).map(Number))
    .filter((p) => p.length === 2 && p.every(Number.isFinite)).map(([um, pct]) => [um * 1000, pct / 100]).sort((a, b) => a[0] - b[0]);
  return grid(pairs);
};
const mean = (specs) => { const o = new Float64Array(N); for (const s of specs) for (let i = 0; i < N; i++) o[i] += s[i] / specs.length; return o; };
const canopy = (leaf) => leaf.map((r) => { const g = Math.sqrt(1 - Math.min(0.999, 2 * r)); return (1 - g) / (1 + g); });

// --- Sentinel-2 bands by their spectral responses (USGS's tables, S2A) ----------------------
const s2Dir = `${USGS}/s2/ASCIIdata_splib07b_rsSentinel2`;
const srfW = numbers(`${s2Dir}/S07SNTL2_Wavelengths_microns_for_Sentinel-2_SRFs.txt`).map((u) => u * 1000);
const SRF = Object.fromEntries([['B02', 2], ['B03', 3], ['B04', 4], ['B08', 8]].map(([b, n]) => {
  const v = numbers(`${s2Dir}/S07SNTL2_SRF_Band_${n}_Sentinel2_Band_B${n === 8 ? 8 : n}.txt`);
  return [b, grid(srfW.map((w, i) => [w, Math.max(0, v[i] ?? 0)]))];
}));
const band = (s, b) => { let a = 0, w = 0; for (let i = 0; i < N; i++) { a += s[i] * SRF[b][i]; w += SRF[b][i]; } return a / w; };
const bands = (s) => [band(s, 'B04'), band(s, 'B03'), band(s, 'B02')];

// --- CIE 1931 2°, D65, 5 nm: [nm, x̄, ȳ, z̄, D65] ------------------------------------------
const CIE = [
  [380, 0.001368, 3.9e-05, 0.00645, 49.98], [385, 0.002236, 6.4e-05, 0.01055, 52.31], [390, 0.004243, 0.00012, 0.02005, 54.65],
  [395, 0.00765, 0.000217, 0.03621, 68.7], [400, 0.01431, 0.000396, 0.06785, 82.75], [405, 0.02319, 0.00064, 0.1102, 87.12],
  [410, 0.04351, 0.00121, 0.2074, 91.49], [415, 0.07763, 0.00218, 0.3713, 92.46], [420, 0.13438, 0.004, 0.6456, 93.43],
  [425, 0.21477, 0.0073, 1.03905, 90.06], [430, 0.2839, 0.0116, 1.3856, 86.68], [435, 0.3285, 0.01684, 1.62296, 95.77],
  [440, 0.34828, 0.023, 1.74706, 104.86], [445, 0.34806, 0.0298, 1.7826, 110.94], [450, 0.3362, 0.038, 1.77211, 117.01],
  [455, 0.3187, 0.048, 1.7441, 117.41], [460, 0.2908, 0.06, 1.6692, 117.81], [465, 0.2511, 0.0739, 1.5281, 116.34],
  [470, 0.19536, 0.09098, 1.28764, 114.86], [475, 0.1421, 0.1126, 1.0419, 115.39], [480, 0.09564, 0.13902, 0.81295, 115.92],
  [485, 0.05795, 0.1693, 0.6162, 112.37], [490, 0.03201, 0.20802, 0.46518, 108.81], [495, 0.0147, 0.2586, 0.3533, 109.08],
  [500, 0.0049, 0.323, 0.272, 109.35], [505, 0.0024, 0.4073, 0.2123, 108.58], [510, 0.0093, 0.503, 0.1582, 107.8],
  [515, 0.0291, 0.6082, 0.1117, 106.3], [520, 0.06327, 0.71, 0.07825, 104.79], [525, 0.1096, 0.7932, 0.05725, 106.24],
  [530, 0.1655, 0.862, 0.04216, 107.69], [535, 0.22575, 0.91485, 0.02984, 106.05], [540, 0.2904, 0.954, 0.0203, 104.41],
  [545, 0.3597, 0.9803, 0.0134, 104.23], [550, 0.43345, 0.99495, 0.00875, 104.05], [555, 0.51205, 1.0, 0.00575, 102.02],
  [560, 0.5945, 0.995, 0.0039, 100.0], [565, 0.6784, 0.9786, 0.00275, 98.17], [570, 0.7621, 0.952, 0.0021, 96.33],
  [575, 0.8425, 0.9154, 0.0018, 96.06], [580, 0.9163, 0.87, 0.00165, 95.79], [585, 0.9786, 0.8163, 0.0014, 92.24],
  [590, 1.0263, 0.757, 0.0011, 88.69], [595, 1.0567, 0.6949, 0.001, 89.35], [600, 1.0622, 0.631, 0.0008, 90.01],
  [605, 1.0456, 0.5668, 0.0006, 89.8], [610, 1.0026, 0.503, 0.00034, 89.6], [615, 0.9384, 0.4412, 0.00024, 88.65],
  [620, 0.85445, 0.381, 0.00019, 87.7], [625, 0.7514, 0.321, 0.0001, 85.49], [630, 0.6424, 0.265, 5e-05, 83.29],
  [635, 0.5419, 0.217, 3e-05, 83.49], [640, 0.4479, 0.175, 2e-05, 83.7], [645, 0.3608, 0.1382, 1e-05, 81.86],
  [650, 0.2835, 0.107, 0.0, 80.03], [655, 0.2187, 0.0816, 0.0, 80.12], [660, 0.1649, 0.061, 0.0, 80.21],
  [665, 0.1212, 0.04458, 0.0, 81.25], [670, 0.0874, 0.032, 0.0, 82.28], [675, 0.0636, 0.0232, 0.0, 80.28],
  [680, 0.04677, 0.017, 0.0, 78.28], [685, 0.0329, 0.01192, 0.0, 74.0], [690, 0.0227, 0.00821, 0.0, 69.72],
  [695, 0.01584, 0.005723, 0.0, 70.67], [700, 0.011359, 0.004102, 0.0, 71.61], [705, 0.008111, 0.002929, 0.0, 72.98],
  [710, 0.00579, 0.002091, 0.0, 74.35], [715, 0.004109, 0.001484, 0.0, 67.98], [720, 0.002899, 0.001047, 0.0, 61.6],
  [725, 0.002049, 0.00074, 0.0, 65.74], [730, 0.00144, 0.00052, 0.0, 69.89], [735, 0.001, 0.000361, 0.0, 72.49],
  [740, 0.00069, 0.000249, 0.0, 75.09], [745, 0.000476, 0.000172, 0.0, 69.34], [750, 0.000332, 0.00012, 0.0, 63.59],
  [755, 0.000235, 8.5e-05, 0.0, 55.01], [760, 0.000166, 6e-05, 0.0, 46.42], [765, 0.000117, 4.2e-05, 0.0, 56.61],
  [770, 8.3e-05, 3e-05, 0.0, 66.81], [775, 5.9e-05, 2.1e-05, 0.0, 65.09], [780, 4.2e-05, 1.5e-05, 0.0, 63.38],
];
const YN = CIE.reduce((s, r) => s + r[2] * r[4], 0);
// XYZ to linear sRGB (IEC 61966-2-1, D65 white).
const M = [[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.204, 1.057]];
const srgb = (s) => {
  const xyz = [0, 0, 0];
  for (const [w, x, y, z, e] of CIE) { const r = s[w - W0]; xyz[0] += r * x * e / YN; xyz[1] += r * y * e / YN; xyz[2] += r * z * e / YN; }
  return M.map((m) => m[0] * xyz[0] + m[1] * xyz[1] + m[2] * xyz[2]);
};

// --- End-members ------------------------------------------------------------------------------
const LEAF = {
  grass: { label: 'green grass (Lawn_Grass_GDS91 green)', s: usgs('Lawn_Grass_GDS91_green_BECKa_AREF') },
  broadleaf: { label: 'green broadleaf leaves (mean: aspen, maple, oak, walnut)', s: mean(['Aspen_Aspen-1_green-top_ASDFRa_AREF', 'Maple_Leaves_DW92-1_BECKa_AREF', 'Oak_Oak-Leaf-1_fresh_ASDFRa_AREF', 'Walnut_Leaf_SUN_(Green)_BECKa_AREF'].map(usgs)) },
  // Leaves, not the whole-bush field spectra (which hold stems, shade and soil).
  shrub: { label: 'evergreen shrub leaves (mean: manzanita, blackbrush, juniper)', s: mean(['Manzanita_CA01-ARVI-7_leaves_ASDFRa_AREF', 'Blackbrush_ANP92-9A_leaves_BECKa_AREF', 'Juniper_IH91-4B_BECKa_AREF'].map(usgs)) },
};
const MEMBERS = {
  ...Object.fromEntries(Object.entries(LEAF).map(([k, v]) => [`canopy:${k}`, { label: `closed canopy of ${v.label}`, s: canopy(v.s) }])),
  litter: { label: 'dry grass and litter (Grass_Golden_Dry_GDS480)', s: usgs('Grass_Golden_Dry_GDS480_ASDFRa_AREF') },
  soil: { label: `brown soil (ECOSTRESS, mean of ${SOILS.length} USDA loams)`, s: mean(SOILS.map((n) => eco('soil', n))) },
  granite: { label: 'granite (ECOSTRESS, light grey, solid)', s: eco('rock', ROCKS[0]) },
  // Lichens on rock (USGS): crustose and foliose, grey to dark and yellow-green.
  ...Object.fromEntries(['Acarospora-1', 'Licedea-1', 'Licedea-2', 'Xanthoparmelia-1', 'Xanthoparmelia-2', 'Xanthoria-1']
    .map((n) => [`lichen:${n}`, { label: `lichen ${n.replace('Licedea', 'Lecidea')} (USGS)`, s: usgs(`Lichen_${n}_ASDFRb_AREF`) }])),
};
for (const m of Object.values(MEMBERS)) { m.b = bands(m.s); m.rgb = srgb(m.s); m.ndvi = (band(m.s, 'B08') - m.b[0]) / (band(m.s, 'B08') + m.b[0]); }

// --- Classes: the composites' values as the bands read them ---------------------------------
// [key, label, B04/B03/B02, canopy end-member]
const CLASSES = [
  ['landcover.stubble', 'Valley fields after harvest', [0.094, 0.081, 0.053], 'grass'],
  ['landcover.greenPlot', 'Green irrigated plots', [0.042, 0.057, 0.030], 'grass'],
  ['landcover.terrace', 'Terraced slopes', [0.085, 0.072, 0.050], 'grass'],
  ['landcover.grass', 'Slope grass and scrub', [0.072, 0.061, 0.045], 'grass'],
  ['landcover.puna', 'Puna grassland', [0.074, 0.061, 0.042], 'grass'],
  ['landcover.shrub', 'Shrub thicket', [0.045, 0.044, 0.032], 'shrub'],
  ['landcover.wood', 'Native scrub woodland', [0.056, 0.052, 0.037], 'shrub'],
  ['landcover.riparian', 'Wooded river margins', [0.048, 0.050, 0.034], 'broadleaf'],
  ['landcover.wetland', 'High-altitude bog', [0.050, 0.062, 0.038], 'grass'],
  ['landcover.forest', 'Montane cloud forest canopy', [0.024, 0.034, 0.019], 'broadleaf'],
  ['mp.cover.albedo.grass', 'Slope grass under the cloud forest\'s limit, below 3,700 m', [0.054, 0.058, 0.033], 'grass'],
  ['mp.cover.albedo.shrub', 'Scrub in the cloud forest, below 3,700 m', [0.036, 0.047, 0.024], 'shrub'],
  ['mp.cover.albedo.riparian', 'Trees within 30 m of water in the gorge', [0.023, 0.033, 0.018], 'broadleaf'],
  ['mp.lawn', 'Lawns of the llaqta, late May (s2-lawns.mjs)', [0.048, 0.061, 0.031], 'grass'],
  ['mp.lawn closed', 'Lawns, closed-cover pixels', [0.034, 0.052, 0.023], 'grass'],
  // Foliage chosen in the bands' terms, beside the composites' tree and shrub medians.
  ['mp.t2.leaf', 'Cloud-forest foliage (terrain v2)', [0.045, 0.066, 0.032], 'broadleaf'],
  ['vegetation.willow', 'Willow foliage', [0.052, 0.070, 0.034], 'broadleaf'],
  ['vegetation.alder', 'Alder foliage', [0.074, 0.070, 0.040], 'broadleaf'],
  ['vegetation.molle', 'Molle foliage', [0.058, 0.068, 0.042], 'shrub'],
  ['vegetation.kiswar', 'Kiswar and chachacomo foliage', [0.042, 0.052, 0.031], 'shrub'],
  ['vegetation.polylepis', 'Polylepis foliage', [0.040, 0.048, 0.032], 'shrub'],
  ['vegetation.shrub', 'Scrub foliage', [0.046, 0.054, 0.032], 'shrub'],
  ['vegetation.cactus', 'Columnar cactus', [0.058, 0.076, 0.058], 'shrub'],
  // Non-vegetation, for comparison only.
  ['landcover.bareSoil', 'Bare field soil', [0.130, 0.103, 0.075], null],
  ['landcover.rock', 'Rock and scree', [0.100, 0.087, 0.072], null],
  ['terrain.rockGranite', 'Bare granite', [0.125, 0.112, 0.091], null],
];

// Non-negative least squares over a few end-members, by trying every subset (exact for three bands and three members).
const solve = (A3, y) => {
  // A3: columns (arrays of 3); least squares by normal equations.
  const k = A3.length;
  const AtA = A3.map((a) => A3.map((b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const Aty = A3.map((a) => a[0] * y[0] + a[1] * y[1] + a[2] * y[2]);
  // Gauss-Jordan.
  const m = AtA.map((r, i) => [...r, Aty[i]]);
  for (let c = 0; c < k; c++) {
    let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    if (Math.abs(m[c][c]) < 1e-12) return null;
    for (let r = 0; r < k; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let j = c; j <= k; j++) m[r][j] -= f * m[c][j]; }
  }
  return m.map((r, i) => r[k] / r[i]);
};
const unmix = (y, names) => {
  let best = null;
  for (let mask = 1; mask < 1 << names.length; mask++) {
    const sub = names.filter((_, i) => mask & (1 << i));
    const x = solve(sub.map((n) => MEMBERS[n].b), y);
    if (!x || x.some((v) => v < 0)) continue;
    const fit = [0, 1, 2].map((c) => sub.reduce((s, n, i) => s + x[i] * MEMBERS[n].b[c], 0));
    const err = Math.hypot(...fit.map((f, c) => f - y[c]));
    if (!best || err < best.err - 1e-9) best = { sub, x, fit, err };
  }
  return best;
};

const f3 = (v) => `[${v.map((c) => c.toFixed(3)).join(', ')}]`;
if (A.members) {
  console.log('End-members: Sentinel-2 B04/B03/B02 | linear sRGB | ratio sRGB/band | NDVI');
  for (const [k, m] of Object.entries(MEMBERS)) console.log(`  ${k.padEnd(16)} ${f3(m.b)} ${f3(m.rgb)} ×${f3(m.rgb.map((c, i) => c / m.b[i]))}  ${m.ndvi.toFixed(2)}  ${m.label}`);
}
const only = A.class ? String(A.class).split(',') : null;
console.log('Class: bands (B04, B03, B02) → linear sRGB; mixture of end-members (shares of their reflectance), residual');
for (const [key, label, y, leaf] of CLASSES) {
  if (only && !only.some((o) => key.includes(o))) continue;
  const names = leaf ? [`canopy:${leaf}`, 'litter', 'soil'] : ['soil', 'granite'];
  const u = unmix(y, names);
  const out = [0, 1, 2].map((c) => u.sub.reduce((s, n, i) => s + u.x[i] * MEMBERS[n].rgb[c], 0) + (y[c] - u.fit[c]));
  console.log(`  ${key.padEnd(28)} ${f3(y)} → ${f3(out)}  ×${f3(out.map((c, i) => c / y[i]))}  ${u.sub.map((n, i) => `${n} ${u.x[i].toFixed(2)}`).join(', ')}; residual ${u.err.toFixed(4)}  (${label}${leaf ? '' : ', not vegetation'})`);
}

// The granite's own surface: the least-vegetated granite pixels (terrain.rockGranite, as the bands
// read them) unmixed into granite and soil; the granite's share of their reflectance over the share
// of the pixel's area that is rock (A.rockArea, a choice) is the weathered, crusted rock's reflectance
// relative to the fresh laboratory sample.
if (A.rock) {
  const y = [0.125, 0.112, 0.091], area = Number(A.rockArea ?? 0.9);
  const u = unmix(y, ['soil', 'granite', 'canopy:grass']);
  const k = (u.x[u.sub.indexOf('granite')] ?? 0) / area;
  console.log(`Granite pixels ${f3(y)}: ${u.sub.map((n, i) => `${n} ${u.x[i].toFixed(2)}`).join(', ')}; rock over ${area} of the area: ${k.toFixed(2)} × fresh granite ${f3(MEMBERS.granite.rgb)} = ${f3(MEMBERS.granite.rgb.map((c) => c * k))}`);
  const crust = (d) => [0, 1, 2].map((c) => (1 - d) * MEMBERS.granite.rgb[c] + d * MEMBERS['lichen:Licedea-2'].rgb[c]);
  for (const d of [0.3, 0.5, 0.7]) console.log(`  fresh granite under dark crust (Lecidea) over ${d}: ${f3(crust(d))}`);
}

"""The clear sky over the sites by a physical model, for the viewer's sky and haze.

  python3 tools/sky/air.py [--check]

Needs numpy. Sunlight scattered by air molecules, aerosol and the ground in a
spherical atmosphere, absorbed by ozone, wavelength by wavelength, with
multiple scattering after Hillaire (2020): the light reaching the eye at
2,600 m from every direction, for the sun of the moment the bake lights.
The viewer's dome was Preetham's fit (src/shared/sky.js), made for sea level;
--check prints the two side by side. The brightness is not taken from here:
the whole is scaled to give level ground the skylight the bake gave it.
Writes src/sky/data/air.json: the sky as a table over height and bearing from the
sun, and the haze's extinction by colour. Inputs and their sources are in
src/shared/params/air.js, which is read, not repeated.
"""
import json, subprocess, sys
import numpy as np

P = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { AIR } from './src/shared/params/air.js';
import { values, SKY, HAZE } from './src/shared/params/index.js';
import { LIGHTING, createSky } from './tools/bake/lighting.mjs';
import { skyRadianceFrom } from './src/shared/sky.js';
import { sunDirection } from './tools/sky/sun.mjs';
const S = sunDirection(), sky = createSky(S);
const grid = [];
for (const e of [0.6, 2, 5, 10, 20, 40, 60, 90]) for (const a of [0, 45, 90, 135, 180]) {
  // bearing from the sun's
  const h = Math.hypot(S[0], S[2]), c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), ce = Math.cos(e * Math.PI / 180);
  const d = [(S[0] * c - S[2] * s) / h * ce, Math.sin(e * Math.PI / 180), (S[2] * c + S[0] * s) / h * ce];
  grid.push([e, a, ...skyRadianceFrom(sky.model, d)]);
}
console.log(JSON.stringify({ air: values(AIR), haze: values(HAZE), sky: values(SKY), sun: S, sunColor: LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity), horizontal: sky.horizontal, grid }));
"""]))
A = P['air']
R0, TOP = 6371.0, 100.0                      # km
WL = np.arange(380, 731, 10.0)               # nm
# Sunlight above the air, W/m2/nm, and ozone's absorption in the Chappuis band, 1e-21 cm2.
SUN = np.interp(WL, np.arange(380, 721, 20), [1.12, 1.60, 1.70, 1.80, 2.05, 2.05, 1.93, 1.85, 1.88, 1.82, 1.84, 1.76, 1.70, 1.64, 1.55, 1.50, 1.43, 1.36])
OZONE = np.interp(WL, np.arange(400, 721, 20), [0, .03, .13, .35, .70, 1.2, 1.8, 2.9, 3.8, 4.6, 5.1, 4.0, 2.8, 2.0, 1.35, .85, .55], left=0) * 1e-21


def cmf():
    """The CIE 1931 observer, by the fit of Wyman, Sloan and Shirley (2013)."""
    g = lambda x, a, m, s1, s2: a * np.exp(-0.5 * ((x - m) / np.where(x < m, s1, s2)) ** 2)
    return np.stack([g(WL, 1.056, 599.8, 37.9, 31.0) + g(WL, .362, 442.0, 16.0, 26.7) + g(WL, -.065, 501.1, 20.4, 26.2),
                     g(WL, .821, 568.8, 46.9, 40.5) + g(WL, .286, 530.9, 16.3, 31.1),
                     g(WL, 1.217, 437.0, 11.8, 36.0) + g(WL, .681, 459.0, 26.0, 13.8)])


RGB = np.array([[3.2406, -1.5372, -.4986], [-.9689, 1.8758, .0415], [.0557, -.2040, 1.0570]]) @ cmf()
rgb = lambda spectrum: spectrum @ RGB.T      # ... x wavelength -> ... x 3

um = WL / 1000
TAU_R = 0.008569 * um ** -4 * (1 + 0.0113 * um ** -2 + 0.00013 * um ** -4)      # molecules, sea level to space (Hansen and Travis 1974)
BR = TAU_R / 8.0                                                                # 1/km at sea level, scale height 8 km
floor, hm = A['aerosolBase'] / 1000, A['aerosolDepth'] / 1000
BM = A['aod'] * (um / 0.55) ** -A['angstrom'] / hm                              # aerosol extinction at its base
O3 = A['ozone'] * 2.687e16 * OZONE / 15.0                                       # over a tent 15 km deep round 25 km


def density(h):
    m = np.where(h > floor, np.exp(-(h - floor) / hm), 1.0)
    return np.exp(-h / 8.0)[..., None] * BR, m[..., None] * BM, np.clip(1 - np.abs(h - 25) / 15, 0, 1)[..., None] * O3


def leave(r, mu):
    """Distance to the top of the air and whether the ray meets the ground first (and where)."""
    b = r * mu
    top = -b + np.sqrt(np.maximum(b * b - r * r + (R0 + TOP) ** 2, 0))
    g = b * b - r * r + (R0 + GROUND) ** 2
    hit = (g > 0) & (b < 0)
    return np.where(hit, -b - np.sqrt(np.maximum(g, 0)), top), hit


GROUND = floor                               # the valley floors
# Optical depth towards space by height and angle.
HS, MS = np.linspace(0, 1, 64) ** 2 * (TOP - GROUND) + GROUND, np.linspace(-0.25, 1, 256)


def depth_table():
    h, mu = np.meshgrid(HS, MS, indexing='ij')
    r = R0 + h
    s = leave(r, mu)[0]
    out = np.zeros(h.shape + (len(WL),))
    n = 80
    for k in range(n):
        t = ((k + .5) / n) ** 2 * s
        w = ((k + 1) ** 2 - k ** 2) / n ** 2 * s
        out += sum(density(np.sqrt(r * r + t * t + 2 * r * t * mu) - R0)) * w[..., None]
    out[leave(r, mu)[1]] = 1e3
    return out


DEPTH = depth_table()


def look(table, h, mu):
    i = np.clip(np.sqrt(np.clip((h - GROUND) / (TOP - GROUND), 0, 1)) * (len(HS) - 1), 0, len(HS) - 1.001)
    j = np.clip((mu + 0.25) / 1.25 * (len(MS) - 1), 0, len(MS) - 1.001)
    i0, j0 = i.astype(int), j.astype(int)
    a, b = (i - i0)[..., None], (j - j0)[..., None]
    return (table[i0, j0] * (1 - b) + table[i0, j0 + 1] * b) * (1 - a) + (table[i0 + 1, j0] * (1 - b) + table[i0 + 1, j0 + 1] * b) * a


SSA, G = A['aerosolAlbedo'], A['aerosolAsymmetry']
rayleigh = lambda c: 3 / (16 * np.pi) * (1 + c * c)
mie = lambda c: (1 - G * G) / (4 * np.pi * (1 + G * G - 2 * G * c) ** 1.5)


def march(h0, d, sun, n, ms=None):
    """Light along rays from height h0 in directions d (y up), in units of the sun's above the air; with ms None
    isotropic scattering, and what is passed on, for the multiple-scattering table."""
    r0 = R0 + h0
    s, hit = leave(r0, d[..., 1])
    c = d @ sun
    L, T, f = np.zeros(d.shape[:-1] + (len(WL),)), np.ones(d.shape[:-1] + (len(WL),)), 0
    for k in range(n):
        t, dt = ((k + .5) / n) ** 2 * s, ((k + 1) ** 2 - k ** 2) / n ** 2 * s
        p = np.stack([d[..., 0] * t, r0 + d[..., 1] * t, d[..., 2] * t], -1)
        r = np.linalg.norm(p, axis=-1)
        h, mu = r - R0, (p @ sun) / r
        R, M, O = density(h)
        e = R + M + O
        lit = np.exp(-look(DEPTH, h, mu))
        if ms is None:
            j, f_ = (R + SSA * M) / (4 * np.pi) * lit, R + SSA * M
        else:
            j, f_ = (R * rayleigh(c)[..., None] + SSA * M * mie(c)[..., None]) * lit + (R + SSA * M) * look(ms, h, mu), 0
        a = np.exp(-e * dt[..., None])
        w = T * (1 - a) / e
        L, f, T = L + j * w, f + f_ * w, T * a
    # The ground, as dark as this land is.
    p = np.stack([d[..., 0] * s, r0 + d[..., 1] * s, d[..., 2] * s], -1)
    r = np.linalg.norm(p, axis=-1)
    mu = (p @ sun) / r
    g = np.where(hit[..., None], T * A['ground'] / np.pi * np.maximum(mu, 0)[..., None] * np.exp(-look(DEPTH, r - R0, mu)), 0)
    return L + g, f


def multiple():
    """Hillaire's table: light scattered twice and more, taken as even from all sides."""
    n = 256
    i = np.arange(n) + .5
    ph, y = np.pi * (3 - 5 ** .5) * i, 1 - 2 * i / n
    d = np.stack([np.cos(ph) * np.sqrt(1 - y * y), y, np.sin(ph) * np.sqrt(1 - y * y)], -1)
    hs, mus = HS[::7], MS[::15]
    out = np.zeros((len(hs), len(mus), len(WL)))
    for a, h in enumerate(hs):
        for b, mu in enumerate(mus):
            L, f = march(np.full(n, max(h, GROUND + .01)), d, np.array([np.sqrt(max(0, 1 - mu * mu)), mu, 0]), 24)
            out[a, b] = L.mean(0) / (1 - np.minimum(f.mean(0), .99))
    # Back onto the depth table's grid.
    fine = np.stack([[np.interp(MS, mus, out[a, :, k]) for k in range(len(WL))] for a in range(len(hs))])   # h, wl, mu
    return np.stack([[np.interp(HS, hs, fine[:, k, m]) for m in range(len(MS))] for k in range(len(WL))]).transpose(2, 1, 0)


alt = np.arcsin(P['sun'][1])
sun = np.array([np.cos(alt), np.sin(alt), 0])
MULTI = multiple()
EYE = A['eye'] / 1000


def sky(el, az):
    d = np.stack([np.cos(el) * np.cos(az), np.sin(el), np.cos(el) * np.sin(az)], -1)
    return march(np.full(el.shape, EYE), d, sun, 64, MULTI)[0] * SUN


# Skylight and sunlight on level ground.
n = 48
el, az = np.meshgrid((np.arange(n) + .5) / n * np.pi / 2, (np.arange(n) + .5) / n * np.pi, indexing='ij')
L = sky(el, az)
E = (L * (np.cos(el) * np.sin(el))[..., None]).sum((0, 1)) * (np.pi / 2 / n) * (2 * np.pi / n)
direct = SUN * np.exp(-look(DEPTH, np.array([EYE]), np.array([sun[1]]))[0]) * sun[1]
lum = np.array([.2126, .7152, .0722])
Esky, Esun = rgb(E), rgb(direct)
scale = (np.array(P['horizontal']) @ lum) / (Esky @ lum)   # to the bake's units
# Extinction by display channel at sea level (molecules) and at the aerosol's base: each channel's own light through some kilometres of it.
channel = lambda e, km: -np.log(rgb(SUN * np.exp(-e * km)) / rgb(SUN)) / km
ray, mie_ = channel(BR, 20), channel(BM, 10)

if '--check' in sys.argv:
    print('sun', np.degrees(alt), 'optical depth at 550 nm to the eye', look(DEPTH, np.array([EYE]), np.array([1.]))[0][17])
    print('skylight / sunlight on level ground, luminance: model %.3f, bake %.3f' % (Esky @ lum / (Esun @ lum), P['sky']['skyToSun']))
    print('sun colour', Esun / Esun[0], 'bake', np.array(P['sunColor']) / P['sunColor'][0])
    print('skylight colour', Esky / Esky[1], 'bake', np.array(P['horizontal']) / P['horizontal'][1])
    for h in (2.0, 2.43, 3, 4, 5):
        e = ray * np.exp(-h / 8) + mie_ * np.exp(-(h - floor) / hm)
        print('visual range at', h, 'km:', 3.912 / e)
    print(' el  az   model r g b            Preetham r g b          luminance ratio')
    for el_, az_, *c in P['grid']:
        m = rgb(sky(np.array([np.radians(el_)]), np.array([np.radians(az_)])))[0] * scale
        print('%4.1f %4d  %.3f %.3f %.3f   %.3f %.3f %.3f   %.2f' % (el_, az_, *m, *c, (m @ lum) / (np.array(c) @ lum)))

# The table: rows by the sine of the height above the horizon (even in its root), columns by bearing from the sun, 0 to 180 degrees.
ROWS, COLS = 40, 33
el = np.arcsin((np.arange(ROWS) / (ROWS - 1)) ** 2)
table = rgb(sky(*np.meshgrid(el, np.linspace(0, np.pi, COLS), indexing='ij'))) * scale * np.pi
# The horizon by u, the cosine of the bearing from the sun: a + b u + c exp(k (u - 1)), for the haze.
u, best = np.cos(np.linspace(0, np.pi, COLS)), None
for k in np.arange(1, 12, .25):
    M = np.stack([np.ones(COLS), u, np.exp(k * (u - 1))], -1)
    fit = np.linalg.lstsq(M / table[0][:, 1:2], table[0] / table[0][:, 1:2], rcond=None)[0]
    err = np.abs(M @ fit / table[0] - 1).max()
    if best is None or err < best[0]:
        best = (err, k, fit)
print('horizon fit within', best[0])
import base64, os
LOW, HIGH = -6, 4                            # log2 of the table's values
q = np.clip((np.log2(table) - LOW) / (HIGH - LOW), 0, 1)
os.makedirs('src/sky/data', exist_ok=True)
r = lambda a: [float('%.4g' % v) for v in np.ravel(a)]
json.dump({'note': 'Written by tools/sky/air.py from src/shared/params/air.js.', 'sun': r(P['sun']), 'rows': ROWS, 'columns': COLS, 'log2': [LOW, HIGH],
           'horizon': {'k': float(best[1]), 'a': r(best[2][0]), 'b': r(best[2][1]), 'c': r(best[2][2])},
           'extinction': {'molecules': r(ray / 1000), 'aerosol': r(mie_ / 1000), 'base': A['aerosolBase'], 'depth': A['aerosolDepth']},
           'sky': base64.b64encode((q * 65535).round().astype('<u2').tobytes()).decode()}, open('src/sky/data/air.json', 'w'))
print('src/sky/data/air.json', os.path.getsize('src/sky/data/air.json'))

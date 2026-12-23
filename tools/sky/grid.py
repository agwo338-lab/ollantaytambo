"""The far land's grid, shared by tools/sky/*.py.

Rows and columns stand along x and z of the region's frame, `S0` m apart over
the corridor's box and ever wider away from it (by `K` a metre), out to REACH:
what a texel or a triangle covers in the eye stays about the same. (x, z) and
the grid's (u, v) turn into each other by a formula, which the viewer's
shader knows too (src/sky/farLand.js).
"""
import json, math, os, subprocess
import numpy as np

RAW, OUT = 'data/raw/sky', 'src/sky/data'
C = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { REGIONS, regionBox, frameToLonLat, lonLatToFrame, SITES } from './src/shared/config.js';
import { sunDirection } from './tools/sky/sun.mjs';
const r = REGIONS.urubamba, a = lonLatToFrame(r.origin, r.origin.lon + 1, r.origin.lat - 1);
const places = Object.fromEntries(r.members.map((id) => [id, lonLatToFrame(r.origin, SITES[id].origin.lon, SITES[id].origin.lat)]));
console.log(JSON.stringify({ box: regionBox(r), origin: r.origin, perLon: a.x, perLat: a.z, sun: sunDirection(), places }));
"""]))
BOX, SUN = C['box'], np.array(C['sun'])
S0, K, REACH = 80.0, 0.0042, 250000.0
OUTER = math.log1p(K * REACH / S0) / K       # columns outside the box, a side
X0, X1, Z0, Z1 = BOX['x0'], BOX['x1'], BOX['z0'], BOX['z1']
MX, MZ = (X1 - X0) / S0, (Z1 - Z0) / S0      # columns and rows over the box
W, H = round(MX + 2 * OUTER), round(MZ + 2 * OUTER)


def warp(d):
    """Metres outside the box to columns outside it."""
    return np.log1p(K * d / S0) / K


def unwarp(q):
    return np.expm1(K * q) * S0 / K


def to_xz(u, v):
    """Grid coordinates (0 at the west and north ends) to the region's frame."""
    def axis(q, a, b, m):
        q = np.asarray(q, float) - OUTER
        return np.where(q < 0, a - unwarp(np.maximum(-q, 0)), np.where(q > m, b + unwarp(np.maximum(q - m, 0)), a + q * S0))
    return axis(u, X0, X1, MX), axis(v, Z0, Z1, MZ)


def to_uv(x, z):
    def axis(p, a, b, m):
        p = np.asarray(p, float)
        return OUTER + np.where(p < a, -warp(np.maximum(a - p, 0)), np.where(p > b, m + warp(np.maximum(p - b, 0)), (p - a) / S0))
    return axis(x, X0, X1, MX), axis(z, Z0, Z1, MZ)


def spacing(x, z):
    """The grid's spacing at a point, m: along x and along z."""
    dx = np.maximum(0, np.maximum(X0 - x, x - X1)); dz = np.maximum(0, np.maximum(Z0 - z, z - Z1))
    return S0 + K * dx, S0 + K * dz


def lonlat(x, z):
    return C['origin']['lon'] + x / C['perLon'], C['origin']['lat'] - z / C['perLat']


def frame(lon, lat):
    return (np.asarray(lon) - C['origin']['lon']) * C['perLon'], -(np.asarray(lat) - C['origin']['lat']) * C['perLat']


def raw(name):
    os.makedirs(RAW, exist_ok=True)
    return f'{RAW}/{name}'

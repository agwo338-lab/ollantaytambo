"""The far land's grid, shared by tools/sky/*.py.

Rows and columns stand along x and z of the regions' common frame, `S0` m
apart over the box round all their corridors (BOXES, joined end to end) and
ever wider away from it (by `K` a metre), out to REACH:
what a texel or a triangle covers in the eye stays about the same. (x, z) and
the grid's (u, v) turn into each other by a formula, which the viewer's
shader knows too (src/sky/farLand.js).
"""
import json, math, os, subprocess
import numpy as np

RAW, OUT = 'data/raw/sky', 'src/sky/data'
C = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { joinedMembers, joinedRegions, REGIONS, regionBox, lonLatToFrame, SITES } from './src/shared/config.js';
import { sunDirection } from './tools/sky/sun.mjs';
const r = REGIONS.urubamba, a = lonLatToFrame(r.origin, r.origin.lon + 1, r.origin.lat - 1);
const places = Object.fromEntries(joinedMembers(r).map((id) => [id, lonLatToFrame(r.origin, SITES[id].origin.lon, SITES[id].origin.lat)]));
const boxes = Object.fromEntries(joinedRegions(r).map((q) => [q.id, regionBox(q)])), all = Object.values(boxes);
const box = { x0: Math.min(...all.map((b) => b.x0)), x1: Math.max(...all.map((b) => b.x1)), z0: Math.min(...all.map((b) => b.z0)), z1: Math.max(...all.map((b) => b.z1)) };
console.log(JSON.stringify({ box, boxes, origin: r.origin, perLon: a.x, perLat: a.z, sun: sunDirection(), places }));
"""]))
BOX, BOXES, SUN = C['box'], C['boxes'], np.array(C['sun'])
S0, K, REACH = 80.0, 0.0042, 250000.0
STEP = 1 / 16                               # of the spacing: the mesh's places, among them every one of the corridors' vertices
OUTER = math.ceil(math.log1p(K * REACH / S0) / K / STEP) * STEP  # columns outside the box, a side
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


def nearest(x, z):
    """The nearest ground of a corridor: the region's id, its x and z, and how far it is, m (0 on it)."""
    best = None
    for i, b in enumerate(BOXES.values()):
        cx, cz = np.clip(x, b['x0'], b['x1']), np.clip(z, b['z0'], b['z1'])
        d = np.hypot(x - cx, z - cz)
        if best is None: best = [np.zeros(np.shape(d), int), cx, cz, d]
        else:
            m = d < best[3]
            best = [np.where(m, i, best[0]), np.where(m, cx, best[1]), np.where(m, cz, best[2]), np.where(m, d, best[3])]
    return best


def on(x, z, m=0):
    """Whether a point lies on a corridor, or within m metres of its box."""
    return np.any([(x > b['x0'] - m) & (x < b['x1'] + m) & (z > b['z0'] - m) & (z < b['z1'] + m) for b in BOXES.values()], 0)


def lonlat(x, z):
    return C['origin']['lon'] + x / C['perLon'], C['origin']['lat'] - z / C['perLat']


def frame(lon, lat):
    return (np.asarray(lon) - C['origin']['lon']) * C['perLon'], -(np.asarray(lat) - C['origin']['lat']) * C['perLat']


def raw(name):
    os.makedirs(RAW, exist_ok=True)
    return f'{RAW}/{name}'

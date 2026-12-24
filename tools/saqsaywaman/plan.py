"""Saqsaywaman's plan and ground from the LiDAR (./survey.py) and the sketch
(./sketch.py), for the bake:

  python3 tools/saqsaywaman/plan.py [preview.png]

- data/sites/cusco/plan/saqsaywaman.json: the walls in the scene's frame, with
  the level of their foot and head at every corner and of the ground they hold;
- data/sites/cusco/terrain/survey.*: the whole scan as ground, 1 m, without
  trees and houses (their ground: the lowest points under them, joined);
- data/sites/cusco/terrain/works.*: the walls' area at 0.5 m, where the ground
  steps inside each wall instead of sloping down its face.

A grid is stored as deflated int16 centimetres over `base`, row differences.
"""
import json
import os
import sys
import zlib

import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from shapely.geometry import LineString

from sketch import GATES, LINES, MODERN, WORKS
from survey import R, load, scan, scene

OUT = 'data/sites/cusco/'
CREDIT = ('Abate, N.: NCN OPUS 24 project, no. 577798. The Origins of the Inca Capital: LiDAR derivates (2026), '
          'Zenodo, doi:10.5281/zenodo.18920925, CC BY 4.0; trees, houses and shelters taken out')
raw = load()


def blocks(a, k, q):
    h, w = a.shape[0] // k, a.shape[1] // k
    b = a[:h * k, :w * k].reshape(h, k, w, k).swapaxes(1, 2).reshape(h, w, -1)
    with np.errstate(all='ignore'):
        return np.nanpercentile(b, q, axis=2) if np.isscalar(q) else [np.nanpercentile(b, p, axis=2) for p in q]


def fill(h, hole, cut_x=None, cut_y=None):
    """Heights over the holes: the smoothest surface through the rest (Laplace), which does not cross the cuts
    (cut_x[j, i]: between columns i and i + 1; cut_y[j, i]: between rows j and j + 1)."""
    out = h.copy()
    lab, n = nd.label(hole)
    idx = -np.ones(h.shape, int)
    idx[hole] = np.arange(hole.sum())
    N = hole.sum()
    if not N:
        return out
    rows, cols, vals, rhs, diag = [], [], [], np.zeros(N), np.zeros(N)
    for ax, cut in ((1, cut_x), (0, cut_y)):
        a = np.s_[:, :-1] if ax else np.s_[:-1, :]
        b = np.s_[:, 1:] if ax else np.s_[1:, :]
        free = np.ones(idx[a].shape, bool) if cut is None else ~cut
        for p, q in ((a, b), (b, a)):
            use = (idx[p] >= 0) & free & np.isfinite(np.where(idx[q] >= 0, 0, h[q]))
            i, j, v = idx[p][use], idx[q][use], h[q][use]
            np.add.at(diag, i, 1)
            inner = j >= 0
            rows.append(i[inner]); cols.append(j[inner]); vals.append(-np.ones(inner.sum()))
            np.add.at(rhs, i[~inner], v[~inner])
    lone = diag == 0
    diag[lone] = 1; rhs[lone] = np.nanmedian(h)
    diag += 1e-9; rhs += 1e-9 * np.nanmedian(h)
    rows.append(np.arange(N)); cols.append(np.arange(N)); vals.append(diag)
    A = coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), (N, N)).tocsc()
    out[hole] = spsolve(A, rhs)
    return out


def store(name, h, step, x0, y0, note):
    base = float(np.floor(np.nanmin(h)))
    q = np.round((np.nan_to_num(h, nan=base) - base) * 100).astype(np.int32)
    q[~np.isfinite(h)] = -1
    d = np.diff(q, axis=1, prepend=0).astype('<i2')
    planes = d.tobytes()
    planes = planes[0::2] + planes[1::2]
    open(f'{OUT}terrain/{name}.bin', 'wb').write(zlib.compress(planes, 9))
    json.dump({'width': h.shape[1], 'height': h.shape[0], 'step': step, 'origin': [x0, y0], 'base': base, 'datum': 'EGM2008',
               'frame': 'the scan\'s own metres (tools/saqsaywaman/survey.py: scene())', 'note': note, 'source': 'abate2026', 'credit': CREDIT},
              open(f'{OUT}terrain/{name}.json', 'w'), indent=1)
    print(name, h.shape, f'{len(zlib.compress(planes, 9)) / 1e6:.2f} MB')


# --- The whole scan as ground, 1 m --------------------------------------------
K = 6
CACHE = 'data/raw/cusco/lidar/metres.npy'  # 1 m percentiles of the scan, the slow step
if os.path.exists(CACHE):
    low, mid, high = np.load(CACHE)
else:
    low, mid, high = blocks(raw, K, [5, 50, 95])
    np.save(CACHE, np.stack([low, mid, high]).astype(np.float32))
S = R * K
seen = np.isfinite(mid)
spread = np.where(seen, high - low, 0)
slope = np.hypot(*np.gradient(nd.gaussian_filter(np.where(seen, mid, np.nanmedian(mid)), 4), S))
# Trees, bushes and houses: metres that differ in height far more than the slope explains, over an area.
rough = nd.uniform_filter(np.minimum(np.maximum(spread - slope * S * 1.3, 0), 1.0), 7) > 0.22
j, i = np.mgrid[0:mid.shape[0], 0:mid.shape[1]]
X, Y = (i + .5) * S, (j + .5) * S
# (the walls themselves differ as much: there only the trees behind the third wall's east end)
works = (X > WORKS[0]) & (Y > WORKS[1]) & (((X < 638) & (Y < 724) & (Y < 648 + 0.6 * np.maximum(X - 376, 0))) | ((X < 724) & (Y < 618)) | ((X < 798) & (Y < 605)))
rough = nd.binary_dilation(rough, iterations=2) & ~works & seen
# Under them the lowest metre within 6 m, against the lie of the land.
lay = nd.gaussian_filter(np.where(seen, low, np.nanmedian(low)), 6)
rel = np.where(seen, low - lay, 99)
seed = rough & (rel <= nd.minimum_filter(rel, 11) + 0.02)
g1 = fill(np.where(seen, np.where(rough, low, mid), np.nan), rough & ~seed)
even = np.where(np.isfinite(g1), g1, np.nanmedian(g1))
blend = np.clip(nd.distance_transform_edt(rough) / 4, 0, 1)
g1 = g1 + (nd.gaussian_filter(even, 6) - g1) * blend
print('survey: rough', round(rough.sum() * S * S / 1e4, 1), 'ha, seeds', seed.sum())

# --- The walls' area, 0.5 m ----------------------------------------------------
H = R * 3
x0, y0 = int(WORKS[0] / H) * H, int(WORKS[1] / H) * H
nx, ny = int((WORKS[2] - x0) / H), int((WORKS[3] - y0) / H)
c, r = round(x0 / R), round(y0 / R)
w = blocks(raw[r:r + ny * 3, c:c + nx * 3], 3, 50)
gx, gy = x0 + (np.arange(nx) + .5) * H, y0 + (np.arange(ny) + .5) * H
GX, GY = np.meshgrid(gx, gy)
low1 = nd.map_coordinates(g1, [(GY / S) - .5, (GX / S) - .5], order=1)
tree = nd.map_coordinates(rough.astype(float), [(GY / S) - .5, (GX / S) - .5], order=0) > .5
w = np.where(tree | ~np.isfinite(w), low1, w)
hole = np.zeros(w.shape, bool)
cut_x, cut_y = np.zeros((ny, nx - 1), bool), np.zeros((ny - 1, nx), bool)


def inward(P, d):
    """The line moved d metres to its right (into the ground it holds), mitred."""
    P = np.array(P, float)
    u = np.diff(P, axis=0); u /= np.hypot(*u.T)[:, None]
    n = np.c_[-u[:, 1], u[:, 0]]
    a, b = np.vstack([n[:1], n]), np.vstack([n, n[-1:]])
    return P + (a + b) / (1 + (a * b).sum(1))[:, None] * d


def near(P, d0, d1):
    """Cells between d0 m outside and d1 m inside the line."""
    from matplotlib.path import Path
    m = np.zeros(w.shape, bool)
    A, B = inward(P, -d0), inward(P, d1)
    for k in range(len(P) - 1):
        q = np.array([A[k], A[k + 1], B[k + 1], B[k]])
        lo, hi = q.min(0), q.max(0)
        i0, i1 = np.searchsorted(gx, [lo[0], hi[0]]); j0, j1 = np.searchsorted(gy, [lo[1], hi[1]])
        if i1 > i0 and j1 > j0:
            sub = np.c_[GX[j0:j1, i0:i1].ravel(), GY[j0:j1, i0:i1].ravel()]
            m[j0:j1, i0:i1] |= Path(q).contains_points(sub).reshape(j1 - j0, i1 - i0)
    return m


def cut(P):
    for (ax, ay), (bx, by) in zip(P[:-1], P[1:]):
        for jj in range(max(0, np.searchsorted(gy, min(ay, by))), min(ny, np.searchsorted(gy, max(ay, by)))):
            x = ax + (bx - ax) * (gy[jj] - ay) / (by - ay); ii = np.searchsorted(gx, x) - 1
            if 0 <= ii < nx - 1: cut_x[jj, ii] = True
        for ii in range(max(0, np.searchsorted(gx, min(ax, bx))), min(nx, np.searchsorted(gx, max(ax, bx)))):
            y = ay + (by - ay) * (gx[ii] - ax) / (bx - ax); jj = np.searchsorted(gy, y) - 1
            if 0 <= jj < ny - 1: cut_y[jj, ii] = True


def level(P, d):
    """Median height of the ground d metres inside (outside if negative) each side of the line."""
    out = []
    for a, b in zip(np.array(P[:-1], float), np.array(P[1:], float)):
        u = (b - a) / np.hypot(*(b - a)); n = np.array([-u[1], u[0]])
        t = np.linspace(.15, .85, 15)[:, None]; q = a + (b - a) * t + n * d
        out.append(float(np.nanmedian(raw[np.clip((q[:, 1] / R).astype(int), 0, raw.shape[0] - 1), np.clip((q[:, 0] / R).astype(int), 0, raw.shape[1] - 1)])))
    return np.array(out)


walls = []
for l in LINES:
    P, T = l['points'], l['thick']
    hole |= near(P, 1.3, T + 1.6)
    cut(inward(P, T * 0.45))
    foot, held = level(P, -1.2), level(P, T + 1.4)
    L = np.hypot(*np.diff(np.array(P), axis=0).T)
    # The ground held reads high or low where rubble or a fallen side lies on it: the middle of three.
    m = np.median(np.stack([np.r_[held[:1], held[:-1]], held, np.r_[held[1:], held[-1:]]]), 0)
    corner = lambda v: np.r_[v[0], (v[:-1] * L[1:] + v[1:] * L[:-1]) / (L[:-1] + L[1:]), v[-1]]
    xs, zs = scene(*np.array(P).T)
    walls.append({'id': l['id'], **({'tier': l['tier']} if 'tier' in l else {}), 'thick': T,
                  'points': [[round(float(a), 2), round(float(b), 2)] for a, b in zip(xs, zs)],
                  'foot': [round(float(v), 2) for v in np.r_[foot[0], np.minimum(foot[:-1], foot[1:]), foot[-1]]],
                  'held': [round(float(v), 2) for v in corner(m)]})
for bx0, by0, bx1, by1 in MODERN:
    hole |= (GX > bx0) & (GX < bx1) & (GY > by0) & (GY < by1)
# Loose stones and hollows a few metres wide on open ground.
flat = np.where(hole, np.nan, w)
med = nd.median_filter(np.where(np.isfinite(flat), flat, w), 15)
hole |= nd.binary_dilation((np.abs(w - med) > 0.18) & ~hole, iterations=2) & (nd.gaussian_gradient_magnitude(med, 3) / H < 0.35)
print('works: refilled', round(hole.mean(), 2))
g2 = fill(w, hole, cut_x, cut_y)
# Evenness of worked ground: the scan's and the turf's grain off, not across a wall.
weight = np.ones_like(g2)
for _ in range(6):
    s, n = g2.copy(), weight.copy()
    for ax, cc in ((1, cut_x), (0, cut_y)):
        a = np.s_[:, :-1] if ax else np.s_[:-1, :]
        b = np.s_[:, 1:] if ax else np.s_[1:, :]
        f = (~cc).astype(float)
        s[a] += g2[b] * f; n[a] += f; s[b] += g2[a] * f; n[b] += f
    g2 = s / n
store('survey', np.where(seen, g1, np.nan), S, S / 2, S / 2, 'Bare ground of the whole scan')
store('works', g2, H, float(gx[0]), float(gy[0]), 'Ground of the walls and the hilltop, stepping inside each wall')
gates = []
for t, a, b, wd in GATES:
    x, z = scene(a, b)
    gates.append({'wall': f'zigzag-{t}', 'at': [round(float(x), 2), round(float(z), 2)], 'width': wd})
json.dump({'id': 'saqsaywaman', 'source': 'abate2026', 'credit': CREDIT, 'walls': walls, 'gates': gates}, open(f'{OUT}plan/saqsaywaman.json', 'w'), indent=0)
if len(sys.argv) > 1:
    from PIL import Image
    def shade(h, s):
        a, b = np.gradient(np.nan_to_num(h, nan=float(np.nanmedian(h))), s); q = np.hypot(a, b)
        return Image.fromarray((np.clip((-.5 * b + .5 * a + .8) / np.sqrt(q * q + 1), 0, 1.2) / 1.2 * 235 + 10).astype('uint8'))
    shade(g1, S).save(sys.argv[1].replace('.png', '-survey.png')); im = shade(g2, H); im.resize((im.width * 2, im.height * 2)).save(sys.argv[1])

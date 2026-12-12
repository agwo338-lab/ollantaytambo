"""Per-feature levels from the measured grids (measure.py) and from the model.

Each feature of the llaqta layers (claims, plazas, terrace walls, stairs) is
measured on the same grid the same way for the scan and for the current
build (tools/cast/model-levels.mjs), so the two can be compared.
"""
import math
import numpy as np
from matplotlib.path import Path
from scipy import ndimage


class Grid:
    """A raster in the scene frame: cell (j, i) centred at x0 + (i + .5) res, z0 + (j + .5) res."""

    def __init__(self, a, x0, z0, res, centred=False):
        self.a, self.x0, self.z0, self.res = a, x0, z0, res
        self.off = 0.0 if centred else 0.5  # model grid samples are at the nodes

    def at(self, x, z):
        i = np.floor((np.asarray(x) - self.x0) / self.res + (0.5 - self.off) + 0.0).astype(int)
        j = np.floor((np.asarray(z) - self.z0) / self.res + (0.5 - self.off) + 0.0).astype(int)
        H, W = self.a.shape
        ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
        out = np.full(np.shape(i), np.nan)
        out[ok] = self.a[j[ok], i[ok]]
        return out

    def centres(self):
        H, W = self.a.shape
        xs = self.x0 + (np.arange(W) + self.off) * self.res
        zs = self.z0 + (np.arange(H) + self.off) * self.res
        return np.meshgrid(xs, zs)


def polygon_cells(en, grid, shrink=0.0):
    """Values of grid cells inside the polygon (E, N ring), shrunk by `shrink` m."""
    xs = en[:, 0]; zs = -en[:, 1]
    path = Path(np.c_[xs, zs])
    pad = 2
    i0 = max(0, int((xs.min() - grid.x0) / grid.res) - pad); i1 = min(grid.a.shape[1], int((xs.max() - grid.x0) / grid.res) + pad)
    j0 = max(0, int((zs.min() - grid.z0) / grid.res) - pad); j1 = min(grid.a.shape[0], int((zs.max() - grid.z0) / grid.res) + pad)
    if i1 <= i0 or j1 <= j0:
        return np.array([]), 0
    X, Z = np.meshgrid(grid.x0 + (np.arange(i0, i1) + grid.off) * grid.res, grid.z0 + (np.arange(j0, j1) + grid.off) * grid.res)
    inside = path.contains_points(np.c_[X.ravel(), Z.ravel()]).reshape(X.shape)
    if shrink > 0:
        inside = ndimage.binary_erosion(inside, iterations=max(1, int(round(shrink / grid.res))))
    return grid.a[j0:j1, i0:i1][inside], int(inside.sum())


def stats(v):
    v = v[np.isfinite(v)]
    if len(v) == 0:
        return None
    return {'median': round(float(np.median(v)), 2), 'p10': round(float(np.percentile(v, 10)), 2), 'p90': round(float(np.percentile(v, 90)), 2), 'n': int(len(v))}


def area_level(f, ground, shrink):
    v, n = polygon_cells(f['en'], ground, shrink)
    if n == 0:
        return None, 0.0
    s = stats(v)
    return s, (s['n'] / n if s else 0.0)


def wall_profile(f, ground, top=None, step=1.0, reach=4.0):
    """Upper (left) and lower (right) levels along a terrace line, the wall found
    as the largest drop across it within `reach` of the traced line."""
    p = f['en']
    seg = np.diff(p, axis=0); L = np.linalg.norm(seg, axis=1)
    s_all = np.r_[0, np.cumsum(L)]; total = s_all[-1]
    if total < 1: return None
    st = np.arange(0.5, total, step)
    out = []
    offs = np.arange(-reach - 3, reach + 3 + 1e-9, 0.25)
    for s in st:
        k = min(np.searchsorted(s_all, s, side='right') - 1, len(seg) - 1)
        d = seg[k] / L[k]; q = p[k] + d * (s - s_all[k])
        nl = np.array([-d[1], d[0]])  # left normal in (E, N): the upper side
        pts = q[None] + offs[:, None] * nl[None]
        h = ground.at(pts[:, 0], -pts[:, 1])
        best = None
        for c in np.arange(-reach, reach + 1e-9, 0.25):
            up = h[(offs >= c + 0.75) & (offs <= c + 2.5)]; lo = h[(offs >= c - 2.5) & (offs <= c - 0.75)]
            up = up[np.isfinite(up)]; lo = lo[np.isfinite(lo)]
            if len(up) < 3 or len(lo) < 3: continue
            drop = np.median(up) - np.median(lo)
            if best is None or drop > best[0]: best = (drop, c, np.median(up), np.median(lo))
        if best is None: continue
        rec = {'s': s, 'off': best[1], 'upper': best[2], 'lower': best[3]}
        if top is not None:
            band = pts[(offs >= best[1] - 0.75) & (offs <= best[1] + 0.75)]
            t = top.at(band[:, 0], -band[:, 1]); t = t[np.isfinite(t)]
            rec['top'] = float(t.max()) if len(t) else np.nan
        out.append(rec)
    if not out: return None
    up = np.array([r['upper'] for r in out]); lo = np.array([r['lower'] for r in out]); off = np.array([r['off'] for r in out])
    res = {'stations': len(st), 'measured': len(out), 'coverage': round(len(out) / len(st), 2),
           'upper': stats(up), 'lower': stats(lo), 'riser': stats(up - lo), 'offset': round(float(np.median(off)), 2)}
    # A step found at the edge of the search, or none at all, is not this wall
    # (parallel walls 1-3 m apart can also find the same step).
    res['found'] = bool(abs(res['offset']) < reach - 0.5 and res['riser']['median'] > 0.3)
    if top is not None:
        t = np.array([r.get('top', np.nan) for r in out])
        if np.isfinite(t).any():
            res['top_above_lower'] = stats(t - lo); res['top_above_upper'] = stats(t - up)
    return res


def stair_profile(f, P, half=0.6, bin=0.05):
    """Levels along a stair line from the raw points within `half` m of it: ends, steps."""
    p = f['en']
    seg = np.diff(p, axis=0); L = np.linalg.norm(seg, axis=1)
    s_all = np.r_[0, np.cumsum(L)]; total = s_all[-1]
    E, N, Y = P[:, 0], -P[:, 2], P[:, 1]
    box = (E > p[:, 0].min() - 2) & (E < p[:, 0].max() + 2) & (N > p[:, 1].min() - 2) & (N < p[:, 1].max() + 2)
    E, N, Y = E[box], N[box], Y[box]
    S = np.full(len(E), np.nan); D = np.full(len(E), np.inf)
    for k in range(len(seg)):
        d = seg[k] / L[k]
        rel = np.c_[E - p[k, 0], N - p[k, 1]]
        t = np.clip(rel @ d, 0, L[k]); perp = np.abs(rel[:, 0] * d[1] - rel[:, 1] * d[0])
        dist = np.where((rel @ d >= -0.01) & (rel @ d <= L[k] + 0.01), perp, np.inf)
        u = dist < D; D[u] = dist[u]; S[u] = s_all[k] + t[u]
    m = D < half
    if m.sum() < 50: return None
    s, y = S[m], Y[m]
    b = np.floor(s / bin).astype(int); nb = int(total / bin) + 1
    prof = np.full(nb, np.nan)
    for k in np.unique(b):
        yy = np.sort(y[b == k])
        if len(yy) < 4: continue
        prof[min(k, nb - 1)] = np.median(yy[: max(4, len(yy) // 4)])  # the tread, not the side walls
    ok = np.isfinite(prof)
    cov = ok.mean()
    if cov < 0.3: return {'coverage': round(float(cov), 2)}
    pv = prof[ok]; sv = (np.arange(nb)[ok] + 0.5) * bin
    # steps: rises of over 8 cm within 15 cm along the line, merged
    sm = ndimage.median_filter(pv, 3)
    rises = []
    i = 0
    while i < len(sm) - 1:
        j = i + 1
        while j < len(sm) and sv[j] - sv[i] <= 0.15: j += 1
        dy = sm[min(j, len(sm) - 1)] - sm[i]
        if abs(dy) > 0.08:
            rises.append(abs(dy)); i = j
        else:
            i += 1
    return {'coverage': round(float(cov), 2), 'length': round(float(total), 1),
            'start': round(float(np.median(pv[:5])), 2), 'end': round(float(np.median(pv[-5:])), 2),
            'top': round(float(pv.max()), 2), 'bottom': round(float(pv.min()), 2),
            'steps': len(rises) if cov > 0.7 else None,
            'riser_median': round(float(np.median(rises)), 2) if rises and cov > 0.7 else None}

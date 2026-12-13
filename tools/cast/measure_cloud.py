"""Measure the built levels of the whole Machu Picchu llaqta from the
registered CAST 2005 cloud (and the 2009 meshes placed in it).

Usage:
  CAST_CLOUD=<dir> python3 -I tools/cast/measure_cloud.py <scratch> <model-dir>

Reads tools/cast/registration-2005.json (register_cloud.py, check_meshes.py)
and the cloud (read_cloud.py); writes into data/sites/machu-picchu/levels/:

  cast-ground.png   16-bit grey, 0.5 m: the built surface (floor, tread, plaza,
                    stair, ground): the lowest dense surface per cell, cm
                    above `base`; 0 = no data or masked
  cast-top.png      the same grid: the highest dense surface (wall tops)
  cast-mask.png     8-bit: 0 no data, 1 ground, 2 edge, 3 wall top, 4 vegetation
                    or overhang, 5 outside the llaqta's outline
  cast-levels.json  grid header, registration, coverage, per-feature levels
  cast-structures.geojson  retaining walls, platform edges, walls and stairs
                    the cloud shows that OpenStreetMap does not trace

and intermediates and review images into <scratch>.
"""
import json, math, os, sys
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from matplotlib.path import Path
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import cloud
from common import MESHES, SITE, load_mesh, features, osm_ways, to_lonlat
from register import apply
from measure import douglas_peucker

OUT = os.path.join(SITE, 'levels')
RES = 0.5
BASE = 2300.0  # PNG value 0 = no data; v (cm) means BASE + v / 100
TILE = 40.0
BOX = (-190.0, -436.0, 252.0, 200.0)  # scene (E0, N0, E1, N1): the llaqta outline's box (way 157376572)
NMIN, FRAC, BAND = 4, 0.05, 0.10


def llaqta_outline():
    return [w for w in osm_ways() if w['id'] == 157376572][0]['en']


def grid_shape():
    W = int(round((BOX[2] - BOX[0]) / RES)); H = int(round((BOX[3] - BOX[1]) / RES))
    return W, H


def tile_pass(xyz, M, scratch, extra_meshes):
    """Write the cloud (and the placed meshes' vertices) into per-tile files of
    scene (E, N, U) float32; keep the points near OSM stairs apart."""
    tdir = os.path.join(scratch, 'tiles'); os.makedirs(tdir, exist_ok=True)
    for f in os.listdir(tdir): os.remove(os.path.join(tdir, f))
    nx = int(math.ceil((BOX[2] - BOX[0]) / TILE)); handles = {}
    stairs = [w['en'] for w in osm_ways() if w['tags'].get('highway') == 'steps']
    near_stairs = []
    seg = np.vstack([np.c_[np.linspace(a[0], b[0], max(2, int(np.linalg.norm(b - a) / 0.25))), np.linspace(a[1], b[1], max(2, int(np.linalg.norm(b - a) / 0.25)))]
                     for p in stairs for a, b in zip(p[:-1], p[1:])])
    stree = cKDTree(seg)
    def write(a):
        m = (a[:, 0] >= BOX[0]) & (a[:, 0] < BOX[2]) & (a[:, 1] >= BOX[1]) & (a[:, 1] < BOX[3])
        a = a[m]
        ti = ((a[:, 0] - BOX[0]) // TILE).astype(int) + nx * ((a[:, 1] - BOX[1]) // TILE).astype(int)
        o = np.argsort(ti, kind='stable'); a, ti = a[o], ti[o]
        cut = np.r_[0, np.nonzero(np.diff(ti))[0] + 1, len(ti)]
        for s0, s1 in zip(cut[:-1], cut[1:]):
            k = int(ti[s0])
            if k not in handles: handles[k] = open(os.path.join(tdir, f'{k}.f32'), 'ab')
            handles[k].write(a[s0:s1].astype('<f4').tobytes())
        d, _ = stree.query(a[:, :2], distance_upper_bound=1.5)
        near_stairs.append(a[d < 1.5].astype(np.float32))
        return len(a)
    n = 0
    for _, a in cloud.chunks(xyz, M):
        n += write(a)
        if len(handles) > 500:
            for h in handles.values(): h.close()
            handles = {}
    nm = 0
    for a in extra_meshes:
        nm += write(a)
    for h in handles.values(): h.close()
    np.save(os.path.join(scratch, 'near_stairs.npy'), np.vstack(near_stairs))
    return n, nm, nx


def lowest_highest(cell, z):
    """Per cell: the lowest and the highest z with max(NMIN, FRAC n) samples
    within BAND (the dense surfaces), and the count. Vectorised."""
    o = np.lexsort((z, cell)); c = cell[o]; zz = z[o].astype(np.float64)
    starts = np.r_[0, np.nonzero(c[1:] != c[:-1])[0] + 1]; ends = np.r_[starts[1:], len(c)]
    ncell = ends - starts
    zmin = zz.min()
    rank = np.repeat(np.arange(len(starts)), ncell)
    key = rank * 1e4 + (zz - zmin)
    need = np.maximum(NMIN, (FRAC * ncell).astype(int))[rank]
    up = np.searchsorted(key, key + BAND, side='right') - np.arange(len(key))
    dn = np.arange(len(key)) - np.searchsorted(key, key - BAND, side='left') + 1
    okl = up >= need; okh = dn >= need
    idx = np.arange(len(key))
    first = np.full(len(starts), -1); last = np.full(len(starts), -1)
    il = idx[okl]; rl = rank[okl]
    u, pos = np.unique(rl, return_index=True); first[u] = il[pos]
    ih = idx[okh][::-1]; rh = rank[okh][::-1]
    u2, pos2 = np.unique(rh, return_index=True); last[u2] = ih[pos2]
    good = (first >= 0) & (last >= 0)
    g = np.full(len(starts), np.nan); t = np.full(len(starts), np.nan)
    mid = first[good] + up[first[good]] // 2
    g[good] = zz[np.minimum(mid, len(zz) - 1)]
    t[good] = zz[last[good]]
    return c[starts], g, t, ncell


def grids(scratch, nx):
    W, H = grid_shape()
    G = np.full(H * W, np.nan); T = np.full(H * W, np.nan); Nn = np.zeros(H * W, np.int32)
    tdir = os.path.join(scratch, 'tiles')
    for f in os.listdir(tdir):
        a = np.fromfile(os.path.join(tdir, f), dtype='<f4').reshape(-1, 3)
        i = np.floor((a[:, 0] - BOX[0]) / RES).astype(np.int64); j = np.floor((BOX[3] - a[:, 1]) / RES).astype(np.int64)
        ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
        c, g, t, n = lowest_highest(j[ok] * W + i[ok], a[ok, 2])
        G[c] = g; T[c] = t; Nn[c] = n
    return G.reshape(H, W), T.reshape(H, W), Nn.reshape(H, W)


def classify(G, T, N):
    H, W = G.shape
    mask = np.zeros((H, W), np.uint8)
    has = np.isfinite(G)
    mask[has] = 1
    mask[has & (T - G > 0.5)] = 2
    Gf = np.where(has, G, np.inf)
    top = np.zeros((H, W), bool)
    for dj, di in [(0, 2), (2, 0), (2, 2), (2, -2), (0, 3), (3, 0)]:
        a = np.roll(np.roll(Gf, dj, 0), di, 1); b = np.roll(np.roll(Gf, -dj, 0), -di, 1)
        top |= (G - a > 0.6) & (G - b > 0.6)
    top &= has
    mask[top] = 3
    # vegetation and overhangs: over 2 m above the median of the 3.5 m round
    from scipy.ndimage import median_filter
    Gm = np.where(has, G, np.nan)
    filled = np.where(has, G, np.nanmedian(G))
    med = ndimage.generic_filter(Gm, np.nanmedian, size=7, mode='constant', cval=np.nan) if H * W < 2e5 else _nanmedian7(Gm)
    veg = has & ~top & (G - med > 2.0)
    mask[veg] = 4
    inside = Path(llaqta_outline()).contains_points(np.c_[centres()[0].ravel(), centres()[1].ravel()]).reshape(H, W)
    mask[~inside & (mask > 0)] = 5
    return mask, inside


def _nanmedian7(A):
    """Median over 7 x 7 ignoring NaN, by sorting the 49 shifted copies (blockwise to bound memory)."""
    H, W = A.shape; out = np.full((H, W), np.nan)
    P = np.pad(A, 3, constant_values=np.nan)
    for r0 in range(0, H, 200):
        r1 = min(H, r0 + 200)
        st = np.stack([P[r0 + dj:r1 + dj, di:di + W] for dj in range(7) for di in range(7)], 0)
        out[r0:r1] = np.nanmedian(st, 0)
    return out


def centres():
    W, H = grid_shape()
    return np.meshgrid(BOX[0] + (np.arange(W) + 0.5) * RES, BOX[3] - (np.arange(H) + 0.5) * RES)


def png16(a, path):
    v = np.where(np.isfinite(a), np.clip(np.round((a - BASE) * 100), 1, 65535), 0).astype(np.uint16)
    Image.fromarray(v).save(path, optimize=True)


def placed_meshes(reg):
    out = []
    reg09 = json.load(open(os.path.join(os.path.dirname(__file__), 'registration.json')))
    for name, rec in reg.get('meshes', {}).items():
        if not rec.get('placed'): continue
        v, f, _ = load_mesh(name)
        s = apply(reg09[name], v); P = np.c_[s[:, 0], -s[:, 2], s[:, 1]]
        A = np.array(rec['affine_from_2009_scene_ENU']['A']); b = np.array(rec['affine_from_2009_scene_ENU']['b'])
        out.append(P @ A.T + b)
    return out


# --- per-feature levels -------------------------------------------------------

def stage2(ground, top, P_stairs, model_dir):
    from levels import Grid, area_level, wall_profile, stair_profile
    from measure import model_grid
    gG = Grid(ground, BOX[0], -BOX[3], RES); gT = Grid(top, BOX[0], -BOX[3], RES)
    model, _, mmeta = model_grid(model_dir)
    floors = mmeta['floors']
    Ps = np.c_[P_stairs[:, 0], P_stairs[:, 2], -P_stairs[:, 1]]  # scene (x, y, z)
    out = []
    for f in features():
        key = f"{f['layer']}:{f['id']}"
        rec = {'key': key, 'kind': f['kind'], 'label': f['label']}
        if f['kind'] in ('claim', 'platform'):
            shrink = 0.6 if f['kind'] == 'claim' else 0.0
            s, cov = area_level(f, gG, shrink)
            ms, _ = area_level(f, model, shrink)
            rec.update({'measured': s, 'coverage': round(cov, 2), 'model': ms})
            if f['kind'] == 'claim':
                fl = floors.get(key)
                rec['model_floor'] = round(fl['y'], 2) if fl else None
                t, _ = area_level(f, gT, 0.0)
                if t and s: rec['wall_top'] = {'p90': t['p90'], 'above_floor_p90': round(t['p90'] - s['median'], 2)}
                # ground just outside the claim (1-3 m): what it stands on
                ring = ring_level(f, gG)
                if ring: rec['outside'] = ring
            if not s or cov < 0.1: rec['measured'] = None
        elif f['kind'] == 'terrace':
            w = wall_profile(f, gG, gT)
            m = wall_profile(f, model)
            if not w or w['measured'] < 3 or w['coverage'] < 0.2:
                rec.update({'measured': None, 'coverage': w['coverage'] if w else 0.0})
            else:
                rec.update({'measured': w, 'coverage': w['coverage']})
            rec['model'] = m
            use = f['attributes'].get('use')
            rec['use'] = use['value'] if isinstance(use, dict) else use
        elif f['kind'] == 'path':
            st = stair_profile(f, Ps)
            p = f['en']
            mt = model.at(p[[0, -1], 0], -p[[0, -1], 1])
            rec.update({'measured': st if st and st.get('coverage', 0) >= 0.3 else None, 'coverage': st.get('coverage', 0.0) if st else 0.0,
                        'model': {'start': round(float(mt[0]), 2), 'end': round(float(mt[1]), 2)}})
        else:
            continue
        out.append(rec)
    return out


def ring_level(f, grid, r0=1.0, r1=3.0):
    """Median ground 1-3 m outside a polygon, per side (N, E, S, W of its centre)."""
    from levels import polygon_cells
    en = f['en']; c = en.mean(0)
    X, Z = grid.centres()
    xs, zs = en[:, 0], -en[:, 1]
    i0 = max(0, int((xs.min() - r1 - grid.x0) / grid.res)); i1 = min(grid.a.shape[1], int((xs.max() + r1 - grid.x0) / grid.res) + 1)
    j0 = max(0, int((zs.min() - r1 - grid.z0) / grid.res)); j1 = min(grid.a.shape[0], int((zs.max() + r1 - grid.z0) / grid.res) + 1)
    if i1 <= i0 or j1 <= j0: return None
    sub = grid.a[j0:j1, i0:i1]; Xs = X[j0:j1, i0:i1]; Zs = Z[j0:j1, i0:i1]
    inside = Path(np.c_[xs, zs]).contains_points(np.c_[Xs.ravel(), Zs.ravel()]).reshape(Xs.shape)
    d_in = ndimage.distance_transform_edt(~inside) * grid.res
    band = (~inside) & (d_in >= r0) & (d_in <= r1) & np.isfinite(sub)
    if band.sum() < 8: return None
    ang = np.degrees(np.arctan2(-Zs - c[1], Xs - c[0]))
    out = {}
    for name, lo, hi in (('E', -45, 45), ('N', 45, 135), ('W', 135, 225), ('S', 225, 315)):
        a = (ang - lo) % 360 < (hi - lo)
        v = sub[band & a]
        if len(v) >= 4: out[name] = round(float(np.median(v)), 2)
    out['all'] = round(float(np.median(sub[band])), 2)
    return out


# --- structures OpenStreetMap lacks ------------------------------------------

def osm_tree(step=0.25):
    pts = []
    for w in osm_ways():
        t = w['tags']
        if t.get('building') in ('ruins', 'yes') or t.get('barrier') in ('retaining_wall', 'wall') or t.get('highway') == 'steps':
            p = w['en']
            for a, b in zip(p[:-1], p[1:]):
                n = max(2, int(np.linalg.norm(b - a) / step) + 1)
                pts.append(np.c_[np.linspace(a[0], b[0], n), np.linspace(a[1], b[1], n)])
    return cKDTree(np.vstack(pts))


def chain(cells_xy, min_len):
    """Order a connected set of cells along its principal axis, average across
    in 1 m bins, simplify to 0.4 m."""
    c = cells_xy.mean(0); _, _, vt = np.linalg.svd(cells_xy - c)
    t = (cells_xy - c) @ vt[0]
    if np.ptp(t) < min_len: return None
    bins = np.floor((t - t.min()) / 1.0).astype(int)
    line = np.array([cells_xy[bins == b].mean(0) for b in np.unique(bins)])
    return douglas_peucker(line, 0.4)


def side_level(G, line, sgn, d=1.5):
    E, N = centres()
    W, H = grid_shape()
    dv = line[-1] - line[0]; dv = dv / np.linalg.norm(dv); left = np.array([-dv[1], dv[0]])
    vals = []
    for a, b in zip(line[:-1], line[1:]):
        for s in np.linspace(0, 1, max(2, int(np.linalg.norm(b - a)))):
            q = a + (b - a) * s + sgn * d * left
            i = int((q[0] - BOX[0]) / RES); j = int((BOX[3] - q[1]) / RES)
            if 0 <= i < W and 0 <= j < H and np.isfinite(G[j, i]): vals.append(G[j, i])
    return float(np.median(vals)) if len(vals) >= 3 else np.nan


def find_structures(ground, top, mask, inside, min_drop=0.8, clear=2.5, min_len=4.0):
    E, N = centres()
    tree = osm_tree()
    G = ground
    Gf = np.where(np.isfinite(G), G, -np.inf)
    edge = np.zeros_like(mask, bool)
    for dj, di in [(0, 2), (2, 0), (0, -2), (-2, 0), (2, 2), (-2, -2), (2, -2), (-2, 2)]:
        nb = np.roll(np.roll(Gf, dj, 0), di, 1)
        edge |= np.isfinite(G) & np.isfinite(nb) & (G - nb > min_drop)
    found = []
    for cls, m in (('terrace', edge & inside), ('wall', (mask == 3) & inside)):
        d, _ = tree.query(np.c_[E[m], N[m]])
        keep = np.zeros_like(m); keep[m] = d > clear
        lab, n = ndimage.label(keep, structure=np.ones((3, 3)))
        for k in range(1, n + 1):
            jj, ii = np.nonzero(lab == k)
            if len(jj) < min_len / RES: continue
            line = chain(np.c_[E[jj, ii], N[jj, ii]], min_len)
            if line is None: continue
            hl, hr = side_level(G, line, 1), side_level(G, line, -1)
            if cls == 'terrace':
                if np.isfinite(hl) and np.isfinite(hr) and hl < hr:
                    line = line[::-1]; hl, hr = hr, hl
                if not (np.isfinite(hl) and np.isfinite(hr) and hl - hr > 0.5): continue
            rec = {'kind': cls, 'line': line, 'cells': int(len(jj)), 'upper': hl, 'lower': hr}
            if cls == 'wall':
                t = top[jj, ii]; t = t[np.isfinite(t)]
                if len(t) < 3: continue
                rec['top'] = float(np.median(t))
            found.append(rec)
    return found


def find_stairs(ground, mask, inside, P_all_near=None, clear=2.0):
    """Stair candidates: strips of ground sloping 25-50 deg, at least 3 m
    along the slope and 0.8-6 m across, away from OpenStreetMap's stairs,
    whose profile along the fall line shows steps (rises of 0.1-0.4 m
    every 0.2-0.6 m)."""
    E, N = centres()
    G = ground
    Gs = ndimage.uniform_filter(np.where(np.isfinite(G), G, 0), 3) / np.maximum(ndimage.uniform_filter(np.isfinite(G).astype(float), 3), 1e-6)
    gy, gx = np.gradient(Gs, RES)  # gy: change per row (southwards), gx: eastwards
    slope = np.hypot(gx, gy)
    cand = inside & np.isfinite(G) & (mask == 1) & (slope > 0.45) & (slope < 1.2)
    steps_tree = cKDTree(np.vstack([np.c_[np.linspace(a[0], b[0], 50), np.linspace(a[1], b[1], 50)]
                                    for w in osm_ways() if w['tags'].get('highway') == 'steps' for a, b in zip(w['en'][:-1], w['en'][1:])]))
    lab, n = ndimage.label(cand, structure=np.ones((3, 3)))
    out = []
    for k in range(1, n + 1):
        jj, ii = np.nonzero(lab == k)
        if len(jj) < 12: continue
        pts = np.c_[E[jj, ii], N[jj, ii]]
        # fall direction (downhill) in (E, N): -grad with N = -row
        fall = np.array([-np.median(gx[jj, ii]), np.median(gy[jj, ii])]); fall /= np.linalg.norm(fall) + 1e-9
        across = np.array([-fall[1], fall[0]])
        a_len = np.ptp(pts @ fall); a_wid = np.ptp(pts @ across)
        if a_len < 3 or a_wid < 0.8 or a_wid > 6 or a_len < 1.5 * a_wid: continue
        dmin, _ = steps_tree.query(pts.mean(0))
        c = pts.mean(0)
        t = (pts - c) @ fall
        line = np.array([c + t.min() * fall, c + t.max() * fall])
        top_z = float(np.nanmedian(G[jj, ii][t < t.min() + 0.75])); bot_z = float(np.nanmedian(G[jj, ii][t > t.max() - 0.75]))
        out.append({'line': line, 'width': round(float(a_wid), 1), 'length': round(float(a_len), 1), 'top': top_z, 'bottom': bot_z,
                    'osm_dist': float(dmin), 'cells': int(len(jj))})
    return out


def stair_steps(P, line, half=0.5, bin=0.04):
    """Steps along a line from the raw points within `half` m of it."""
    a, b = line[0], line[-1]; L = np.linalg.norm(b - a); d = (b - a) / L
    rel = P[:, :2] - a; t = rel @ d; perp = np.abs(rel[:, 0] * d[1] - rel[:, 1] * d[0])
    m = (perp < half) & (t >= 0) & (t <= L)
    if m.sum() < 50: return None
    s, z = t[m], P[m, 2]
    nb = int(L / bin) + 1; prof = np.full(nb, np.nan)
    k = np.floor(s / bin).astype(int)
    o = np.lexsort((z, k)); k, z = k[o], z[o]
    st = np.r_[0, np.nonzero(np.diff(k))[0] + 1]; en = np.r_[st[1:], len(k)]
    for s0, s1 in zip(st, en):
        if s1 - s0 >= 3: prof[k[s0]] = np.median(z[s0:s0 + max(3, (s1 - s0) // 4)])
    ok = np.isfinite(prof)
    if ok.mean() < 0.5: return {'coverage': round(float(ok.mean()), 2)}
    pv = ndimage.median_filter(prof[ok], 3); sv = (np.nonzero(ok)[0] + 0.5) * bin
    rises = []; runs = []; i = 0; last = None
    while i < len(pv) - 1:
        j = i + 1
        while j < len(pv) and sv[j] - sv[i] <= 0.12: j += 1
        dz = pv[min(j, len(pv) - 1)] - pv[i]
        if abs(dz) > 0.08:
            rises.append(abs(dz))
            if last is not None: runs.append(sv[i] - last)
            last = sv[i]; i = j
        else:
            i += 1
    return {'coverage': round(float(ok.mean()), 2), 'steps': len(rises),
            'riser_median': round(float(np.median(rises)), 2) if rises else None,
            'tread_median': round(float(np.median(runs)), 2) if runs else None,
            'drop': round(float(pv[0] - pv[-1]), 2)}


# --- output -------------------------------------------------------------------

class Tiles:
    def __init__(self, scratch):
        self.dir = os.path.join(scratch, 'tiles'); self.nx = int(math.ceil((BOX[2] - BOX[0]) / TILE)); self.cache = {}

    def points(self, E0, N0, E1, N1):
        out = []
        for ty in range(int((N0 - BOX[1]) // TILE), int((N1 - BOX[1]) // TILE) + 1):
            for tx in range(int((E0 - BOX[0]) // TILE), int((E1 - BOX[0]) // TILE) + 1):
                k = tx + self.nx * ty
                if k not in self.cache:
                    p = os.path.join(self.dir, f'{k}.f32')
                    self.cache[k] = np.fromfile(p, dtype='<f4').reshape(-1, 3) if os.path.exists(p) else np.zeros((0, 3), np.float32)
                    if len(self.cache) > 12: self.cache.pop(next(iter(self.cache)))
                a = self.cache[k]
                out.append(a[(a[:, 0] >= E0) & (a[:, 0] < E1) & (a[:, 1] >= N0) & (a[:, 1] < N1)])
        return np.vstack(out).astype(np.float64) if out else np.zeros((0, 3))


MAX_TURN = 0.45  # rad per metre of line


def write_structures(found, stairs, path):
    feats = []
    def turning(line):
        v = np.diff(line, axis=0); w = np.linalg.norm(v, axis=1); a = np.arctan2(v[:, 1], v[:, 0])
        return float(np.abs((np.diff(a) + np.pi) % (2 * np.pi) - np.pi).sum() / max(w.sum(), 1e-6))
    def add(kind, line, props_extra, attrs):
        turn = turning(line)
        if kind != 'path' and turn > MAX_TURN: return  # ragged: the edge of a lawn, rock or a data hole, not a built line
        lon, lat = to_lonlat(line[:, 0], -line[:, 1])
        E, N = line.mean(0)
        prefix = f'cast-{"stair" if props_extra.get("stair") else kind}-'
        n = sum(1 for f in feats if f['properties']['id'].startswith(prefix)) + 1
        props = {'id': f'{prefix}{n}', 'kind': kind, 'label': props_extra['label'], 'article': 'machu-picchu',
                 'source': 'cast2005', 'ref': f'CAST 2005 registered cloud (tDAR doi:10.6067/XCV8H70GPJ, MP2005_GR.txt), traced from the 0.5 m ground grid (tools/cast/measure_cloud.py) near x {E:.0f}, z {-N:.0f}',
                 'evidence': 'measured', 'confidence': 'high' if turn < 0.2 else 'medium', 'attributes': attrs}
        feats.append({'type': 'Feature', 'geometry': {'type': 'LineString', 'coordinates': [[round(float(a), 7), round(float(b), 7)] for a, b in zip(lon, lat)]}, 'properties': props})
    for f in found:
        if f['kind'] == 'terrace':
            add('terrace', f['line'], {'label': 'Retaining wall or platform edge, from the laser scan'},
                {'riser': {'value': round(f['upper'] - f['lower'], 2), 'status': 'measured', 'source': 'cast2005',
                           'note': f"ground 1.5 m either side: {f['upper']:.2f} above, {f['lower']:.2f} below (m a.s.l., datum from the elevation model)"}})
        else:
            add('wall', f['line'], {'label': 'Wall, from the laser scan'},
                {'top': {'value': round(f['top'], 2), 'status': 'measured', 'source': 'cast2005',
                         'note': 'median of the wall-top cells, m a.s.l. (2005 state; datum from the elevation model)'
                                 + ''.join(f'; {f["top"] - v:.2f} m above the ground on the {side} side' for v, side in ((f['upper'], 'left'), (f['lower'], 'right')) if np.isfinite(v))}})
    for s in stairs:
        a = {'surface': 'steps', 'width': {'value': s['width'], 'status': 'measured', 'source': 'cast2005', 'note': 'width of the sloping strip in the 0.5 m grid'}}
        add('path', s['line'], {'label': 'Stair, from the laser scan', 'stair': True}, a)
        st = s.get('steps') or {}
        # step counts from the raw points are kept only where they add up to the drop (within 30 %)
        steps_ok = st.get('steps') and abs(st['steps'] * st['riser_median'] - (s['top'] - s['bottom'])) < 0.3 * max(s['top'] - s['bottom'], 0.3)
        feats[-1]['properties']['note'] = (f"top {s['top']:.2f}, bottom {s['bottom']:.2f} m a.s.l., length {s['length']} m along the fall line"
                                           + (f"; {st['steps']} steps found, riser {st['riser_median']} m, tread {st['tread_median']} m" if steps_ok else '; steps not resolved'))
    doc = {'type': 'FeatureCollection',
           'layer': {'title': 'Retaining walls, platform edges, walls and stairs the CAST cloud shows that OpenStreetMap does not trace', 'source': 'cast2005',
                     'ref': 'CAST Machu Picchu 2005 registered cloud (tDAR doi:10.6067/XCV8H70GPJ), registered to OpenStreetMap (tools/cast/registration-2005.json; data/sites/machu-picchu/levels/cast-levels.json, registration)',
                     'method': 'On the 0.5 m ground grid inside the llaqta outline: drops of over 0.8 m within 1 m, and wall tops with no ground seen, more than 2.5 m from any OpenStreetMap wall, outline or stair, chained along their axis, averaged across in 1 m bins and simplified to 0.4 m; kept from 4 m long and where the line turns less than 0.45 rad per metre (ragged lines are the edges of lawns, rock and data holes; confidence high below 0.2), terraces only where the ground 1.5 m either side differs by over 0.5 m. Stairs: strips of ground sloping 25-50 degrees, 3 m or more along the fall line and 0.8-6 m across, more than 2 m from an OpenStreetMap stair, kept where the raw points along the fall line show steps. Terraces have their lower side on the right.',
                     'georeference': {'transform': 'none', 'note': 'Positions carry the cloud\'s registration to OpenStreetMap (0.3-0.7 m median in most sectors, up to 2 m and a few metres of regional shift; OSM\'s own 3-5 m).'},
                     'notes': 'Not read by the bake yet: for the level-network stage. Data: Instituto Nacional de Cultura, Center for Advanced Spatial Technologies (University of Arkansas) and Cotsen Institute of Archaeology (UCLA), CC BY-NC 3.0.'},
           'features': feats}
    json.dump(doc, open(path, 'w'), indent=1, allow_nan=False)
    return feats


def coverage(ground, mask, inside, recs):
    from register_cloud import REGIONS
    E, N = centres()
    g = np.isin(mask, (1, 2)) & inside
    out = {'llaqta_cells': int(inside.sum()), 'ground_cells': int(g.sum()), 'ground_share': round(float(g.sum() / inside.sum()), 3),
           'wall_top_cells': int(((mask == 3) & inside).sum()), 'vegetation_cells': int(((mask == 4) & inside).sum()), 'regions': {}}
    for name, (E0, N0, E1, N1) in REGIONS.items():
        m = inside & (E >= E0) & (E < E1) & (N >= N0) & (N < N1)
        if m.sum(): out['regions'][name] = round(float((g & m).sum() / m.sum()), 2)
    for kind in ('claim', 'platform', 'terrace', 'path'):
        rs = [r for r in recs if r['kind'] == kind]
        out[kind] = {'total': len(rs), 'measured': sum(1 for r in rs if r.get('measured')), 'coverage_over_half': sum(1 for r in rs if (r.get('coverage') or 0) > 0.5)}
    ag = [r for r in recs if r['kind'] == 'terrace' and r.get('use') == 'field']
    out['field_terraces'] = {'total': len(ag), 'measured': sum(1 for r in ag if r.get('measured'))}
    return out


def run():
    scratch, model_dir = sys.argv[1], sys.argv[2]
    reg = cloud.load_reg()
    M = cloud.matrix(reg)
    gz = os.path.join(scratch, 'grid05.npz')
    if not os.path.exists(gz):
        xyz, _ = cloud.load()
        n, nm, nx = tile_pass(xyz, M, scratch, placed_meshes(reg))
        print(f'{n:,} cloud points and {nm:,} mesh vertices in the box')
        G, T, Nn = grids(scratch, nx)
        np.savez(gz, G=G, T=T, N=Nn)
    d = np.load(gz); G, T, Nn = d['G'], d['T'], d['N']
    mask, inside = classify(G, T, Nn)
    ground = np.where(np.isin(mask, (1, 2)), G, np.nan)
    topg = np.where(np.isin(mask, (1, 2, 3, 4)), T, np.nan)
    print(f'grid {G.shape[1]}x{G.shape[0]}; inside {inside.sum()}, ground {np.isfinite(ground[inside]).sum()}')
    os.makedirs(OUT, exist_ok=True)
    png16(ground, os.path.join(OUT, 'cast-ground.png'))
    png16(topg, os.path.join(OUT, 'cast-top.png'))
    Image.fromarray(mask).save(os.path.join(OUT, 'cast-mask.png'), optimize=True)
    np.savez(os.path.join(scratch, 'classified.npz'), ground=ground, top=topg, mask=mask, inside=inside)
    P_st = np.load(os.path.join(scratch, 'near_stairs.npy'))
    recs = stage2(ground, topg, P_st, model_dir)
    found = find_structures(ground, topg, mask, inside)
    tiles = Tiles(scratch)
    stairs = []
    for s in find_stairs(ground, mask, inside):
        if s['osm_dist'] < 2.0: continue
        a, b = s['line']
        P = tiles.points(min(a[0], b[0]) - 1, min(a[1], b[1]) - 1, max(a[0], b[0]) + 1, max(a[1], b[1]) + 1)
        st = stair_steps(P, s['line'])
        if st and st.get('steps') and st['steps'] >= 3 and st['riser_median'] and 0.1 <= st['riser_median'] <= 0.4:
            s['steps'] = st; stairs.append(s)
    feats = write_structures(found, stairs, os.path.join(OUT, 'cast-structures.geojson'))
    kinds = [f['properties']['kind'] for f in feats]
    print(f"structures: {len(found)} candidates; kept {kinds.count('terrace')} steps, {kinds.count('wall')} walls, {kinds.count('path')} stairs")
    cov = coverage(ground, mask, inside, recs)
    print('coverage', json.dumps(cov))
    doc = {
        'title': 'Measured built levels of the Machu Picchu llaqta from the CAST laser scans',
        'source': 'cast2005',
        'credit': 'Instituto Nacional de Cultura, Center for Advanced Spatial Technologies (University of Arkansas) and Cotsen Institute of Archaeology (UCLA); CC BY-NC 3.0',
        'made_by': 'tools/cast: read_cloud.py, register_cloud.py, check_meshes.py, model-levels.mjs, measure_cloud.py (README.md in this folder)',
        'grid': {'x0': BOX[0], 'z0': -BOX[3], 'res': RES, 'width': G.shape[1], 'height': G.shape[0],
                 'rowOrder': 'north to south (row j spans scene z z0 + j res .. z0 + (j + 1) res; column i spans x x0 + i res ..)',
                 'base': BASE, 'encoding': 'PNG 16-bit grey; 0 = no data; height = base + value / 100 (m a.s.l., EGM2008 by way of the elevation model, see registration.datum)',
                 'files': {'ground': 'cast-ground.png', 'top': 'cast-top.png', 'mask': 'cast-mask.png'},
                 'mask': {'0': 'no data', '1': 'ground', '2': 'edge: a wall foot or step in the cell, ground is its lowest dense surface', '3': 'wall top, no ground seen',
                          '4': 'vegetation or overhang', '5': 'outside the llaqta outline (OSM way 157376572; values kept in cast-top only)'}},
        'registration': {k: reg[k] for k in ('level', 'theta', 't', 'levelling', 'datum', 'plan')},
        'registration_note': 'scene (E, N, U) = Rz(theta) . level . p + t for a cloud point p (MP2005_GR.txt, metres); scene x = E, y = U, z = -N. Rz(theta) = [[cos, -sin, 0], [sin, cos, 0], [0, 0, 1]].',
        'meshes_2009': reg.get('meshes', {}),
        'coverage': cov,
        'features': recs,
    }
    json.dump(doc, open(os.path.join(OUT, 'cast-levels.json'), 'w'), indent=1, default=float)
    return doc


if __name__ == '__main__':
    run()

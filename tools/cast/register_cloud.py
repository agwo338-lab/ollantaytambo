"""Register the CAST 2005 registered cloud (read_cloud.py) to the Machu Picchu
scene frame.

Usage: CAST_CLOUD=<dir> python3 -I tools/cast/register_cloud.py [scratch]
  ->  tools/cast/registration-2005.json

The cloud is in the frame of the scan its registration was locked to
(Day1_scan1_3cm, scan location 1A: east of the urban sector, above the
eastern agricultural terraces), in metres with z roughly up. Steps:

1. Level. The mode of the normals of small planar patches of the lowest
   surface (2.25 m patches of a 0.25 m grid, residual under 2 cm): the
   llaqta's floors, plazas and treads. The mode, not the mean, so that
   sloping lawns and treads do not pull it.
2. Plan. Rotation about up and a shift (scale held at 1: the cloud is a
   laser survey in metres, and the 2009 meshes, also in metres, fit it at
   scale 1.0000-1.0003; see check_meshes.py), by a trimmed point-to-line fit
   of the cloud's structure (wall bodies and ground steps, 0.5 m cells) to
   the OpenStreetMap building outlines, walls and retaining walls of the
   llaqta. The fit starts from INIT (below), found by identifying the Plaza
   del Pisonay and the Temple of the Condor (the 2009 Condor mesh, which
   holds both, correlates with one place in the cloud, NCC 0.49 against 0.31
   for the next) and the Torreon, and checked by the Main Plaza's axis; a
   global correlation over all rotations has no clear peak (OSM's outlines
   are good to a few metres and incomplete). The fit with a free scale is
   reported as a diagnostic of OSM.
3. Height. The vertical shift is set by DATUM: from Fountain #1 (2,437 m,
   Wright 2021) where it is identified in the cloud, else from the median
   difference to the Copernicus model over the cleared ground.
"""
import json, math, os, sys
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(__file__))
import cloud
from common import DEM, osm_ways, to_scene
from register import rot_to, angle

# Starting transform (deg, m, m): see the module note.
INIT = {'theta': 20.8, 't': [179.0, -145.5]}
BOX_RAW = (-280.0, -290.0, 300.0, 900.0)  # the cloud's own frame (x0, y0, x1, y1)
LLAQTA = (-300.0, -450.0, 400.0, 300.0)   # scene box of the OSM control (E0, N0, E1, N1)

# Regions for the residual report: scene (E, N) boxes.
REGIONS = {
    'Sacred Rock and north plaza': (-60, 120, 30, 220),
    'Main Plaza': (-10, 30, 60, 130),
    'Intihuatana and western terraces': (-80, -20, 10, 70),
    'Sacred Plaza and Principal Temple': (0, -60, 50, -10),
    'Eastern group (Three Doorways, Mortars)': (50, -10, 140, 150),
    'Condor and Pisonay': (90, -60, 150, -10),
    'Royal Residence and Torreon': (40, -120, 100, -60),
    'Southern group and main gate': (20, -180, 90, -120),
    'Eastern agricultural terraces': (110, -170, 250, -50),
    'Guardhouse and upper agricultural terraces': (60, -280, 200, -170),
}


def level_up(xyz, res=0.25, k=9, stride=2, sd_max=0.02):
    lo, hi, cnt = cloud.lohi(xyz, np.c_[np.eye(3), np.zeros(3)], res, BOX_RAW)
    G = np.where(cnt >= 3, lo, np.nan).astype(float)
    from numpy.lib.stride_tricks import sliding_window_view as swv
    P = swv(G, (k, k))[::stride, ::stride].reshape(-1, k * k)
    P = P[np.isfinite(P).all(1)]
    u = (np.arange(k) - k // 2) * res
    X, Y = np.meshgrid(u, -u)
    A = np.c_[X.ravel(), Y.ravel(), np.ones(k * k)]
    co = P @ np.linalg.pinv(A).T
    sd = (P - co @ A.T).std(1)
    co = co[sd < sd_max]
    n = np.c_[-co[:, 0], -co[:, 1], np.ones(len(co))]
    n /= np.linalg.norm(n, axis=1)[:, None]
    m = n[n[:, 2] > math.cos(math.radians(6))].mean(0)
    for a in (4, 3, 2, 1.5, 1.0, 1.0, 1.0):
        m /= np.linalg.norm(m)
        s = n[(n @ m) > math.cos(math.radians(a))]
        m = s.mean(0)
    m /= np.linalg.norm(m)
    # spread: bootstrap over halves of the site (west/east of the median x of the patches is not kept, so split by order)
    halves = [s[::2], s[1::2]]
    return m, {'patches': int(len(n)), 'in_mode': int(len(s)), 'tilt_deg': angle(m, np.array([0, 0, 1.0])),
               'azimuth_raw_deg': math.degrees(math.atan2(m[1], m[0])),
               'halves_deg': angle(halves[0].mean(0), halves[1].mean(0))}, (lo, hi, cnt)


def structure_points(lo, hi, cnt, res):
    has = cnt >= 3
    mn = ndimage.minimum_filter(np.where(has, lo, np.inf), 3)
    mx = ndimage.maximum_filter(np.where(has, lo, -np.inf), 3)
    d = mx - mn
    st = has & (((hi - lo > 0.8) & (hi - lo < 6)) | ((d > 0.5) & np.isfinite(d) & (d < 6)))
    jj, ii = np.nonzero(st)
    return np.c_[BOX_RAW[0] + (ii + 0.5) * res, BOX_RAW[3] - (jj + 0.5) * res]


def osm_samples(kinds=('building', 'wall'), step=0.1):
    L, Nm, ids = [], [], []
    E0, N0, E1, N1 = LLAQTA
    for w in osm_ways():
        t = w['tags']
        isb = t.get('building') in ('ruins', 'yes')
        isw = t.get('barrier') in ('retaining_wall', 'wall')
        if not ((isb and 'building' in kinds) or (isw and 'wall' in kinds)):
            continue
        p = w['en']
        if not np.all((p[:, 0] > E0) & (p[:, 0] < E1) & (p[:, 1] > N0) & (p[:, 1] < N1)):
            continue
        for a, b in zip(p[:-1], p[1:]):
            d = b - a; l = np.linalg.norm(d)
            if l < 1e-6: continue
            n = int(l / step) + 1; tt = (np.arange(n) + 0.5) / n
            L.append(a + tt[:, None] * d); Nm.append(np.tile([-d[1] / l, d[0] / l], (n, 1))); ids.append(np.full(n, w['id']))
    return np.vstack(L), np.vstack(Nm), np.concatenate(ids)


def icp_plan(pts, L, Nm, theta, t, free_scale=False, iters=80):
    tree = cKDTree(L); tx, ty = t; sc = 1.0
    for it in range(iters):
        c, s = math.cos(math.radians(theta)), math.sin(math.radians(theta))
        Q = sc * pts @ np.array([[c, s], [-s, c]]) + [tx, ty]
        d, k = tree.query(Q)
        trim = d < (6 if it < 10 else 3 if it < 20 else 1.5 if it < 40 else 1.0)
        q = Q[trim]; nn = Nm[k[trim]]; f = L[k[trim]]; rel = q - [tx, ty]
        cols = [nn[:, 0] * (-rel[:, 1]) + nn[:, 1] * rel[:, 0], nn[:, 0], nn[:, 1]]
        if free_scale: cols.append((nn * rel).sum(1) / sc)
        x = np.linalg.lstsq(np.c_[tuple(cols)], ((f - q) * nn).sum(1), rcond=None)[0]
        theta += math.degrees(x[0]); tx += x[1]; ty += x[2]
        if free_scale: sc += x[3]
    return theta, [tx, ty], sc, int(trim.sum())


def plan_xy(pts, theta, t):
    c, s = math.cos(math.radians(theta)), math.sin(math.radians(theta))
    return pts @ np.array([[c, s], [-s, c]]) + t


def residuals(Q, L, Nm, ids):
    """Per region: OSM-to-cloud distances (each OSM sample to the nearest
    cloud structure cell) and the shift that best fits the region alone."""
    tq = cKDTree(Q)
    d, _ = tq.query(L)
    out = {}
    for name, (E0, N0, E1, N1) in REGIONS.items():
        m = (L[:, 0] >= E0) & (L[:, 0] < E1) & (L[:, 1] >= N0) & (L[:, 1] < N1)
        if m.sum() < 200: continue
        # region shift: cloud cells in the box, point-to-line onto OSM
        qm = (Q[:, 0] >= E0 - 5) & (Q[:, 0] < E1 + 5) & (Q[:, 1] >= N0 - 5) & (Q[:, 1] < N1 + 5)
        tl = cKDTree(L); q0 = Q[qm]; sh = np.zeros(2)
        for it in range(25):
            dd, kk = tl.query(q0 + sh); tr = dd < (3 if it < 8 else 1.2)
            if tr.sum() < 50: break
            nn = Nm[kk[tr]]
            sh += np.linalg.lstsq(nn, ((L[kk[tr]] - (q0 + sh)[tr]) * nn).sum(1), rcond=None)[0]
        dm = d[m]
        out[name] = {'osm_samples': int(m.sum()), 'ways': int(len(np.unique(ids[m]))), 'median_m': round(float(np.median(dm)), 2),
                     'within_1m': round(float((dm < 1).mean()), 2), 'within_2m': round(float((dm < 2).mean()), 2),
                     'region_shift_m': np.round(sh, 2).tolist()}
    return out, d


def datum(xyz, M, res=1.0, box=(-150.0, -320.0, 300.0, 320.0)):
    """Vertical shift from the Copernicus model: at each of its 30 m nodes
    inside the llaqta's outline where the cloud covers 70 % of the 30 m cell
    round it and over half of that is open ground (no wall or tree in the
    1 m cell), the node's height minus the mean of the cloud's lowest surface
    over the cell; the median over those nodes. Also the same over every
    covered node, as a check."""
    from matplotlib.path import Path
    lo, hi, cnt = cloud.lohi(xyz, M, res, box)
    H, W = lo.shape
    EE, NN = np.meshgrid(box[0] + (np.arange(W) + 0.5) * res, box[3] - (np.arange(H) + 0.5) * res)
    site = [w for w in osm_ways() if w['id'] == 157376572][0]['en']
    inside = Path(site).contains_points(np.c_[EE.ravel(), NN.ravel()]).reshape(EE.shape)
    anyg = np.where(cnt >= 5, lo, np.nan); openg = (cnt >= 10) & (hi - lo < 0.5)
    dem = DEM(); half = int(15 / res); rows = []
    for r in range(dem.n):
        n = -(dem.z0 + r * dem.s)
        if not (box[1] + 15 < n < box[3] - 15): continue
        for c in range(dem.n):
            e = dem.x0 + c * dem.s
            if not (box[0] + 15 < e < box[2] - 15): continue
            j0 = int((box[3] - n) / res) - half; i0 = int((e - box[0]) / res) - half
            blk = anyg[j0:j0 + 2 * half, i0:i0 + 2 * half]
            if np.isfinite(blk).mean() < 0.7: continue
            rows.append((e, n, float(dem.h[r, c] - np.nanmean(blk)), inside[j0:j0 + 2 * half, i0:i0 + 2 * half].mean() > 0.5,
                         openg[j0:j0 + 2 * half, i0:i0 + 2 * half].mean()))
    o = np.array(rows)
    sel = (o[:, 3] > 0) & (o[:, 4] > 0.5)
    v = o[sel, 2]
    return float(np.median(v)), {'method': 'Copernicus GLO-30 nodes inside the llaqta, over open ground', 'nodes': int(sel.sum()),
                                 'median': round(float(np.median(v)), 2), 'sd': round(float(v.std()), 2), 'p10': round(float(np.percentile(v, 10)), 2),
                                 'p90': round(float(np.percentile(v, 90)), 2), 'all_covered_nodes': {'n': int(len(o)), 'median': round(float(np.median(o[:, 2])), 2), 'sd': round(float(o[:, 2].std()), 2)}}


def main():
    scratch = sys.argv[1] if len(sys.argv) > 1 else None
    xyz, _ = cloud.load()
    up, lev, (lo25, hi25, cnt25) = level_up(xyz)
    L = rot_to(up)
    print('level:', lev)
    res = 0.5
    M0 = np.c_[L, np.zeros(3)]
    lo, hi, cnt = cloud.lohi(xyz, M0, res, BOX_RAW)
    pts = structure_points(lo, hi, cnt, res)
    Lp, Nm, ids = osm_samples()
    theta, t, _, n_in = icp_plan(pts, Lp, Nm, INIT['theta'], INIT['t'])
    th_s, t_s, sc_s, _ = icp_plan(pts, Lp, Nm, INIT['theta'], INIT['t'], free_scale=True)
    Lb, Nb, idb = osm_samples(('building',))
    th_b, t_b, _, _ = icp_plan(pts, Lb, Nb, theta, t, iters=40)
    Q = plan_xy(pts, theta, t)
    reg_res, d_all = residuals(Q, Lp, Nm, ids)
    tq = cKDTree(Q); db, _ = tq.query(Lb)
    print(f'plan: theta {theta:.3f}, t {np.round(t, 2)}; free scale {sc_s:.4f} (theta {th_s:.2f}, t {np.round(t_s, 2)}); buildings only: theta {th_b:.3f}, t {np.round(t_b, 2)}')
    for k, v in reg_res.items(): print(' ', k, v)
    tU, dat = datum(xyz, cloud.matrix({'level': L.tolist(), 'theta': theta, 't': [t[0], t[1], 0.0]}))
    print('datum:', dat)
    reg = {'level': L.tolist(), 'theta': theta, 't': [t[0], t[1], tU], 'levelling': lev, 'datum': dat,
           'plan': {'init': INIT, 'control': 'OSM building outlines, walls and retaining walls inside the llaqta box', 'inliers': n_in,
                    'osm_to_cloud_median_m': round(float(np.median(d_all)), 2), 'osm_to_cloud_within_1m': round(float((d_all < 1).mean()), 2),
                    'osm_to_cloud_within_2m': round(float((d_all < 2).mean()), 2),
                    'buildings_to_cloud_median_m': round(float(np.median(db)), 2), 'buildings_to_cloud_within_1m': round(float((db < 1).mean()), 2),
                    'buildings_only_fit': {'theta': round(th_b, 3), 't': np.round(t_b, 2).tolist()},
                    'free_scale_fit': {'scale': round(sc_s, 4), 'theta': round(th_s, 3), 't': np.round(t_s, 2).tolist(),
                                       'note': 'OSM prefers a cloud shrunk by this factor; the laser scale is held (2009 meshes fit the cloud at 1.0000-1.0003)'},
                    'regions': reg_res}}
    cloud.save_reg(reg)
    if scratch:
        np.save(os.path.join(scratch, 'struct_scene.npy'), Q)
    return reg


if __name__ == '__main__':
    main()

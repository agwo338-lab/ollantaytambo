"""Place the six CAST 2009 meshes in the 2005 cloud's frame and report how far
their earlier registration (register.py: OSM outlines, the elevation model)
was off.

Usage: CAST_CLOUD=<dir> python3 -I tools/cast/check_meshes.py [scratch]
  ->  adds `meshes` to tools/cast/registration-2005.json

Per mesh: the cloud round the mesh's earlier position (50 m margin, 5 cm
voxels); a coarse search of the mesh's high-passed height map against the
cloud's over rotations (every 2 deg, all round) and shifts (NCC on 0.25 m
grids); then a point-to-plane ICP in 3D (rotation, shift; scale held at 1,
or free as a check). Reported: the correction to the earlier placement
(rotation about up, plan shift, height shift), the remaining tilt between
the mesh's levelling and the cloud's, and the fit (share of mesh points
within 10 cm of the cloud).
"""
import json, math, os, sys
import numpy as np
from scipy import ndimage, signal
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot

sys.path.insert(0, os.path.dirname(__file__))
import cloud
from common import MESHES, load_mesh
from register import apply

HERE = os.path.dirname(__file__)


def vox(P, s):
    v = np.floor(P / s).astype(np.int64)
    k = (v[:, 0] * 1000003 + v[:, 1]) * 1000003 + v[:, 2]
    _, i = np.unique(k, return_index=True)
    return P[i]


def logrid(P, x0, y1, res, W, H):
    G = np.full((H, W), np.inf)
    i = ((P[:, 0] - x0) / res).astype(int); j = ((y1 - P[:, 1]) / res).astype(int)
    ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
    np.minimum.at(G, (j[ok], i[ok]), P[ok, 2])
    return np.where(np.isfinite(G), G, np.nan)


def hp(A, s=8):
    m = np.isfinite(A)
    w = ndimage.gaussian_filter(m.astype(float), s); sm = ndimage.gaussian_filter(np.where(m, A, 0), s)
    return np.where(m & (w > 0.2), np.clip(A - sm / np.maximum(w, 1e-6), -3, 3), np.nan)


def xcorr(A, B):
    return signal.fftconvolve(A, B[::-1, ::-1], mode='same')


def coarse(Mp, C, c0, search, res=0.25, step=2.0):
    R = int((np.abs(Mp[:, :2] - c0[:2]).max() + search) / res)
    x0, y1 = c0[0] - R * res, c0[1] + R * res
    Gc = hp(logrid(C, x0, y1, res, 2 * R, 2 * R)); Mc = np.isfinite(Gc).astype(float); Gz = np.where(Mc > 0, Gc, 0)
    out = []
    for th in np.arange(0, 360, step):
        c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
        q = (Mp[:, :2] - c0[:2]) @ np.array([[c, s], [-s, c]])
        r = int(np.abs(q).max() / res) + 2
        T = np.full((2 * r + 1, 2 * r + 1), np.inf)
        np.minimum.at(T, ((-q[:, 1] / res).astype(int) + r, (q[:, 0] / res).astype(int) + r), Mp[:, 2])
        Th = hp(np.where(np.isfinite(T), T, np.nan)); Mt = np.isfinite(Th).astype(float); Tz = np.where(Mt > 0, Th, 0)
        n = np.maximum(xcorr(Mc, Mt), 1)
        sG, sG2, sT, sT2, sGT = xcorr(Gz, Mt), xcorr(Gz ** 2, Mt), xcorr(Mc, Tz), xcorr(Mc, Tz ** 2), xcorr(Gz, Tz)
        ncc = (sGT - sG * sT / n) / np.sqrt(np.maximum(sG2 - sG ** 2 / n, 1e-6) * np.maximum(sT2 - sT ** 2 / n, 1e-6))
        ncc[n < 0.6 * Mt.sum()] = 0
        k = np.unravel_index(np.argmax(ncc), ncc.shape)
        out.append((float(ncc[k]), float(th), x0 + (k[1] + 0.5) * res - c0[0], y1 - (k[0] + 0.5) * res - c0[1]))
    out.sort(reverse=True)
    peaks = []
    for o in out:
        if all(min(abs(o[1] - p[1]), 360 - abs(o[1] - p[1])) > 15 or math.hypot(o[2] - p[2], o[3] - p[3]) > 5 for p in peaks):
            peaks.append(o)
        if len(peaks) == 3: break
    return peaks


def icp(P, C, Nc, free_scale=False, iters=60):
    tree = cKDTree(C)
    S = P[np.random.default_rng(0).choice(len(P), min(len(P), 60000), replace=False)]
    cen = S.mean(0); R = np.eye(3); t = np.zeros(3); sc = 1.0
    tf = lambda X: sc * (X - cen) @ R.T + cen + t
    for it in range(iters):
        X = tf(S); d, i = tree.query(X)
        m = d < (1.0 if it < 10 else 0.4 if it < 25 else 0.15 if it < 40 else 0.1)
        x, n, y = X[m], Nc[i[m]], C[i[m]]
        rel = x - cen - t
        J = np.c_[np.cross(rel, n), n, (n * rel).sum(1)] if free_scale else np.c_[np.cross(rel, n), n]
        p = np.linalg.lstsq(J, ((y - x) * n).sum(1), rcond=None)[0]
        R = Rot.from_rotvec(p[:3]).as_matrix() @ R; t = t + p[3:6]
        if free_scale: sc *= 1 + p[6]
    d, _ = tree.query(tf(S))
    return R, t, sc, cen, d


def main():
    scratch = sys.argv[1] if len(sys.argv) > 1 else None
    reg05 = cloud.load_reg()
    M = cloud.matrix(reg05)
    reg09 = json.load(open(os.path.join(HERE, 'registration.json')))
    xyz, _ = cloud.load()
    mp = {}
    for name in MESHES:
        v, f, _ = load_mesh(name)
        s = apply(reg09[name], v)
        mp[name] = (v, vox(np.c_[s[:, 0], -s[:, 2], s[:, 1]], 0.05))
    boxes = {n: (p[:, 0].min() - 50, p[:, 1].min() - 50, p[:, 0].max() + 50, p[:, 1].max() + 50) for n, (_, p) in mp.items()}
    got = {n: [] for n in mp}
    for _, a in cloud.chunks(xyz, M):
        for n, b in boxes.items():
            m = (a[:, 0] > b[0]) & (a[:, 0] < b[2]) & (a[:, 1] > b[1]) & (a[:, 1] < b[3])
            if m.any(): got[n].append(a[m])
    out = {}
    for name, (v, Mp) in mp.items():
        C = vox(np.vstack(got[name]), 0.05)
        c0 = Mp.mean(0)
        peaks = coarse(Mp, C, c0, 45.0)
        best = None
        for ncc, th, dx, dy in peaks:
            c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
            Rz = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
            P = (Mp - c0) @ Rz.T + c0 + [dx, dy, 0]
            t2 = cKDTree(C[:, :2]); d, i = t2.query(P[:, :2]); ok = d < 0.1
            dz = float(np.median(C[i[ok], 2] - P[ok, 2])) if ok.sum() > 100 else 0.0
            P[:, 2] += dz
            # normals of the cloud near the mesh only
            near = cKDTree(P[::20]).query(C, distance_upper_bound=3.0)[0] < 3.0
            Cn = C[near]
            _, nb = cKDTree(Cn).query(Cn, k=12)
            Q = Cn[nb] - Cn[nb].mean(1, keepdims=True)
            Nc = np.linalg.eigh(np.einsum('nki,nkj->nij', Q, Q))[1][:, :, 0]
            R, t, _, cen, d = icp(P, Cn, Nc)
            w = float((d < 0.1).mean())
            if best is None or w > best[0]:
                best = (w, ncc, th, dx, dy, dz, Rz, P, Cn, Nc, R, t, cen, d)
        _, ncc, th, dx, dy, dz, Rz, P, Cn, Nc, R, t, cen, d = best
        _, _, sc, _, dsc = icp(P, Cn, Nc, free_scale=True)
        # The full map from the earlier scene placement (Mp frame) to the cloud's scene frame.
        A = R @ Rz
        b = R @ (c0 + [dx, dy, dz] - Rz @ c0 - cen) + cen + t
        within = float((d < 0.1).mean())
        up = R @ [0, 0, 1.0]
        moved = A @ c0 + b - c0
        yaw = math.degrees(math.atan2(A[1, 0], A[0, 0]))
        rec = {'ncc': round(ncc, 3), 'coarse_peaks': [[round(p[0], 3), p[1]] for p in peaks], 'peak_used_deg': th,
               'correction': {'rotation_deg': round(yaw, 2), 'shift_E': round(float(moved[0]), 2), 'shift_N': round(float(moved[1]), 2),
                              'shift_up': round(float(moved[2]), 2)},
               'tilt_vs_cloud_deg': round(math.degrees(math.acos(min(1, up[2]))), 2),
               'within_10cm': round(within, 3), 'median_distance_m': round(float(np.median(d)), 3),
               'free_scale': round(float(sc), 5), 'free_scale_within_10cm': round(float((dsc < 0.1).mean()), 3),
               'placed': within >= 0.5,
               'affine_from_2009_scene_ENU': {'A': np.round(A, 7).tolist(), 'b': np.round(b, 4).tolist(),
                                              'note': 'ENU_cloud = A . ENU_2009 + b, where ENU_2009 = (x, -z, y) of register.apply(registration.json[name], v)'}}
        out[name] = rec
        print(name, json.dumps({k: v for k, v in rec.items() if k != 'affine_from_2009_scene_ENU'}), flush=True)
    reg05['meshes'] = out
    cloud.save_reg(reg05)


if __name__ == '__main__':
    main()

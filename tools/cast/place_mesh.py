"""Place one CAST 2009 mesh in the 2005 cloud's frame where its building is
known to stand (check_meshes.py searches round the mesh's earlier position,
which was 20 m out for the Temple of the Sun).

Usage: python3 tools/cast/place_mesh.py <s> <mesh> x,z [--reach 14] [--write]
  <s> holds cloud/*.npy (plan/unpack.py); x, z is the building's middle, scene metres.
  --write puts the placement in tools/cast/registration-2005.json.

Every yaw in steps of 3° is tried at every shift of a 0.25 m grid (the mesh's
top surface against the cloud's, high-passed), the best four are refined by
point-to-plane fits, and the one with most mesh points within 10 cm wins.
"""
import argparse, glob, json, sys
import numpy as np
from scipy import ndimage as ni
from scipy.spatial import cKDTree
sys.path.insert(0, 'tools/cast')
from common import load_mesh
from register import apply

A = argparse.ArgumentParser(); A.add_argument('s'); A.add_argument('mesh'); A.add_argument('at'); A.add_argument('--reach', type=float, default=14.); A.add_argument('--write', action='store_true'); a = A.parse_args()
cx, cz = map(float, a.at.split(',')); r = a.reach; c0 = np.array([cx, -cz])
C = []
for f in sorted(glob.glob(f'{a.s}/cloud/*.npy')):
    p = np.load(f, mmap_mode='r'); m = (np.abs(p[:, 0]-cx) < r) & (np.abs(p[:, 1]+cz) < r); C.append(np.asarray(p[m, :3], float))
C = np.vstack(C); _, k = np.unique(np.floor(C/.04).astype(int), axis=0, return_index=True); C = C[k]; y0 = np.median(C[:, 2])
v, F, _ = load_mesh(a.mesh); reg = json.load(open('tools/cast/registration.json'))[a.mesh]; p = apply(reg, v); E = np.c_[p[:, 0], -p[:, 2], p[:, 1]]
N = np.cross(E[F[:, 1]]-E[F[:, 0]], E[F[:, 2]]-E[F[:, 0]]); ar = np.linalg.norm(N, axis=1); N /= np.maximum(ar, 1e-9)[:, None]; mid = E[F].mean(1)
rng = np.random.default_rng(0); q = rng.choice(len(F), min(60000, len(F)), p=ar/ar.sum()); M0, N0 = mid[q], N[q]; mc = M0.mean(0)
G = .25; n = int(2*r/G)
def top(P, W):
    h = np.full((W, W), -np.inf); i = np.floor(P[:, :2]/G).astype(int)+W//2; ok = ((i >= 0) & (i < W)).all(1); np.maximum.at(h, (i[ok, 1], i[ok, 0]), P[ok, 2]); m = np.isfinite(h); return np.where(m, h, 0), m.astype(float)
W = 2*n
hc, mc_ = top(np.c_[C[:, :2]-c0, C[:, 2]-y0], W)
def hp(h, m):
    w = ni.gaussian_filter(m, 8)+1e-6; g = (h-ni.gaussian_filter(h*m, 8)/w)*m; return np.clip(g, -2, 2)
Hc = np.fft.rfft2(hp(hc, mc_)); Hc2 = np.fft.rfft2(hp(hc, mc_)**2); Mc = np.fft.rfft2(mc_); cand = []
for yaw in range(0, 360, 3):
    t = np.radians(yaw); R = np.array([[np.cos(t), -np.sin(t), 0], [np.sin(t), np.cos(t), 0], [0, 0, 1]]); h, m = top((M0-mc)@R.T, W); g = hp(h, m)
    x = np.fft.irfft2(Hc*np.conj(np.fft.rfft2(g)), s=(W, W)); e = np.fft.irfft2(Hc2*np.conj(np.fft.rfft2(m)), s=(W, W)); f2 = np.fft.irfft2(Mc*np.conj(np.fft.rfft2(g*g)), s=(W, W)); o = np.fft.irfft2(Mc*np.conj(np.fft.rfft2(m)), s=(W, W))
    s = np.where(o > .4*m.sum(), x/np.sqrt(np.maximum(e*f2, 1)), -1); j, i = np.unravel_index(s.argmax(), s.shape); dx, dy = [(q+W//2) % W-W//2 for q in (i, j)]; cand.append((s.max(), yaw, dx*G, dy*G))
cand.sort(reverse=True); print('best yaws', [(round(float(c), 3), y) for c, y, *_ in cand[:12]])
tree = cKDTree(C); best = None
for sc, yaw, dx, dy in cand[:4]:
    t = np.radians(yaw); R = np.array([[np.cos(t), -np.sin(t), 0], [np.sin(t), np.cos(t), 0], [0, 0, 1]]); P = (M0-mc)@R.T+[c0[0]+dx, c0[1]+dy, 0]
    _, k = cKDTree(C[:, :2]).query(P[::20, :2]); T = np.array([c0[0]+dx, c0[1]+dy, np.median(C[k, 2]-P[::20, 2])]); T[2] = T[2]
    for it in range(45):
        P, n_ = (M0-mc)@R.T+T, N0@R.T; d, k = tree.query(P, distance_upper_bound=[1.5, .8, .4, .2, .12][min(4, it//9)], workers=-1); m = np.isfinite(d)
        if m.sum() < 500: break
        D = C[k[m]]-P[m]; J = np.c_[np.cross(P[m]-T, n_[m]), n_[m]]; b = (D*n_[m]).sum(1); w = 1/(1+(b/.05)**2); x = np.linalg.lstsq(J*w[:, None], b*w, rcond=None)[0]
        u = x[:3]; th = np.linalg.norm(u); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]])/max(th, 1e-12); R = (np.eye(3)+np.sin(th)*K+(1-np.cos(th))*K@K)@R; T = T+x[3:]
    d, _ = tree.query((M0-mc)@R.T+T); share = float((d < .1).mean()); tilt = float(np.degrees(np.arccos(R[2, 2])))
    if best is None or share > best[0]: best = (share, float(np.median(d)), yaw, R, T, tilt)
    print(f'  yaw {yaw}: {share:.3f} within 10 cm, median {np.median(d):.3f} m, tilt {tilt:.2f}°')
share, med, yaw, R, T, tilt = best; b = T-R@mc; print(f'{a.mesh}: {share:.3f} within 10 cm, median {med:.3f} m')
if a.write:
    J = json.load(open('tools/cast/registration-2005.json')); J['meshes'][a.mesh] = {'placed': share > .4, 'method': f'place_mesh.py round scene {a.at}', 'tilt_vs_cloud_deg': round(tilt, 2), 'within_10cm': round(share, 3), 'median_distance_m': round(med, 3),
        'affine_from_2009_scene_ENU': {'A': [[round(float(x), 7) for x in r_] for r_ in R], 'b': [round(float(x), 4) for x in b], 'note': 'ENU_cloud = A . ENU_2009 + b, where ENU_2009 = (x, -z, y) of register.apply(registration.json[name], v)'}}
    json.dump(J, open('tools/cast/registration-2005.json', 'w'), indent=1); print('written')

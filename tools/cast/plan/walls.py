# Terrace walls traced from the scan where it sees little but their faces (the farm terraces from across the city: the
# treads lie in shadow). Vertical-face cells are linked along their own bearing, across gaps, where their heads agree;
# each chain becomes a polyline with the heights of its foot (the tread below) and head (the tread above).
#   python3 tools/cast/plan/walls.py <s> x0,z0,x1,z1 out.json [--draw out.png --px 12] [--gap 4] [--least 5] [--run 3]
import json, sys, numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
S, box, dst = sys.argv[1:4]; arg = lambda k, d=None: sys.argv[sys.argv.index(k)+1] if k in sys.argv else d
GAP, LEAST, RUN = float(arg('--gap', 4)), float(arg('--least', 5)), int(arg('--run', 3)); R = .2; g = np.load(f'{S}/grid.npz')
x0, z0, x1, z1 = map(float, box.split(',')); sl = np.s_[round((z0+200)/R):round((z1+200)/R), round((x0+190)/R):round((x1+190)/R)]
run, foot, top = (g[k][sl].astype(float) for k in ('run', 'foot', 'top')); J, I = np.nonzero(run >= RUN); P = np.stack([x0+(I+.5)*R, z0+(J+.5)*R], 1); f, t = foot[J, I], top[J, I]; mid = (f+t)/2
T = cKDTree(P); n = len(P); print(n, 'face cells')
# each cell's bearing: the direction, of 36, along which most cells of its own height lie
pairs = T.query_pairs(3.2, output_type='ndarray'); a, b = np.r_[pairs[:, 0], pairs[:, 1]], np.r_[pairs[:, 1], pairs[:, 0]]; d = P[b]-P[a]; l = np.hypot(*d.T); ok = np.abs(mid[a]-mid[b]) < .5+.12*l; a, b, d, l = a[ok], b[ok], d[ok], l[ok]
A = np.arange(0, np.pi, np.pi/36); sc = np.zeros((n, 36))
for k, th in enumerate(A): m = np.abs(-np.sin(th)*d[:, 0]+np.cos(th)*d[:, 1]) < .16; sc[:, k] = np.bincount(a[m], minlength=n)
th = A[sc.argmax(1)]; str_ = sc.max(1)/np.maximum(1, np.bincount(a, minlength=n)); good = (sc.max(1) >= 4) & (str_ > .45)
pairs = T.query_pairs(GAP, output_type='ndarray'); a, b = pairs.T; d = P[b]-P[a]; l = np.hypot(*d.T); off = lambda i: np.abs(-np.sin(th[i])*d[:, 0]+np.cos(th[i])*d[:, 1])
ok = good[a] & good[b] & (np.maximum(off(a), off(b)) < .17+.05*l) & (np.abs(t[a]-t[b]) < .45+.08*l) & (np.abs(np.sin(th[a]-th[b])) < .3); a, b = a[ok], b[ok]
_, lab = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(n, n)), directed=False)
def thin(Q, e):
    if len(Q) < 3: return Q
    p, q = Q[0], Q[-1]; L = np.hypot(*(q-p)); v = np.abs((Q-p)@np.array([-(q-p)[1], (q-p)[0]]))/max(L, 1e-9); k = v.argmax()
    return np.vstack([thin(Q[:k+1], e)[:-1], thin(Q[k:], e)]) if v[k] > e else np.array([p, q])
W = []
for k in np.unique(lab[good]):
    m = np.nonzero((lab == k) & good)[0]
    if len(m) < 8: continue
    # ordered along the chain: a curve's own length, from the far end of its longest shortest path
    c = P[m]; u = np.linalg.svd(c-c.mean(0), full_matrices=False)[2][0]; s = (c-c.mean(0))@u
    if np.ptp(s) < LEAST: continue
    b_ = (s-s.min())//1.6; C = np.array([np.median(c[b_ == q], 0) for q in np.unique(b_)]); e = [c[s.argmin()], c[s.argmax()]]; Q = thin(np.vstack([e[0], C[1:-1], e[1]]), .3)
    if Q[0][0] > Q[-1][0]: Q = Q[::-1]
    # heights at intervals of about 8 m along it: head a high quantile, foot a low one (faces are seen in part)
    s = (c-Q[0])@((Q[-1]-Q[0])/np.hypot(*(Q[-1]-Q[0]))); L = s.max(); H = []
    for q in range(max(1, round(L/8))): w = m[(s >= q*L/max(1, round(L/8))) & (s <= (q+1)*L/max(1, round(L/8)))]; H += [[*P[w].mean(0).round(1).tolist(), round(float(np.percentile(f[w], 20)), 2), round(float(np.percentile(t[w], 80)), 2)]] if len(w) > 2 else []
    if H: W.append(dict(points=Q.round(2).tolist(), heights=H, cells=len(m), length=round(float(L), 1)))
W.sort(key=lambda w: np.mean([h[3] for h in w['heights']])); json.dump(W, open(dst, 'w')); print(len(W), 'walls', round(sum(w['length'] for w in W)), 'm')
if arg('--draw'):
    px = float(arg('--px', 12)); im = np.full(run.shape+(3,), 16, np.uint8); im[np.isfinite(g['lo'][sl])] = 60; im[run >= RUN] = (150, 90, 40); im = Image.fromarray(im).resize((round((x1-x0)*px), round((z1-z0)*px)), Image.NEAREST); D = ImageDraw.Draw(im); q = lambda p: ((p[0]-x0)*px, (p[1]-z0)*px)
    for X in range(int(-(-x0//10)*10), int(x1), 10): D.line([q((X, z0)), q((X, z1))], fill=(50, 50, 60)); D.text((q((X, z0))[0]+2, 2), str(X), fill=(255, 255, 255))
    for Z in range(int(-(-z0//10)*10), int(z1), 10): D.line([q((x0, Z)), q((x1, Z))], fill=(50, 50, 60)); D.text((2, q((x0, Z))[1]+2), str(Z), fill=(255, 255, 255))
    for k, w in enumerate(W):
        D.line([q(p) for p in w['points']], fill=[(0, 230, 255), (255, 110, 255), (120, 255, 120)][k % 3], width=2); h = w['heights'][len(w['heights'])//2]; D.text((q(h)[0], q(h)[1]-12), f"{k}: {h[2]-2400:.1f}/{h[3]-2400:.1f}", fill=(255, 255, 255))
    im.save(arg('--draw'))

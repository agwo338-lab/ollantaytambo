# A carved stone as flat facets: vertices and faces drawn by hand on a plan of its CAST 2009 mesh, the vertices then fitted to the mesh.
# Reads and writes `facets` in data/sites/machu-picchu/monuments/<id>.json: { v: [[x, z, y], …], faces: [[i, j, k, …], …] }, faces anticlockwise from outside.
#   python3 tools/cast/plan/facets.py intihuatana Intiwatana
import json, re, sys
import numpy as np
from scipy.optimize import least_squares
sys.path.insert(0, 'tools/cast/plan')
from ortho import scene_mesh
name, mesh = sys.argv[1:3]; path = f'data/sites/machu-picchu/monuments/{name}.json'; M = json.load(open(path)); S = M['facets']
V, F, _ = scene_mesh(mesh); C = V[F].mean(1)
P = np.array(S.get('drawn', S['v']), float)[:, [0, 2, 1]]; T = np.array([(f[0], f[i], f[i+1]) for f in S['faces'] for i in range(1, len(f)-1)])
C = C[np.all((C > P.min(0)-.05) & (C < P.max(0)+.05), 1)]; C = C[np.random.default_rng(1).choice(len(C), min(len(C), 4000), replace=False)]
def near(P):
    """Each point's distance to the nearest facet, signed, and which."""
    best = np.full(len(C), 9.); sg = np.zeros(len(C))
    for a, b, c in P[T]:
        n = np.cross(b-a, c-a); l = np.linalg.norm(n)
        if l < 1e-9: continue
        n /= l; h = (C-a)@n; Q = C-h[:, None]*n; out = np.zeros(len(C))
        for p, q in ((a, b), (b, c), (c, a)): e = np.cross(n, q-p); e /= np.linalg.norm(e)+1e-12; out = np.maximum(out, -(Q-p)@e)
        d = np.hypot(h, out); m = d < best; best[m] = d[m]; sg[m] = np.copysign(d, h)[m]
    return best, sg
P0 = P.copy(); f = lambda v: np.concatenate([np.clip(near(v.reshape(-1, 3))[0], 0, .12), .15*(v-P0.ravel())])
print('before', np.percentile(near(P)[0], [50, 90]).round(3)); r = least_squares(f, P.ravel(), loss='soft_l1', f_scale=.02, diff_step=1e-4, max_nfev=14); P = r.x.reshape(-1, 3)
d = near(P)[0]; print('after', np.percentile(d, [50, 90, 97]).round(3), 'moved', np.abs(P-P0).max(0).round(2))
S['v'] = P[:, [0, 2, 1]].round(3).tolist(); s = json.dumps(M, indent=1, ensure_ascii=False)
for _ in range(2): s = re.sub(r'\[\s*((?:-?[\d.]+|\[[^\[\]\n]*\])(?:,\s*(?:-?[\d.]+|\[[^\[\]\n]*\]))*)\s*\]', lambda m: '['+re.sub(r',\s*', ', ', m[1])+']', s)
open(path, 'w').write(s+'\n')

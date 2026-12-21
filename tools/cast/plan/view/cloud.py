# The cloud over a box, thinned to at most 9 million points, for the side-by-side views.
#   python3 tools/cast/plan/view/cloud.py <s> x0,z0,x1,z1
import numpy as np, os, sys
S = sys.argv[1]; x0, z0, x1, z1 = map(float, sys.argv[2].split(',')); os.makedirs(f'{S}/web', exist_ok=True); C = []
for k in range(48):
    p = np.load(f'{S}/cloud/{k}.npy', mmap_mode='r'); m = (p[:, 0] > x0) & (p[:, 0] < x1) & (-p[:, 1] > z0) & (-p[:, 1] < z1); C.append(np.asarray(p[m]))
C = np.vstack(C); C = C[np.random.default_rng(0).permutation(len(C))[:9_000_000]]; a, b = np.percentile(C[:, 3], (2, 98)); print(len(C), 'points')
np.c_[C[:, 0], C[:, 2], -C[:, 1], np.clip((C[:, 3]-a)/(b-a), 0, 1)].astype('<f4').tofile(f'{S}/web/cloud.f32')

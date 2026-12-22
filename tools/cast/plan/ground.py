# Coarse ground beyond OpenStreetMap's outline, for the hillside round the planned areas: the scan reaches past the
# outline the 0.5 m grid (levels/cast-ground.png) stops at, but thinly. In the boxes below, the low side of the points
# in each 3 m cell, readings that stand off their neighbours (bushes) left out, single holes filled; and readings
# set by hand where a plan's sketch gives `slopes` ([[x, z, y], …], y above sea level: inferred). Only heights are kept.
#   python3 tools/cast/plan/ground.py <s>     (after fit.py; writes data/sites/machu-picchu/levels/ground-beyond.json)
import glob, json, sys
import numpy as np
D = 'data/sites/machu-picchu/'; R = 3; BOX = (24, 204, 204, 432) # the Guardhouse's shoulder and the ridge behind it
g = np.load(sys.argv[1]+'/grid.npz'); lo = g['lo']; X0, Z0, r = -190, -200, .2; n = round(R/r)
x0, z0, x1, z1 = BOX; W, H = (x1-x0)//R, (z1-z0)//R; Y = np.full((H, W), np.nan)
for j in range(H):
    for i in range(W):
        a, b = round((z0+j*R-Z0)/r), round((x0+i*R-X0)/r); q = lo[a:a+n, b:b+n]; q = q[np.isfinite(q)]
        if len(q) > 4: Y[j, i] = np.percentile(q, 25)
def around(Y, j, i):
    # what the cells round it (5 x 5) say of this cell: a plane through them
    J, I = np.mgrid[max(0, j-2):min(H, j+3), max(0, i-2):min(W, i+3)]; y = Y[J, I]; k = np.isfinite(y) & ~((J == j) & (I == i))
    if k.sum() < 5: return np.nan, 0
    A = np.c_[J[k]-j, I[k]-i, np.ones(k.sum())]; return np.linalg.lstsq(A, y[k], rcond=None)[0][2], k.sum()
bad = [(j, i) for j in range(H) for i in range(W) if np.isfinite(Y[j, i]) and (lambda e: not np.isfinite(e[0]) or Y[j, i]-e[0] > 1.5)(around(Y, j, i))]
for j, i in bad: Y[j, i] = np.nan
F = Y.copy()
for j in range(H):
    for i in range(W):
        if not np.isfinite(Y[j, i]):
            y, k = around(Y, j, i)
            if k >= 8: F[j, i] = y
hand = [p for f in sorted(glob.glob(D+'plan/*.json')) for p in json.load(open(f)).get('slopes', [])]
json.dump(dict(note='Ground beyond the outline of levels/cast-ground.png, from the same scan (CAST 2005, CC BY-NC): cm above base at the middle of each cell, row by row from the north, null where unseen; points: readings set by hand (x, z, y). Made by tools/cast/plan/ground.py.',
    x0=x0, z0=z0, res=R, width=W, height=H, base=2300, cm=[None if not np.isfinite(v) else round((float(v)-2300)*100) for v in F.ravel()], points=hand), open(D+'levels/ground-beyond.json', 'w'), separators=(',', ':'))
print(f'{np.isfinite(Y).sum()} cells seen, {len(bad)} left out, {np.isfinite(F).sum()-np.isfinite(Y).sum()} filled, {len(hand)} points by hand')

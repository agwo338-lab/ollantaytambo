# The rock a monument stands on and round, read off its CAST 2009 mesh into data/sites/machu-picchu/monuments/<id>.json:
# `skirts`, the rock's face under a wall's outer face (how far it stands out from the wall's line, by u along the face and by height), and
# `mounds`, rock standing inside, as a grid of heights. Coarse derived numbers, like a plan's rocks. Run once per monument:
#   python3 tools/cast/plan/skirt.py torreon Temple_Sun
import json, re, sys
import numpy as np
from scipy import ndimage as ni
sys.path.insert(0, 'tools/cast/plan')
from ortho import scene_mesh
name, mesh = sys.argv[1:3]; path = f'data/sites/machu-picchu/monuments/{name}.json'; M = json.load(open(path))
V, F, _ = scene_mesh(mesh); C = V[F].mean(1); a, b, c = (V[F[:, i]] for i in range(3)); N = np.cross(b-a, c-a); N /= np.linalg.norm(N, axis=1)[:, None]+1e-12

def unroll(P, pts):
    """u along the polyline and distance out of it (to the right walking along it) of each point."""
    best = np.full(len(P), 1e9); u = np.zeros(len(P)); o = np.zeros(len(P)); L = 0
    for i, (p, q) in enumerate(zip(pts[:-1], pts[1:])):
        d = q-p; l = np.hypot(*d); d = d/l; w = P-p; t = w@d; e = w@np.array([-d[1], d[0]])
        tc = np.clip(t, 0 if i else -1, l if i < len(pts)-2 else l+1); r = np.hypot(e, t-tc); m = r < best; best[m] = r[m]; u[m] = L+tc[m]; o[m] = np.copysign(r, e)[m]; L += l
    return u, o, L

def fill(A, dy):
    """Holes: between seen places the nearest along the row, below the last seen place a bank falling away at 1 in 3."""
    B = A.copy(); i = ni.distance_transform_edt(np.isnan(A), return_distances=False, return_indices=True, sampling=(1, 3)); G = A[tuple(i)]
    for j in range(len(A)-2, -1, -1): m = np.isnan(A[j]); B[j+1:j+2][np.isnan(B[j+1:j+2])] = G[j+1][np.isnan(B[j+1])]; B[j, m] = B[j+1, m]+dy/3
    return np.where(np.isnan(B), G, B)

def inside(P, x, z):
    r = False
    for (ax, az), (bx, bz) in zip(P, np.roll(P, -1, 0)):
        if (az > z) != (bz > z) and x < ax+(z-az)/(bz-az)*(bx-ax): r = not r
    return r

def fill2(A): return A[tuple(ni.distance_transform_edt(np.isnan(A), return_distances=False, return_indices=True))]

def skirt(S):
    ch = M['chains'][S['chain']]; P = np.array(ch['points'], float); k = ch.get('corners', []); cut = [0, *k, len(P)-1]; r = int(S['face'][3:]); pts = P[cut[r]:cut[r+1]+1]
    u, o, L = unroll(C[:, [0, 2]], pts); us = np.arange(S['u'][0], S['u'][1]+1e-6, S['u'][2]); ys = np.arange(S['y'][0], S['y'][1]+1e-6, S['y'][2]); A = np.full((len(ys), len(us)), np.nan)
    ok = (o > -.6) & (o < 1.5)
    for j, y in enumerate(ys):
        for i, x in enumerate(us):
            m = ok & (abs(u-x) < S['u'][2]*.6) & (abs(C[:, 1]-y) < S['y'][2]*.6)
            if m.sum() > 5: A[j, i] = np.median(o[m])
    print(S['face'], 'L', round(L, 2), 'seen', np.isfinite(A).mean().round(2)); print(np.round(A[::-1, ::2], 1))
    B = np.maximum(fill(A, S['y'][2]), S.get('least', .06)); g = S.get('smooth', 0)  # smoothed, but never behind what the scan sees by much
    if g:
        B = ni.gaussian_filter(B, g, mode='nearest')
        # What no scan line reached is drawn evenly, not as the streaks its nearest seen places would leave.
        away = np.clip(ni.distance_transform_edt(np.isnan(A), sampling=(S['y'][2], S['u'][2]))/.4, 0, 1)
        B = np.maximum(B*(1-away)+ni.gaussian_filter(B, (.3/S['y'][2], .5/S['u'][2]), mode='nearest')*away, S.get('least', .06))
    S['out'] = np.round(B, 2).tolist()

def mound(S):
    x0, z0, x1, z1 = S['box']; h = S['step']; xs = np.arange(x0, x1+1e-6, h); zs = np.arange(z0, z1+1e-6, h); A = np.full((len(zs), len(xs)), np.nan)
    m0 = (C[:, 1] < S['max']) & (abs(N[:, 1]) > .3)
    for j, z in enumerate(zs):
        for i, x in enumerate(xs):
            m = m0 & (abs(C[:, 0]-x) < h*.6) & (abs(C[:, 2]-z) < h*.6)
            if m.sum() > 3: A[j, i] = np.percentile(C[m, 1], 80)
    # Within the walls: `room` outlines their inner faces; a cell that caught the wall takes its nearest neighbour further in.
    R = np.array(S['room'], float); g = R.mean(0); core = g+(R-g)*(1-.3/np.linalg.norm(R-g, axis=1)[:, None]); wide = g+(R-g)*(1+.25/np.linalg.norm(R-g, axis=1)[:, None])
    for j, z in enumerate(zs):
        for i, x in enumerate(xs):
            if not inside(core, x, z): A[j, i] = np.nan
    B = fill2(A); keep = np.array([[inside(wide, x, z) for x in xs] for z in zs]); A = np.where(keep, np.where(B < S['floor']+.12, S['floor']-.2, B), np.nan)
    print('mound seen', np.isfinite(A).mean().round(2)); print(np.round(A-2439, 1)); S['h'] = [[None if np.isnan(v) else round(float(v), 2) for v in r] for r in A]

for S in M.get('skirts', []): skirt(S)
for S in M.get('mounds', []): mound(S)
s = json.dumps(M, indent=1, ensure_ascii=False); num = r'(?:-?[\d.]+|null|"[a-z0-9]+")'
for _ in range(3): s = re.sub(r'\[\s*((?:'+num+r'|\[[^\[\]\n]*\])(?:,\s*(?:'+num+r'|\[[^\[\]\n]*\]))*)\s*\]', lambda m: '['+re.sub(r',\s*', ', ', m[1])+']', s)
open(path, 'w').write(s+'\n')

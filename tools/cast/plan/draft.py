# A first sketch of terraced ground, drawn by the scan itself: every patch of level ground grows until it meets its
# neighbours, and where two meet a line runs. So every face closes. For terraces, not for houses or rubble; correct the
# result by hand (merge patches, name faces, add stairs), then fit it like any sketch.
#   python3 tools/cast/plan/draft.py <s> <ring.json> out.json [--draw out.png --px 20] [--least 3] [--step .18]
# ring.json: { "ring": [[x, z], …], "merge": [[[x, z], [x, z], …], …], "cut": [[[x, z], [x, z]], …] }: patches holding the
# points of one `merge` list become one face; a `cut` keeps two apart where the scan runs on between them.
import json, sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
S, src, dst = sys.argv[1:4]; arg = lambda k, d=None: sys.argv[sys.argv.index(k)+1] if k in sys.argv else d
R = .2; LEAST, STEP = float(arg('--least', 3)), float(arg('--step', .18)); g = np.load(f'{S}/grid.npz'); K = json.load(open(src)); ring = np.array([p[:2] for p in K['ring']], float)
x0, z0 = np.floor(ring.min(0))-2; x1, z1 = np.ceil(ring.max(0))+2; W, H = round((x1-x0)/R), round((z1-z0)/R); i0, j0 = round((x0+190)/R), round((z0+200)/R)
lo, run = (g[k][j0:j0+H, i0:i0+W] for k in ('lo', 'run'))
def raster(draw): im = Image.new('1', (W, H)); draw(ImageDraw.Draw(im)); return np.array(im)
px = lambda p: ((p[0]-x0)/R, (p[1]-z0)/R); cell = lambda p: (int((p[1]-z0)/R), int((p[0]-x0)/R))
inside = raster(lambda d: d.polygon([px(p) for p in ring], fill=1)); cut = raster(lambda d: [d.line([px(p) for p in c], fill=1, width=2) for c in K.get('cut', [])])
# pinholes take their nearest neighbour; a hole wider than 0.6 m stays unseen
seen = np.isfinite(lo); d, k = ni.distance_transform_edt(~seen, return_indices=True); h = np.where(d <= 1.5, lo[tuple(k)], np.nan); h = np.where(np.isfinite(h), ni.median_filter(np.where(np.isfinite(h), h, -1e3), 3), np.nan); h[h < 0] = np.nan
ok = np.isfinite(h) & (run < 5) & inside & ~cut
# joined where neighbouring cells differ by less than STEP
idx = np.arange(W*H).reshape(H, W); from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
E = []
for a, b in ((np.s_[:, :-1], np.s_[:, 1:]), (np.s_[:-1], np.s_[1:])): m = ok[a] & ok[b] & (np.abs(h[a]-h[b]) < STEP); E.append((idx[a][m], idx[b][m]))
r, c = (np.concatenate(q) for q in zip(*E)); _, lab = connected_components(coo_matrix((np.ones(len(r)), (r, c)), shape=(W*H, W*H)), directed=False); lab = lab.reshape(H, W); lab[~ok] = -1
u, inv, n = np.unique(lab, return_inverse=True, return_counts=True); keep = (n*R*R >= LEAST) & (u >= 0); new = np.zeros(len(u), int); new[keep] = np.arange(1, keep.sum()+1); lab = new[inv].reshape(H, W)
for pts in K.get('merge', []):
    ids = []
    for p in pts:
        j, i = cell(p); q = lab[max(0, j-3):j+4, max(0, i-3):i+4]; q = q[q > 0]; ids += [np.bincount(q).argmax()] if len(q) else []
    for k_ in ids[1:]: lab[lab == k_] = ids[0]
cost = ni.gaussian_gradient_magnitude(np.where(np.isfinite(h), h, np.nanmedian(h)), .7); cost = np.where(run >= 5, 5+run/10, np.minimum(cost, 4)); L = np.maximum(ni.watershed_ift((cost*20).clip(0, 255).astype(np.uint8), np.where(inside, lab, -1).astype(np.int32)), 0)
for k_ in np.unique(L)[1:]: # specks a patch leaves cut off go to what surrounds them
    q, m = ni.label(L == k_)
    if m > 1: s = ni.sum(np.ones_like(q), q, range(1, m+1)); L[(q > 0) & (q != 1+np.argmax(s))] = 0
L = np.where(inside, L[tuple(ni.distance_transform_edt(L == 0, return_distances=False, return_indices=True))], 0)
L = np.where(inside, ni.generic_filter(L, lambda v: np.bincount(v.astype(int)).argmax(), 5), 0)
# --- arcs between faces on the cells' corners
P = np.pad(L, 1); V = {}; key = {}
def edge(a, b, l, r):
    if l == r or 0 in (l, r): return
    for p, q in ((a, b), (b, a)): V.setdefault(p, []).append(q)
    key[frozenset((a, b))] = frozenset((l, r))
for j in range(H+1):
    for i in range(W+1): edge((i, j), (i+1, j), P[j, i+1], P[j+1, i+1]); edge((i, j), (i, j+1), P[j+1, i], P[j+1, i+1])
node = {p for p, q in V.items() if len(q) != 2 or key[frozenset((p, q[0]))] != key[frozenset((p, q[1]))]}; used = set(); arcs = []
def walk(p, q):
    a = [p, q]; used.add(frozenset((p, q)))
    while a[-1] not in node and a[-1] != a[0]:
        s = [t for t in V[a[-1]] if t != a[-2]][0]; used.add(frozenset((a[-1], s))); a.append(s)
    return np.array(a, float)*R+[x0, z0]
for p in [*node, *V]:
    for q in V[p]:
        if frozenset((p, q)) not in used: arcs.append(walk(p, q))
def thin(P, e=.3):
    if len(P) < 3: return P
    a, b = P[0], P[-1]; l = np.hypot(*(b-a)); d = np.hypot(*(P-a).T) if l < 1e-9 else np.abs((P-a)@np.array([-(b-a)[1], (b-a)[0]]))/l; k = d.argmax()
    return np.vstack([thin(P[:k+1], e)[:-1], thin(P[k:], e)]) if d[k] > e else np.array([a, b])
arcs = [thin(a) for a in arcs]
# junctions closer than 0.75 m are one: of the short arcs between them nothing stays
up = {}
def root(p):
    while up.get(p, p) != p: p = up[p]
    return p
tk = lambda p: tuple(np.round(p, 2))
ends_ = {tk(a[e]) for a in arcs for e in (0, -1)}; on = lambda p: min(np.abs((np.array(p)-q)@np.array([-(r-q)[1], (r-q)[0]]))/np.hypot(*(r-q)) for q, r in zip(ring, np.roll(ring, -1, 0)))
for a in arcs:
    if np.hypot(*(a[0]-a[-1])) < .75 and len(a) <= 3: p, q = root(tk(a[0])), root(tk(a[-1])); p, q = (p, q) if on(p) < on(q) else (q, p); up[q] = p
new_ = []; have = set()
for a in arcs:
    p, q = root(tk(a[0])), root(tk(a[-1])); b = np.vstack([p, a[1:-1], q])
    if p == q and len(b) < 5: continue
    b = thin(b); k_ = tuple(sorted((p, q)))+(len(b),)
    if len(b) == 2 and k_ in have: continue
    have.add(k_); new_.append(b)
arcs = new_
# arcs that run on straight through a junction are one wall
def bear(a, end):
    q = a if end else a[::-1]; s = np.cumsum(np.r_[0, np.hypot(*np.diff(q[::-1], axis=0).T)]); t = q[::-1]; w = t[min(len(t)-1, np.searchsorted(s, .8))]; v = q[-1]-w; return v/max(1e-9, np.hypot(*v))
while True:
    best = None; ends = {}
    for k_, a in enumerate(arcs):
        for e in (0, 1): ends.setdefault(tuple(a[-e].round(2)), []).append((k_, e))
    for at, q in ends.items():
        for m in range(len(q)):
            for n_ in range(m):
                if q[m][0] == q[n_][0]: continue
                s = -bear(arcs[q[m][0]], q[m][1])@bear(arcs[q[n_][0]], q[n_][1])
                if s > np.cos(np.radians(12)) and (best is None or s > best[0]): best = (s, q[m], q[n_])
    if not best: break
    (a, ea), (b, eb) = best[1:]; A = arcs[a] if ea else arcs[a][::-1]; B = arcs[b][::-1] if eb else arcs[b]; arcs = [q for k_, q in enumerate(arcs) if k_ not in (a, b)]+[thin(np.vstack([A, B[1:]]), .25)]
faces = []; dist = np.zeros_like(cost)
for k_ in np.unique(L)[1:]:
    m = L == k_; t = ni.distance_transform_edt(m); j, i = np.unravel_index(t.argmax(), t.shape); q = m & ok & (ni.distance_transform_edt(m) > 2); f = dict(name=f'f{k_:02d}', at=[round(float(x0+(i+.5)*R), 2), round(float(z0+(j+.5)*R), 2)], kind='tread'); a = m.sum()*R*R
    if q.sum() > 30:
        J, I = np.nonzero(q); M = np.c_[np.ones(len(J)), I*R, J*R]; c = np.linalg.lstsq(M, h[q], rcond=None)[0]; s = np.hypot(*c[1:]); med = float(np.median(h[q]))
        if s > .03: f['tilt'] = True
        print(f"{f['name']} {f['at']} {a:6.1f} m2  y {med:.2f}  slope {100*s:.0f} %  seen {100*q.sum()/m.sum():.0f} %")
    else: print(f"{f['name']} {f['at']} {a:6.1f} m2  hardly seen")
    faces.append(f)
out = dict(sector=K.get('sector', 'draft'), label=K.get('label', ''), source='cast2005', note=K.get('note', ''), ring=K['ring'], lines={f'l{k_:02d}': a.round(2).tolist() for k_, a in enumerate(sorted(arcs, key=lambda a: a[0][1]))}, faces=faces)
json.dump(out, open(dst, 'w'), ensure_ascii=False); print(len(arcs), 'lines', sum(len(a)-1 for a in arcs), 'segments', len(faces), 'faces')
if arg('--draw'):
    Q = int(arg('--px', 20)); sh = np.where(np.isfinite(h), 95, 25).astype('u1'); im = np.stack([sh]*3, -1); im[run >= 6] = (255, 150, 60); I = Image.fromarray(im).resize((int((x1-x0)*Q), int((z1-z0)*Q)), Image.NEAREST); D = ImageDraw.Draw(I); q = lambda p: ((p[0]-x0)*Q, (p[1]-z0)*Q)
    for k_, a in out['lines'].items():
        D.line([q(p) for p in a], fill=(0, 230, 255), width=2); D.text(q(a[len(a)//2]), k_, fill=(120, 255, 255))
        for p in a: x, y = q(p); D.ellipse([x-3, y-3, x+3, y+3], outline=(0, 230, 255))
    D.line([q(p) for p in [*ring, ring[0]]], fill=(255, 90, 255), width=2)
    for f in faces: D.text(q(f['at']), f['name'], fill=(255, 255, 0))
    I.save(arg('--draw'))

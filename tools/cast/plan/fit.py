# A sector's plan from its sketch: every sketched line moved onto the scanned faces, every level read inside its face.
#   python3 tools/cast/plan/fit.py <s> <sector> [--draw out.png [--px 20]]
# Reads tools/cast/plan/sketches/<sector>.json, writes data/sites/machu-picchu/plan/<sector>.json and prints what each
# line and level rests on. Rules: a segment takes the line through the vertical-face cells within 0.7 m of it and 25° of
# its bearing (total least squares, twice trimmed); segments with too few keep the sketch's line and say so. Corners are
# the fitted lines' intersections; a free end runs on or back to the line it points at (within 1.2 m).
import json, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
S, name = sys.argv[1], sys.argv[2]; arg = lambda k, d=None: sys.argv[sys.argv.index(k)+1] if k in sys.argv else d
R = .2; g = np.load(f'{S}/grid.npz'); lo, hi, run, top, foot = (g[k] for k in ('lo', 'hi', 'run', 'top', 'foot'))
K = json.load(open(f'tools/cast/plan/sketches/{name}.json'))
FJ, FI = np.nonzero(run >= 4); FX, FZ = -190+(FI+.5)*R, -200+(FJ+.5)*R; FW = np.minimum(run[FJ, FI], 25).astype(float)
def cells(a, b, r, ends=.3):
    u = b-a; l = np.hypot(*u); u = u/l; n = np.array([-u[1], u[0]]); lo_, hi_ = np.minimum(a, b)-r, np.maximum(a, b)+r
    m = np.nonzero((FX > lo_[0]) & (FX < hi_[0]) & (FZ > lo_[1]) & (FZ < hi_[1]))[0]; P = np.stack([FX[m], FZ[m]], 1)-a; t, o = P@u, P@n
    e = min(ends, l*.2); k = (t > e) & (t < l-e) & (np.abs(o) < r); return m[k], t[k], o[k], l
def fit(a, b, r=.7):
    """-> (point, unit direction, share of the length with a face, rms)"""
    p, q = a.copy(), b.copy(); out = None
    for rr in (r, .4, .25):
        m, t, o, l = cells(p, q, rr)
        if len(m) < 4: return out or (a, (b-a)/np.hypot(*(b-a)), 0., None)
        # the nearest strong face, not the mean of two: the offset histogram's best peak near the line
        if rr == r:
            h, ed = np.histogram(o, np.arange(-r, r+.05, .1), weights=FW[m]); c = (ed[:-1]+ed[1:])/2; h = np.convolve(h, [1, 2, 1], 'same')*np.exp(-(c/.5)**2)
            k = np.abs(o-c[h.argmax()]) < .3
            m, t, o = m[k], t[k], o[k]
            if len(m) < 4: return a, (b-a)/np.hypot(*(b-a)), 0., None
        P = np.stack([FX[m], FZ[m]], 1); w = FW[m]; c0 = np.average(P, axis=0, weights=w); D = P-c0
        cov = (D*w[:, None]).T@D; ev, V = np.linalg.eigh(cov); u = V[:, 1]; u = u*np.sign(u@(b-a))
        share = len(np.unique((t/.4).astype(int)))/max(1, (l/.4))
        if u@(b-a)/np.hypot(*(b-a)) < np.cos(np.radians(25 if l < 3 else 12)) or share < .2: return out or (a, (b-a)/np.hypot(*(b-a)), 0., None)
        n = np.array([-u[1], u[0]]); rms = float(np.sqrt(np.average((D@n)**2, weights=w)))
        p, q = c0+u*((a-c0)@u), c0+u*((b-c0)@u); out = (c0, u, min(1., share), rms)
    return out
def meet(l1, l2):
    M = np.array([l1[1], -l2[1]]).T
    return None if abs(np.linalg.det(M)) < .3 else l1[0]+l1[1]*np.linalg.solve(M, l2[0]-l1[0])[0]
def polyline(pts, closed=False):
    P = [np.array(p[:2], float) for p in pts]; seam = [p[2:3] in (['seam'], ['open']) for p in pts]; pin = [p[2:3] == ['pin'] for p in pts]; n = len(P); ns = n if closed else n-1; L = []
    for i in range(ns):
        a, b = P[i], P[(i+1) % n]
        L.append((a, (b-a)/np.hypot(*(b-a)), None, None) if seam[i] else fit(a, b))
    out = []
    for i in range(n):
        A = L[i-1] if i or closed else None; B = L[i] if i < ns else None; p = P[i]
        if A is not None and B is not None:
            q = meet(A, B)
            if A[2] is None and B[2] is not None: q = B[0]+B[1]*((p-B[0])@B[1])
            elif B[2] is None and A[2] is not None: q = A[0]+A[1]*((p-A[0])@A[1])
            elif A[2] is None and B[2] is None: q = p
            elif q is None or np.hypot(*(q-p)) > 1.5: q = ((A[0]+A[1]*((p-A[0])@A[1]))+(B[0]+B[1]*((p-B[0])@B[1])))/2
        else: l = A if B is None else B; q = p if l[2] is None else l[0]+l[1]*((p-l[0])@l[1])
        out.append(p if pin[i] else q)
    return out, [None if l[2] is None else round(l[2], 2) for l in L]
ring, rs = polyline(K['ring'], True); lines = {}
for k, v in K['lines'].items():
    if v[0][:2] == v[-1][:2]: p, sh = polyline(v[:-1], True); lines[k] = (p+[p[0].copy()], sh) # an outline
    else: lines[k] = polyline(v)
# free ends onto the line they point at, the ring first; an end on another's vertex takes it
def segs(skip):
    yield from ((ring[i], ring[(i+1) % len(ring)]) for i in range(len(ring)))
    for k, (p, _) in lines.items():
        if k != skip: yield from zip(p[:-1], p[1:])
for it in range(2):
    for k, (p, _) in lines.items():
        if K['lines'][k][0][:2] == K['lines'][k][-1][:2]: continue
        for e, i in ((0, 1), (-1, -2)):
            d = p[e]-p[i]; d = d/np.hypot(*d); best = None
            for a, b in segs(k):
                v = b-a; l = np.hypot(*v); v = v/l
                for c in (a, b):
                    if np.hypot(*(p[e]-c)) < (.45 if it == 0 else .02) and (best is None or best[0] > 0): best = (0, c)
                if best and best[0] == 0: continue
                M = np.array([d, -v]).T
                if abs(np.linalg.det(M)) < .25: continue
                t, s = np.linalg.solve(M, a-p[e])
                if abs(t) < 1.3 and -.05 < s < l+.05 and (best is None or abs(t) < best[0]): best = (abs(t)+1e-9, p[e]+d*t)
            if best: p[e] = best[1].copy()
            elif it: print(f'  loose end: {k} at {p[e].round(1).tolist()}')
# --- faces: flood over the 0.2 m cells, the lines as barriers; levels from the ground clear of them
allp = np.array(ring); x0, z0 = np.floor(allp.min(0))-3; x1, z1 = np.ceil(allp.max(0))+3; Q = 4; W, H = int((x1-x0)/R), int((z1-z0)/R)
im = Image.new('L', (W*Q, H*Q), 0); D = ImageDraw.Draw(im); px = lambda p: ((p[0]-x0)/R*Q, (p[1]-z0)/R*Q)
D.polygon([px(p) for p in ring], fill=128)
for a, b in segs(None): D.line([px(a), px(b)], fill=255, width=2)
from scipy import ndimage as ni
A = np.array(im); lab, n = ni.label(A == 128); area = ni.sum(np.ones_like(lab), lab, np.arange(n+1))*(R/Q)**2
i0, j0 = round((x0+190)/R), round((z0+200)/R); G = lo[j0:j0+H, i0:i0+W]; RN = run[j0:j0+H, i0:i0+W]
narrow = ni.distance_transform_edt(A != 255)[Q//2::Q, Q//2::Q]*R/Q; clear = narrow > .5; near = ni.binary_dilation(RN >= 4, iterations=2)
labc = lab[Q//2::Q, Q//2::Q]; X, Z = np.meshgrid(x0+(np.arange(W)+.5)*R, z0+(np.arange(H)+.5)*R); F = []; got = {}
stair = np.zeros_like(clear)
# A stair given along a fitted line's segment: straight, `offset` to the line's `against`-less side (the stair stands on the side the wall faces).
for st in K.get('stairs', []):
    if 'along' not in st: continue
    k, i = st['along']; p = lines[k][0]; a, b = np.array(p[i], float), np.array(p[i+1], float); u = (b-a)/np.linalg.norm(b-a); w = np.array([-u[1], u[0]])*st['offset']
    st['points'] = [[round(float(v), 3) for v in a+u*t+w] for t in (st['to'], st['from'])]
for st in K.get('stairs', []):
    q = Image.new('1', (W, H)); d = ImageDraw.Draw(q); c = [((p[0]-x0)/R, (p[1]-z0)/R) for p in st['points']]; d.line(c, fill=1, width=int((st['width']+1.2)/R)); stair |= np.array(q)
house = np.zeros_like(clear)
def level_along(al, tilt, x, z):
    # (Between the heads of two walls the tread slopes from the one to the other; the same rule as plan.mjs, alongAt.)
    W = Y = 0; D_ = 9e9
    for l in al:
        best = (9e9, 0)
        for a_, b_ in zip(l[:-1], l[1:]):
            v = (b_[0]-a_[0], b_[1]-a_[1]); t = min(1, max(0, ((x-a_[0])*v[0]+(z-a_[1])*v[1])/max(1e-9, v[0]**2+v[1]**2))); d = np.hypot(x-a_[0]-v[0]*t, z-a_[1]-v[1]*t)
            if d < best[0]: best = (d, a_[2]+(b_[2]-a_[2])*t)
        w = 1/(best[0]+.3)**3; W += w; Y += w*best[1]; D_ = min(D_, best[0])
    return Y/W+tilt*D_
ROUGH = {}
for f in K['faces']:
    x, z = f['at']; k = lab[int((z-z0)/R*Q), int((x-x0)/R*Q)]
    if not k: print(f"  face {f['name']}: its point lies on a line or outside"); continue
    if k in got: print(f"  face {f['name']}: the same face as {got[k]}"); continue
    got[k] = f['name']; m = (labc == k) & clear & ~near & ~stair & np.isfinite(G); h = G[m]; o = dict(name=f['name'], kind=f['kind'], at=f['at'], area=round(float(area[k]), 1))
    o.update({q: f[q] for q in ('label', 'ground') if q in f})
    if 'y' in f: o['y'] = f['y']; o['evidence'] = 'inferred'
    if len(h) < 20 and not {'y', 'slope', 'along'} & {*f}: m = (labc == k) & (narrow > .3) & ~stair & np.isfinite(G); h = G[m] # a narrow tread: closer to its edges
    if len(h) >= 20 and 'along' not in f:
        # the ground, not the plants and rubble on it: the densest 0.5 m, then its median (or plane)
        hs = np.sort(h); c = np.searchsorted(hs, hs+.5)-np.arange(len(hs)); s = hs[c.argmax()]; ok = (h >= s-.6)&(h <= s+1.1) if f.get('tilt') else (h >= s)&(h <= s+.5)
        xs, zs, hh = X[m][ok], Z[m][ok], h[ok]
        if f.get('tilt'):
            for _ in range(4):
                M = np.stack([np.ones_like(xs), xs-xs.mean(), zs-zs.mean()], 1); c3, *_ = np.linalg.lstsq(M, hh, rcond=None); r = hh-M@c3; q = np.abs(r) < max(.12, 2*np.median(np.abs(r)))
                cx, cz = xs.mean(), zs.mean(); xs, zs, hh = xs[q], zs[q], hh[q]
            o.update(plane=dict(x=round(float(cx), 2), z=round(float(cz), 2), y=round(float(c3[0]), 3), gx=round(float(c3[1]), 5), gz=round(float(c3[2]), 5))); y = float(c3[0])
        else: y = float(np.median(hh))
        if 'y' not in f: o['y'] = round(y, 2); o['evidence'] = 'measured'
        o.update(seen=round(len(h)*R*R, 1), p10=round(float(np.percentile(hh, 10)), 2), p90=round(float(np.percentile(hh, 90)), 2))
    elif not {'y', 'slope', 'along'} & {*f}: print(f"  face {f['name']}: the scan sees no ground in it; give it a \"y\" in the sketch"); o['y'] = None
    if 'along' in f: # a terrace: the heads of the walls that hold it (terraces.py), moved to the ground the scan sees on it
        q = np.array([v for l in f['along'] for v in l]); o.pop('plane', None); al = f['along']; t_ = f.get('tilt', 0); m2 = (labc == k) & (narrow > .4) & ~near & ~stair & np.isfinite(G); h2 = G[m2]
        if len(h2) >= 40:
            e = [level_along(al, t_, a_, b_) for a_, b_ in zip(X[m2], Z[m2])]; r = np.sort(h2-e); c = np.searchsorted(r, r+.4)-np.arange(len(r)); s_ = c.argmax(); by = float(np.median(r[(r >= r[s_]) & (r <= r[s_]+.4)])); o['off'] = round(by, 2)
            if c.max()/len(r) > .5 and abs(by) < 1.2: al = [[[x_, z_, round(y_+by, 2)] for x_, z_, y_ in l] for l in al]; q = np.array([v for l in al for v in l]); o['seen'] = round(len(h2)*R*R, 1)
            else: print(f"  {f['name']}: the ground seen ({len(h2)*R*R:.0f} m2) lies {by:+.2f} m from its walls' heads ({100*c.max()/len(r):.0f} % within 0.4 m)")
        o.update(along=al, tilt=t_, y=round(float(np.median(q[:, 2])), 2), evidence=f.get('evidence', 'measured'))
    if f.get('rough'): # a slope strewn with boulders (rough.py): the ground between them, a smooth surface on a 1 m grid
        from rough import surfaces
        ins = labc == k; gr, sf = surfaces(np.where(ins & (narrow > .3) & ~stair, G, np.nan)); kn = np.array(f.get('known', []), float).reshape(-1, 3)
        for kx, kz, ky in kn: # a level read off the borders where the scan is in shadow
            d = np.hypot(X-kx, Z-kz); w = np.exp(-(d/4)**2)*ins*(ni.distance_transform_edt(~(ins & np.isfinite(G)))*R > 1); gr = gr+w*(ky-gr[int((kz-z0)/R), int((kx-x0)/R)])
        jj, ii = np.nonzero(ins); st_ = 1.; a0, b0 = np.floor(x0+ii.min()*R)-1, np.floor(z0+jj.min()*R)-1; ni_, nj_ = int(np.ceil(x0+ii.max()*R-a0))+2, int(np.ceil(z0+jj.max()*R-b0))+2
        at_ = lambda A_, x, z: float(A_[min(A_.shape[0]-1, max(0, int((z-z0)/R))), min(A_.shape[1]-1, max(0, int((x-x0)/R)))])
        o.pop('plane', None); o.update(rough=dict(box=[float(a0), float(b0)], step=st_, h=[[round(at_(gr, a0+i*st_, b0+j*st_), 2) for i in range(ni_)] for j in range(nj_)]), y=round(float(np.median(gr[ins])), 2), evidence='measured'); ROUGH[f['name']] = (gr, sf, ins)
    if 'slope' in f: # two points read off the sheets, the ground sloping straight from one to the other
        (ax, az, ay), (bx, bz, by) = f['slope']; L2 = (bx-ax)**2+(bz-az)**2; k2 = (by-ay)/L2
        o.update(plane=dict(x=round((ax+bx)/2, 2), z=round((az+bz)/2, 2), y=round((ay+by)/2, 3), gx=round(k2*(bx-ax), 5), gz=round(k2*(bz-az), 5)), y=round((ay+by)/2, 2), evidence='measured')
    F.append(o); print(f"  {f['name']:22s} {area[k]:7.1f} m2  y {o['y']}  seen {o.get('seen', 0):6.1f} m2  {o.get('p10', '')}..{o.get('p90', '')}  {('tilt %.1f %%' % (100*np.hypot(o['plane']['gx'], o['plane']['gz']))) if 'plane' in o else ''}")
for k in range(1, n+1):
    if area[k] > .3 and k not in got: j, i = np.argwhere(lab == k).mean(0); print(f'  no level for a face of {area[k]:.1f} m2 round {x0+i*R/Q:.1f}, {z0+j*R/Q:.1f}')
def side(a, b):
    """foot and top of the scanned face along ab"""
    m, t, o, l = cells(a, b, .35); 
    if len(m) < 3: return None, None
    return round(float(np.median(foot[FJ[m], FI[m]])), 2), round(float(np.median(top[FJ[m], FI[m]])), 2)
def pack(p, share, closed=False):
    n = len(p) if closed else len(p)-1
    return dict(points=[[round(float(v), 3) for v in q] for q in p], seen=share, faces=[side(p[i], p[(i+1) % len(p)]) if share[i] else None for i in range(n)])
out = dict(sector=name, label=K['label'], source=K['source'], ring=pack(ring, rs, True), lines={k: {**pack(*v), **({'batter': (K['batter'][k]+[None]*len(v[0]))[:len(v[0])-1]} if k in K.get('batter', {}) else {})} for k, v in lines.items()}, levels=F)
out.update({q: K[q] for q in ('evidence', 'basis') if q in K}) # an area the scan does not see
if K.get('flank'): out['flank'] = K['flank']
if K.get('slopes'): out['slopes'] = K['slopes'] # the hillside beyond the ring where the scan does not see it (ground.py)
if K.get('plants'): out['plants'] = K['plants'] # outlines where the scan's ground grid (levels/cast-ground.png) stands on bushes
for k, (p, s) in [('ring', (ring+[ring[0]], rs)), *lines.items()]:
    sk = K['ring'] if k == 'ring' else K['lines'][k]
    if any(q[2:3] == ['open'] for q in sk): (out['ring'] if k == 'ring' else out['lines'][k])['open'] = [i for i, q in enumerate(sk) if q[2:3] == ['open']]
    mv = max(np.hypot(*(np.array(a[:2])-b)) for a, b in zip(sk, p)); weak = [i for i, q in enumerate(s) if q == 0]
    print(f'  {k:14s} seen {" ".join("--" if q is None else "%2d%%" % (100*q) for q in s)}  moved up to {mv:.2f} m' + (f'  NOT ON A FACE: segments {weak}' if weak else ''))
out.update(houses=[], free=[], stairs=[])
exec(open('tools/cast/plan/fit_houses.py').read()) if K.get('houses') or K.get('free') or K.get('stairs') or K.get('rocks') or K.get('boulders') else None
out['frame'] = "scene metres: x east, z south of the site's origin (src/shared/config.js), y above sea level"
import os; os.makedirs('data/sites/machu-picchu/plan', exist_ok=True)
import re
s_ = json.dumps(out, indent=1, ensure_ascii=False); num = r'(?:-?[\d.]+|null)'
s_ = re.sub(r'\[\s*('+num+r'(?:,\s*'+num+r')*)\s*\]', lambda m: '['+re.sub(r',\s*', ', ', m[1])+']', s_)
open(f'data/sites/machu-picchu/plan/{name}.json', 'w').write(s_+'\n')
if arg('--draw'):
    P_ = int(arg('--px', 20)); I = Image.new('RGB', (int((x1-x0)*P_), int((z1-z0)*P_)))
    s = np.where(np.isfinite(G), 90, 25).astype(np.uint8); b = np.stack([s]*3, -1); b[RN >= 6] = (255, 150, 60); I.paste(Image.fromarray(b).resize(I.size, Image.NEAREST)); d = ImageDraw.Draw(I); q = lambda p: ((p[0]-x0)*P_, (p[1]-z0)*P_)
    for a, c in segs(None): d.line([q(a), q(c)], fill=(0, 230, 255), width=2)
    for i, a in enumerate(ring): d.line([q(a), q(ring[(i+1) % len(ring)])], fill=(255, 90, 255), width=2)
    for h in out.get('houses', []): d.polygon([q(c) for c in h['ring']], outline=(120, 255, 120))
    for w in out.get('free', []): d.line([q(c) for c in w['points']], fill=(255, 255, 80), width=2)
    for f in F: d.text(q(f['at']), f"{f['name']} {f['y'] and round(f['y']-2400, 1)}", fill=(255, 255, 255))
    I.save(arg('--draw'))

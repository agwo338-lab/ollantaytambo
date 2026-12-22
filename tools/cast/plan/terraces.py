# A sketch of terraced ground from traced walls (walls.py) and a short list of what no tracer can know: the ring, the
# lines across the terraces, which traces are one wall, which are none. Every row runs on to the line its end points
# at; every face the lines close gets the level of the wall that holds it (that wall's head), sloping along with it.
#   python3 tools/cast/plan/terraces.py <s> spec.json walls.json tools/cast/plan/sketches/<area>.json [--draw out.png --px 12]
# spec.json: the sketch's own keys (sector, label, source, note, ring, lines, houses, stairs, free, faces: those given by
#   hand, matched by their point) and
#   rows: { name: [part, …] }, a part a trace's index or a list of points; a row joins its parts in order. "all": true
#         takes every other trace over 5 m inside the ring as a row of its own; `drop`: traces that are no row
#   heads: { row: y } or { row: [[x, z, y], …] } where the scan sees no head; `reach`: how far a row may run on (m)
#   edges: walls that hold a face but stand on the ring or in a neighbour's plan: { name: [part, …] }, as rows, for the
#         levels only; `peak`: a point uphill of every wall (else every slope rises along `up`)
#   tilt: the treads' fall across, where the scan does not show it; across: lines are no evidence for a level
import json, sys, re, shapely, numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import polygonize, unary_union
S, spec, traces, dst = sys.argv[1:5]; arg = lambda k, d=None: sys.argv[sys.argv.index(k)+1] if k in sys.argv else d
K = json.load(open(spec)); W = json.load(open(traces)); R = .2; g = np.load(f'{S}/grid.npz'); lo, run, top = g['lo'], g['run'], g['top']; REACH = K.get('reach', 14); TILT = K.get('tilt', .05)
J, I = np.nonzero(np.isfinite(lo)); C = np.stack([-190+(I+.5)*R, -200+(J+.5)*R], 1); CH, CR = lo[J, I], run[J, I]; CT = np.where(CR >= 2, top[J, I], CH+.05)
ring = Polygon([p[:2] for p in K['ring']]); xy = lambda pts: [np.array(p[:2], float) for p in pts]
cross = {k: xy(v) for k, v in K['lines'].items()}; rows = {}; used = set(K.get('drop', []))
for k, parts in K.get('rows', {}).items():
    P = []
    for p in parts: P += xy(W[p]['points']) if isinstance(p, int) else xy([p] if isinstance(p[0], (int, float)) else p); used |= {p} if isinstance(p, int) else set()
    rows[k] = P
if K.get('all'):
    for i, w in enumerate(W):
        c = LineString(w['points'])
        if i not in used and w['length'] >= 5 and ring.contains(c.interpolate(.5, normalized=True)) and c.intersection(ring).length > .6*c.length: rows[f't{i}'] = xy(w['points'])
def ray(p, d, far, skip, back=1.2):
    best = None; L = [('ring', K['ring']+K['ring'][:1]), *cross.items(), *rows.items()]
    for k, Q in L:
        if k == skip: continue
        for a, b in zip(Q[:-1], Q[1:]):
            a, b = np.array(a[:2], float), np.array(b[:2], float); M = np.array([d, a-b]).T
            if abs(np.linalg.det(M)) < 1e-6: continue
            t, s = np.linalg.solve(M, a-p)
            if -back < t < far and -1e-6 <= s <= 1+1e-6 and (best is None or t < best): best = t
    return best
for k, P in cross.items(): # a hand line's end stands on the line it was drawn to
    if (P[0] == P[-1]).all(): continue
    for e, i in ((0, 1), (-1, -2)):
        if any(np.hypot(*(P[e]-np.array(q[:2], float))) < .011 for j, Q in [('ring', K['ring']), *cross.items()] if j != k for q in Q): continue
        d = P[e]-P[i]; d = d/np.hypot(*d); t = ray(P[e], d, .8, k, .3)
        if t is not None: P[e] = P[e]+d*(t+.02)
ends = {}
for k, P in rows.items():
    for e, i in ((0, 1), (-1, -2)):
        # the bearing of the last few metres, not of a last short piece
        q = P[i]; n = 1
        while np.hypot(*(P[e]-q)) < 5 and n+1 < len(P): n += 1; q = P[n] if e == 0 else P[-1-n]
        d = P[e]-q; d = d/np.hypot(*d); t = ray(P[e], d, REACH, k)
        if t is None: print(f'  {k}: its end at {P[e].round(1).tolist()} meets nothing within {REACH} m')
        else: ends[k, e] = P[e]+d*(t+.02)
for (k, e), p in ends.items(): rows[k][e] = p
LS = {'ring': LineString([p[:2] for p in K['ring']+K['ring'][:1]]), **{k: LineString(v) for k, v in cross.items()}, **{k: LineString(v) for k, v in rows.items()}}
U = shapely.unary_union([shapely.set_precision(q, .02) for q in [l if k == 'ring' else l.intersection(ring.buffer(.03)) for k, l in LS.items()]], grid_size=.02); F = [f for f in polygonize(U) if f.area > .5 and ring.buffer(.05).contains(f)]
gone = ring.difference(unary_union(F).buffer(.05)).buffer(-.2)
for q in getattr(gone, 'geoms', [gone]):
    if q.area > 1: c = q.representative_point(); print(f'  not closed: {q.area:.0f} m2 round {c.x:.1f}, {c.y:.1f}; loose near it:', [(k, [round(v, 1) for v in P[e]]) for k, P in rows.items() for e in (0, -1) if q.buffer(.6).intersects(Point(P[e])) and min(LS[j].distance(Point(P[e])) for j in LS if j != k) > 1e-3])
for k, parts in K.get('edges', {}).items():
    P = []
    for p in parts: P += xy(W[p]['points']) if isinstance(p, int) else xy([p] if isinstance(p[0], (int, float)) else p)
    LS[k] = LineString(P)
HELD = [*rows, *K.get('edges', {})]
# --- heads along each row, from every return within 0.35 m of it
HEAD = {}
for k in HELD:
    l = LS[k]; hv = K.get('heads', {}).get(k); b = np.array(l.bounds)
    if hv is not None: HEAD[k] = ([[*l.interpolate(f, normalized=True).coords[0], hv] for f in (0, .5, 1)] if np.isscalar(hv) else [[*p] for p in hv]), False; continue
    m = np.nonzero((C[:, 0] > b[0]-.4) & (C[:, 0] < b[2]+.4) & (C[:, 1] > b[1]-.4) & (C[:, 1] < b[3]+.4))[0]; Q = []; s = np.array([l.project(Point(*C[i])) for i in m]); d = np.array([l.distance(Point(*C[i])) for i in m]); m, s = m[d < (.3 if k in rows else .5)], s[d < (.3 if k in rows else .5)]
    if len(m) >= 8:
        B = max(1, round(np.ptp(s)/4)); e = np.linspace(s.min(), s.max()+1e-6, B+1)
        for a, c in zip(e[:-1], e[1:]):
            q = m[(s >= a) & (s < c)]
            if len(q) >= 5: Q.append([*l.interpolate((a+c)/2).coords[0], float(np.percentile(CT[q], 80)), (a+c)/2])
        if len(Q) > 3: # a plant or a cap stands out from its neighbours
            y = np.array([q[2] for q in Q]); f = np.polyfit([q[3] for q in Q], y, 2 if len(Q) > 5 else 1); r = y-np.polyval(f, [q[3] for q in Q]); Q = [q for q, v in zip(Q, r) if abs(v) < max(.3, 2.5*np.median(np.abs(r)))]
        if len(Q) > 2: # and the rest runs smoothly: each with its neighbours
            y = [q[2] for q in Q]; Q = [[*q[:2], float(np.average(y[max(0, n_-1):n_+2], weights=[1, 2, 1][(n_ == 0):3-(n_ == len(y)-1)])), q[3]] for n_, q in enumerate(Q)]
    HEAD[k] = ([q[:3] for q in Q], True)
    if not Q: print(f'  {k}: no head seen; give it one in "heads"')
def head(k, x, z):
    """the row's head at the point of it nearest (x, z): between its samples, level beyond them by half their slope"""
    H = HEAD[k][0]; l = LS[k]
    if not H: return None
    s = np.array([l.project(Point(h[0], h[1])) for h in H]); o = np.argsort(s); s = s[o]; y = np.array([h[2] for h in H])[o]; t = l.project(Point(x, z))
    if len(s) > 2: f = np.polyfit(s, y, 1); q = np.polyval(f, np.clip(t, s[0]-15, s[-1]+15)); return float(np.interp(t, s, y) if s[0] <= t <= s[-1] else (q if abs(f[0]) < .08 else np.interp(t, s, y)))
    return float(np.interp(t, s, y))
hand = {}; out = []; n = 0; bad = []
for f in K.get('faces', []): hand[f['name']] = f
for f in sorted(F, key=lambda f: f.representative_point().y):
    got = [h for h in hand.values() if f.contains(Point(*h['at']))]
    if got: out += got; [hand.pop(h['name']) for h in got]; continue
    at = f.representative_point(); under = []; b = f.boundary; meas = False
    for k in HELD:
        i = b.intersection(LS[k].buffer(.03 if k in rows else .6))
        if i.length < .8: continue
        for q in np.arange(.4, i.length, max(1., i.length/24)):
            try: p = i.interpolate(q)
            except Exception: p = LineString([c for g_ in getattr(i, 'geoms', [i]) for c in g_.coords]).interpolate(q)
            # the face lies uphill of the row where a step along +z (every slope here rises south) stays inside it
            s = LS[k].project(p); a, c = LS[k].interpolate(max(0, s-.3)), LS[k].interpolate(s+.3); d = np.array([c.x-a.x, c.y-a.y]); d = d/max(1e-9, np.hypot(*d)); nn = np.array([-d[1], d[0]]); up = np.array(K['peak'])-[p.x, p.y] if 'peak' in K else np.array(K.get('up', [-.45, .9])); nn = nn*np.sign(nn@up)
            y = head(k, p.x, p.y)
            if y is not None and f.contains(Point(p.x+nn[0]*(.35 if k in rows else .9), p.y+nn[1]*(.35 if k in rows else .9))): under.append((p.x, p.y, y, *nn, k)); meas |= HEAD[k][1]
    n += 1; o = dict(name=f'f{n}', at=[round(at.x, 2), round(at.y, 2)], kind='tread')
    if not under: bad.append(o); o['y'] = None; out.append(o); continue
    # along the walls that hold it as their heads run, a gentle rise away from them
    al = []
    for k in dict.fromkeys(q[5] for q in under):
        i = LS[k].intersection(f.buffer(.04 if k in rows else .6))
        for part in getattr(i, 'geoms', [i]):
            if part.length < .8 or part.geom_type != 'LineString': continue
            a, c = sorted((LS[k].project(Point(part.coords[0])), LS[k].project(Point(part.coords[-1])))); st = sorted({a, c, *(LS[k].project(Point(p)) for p in part.coords[1:-1]), *np.arange(a, c, 5)}); st = [v for n_, v in enumerate(st) if n_ == 0 or v-st[n_-1] > .5]
            q = [LS[k].interpolate(v) for v in st]; al.append([[round(p.x, 2), round(p.y, 2), round(head(k, p.x, p.y), 2)] for p in q])
    o.update(along=al, tilt=TILT)
    if not meas: o['evidence'] = 'inferred'
    out.append(o)
for o in bad: print(f"  {o['name']} at {o['at']}: no row holds it; draw one, or give the face by hand")
for h in hand.values(): print(f"  {h['name']}: its point lies in no face"); 
sk = {k: K[k] for k in ('sector', 'label', 'source', 'note') if k in K}; rd = lambda P: [[*(round(float(v), 2) for v in p), 'pin'] for p in P] # (fitted by the tracer already)
def clean(l):
    c = l.intersection(ring.buffer(.03)); c = max(getattr(c, 'geoms', [c]), key=lambda q: q.length); return rd(c.simplify(.12).coords)
sk.update({k: K[k] for k in ('plants', 'slopes', 'rocks') if k in K}, ring=K['ring'], lines={**{k: [[round(float(q[0]), 2), round(float(q[1]), 2), *p[2:]] for p, q in zip(v, cross[k])] for k, v in K['lines'].items()}, **{k: clean(LS[k]) for k in rows}}, faces=[o for o in out if o.get('y', 0) is not None], houses=K.get('houses', []), free=K.get('free', []), stairs=K.get('stairs', []))
s_ = json.dumps(sk, indent=1, ensure_ascii=False); num = r'(?:-?[\d.]+|"[a-z]+")'; s_ = re.sub(r'\[\s*('+num+r'(?:,\s*'+num+r')*)\s*\]', lambda m: '['+re.sub(r',\s*', ', ', m[1])+']', s_); s_ = re.sub(r'\[\s*(\[[^\[\]]*\](?:,\s*\[[^\[\]]*\])*)\s*\]', lambda m: '['+re.sub(r',\s*\[', ', [', m[1])+']', s_)
open(dst, 'w').write(s_+'\n'); print(len(rows), 'rows', round(sum(LS[k].length for k in rows)), 'm,', len(out), 'faces,', len(bad), 'without a level')
if arg('--draw'):
    px = float(arg('--px', 12)); x0, z0, x1, z1 = ring.bounds; x0, z0, x1, z1 = map(float, arg('--box').split(',')) if arg('--box') else (x0-2, z0-2, x1+2, z1+2); im = np.full((round((z1-z0)*px), round((x1-x0)*px), 3), 14, np.uint8); im = Image.fromarray(im); D = ImageDraw.Draw(im); q = lambda p: ((p[0]-x0)*px, (p[1]-z0)*px)
    ok = (C[:, 0] > x0) & (C[:, 0] < x1) & (C[:, 1] > z0) & (C[:, 1] < z1)
    for (x, z), r_ in zip(C[ok], CR[ok]): a = q((x-.1, z-.1)); D.rectangle([*a, a[0]+px*.2, a[1]+px*.2], fill=(190, 110, 40) if r_ >= 3 else (70, 70, 70))
    for k, l in LS.items(): D.line([q(p) for p in l.coords], fill=(255, 90, 255) if k == 'ring' else (255, 255, 90) if k in cross else (0, 230, 255), width=2)
    for k in rows: p = LS[k].interpolate(.5, normalized=True); y = head(k, p.x, p.y); D.text(q((p.x, p.y-1)), f"{k} {'' if y is None else round(y-2400, 1)}", fill=(120, 255, 120))
    for o in out: D.text(q(o['at']), o['name']+(' ?' if o.get('y', 0) is None else ''), fill=(255, 255, 255) if o.get('y', 0) is not None else (255, 60, 60))
    for h in K.get('houses', []): D.polygon([q(p) for p in h['corners']], outline=(255, 255, 255))
    im.save(arg('--draw'))

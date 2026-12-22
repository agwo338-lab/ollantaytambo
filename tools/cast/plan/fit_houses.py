# Houses, free-standing walls and stairs of a sector's plan (part of fit.py; run by it, in its namespace).
# A house is a rectangle: its bearing the mean of its fitted sides', each side at the outermost scanned face near the
# sketched one (or, where only the room's face is seen, a wall's thickness outside it). A doorway is the gap in the
# faces nearest its sketched place. Walls' tops are the scan's (the ruin's: the eaves stand in the note only).
T0 = .8
STEEP = .95 # rise over run of the steepest flight
def heads(a, b, w=.9, inward=None):
    """heights of what stands within w inside ab: 50th and 90th percentile"""
    u = b-a; l = np.hypot(*u); u = u/l; n = np.array([-u[1], u[0]]); n = n if inward is None or n@(inward-a) > 0 else -n
    P = a+u*np.arange(.2, l-.2, .1)[:, None, None]+n*np.arange(.15, w, .15)[None, :, None]; P = P.reshape(-1, 2)
    h = hi[np.clip(((P[:, 1]+200)/R).astype(int), 0, hi.shape[0]-1), np.clip(((P[:, 0]+190)/R).astype(int), 0, hi.shape[1]-1)]; h = h[np.isfinite(h)]
    return (round(float(np.percentile(h, 50)), 2), round(float(np.percentile(h, 90)), 2)) if len(h) > 5 else (None, None)
named = {'ring': ring+[ring[0]], **{k: p for k, (p, _) in lines.items()}}
def onto(k, p):
    """the nearest point of a fitted line, and its direction there"""
    best = None
    for a, b in zip(named[k][:-1], named[k][1:]):
        v = b-a; l = np.hypot(*v); t = np.clip((p-a)@v/l/l, 0, 1); q = a+v*t; d = np.hypot(*(p-q))
        if best is None or d < best[0]: best = (d, q, v/l)
    return best
def faceAt(x, z): return got.get(int(lab[int(np.clip((z-z0)/R*Q, 0, H*Q-1)), int(np.clip((x-x0)/R*Q, 0, W*Q-1))]))
out['houses'] = []
for h in K.get('houses', []):
    C = [np.array(c, float) for c in h['corners']]; mid = np.mean(C, 0); th = []; info = []
    for i in range(4):
        a, b = C[i], C[(i+1) % 4]
        if str(i) in h.get('on', {}):
            d, q, v = onto(h['on'][str(i)], (a+b)/2); info.append(('on', q, 1.)); th.append((np.arctan2(v[1], v[0])-i*np.pi/2, 20)); continue
        L_, best = fit(a, b, .6), None
        info.append((L_[2] and 'face', L_[0], L_[2])); 
        if L_[2]: th.append((np.arctan2(L_[1][1], L_[1][0])-i*np.pi/2, L_[2]*np.hypot(*(b-a))))
    if not th: th = [(np.arctan2(*(C[1]-C[0])[::-1]), 1)] # no side seen: the sketch's own bearing
    w4 = sum(w*np.exp(4j*t) for t, w in th); base = np.angle(w4)/4; e0 = C[1]-C[0]; k = round((np.arctan2(e0[1], e0[0])-base)/(np.pi/2)); ang = base+k*np.pi/2
    sp = max(abs(np.degrees((t-ang+np.pi/4) % (np.pi/2)-np.pi/4)) for t, w in th); sides = []
    for i in range(4):
        u = np.array([np.cos(ang+i*np.pi/2), np.sin(ang+i*np.pi/2)]); n = np.array([-u[1], u[0]]); n = n if n@((C[i]+C[(i+1) % 4])/2-mid) > 0 else -n
        a, b = C[i], C[(i+1) % 4]; c = (a+b)/2; how = 'sketch'; off = c@n
        if info[i][0] == 'on': off = info[i][1]@n; how = 'on '+h['on'][str(i)]
        else:
            l = np.hypot(*(b-a)); m, t, o, _ = cells(c-u*l/2+0, c+u*l/2, 1.3); o = np.stack([FX[m], FZ[m]], 1)@n-c@n
            hh, ed = np.histogram(o, np.arange(-1.25, .75, .1), weights=np.ones(len(o))); cc = (ed[:-1]+ed[1:])/2; hh = np.convolve(hh, [1, 1, 1], 'same')/(l/R)
            pk = [j for j in range(1, len(hh)-1) if hh[j] >= hh[j-1] and hh[j] > hh[j+1] and hh[j] > .22]
            outer = [j for j in pk if -.45 < cc[j] < .5]; inner = [j for j in pk if -1.25 < cc[j] <= -.45]
            if outer: j = max(outer, key=lambda j: hh[j]); sel = np.abs(o-cc[j]) < .2; off = c@n+float(np.median(o[sel])); how = 'outer face'
            elif inner: j = max(inner, key=lambda j: hh[j]); sel = np.abs(o-cc[j]) < .2; off = c@n+float(np.median(o[sel]))+T0; how = 'inner face'
        sides.append((u, n, off, how))
    corner = lambda i, j: np.linalg.solve(np.array([sides[i][1], sides[j][1]]), [sides[i][2], sides[j][2]])
    RC = [corner(3, 0), corner(0, 1), corner(1, 2), corner(2, 3)]; sz = [np.hypot(*(RC[(i+1) % 4]-RC[i])) for i in range(4)]; doors = []
    for d in h.get('doors', []):
        p = np.array(d['at'], float); i = min(range(4), key=lambda i: abs(p@sides[i][1]-sides[i][2])); a = RC[i]; u = sides[i][0]; s = (p-a)@u; o = dict(side=i, s=round(float(s), 2), width=d.get('width'), evidence=d.get('evidence', 'measured'))
        if o['evidence'] == 'measured':
            m, t, oo, l = cells(a, RC[(i+1) % 4], .45, 0); t = np.sort(np.r_[0, t, l]); gp = [(x, y) for x, y in zip(t[:-1], t[1:]) if y-x > .45 and abs((x+y)/2-s) < 1.2]
            if gp: x, y = min(gp, key=lambda q: abs((q[0]+q[1])/2-s)); o.update(s=round(float((x+y)/2), 2), gap=round(float(y-x), 2))
            else: o['evidence'] = 'inferred'; print(f"  {h['id']}: no gap found at the doorway {d['at']}")
        doors.append(o)
    tops = [heads(RC[i], RC[(i+1) % 4], .9, mid) for i in range(4)]; fc = faceAt(*mid); y = h.get('y') or next((f['y'] for f in F if f['name'] == fc), None)
    o = dict(id=h['id'], label=h['label'], form=h.get('form', 'house'), ring=[[round(float(v), 3) for v in c] for c in RC], sides=[s[3] for s in sides], thickness=h.get('thickness', T0), doors=doors, open=h.get('open', []), tops=tops, face=fc, y=y, note=h.get('note'))
    if h.get('pillars'): o['pillars'] = h['pillars']
    if h.get('eave'): o['eave'] = h['eave']
    if h.get('pitch'): o['pitch'] = h['pitch']
    if h.get('shared'): o['shared'] = h['shared'] # sides with no wall of their own: a neighbour's gable wall stands there
    # windows, read off an elevation (elev.py) as distances along a line's segment
    for q in h.get('windows', []):
        k, i = q['along']; a, b = named[k][i], named[k][i+1]; p = a+(b-a)/np.hypot(*(b-a))*q['s']; j = min(range(4), key=lambda j: abs(p@sides[j][1]-sides[j][2]))
        o.setdefault('windows', []).append(dict(side=j, s=round(float((p-RC[j])@sides[j][0]), 2), width=q['width'], sill=q['sill'], head=q['head']))
    out['houses'].append(o)
    print(f"  {h['id']:4s} {sz[0]:.1f} x {sz[1]:.1f} m, sides within {sp:.1f} deg, moved up to {max(np.hypot(*(a-b)) for a, b in zip(C, RC)):.2f} m; {', '.join(o['sides'])}; floor {y} ({fc}); tops {[t[1] and round(t[1]-(y or 0), 1) for t in tops]}; doors {[(d['side'], d['s'], d.get('gap'), d['evidence']) for d in doors]}")
out['free'] = [] # offsets: metres to the left of the line, (dz, -dx), as tools/bake/terraces.mjs's Line.at has it
for w in K.get('free', []):
    p = [np.array(q[:2], float) for q in w['points']] # (a "seam" mark keeps a free end where it is drawn)
    if 'on' in w: p = [onto(w['on'], q)[1] for q in p]; s = 1.; inward = np.array(w['toward'], float); a, b = p[0], p[-1]; off = [0, w.get('thickness', T0)]; n = np.array([(b-a)[1], -(b-a)[0]]); off = off if n@(inward-a) > 0 else [-off[1], 0]; k = w.get('inset', 0); off = [o+(k if off[1] > 0 else -k) for o in off]
    elif 'foot' in w: s = 0.; a, b = p[0], p[-1]; inward = None; t = w.get('thickness', .7)/2; off = [-t, t] # on a rock, from that level up, where it is drawn
    else: (p, s) = polyline(w['points']); s = s[0]; a, b = p[0], p[-1]; inward = None; t = w.get('thickness', .7)/2; off = [-t, t]
    c = (a+b)/2; hh = heads(a, b, .8, inward) if 'on' in w else tuple(max(filter(None, q), default=None) for q in zip(heads(a, b, .5), heads(b, a, .5)))
    # the wall's head, not a bush on it: at most 0.2 m over the middle height
    top_ = w.get('top') or (hh[0] and round(min(hh[1], hh[0]+.2), 2)); out['free'].append(dict(name=w['name'], points=[[round(float(v), 3) for v in q] for q in p], offsets=[round(float(v), 2) for v in off], top=top_, seen=s, **{k: w[k] for k in ('foot', 'inferred', 'label', 'note') if k in w}))
    print(f"  wall {w['name']:20s} {np.hypot(*(b-a)):5.1f} m, top {top_} of {hh}")
out['stairs'] = []
for st in K.get('stairs', []):
    p = np.array(st['points'], float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; prof = []
    for s in np.arange(0, L[-1]+.01, .5):
        i = min(len(p)-2, np.searchsorted(L, s, 'right')-1); d = (p[i+1]-p[i])/(L[i+1]-L[i]); c = p[i]+d*(s-L[i]); n = np.array([-d[1], d[0]]); q = c+n*np.arange(-.6, .61, .1)[:, None]
        q = np.concatenate([q-d*.1, q, q+d*.1]); h = lo[((q[:, 1]+200)/R).astype(int), ((q[:, 0]+190)/R).astype(int)]; h = h[np.isfinite(h)]
        if len(h) > 6: prof.append([round(float(s), 2), round(float(np.median(h)), 2)])
    if 'head' in st: # a flight climbs to its head: readings off a wall or a plant beside it break the climb and are dropped
        q = [r for r in prof if r[1] <= st['head']+.1]; best = []
        for r in q: best.append(max((b for b in best if b[-1][1] <= r[1]), key=len, default=[])+[r])
        keep = max(best, key=len, default=[])
        if len(keep) >= 2:
            if len(keep) < len(prof): print(f"  stair {st['name']}: {len(prof)-len(keep)} of {len(prof)} readings break the climb, dropped")
            prof = keep
    if 'foot' in st: prof = [[0., st['foot']]] # a flight the scan does not see, climbing evenly
    if 'foot' in st: prof += [[round(float(L[-1]), 2), st['head']]]
    elif 'head' in st: prof = [q for q in prof if q[0] < L[-1]-.55]; prof += [[round(float(L[-1])-.5, 2), prof[-1][1]], [round(float(L[-1]), 2), st['head']]] # the last steps up to the face it reaches
    # Its ends stand on the ground they meet: the level of the face half a metre past each, where it is within 1.5 m, and
    # readings that would make the last climb to it steeper than STEEP are dropped.
    if st.get('tie', True):
        for end in (0, 1):
            d = (p[1]-p[0] if not end else p[-2]-p[-1]); d = d/np.hypot(*d); q = (p[-1] if end else p[0])-d*.6; g = faceAt(*q)
            g = next((v for v in F if v['name'] == g), None)
            if g is None or g['y'] is None or 'rough' in g or any(v['name'] == g['name'] and 'slope' in v for v in K['faces']): continue
            pl = g.get('plane'); y = level_along(g['along'], g['tilt'], *q) if 'along' in g else pl['y']+pl['gx']*(q[0]-pl['x'])+pl['gz']*(q[1]-pl['z']) if pl else g['y']; y = float(y)
            s = float(L[-1]) if end else 0.; r = prof[-1] if end else prof[0]
            if ('head' if end else 'foot') in st or abs(y-r[1]) > 1.5: y = r[1] # (a level given by hand stands)
            rest = [v for v in prof if (v[0] < s if end else v[0] > s)]
            while len(rest) > 1 and abs(rest[-1 if end else 0][1]-y) > STEEP*abs(rest[-1 if end else 0][0]-s)+.05: rest.pop(-1 if end else 0)
            e = [round(s, 2), round(y, 2)]; prof = rest+[e] if end else [e]+rest
    if abs(prof[-1][1]-prof[0][1]) > .3: # a flight climbs all the way: readings that fall back are levelled with their neighbours
        v = np.array([r[1] for r in prof]); sg = np.sign(v[-1]-v[0]); v = v*sg; v = (np.maximum.accumulate(v)+np.minimum.accumulate(v[::-1])[::-1])/2*sg; prof = [[r[0], round(float(y), 2)] for r, y in zip(prof, v)]
    r0, v = np.array([r[0] for r in prof]), np.array([r[1] for r in prof]) # and none so steep that a step of it is a wall
    if len(v) > 2 and v[-1] != v[0] and abs(v[-1]-v[0]) >= STEEP*(r0[-1]-r0[0]): prof = [prof[0], prof[-1]] # (steep from end to end: even steps)
    elif len(v) > 2:
        up, dn = v.copy(), v.copy()
        for i in range(1, len(v)): d = STEEP*(r0[i]-r0[i-1]); up[i] = np.clip(up[i], up[i-1]-d, up[i-1]+d)
        for i in range(len(v)-2, -1, -1): d = STEEP*(r0[i+1]-r0[i]); dn[i] = np.clip(dn[i], dn[i+1]-d, dn[i+1]+d)
        t = (r0-r0[0])/(r0[-1]-r0[0]); w = up*(1-t)+dn*t; prof = [[a, round(float(y), 2)] for a, y in zip(r0.tolist(), w)]
    o = dict(name=st['name'], points=p.tolist(), width=st['width'], against=st.get('against'), side=st.get('side'), profile=prof, note=st.get('note'))
    if o['side'] is None: del o['side']
    out['stairs'].append(o)
    print(f"  stair {st['name']}: {L[-1]:.1f} m, {prof[0]} .. {prof[-1]}")
# Bare rock beside a line: the lowest scanned surface on a grid along it (rows along the line, columns across from
# offsets[0] to offsets[1]), gaps filled from their neighbours, plants taken off by medians; `rise`: the most it stands over its foot.
out['rocks'] = []
for r in K.get('rocks', []):
    if 'bed' in r: # a wide face of rock over a face of the plan (its level a bed out of sight): the lowest surface on the scene's own grid, carried 1 m under the walls round it
        q = r['step']; fx, fz = next(f['at'] for f in K['faces'] if f['name'] == r['bed']); kb = lab[int((fz-z0)/R*Q), int((fx-x0)/R*Q)]; inb = labc == kb; wide = ni.binary_dilation(inb, iterations=round(1/R)); jj, ii = np.nonzero(wide)
        a0, b0 = x0+np.floor(ii.min()*R/q)*q, z0+np.floor(jj.min()*R/q)*q; w, h_ = int(np.ceil((ii.max()*R+x0-a0)/q))+1, int(np.ceil((jj.max()*R+z0-b0)/q))+1; k = max(1, round(q/R/2))
        g = lambda A_, x, z, o=False: A_[min(A_.shape[0]-1, max(0, int((z-z0)/R))), min(A_.shape[1]-1, max(0, int((x-x0)/R)))]
        Y = np.full((h_, w), np.nan); m_ = np.zeros((h_, w), bool); own = m_.copy()
        for j in range(h_):
            for i in range(w):
                x, z = a0+i*q, b0+j*q; m_[j, i] = g(wide, x, z); own[j, i] = g(inb, x, z) and g(narrow, x, z) > .35
                cj, ci = int((z-z0)/R), int((x-x0)/R); c = G[max(0, cj-k):cj+k+1, max(0, ci-k):ci+k+1]; c = c[np.isfinite(c)]
                if len(c): Y[j, i] = np.percentile(c, 40)
        seen = own & np.isfinite(Y); near_ = Y[tuple(ni.distance_transform_edt(~seen, return_distances=False, return_indices=True))]
        Y = np.where(own, near_, np.fmin(Y-.1, near_)); M_ = ni.median_filter(Y, 5); Y = np.where(Y > M_+.7, M_, Y); Y = ni.gaussian_filter(Y, .6) # shrubs off, the scan's grain out
        # The bed: the plane nearest the rock, let down until it lies 0.4 m under all of it.
        J_, I_ = np.nonzero(own); xs, zs = a0+I_*q, b0+J_*q; M3 = np.stack([np.ones(len(xs)), xs-xs.mean(), zs-zs.mean()], 1); c3 = np.linalg.lstsq(M3, Y[own], rcond=None)[0]; dn = max(0, (M3@c3-Y[own]).max())+.4
        o = next(f for f in F if f['name'] == r['bed']) # (a rock with a `wrap` overhangs: its bed stays level, as drawn)
        if 'wrap' not in r: o.update(plane=dict(x=round(float(xs.mean()), 2), z=round(float(zs.mean()), 2), y=round(float(c3[0]-dn), 3), gx=round(float(c3[1]), 5), gz=round(float(c3[2]), 5)), y=round(float(c3[0]-dn), 2), evidence='inferred')
        out['rocks'].append(dict(name=r['name'], box=[round(float(a0), 2), round(float(b0), 2)], step=q, h=[[round(float(v), 2) if g_ else None for v, g_ in zip(*rw)] for rw in zip(Y, m_)], note=r.get('note')))
        print(f"  rock {r['name']}: {m_.sum()} points, {Y[own].min():.1f} .. {Y[own].max():.1f}, {100*(own & ~seen).sum()/own.sum():.0f} % filled"); continue
    k, i = r['along']; a, b = lines[k][0][i], lines[k][0][i+1]; u = (b-a)/np.hypot(*(b-a)); n = np.array([-u[1], u[0]]); q = r['step']
    S_ = np.linspace(r['from'], r['to'], round((r['to']-r['from'])/q)+1); O_ = np.linspace(*r['offsets'], round(abs(r['offsets'][1]-r['offsets'][0])/q)+1)
    P = a+u*S_[:, None, None]+n*O_[None, :, None]; J, I = ((P[..., 1]+200)/R).astype(int), ((P[..., 0]+190)/R).astype(int)
    Y = lo[J, I].astype(float); hole = ~np.isfinite(Y)
    if hole.any(): Y = Y[tuple(ni.distance_transform_edt(hole, return_distances=False, return_indices=True))]
    # over the rock's own foot: medians take off plants, then a light smoothing
    base = np.polyval(np.polyfit(S_, ni.median_filter(Y[:, 0], 5, mode='nearest'), 3), S_)[:, None]
    Y = base+ni.gaussian_filter(np.maximum.accumulate(ni.median_filter(np.minimum(Y-base, r.get('rise', 9)), (9, 3), mode='nearest'), 1), (1.2, .6), mode='nearest')
    out['rocks'].append(dict(name=r['name'], origin=[round(float(v), 3) for v in a], u=[round(float(v), 5) for v in u], n=[round(float(v), 5) for v in n], s=[round(float(v), 2) for v in S_], o=[round(float(v), 2) for v in O_],
        y=[[round(float(v), 2) for v in row] for row in Y], note=r.get('note')))
    print(f"  rock {r['name']}: {len(S_)} x {len(O_)}, {Y.min():.1f} .. {Y.max():.1f}, {100*hole.mean():.0f} % filled")
# Boulders (rough.py): on a face, every block standing out of its ground (`least` m or more), or one stone inside `ring` (`base`: its foot);
# `scatter`: the scan's shadow strewn with the same stones, as thick as where it sees them, marked inferred.
out['boulders'] = []; stone_ = np.zeros_like(clear)
for b in sorted(K.get('boulders', []), key=lambda b: 'ring' not in b): # single stones first, then what is left
    from rough import surfaces, boulders, scatter
    if 'stones' in b: # drawn by hand: corners of convex blocks (inferred)
        out['boulders'].append(dict(name=b['name'], label=b.get('label'), note=b.get('note'), stones=[dict(p=[round(float(v), 2) for q in s for v in q], inferred=True) for s in b['stones']])); print(f"  boulders {b['name']}: {len(b['stones'])} by hand"); continue
    k = lab[int((b['at'][1]-z0)/R*Q), int((b['at'][0]-x0)/R*Q)]; ins = labc == k; fc = next(f for f in F if lab[int((f['at'][1]-z0)/R*Q), int((f['at'][0]-x0)/R*Q)] == k)
    if fc['name'] in ROUGH: gr, sf, _ = ROUGH[fc['name']]
    else: gr = np.full(G.shape, fc['y']) if 'plane' not in fc else fc['plane']['y']+fc['plane']['gx']*(X-fc['plane']['x'])+fc['plane']['gz']*(Z-fc['plane']['z']); sf = surfaces(np.where(ins, G, np.nan))[1]
    if 'along' in fc: gr = np.array([[level_along(fc['along'], fc.get('tilt', 0), x_, z_) for x_ in X[0]] for z_ in Z[:, 0]])
    m = ins & (narrow > b.get('clear', .35)) & ~house & ~stair
    if 'ring' in b: q = Image.new('1', (W, H)); ImageDraw.Draw(q).polygon([((p[0]-x0)/R, (p[1]-z0)/R) for p in b['ring']], fill=1); m = np.array(q) & (ins | ('base' in b))
    if 'base' in b: gr = np.full(G.shape, float(b['base'])); sf = surfaces(np.where(m, G, np.nan))[1] # it stands across a wall's line: down to this level
    m &= ~stone_; stone_ |= ni.binary_dilation(m, iterations=2) if 'ring' in b else False
    hi_ = hi[j0:j0+H, i0:i0+W]; B = boulders(np.where(m, G, np.nan), hi_, RN, gr, sf, m, x0, z0, least=b.get('least', .55), small=b.get('small', .5), one='ring' in b)
    if b.get('scatter'):
        see = np.isfinite(G) & m; hole = m & (ni.distance_transform_edt(np.isfinite(G))*0+ni.distance_transform_edt(~see)*R > .5); share = sum(c['a'] for c in B)/max(1, see.sum()*R*R); B += scatter(B, gr, hole, narrow > 1.2, x0, z0, share*b['scatter'], 7)
    out['boulders'].append(dict(name=b['name'], note=b.get('note'), stones=[dict(p=[round(float(v), 2) for v in c['p'].ravel()], **({'inferred': True} if c.get('inferred') else {})) for c in B]))
    print(f"  boulders {b['name']}: {len(B)} ({sum('inferred' in c for c in B)} inferred), {sum(c['a'] for c in B):.0f} m2, up to {max([c['h'] for c in B] or [0]):.1f} m high")

"""What the scripts share that lay a stop out in terraces (./winay_wayna.py, ./phuyupatamarka.py).

A site is drawn as faces, each at one level, an earlier one before a later. A
retaining wall stands on every edge between faces of different levels, in the
higher one, and round the outside, where it holds either the face or the
hillside over it. Plan metres: u to the right, v ahead.
"""
import heapq, json, math
from shapely.geometry import LineString, MultiLineString, Point, Polygon
from shapely.ops import linemerge, substring, unary_union

def between(p, q, t=0.5, n=60):
    a, b = LineString(p), LineString(q)
    return [tuple(x + (y - x) * t for x, y in zip(a.interpolate(k / n, normalized=True).coords[0], b.interpolate(k / n, normalized=True).coords[0])) for k in range(n + 1)]

def lines(g):
    ls = [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'LineString' and q.length > 0.02]
    if not ls: return []
    m = linemerge(MultiLineString(ls)) if len(ls) > 1 else ls[0]
    return list(m.geoms) if hasattr(m, 'geoms') else [m]

def runs(poly, pieces):
    """The walls round a face: [(points, foot at each)], counterclockwise, from the pieces of its edge that need one."""
    for r in [poly.exterior, *poly.interiors]:
        c = list(r.coords); c = c if r.is_ccw == (r is poly.exterior or r.equals(poly.exterior)) else c[::-1]
        r = LineString(c); at = {0.0, r.length, *(r.project(Point(p)) for p in c[1:-1])}
        for l, _ in pieces:
            for e in (l.coords[0], l.coords[-1]):
                if r.distance(Point(e)) < 0.12: at.add(r.project(Point(e)))
        at = sorted(at); at = [s for i, s in enumerate(at) if i == 0 or s - at[i - 1] > 0.06]
        if r.length - at[-1] > 1e-6: at[-1] = r.length
        seg = []
        for s0, s1 in zip(at, at[1:]):
            m = r.interpolate((s0 + s1) / 2); near = [foot for l, foot in pieces if l.distance(m) < 0.1]
            seg.append((r.interpolate(s0).coords[0], r.interpolate(s1).coords[0], min(near) if near else None))
        # Begin where there is no wall, so that a run is not cut.
        k = next((i for i, q in enumerate(seg) if q[2] is None), 0); seg = seg[k:] + seg[:k]; run = []
        for q in [*seg, (None, None, None)]:
            if q[2] is not None: run.append(q); continue
            # (A run's first and last few centimetres round a corner are the next edge's.)
            while len(run) > 1 and math.dist(*run[0][:2]) < 0.15: run = run[1:]
            while len(run) > 1 and math.dist(*run[-1][:2]) < 0.15: run = run[:-1]
            if run:
                P = [run[0][0], *(t[1] for t in run)]; F = [run[0][2], *(min(x[2], y[2]) for x, y in zip(run, run[1:])), run[-1][2]]
                yield P, F
            run = []

def tidy(P, F):
    k = 1
    while k < len(P) - 1:
        if LineString([P[k - 1], P[k + 1]]).distance(Point(P[k])) < 0.05: F[k - 1] = min(F[k - 1], F[k]); F[k + 1] = min(F[k + 1], F[k]); del P[k], F[k]
        else: k += 1
    return P, F

def inward(P, d):
    """The line moved d to its left, mitred."""
    n = [((a[1] - b[1]) / math.dist(a, b), (b[0] - a[0]) / math.dist(a, b)) for a, b in zip(P, P[1:])]; out = []
    for i, p in enumerate(P):
        a, b = n[max(0, i - 1)], n[min(len(n) - 1, i)]; m = (a[0] + b[0], a[1] + b[1]); l2 = max(0.6, m[0] ** 2 + m[1] ** 2)
        out.append((p[0] + 2 * m[0] / l2 * d, p[1] + 2 * m[1] / l2 * d))
    return out

def turn(P, i):
    """The cosine of the turn at P[i]: 1 straight on, -1 back."""
    (ax, ay), (bx, by), (cx, cy) = P[i - 1:i + 2]; a, b = (bx - ax, by - ay), (cx - bx, cy - by)
    return (a[0] * b[0] + a[1] * b[1]) / ((math.hypot(*a) * math.hypot(*b)) or 1)

def unfold(P, F):
    """A wall's line without the spurs it folds back from, in pieces where it turns too sharply for a mitre."""
    k = 1
    while k < len(P) - 1:
        # At an end the shorter leg goes; within, it is a spur.
        if turn(P, k) >= -0.85: k += 1; continue
        d = 0 if k == 1 and math.dist(*P[:2]) < math.dist(P[1], P[2]) else len(P) - 1 if k == len(P) - 2 and math.dist(P[-1], P[-2]) < math.dist(P[-2], P[-3]) else k
        F[max(0, d - 1)] = min(F[max(0, d - 1)], F[d]); del P[d], F[d]; k = max(1, k - 1)
    cuts = [0, *(k for k in range(1, len(P) - 1) if turn(P, k) < -0.5), len(P) - 1]
    return [(P[a:b + 1], F[a:b + 1]) for a, b in zip(cuts, cuts[1:])]

class Layout:
    """The faces, stairs and walls of a stop; `dem` is the model's ground (./ground.mjs --grid), `datum` its level 0."""
    def __init__(self, dem, datum, bank=2.3, islands=False):
        self.dem, self.datum, self.bank, self.islands = json.load(open(dem)), datum, bank, islands
        self.faces, self.stairs, self.mouths, self.open, self.walls, self.houses = [], [], [], [], [], []

    def ground(self, u, v):
        dem = self.dem
        x, y = (u - dem['u0']) / dem['s'], (v - dem['v0']) / dem['s']
        i, j = min(dem['n'] - 2, max(0, int(x))), min(dem['m'] - 2, max(0, int(y)))
        a, b, at = x - i, y - j, lambda i, j: dem['y'][j * dem['n'] + i]
        return (1 - a) * (1 - b) * at(i, j) + a * (1 - b) * at(i + 1, j) + (1 - a) * b * at(i, j + 1) + a * b * at(i + 1, j + 1) - self.datum

    def face(self, id, shape, y, **k):
        """A face; `sheer`: the ground outside it lies that far below, whatever the model has there; `drop`: at least so far."""
        self.faces.append({'id': id, 'poly': shape.buffer(0), 'y': y, **k})

    def flight(self, id, p, q, y0, y1, width, risers, bay=1.3, ref='', within=None):
        """A flight of steps in bays; `within` a road, across the whole of which it runs."""
        if within: (mx, my), l = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), math.dist(p, q); s = ((p[1] - q[1]) / l * 4, (q[0] - p[0]) / l * 4); width = LineString([(mx - s[0], my - s[1]), (mx + s[0], my + s[1])]).intersection(within).length
        else: width += 0.7 if width > 1.5 else 0
        n = max(1, round(math.dist(p, q) / bay)); d = ((q[0] - p[0]) / math.dist(p, q), (q[1] - p[1]) / math.dist(p, q)); w = (-d[1] * width / 2, d[0] * width / 2)
        at = lambda t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        for e in (p, q): self.mouths.append(LineString([(e[0] + w[0], e[1] + w[1]), (e[0] - w[0], e[1] - w[1])]).buffer(0.12, cap_style='flat'))
        for k in range(n):
            a, b = at(k / n), at((k + 1) / n)
            self.face(f'{id}-{k}', Polygon([(a[0] + w[0], a[1] + w[1]), (b[0] + w[0], b[1] + w[1]), (b[0] - w[0], b[1] - w[1]), (a[0] - w[0], a[1] - w[1])]) if not within else Polygon([(a[0] + 2 * w[0], a[1] + 2 * w[1]), (b[0] + 2 * w[0], b[1] + 2 * w[1]), (b[0] - 2 * w[0], b[1] - 2 * w[1]), (a[0] - 2 * w[0], a[1] - 2 * w[1])]).intersection(within), y0 + (y1 - y0) * (k + 1) / n, lo=y0 + (y1 - y0) * k / n, stair=id, over=0.15, thick=0.35, batter=0, stone='rustic')
        self.stairs.append(dict(id=id, **{'from': [*p, y0], 'to': [*q, y1]}, width=width, risers=risers, kind='steps', evidence='inferred', source='osm' if 'stair' in id else 'choice', ref=ref or 'A short flight between two platforms, where the levels need one'))

    def settle(self):
        """Each face without those before it; what is left in slivers goes to a neighbour."""
        taken, out = None, []
        for f in self.faces:
            g = f['poly'] if taken is None else f['poly'].difference(taken)
            taken = f['poly'] if taken is None else unary_union([taken, f['poly']]).buffer(0)
            parts = [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > (0.3 if f.get('stair') else 2.5) and not q.buffer(-0.35 if not f.get('stair') else -0.05).is_empty]
            for i, q in enumerate(parts): out.append({**f, 'id': f['id'] + (f'-{i + 1}' if len(parts) > 1 else ''), 'poly': q.simplify(0.04)})
        self.faces = out

    def close(self, width):
        """What is left open between the faces, up to `width` m across, goes to the face it borders on most."""
        site = unary_union([f['poly'].buffer(0.02) for f in self.faces])
        g = site.buffer(width / 2, join_style='mitre').buffer(-width / 2, join_style='mitre').difference(site)
        for q in sorted((q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 0.15), key=lambda q: -q.area):
            near = [(f['poly'].intersection(q.buffer(0.2)).area, -f['y'], f) for f in self.faces if not f.get('stair') and f['poly'].distance(q) < 0.1]
            if not near: continue
            f = max(near, key=lambda n: n[:2])[2]; rest = unary_union([o['poly'] for o in self.faces if o is not f])
            u = unary_union([f['poly'], q.buffer(0.06, join_style='mitre')]).difference(rest).buffer(0.01, join_style='mitre').buffer(-0.01, join_style='mitre')
            f['poly'] = (max(u.geoms, key=lambda p: p.area) if hasattr(u, 'geoms') else u).simplify(0.03)

    def outside(self):
        site = unary_union([f['poly'].buffer(0.04, join_style='mitre') for f in self.faces]).buffer(-0.04, join_style='mitre')
        return max(site.geoms, key=lambda g: g.area) if hasattr(site, 'geoms') and not self.islands else site

    def rise(self, l, rim, y, far=5):
        """How far the hillside `far` m outside the edge l stands over y."""
        out = []
        for t in (0.2, 0.5, 0.8):
            p, q, m = (l.interpolate(k, normalized=True) for k in (t - 0.05, t + 0.05, t)); d = p.distance(q); n = ((q.y - p.y) / d, -(q.x - p.x) / d)
            s = 1 if not Point(m.x + n[0] * 0.4, m.y + n[1] * 0.4).within(rim) else -1
            out.append(self.ground(m.x + s * n[0] * far, m.y + s * n[1] * far) - y)
        return sum(out) / 3

    def rims(self, rim):
        return [LineString(g.exterior.coords) for g in getattr(rim, 'geoms', [rim])]

    def banks(self, tread):
        """Where the hillside stands over the outermost faces, a bank of it held up behind a wall."""
        faces, rise = self.faces, self.rise
        rim = self.outside()
        ring, banks = unary_union(self.rims(rim)), []
        for f in faces:
            if f.get('stair') or f.get('sheer'): continue
            for l in lines(f['poly'].boundary.intersection(ring.buffer(0.09)).difference(unary_union(self.open).buffer(1.5))):
                if l.length > 9 and rise(l, rim, f['y']) > 2.5: banks.append({'id': f"bank-{f['id']}", 'poly': l.buffer(2.8, join_style='mitre', mitre_limit=1.5).difference(rim).difference(unary_union(self.open).buffer(2.4)), 'y': round(f['y'] + self.bank, 2), **tread, 'label': 'bank', 'evidence': 'inferred', 'source': 'choice', 'ref': 'The hillside held back behind the outermost terrace'})
        taken = rim.buffer(0.02)
        for f in sorted(banks, key=lambda f: -f['y']):
            g = f['poly'].difference(taken); taken = unary_union([taken, f['poly']])
            # (Its tails, too thin to stand on, are left to the hillside.)
            slim = g.buffer(-0.3, join_style='mitre').buffer(0.3, join_style='mitre')
            if g.area - slim.area > 0.4: g = slim
            for i, q in enumerate(q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > 2): faces.append({**f, 'id': f"{f['id']}{'' if i == 0 else f'-{i}'}", 'poly': q.simplify(0.04), 'bank': True})

    def hold(self):
        """The walls: one on every edge where a face stands over what is beside it, in the higher face; round a face they run on as one."""
        faces, walls, rise = self.faces, self.walls, self.rise
        MOUTHS, rim = unary_union(self.mouths), self.outside()
        ring, aprons, held, edges = unary_union(self.rims(rim)), [], {f['id']: [] for f in faces}, []
        for i, a in enumerate(faces):
            for b in faces[i + 1:]:
                if a.get('stair') and a.get('stair') == b.get('stair') or a['poly'].distance(b['poly']) > 0.06: continue
                hi, lo = (a, b) if a['y'] > b['y'] else (b, a)
                foot = lo.get('lo', lo['y'])
                if hi['y'] - foot < 0.12: continue
                # (A stair's mouth opens the edge it runs onto, not those it only touches at its corners.)
                edge = hi['poly'].boundary.intersection(lo['poly'].buffer(0.07)); mouths = [l.buffer(0.01) for l in lines(edge.intersection(MOUTHS)) if l.length > 0.45]
                for l in lines(edge.difference(unary_union(mouths)) if mouths else edge): held[hi['id']].append((l, foot - 0.5))
        for f in faces:
            for l in lines(f['poly'].boundary.intersection(ring.buffer(0.09))):
                for g in self.open:
                    if l.intersects(g): aprons += [dict(line=[*q.simplify(0.2).coords], w=1.6, y=f['y']) for q in lines(l) if q.intersects(g)]; l = l.difference(g)
                for l in lines(l):
                    if l.length < 0.3: continue
                    up = rise(l, rim, f['y'])
                    y = f['y'] + (-f['sheer'] if f.get('sheer') else min(up, -f['drop']) if f.get('drop') else 0.35 if f.get('bank') and up > 0.3 else max(-3.4 if f.get('kind') == 'platform' else -2.2, up if up < -0.3 else min(up, 1.2) if up > 0.5 else -0.3))
                    aprons.append(dict(line=[*l.simplify(0.2).coords], w=1.5, y=y)); edges.append((f, l))
        # (The ground beside an edge is drawn down by the lower edges next to it, so every outer edge has its wall.)
        for f, l in edges:
            near = [a['y'] for a in aprons if LineString(a['line']).distance(l) < 3]
            held[f['id']].append((l, min(near + [f['y']]) - 2.6))
        self.aprons = aprons
        for f in faces:
            for i, (P, F) in enumerate(runs(f['poly'], held[f['id']]) if held[f['id']] else []):
                P, F = tidy(P, F)
                if LineString(P).length < (0.2 if f.get('stair') else 0.5): continue
                t = f.get('thick', 0.6); W = inward(P, t / 2)
                for k in range(len(W) - 1, 0, -1):
                    if math.dist(W[k], W[k - 1]) < 0.12 and len(W) > 2: F[k - 1] = min(F[k], F[k - 1]); del W[k], F[k]
                # A return at an end no longer than the wall is thick is the wall's own end.
                while len(W) > 2 and math.dist(*W[:2]) < t and turn(W, 1) < 0.3: F[1] = min(F[:2]); del W[0], F[0]
                while len(W) > 2 and math.dist(*W[-2:]) < t and turn(W, len(W) - 2) < 0.3: F[-2] = min(F[-2:]); del W[-1], F[-1]
                for j, (W, F) in enumerate(unfold(W, F)):
                    if LineString(W).length < 0.2: continue
                    walls.append(dict(id=f"{f['id']}/{i}{'' if j == 0 else f'.{j}'}", kind='retaining' if f.get('kind') == 'platform' or f.get('stair') else 'terrace', line=W, thick=t, foot=F, head=f['y'] + f.get('over', 0.1), level=f['y'], batter=f.get('batter', 6),
                        stone=f.get('stone', 'rustic'), face='right', evidence=f.get('evidence', 'inferred'), source=f.get('source', 'osm'), ref=f.get('ref', 'Wall beside a stair')))
        self.mended = self.mend(held)

    def mend(self, held, reach=0.15):
        """A piece of wall on each stretch of an edge that ought to have one and was left without: beside a stair, at a corner, on a face's short side."""
        # (A free wall holds nothing up: only the walls of faces count, and those that go down as far.)
        lies = lambda w: (LineString(w['line']).buffer(w['thick'] / 2 + 0.12, cap_style='flat', join_style='mitre'), min(w['foot']))
        have = [lies(w) for w in self.walls if 'level' in w]
        def stone(l, foot): b = l.bounds; return unary_union([g for g, low in have if low < foot + 1.2 and g.bounds[0] <= b[2] and g.bounds[2] >= b[0] and g.bounds[1] <= b[3] and g.bounds[3] >= b[1]])
        n = 0
        for f in self.faces:
            r = LineString(f['poly'].exterior.coords if f['poly'].exterior.is_ccw else [*f['poly'].exterior.coords][::-1]); t = f.get('thick', 0.6)
            for l, foot in held[f['id']]:
                for q in lines(l.difference(stone(l, foot))):
                    if q.length < 0.2 or q.interpolate(0.5, normalized=True).distance(r) > 0.12: continue
                    a, b = sorted(r.project(Point(q.coords[k])) for k in (0, -1))
                    # (Round the ring's own beginning the stretch is the other way about.)
                    if b - a > r.length / 2: a, b = b, a + r.length
                    if not 0.1 < b - a < q.length * 2 + 0.5: continue
                    two = LineString([*r.coords, *r.coords[1:]]); a, b = (a - reach, b + reach) if a > reach else (a + r.length - reach, b + r.length + reach)
                    W = [*substring(two, a, min(b, two.length)).simplify(0.05).coords]
                    # (What turns a corner by a few centimetres is not a side of its own.)
                    while len(W) > 2 and math.dist(*W[:2]) < 0.2: del W[0]
                    while len(W) > 2 and math.dist(*W[-2:]) < 0.2: del W[-1]
                    W = [p for k, p in enumerate(W) if k in (0, len(W) - 1) or math.dist(p, W[k - 1]) > 0.12]
                    if len(W) < 2: continue
                    for W, F in ((inward(e, t / 2), [foot] * 2) for e in zip(W, W[1:])):  # (each side by itself: no mitre to run out)
                        if LineString(W).length < 0.2: continue
                        n += 1; self.walls.append(dict(id=f"{f['id']}/m{n}", kind='retaining' if f.get('kind') == 'platform' or f.get('stair') else 'terrace', line=W, thick=t, foot=F, head=f['y'] + f.get('over', 0.1), level=f['y'], batter=0,
                            stone=f.get('stone', 'rustic'), face='right', evidence=f.get('evidence', 'inferred'), source=f.get('source', 'osm'), ref=f.get('ref', 'Wall beside a stair'))); have.append(lies(self.walls[-1]))
        return n

    def bare(self, least=0.25):
        """Stretches of the outer edge that no wall stands on: [(length, x, y, face)], the longest first."""
        stone = unary_union([LineString(w['line']).buffer(w['thick'] / 2 + 0.12, cap_style='flat', join_style='mitre') for w in self.walls if 'level' in w])
        mouths = unary_union([g.buffer(0.3) for g in self.open])
        out = []
        for l in self.rims(self.outside()):
            for q in lines(l.difference(stone).difference(mouths)):
                if q.length > least: m = q.interpolate(0.5, normalized=True); out.append((round(q.length, 2), round(m.x, 1), round(m.y, 1), min(self.faces, key=lambda f: f['poly'].distance(m))['id']))
        return sorted(out, reverse=True)

    def house(self, id, c, floor, height, doors=(), windows=(), front=None, gable=True, pitch=55, ref='', source='osm', **more):
        mid = lambda i, t: tuple(a + (b - a) * t for a, b in zip(c[i], c[(i + 1) % 4]))
        op = [dict(type='door', at=mid(i, t), width=0.85, height=1.8) for i, t in doors]
        for i, n in windows:
            for k in range(n): op.append(dict(type='window', at=mid(i, (k + 0.7) / (n + 0.4)), width=0.5, height=0.85, sill=0.8))
        if front is not None: op.append(dict(type='front', at=mid(front, 0.5), width=round(math.dist(c[front], c[(front + 1) % 4]) - 1.7, 2), height=round(height - 0.32, 2)))
        if gable: op += [dict(type='window', gable=True, at=mid(i, 0.5), width=0.5, height=0.7, sill=height + 0.45) for i in (1, 3)]
        for i in (1, 3):
            for t in (0.28, 0.72): op.append(dict(type='niche', at=mid(i, t), width=0.42, height=0.55, sill=1.0, depth=0.26))
        r = lambda p: [round(p[0], 2), round(p[1], 2)]
        self.houses.append({**dict(id=id, outline=[r(p) for p in c], floor=floor, height=height, thick=0.65, batter=3, roof=dict(type='gable', pitch=pitch, eave=0.45, thatch='ichu'), openings=[{**o, 'at': r(o['at'])} for o in op], stone='coursed', evidence='inferred', source=source, ref=ref), **more})

    def write(self, out, head, water=(), rocks=(), roads=(), ends=(), fade=40, grain=None, open_too=()):
        """The plan, `head` first; what is said of it on the way out: how much of the site no face covers, and how far it stands from the hillside."""
        faces, walls, houses, aprons, rim = self.faces, self.walls, self.houses, self.aprons, self.outside()
        r2 = lambda ps: [[round(x, 2), round(y, 2)] for x, y in list(ps)[:-1]]
        floors = [dict(id=f['id'], kind=f['kind'], **({'label': f['label']} if f.get('label') else {}), outline=r2(f['poly'].exterior.coords), **({'holes': [r2(h.coords) for h in f['poly'].interiors]} if f['poly'].interiors else {}), y=f['y'], surface=f['surface'], **({'lay': True} if f['kind'] == 'platform' or f.get('lay') else {}), evidence=f['evidence'], source=f['source'], ref=f['ref']) for f in faces if not f.get('stair')]
        bays = [dict(outline=r2(f['poly'].exterior.coords), y=round(f['lo'], 2)) for f in faces if f.get('stair')]
        # Kept clear of forest: the site and a few metres about it.
        clear, left, core = [], self.outside().buffer(2), self.outside().buffer(-4)
        b = left.bounds
        spots = [c for c in (Point(x, y) for x in range(int(b[0]), int(b[2]) + 1, 5) for y in range(int(b[1]), int(b[3]) + 1, 5)) if core.contains(c)]
        # (Each time the spot that clears most; what a spot clears only ever shrinks, so only the top of the heap is measured again.)
        heap = [(-math.inf, k) for k in range(len(spots))]
        while heap:
            _, k = heapq.heappop(heap); area = spots[k].buffer(10, 4).intersection(left).area
            if heap and (-area, k) > heap[0]: heapq.heappush(heap, (-area, k)); continue
            disc = spots[k].buffer(10)
            if disc.intersection(left).area < 15: break
            clear.append([round(spots[k].x), round(spots[k].y), 10]); left = left.difference(disc); heapq.heappush(heap, (-area, k))
        clear += [list(c) for c in open_too]  # (small works apart from the rest, a cleared field)
        ids = {f['id'] for f in floors} | {w['id'] for w in walls}
        for h in houses: assert h['id'] not in ids, f"{h['id']}: a house and a floor or wall share an id"
        plan = {**head, 'model': dict(floor=self.datum, beds=dict(aprons=aprons, bays=bays, fade=fade), roofs=[], open=clear, **({'grain': grain} if grain else {}), **({'ends': list(ends)} if ends else {})),
            'buildings': houses, 'walls': walls, 'stairs': self.stairs, 'floors': floors, 'water': list(water), 'rocks': list(rocks), 'roads': list(roads)}
        R = lambda x: {k: R(v) for k, v in x.items()} if isinstance(x, dict) else [R(v) for v in x] if isinstance(x, (list, tuple)) else round(x, 2) if isinstance(x, float) else x
        J = lambda e: json.dumps(e if isinstance(e, dict) and 'lat' in e else R(e), ensure_ascii=False)
        body = ',\n'.join(f' {J(k)}: ' + ('[\n' + ',\n'.join('  ' + J(e) for e in v) + '\n ]' if isinstance(v, list) and v else J(v)) for k, v in plan.items())
        open(out, 'w').write('{\n' + body + '\n}\n')
        holes = sum(Polygon(h).area for g in getattr(rim, 'geoms', [rim]) for h in g.interiors)
        d = [a['y'] - self.ground(*a['line'][len(a['line']) // 2]) for a in aprons]
        print(f'open slivers {holes:.1f} m2; aprons over the hillside by {min(d):.1f} to {max(d):.1f} m')
        print(f'{len(faces)} faces ({sum(f["poly"].area for f in faces if not f.get("stair")):.0f} m2), {len(walls)} walls ({sum(LineString(w["line"]).length for w in walls):.0f} m), {len(aprons)} aprons, {len(houses)} houses')
        bare = self.bare()
        if self.mended: print(f'{self.mended} short pieces of wall added where an edge had none')
        if bare: print('outer edge without a wall:', *(f'{n} m at ({x}, {y}) {i};' for n, x, y, i in bare))

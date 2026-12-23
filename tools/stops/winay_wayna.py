#!/usr/bin/env python3
"""Lays out Wiñay Wayna and writes its plan (data/regions/urubamba/stops/winay-wayna.json).

    node tools/stops/ground.mjs --grid <dem.json> data/regions/urubamba/stops/winay-wayna.json
    python3 tools/stops/winay_wayna.py <dem.json> [out.json]

OpenStreetMap's terrace walls (ways 1422751190-1217) and building outlines
(1422751194-1197, 1214; ODbL) give the lines; Fejos (1944, Fig. 13 and pp.
49-50) what stood on them; the photographs (research/empire/2026-12-23-trail-stops.md)
how the platforms step, the rows of gables and the walls' heights. A 30 m
elevation model shows one even slope here, so each terrace keeps one level,
set near the model's mean along it.

The site is drawn as faces, each at one level; a retaining wall stands on
every edge between faces of different levels, and round the outside, where it
holds either the face or the hillside over it.
"""
import json, math, sys
from shapely.geometry import LineString, MultiLineString, Point, Polygon
from shapely.ops import linemerge, unary_union

DATUM = 2600
dem = json.load(open(sys.argv[1]))
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/regions/urubamba/stops/winay-wayna.json'

def ground(u, v):
    x, y = (u - dem['u0']) / dem['s'], (v - dem['v0']) / dem['s']
    i, j = min(dem['n'] - 2, max(0, int(x))), min(dem['m'] - 2, max(0, int(y)))
    a, b, at = x - i, y - j, lambda i, j: dem['y'][j * dem['n'] + i]
    return (1 - a) * (1 - b) * at(i, j) + a * (1 - b) * at(i + 1, j) + (1 - a) * b * at(i, j + 1) + a * b * at(i + 1, j + 1) - DATUM

# --- The lower group's frame: a along the rows of houses, south-east; b from the front wall into the hill.
O, E1, E2 = (23.4, -11.1), (0.798, -0.603), (-0.603, -0.798)
L = lambda a, b: (O[0] + a * E1[0] + b * E2[0], O[1] + a * E1[1] + b * E2[1])
poly = lambda *p: Polygon([L(*q) for q in p])

# --- The traced terrace walls, north to south; the points after `None` carry a line on behind the houses (inferred).
T = {
    1213: [(-48.7, 55.4), (-52.7, 48.4), (-58.6, 34.6), (-64.8, 16.9), (-66.9, 1.6)],
    1212: [(-43.0, 51.4), (-47.8, 43.0), (-53.6, 30.1), (-58.1, 13.9), (-59.3, 2.0)],
    1211: [(-37.4, 49.4), (-40.7, 43.5), (-46.8, 30.5), (-51.3, 15.9), (-53.4, 3.0)],
    1210: [(-32.1, 45.8), (-40.7, 28.8), (-45.8, 16.2), (-47.0, 4.6)],
    1209: [(-26.5, 44.1), (-31.6, 33.9), (-36.1, 24.8), (-38.7, 15.6), (-40.7, 5.5)],
    1190: [(1.8, 73.5), (-8.3, 64.2), (-15.6, 52.3), (-22.9, 37.9), (-31.2, 18.9), (-34.9, 5.2), (-34.9, 1.2), (-30.4, -13.3), (-24.8, -25.9), None, (-25.5, -33), (-29, -37), (-38, -35)],
    1191: [(8.8, 69.5), (-2.8, 60.8), (-3.5, 58.4), (-7.0, 54.1), (-18.1, 37.2), (-24.3, 22.8), (-28.0, 12.9), (-28.9, -1.6), (-25.5, -15.1), (-20.4, -26.0),
           (-19.1, -28.9), (-18.3, -31.5), (-18.8, -34.5), (-19.1, -37.5), (-21.6, -40.7), (-25.1, -42.6), (-30.4, -42.6), (-38.9, -41.6)],
    1192: [(13.6, 65.2), (10.2, 64.0), (5.5, 61.0), (-1.7, 54.5), (-9.4, 43.1), (-15.9, 30.4), (-22.7, 13.0), (-23.4, 1.0), (-21.9, -9.8), (-17.8, -20.9), (-13.6, -28.2), (-12.7, -32.0),
           (-12.7, -34.3), (-14.7, -38.4), (-20.3, -44.4), (-26.1, -46.4), (-36.0, -46.0)],
    1193: [(13.4, 61.6), (4.0, 54.5), (-3.7, 44.8), (-11.5, 30.1), (-17.3, 12.8), (-18.0, -0.4), (-15.2, -15.8), (-10.3, -27.1), (-8.6, -30.7), (-7.7, -34.1), (-7.7, -37.1), (-11.2, -42.6), (-17.6, -49.4), (-23.7, -51.5)],
    1198: [(16.2, 55.2), (14.4, 53.6), (8.7, 49.1), (3.2, 43.8), (-1.5, 37.1), (-5.5, 25.4), (-9.9, 9.8), (-11.4, -1.2), (-10.2, -12.3), (-6.5, -21.8), (-2.4, -29.4), (-1.2, -32.4), (-1.1, -36.0), (-4.1, -41.1), (-9.6, -46.4)],
    1199: [(21.5, 52.4), (17.2, 48.9), (12.6, 45.7), (5.3, 37.9), (0.0, 27.4), (-3.4, 15.3), (-5.3, 5.1), (-5.5, -4.5), (-3.7, -13.3), (-0.3, -22.1), (3.2, -29.6), (4.2, -32.5), (4.0, -37.5), (0.5, -42.2), (-3.4, -45.6)],
    1201: [(27.3, 50.8), (20.8, 43.7), (13.4, 36.8), (5.7, 25.3), (1.4, 9.5), (0.4, -2.8), (2.1, -10.0), (5.3, -19.0), (9.0, -28.1), (10.3, -32.6), (10.4, -35.2), (9.5, -38.9), (5.1, -45.6)],
    1203: [(32.8, 47.1), (30.1, 43.9), (24.5, 40.0), (19.0, 35.9), (12.2, 27.1), (8.5, 17.3), (6.5, 3.3), (7.1, -7.4), (10.9, -17.0), (14.1, -25.1), (15.3, -28.8)],
    1204: [(40.2, 44.0), (37.1, 40.5), (31.7, 36.4), (23.7, 28.5), (18.4, 20.6), (15.6, 13.1), (13.8, 2.8), (14.3, -6.0), (16.9, -12.4), None, L(0, 5.5), L(20, 6), L(43, 6)],
    1205: [(45.6, 41.2), (39.4, 36.1), (31.3, 29.8), (25.7, 22.0), (22.2, 12.9), (21.3, -3.1), (23.9, -9.6), None, L(1.5, 1), L(20, 1), L(43.5, 3.5)],
    1206: [(48.5, 38.7), (43.2, 35.0), (38.1, 30.3), (33.5, 24.5), (29.3, 17.6), (26.9, 7.7), (27.0, -0.6), (28.4, -6.3), (31.0, -11.3), (36.0, -15.4), (60.1, -33.1)],
    1207: [(50.6, 34.9), (46.9, 32.2), (41.9, 27.5), (36.7, 20.2), (33.3, 9.7), (32.3, 0.6), (35.3, -5.8), (40.1, -11.5), (49.4, -18.2), (63.9, -29.2)],
    1208: [(51.8, 29.4), (46.1, 24.7), (42.0, 19.4), (39.2, 12.6), (38.4, 6.6), (38.8, -0.6), (42.2, -5.2), (47.3, -10.0), (55.2, -15.8), (64.8, -23.4)],
    1215: [(53.6, 23.6), (49.6, 20.9), (46.3, 16.2), (44.4, 10.3), (44.1, 4.4), (45.5, 0.1), (49.5, -3.5), (57.9, -11.0), (72.9, -21.7)],
    1216: [(54.5, 18.1), (52.0, 14.9), (50.3, 10.4), (50.5, 6.0), (51.9, 2.2), (56.8, -2.2), (65.1, -9.2), (72.6, -14.0), (80.4, -20.9)],
    1217: [(58.2, 13.2), (56.8, 9.9), (57.3, 6.7), (64.6, -0.3), (82.6, -13.8), (88.2, -19.4)],
}
line = lambda k: [p for p in T[k] if p]
# The level of the tread each wall holds.
Y = {1213: 92.2, 1212: 86.7, 1211: 81.2, 1210: 75.7, 1209: 70.2, 1190: 61.2, 1191: 56.7, 1192: 52.1, 1193: 47.6, 1198: 43.1, 1199: 38.5, 1201: 34, 1203: 29.6, 1204: 25.4, 1205: 21.2,
     1206: 16.8, 1207: 12.2, 1208: 7.4, 1215: 2.2, 1216: -2.8, 1217: -7.8}

def between(p, q, t=0.5, n=60):
    a, b = LineString(p), LineString(q)
    return [tuple(x + (y - x) * t for x, y in zip(a.interpolate(k / n, normalized=True).coords[0], b.interpolate(k / n, normalized=True).coords[0])) for k in range(n + 1)]

faces = []  # later faces give way to earlier ones
def face(id, shape, y, **k):
    faces.append({'id': id, 'poly': shape.buffer(0), 'y': y, **k})

fj = dict(evidence='inferred', source='osm')
WAY = 'ways 1422751190-1217 and building outlines 1422751194-1197, 1214; steps between the platforms from photographs'
platform = dict(kind='platform', surface='earth', thick=0.75, over=0.5, stone='coursed', ref=WAY, **fj)

# --- Stairs: bays of their own among the faces; `flight` also gives the steps ---
stairs, mouths = [], []
def flight(id, p, q, y0, y1, width, risers, bay=1.3, ref=''):
    width += 0.7 if width > 1.5 else 0
    n = max(1, round(math.dist(p, q) / bay)); d = ((q[0] - p[0]) / math.dist(p, q), (q[1] - p[1]) / math.dist(p, q)); w = (-d[1] * width / 2, d[0] * width / 2)
    at = lambda t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
    for e in (p, q): mouths.append(LineString([(e[0] + w[0], e[1] + w[1]), (e[0] - w[0], e[1] - w[1])]).buffer(0.12, cap_style='flat'))
    for k in range(n):
        a, b = at(k / n), at((k + 1) / n)
        face(f'{id}-{k}', Polygon([(a[0] + w[0], a[1] + w[1]), (b[0] + w[0], b[1] + w[1]), (b[0] - w[0], b[1] - w[1]), (a[0] - w[0], a[1] - w[1])]), y0 + (y1 - y0) * (k + 1) / n, lo=y0 + (y1 - y0) * k / n, stair=id, over=0.15, thick=0.35, stone='rustic')
    stairs.append(dict(id=id, **{'from': [*p, y0], 'to': [*q, y1]}, width=width, risers=risers, kind='steps', evidence='inferred', source='osm' if 'stair' in id else 'choice', ref=ref or 'A short flight between two platforms, where the levels need one'))

LONG = dict(p=(11.3, -32.6), q=(-22.0, -32.6), y0=29.6, y1=61.2)
flight('long-stair', width=1.7, risers=144, ref='Way 91537674; Fejos p. 49 and Fig. 13: the long stair between the two groups', **LONG)
flight('house-stair', L(5.5, 14.4), L(5.5, 20.6), 25.4, 29.6, 1.7, 20, ref='Way 91537674; the stair beside the tall houses (photographs)')
flight('steps-a', L(18, 11.3), L(18, 13.1), 23.6, 25.4, 1.0, 8)
flight('steps-b', L(18.6, 6.5), L(18.6, 8.2), 22, 23.6, 1.0, 7)
flight('steps-c', L(34.4, 17), L(34.4, 19), 23.6, 25.5, 1.0, 9)
flight('steps-d', L(33.6, 23.2), L(31.6, 23.2), 25.5, 27.5, 1.0, 9)
flight('steps-e', L(21.5, 25.1), L(19.4, 25.1), 27.5, 29.6, 1.1, 10)
flight('steps-f', L(52.4, 12.9), L(50.9, 12.9), 22, 23.6, 1.0, 7)
flight('steps-g', (-40.0, -34.4), (-42.0, -35.9), 61.2, 63.4, 1.0, 10)

# --- The baths, a bay to each, beside the long stair ---
BATHS, water = 10, []
stair_at = lambda u: LONG['y0'] + (LONG['y1'] - LONG['y0']) * (LONG['p'][0] - u) / (LONG['p'][0] - LONG['q'][0])
for k in range(BATHS):
    u0 = -19.2 + 2.7 * k; y = round(stair_at(u0 + 1.35), 2)
    face(f'bath-{k + 1}', Polygon([(u0, -33.8), (u0 + 2.7, -33.8), (u0 + 2.7, -36.6), (u0, -36.6)]), y, kind='path', label='floor of the baths', surface='paved', lay=True, thick=0.6, over=0.02, batter=4, stone='fine-coursed', evidence='sourced', source='fejos1944', ref='P. 49 and Fig. 13: a row of ten baths beside the stair; the size of the stalls inferred')
    water.append(dict(id=f'bath-{k + 1}', kind='fountain', at=[round(u0 + 0.75, 2), -35.25], size=[1.0, 0.9], bearing=90, wall=0.65, run=2.6, y=y, depth=0.1, spout=1.55, evidence='sourced', source='fejos1944', ref='P. 49 and Fig. 13: ten baths beside the stair', fills=[dict(fields=['size', 'depth', 'y', 'spout'], evidence='inferred', why='walled stalls stepped with the stair, one spout each, as at Machu Picchu')]))

# --- The lower group's platforms ---
face('front', poly((0, 0), (20.9, 0), (19.3, 6.5), (-3.25, 6.5)), 22, **{**platform, 'over': 0.55})
face('second', poly((-3.25, 6.5), (19.3, 6.5), (21, 2.4), (52.4, 2.0), (52.4, 15.4), (43.4, 15.4), (43.4, 17), (33.6, 17), (32.6, 11.3), (-5.65, 11.3)), 23.6, **{**platform, 'over': 0.5})
face('alley', poly((-5.65, 11.3), (22, 11.3), (22, 14.4), (-1.5, 14.4)), 25.4, **{**platform, 'over': 0.12, 'kind': 'path'})
face('landing', poly((3.0, 20.6), (6.9, 20.6), (6.9, 26.6), (2.4, 26.6)), 29.6, **{**platform, 'over': 0.15, 'kind': 'path'})
face('tall-houses', poly((6.4, 14.4), (21.5, 14.4), (21.5, 26.6), (6.9, 26.6), (6.9, 20.6), (6.4, 20.6)), 29.6, **{**platform, 'over': 0.05})
face('south-houses', poly((21.5, 14.4), (22, 14.4), (22, 11.3), (32.6, 11.3), (33.6, 17), (33.6, 25.3), (21.5, 26.6)), 27.5, **{**platform, 'over': 0.05})
face('south-east', poly((33.6, 17), (43.4, 17), (43.4, 22), (33.6, 25.3)), 25.5, **{**platform, 'over': 0.05})
face('lookout', poly((52.4, 2.4), (56.4, 2.8), (59.6, 5), (60.8, 8.2), (59.6, 11.6), (56.4, 14), (52.4, 14.4)), 22, **{**platform, 'surface': 'grass', 'over': 0.6})

# --- The upper group ---
face('upper', Polygon([(-34.5, -20.5), (-42.2, -32.5), (-38.2, -37.6), (-27.0, -41.4), (-21.9, -36.8), (-22.0, -31.0), (-23.4, -28.2), (-24.8, -25.9), (-28.2, -23.2)]), 61.2, **{**platform, 'over': 0.7, 'stone': 'fine-polygonal'})
face('upper-back', Polygon([(-42.2, -32.5), (-39.5, -28.3), (-48.6, -23.4), (-55.6, -33.6), (-48.4, -42.2), (-41.0, -38.6), (-38.2, -37.6)]), 63.4, **{**platform, 'over': 0.1})

# --- The way along the head of the bowl, and the treads ---
A = LineString(line(1190)[:9]); W = A.offset_curve(-3.6)
W = list(W.coords) if Point(W.coords[0]).distance(Point(A.coords[0])) < 6 else list(W.coords)[::-1]
face('way', Polygon([*A.coords, *W[::-1]]), 61.2, kind='path', label='way', surface='earth', thick=0.7, over=0.12, stone='rustic', evidence='sourced', source='osm', ref='Way 847023886: the path runs in along the head of the terraces')
tread = dict(kind='terrace', surface='grass', thick=0.6, over=0.1, stone='rustic', evidence='sourced', source='osm', ref='Ways 1422751190-1217; Fejos p. 49: over forty terraces')
def zone(k, p, q, yp, yq, mid=True):
    """The ground between the wall p (holding yp) and the wall q below it, with one more terrace between them."""
    if not mid: face(f't{k}', Polygon([*p, *q[::-1]]), yq, **tread); return
    m = between(p, q)
    face(f't{k}a', Polygon([*p, *m[::-1]]), round((yp + yq) / 2, 2), **{**tread, 'evidence': 'inferred', 'ref': 'A terrace between two traced walls, which stand twice the height of those in photographs apart'})
    face(f't{k}b', Polygon([*m, *q[::-1]]), yq, **tread)

zone('1190w', line(1209), W, Y[1209], 64.2)
up = [1213, 1212, 1211, 1210, 1209]
for a, b in zip(up, up[1:]): zone(b, line(a), line(b), Y[a], Y[b])
low = [1190, 1191, 1192, 1193, 1198, 1199, 1201, 1203, 1204, 1205, 1206, 1207, 1208, 1215, 1216, 1217]
inner = [L(8, 15), L(22, 15), L(33, 14), L(50, 12)]  # 1203 on behind the lower group's houses,
outer = [(15.9, -33), (15.3, -39.5), (11.4, -43.2), (8.4, -47.4)]  # and round them, as way 1422751202
for a, b in zip(low, low[1:]):
    p, q = line(a) + (inner if a == 1203 else []), line(b) + (outer if b == 1203 else [])
    zone(b, p, q, Y[a], Y[b], a != 1190)

# --- Each face without those before it; what is left in slivers goes to a neighbour ---
taken, out = None, []
for f in faces:
    g = f['poly'] if taken is None else f['poly'].difference(taken)
    taken = f['poly'] if taken is None else unary_union([taken, f['poly']]).buffer(0)
    parts = [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > (0.3 if f.get('stair') else 2.5) and not q.buffer(-0.35 if not f.get('stair') else -0.05).is_empty]
    for i, q in enumerate(parts): out.append({**f, 'id': f['id'] + (f'-{i + 1}' if len(parts) > 1 else ''), 'poly': q.simplify(0.04)})
faces = out

# --- Where the hillside stands over the outermost faces, a bank of it held up behind a wall ---
OPEN = [Point(0.2, 75.0).buffer(1.5)]  # where the way comes in
def lines(g):
    ls = [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'LineString' and q.length > 0.02]
    if not ls: return []
    m = linemerge(MultiLineString(ls)) if len(ls) > 1 else ls[0]
    return list(m.geoms) if hasattr(m, 'geoms') else [m]
def outside():
    site = unary_union([f['poly'].buffer(0.04, join_style='mitre') for f in faces]).buffer(-0.04, join_style='mitre')
    return max(site.geoms, key=lambda g: g.area) if hasattr(site, 'geoms') else site
def rise(l, rim, y, far=5):
    """How far the hillside `far` m outside the edge l stands over y."""
    out = []
    for t in (0.2, 0.5, 0.8):
        p, q, m = (l.interpolate(k, normalized=True) for k in (t - 0.05, t + 0.05, t)); d = p.distance(q); n = ((q.y - p.y) / d, -(q.x - p.x) / d)
        s = 1 if not Point(m.x + n[0] * 0.4, m.y + n[1] * 0.4).within(rim) else -1
        out.append(ground(m.x + s * n[0] * far, m.y + s * n[1] * far) - y)
    return sum(out) / 3
BANK, rim = 2.3, outside()
ring, banks = LineString(rim.exterior.coords), []
for f in faces:
    if f.get('stair'): continue
    for l in lines(f['poly'].boundary.intersection(ring.buffer(0.09)).difference(unary_union(OPEN).buffer(1.5))):
        if l.length > 9 and rise(l, rim, f['y']) > 2.5: banks.append({'id': f"bank-{f['id']}", 'poly': l.buffer(2.8, join_style='mitre', mitre_limit=1.5).difference(rim), 'y': round(f['y'] + BANK, 2), **tread, 'label': 'bank', 'evidence': 'inferred', 'source': 'choice', 'ref': 'The hillside held back behind the outermost terrace'})
taken = rim.buffer(0.02)
for f in sorted(banks, key=lambda f: -f['y']):
    g = f['poly'].difference(taken); taken = unary_union([taken, f['poly']])
    for i, q in enumerate(q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > 2): faces.append({**f, 'id': f"{f['id']}{'' if i == 0 else f'-{i}'}", 'poly': q.simplify(0.04), 'bank': True})

# --- The walls: one on every edge where a face stands over what is beside it, in the higher face; round a face they run on as one ---
MOUTHS, rim = unary_union(mouths), outside()
ring, aprons, held, edges = LineString(rim.exterior.coords), [], {f['id']: [] for f in faces}, []
for i, a in enumerate(faces):
    for b in faces[i + 1:]:
        if a.get('stair') and a.get('stair') == b.get('stair') or a['poly'].distance(b['poly']) > 0.06: continue
        hi, lo = (a, b) if a['y'] > b['y'] else (b, a)
        foot = lo.get('lo', lo['y'])
        if hi['y'] - foot < 0.12: continue
        for l in lines(hi['poly'].boundary.intersection(lo['poly'].buffer(0.07)).difference(MOUTHS)): held[hi['id']].append((l, foot - 0.5))
for f in faces:
    for l in lines(f['poly'].boundary.intersection(ring.buffer(0.09))):
        for g in OPEN:
            if l.intersects(g): aprons.append(dict(line=[*l.simplify(0.2).coords], w=1.6, y=f['y'])); l = l.difference(g)
        for l in lines(l):
            if l.length < 0.3: continue
            up = rise(l, rim, f['y'])
            y = f['y'] + (0.35 if f.get('bank') and up > 0.3 else max(-3.4 if f['kind'] == 'platform' else -2.2, up if up < -0.3 else min(up, 1.2) if up > 0.5 else -0.3))
            aprons.append(dict(line=[*l.simplify(0.2).coords], w=1.5, y=y)); edges.append((f, l))
# (The ground beside an edge is drawn down by the lower edges next to it, so every outer edge has its wall.)
for f, l in edges:
    near = [a['y'] for a in aprons if LineString(a['line']).distance(l) < 3]
    held[f['id']].append((l, min(near + [f['y']]) - 2.6))

walls = []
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
for f in faces:
    for i, (P, F) in enumerate(runs(f['poly'], held[f['id']]) if held[f['id']] else []):
        P, F = tidy(P, F)
        if LineString(P).length < (0.2 if f.get('stair') else 0.5): continue
        t = f.get('thick', 0.6); W = inward(P, t / 2)
        for k in range(len(W) - 1, 0, -1):
            if math.dist(W[k], W[k - 1]) < 0.12 and len(W) > 2: F[k - 1] = min(F[k], F[k - 1]); del W[k], F[k]
        walls.append(dict(id=f"{f['id']}/{i}", kind='retaining' if f.get('kind') == 'platform' or f.get('stair') else 'terrace', line=W, thick=t, foot=F, head=f['y'] + f.get('over', 0.1), level=f['y'], batter=f.get('batter', 6),
            stone=f.get('stone', 'rustic'), face='right', evidence=f.get('evidence', 'inferred'), source=f.get('source', 'osm'), ref=f.get('ref', 'Wall beside a stair')))

# --- The houses: corners [front left, front right, back right, back left]; at, a point on the wall ---
houses = []
def house(id, c, floor, height, doors=(), windows=(), front=None, gable=True, pitch=55, plaster=None, ref='', cells=1):
    mid = lambda i, t: tuple(a + (b - a) * t for a, b in zip(c[i], c[(i + 1) % 4]))
    op = [dict(type='door', at=mid(i, t), width=0.85, height=1.8) for i, t in doors]
    for i, n in windows:
        for k in range(n): op.append(dict(type='window', at=mid(i, (k + 0.7) / (n + 0.4)), width=0.5, height=0.85, sill=0.8))
    if front is not None: op.append(dict(type='front', at=mid(front, 0.5), width=round(math.dist(c[front], c[(front + 1) % 4]) - 1.7, 2), height=round(height - 0.32, 2)))
    if gable: op += [dict(type='window', gable=True, at=mid(i, 0.5), width=0.5, height=0.7, sill=height + 0.45) for i in (1, 3)]
    for i in (1, 3):
        for t in (0.28, 0.72): op.append(dict(type='niche', at=mid(i, t), width=0.42, height=0.55, sill=1.0, depth=0.26))
    r = lambda p: [round(p[0], 2), round(p[1], 2)]
    houses.append(dict(id=id, outline=[r(p) for p in c], floor=floor, height=height, thick=0.65, batter=3, roof=dict(type='gable', pitch=pitch, eave=0.45, thatch='ichu'), openings=[{**o, 'at': r(o['at'])} for o in op], stone='coursed', evidence='inferred', source='osm', ref=ref))
box = lambda a0, a1, b0, b1: [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)]
row = 'Building outlines 1422751195 and 1422751214; Fejos p. 50: rooms on terraces, gabled at the sides, windows to the canyon in the outer wall, open to a passage behind'
house('front-1', box(3.6, 11.3, 1.8, 5.6), 22, 2.2, windows=[(0, 5)], front=2, ref=row)
house('front-2', box(12.3, 20.0 - 0.6, 1.8, 5.6), 22, 2.2, windows=[(0, 5)], front=2, ref=row)
house('second-1', box(0.2, 8.1, 6.95 + 0.35, 10.6), 23.6, 2.2, windows=[(0, 5)], front=2, ref=row)
house('second-2', box(9.1, 17.0, 7.3, 10.6), 23.6, 2.2, windows=[(0, 5)], front=2, ref=row)
house('third-1', box(24.2, 32.2, 4.2, 8.1), 23.6, 2.2, windows=[(0, 5)], front=2, ref=row)
house('third-2', box(33.2, 41.2, 4.2, 8.1), 23.6, 2.2, windows=[(0, 5)], front=2, ref=row)
house('east', [L(45.2, 11.2), L(45.2, 3.4), L(50.9, 3.4), L(50.9, 11.2)], 23.6, 2.5, doors=[(0, 0.4)], windows=[(2, 3)], ref='Building outline 1422751214; Fejos p. 50: the house at the end of the spur, windows to the canyon')
tall = 'Building outlines 1422751196 and 1422751197; Fejos p. 50: the south side, houses of a tall room under steep gables'
house('tall-1', [L(13.0, 15.0), L(13.0, 23.4), L(7.4, 23.4), L(7.4, 15.0)], 29.6, 2.9, doors=[(0, 0.6)], ref=tall)
house('tall-2', [L(14.4, 23.4), L(14.4, 15.0), L(20.0, 15.0), L(20.0, 23.4)], 29.6, 2.9, doors=[(0, 0.4)], ref=tall)
house('south-1', [L(26.6, 14.6), L(26.6, 22.3), L(22.5, 22.3), L(22.5, 14.6)], 27.5, 2.6, doors=[(0, 0.6)], ref=tall)
house('south-2', [L(28.1, 21.2), L(28.1, 13.4), L(32.2, 13.4), L(32.2, 21.2)], 27.5, 2.6, doors=[(0, 0.4)], ref=tall)
house('south-3', box(35.7, 42.6, 17.9, 21.2), 25.5, 2.4, doors=[(0, 0.35)], ref=tall)
great = 'Building outline 1422751194; Fejos p. 50 and Fig. 13'
house('great', [(-34.95, -33.5), (-29.6, -25.1), (-34.6, -21.8), (-40.0, -30.2)], 61.2, 3.0, doors=[(0, 0.3), (0, 0.7)], ref=great + ': the large house of the upper group, two doorways to the court')
house('upper-hall', [(-24.8, -36.1), (-33.3, -33.2), (-34.6, -37.2), (-26.1, -40.1)], 61.2, 2.7, front=0, windows=[(2, 4)], ref=great + ': the building open to the court; its outer end is curved in the plan, square here')
house('back-1', [(-44.5, -32.9), (-41.6, -29.6), (-46.2, -25.8), (-49.1, -29.1)], 63.4, 2.4, doors=[(0, 0.5)], ref='Fejos Fig. 13: small rooms behind the upper group')
house('back-2', [(-48.9, -38.7), (-45.4, -34.4), (-48.9, -31.5), (-52.4, -35.8)], 63.4, 2.4, doors=[(0, 0.5)], ref='Fejos Fig. 13: small rooms behind the upper group')

# --- Walls that stand free: the gate at the stair's head, the baths' screens ---
walls.append(dict(id='gate', kind='gate', line=[[-23.3, -30.6], [-23.3, -34.7]], thick=0.8, foot=60.6, head=64.1, batter=4, stone='fine-coursed', door=dict(at=[-23.3, -32.6], width=1.15, height=2.15, jambs='double'), y=61.2, evidence='sourced', source='fejos1944', ref='P. 50 and Fig. 13: the gateway with a double jamb at the head of the stair'))
for w in water:
    u, y = w['at'][0] - 0.75, w['y']
    walls.append(dict(id=w['id'] + '-screen', kind='enclosure', line=[[round(u + 0.05, 2), -34.02], [round(u + 1.55, 2), -34.02]], thick=0.35, foot=round(y - 1.6, 2), head=round(y + 1.15, 2), batter=0, stone='fine-coursed', evidence='inferred', source='fejos1944', ref='Fig. 13: the side walls of the bath stalls'))

r2 = lambda ps: [[round(x, 2), round(y, 2)] for x, y in list(ps)[:-1]]
floors = [dict(id=f['id'], kind=f['kind'], **({'label': f['label']} if f.get('label') else {}), outline=r2(f['poly'].exterior.coords), **({'holes': [r2(h.coords) for h in f['poly'].interiors]} if f['poly'].interiors else {}), y=f['y'], surface=f['surface'], **({'lay': True} if f['kind'] == 'platform' or f.get('lay') else {}), evidence=f['evidence'], source=f['source'], ref=f['ref']) for f in faces if not f.get('stair')]
bays = [dict(outline=r2(f['poly'].exterior.coords), y=round(f['lo'], 2)) for f in faces if f.get('stair')]

# Kept clear of forest: the site and a few metres about it.
clear, left, core = [], outside().buffer(2), outside().buffer(-4)
b = left.bounds
spots = [c for c in (Point(x, y) for x in range(int(b[0]), int(b[2]) + 1, 5) for y in range(int(b[1]), int(b[3]) + 1, 5)) if core.contains(c)]
while True:
    best = max(spots, key=lambda c: c.buffer(10, 4).intersection(left).area); disc = best.buffer(10)
    if disc.intersection(left).area < 15: break
    clear.append([round(best.x), round(best.y), 10]); left = left.difference(disc)

plan = dict(id='winay-wayna', name='Wiñay Wayna', frame='machu-picchu', origin=dict(lat=-13.192952, lon=-72.536558, bearing=0, datum=DATUM),
    about='Terraced settlement on a spur above the Urubamba, the last large stop before Intipunku: a bowl of curved terraces, an upper group behind a gateway, a long stair with ten baths, and a lower group of gabled houses in stepped rows with a lookout at its end. Written by tools/stops/winay_wayna.py: the lines from OpenStreetMap (ODbL), what stood on them from Fejos (1944), the steps between platforms from photographs; levels inferred. Local v is north.',
    inUse='May 1520: in use; a station on the road to Machu Picchu with many baths (inferred; Fejos reports Cuzco Plain ware on the surface).',
    model=dict(floor=DATUM, beds=dict(aprons=aprons, bays=bays, fade=40), roofs=[], open=clear),
    buildings=houses, walls=walls, stairs=stairs, floors=floors, water=water, rocks=[],
    roads=[dict(id='way', line=[[1, 83], [-0.1, 77.5], [0.2, 74.9]], width=1.6, surface='paved', y1=61.2, evidence='sourced', source='osm', ref='Way 847023886: the path from the trail')])
R = lambda x: {k: R(v) for k, v in x.items()} if isinstance(x, dict) else [R(v) for v in x] if isinstance(x, (list, tuple)) else round(x, 2) if isinstance(x, float) else x
J = lambda e: json.dumps(e if isinstance(e, dict) and 'lat' in e else R(e), ensure_ascii=False)
body = ',\n'.join(f' {J(k)}: ' + ('[\n' + ',\n'.join('  ' + J(e) for e in v) + '\n ]' if isinstance(v, list) and v else J(v)) for k, v in plan.items())
open(OUT, 'w').write('{\n' + body + '\n}\n')
holes = sum(Polygon(h).area for h in rim.interiors)
d = [a['y'] - ground(*a['line'][len(a['line']) // 2]) for a in aprons]
print(f'open slivers {holes:.1f} m2 in {len(rim.interiors)}; aprons over the hillside by {min(d):.1f} to {max(d):.1f} m')
print(f'{len(faces)} faces ({sum(f["poly"].area for f in faces if not f.get("stair")):.0f} m2), {len(walls)} walls ({sum(LineString(w["line"]).length for w in walls):.0f} m), {len(aprons)} aprons, {len(houses)} houses')

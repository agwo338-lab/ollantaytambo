#!/usr/bin/env python3
"""Lays out Patallaqta and writes its plan (data/regions/urubamba/stops/patallaqta.json).

    node tools/stops/ground.mjs --grid <dem.json> data/regions/urubamba/stops/patallaqta.json
    python3 tools/stops/patallaqta.py <dem.json> [out.json]

No measured plan is open. Traced are 31 houses and the two walls along the
river (OpenStreetMap). Photographs from the slope across the river
(Flickr 4288286697, 15548006764) give the rest: about fourteen terraces round
the spur, cut by one straight stair with a boulder at its foot; a broad field
below them, sloping, with a few low walls; a berm between the river walls; on
the top terrace the block of houses, behind it a high wall with a second block,
and a third at the north end; the round Pulpituyoq on its rock.
Plan metres: u east, v north. Terraces lie along the contours of the model's
ground (45 m), so that each is level.
"""
import math, sys
import numpy as np
from scipy.ndimage import gaussian_filter
import contourpy
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union
from layout import Layout, between

DATUM = 2608.1
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/regions/urubamba/stops/patallaqta.json'
site = Layout(sys.argv[1], DATUM, islands=True)
face, flight, house, walls, H = site.face, site.flight, site.house, site.walls, site.ground
G = lambda *p: Polygon(p)
PH = 'Photographs from across the river (Flickr 4288286697, 15548006764)'
IN = dict(evidence='inferred', source='photos')
tread = dict(kind='terrace', surface='grass', thick=0.7, over=0.12, batter=8, stone='rustic', ref=PH + ': about fourteen terraces round the spur; their lines here the contours of the model\'s ground', **IN)
yard = dict(kind='platform', surface='earth', thick=0.65, over=1.15, batter=5, stone='rustic', **IN)
berm = dict(kind='terrace', surface='grass', thick=0.9, over=0.05, batter=9, stone='rustic', evidence='sourced', source='osm', ref='OpenStreetMap ways 4421, 4424, 4427, 4428 (barrier=wall): two winding walls along the river, a strip of ground between them; ' + PH)

def steps(id, at, to, y0, y1, width=1.4, ref='A short flight where the levels need one', run=0.3):
    """Steps up from `at` (y0) towards `to`."""
    n = max(2, round((y1 - y0) / 0.18)); l = math.dist(at, to); k = run * n / l
    q = (at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k)
    flight(id, at, q, y0, y1, width, n, ref=ref); return q

# --- The river walls: a berm between them, in lengths each at one level, the road along it ---
OUTER = [(-1, -196), (5, -192), (13, -171), (20, -165), (33, -160), (40, -160), (48, -164), (56, -163), (69, -160), (90, -149), (109, -138), (107, -129), (100, -107), (100, -97), (104, -83), (114, -67), (131, -60), (142, -54), (144, -46), (152, -32), (156, -19), (155, -13), (149, -3), (144, 3), (132, 12), (110, 34), (102, 49), (98, 69), (99, 92), (93, 104), (85, 120), (73, 135), (66, 150), (61, 163), (58, 180), (50, 189), (42, 190), (30, 203), (21, 213)]
INNER = [(-7, -191), (-2, -187), (5, -170), (10, -163), (17, -158), (25, -155), (38, -154), (49, -156.5), (59, -155), (81, -146), (97, -137), (99, -131), (92, -112), (90, -105), (90, -97), (94, -81), (104, -64), (110, -60), (120, -54), (133, -47), (136, -39), (142, -28), (143, -21), (142, -13), (138, -5), (134, 0), (112, 20), (101, 33), (93, 48), (89, 69), (89.5, 89), (84, 100), (77, 115), (65.5, 129), (57.5, 146.5), (52, 161), (49.5, 176), (45, 180.5), (38, 182), (23.5, 197.5), (14, 208)]
inner, outer = LineString(INNER), LineString(OUTER)
near = lambda l, p: l.interpolate(l.project(p))
mid = LineString([((p.x + q.x) / 2, (p.y + q.y) / 2) for p in (inner.interpolate(s) for s in np.linspace(0, inner.length, 90)) for q in [near(outer, p)]]).simplify(0.3)
N = 22; HOLD = 2.8  # lengths; how far the field stands over the berm
cut = [mid.length * k / N for k in range(N + 1)]
raw = [H(*near(inner, mid.interpolate((a + b) / 2)).coords[0]) + 0.4 - HOLD for a, b in zip(cut, cut[1:])]
fit = np.polyval(np.polyfit(range(N), raw, 4), range(N)); level = [round(float(v), 2) for v in np.minimum.accumulate(fit)]
way = dict(kind='path', surface='paved', lay=True, label='road', thick=0.5, over=0.03, batter=3, stone='rustic', evidence='inferred', source='choice', ref='The road from Km 88 between the river walls: photographs show a way there; the traced line crosses the field, a modern path')
cross = lambda s: LineString([near(inner, mid.interpolate(s)).coords[0], mid.interpolate(s).coords[0], near(outer, mid.interpolate(s)).coords[0]])
def strip(a, b):
    """The berm's ground between two places along it."""
    part = lambda l: substring(l, l.project(mid.interpolate(a)), l.project(mid.interpolate(b)))
    return Polygon([*part(inner).coords, *list(part(outer).coords)[::-1]]).buffer(0)
for k in range(N - 1):
    p, up = mid.interpolate(cut[k + 1]), mid.interpolate(cut[k + 1] - 3)
    if level[k] - level[k + 1] > 0.12: steps(f'road-{k + 1}', (p.x, p.y), (up.x, up.y), level[k + 1], level[k], 1.6, 'The road goes down along the berm in short flights')
fields, edge = [], []
for k in range(N):
    g = strip(cut[k], cut[k + 1])
    face(f'way-{k + 1}', g.intersection(substring(mid, max(0, cut[k] - 0.5), min(mid.length, cut[k + 1] + 0.5)).buffer(1.15, cap_style='flat')), level[k], **way)
    face(f'berm-{k + 1}', g, level[k], drop=2.4, **berm)
    # The field behind the inner wall, level with its head.
    e = substring(inner, inner.project(mid.interpolate(cut[k])), inner.project(mid.interpolate(cut[k + 1])))
    q = e.parallel_offset(5, 'left', join_style=2); edge.append(round(min(level[k] + 3.4, max(level[k] + 2.0, sum(H(*q.interpolate(t, normalized=True).coords[0]) for t in (0.1, 0.3, 0.5, 0.7, 0.9)) / 5 + 0.25)), 2))
    fields.append((f'edge-{k + 1}', e.buffer(3.4, single_sided=True), edge[k]))
site.open += [Point(*mid.coords[0]).buffer(1.7), Point(*mid.coords[-1]).buffer(1.7)]

# --- From the berm up into the field, and the stair through the terraces to the houses ---
A0, A1 = (57.0, -9.0), (-49.6, 11.6); AY, BY, CY = 18.4, 22.8, 26.5  # the three terraces of the lower block
foot = round(H(60, -9.6), 2)
flight('main-stair', A0, A1, foot, AY, 2.2, round((AY - foot) / 0.18), ref=PH + ': one straight stair through all the terraces, up to the houses')
face('stair-foot', G((57, -12), (62.5, -13), (63.5, -7.2), (57.6, -5.9)), foot, **{**way, 'label': 'foot of the stair', 'ref': PH})
site.open.append(Point(63.0, -10.2).buffer(2.4))
k = next(i for i in range(N) if cut[i + 1] > mid.project(Point(127, 11)))
s = (cut[k] + cut[k + 1]) / 2; p = near(inner, mid.interpolate(s)); q = mid.interpolate(s); q = (p.x + (p.x - q.x) * 3, p.y + (p.y - q.y) * 3)
g0 = steps('field-stair', (p.x, p.y), q, level[k], edge[k], 1.5, PH + ': a gap with steps in the river wall')
FIELD = (*[round(c + (c - o) * 0.06, 2) for c, o in zip(g0, (p.x, p.y))], edge[k])
flight('street-1', (-59.3, 12.6), (-66.2, 13.6), AY, BY, 1.8, 24, ref='Between the rows of houses, on from the stair; inferred')
flight('street-2', (-68.5, 13.9), (-74.6, 14.6), BY, CY, 1.8, 21, ref='Between the rows of houses, on from the stair; inferred')

# --- The lower block: three terraces of houses (the houses traced) ---
A_B = [(-58.9, -3), (-59.3, 30), (-59.6, 46.5), (-62.5, 50.8), (-70.7, 51.6), (-73.4, 57.6), (-75.2, 61.8), (-78.7, 67.4), (-81.2, 71.6), (-84.3, 76.0), (-87.2, 80.4), (-90.0, 86.6), (-95.3, 93.4), (-100.3, 101.9), (-103.5, 106.9), (-109.2, 115.6), (-112.4, 120.4), (-118.2, 129.6), (-121.8, 134.6), (-127, 142), (-130, 147)]
B_C = [(-68.7, -3), (-68.5, 30), (-69.2, 45.5), (-74, 47.4), (-81.4, 48.6), (-84.8, 57.0), (-89.8, 65), (-95.4, 73.4), (-99.4, 84.4), (-102.2, 89.9), (-107.2, 98.2), (-110.1, 102.8), (-116.2, 112.2), (-119, 116.4), (-124.5, 124), (-129.5, 131), (-133, 138)]
W0 = [(-79.5, -3), (-79.5, 40), (-84.5, 52), (-108.5, 83), (-128, 113), (-134, 124)]
EAST = [(-49.6, -3), (-49.6, 30), (-50.6, 47), (-52.4, 63.5), (-60, 68.5), (-68, 74.6), (-73.6, 83.6), (-81.6, 95.4), (-90, 107.6), (-99.2, 121.4), (-108.2, 135.6), (-114.6, 147.6), (-122, 152)]
BLOCK = PH + ': houses in rows on the terraces over the great stair; their outlines from OpenStreetMap'
face('block-a', G(*EAST, *A_B[::-1]), AY, **{**yard, 'ref': BLOCK})
face('block-b', G(*A_B, *B_C[::-1]), BY, **{**yard, 'ref': BLOCK})
face('block-c', G(*B_C, *W0[::-1]), CY, **{**yard, 'ref': BLOCK})

# --- Behind it, over a high wall, the upper block; the third at the north end ---
W = LineString(W0); up = lambda d: list(W.parallel_offset(d, 'left', join_style=2).coords) if d else W0
def ribbon(a, b, v0, v1):
    P, Q = up(a), up(b); return Polygon([*P, *Q[::-1]]).buffer(0).intersection(box(-400, v0, 100, v1))
UP = PH + ': a second block of houses in walled yards over a high wall behind the first; its place and size drawn after them'
O, e, n = (-88, 52), (-0.536, 0.844), (-0.844, -0.536); st = lambda s, t: (O[0] + e[0] * s + n[0] * t, O[1] + e[1] * s + n[1] * t)
UY = [30.0, 34.5, 39.5]
steps('up-1', (-79.6, 33), (-84, 33), CY, UY[0], 1.6)
steps('up-2', st(-4, 4.9), st(-4, 12), UY[0], UY[1], 1.6)
steps('up-3', st(4, 17.5), st(4, 26), UY[1], UY[2], 1.5)
NY = [19.4, 24.4]
steps('north-1', st(98.6, -14.6), st(104, -14.6), AY, NY[0], 1.5)
steps('north-2', st(131, -4.0), st(131, 5), NY[0], NY[1], 1.4)
NG = PH + ': a third block at the north end of the spur, houses in rows; its place and size drawn after them'
face('north-low', G(st(98.6, -16.5), st(133, -16.5), st(133, -4), st(98.6, -4)), NY[0], **{**yard, 'ref': NG})
face('north-high', G(st(98.6, -4), st(133, -4), st(133, 8), st(98.6, 8)), NY[1], **{**yard, 'ref': NG})
for i, (a, b, v0, v1) in enumerate([(0, 4.8, 24, 121), (4.8, 17.4, 36, 118), (17.4, 29.6, 36, 114)]): face(f'upper-{i + 1}', ribbon(a, b, v0, v1), UY[i], **{**yard, 'over': 0.12 if i == 0 else 1.15, 'thick': 0.8, 'batter': 7, 'ref': UP})
# (The flights are cut into the yards.)
flights = [f for f in site.faces if f.get('stair')]; site.faces[:] = flights + [f for f in site.faces if not f.get('stair')]

# --- The terraces, along the contours ---
D = site.dem; U = D['u0'] + D['s'] * np.arange(D['n']); V = D['v0'] + D['s'] * np.arange(D['m'])
Z = gaussian_filter(np.array(D['y']).reshape(D['m'], D['n']) - DATUM, 14 / D['s'])
C = contourpy.contour_generator(U, V, Z, fill_type='OuterOffset')
ZONE = G((-122, 152), (-104, 172), (-70, 176), (-30, 160), (16, 128), (60, 118), (80, 0), (75, -80), (62, -128), (44, -145), (24, -147), (8, -156), (-3, -174), (-13, -187), (-25, -192), (-51, -198), (-69, -198), (-80, -186), (-80, -120), (-76, -60), (-79.5, -3), (-55, -3), (-57, 60), (-80, 80), (-104, 118))
RISE, SOUTH = 2.8, box(-400, -400, 0, -3)
def over(k, done={}):
    """The ground over the foot of terrace k; one line for the two terraces that meet there."""
    if k not in done:
        P, off = C.filled(16.2 - RISE * (k + 0.5), 1e4); g = unary_union([Polygon(p[o[0]:o[1]], [p[a:b] for a, b in zip(o[1:], o[2:])]).buffer(0) for p, o in zip(P, off)])
        done[k] = g.simplify(0.45).buffer(0)
    return done[k]
for k in range(-3, 13):
    y = round(16.2 - RISE * k, 2)
    # (Below the houses the top terrace reaches up to them; south of them the terraces go on up to the cliff.)
    band = over(k).difference(over(k - 1)) if k else over(0).difference(over(-1).intersection(SOUTH))
    band = band.intersection(ZONE if k >= 0 else ZONE.intersection(SOUTH))
    for i, q in enumerate(sorted((q for q in getattr(band, 'geoms', [band]) if q.geom_type == 'Polygon' and q.area > 60), key=lambda q: -q.area)):
        q = q.buffer(-1.2).buffer(1.2)  # (no points thinner than a wall)
        if not q.is_empty: face(f'terrace-{k + 4}' + (f'{"abcdefgh"[i]}' if i else ''), q, y, **tread)
for id, g, y in fields:
    face(id, g, y, **{**berm, 'over': 0.35, 'ref': 'The edge of the field, held by the inner river wall'})

# --- Pulpituyoq: a round building on a rock, terraces round it ---
PC = (65, 229); PG = round(H(*PC), 2); disc = lambda r: Point(*PC).buffer(r, 10)
PU = 'OpenStreetMap: the outline; ' + PH + ': walls on a rock with curved terraces about it'
steps('pulpit-1', (65 - 13.4, 229 - 3), (65, 229 - 3), PG + 0.2, PG + 1.8, 1.4)
steps('pulpit-2', (65 - 8.6, 229 - 2), (65, 229 - 2), PG + 1.8, PG + 4.2, 1.2)
site.faces[:0] = [f for f in site.faces if str(f.get('stair')).startswith('pulpit')]; seen = set(); site.faces[:] = [f for f in site.faces if not (f['id'] in seen or seen.add(f['id']))]
face('pulpituyoq', disc(6.6), PG + 4.2, kind='platform', surface='rock', thick=0.8, over=0.1, batter=6, stone='rustic', evidence='inferred', source='osm', ref=PU)
face('pulpit-terrace', disc(12.2), PG + 1.8, **{**tread, 'ref': PU})
face('pulpit-foot', G((65 - 18, 224), (65 - 11, 223), (65 - 11, 230), (65 - 18, 230)), PG + 0.2, **{**tread, 'ref': PU})
site.open.append(Point(65 - 18, 227).buffer(3.2))

# --- The building behind the river wall ---
RM = [[(73.4, -133.6), (77.3, -126.6), (83.2, -129.8), (79.3, -136.8)], [(78.2, -124.0), (82.1, -117.0), (88.0, -120.2), (84.1, -127.2)]]
RY = round(H(80, -126) + 0.5, 2)
face('river-yard', G((69.5, -133.4), (79.5, -114.6), (89.3, -119.6), (80.4, -138.8)), RY, **{**yard, 'over': 0.05, 'ref': 'OpenStreetMap ways 4425 and 4426: a building of two rooms on the edge of the field'})
i = len(site.faces) - 1; j = next(i for i, f in enumerate(site.faces) if f['id'].startswith('edge-')); site.faces.insert(j, site.faces.pop(i))
site.open.append(LineString([(69.5, -133.4), (79.5, -114.6)]).buffer(1.2))

site.settle()
site.close(2.6)
# The field behind the river wall's head runs on without a wall.
back = inner.parallel_offset(3.4, 'left', join_style=2)
site.open += [back.buffer(1.4)]
site.banks(tread)
site.hold()

# --- The houses: the traced outlines made rectangles, a door on the long side towards the wider yard ---
# (OpenStreetMap, building=yes, © its contributors, ODbL)
HOUSES = [
    [(-57.6, 7.2), (-57.3, 1.1), (-53.0, 1.2), (-53.3, 7.4)], [(-67.3, 7.2), (-67.2, 1.4), (-60.3, 1.8), (-60.4, 7.4)], [(-77.3, 7.5), (-77.2, 2.0), (-70.1, 2.0), (-70.2, 7.4)],
    [(-77.0, 23.4), (-77.1, 17.6), (-69.8, 17.9), (-70.2, 23.8)], [(-66.9, 23.6), (-66.6, 17.6), (-60.8, 17.8), (-61.1, 23.9)], [(-57.6, 24.1), (-57.6, 17.6), (-53.5, 17.4), (-54.0, 24.1)],
    [(-77.8, 41.5), (-77.1, 36.5), (-70.0, 37.6), (-71.2, 42.2)], [(-67.6, 42.9), (-66.6, 37.6), (-60.8, 38.3), (-61.8, 43.9)], [(-58.2, 44.4), (-57.9, 38.1), (-54.7, 38.3), (-55.1, 44.6)],
    [(-80.5, 53.6), (-74.5, 55.9), (-72.4, 51.9), (-79.5, 49.5)], [(-71.3, 56.1), (-69.8, 52.7), (-62.2, 54.7), (-63.0, 59.4)], [(-59.7, 61.0), (-56.1, 62.2), (-55.8, 54.8), (-59.4, 54.3)],
    [(-76.7, 61.9), (-75.5, 58.5), (-81.8, 55.5), (-83.4, 58.8)], [(-73.4, 61.2), (-71.8, 58.6), (-64.7, 61.7), (-67.9, 65.3)], [(-82.0, 70.1), (-80.2, 67.3), (-86.2, 63.3), (-88.1, 66.1)],
    [(-78.7, 69.5), (-76.6, 66.8), (-71.5, 70.9), (-73.6, 73.4)], [(-93.6, 74.5), (-91.3, 71.7), (-85.8, 76.1), (-88.2, 79.0)], [(-86.0, 80.4), (-82.9, 76.0), (-76.6, 80.3), (-79.7, 84.7)],
    [(-98.2, 83.8), (-96.0, 80.8), (-91.0, 84.5), (-93.2, 87.4)], [(-103.1, 89.2), (-107.9, 86.2), (-105.8, 82.7), (-100.9, 85.7)],
    [(-101.2, 90.2), (-98.8, 86.5), (-94.2, 89.3), (-96.5, 93.1)], [(-94.1, 95.0), (-90.6, 90.0), (-84.4, 94.3), (-87.9, 99.3)],
    [(-116.0, 99.8), (-113.1, 95.0), (-108.3, 98.0), (-111.2, 102.7)], [(-109.0, 102.7), (-106.4, 98.7), (-101.8, 101.6), (-104.3, 105.6)],
    [(-102.5, 107.2), (-99.0, 102.3), (-92.8, 106.6), (-96.2, 111.6)], [(-119.8, 115.8), (-117.3, 112.3), (-121.8, 108.9), (-124.4, 112.4)],
    [(-117.8, 116.5), (-115.1, 112.5), (-110.5, 115.6), (-113.1, 119.6)], [(-111.5, 120.8), (-108.0, 115.8), (-101.8, 120.2), (-105.3, 125.1)],
    [(-126.8, 130.9), (-123.4, 126.3), (-119.1, 129.3), (-122.5, 133.9)], [(-120.6, 134.9), (-117.1, 130.0), (-110.8, 134.3), (-114.3, 139.3)],
    [(-124.4, 141.6), (-121.3, 137.2), (-115.9, 141.1), (-118.9, 145.4)],
]
def ring(P):
    """The rectangle round P, its first side a long one, counterclockwise."""
    r = list(Polygon(P).minimum_rotated_rectangle.exterior.coords)[:4]
    if not Polygon(r).exterior.is_ccw: r = r[::-1]
    return r if math.dist(r[0], r[1]) >= math.dist(r[1], r[2]) else r[1:] + r[:1]
R = {f'house-{i + 1}': ring(P) for i, P in enumerate(HOUSES)}
yards = [f for f in site.faces if f['id'].startswith('block-')]
for k, c in R.items():
    P = Polygon(c); f = max(yards, key=lambda f: f['poly'].intersection(P).area); others = [Polygon(o) for q, o in R.items() if q != k]
    room = []
    for i in (0, 2):
        a, b = c[i], c[(i + 1) % 4]; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); l = math.dist(a, b); o = ((b[1] - a[1]) / l, (a[0] - b[0]) / l)
        ray = LineString([(m[0] + o[0] * 0.1, m[1] + o[1] * 0.1), (m[0] + o[0] * 14, m[1] + o[1] * 14)])
        room.append(min([Point(*m).distance(ray.intersection(q)) for q in others if ray.intersects(q)] + [Point(*m).distance(f['poly'].exterior.intersection(ray))] if ray.intersects(f['poly'].exterior) else [Point(*m).distance(ray.intersection(q)) for q in others if ray.intersects(q)] + [14]))
    d = 0 if room[0] >= room[1] else 2
    house(k, c, f['y'], 2.5, doors=((d, 0.5),), windows=((d, 2),) if math.dist(c[0], c[1]) > 6.5 else (), pitch=52, ref='OpenStreetMap: the outline. ' + PH + ': gabled houses')
rect = lambda s, t, l, w: [st(s - l / 2, t - w / 2), st(s + l / 2, t - w / 2), st(s + l / 2, t + w / 2), st(s - l / 2, t + w / 2)]
def on(d, s, l, w, W_=W):
    """A house along the upper terraces, its middle d up from the lower block's wall."""
    q = LineString(up(d)); a, b = q.interpolate(s - l / 2), q.interpolate(s + l / 2); L = a.distance(b); x = ((b.x - a.x) / L, (b.y - a.y) / L); y = (-x[1], x[0]); m = ((a.x + b.x) / 2, (a.y + b.y) / 2)
    return [(m[0] + x[0] * i * l / 2 + y[0] * j * w / 2, m[1] + x[1] * i * l / 2 + y[1] * j * w / 2) for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
poly = {f['id']: f['poly'] for f in site.faces}
def put(id, c, y, inside, ref, doors=((0, 0.5),), windows=((0, 2),)):
    if not inside.buffer(-0.9).contains(Polygon(c)): print('  no room for', id); return
    house(id, c, y, 2.6, doors=doors, windows=windows, pitch=52, ref=ref, source='photos')
def yardwall(id, a, b, y):
    walls.append(dict(id=id, kind='enclosure', line=[a, b], thick=0.55, foot=[y, y], head=y + 1.7, batter=0, stone='rustic', y=y, ref=UP, **IN))
for r, (d, s0, m) in enumerate([(12.7, 54.5, 6), (25.2, 56.5, 5)]):
    for i in range(m):
        s = s0 + i * 14.2; f = next((p for q, p in poly.items() if q.startswith(f'upper-{r + 2}')), None)
        put(f'upper-house-{r + 1}{i + 1}', on(d, s, 8.4, 5.4), UY[r + 1], f, UP)
        if i:
            q = [LineString(up(x)).interpolate(s - 7.1) for x in (d - 7.0, d + 3.6)]; yardwall(f'upper-yard-{r + 1}{i + 1}', q[0].coords[0], q[1].coords[0], UY[r + 1])
for r, t in enumerate((-9.0, 3.4)):
    for i in range(3): put(f'north-house-{r + 1}{i + 1}', rect(104.6 + 9.9 * i, t, 7.2, 5.0), NY[r], poly[('north-low', 'north-high')[r]], NG)
for i, c in enumerate(RM):
    a = ring(c); f = 0 if (a[0][0] + a[1][0]) < (a[2][0] + a[3][0]) else 2
    house(f'river-house-{i + 1}', a, RY, 2.4, front=f, pitch=50, ref='OpenStreetMap ways 4425 and 4426; ' + PH + ': two rooms side by side, open in front')

# --- Walls that stand free: low ones across the field, the ring of Pulpituyoq ---
def low(id, P, h=0.75):
    l = LineString(P); Q = [l.interpolate(s).coords[0] for s in np.linspace(0, l.length, max(2, round(l.length / 7)) + 1)]
    walls.append(dict(id=id, kind='enclosure', line=Q, thick=0.75, foot=[H(*q) - 1.4 for q in Q], head=[round(H(*q) + h, 2) for q in Q], batter=0, stone='rustic', ref=PH + ': low walls across the field', **IN))
low('field-1', [(72, -38), (69, -75), (66, -104), (59, -126)])
low('field-2', [(72, 12), (74, 40), (64, 72), (52, 98), (40, 118)])
low('field-3', [(82, 10), (96, 15), (106, 24)])
P = [tuple(PC[i] + 5.7 * (math.cos, math.sin)[i](math.radians(a)) for i in (0, 1)) for a in range(208, 208 + 341, 15)]
walls.append(dict(id='pulpit-ring', kind='enclosure', line=P, thick=0.65, foot=[PG + 4.2] * len(P), head=PG + 6.7, batter=0, stone='coursed', y=PG + 4.2, windows=[dict(at=[PC[0] + 5.7 * math.cos(math.radians(a)), PC[1] + 5.7 * math.sin(math.radians(a))], width=0.45, height=0.6, sill=1.1) for a in (275, 320, 5, 50)], evidence='inferred', source='osm', ref=PU))

# --- Boulders ---
def boulder(id, at, r, high, turn=0, sink=1.6):
    y = H(*at); return dict(id=id, at=list(at), r=list(r), turn=turn, top=round(y + high, 2), foot=round(y - sink, 2), ref=PH, **IN)
rocks = [boulder('stair-boulder', (51.5, -14.8), (4.0, 3.0), 2.9, 20, 2.6), boulder('stair-boulder-2', (59, -17), (1.2, 1.0), 1.0, 60),
    boulder('terrace-boulder-1', (22, -52), (2.4, 1.8), 2.6, 40, 3), boulder('terrace-boulder-2', (8, -40), (1.9, 1.7), 2.2, -20, 3), boulder('terrace-boulder-3', (-14, -92), (2.0, 1.5), 2.1, 10, 3), boulder('terrace-boulder-4', (30, -98), (1.8, 1.5), 1.8, 70, 3),
    *[boulder(f'field-boulder-{i + 1}', (u, v), (a, b), h, t, 1.0) for i, (u, v, a, b, h, t) in enumerate([(78, -40, 1.6, 1.2, 1.2, 15), (84, -46, 1.1, 0.9, 0.8, 80), (81, -53, 1.9, 1.3, 1.4, 130), (90, -38, 1.0, 0.8, 0.7, 30), (74, -62, 1.3, 1.1, 1.0, 100), (88, -58, 0.9, 0.8, 0.6, 0), (64, -96, 1.4, 1.0, 1.0, 60), (94, 28, 1.7, 1.2, 1.3, -30)])],
    *[boulder(f'pulpit-rock-{i + 1}', (PC[0] + 8.0 * math.cos(math.radians(a)), PC[1] + 8.0 * math.sin(math.radians(a))), (2.4, 2.0), 3.6, a, 2.0) for i, a in enumerate((-60, -10, 45, 100))]]

head = dict(id='patallaqta', name='Patallaqta', frame='urubamba', origin=dict(lat=-13.231227, lon=-72.425032, bearing=0, datum=DATUM),
    about='Patallaqta (Llaqtapata) at the mouth of the Kusichaka: rows of houses over a broad flight of curved terraces, one straight stair through them, a sloping field held by two winding walls along the river, and the round Pulpituyoq on its rock. Written by tools/stops/patallaqta.py: house outlines and river walls from OpenStreetMap (ODbL), the rest inferred from photographs. Local v is north.',
    inUse='May 1520: in use, a farming settlement of the valley (Kendall: Late Horizon occupation of the Kusichaka).')
n0, n1 = mid.coords[-1], mid.coords[0]
roads = [dict(id='field-way', width=1.6, line=[list(FIELD[:2]), [102, 4], [84, -6], [63.2, -10.2]], y0=FIELD[2], y1=foot, evidence='inferred', source='photos', ref=PH + ': a path over the field to the foot of the stair')]
site.write(OUT, head, rocks=rocks, roads=roads, fade=26, grain=5, ends=[dict(road='trail-km88a', at=list(n0), y=level[-1]), dict(road='trail-km88b', at=list(n1), y=level[0])])
print('berm', level[0], level[-1], 'stair foot', foot, 'pulpit', PG, 'ends', n0, n1, 'river yard', RY, 'field', FIELD)

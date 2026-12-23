#!/usr/bin/env python3
"""Lays out Willkaraqay and writes its plan (data/regions/urubamba/stops/willkaraqay.json).

    BAKE_SITE=urubamba node tools/stops/ground.mjs --grid <dem.json> data/regions/urubamba/stops/willkaraqay.json
    python3 tools/stops/willkaraqay.py <dem.json> [relief.json] [out.json]      (relief: ./relief.py; else the plan's own)

Traced (OpenStreetMap ways 1118929223-1118929254): the wall round the spur, open at the north-east and in the south; at its
high east end a half-round bastion, two halls before it; four long halls, back to back on a lane; twelve rooms in four rows,
open to the alleys; a terrace; two rooms at the low west end; over the saddle to the east a curved wall. Two photographs
(Panoramax 9d94b7ea, 2a1085e0) show the west rooms with the parapet beside them, and the bastion from the saddle: a battered
wall some four metres high with tall openings. A published description (after Angles Vargas) has 31 one-storey rooms on four levels.
The levels are the elevation model's (30 m), which has the spur where the walls are; those between the rooms are inferred.
Plan metres: u east, v north.
"""
import json, math, os, sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from layout import Layout, lines

DATUM, FILE = 2774.0, 'data/regions/urubamba/stops/willkaraqay.json'
OUT = sys.argv[3] if len(sys.argv) > 3 else FILE
relief = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else json.load(open(FILE))['model']['beds']['relief']
site = Layout(sys.argv[1], DATUM, islands=True)
# The ground with the finer model's on it.
D = site.dem; U, V = (D[k] + D['s'] * np.arange(D[n]) for k, n in (('u0', 'n'), ('v0', 'm')))
dy = np.array(relief['dy']).reshape(relief['m'], relief['n'])
fu, fv = (np.interp(X, relief[k] + relief['s'] * np.arange(relief[n]), np.arange(relief[n])) for X, k, n in ((U, 'u0', 'n'), (V, 'v0', 'm')))
iu, iv = np.minimum(fu.astype(int), relief['n'] - 2), np.minimum(fv.astype(int), relief['m'] - 2); a, b = (fu - iu)[None, :], (fv - iv)[:, None]
q = lambda j, i: dy[np.ix_(iv + j, iu + i)]
D['y'] = (np.array(D['y']).reshape(D['m'], D['n']) + (1 - b) * ((1 - a) * q(0, 0) + a * q(0, 1)) + b * ((1 - a) * q(1, 0) + a * q(1, 1))).ravel().tolist()

face, flight, house, walls, H = site.face, site.flight, site.house, site.walls, site.ground
G = lambda *p: Polygon(p)
OSM = 'OpenStreetMap ways 1118929223-1118929254 (barrier=wall)'
WEST, EAST = 'Photograph by B. Greshake Tzovaras, 2025 (Panoramax 9d94b7ea, CC BY-SA 4.0)', 'Photograph by B. Greshake Tzovaras, 2025 (Panoramax 2a1085e0, CC BY-SA 4.0)'
IN = dict(evidence='inferred', source='choice')
yard = dict(kind='platform', surface='earth', thick=0.75, over=0.12, batter=5, stone='rustic', evidence='inferred', source='osm', ref=OSM + ': the walls; the level inferred')
grass = {**yard, 'surface': 'grass'}
tread = dict(kind='terrace', surface='grass', thick=0.75, over=0.12, batter=8, stone='rustic', ref='A published description has great retaining walls on the slope; their lines here the contours of the ground', **IN)
way = dict(kind='path', surface='paved', lay=True, label='road', thick=0.5, over=0.03, batter=3, stone='rustic', evidence='inferred', source='osm', ref='OpenStreetMap way 1451849161: the path through the saddle behind the bastion')

def curve(P, n=2):
    """A traced line, its corners rounded (Chaikin), the ends kept."""
    for _ in range(n): P = [P[0], *(c for a, b in zip(P, P[1:]) for c in ((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))), P[-1]]
    return P

# --- The wall round the spur ---
RING_S = [(-45.85, 20.2), (-57.1, 15.5), (-79.3, 6.3), (-82.5, 3.2), (-83.5, 0), (-83.5, -1.5), (-80.7, -5.5), (-76.7, -7.3), (-59.5, -12.5), (-56.5, -15.5), (-49.7, -15.8), (-44.2, -18.6), (-39.0, -19.2), (-27, -18.9), (-15.4, -18.2), (-5.7, -19.2), (1.6, -19.2), (9.3, -17.3), (23.6, -16.7)]
BASTION = curve([(23.6, -16.7), (33.6, -12.1), (36.6, -10.7), (40.65, -6.1), (41.5, -1.5), (41.5, 0.7), (40.5, 3.6), (38.3, 6.1), (33.4, 10.1), (28.7, 13.9)], 3)
RING_N = [(28.7, 13.9), (25.45, 18.0), (22.3, 23.25), (19, 29.5), (14.9, 32.7), (5.7, 36.4), (-0.7, 37.7), (-4.9, 37.2), (-9, 36.1), (-20.1, 28.7), (-32.6, 24.6), (-45.85, 20.2)]
INSIDE = Polygon([*RING_S, *BASTION[1:], *RING_N[1:]])

# --- The levels ---
TOP, HALL, SOUTH, NORTH, STRIP, WLOW, TIP = 1.6, 0.0, -4.2, -5.6, -8.0, -11.2, -13.6
GATE, SADDLE = -2.4, -0.9
flight('bastion-steps', (15.0, 3.55), (17.7, 3.55), HALL, TOP, 1.5, 9, ref='Between the two halls, up to the court of the bastion; inferred')
flight('lane-steps', (-18.95, -2.0), (-18.95, 4.7), SOUTH, HALL, 1.3, 23, ref='In the passage between the halls and the rows of rooms; inferred')
flight('row-steps', (-34.5, 4.6), (-34.5, 2.0), NORTH, SOUTH, 1.2, 8, ref='In the passage between two rooms; inferred')
flight('terrace-steps', (-47.6, -10.6), (-41.2, -10.4), STRIP, SOUTH, 1.4, 21, ref='From the terrace up to the alley between the rows; inferred')
flight('west-steps', (-61.6, -10.6), (-55.6, -12.6), WLOW, STRIP, 1.3, 18, ref=OSM + ': the gap between the terrace\'s wall and the wall round the spur')
flight('tip-steps', (-74.2, 0.9), (-70.1, 0.9), TIP, WLOW, 1.4, 13, ref='Down before the two west rooms; inferred')
flight('gate-steps', (20.8, 17.2), (16.4, 17.4), GATE, HALL, 1.5, 13, ref='From the gate up to the halls; inferred')

def part(id, shape, y, **k): face(id, shape.intersection(INSIDE), y, **k)
part('bastion', G((15.9, -40), (60, -40), (60, 30), (24.4, 12.5), (24.4, 15.9), (15.9, 15.9)), TOP, **{**yard, 'over': 0.1, 'ref': OSM + ': the bastion and the two halls before it. ' + EAST + ': its foot stands over the saddle'})
part('gate-court', G((16.4, 15.9), (24.4, 15.9), (24.4, 12.5), (40, 12.5), (40, 30), (20.7, 21.5), (20.7, 19.4), (16.4, 19.4)), GATE, **{**yard, 'ref': OSM + ': the opening in the wall round the spur'})
part('halls', G((-18.2, -40), (15.9, -40), (15.9, 15.9), (16.4, 15.9), (16.4, 19.4), (-19.75, 19.4), (-19.75, 4.7), (-18.0, 4.7), (-18.0, -2.0), (-19.75, -2.0), (-19.75, -10.2), (-18.2, -10.2)), HALL, **{**yard, 'ref': OSM + ': four halls back to back on a lane'})
part('rows-south', G((-39.2, -40), (-17.9, -40), (-17.9, 4.7), (-19.75, 4.7), (-19.75, 1.95), (-41.9, 1.95)), SOUTH, **{**yard, 'ref': OSM + ': two rows of three rooms, each open to the alley before it'})
part('rows-north', G((-41.9, 1.95), (-19.75, 1.95), (-19.75, 60), (-49.3, 60), (-43.9, 9.6)), NORTH, **{**yard, 'ref': OSM + ': two rows of three rooms facing each other across an alley'})
part('strip', G((-39.2, -40), (-41.9, 1.95), (-43.9, 9.6), (-49.3, 60), (-60, 60), (-55.3, 10.6), (-56.6, -12.4), (-56.6, -40)), STRIP, **{**grass, 'over': 0.35, 'ref': OSM + ': a terrace between walls. ' + WEST + ': its wall over the west rooms, broad and flat on top'})
part('west', G((-56.6, -40), (-56.6, -12.4), (-55.3, 10.6), (-60, 60), (-70, 60), (-70, -40)), WLOW, **{**yard, 'ref': OSM + ': two rooms open to the west. ' + WEST + ': the alley between them and the parapet'})
part('tip', G((-70, -40), (-70, 60), (-100, 60), (-100, -40)), TIP, **{**grass, 'ref': OSM + ': the wall round the point of the spur'})

# The slope inside the wall north of the halls, in terraces bowed with the spur.
SLOPE = G((-19.75, 19.4), (20.7, 19.4), (20.7, 60), (-19.75, 60)).intersection(INSIDE)
bow = lambda v, b: [(u, v + b * (1 - (u / 20.5) ** 2)) for u in np.arange(-22, 22.1, 5.5)]
LINES = [bow(19.0, 0), bow(22.6, 1.2), bow(26.6, 2.2), bow(30.4, 3.0), bow(60, 0)]
last = HALL
for k in range(4):
    g = Polygon([*LINES[k], *LINES[k + 1][::-1]]).intersection(SLOPE)
    mean = np.mean([H(u, v) for u in np.arange(-19, 21, 2) for v in np.arange(19, 38, 1) if g.contains(Point(u, v))])
    last = round(min(last - 2.0, max(last - 3.6, mean)), 2); face(f'slope-{k + 1}', g, last, **tread)

# --- The road through the saddle, the path to the gate, the terrace beyond ---
ROAD = [(47.6, -37.5), (47.2, -26), (47.4, -14), (48.6, -5), (52.4, 3.2), (59.5, 10.4), (69, 15.2)]
road = LineString(curve(ROAD)); N = 9; L = road.length; at = lambda s: road.interpolate(min(L, max(0, s))).coords[0]
from shapely.ops import substring
raw = [H(*at(L * (k + 0.5) / N)) for k in range(N)]; top = max(range(N), key=lambda k: raw[k]); top = min(6, max(4, top))
level = [min(SADDLE, r) for r in raw]
for k in range(top - 1, -1, -1): level[k] = min(level[k], level[k + 1])
for k in range(top + 1, N): level[k] = min(level[k - 1] + 0.7, max(level[k - 1] - 0.7, level[k]))
level = [round(v, 2) for v in level]
for k in range(N - 1):
    d = level[k + 1] - level[k]
    if abs(d) < 0.12: continue
    s = L * (k + 1) / N; n = max(1, round(abs(d) / 0.18)); run = 0.34 * n
    lo, hi = (at(s - run / 2), at(s + run / 2)) if d > 0 else (at(s + run / 2), at(s - run / 2))
    flight(f'road-steps-{k + 1}', lo, hi, min(level[k], level[k + 1]), max(level[k], level[k + 1]), 1.9, n, ref='The road climbs through the saddle in short flights; inferred')
for k in range(N): face(f'way-{k + 1}', substring(road, L * k / N, L * (k + 1) / N).buffer(1.1, cap_style='flat').union(Point(at(L * (k + 0.5) / N)).buffer(0.1)), level[k], **way)
branch = LineString([(52.4, 3.2), (44.5, 9.4), (36.2, 14.6), (27.2, 16.6)]); kb = min(range(N), key=lambda k: math.dist(at(L * (k + 0.5) / N), (52.4, 3.2)))
def step_on(id, line, s, y0, y1):
    """Steps along a line about its place s, from y0 before to y1 after."""
    n = max(1, round(abs(y1 - y0) / 0.18)); r = 0.32 * n; p, q = (line.interpolate(s + e * r / 2).coords[0] for e in (-1, 1))
    flight(id, *((p, q, y0, y1) if y1 > y0 else (q, p, y1, y0)), 1.5, n, ref='The path to the gate; inferred')
if abs(level[kb] - GATE) > 0.12: step_on('path-steps', branch, branch.length * 0.35, level[kb], GATE)
path = {**way, 'label': 'path', 'ref': 'OpenStreetMap way 35033209: the path round the bastion to the opening in the wall'}
face('path-1', substring(branch, 0, branch.length * 0.35).buffer(0.95, cap_style='flat'), level[kb], **path)
face('path-2', substring(branch, branch.length * 0.35, branch.length).buffer(0.95, cap_style='flat'), GATE, **path)
site.open += [Point(*at(0)).buffer(1.6), Point(*at(L)).buffer(1.6)]
flights = [f for f in site.faces if f.get('stair')]; site.faces[:] = flights + [f for f in site.faces if not f.get('stair')]
BEYOND = curve([(59.2, 4.8), (55.8, 0.8), (54.25, -3.3), (54.7, -8.6), (56.9, -13.5), (64.9, -19.85)])
hill = {**tread, 'evidence': 'inferred', 'source': 'osm', 'ref': 'OpenStreetMap ways 1118929251-1118929254: a curved wall over the saddle, facing the bastion, and pieces of others behind it'}
E = Polygon([*BEYOND, (72.4, -19.9), (78.3, -2.5), (67.4, 2.8)]); cut = G((40, -40), (63.5, -40), (63.5, 40), (40, 40))
face('beyond-west', E.intersection(cut), round(level[kb] + 2.2, 2), drop=1.9, **hill)
face('beyond-east', E.difference(cut), round(level[kb] + 2.2, 2), bank=True, **hill)

# (The flights first: they are cut into the levels.)
flights = [f for f in site.faces if f.get('stair')]; site.faces[:] = flights + [f for f in site.faces if not f.get('stair')]
site.settle(); site.close(2.2); site.hold()
# The nook between the path and the bastion's foot: grass, up to the path (its low outer side would set the ground there too).
P2, B = (next(f['poly'] for f in site.faces if f['id'] == k) for k in ('path-2', 'bastion'))
nook = P2.buffer(4).intersection(B.buffer(4)).difference(P2).difference(INSIDE).buffer(0.12)
site.aprons[:] = [{**a, 'line': [list(p) for p in g.coords], 'y': y} for a in site.aprons for part, y in ((LineString(a['line']).difference(nook), a['y']), (LineString(a['line']).intersection(nook), GATE - 0.12))
    for g in lines(part) if g.length > 0.2]

# --- The rooms: the traced walls made rectangles, the open side first ---
def rect(P, front):
    """The rectangle round P, counterclockwise, its first side the one towards `front`."""
    r = list(Polygon(P).buffer(0.2, join_style='mitre').minimum_rotated_rectangle.exterior.coords)[:4]
    if not Polygon(r).exterior.is_ccw: r = r[::-1]
    c = (sum(p[0] for p in r) / 4, sum(p[1] for p in r) / 4)
    k = max(range(4), key=lambda i: ((r[i][0] + r[(i + 1) % 4][0]) / 2 - c[0]) * front[0] + ((r[i][1] + r[(i + 1) % 4][1]) / 2 - c[1]) * front[1])
    return r[k:] + r[:k]
n, s, e, w = (0, 1), (0, -1), (1, 0), (-1, 0)
ROOMS = [ # id, level, the traced walls' corners, the open side
    ('row-1a', NORTH, [(-43.2, 20.2), (-42.6, 13.6), (-37.6, 13.6), (-38.3, 20.2)], s), ('row-1b', NORTH, [(-35.3, 14.1), (-36.2, 21.0), (-31.0, 21.4), (-29.9, 14.4)], s), ('row-1c', NORTH, [(-24.4, 14.5), (-25.5, 21.7), (-29.0, 21.6), (-27.9, 14.3)], s),
    ('row-2a', NORTH, [(-41.0, 8.0), (-40.8, 2.2), (-35.9, 2.2), (-36.4, 7.8)], n), ('row-2b', NORTH, [(-33.3, 8.2), (-32.8, 2.6), (-28.0, 2.6), (-28.5, 8.3)], n), ('row-2c', NORTH, [(-26.2, 8.8), (-25.5, 2.8), (-22.2, 2.8), (-23.0, 9.0)], n),
    ('row-3a', SOUTH, [(-34.3, -2.4), (-33.4, -8.9), (-39.0, -9.0), (-39.4, -2.4)], n), ('row-3b', SOUTH, [(-31.5, -2.0), (-31.0, -8.1), (-26.0, -8.0), (-26.7, -2.2)], n), ('row-3c', SOUTH, [(-24.5, -2.0), (-23.6, -8.1), (-20.4, -8.0), (-20.9, -2.2)], n),
    ('row-4a', SOUTH, [(-37.9, -12.6), (-37.7, -16.8), (-33.0, -16.9), (-33.3, -12.8)], n), ('row-4b', SOUTH, [(-30.1, -12.6), (-29.8, -16.6), (-24.3, -16.5), (-24.7, -12.2)], n), ('row-4c', SOUTH, [(-22.6, -12.1), (-22.1, -16.6), (-19.0, -16.4), (-19.4, -11.9)], n),
    ('hall-1', HALL, [(-19.3, 13.1), (-19.2, 8.3), (-3.9, 8.4), (-4.0, 13.4)], n), ('hall-2', HALL, [(-1.4, 13.4), (-1.2, 8.9), (13.6, 9.3), (13.5, 14.4)], n), ('hall-3', HALL, [(-17.4, -2.5), (-17.5, 2.2), (-3.4, 2.3), (-3.4, -2.3)], s), ('hall-4', HALL, [(-0.4, -2.0), (-0.5, 2.9), (13.5, 3.2), (13.6, -1.9)], s),
    ('bastion-hall-1', TOP, [(21.1, 15.3), (16.7, 15.3), (16.6, 5.1), (21.2, 5.0)], e), ('bastion-hall-2', TOP, [(21.0, 2.1), (16.4, 2.2), (16.5, -9.1), (21.1, -9.2)], e),
    ('west-1', WLOW, [(-64.3, 7.6), (-64.1, 10.0), (-59.0, 10.0), (-59.0, 2.4), (-64.4, 2.6)], w), ('west-2', WLOW, [(-64.6, -2.5), (-64.7, 0.2), (-59.5, -0.2), (-59.7, -8.0), (-65.0, -7.6)], w)]
for id, y, P, front in ROOMS:
    c = rect(P, front); long, west = math.dist(c[0], c[1]), id.startswith('west')
    ref = OSM + (': three walls and the return of the fourth, open to the west. ' + WEST + ': fieldstone walls with niches' if west else ': three walls, the side to the alley open; that a beam closed it above is inferred')
    house(id, c, y, 2.4 if long < 9 else 2.7, front=0, gable=long >= 4.4, pitch=48 if long < 9 else 50, ref=ref, stone='rustic')
    if long < 9: site.houses[-1]['openings'] = [{**o, 'pillar': False} if o['type'] == 'front' else o for o in site.houses[-1]['openings']]
    else: site.houses[-1]['openings'] = [{**o, 'pillars': max(1, round(long / 4.2) - 1)} if o['type'] == 'front' else o for o in site.houses[-1]['openings']]

# --- The walls that stand free: the parapet round the spur, the bastion with its openings, the rooms in it ---
def free(id, P, y, head, thick, ref, **k): walls.append({**dict(id=id, kind='enclosure', line=[list(p) for p in P], thick=thick, foot=[y - 0.3] * len(P), head=y + head, batter=0, stone='rustic', y=y, evidence='inferred', source='osm', ref=ref), **k})
rim = LineString(INSIDE.exterior.coords); inner = INSIDE.buffer(-0.42, join_style='mitre')
for f in site.faces:
    if f.get('stair') or f['id'].split('-')[0] not in ('halls', 'rows', 'strip', 'west', 'tip', 'slope', 'gate'): continue
    run = LineString(inner.exterior.coords).intersection(f['poly'].buffer(0.01))
    # (Open at the gate.)
    run = run.difference(Point(27.1, 15.9).buffer(1.5))
    for i, l in enumerate(l for l in lines(run) if l.length > 1.2):
        free(f"parapet-{f['id']}-{i + 1}", l.simplify(0.05).coords, f['y'] - 0.4, 1.55, 0.95, OSM + ': the wall round the spur. ' + WEST + ': a parapet, about breast-high inside')
ring = LineString(curve([(23.6, -16.25), (33.4, -11.7), (36.3, -10.35), (40.25, -5.9), (41.05, -1.45), (41.05, 0.7), (40.1, 3.4), (38.0, 5.75), (33.1, 9.75), (28.5, 13.4)]))
s0, s1 = ring.project(Point(33.4, -11.7)), ring.project(Point(33.1, 9.75)); M = 7
opens = [dict(at=[round(c, 2) for c in ring.interpolate(s0 + (s1 - s0) * (k + 0.5) / M).coords[0]], width=0.95, height=1.35, sill=0.95) for k in range(M)]
free('bastion-wall', ring.simplify(0.03).coords, TOP - 0.3, 3.3, 0.95, OSM + ': the half-round end. ' + EAST + ': tall openings side by side in it, about breast-high over the floor inside; their lintels are gone, their number here inferred', windows=opens)
free('bastion-room-north', [(30.3, 3.9), (28.9, 5.3), (32.6, 9.2)], TOP, 2.2, 0.65, OSM + ' (way 1118929250): walls that part off the round end')
free('bastion-room-south', [(33.0, -11.1), (29.9, -7.2), (32.5, -5.2), (33.8, -2.9)], TOP, 2.2, 0.65, OSM + ' (way 1118929249): walls that part off the round end')

head = dict(id='willkaraqay', name='Willkaraqay', frame='urubamba', origin=dict(lat=-13.235390, lon=-72.423270, bearing=0, datum=DATUM),
    about='Willkaraqay (Huillca Raccay), a walled settlement on a spur over the Kusichaka across from Patallaqta: a half-round bastion at its high east end by the saddle the road crosses, four long halls on a lane, twelve rooms in rows along the alleys, two more at the low west point. Written by tools/stops/willkaraqay.py: the walls from OpenStreetMap (ODbL), the ground from the 30 m elevation model, levels, roofs and stairs inferred. Local v is north.',
    inUse='May 1520: in use, a post over the road at the mouth of the valley; that the hill was lived on before the Incas is reported without a source seen.')
ends = [dict(road='trail-1d', at=list(at(L)), y=level[-1]), dict(road='trail-1e', at=list(at(0)), y=level[0])]
site.write(OUT, head, fade=30, ends=ends, open_too=[[52, 0, 12], [50, -25, 10], [64, 13, 9], [68, -8, 12]])
plan = open(OUT).read(); assert plan.count('"beds": {') == 1
open(OUT, 'w').write(plan.replace('"beds": {', '"beds": {"relief": ' + json.dumps(relief) + ', '))
print('road', level, 'ends', [(round(c, 2)) for p in (at(0), at(L)) for c in p]); print('no wall on', site.bare()[:8])

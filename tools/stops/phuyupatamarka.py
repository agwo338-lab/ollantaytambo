#!/usr/bin/env python3
"""Lays out Phuyupatamarka and writes its plan (data/regions/urubamba/stops/phuyupatamarka.json).

    node tools/stops/ground.mjs --grid <dem.json> data/regions/urubamba/stops/phuyupatamarka.json
    python3 tools/stops/phuyupatamarka.py <dem.json> [out.json]

The lines are read off Fejos's plan (1944, Fig. 3, with Figs. 4-8 for the
house groups and baths): u to the right, v up the hill, bearing 161. The plan
has no levels. They follow from the stairs, whose steps it draws one by one,
counted and taken at 15 to 20 cm; from the terrace walls between (four from
House Group 1 down to the lower road, 2.5 to 3 m each in the photographs); and
from the roads, of which the lower is all but level.
"""
import math, sys
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from layout import Layout

DATUM = 3575  # the lower road's level where it is lowest is -1.6
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/regions/urubamba/stops/phuyupatamarka.json'
site = Layout(sys.argv[1], DATUM, islands=True)
face, flight, house, walls = site.face, site.flight, site.house, site.walls
G = lambda *p: Polygon(p)

FJ = dict(evidence='sourced', source='fejos1944')
tread = dict(kind='terrace', surface='grass', thick=0.65, over=0.12, batter=8, stone='rustic', ref='Fig. 3; pp. 27-28: terraces between the houses and the roads, walls of rough stone leaning into the hill', **FJ)
platform = dict(kind='platform', surface='earth', thick=0.7, over=0.12, batter=7, stone='coursed', ref='Fig. 3', **FJ)
road = dict(kind='path', surface='paved', lay=True, thick=0.6, over=0.05, batter=7, stone='rustic', **FJ)
F3 = 'Fig. 3: the stairways of the site; steps counted on the plan'

# --- Stairs ---
def steps(id, at, to, y0, y1, width=1.4, ref='P. 26: stone steps wherever the road inclines', within=None):
    """A few steps up from `at` (y0) towards `to`, 0.3 m each."""
    n = max(2, round((y1 - y0) / 0.18)); l = math.dist(at, to); k = 0.3 * n / l
    flight(id, at, (at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k), y0, y1, width, n, ref=ref, within=within)
flight('stair-south', (-7.4, 42.2), (2.2, 38.1), 6.2, 11.5, 1.7, 33, ref=F3 + ', between the baths and the upper road')
flight('stair-north', (-20.6, 13.9), (2.2, 9.6), 3.0, 11.5, 1.8, 55, ref=F3 + ', from the terrace house to the upper road')
flight('stair-mid-1', (14.75, 4.7), (13.5, 8.9), 8.6, 11.5, 1.5, 16, ref=F3 + '; p. 25: down between House Groups 1 and 2')
flight('stair-mid-2', (21.0, 3.45), (15.5, 3.6), 4.6, 8.6, 1.5, 22, ref=F3 + '; p. 25: down between House Groups 1 and 2')
flight('stair-mid-3', (25.9, -4.3), (22.4, 2.7), -1.0, 4.6, 1.6, 31, ref=F3 + '; p. 25: down through four terraces to the lower road')
flight('stair-west-1', (45.7, 5.4), (34.4, 21.6), 1.0, 11.5, 1.8, 54, ref=F3 + ', from the upper road down the west side')
flight('stair-west-2', (57.0, -14.0), (47.0, 2.1), -8.1, 1.0, 1.8, 48, ref=F3 + ', on from the lower road')
flight('stair-hg4', (35.7, -12.2), (27.7, -7.3), -7.0, -1.0, 1.3, 34, ref=F3 + ', from the lower road towards House Group 4')
flight('stair-hg3', (26.0, -18.0), (20.6, -14.1), -6.0, -1.6, 1.5, 25, ref=F3 + ', from the lower road to House Group 3')
flight('stair-hg3-low', (35.6, -23.4), (33.2, -20.0), -7.8, -6.0, 1.2, 11, ref=F3 + ', within House Group 3')

# --- The six baths: a bay to each down the axis of the channel, the way beside them ---
A0, A1 = (-14.0, 43.0), (-26.0, 19.0); la = math.dist(A0, A1); d = ((A1[0] - A0[0]) / la, (A1[1] - A0[1]) / la); STEP = la / 4
ax = lambda t, o=0: (A0[0] + d[0] * t + d[1] * o, A0[1] + d[1] * t - d[0] * o)  # o: towards Plaza 1, east
BY = [6.2, 5.4, 4.6, 3.8, 3.0]
bath = 'Figs. 3 and 8; pp. 24-25: six baths, the first at the spring, the others evenly spaced down the side of Plaza 1'
water, bearing = [], round((161 + math.degrees(math.atan2(d[0], d[1]))) % 360, 1)
for k in range(4): steps(f'bath-steps-{k + 2}', ax(-3.35 + STEP * (k + 1) + 0.1, -3.2), ax(-3.35 + STEP * k, -3.2), BY[k + 1], BY[k], 1.2, 'Fig. 3: steps in the way beside the channel')
for k in range(5):
    a, b = -3.35 + STEP * k, -3.35 + STEP * (k + 1); y = BY[k]
    far = [LineString([ax(t, -12), ax(t)]).intersection(LineString([(-5.2, 50.5), (-22.6, 10.8)])).coords[0] for t in (a, b)]
    face(f'baths-{k + 2}', G(ax(a, 1.7), ax(b, 1.7), far[1], far[0]), y, **{**road, 'label': 'floor of the baths', 'ref': bath, 'thick': 0.6, 'over': 0.03, 'batter': 3, 'stone': 'fine-coursed'})
    water.append(dict(id=f'bath-{k + 2}', kind='fountain', at=[round(c, 2) for c in ax(a + 0.75)], size=[1.05, 1.0], bearing=bearing, wall=0.68, run=round(STEP - 0.75, 2), y=y, depth=0.12, spout=1.25 if k == 0 else 0.86, ref=bath, fills=[dict(fields=['size', 'depth', 'y', 'spout'], evidence='inferred', why='The plan shows the basins and the groove between them, not their heights')], **FJ))
face('spring', G((-24.5, 46.6), (-23.4, 56.6), (-15.0, 57.5), (-10.6, 50.6), ax(-3.35, -6.0), ax(-3.35, 1.7)), 8.6, **{**platform, 'surface': 'paved', 'ref': bath + '; Bath 1 a room about the spring, two niches in its back wall'})
s1, s2 = (-18.4, 53.4), ax(-3.35)
sb = (161 + math.degrees(math.atan2(s2[0] - s1[0], s2[1] - s1[1]))) % 360
water.append(dict(id='bath-1', kind='fountain', at=[s1[0], s1[1]], size=[1.3, 1.3], bearing=round(sb, 1), wall=0.7, run=round(math.dist(s1, s2), 2), y=8.6, depth=0.16, spout=0.9, ref=bath, fills=[dict(fields=['size', 'depth', 'y', 'spout'], evidence='inferred', why='The plan gives a room with a deep basin')], **FJ))

# --- The roads ---
LOW = 'Fig. 3; p. 26: the lower road, the main one, paved, almost level through the site'
UP = 'Fig. 3; pp. 23, 26: the upper road, at the foot of Plaza 2'
for id, y, P in [
    ('low-1', 2.0, [(-65.6, -1.5), (-61.6, 9.7), (-52.2, 16.2), (-40, 15.2), (-28.6, 13.6), (-23.2, 11.6), (-24.3, 8.8), (-29.2, 10.6), (-40, 12.2), (-51.6, 13.2), (-59, 7.9), (-62.6, -1.8)]),
    ('low-2', 0.8, [(-24.3, 8.8), (-23.2, 11.6), (-22.2, 10.1), (-19.5, 7.5), (-10, -1.6), (-11.9, -3.2)]),
    ('low-3', -0.4, [(-10, -1.6), (0, -11), (-1.9, -12.6), (-11.9, -3.2)]),
    ('low-4', -1.6, [(0, -11), (5, -16), (8, -18.2), (10.8, -18.8), (13.6, -17.8), (16.2, -15), (18.1, -11.7), (20.2, -9.2), (22.6, -11.2), (20.7, -14.3), (18.6, -17), (15.2, -20.3), (11, -21.6), (7.4, -20.6), (4.3, -18.6), (-1.9, -12.6)]),
    ('low-5', -1.0, [(20.2, -9.2), (25.2, -4.8), (26.8, -4.2), (31, -5.7), (30.6, -8.1), (27.6, -7.2), (22.6, -11.2)]),
    ('low-6', -0.3, [(31, -5.7), (35, -6.3), (41, -5), (42.6, -2.3), (45.2, -3), (42.6, -7.4), (36, -8.9), (30.6, -8.1)]),
    ('low-7', 1.0, [(42.6, -2.3), (43.7, 0), (43.7, 6), (43.0, 8.2), (48.9, 5.2), (45.2, -3)]),
    ('low-8', 1.6, [(48.9, 5.2), (46.6, 6.4), (49.5, 9.2), (54.5, 10.3), (59.4, 7.4), (62.2, 5.2), (60.8, 2.9), (57.6, 4.9), (54, 7), (50.4, 6.6)]),
    ('low-9', 2.4, [(62.2, 5.2), (67.2, 2.3), (73.4, -2.0), (72, -4.1), (65.9, 0), (60.8, 2.9)])]: face(id, G(*P), y, **{**road, 'label': 'lower road', 'ref': LOW})
for id, y, P in [
    ('up-1', 13.4, [(-2.1, 54.6), (1.1, 54.9), (1.0, 50), (2.0, 46.6), (-0.7, 46.3), (-1.7, 50)]),
    ('up-2', 12.4, [(-0.7, 46.3), (2.0, 46.6), (3.3, 40.6), (0.9, 40.2)]),
    ('up-3', 11.5, [(0.9, 40.2), (3.3, 40.6), (3.6, 36), (3.6, 20), (4.6, 13.5), (6.6, 10.9), (9.5, 9.5), (12.4, 10.1), (15, 11.5), (21, 17.2), (26.5, 23.5), (30.8, 27.5), (36.2, 23.4), (32.4, 20.2), (30.5, 23.4), (25.5, 19.6), (20, 14.4), (15.2, 9.4), (10, 7.6), (2.6, 8.4), (1.5, 13), (1.5, 36)])]: face(id, G(*P), y, **{**road, 'label': 'upper road', 'ref': UP})
# Between two stretches a few steps over the road's whole width, from the edge they share up into the higher.
for id, lo, hi in [('low-s2', 'low-2', 'low-1'), ('low-s3', 'low-3', 'low-2'), ('low-s4', 'low-4', 'low-3'), ('low-s5', 'low-4', 'low-5'), ('low-s6', 'low-5', 'low-6'), ('low-s7', 'low-6', 'low-7'), ('low-s8', 'low-7', 'low-8'), ('low-s9', 'low-8', 'low-9'), ('up-s2', 'up-3', 'up-2'), ('up-s1', 'up-2', 'up-1')]:
    a, b = (next(f for f in site.faces if f['id'] == k) for k in (lo, hi)); e = a['poly'].buffer(0.02).intersection(b['poly'].boundary)
    if e.geom_type != 'LineString': e = max(e.geoms, key=lambda g: g.length)
    p, q, m = Point(e.coords[0]), Point(e.coords[-1]), e.interpolate(0.5, normalized=True); up = ((p.y - q.y) / p.distance(q), (q.x - p.x) / p.distance(q))
    if not b['poly'].contains(Point(m.x + up[0] * 0.3, m.y + up[1] * 0.3)): up = (-up[0], -up[1])
    steps(id, (m.x, m.y), (m.x + 4 * up[0], m.y + 4 * up[1]), a['y'], b['y'], within=b['poly'])

# --- The plazas ---
face('plaza-2', G((3.6, 36), (3.6, 20), (4.6, 13.5), (6.6, 10.9), (9.5, 9.5), (12.4, 10.1), (15, 11.5), (21, 17.2), (24.4, 21.1), (22.5, 27), (16, 32.5), (9, 36.2)), 14.5, **{**platform, 'surface': 'rock', 'thick': 0.8, 'batter': 9, 'stone': 'fine-coursed', 'over': 0.25, 'ref': 'Fig. 3; p. 23: Plaza 2, a granite outcrop smoothed and held by a finely fitted wall in a curve'})
face('plaza-1-up', G((-46, 35), (-44, 38), (-38, 42.6), (-26, 46.6), ax(-3.35, 1.7), ax(7.5, 1.7), (-36, 33.4)), 5.2, **{**platform, 'ref': 'Fig. 3; pp. 22-23: Plaza 1, laid with rotted granite; one plaza on the plan, here in two levels for the slope'})
face('plaza-1', G((-46, 35), (-51.4, 20.4), (-49.8, 16.1), (-40, 15.2), (-28.6, 13.6), ax(30.15, 1.7), ax(7.5, 1.7), (-36, 33.4)), 3.4, **{**platform, 'ref': 'Fig. 3; pp. 22-23: Plaza 1, laid with rotted granite'})
steps('plaza-steps', (-41.4, 33.6), (-41.8, 38), 3.4, 5.2, 1.6, 'Between the two levels Plaza 1 is given here')
steps('plaza-steps-2', (-44.5, 14.7), (-44, 20), 2.0, 3.4, 1.6, 'Fig. 3: a stair at the corner of Plaza 1 by the stream')
site.faces.sort(key=lambda f: not f.get('stair', '').startswith(('low-s', 'up-s', 'plaza-steps')))  # (cut into the roads and plazas)

# --- Below the upper road: the fan between the two long stairs, the houses' two promontories ---
line = {
    'fan-1': [(-7.9, 41.0), (-16.4, 14.3)], 'fan-2': [(-4.4, 40.2), (-9.4, 12.6)], 'fan-3': [(-1.4, 39), (-1.4, 11)],
    'one-1': [(-8, 10.9), (-5, 5.6), (0.2, -2.6), (5, -10.2), (7.8, -12.4), (11, -12.9), (14, -11.8), (15.5, -9.5), (14.9, -7), (14, -4.4), (13.9, -1.6), (15.9, 1.4), (19, 2.5), (22, 2.9)],
    'one-2': [(-15.2, 12.3), (-10, 6), (-3.4, -2), (3.6, -10.8), (7.8, -14.6), (11, -16), (14, -14.8), (16.6, -11.6), (17.2, -8), (16.4, -4.4), (18.4, -0.6), (23, 1.4)],
}
road_in = [(-19.5, 7.5), (-10, -1.6), (0, -11), (5, -16), (8, -18.2), (10.8, -18.8), (13.6, -17.8), (16.2, -15), (18.1, -11.7), (19.2, -8.4), (20, -4), (24.2, -2.2)]
top = [(14.9, 4.4), (13.4, 8.6), (10, 7.6), (2.6, 8.4)]
face('house-1', G((-1.2, 9.2), (1.2, 4.4), (4.8, -2.6), (7.6, -8), (9.4, -9.9), (11.5, -10.4), (13.1, -9.4), (13.2, -7.4), (12, -3.6), (12, -0.6), (13.8, 3.2), (13.2, 7.9), (10, 7.6)), 10.5, **{**platform, 'thick': 0.65, 'over': 0.04, 'ref': 'Figs. 3 and 4; pp. 23-24: House Group 1 in an enclosure that runs out to a rounded point'})
steps('up-s3', (11.4, 6.3), (11.3, 8.4), 10.5, 11.5, 1.3, 'Fig. 4: the way into House Group 1 from the upper road')
steps('up-s4', (16.7, 8.9), (15.4, 10.3), 10.5, 11.5, 1.3, 'Fig. 3: the way into House Group 2 from the upper road')
face('mid-landing', G((13.8, 2.7), (15.6, 2.7), (15.6, 4.8), (13.8, 4.8)), 8.6, **{**platform, 'surface': 'paved', 'kind': 'path', 'over': 0.05})
face('mid-landing-2', G((20.9, 2.3), (23.4, 2.3), (23.4, 4.5), (20.9, 4.5)), 4.6, **{**platform, 'surface': 'paved', 'kind': 'path', 'over': 0.05})
TH = [(-21.6, 12.6), (-17.6, 11.9), (-17.6, 7.4), (-19.5, 7.5), (-22.2, 10.1)]
face('terrace-house', G(*TH), 0.9, **{**platform, 'kind': 'path', 'ref': 'Fig. 3; p. 25: the terrace house, its walls the height of the terrace, its door on the lower road'})
site.faces.insert(0, site.faces.pop())
face('one-1', G(*line['one-1'], *top, (-1.2, 9.5)), 7.4, **tread)
face('one-2', G(*line['one-2'], (22.6, 3), *top, (-1.2, 9.5)), 4.4, **tread)
face('one-3', G(*road_in, (22.6, 3), *top, (-1.2, 9.5), (-15.2, 12.3), (-20.6, 13.2)), 1.5, **tread)
face('one-4', G((18.1, -11.7), (20.2, -9.2), (25.2, -4.8), (24.2, -2.2), (20, -4)), 0.3, **tread)
SOUTH, NORTH = [(3, 38.6), (1.5, 36)], [(1.5, 13), (2.6, 9)]
face('fan-4', G(line['fan-3'][0], (1.5, 39), *SOUTH[1:], *NORTH, line['fan-3'][1]), 10.8, **tread)
face('fan-3', G(line['fan-2'][0], line['fan-3'][0], line['fan-3'][1], line['fan-2'][1]), 9.5, **tread)
face('fan-2', G(line['fan-1'][0], line['fan-2'][0], line['fan-2'][1], line['fan-1'][1]), 8.0, **tread)
face('fan-1', G((-7.9, 44.3), line['fan-1'][0], line['fan-1'][1], (-20.9, 14.6)), 6.6, **tread)
face('spring-2', G((-15.0, 57.5), (-10.6, 50.6), ax(-3.35, -6.0), (-7.9, 44.3), (-6.8, 43), (2.2, 39.2), (0.9, 40.2), (-0.7, 46.3), (-1.7, 50), (-2.1, 54.6), (-8, 57.8)), 10.4, **tread)

EN2 = [(14.6, 7.1), (18.5, 7), (23, 6.6), (26.8, 5.6), (28.2, 6.6), (28.4, 9.2), (27, 13.4), (25.9, 17), (26.6, 20.4)]
face('house-2', G(*EN2, (20, 14.4), (15.2, 9.4)), 10.5, **{**platform, 'thick': 0.65, 'over': 0.04, 'ref': 'Fig. 3; pp. 23-24: House Group 2 in an enclosure that runs out to a rounded point with windows'})
back = [(34.4, 21.6), (30.5, 23.4), (25.5, 19.6), (20, 14.4), (15.2, 9.4)]
for id, y, L in [
    ('two-1', 8.6, [(14.6, 6.2), (21, 5.7), (26, 4.4), (28.8, 5.2), (30, 7.6), (28.7, 13), (27.6, 17), (28.9, 21), (32.4, 23)]),
    ('two-2', 6.7, [(15.6, 4.6), (21, 4.4), (24.6, 3.4), (28, 2.3), (30.9, 4), (31.6, 7.8), (30, 14), (29.8, 18), (31.4, 20.4), (33.8, 21.4)]),
    ('two-3', 4.8, [(22.6, 2.8), (26.4, 0.9), (30.6, -0.4), (34, 0.8), (35.4, 4.4), (34.8, 9.4), (33.8, 15), (36.6, 18.8)]),
    ('two-4', 2.9, [(23.8, 0.4), (28.4, -2.2), (32.8, -3.4), (36.6, -2), (38.8, 1.8), (38.8, 6.4), (37.6, 10.4), (40.4, 13)]),
    ('two-5', 1.4, [(25.2, -4.8), (26.8, -4.2), (31, -5.7), (35, -6.3), (41, -5), (42.6, -2.3), (43.7, 0), (43.7, 6), (43, 8.2)])]: face(id, G(*L, *back, (14.9, 4.4)) if id != 'two-1' else G(*L, *back), y, **tread)
# West of the upper flight, up to the outcrop.
for id, y, P in [('west-1', 3.6, [(43.2, 8.6), (48.4, 6.8), (49.5, 9.2), (47.6, 12.4), (40.4, 13)]), ('west-2', 6.6, [(40.4, 13), (47.6, 12.4), (44.4, 16.4), (37.4, 17.4)]), ('west-3', 9.4, [(37.4, 17.4), (44.4, 16.4), (40.6, 21), (35.6, 21.8)])]: face(id, G(*P), y, **tread)

# --- Below the lower road, west: terraces beside the lower flight; House Group 4 and its terraces; House Group 3 on its ledge ---
W = [[(48.0, 1.8), (50.4, 6.6), (54, 7), (57.6, 4.9), (60.8, 2.9)], [(49.0, 0.4), (52, 3), (55.4, 3.9), (58, 3.2), (60.6, 1.6)], [(50.7, -2.2), (54, -0.6), (58, 0.3), (62, 0)], [(52.6, -5.2), (56, -3.5), (60, -2.9), (64.2, -3.2)], [(55, -9.0), (59, -6.9), (63, -6), (66.6, -5.9)], [(57.6, -13), (60.4, -11), (64, -10), (68.6, -9.7)]]
flight('stair-small', (68.4, -8.4), (61.2, 1.6), -7.4, 1.4, 1.2, 46, ref='Fig. 3: a second stair down the west edge, part cut in the rock')
for f in [f for f in site.faces if f.get('stair') == 'stair-small'][::-1]: site.faces.remove(f); site.faces.insert(0, f)
for k, y in enumerate([0.6, -1.4, -3.4, -5.4, -7.4]): face(f'west-low-{k + 1}', G(*W[k], *W[k + 1][::-1]), y, **tread)
rock = dict(kind='platform', surface='rock', thick=0.7, over=0.1, batter=6, stone='rustic', **FJ)
face('outlook', G((36, -8.9), (42.6, -7.4), (45.2, -3), (47.2, 1.2), (50.4, -5.6), (48.2, -9), (46.4, -12.4), (42.6, -13.8), (38.4, -13), (34.8, -10.9)), -2.4, **{**rock, 'ref': 'Fig. 3; p. 24: the outcrop over House Group 4, a curved wall with an open back on top of it'})
face('house-4c', G((48.2, -9.2), (51.2, -6.2), (55, -10.5), (52, -13.6)), -6.2, **{**platform, 'ref': 'Figs. 3 and 7; p. 24: House Group 4, three quadrilateral buildings on terraced soil at the foot of an outcrop'})
face('house-4', G((42.0, -14.2), (46.4, -12), (48.2, -9.2), (52, -13.6), (52.3, -16.4), (47.6, -20.4)), -7.6, **{**platform, 'ref': 'Figs. 3 and 7; p. 24: House Group 4'})
Q = [[(27.4, -7.2), (22.8, -11.2), (20.7, -14.3)], [(30.2, -8.8), (24.6, -14.2), (22.8, -16)], [(33, -10.6), (27.4, -16.6), (25.8, -18.2)], [(36.6, -13), (34, -16), (31.8, -19)], [(41.4, -14.4), (38.6, -17.8), (35.7, -21.4)],
    [(45, -18.2), (41.8, -20.8), (39, -23.9)], [(47.6, -20.4), (43.4, -23.8), (40.2, -27)], [(52.3, -16.4), (49.4, -21), (42.4, -28.4)], [(56.4, -14.6), (54.6, -19), (51.6, -25), (47.6, -31)]]
for k, y in enumerate([-2.6, -4.2, -5.6, -7.2, -8.8, -10.3, -11.8, -13.3]): face(f'low-west-{k + 1}', G(*Q[k], *Q[k + 1][::-1]), y, **tread)
LEDGE = 'Figs. 3 and 5; p. 24: House Group 3, on a ledge in the outcrop'
face('house-3', G((25, -18.8), (26.6, -17.2), (28.6, -18.2), (31.8, -18.7), (34.2, -19.4), (35.7, -21.4), (36.6, -23.6), (36, -25.6), (34, -27.2), (31.8, -28.2), (31.6, -32.4), (29.6, -34.6), (26.8, -34.9), (24.2, -32.6), (23.4, -30), (25.2, -27.4), (24.6, -23)), -6.0, **{**platform, 'ref': LEDGE})
face('house-3-low', G((36.6, -23.6), (38.6, -26.6), (39.6, -30), (38.8, -33.6), (36.6, -35), (33.4, -37.2), (30.4, -35.2), (31.6, -32.4), (31.8, -28.2), (34, -27.2), (36, -25.6)), -7.8, **{**platform, 'ref': LEDGE + '; the southern building on an upper and a lower level'})

# --- Below the lower road, north: the race of the channel, long terraces ---
R0, R1, N = (-28.4, 9.6), (-32.4, -16.5), 9; rl = math.dist(R0, R1); rd = ((R1[0] - R0[0]) / rl, (R1[1] - R0[1]) / rl)
rx = lambda t, o: (R0[0] + rd[0] * t - rd[1] * o, R0[1] + rd[1] * t + rd[0] * o)
for k in range(N):
    a, b, y = rl * k / N, rl * (k + 1) / N, round(0.6 - 1.1 * k, 2)
    face(f'race-{k + 1}', G(rx(a, 1), rx(b, 1), rx(b, -1), rx(a, -1)), y, **{**road, 'label': 'channel', 'thick': 0.5, 'ref': 'Fig. 3: the main channel, down from the lower road; its falls inferred'})
    water.append(dict(id=f'race-{k + 1}', kind='channel', line=[[round(c, 2) for c in rx(a + 0.1, 0)], [round(c, 2) for c in rx(b, 0)]], width=0.45, y=y, fall=1.4 if k == 0 else 1.1, evidence='inferred', source='fejos1944', ref='Fig. 3: the main channel below the lower road'))
B1, B2 = [(-24.3, 8.8), (-24.6, 1.4), (-23.8, 0.2)], [(-22.6, -3.2), (-20.4, -6.6), (-18, -9.4)]
face('north-1', G(*B1, (3.2, -21.4), (7.4, -20.6), (4.3, -18.6), (-1.9, -12.6), (-11.9, -3.2)).union(G((-29, 10.6), (-23.6, 9.4), (-22, -1), (-23.4, 0.6), (-30, 0.6))), -3.4, **tread)  # (each carried on to the race)
face('north-2', G(B1[-1], *B2, (2.0, -24.9), (3.2, -21.4)).union(G((-30.2, 0.6), (-23.4, 0.6), (-16.6, -9), (-31.6, -9))), -5.8, **tread)
face('north-3', G(B2[-1], (-18.8, -12), (-21.1, -17.9), (-11.4, -25.6), (-3, -32.4), (2, -24.9)).union(G((-31.6, -9), (-17, -9), (-20.8, -17.9), (-32.2, -16.9))), -8.4, **tread)
face('north-4', G((-21.1, -17.9), (-30.2, -21.8), (-18.4, -26.2), (-12, -29), (-4, -36.2), (-3, -32.4), (-11.4, -25.6)), -11.2, **tread)
face('east-1', G((-62, -9.4), (-62.2, -15.7), (-42, -18.9), (-34, -17.4), (-34, -10.6)), -5.0, **tread)
face('east-2', G((-62.2, -15.7), (-60.2, -22.4), (-48, -20.9), (-34.6, -22), (-34, -17.4), (-42, -18.9)), -7.4, **tread)
face('east-3', G((-60.2, -22.4), (-60, -30.4), (-49, -26.4), (-36, -26.6), (-34.6, -22), (-48, -20.9)), -9.8, **tread)
for k, (y, P) in enumerate([(-16.6, [(19.5, -31.5), (13, -39.5), (16, -43), (22.2, -35.4)]), (-18.6, [(22.2, -35.4), (16, -43), (18.4, -46), (25.2, -37.6)]), (-20.6, [(25.2, -37.6), (18.4, -46), (24, -47), (29.2, -40)]),
    (-33.6, [(6, -63.5), (11.5, -65), (22, -61.4), (30, -58.2), (35, -58.6), (43.5, -60.5), (43, -56), (30, -53.6), (12, -60)]), (-36.2, [(11.5, -65), (12.5, -68.6), (17, -69), (21, -70.4), (27, -65), (33.5, -62.6), (41, -65), (45, -64.4), (43.5, -60.5), (35, -58.6), (30, -58.2), (22, -61.4)])]): face(f'foot-{k + 1}', G(*P), y, **tread)

site.settle()
site.close(3.2)
site.open += [Point(-0.5, 54.8).buffer(1.5), Point(57.3, -14.4).buffer(1.2), Point(72.7, -3).buffer(1.4), Point(-64.2, -1.7).buffer(1.4)]  # where the roads come in and leave
site.banks(tread)
site.hold()

# --- The houses, one room each under a hip roof: from the middle of the wall that has the door, its direction, length and depth ---
def rect(c, a, l, w):
    e = (math.cos(math.radians(a)), math.sin(math.radians(a))); f = (-e[1], e[0])
    return [(c[0] + e[0] * x + f[0] * y, c[1] + e[1] * x + f[1] * y) for x, y in [(-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)]]
hip = lambda id, c, floor, height, ref, doors=((0, 0.5),), pitch=50, **k: house(id, c, floor, height, doors=doors, gable=False, ref=ref, source='fejos1944', **{**dict(thick=0.7, batter=0, evidence='sourced', roof=dict(type='hip', pitch=pitch, eave=0.45, thatch='ichu'), fills=[dict(fields=['roof', 'height'], evidence='inferred', why='P. 27: no gables stand, and Fejos takes the houses to have had hip roofs')]), **k})
BUILT = '; p. 27: walls upright, of white granite in courses, 1.5 to 2.5 m high'
hip('building-1', rect((6.1, 3.0), 18.5, 6.9, 3.6), 10.5, 2.3, 'Fig. 4: House Group 1' + BUILT)
hip('building-2', rect((21.4, 12.2), 220, 5.6, 3.7), 10.5, 2.3, 'Fig. 3: House Group 2' + BUILT, doors=((2, 0.5),))
hip('building-terrace', rect((-19.7, 10.0), -46, 2.6, 2.7), 0.9, 2.5, 'Fig. 3; p. 25: the terrace house', thick=0.5)
hip('building-4ab', rect((46.6, -15.2), 135.5, 5.6, 3.4), -7.6, 2.3, 'Fig. 7: two rooms side by side, drawn under one roof' + BUILT, doors=((2, 0.25), (2, 0.75)))
hip('building-4c', rect((51.3, -9.9), 133, 3.4, 2.6), -6.2, 2.3, 'Fig. 7: House Group 4' + BUILT, doors=((2, 0.5),))
def odd(id, P, floor, height, doors, windows, c, ref):
    """A house of a crooked outline, its roof's plates over the walls along the rectangle c."""
    house(id, P[:4], floor, height, gable=False, ref=ref, source='fejos1944', thick=0.6, batter=0, evidence='sourced', stone='rustic', roof=dict(type='hip', pitch=48, eave=0.35, thatch='ichu', rect=c), fills=[dict(fields=['roof', 'height'], evidence='inferred', why='P. 27: Fejos takes the houses to have had hip roofs')])
    site.houses[-1].update(outline=[list(p) for p in P], openings=[*[dict(type='door', at=list(p), width=0.85, height=1.75) for p in doors], *[dict(type='window', at=list(p), width=0.42, height=0.55, sill=1.05) for p in windows]])
odd('house-3-curved', [(28.9, -20.6), (32.4, -20.9), (33.8, -22.4), (33.8, -24.0), (31.6, -26.3), (30.2, -25.2)], -6.0, 2.4, [(29.5, -22.8)], [(33.8, -23.2), (32.8, -25.1)], rect((31.3, -23.3), 108, 5.0, 3.6), LEDGE)
odd('house-3-south', [(33.2, -30.4), (35.0, -28.0), (37.4, -28.9), (37.8, -31.6), (36.3, -33.2), (34.4, -32.6)], -7.8, 2.5, [(34.1, -29.2)], [(37.6, -30.2), (35.4, -32.9)], rect((35.6, -30.5), 80, 4.4, 3.4), LEDGE + '; the southern building')

# --- Walls that stand free ---
def free(id, P, y, h, thick=0.55, windows=(), ref='', stone='rustic'):
    walls.append(dict(id=id, kind='enclosure', line=[list(p) for p in P], thick=thick, foot=[y] * len(P), head=y + h, batter=0, stone=stone, **({'windows': [dict(at=list(p), width=0.4, height=0.6, sill=1.0) for p in windows]} if windows else {}), y=y, ref=ref, **FJ))
ENC = 'Figs. 3 and 4; p. 24: the enclosure\'s wall about the rounded point, with three windows; it stands in photographs'
free('enclosure-1', [(3.45, 1.1 - 0.4), (5.05, -2.4), (7.85, -7.75), (9.55, -9.55), (11.45, -10.02), (12.8, -9.15), (12.85, -7.4), (11.68, -3.65), (11.68, -0.55), (13.4, 3.1)], 10.5, 1.9, windows=[(8.7, -8.65), (10.5, -9.78), (12.83, -8.3)], ref=ENC)
free('enclosure-2', [(16.8, 7.4), (23.05, 6.95), (26.65, 6.0), (27.85, 6.85), (28.05, 9.1), (26.7, 13.3), (25.6, 16.8)], 10.5, 1.9, windows=[(25.0, 6.4), (27.95, 7.9), (27.4, 11.2)], ref=ENC)
free('yard-1', [(11.0, 6.4), (12.3, 5.2), (12.2, 3.6), (11.3, 2.4)], 10.5, 1.3, 0.45, ref='Fig. 4: a small irregular building beside the house, drawn as a low pen')
free('house-3-apse', [(24.9, -30.6), (25.5, -32.1), (27, -33.6), (28.8, -33.7), (30.2, -32.4), (30.6, -30.2), (30.2, -28.3)], -6.0, 2.2, windows=[(26.2, -32.85), (29.5, -33.05)], ref=LEDGE + '; a half round building with an open back')
free('house-3-long', [(26.0, -19.0), (26.6, -21.6), (27.6, -24.6), (28.9, -27.6)], -6.0, 2.0, windows=[(27.1, -23.1)], ref=LEDGE + '; the long wall of the narrow building against the rock')
free('outlook-wall', [(38.4, -8.9), (39.0, -10.6), (40.4, -11.6), (42.2, -11.2), (43.8, -9.6)], -2.4, 2.1, windows=[(39.7, -11.1), (41.3, -11.4)], ref='Fig. 3; p. 24: a curved wall with an open back on top of the outcrop')
for w in water:
    if w['kind'] != 'fountain': continue
    a = math.radians(w['bearing'] - 161); f = (math.sin(a), math.cos(a)); r = (f[1], -f[0]); o, l = w['at'], 1.8
    for s in (1, -1): free(f"{w['id']}-side-{'w' if s > 0 else 'e'}", [(round(o[0] + r[0] * 1.05 * s + f[0] * t, 2), round(o[1] + r[1] * 1.05 * s + f[1] * t, 2)) for t in (-0.6, l)], w['y'], 1.5 if w['id'] == 'bath-1' else 1.15, 0.4, ref=bath, stone='fine-coursed')
s = math.radians(sb - 161); f = (math.sin(s), math.cos(s)); r = (f[1], -f[0])
free('bath-1-back', [(round(s1[0] - f[0] * 0.95 + r[0] * k, 2), round(s1[1] - f[1] * 0.95 + r[1] * k, 2)) for k in (-1.25, 1.25)], 8.6, 2.0, 0.5, ref=bath, stone='fine-coursed')

# --- Rocks ---
stone = lambda id, at, r, top, foot, turn=0, ref='Fig. 3: rocks and ledges', **k: dict(id=id, at=list(at), r=list(r), turn=turn, top=top, foot=foot, ref=ref, **k, **FJ)
rocks = [
    stone('boulder', (-32.6, 32.8), (2.9, 4.6), 6.3, 2.6, -20, 'Fig. 3; p. 23: the carved boulder of Plaza 1, two seats cut in either side', seats=0.45),
    stone('plaza-2-dome', (12, 23.5), (8.4, 11.5), 15.05, 14.0, 0, 'P. 23: Plaza 2 a granite outcrop worked smooth', low=True),
    stone('nose', (16.4, -7.6), (1.9, 2.9), 4.2, -2.4, -8, lean=0.1),
    stone('ledge-west', (46.4, -5.4), (3.0, 5.6), -0.2, -9, -16, lean=0.25),
    stone('ledge-mid', (40.4, -13.2), (4.6, 2.2), -3.2, -13, 8, lean=0.5),
    stone('ledge-foot', (46.6, -11.6), (2.4, 2.0), -3.6, -9, 30, lean=0.4),
    stone('ledge-3-east', (22.6, -23.0), (4.4, 7.0), -8.2, -26, -8, lean=0.35),
    stone('ledge-3-north', (28.0, -36.6), (7.0, 4.0), -10.4, -33, 14, lean=0.4),
    stone('ledge-3-west', (41.6, -31.4), (4.6, 5.4), -11.2, -32, 30, lean=0.35),
    stone('foot-east', (18, -53), (8.5, 5.0), -26.5, -46, 15, lean=0.5),
    stone('foot-west', (34, -49), (9.5, 5.4), -25, -46, -12, lean=0.5),
    stone('stair-rock', (46.6, 16.4), (2.6, 3.2), 9.0, 1, 40, lean=0.3),
    dict(id='bridge', slab=True, at=[-28.7, 12.1], r=[1.5, 1.75], turn=-22, top=2.14, foot=1.7, ref='P. 26: one great slab of granite carries the lower road over the channel', **FJ),
]
site.write(OUT, dict(id='phuyupatamarka', name='Phuyupatamarka', frame='machu-picchu', origin=dict(lat=-13.206222, lon=-72.531681, bearing=161, datum=DATUM),
    about='Settlement on a steep spur at about 3,600 m, where the road over the pass comes down: two roads through it, one over the other, two plazas, six baths, four small groups of houses and curved terraces between them. Written by tools/stops/phuyupatamarka.py: the lines from Fejos\'s plan (1944, Figs. 3-8), the levels inferred from its stairs and from photographs. Local v is uphill, bearing 161.',
    inUse='May 1520: in use; a station on the road to Machu Picchu with six baths (inferred).'), water=water, rocks=rocks,
    ends=[dict(road='trail-east', at=[-0.5, 54.8], y=13.4), dict(road='trail-north', at=[57, -14.2], y=-8.1), dict(road='trail-upper', at=[72.7, -3.05], y=2.4)])

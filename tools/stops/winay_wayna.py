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
import math, sys
from shapely.geometry import LineString, Point, Polygon
from layout import Layout, between

DATUM = 2600
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/regions/urubamba/stops/winay-wayna.json'
site = Layout(sys.argv[1], DATUM)
face, flight, house, walls = site.face, site.flight, site.house, site.walls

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

fj = dict(evidence='inferred', source='osm')
WAY = 'ways 1422751190-1217 and building outlines 1422751194-1197, 1214; steps between the platforms from photographs'
platform = dict(kind='platform', surface='earth', thick=0.75, over=0.5, stone='coursed', ref=WAY, **fj)

# --- Stairs: bays of their own among the faces; `flight` also gives the steps ---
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

site.settle()
site.open.append(Point(0.2, 75.0).buffer(1.5))  # where the way comes in
VALLEY = (51.4, -51.55); site.open.append(Point(*VALLEY).buffer(1.2))  # where the road up from Chachabamba comes in
site.banks(tread)
site.hold()

# --- The houses: corners [front left, front right, back right, back left]; at, a point on the wall ---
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

site.write(OUT, dict(id='winay-wayna', name='Wiñay Wayna', frame='machu-picchu', origin=dict(lat=-13.192952, lon=-72.536558, bearing=0, datum=DATUM),
    about='Terraced settlement on a spur above the Urubamba, the last large stop before Intipunku: a bowl of curved terraces, an upper group behind a gateway, a long stair with ten baths, and a lower group of gabled houses in stepped rows with a lookout at its end. Written by tools/stops/winay_wayna.py: the lines from OpenStreetMap (ODbL), what stood on them from Fejos (1944), the steps between platforms from photographs; levels inferred. Local v is north.',
    inUse='May 1520: in use; a station on the road to Machu Picchu with many baths (inferred; Fejos reports Cuzco Plain ware on the surface).'), water=water,
    roads=[dict(id='way', line=[[1, 83], [-0.1, 77.5], [0.2, 74.9]], width=1.6, surface='paved', y1=61.2, evidence='sourced', source='osm', ref='Way 847023886: the path from the trail')],
    ends=[dict(road='chachabamba', at=list(VALLEY), y=23.6)])

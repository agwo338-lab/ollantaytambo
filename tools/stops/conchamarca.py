#!/usr/bin/env python3
"""Lays out Conchamarca and writes its plan (data/regions/urubamba/stops/conchamarca.json).

    node tools/stops/ground.mjs --grid <dem.json> data/regions/urubamba/stops/conchamarca.json
    python3 tools/stops/conchamarca.py <dem.json> [out.json]

The lines are read off Fejos's plan (1944, Fig. 14): p(x, y) takes a point of
the page, in pixels at 200 dpi, to plan metres, north up. The plan has no
levels: two terraces between the court and the road (p. 52), each taken at
the height of a retaining wall.
"""
import sys
from shapely.geometry import Point, Polygon
from layout import Layout

DATUM = 3551.5  # the court
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/regions/urubamba/stops/conchamarca.json'
site = Layout(sys.argv[1], DATUM, bank=2.0)
p = lambda x, y: ((x - 834) / 35, (897 - y) / 35)
G = lambda *q: Polygon([p(*a) for a in q])
FJ = dict(evidence='sourced', source='fejos1944')
F = 'Fig. 14'
tread = dict(kind='terrace', surface='grass', thick=0.6, over=0.12, batter=8, stone='rustic', ref=F + '; p. 52: the promontory is terraced', **FJ)
court = dict(kind='platform', surface='earth', thick=0.6, over=0.12, batter=6, stone='rustic', ref=F + '; p. 52: three rectangular houses in an enclosed courtyard, on the second terrace above the road', **FJ)
way = dict(kind='path', surface='paved', lay=True, thick=0.6, over=0.05, batter=6, stone='rustic', label='road', ref=F + '; p. 52: the road rounds the promontory below its terraces', **FJ)
UP = 'No way up from the road is drawn; a few steps set into the wall, inferred'
def flight(id, a, b, y0, y1, width, risers, ref=UP): site.flight(id, p(*a), p(*b), y0, y1, width, risers, ref=ref)

T1, T2, WEST, SOUTH, EAST = -1.7, -3.4, -5.6, -5.0, -3.4
flight('stair', (946, 748), (934, 672), 0, 1.8, 0.8, 9, F + ': the stair of nine steps beside the small room')
flight('from-road', (560, 1226), (560, 1168), SOUTH, T2, 1.0, 8)
flight('to-terrace', (640, 1156), (640, 1098), T2, T1, 1.0, 8)
flight('to-court', (770, 1086), (770, 1028), T1, 0, 1.1, 8)
flight('road-steps', (345, 1210), (392, 1238), WEST, SOUTH, 1.4, 4, 'The road rises round the promontory; steps inferred')
flight('road-steps-2', (872, 1212), (930, 1208), SOUTH, EAST, 1.4, 8, 'The road rises round the promontory; steps inferred')
OUTER = [(190, 640), (222, 830), (208, 960), (227, 1095), (290, 1188), (372, 1262), (470, 1288), (560, 1282), (700, 1262), (930, 1240), (1240, 1215)]
INNER = [(1240, 1160), (930, 1185), (710, 1208), (560, 1225), (480, 1230), (415, 1222), (340, 1165), (285, 1090), (263, 990), (275, 870), (275, 800), (240, 640)]
road = G(*OUTER, *INNER)
for id, y, box in [('road-west', WEST, [(100, 600), (330, 600), (330, 1150), (368, 1224), (300, 1320), (100, 1320)]), ('road-south', SOUTH, [(330, 1150), (900, 1150), (900, 1320), (300, 1320), (368, 1224)]), ('road-east', EAST, [(900, 1100), (1300, 1100), (1300, 1320), (900, 1320)])]:
    site.face(id, road.intersection(G(*box)), y, **{**way, 'sheer': 1.8})
site.face('landing', G((905, 630), (948, 628), (946, 672), (912, 672)), 1.8, **{**way, 'label': 'way', 'ref': F})
site.face('court', G((512, 722), (930, 722), (936, 740), (942, 650), (1124, 634), (1132, 764), (1156, 1036), (1006, 1070), (920, 1084), (835, 1088), (700, 1080), (512, 1077)), 0, **court)
LOWER = [(378, 838), (352, 910), (347, 1000), (370, 1060), (420, 1120), (500, 1156), (560, 1158), (700, 1152), (835, 1143)]
site.face('terrace-1', G(*LOWER[:-1], (930, 1143), (1240, 1120), (1240, 1000), (1156, 1036), (1006, 1070), (920, 1084), (835, 1086), (700, 1078), (512, 1077), (512, 722), (440, 770)), T1, **tread)
site.face('terrace-2', G((318, 795), (277, 800), *INNER[2:][::-1][2:], (1240, 1162), (1240, 1120), (930, 1143), *LOWER[::-1][1:]), T2, **{**tread, 'ref': tread['ref'] + '; east of the walls\' ends in the figure carried on beside the road, inferred'})

site.settle()
site.close(1.4)
site.open += [Point(p(212, 640)).buffer(1.2), Point(p(1240, 1188)).buffer(1.2), Point(p(927, 628)).buffer(0.8)]  # the road's two ends, and the way on up the hill
site.banks(tread)
site.hold()

GABLE = [dict(fields=['roof', 'height'], evidence='inferred', why='The figure gives the houses\' plans alone; thatched gables as on the house beside the road farther north (p. 52)')]
def house(id, q, ref, **k): site.house(id, [p(*a) for a in q], 0, 2.5, ref=F + ref, source='fejos1944', evidence='sourced', stone='coursed', fills=GABLE, **k)
house('house-west', [(699, 773), (699, 1077), (513, 1075), (513, 773)], ': the western house, fourteen niches', doors=[(0, 0.52)])
house('house-north', [(723, 885), (930, 885), (930, 724), (723, 724)], ': the northern house, open towards the court', front=0)
house('house-east', [(970, 781), (1005, 1067), (1153, 1036), (1130, 762)], ': the eastern house', doors=[(0, 0.49)])
q = [(957, 662), (1111, 650), (1118, 752), (978, 764)]
site.house('house-small', [p(*a) for a in q], 0, 2.1, gable=False, ref=F + ': the small room behind the eastern house', source='fejos1944', evidence='sourced', thick=0.55, batter=0, stone='rustic', roof=dict(type='hip', pitch=46, eave=0.35, thatch='ichu'), fills=GABLE)
site.houses[-1]['openings'] = [dict(type='door', at=[round(c, 2) for c in p(970, 728)], width=0.75, height=1.65)]

R2 = lambda q: [round(c, 2) for c in p(*q)]
site.walls.append(dict(id='court-wall', kind='enclosure', line=[R2(q) for q in [(800, 1074), (835, 1077), (920, 1073), (1000, 1059)]], thick=0.5, foot=[-0.4] * 4, head=1.2, batter=0, stone='rustic', y=0, ref=F + '; p. 52: the wall that closes the court', **FJ))
rocks = [dict(id='nose', at=R2((250, 1330)), r=[2.6, 1.8], turn=35, top=-8.2, foot=-16, lean=0.2, ref=F + ': the rock of the promontory, inferred', evidence='inferred', source='choice')]
site.write(OUT, dict(id='conchamarca', name='Conchamarca', frame='machu-picchu', origin=dict(lat=-13.226855, lon=-72.515697, bearing=0, datum=DATUM),
    about='Three houses round a small court on a terraced promontory facing Sayacmarca, on the second terrace above the road, which rounds it. Written by tools/stops/conchamarca.py: the lines from Fejos\'s plan (1944, Fig. 14), the levels inferred. OpenStreetMap\'s point for the ruin lies 14 m to the north-east, where the model\'s ground falls more steeply than the plan allows.',
    inUse='May 1520: in use; it belongs to the road (inferred).'), rocks=rocks,
    ends=[dict(road='trail-5a2', at=R2((213, 652)), y=WEST), dict(road='trail-west', at=R2((1228, 1188)), y=EAST)])

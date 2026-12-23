#!/usr/bin/env python3
"""Lays out Sayacmarca and writes its plan (data/regions/urubamba/stops/sayacmarca.json).

    node tools/stops/ground.mjs --grid <dem.json> data/regions/urubamba/stops/sayacmarca.json
    python3 tools/stops/sayacmarca.py <dem.json> [out.json]

The lines are read off Fejos's plan (1944, Fig. 9): p(x, y) takes a point of
the figure, in pixels of the page at 300 dpi, to plan metres. The plan has no
levels. They follow from its stairs, whose steps it draws one by one, from
the text (pp. 29-33) and from photographs, with the entrance court at 0.
"""
import math, sys
from shapely.geometry import LineString, Point, Polygon
from layout import Layout

DATUM = 3601  # the entrance court
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/regions/urubamba/stops/sayacmarca.json'
site = Layout(sys.argv[1], DATUM, islands=True)
SCALE = 24.05  # pixels a metre, by the figure's bar
p = lambda x, y: ((x - 743) / SCALE, (1215 - y) / SCALE)
G = lambda *q: Polygon([p(*a) for a in q])
L = lambda *q: [tuple(round(c, 2) for c in p(*a)) for a in q]
face, walls = site.face, site.walls

FJ = dict(evidence='sourced', source='fejos1944')
F9 = 'Fig. 9'
tread = dict(kind='terrace', surface='grass', thick=0.65, over=0.12, batter=7, stone='rustic', ref=F9 + '; p. 31: the three terraces on the northern side', **FJ)
court = dict(kind='platform', surface='earth', thick=0.7, over=0.12, batter=6, stone='rustic', ref=F9, **FJ)
way = dict(kind='path', surface='paved', lay=True, thick=0.65, over=0.05, batter=6, stone='rustic', **FJ)
STEPS = F9 + ': steps counted on the plan'
def flight(id, a, b, y0, y1, width, risers, ref=STEPS, bay=1.3): site.flight(id, p(*a), p(*b), y0, y1, width, risers, ref=ref, bay=bay)

# --- Levels ---
COURT, LAND, PASS, ONE, T1, T2, T3 = 0, -1.7, -1.1, -1.9, -3.4, -3.7, -6.0
YARD, THREE, LOW, FOUR, FIVE, WEST = -4.6, -3.1, -5.8, -7.4, -6.7, -10.8
STRIP = -10.0  # outside House Group 4
SPRING, END = 1.6, -2.0  # the water channel, from the spring down to Bath 1

# --- Stairs ---
flight('entry', (958, 690), (967, 584), LAND, COURT, 1.3, 9)
flight('to-passage', (985, 766), (1016, 762), LAND, PASS, 1.0, 3)
flight('to-one', (1094, 829), (1050, 797), ONE, PASS, 1.2, 5)
flight('great-stair', (937, 882), (995, 795), T2, LAND, 1.2, 10, STEPS + '; p. 31: down from the court to the uppermost of three terraces')
flight('to-yard', (800, 1143), (814, 1092), YARD, T2, 1.2, 6)
flight('to-bath-3', (720, 1196), (757, 1120), -4.8, T2, 0.9, 6, 'The way behind Bath 3 falls between two terraces; steps inferred')
flight('to-low', (641, 1199), (700, 1222), LOW, -4.8, 1.2, 5)
flight('to-three', (752, 1254), (888, 1293), YARD, THREE, 1.3, 7, STEPS + '; p. 31: the stairway up to House Group 3')
flight('two-three', (873, 1428), (884, 1382), YARD, THREE, 1.0, 7, F9 + ': steps from House Group 3 into House Group 2; drawn shorter than the levels here need')
flight('to-four', (823, 1726), (843, 1662), FOUR, LOW, 1.2, 8)
flight('to-five', (909, 1884), (921, 1842), FIVE, LOW, 1.1, 5)
flight('five-upper', (1040, 1898), (1040, 1866), FIVE, LOW, 1.0, 4, 'P. 32: House Group 5 lies on two levels; steps before the upper room inferred')
flight('to-west', (352, 1786), (474, 1628), STRIP, LOW, 1.0, 23, 'From the passage round the corner of House Group 4 to the western terrace, where the wall has fallen; inferred')
flight('west-gate', (1052, 2094), (992, 2132), WEST - 1.5, WEST, 1.1, 8, STEPS + '; the stair outside the western gate')

# --- Baths ---
B2, B3 = (838, 1224), (694, 1160)
face('bath-2', G((818, 1196), (872, 1210), (850, 1254), (797, 1252)), YARD, **{**way, 'label': 'floor of the bath', 'ref': F9 + '; p. 32: Bath 2'})
face('bath-3', G((690, 1112), (737, 1138), (712, 1196), (694, 1192), (645, 1178), (655, 1150)), LOW, **{**way, 'label': 'floor of the bath', 'ref': F9 + '; p. 32: Bath 3'})

# --- The channel, along the hillside's edge from the spring to Bath 1 ---
C = [(1243, 372), (1226, 465), (1216, 540), (1196, 600), (1222, 668), (1268, 738), (1290, 800), (1300, 890), (1284, 965), (1212, 1036), (1172, 1100), (1150, 1165), (1108, 1230), (1092, 1262)]
run = [round(SPRING + (END - SPRING) * k / (len(C) - 2), 2) for k in range(len(C) - 1)]
for k in range(len(C) - 1):
    strip = LineString([p(*q) for q in C]).buffer(0.62, cap_style='flat', join_style='mitre'); (a, b) = p(*C[k]), p(*C[k + 1])
    # (Its part of the strip: what lies nearer to this stretch than to the others.)
    d = ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)); n = (-d[1] * 2, d[0] * 2)
    face(f'channel-bed-{k + 1}', Polygon([(a[0] + n[0], a[1] + n[1]), (b[0] + n[0], b[1] + n[1]), (b[0] - n[0], b[1] - n[1]), (a[0] - n[0], a[1] - n[1])]).buffer(0.25).intersection(strip), run[k], **{**way, 'thick': 0.5, 'label': 'channel', 'ref': F9 + "; pp. 29-31: the masonry-lined channel from the spring down the south side of the site to the baths"})

# --- The road, the court, the curved building ---
face('road', G((982, 118), (1016, 118), (1020, 385), (1003, 410), (960, 520), (950, 584), (928, 584), (936, 520), (984, 410)), COURT, **{**way, 'label': 'road', 'ref': F9 + ': the paved road with a wall along its outer side'})
face('court', G((1016, 385), (1050, 386), (1090, 403), (1130, 420), (1192, 446), (1206, 470), (1200, 545), (1180, 592),
    (1172, 604), (1268, 758), (1276, 846), (1245, 884), (1205, 884), (1130, 848), (1000, 740), (978, 640), (984, 584), (940, 584), (960, 500)), COURT, **{**court, 'ref': F9 + '; p. 29: the entrance court, and the curved building that opens on it'})
face('spring', G((1192, 446), (1210, 372), (1222, 352), (1262, 372), (1226, 465), (1212, 480)), SPRING, **{**way, 'label': 'floor by the spring', 'ref': F9 + '; p. 29: the spring over the court, at the head of the channel'})
flight('to-spring', (1200, 452), (1229, 385), COURT, SPRING, 1.0, 9, STEPS + '; p. 29: up towards the ridge and the spring')
face('hollow', G((1090, 403), (1096, 332), (1120, 326), (1172, 362), (1160, 400), (1130, 420)), COURT - 0.35, **{**court, 'ref': F9 + '; p. 29: a slightly sunk place opposite the curved building, its use unknown'})
face('rise-1', G((1050, 386), (1060, 256), (1130, 290), (1218, 348), (1192, 446), (1130, 420), (1160, 400), (1172, 362), (1120, 326), (1096, 332), (1090, 403)), 0.7, **{**court, 'surface': 'grass', 'kind': 'terrace', 'ref': F9 + ': the ground held over the court'})
face('rise-2', G((1060, 256), (1062, 220), (1092, 222), (1155, 262), (1262, 372), (1222, 352), (1130, 290)), 2.2, **{**court, 'surface': 'grass', 'kind': 'terrace', 'ref': F9 + ': the ground held over the court'})
face('landing', G((924, 684), (984, 684), (1000, 740), (1016, 752), (1012, 778), (1016, 803), (985, 785), (974, 790), (962, 745), (936, 712)), LAND, **{**way, 'sheer': 2.0, 'label': 'way', 'ref': F9})
face('entry-side', G((928, 584), (984, 584), (978, 640), (984, 684), (924, 684), (922, 650)), LAND, **{**way, 'sheer': 1.6, 'label': 'way', 'ref': F9})
face('passage', G((1000, 740), (1130, 848), (1090, 838), (1016, 803), (1012, 778), (1016, 752)), PASS, **{**way, 'label': 'passage', 'ref': F9 + ': the passage behind the curved building'})

# --- House Group 1, the terraces on the northern side ---
face('one', G((1090, 838), (1100, 822), (1130, 848), (1205, 884), (1245, 884), (1276, 846), (1310, 880), (1284, 965), (1212, 1036), (1172, 1100), (1140, 1122), (1020, 1064), (974, 1036), (1010, 950), (1028, 948)), ONE, **{**court, 'over': 0.5, 'ref': F9 + '; p. 31: House Group 1'})
face('room-three', G((974, 1022), (1022, 1064), (982, 1134), (921, 1106)), T1, **{**court, 'ref': F9 + ': the small room north of the central house'})
face('terrace-1', G((1016, 803), (1090, 838), (1025, 950), (960, 1040), (915, 1125), (872, 1210), (818, 1196), (848, 1140), (830, 1128), (944, 924), (952, 890)), T1, **{**tread, 'ref': F9 + ': the narrow strips at the foot of House Groups 1 and 3'})
face('terrace-2', G((974, 790), (985, 785), (1016, 803), (952, 890), (944, 924), (830, 1128), (795, 1090), (757, 1150), (735, 1140), (955, 808)), T2, **tread)
face('terrace-3', G((903, 757), (955, 808), (735, 1140), (690, 1112), (655, 1150), (648, 1146)), T3, **{**tread, 'sheer': 2.6})
face('yard-two', G((830, 1128), (848, 1140), (818, 1196), (797, 1252), (765, 1245), (722, 1252), (757, 1150), (795, 1130)), YARD, **{**way, 'label': 'way', 'ref': F9})
face('behind-bath', G((735, 1138), (757, 1150), (722, 1252), (690, 1240), (700, 1192)), -4.8, **{**way, 'label': 'way', 'ref': F9})

# --- House Group 3, the boulder, House Group 2 ---
face('three', G((1022, 1064), (1140, 1122), (1150, 1165), (1108, 1230), (1086, 1262), (1100, 1335), (1116, 1390), (1108, 1512), (1000, 1512), (958, 1486), (935, 1432), (905, 1392), (868, 1382), (890, 1312), (895, 1268), (850, 1254), (872, 1210), (915, 1125), (980, 1136)), THREE, **{**court, 'over': 0.4, 'ref': F9 + '; p. 32: House Group 3 round its court'})
face('two', G((722, 1252), (742, 1265), (890, 1312), (868, 1382), (905, 1392), (935, 1432), (958, 1486), (1000, 1512), (1070, 1520), (1060, 1682), (503, 1550), (622, 1212), (690, 1240)), YARD, **{**court, 'ref': F9 + '; p. 31: House Group 2, two gabled houses, a long room and an alcove'})

# --- The lowest way, House Groups 4 and 5, the western terraces ---
face('low-way', G((655, 1150), (645, 1178), (694, 1192), (690, 1240), (622, 1212), (503, 1550), (1060, 1682), (1070, 1520), (1108, 1512), (1118, 1512), (1150, 1580), (1140, 1612), (1162, 1666), (1130, 1697), (978, 1692), (955, 1775), (937, 1866), (900, 1856), (957, 1690), (497, 1578), (485, 1637), (462, 1625), (510, 1362), (517, 1290), (640, 1160)), LOW, **{**way, 'label': 'way', 'ref': F9 + '; p. 32: along the lowest terrace, behind House Group 2 and through the narrow passage'})
face('four', G((497, 1578), (957, 1690), (905, 1846), (866, 2000), (786, 2084), (318, 1974), (360, 1800)), FOUR, **{**court, 'ref': F9 + '; p. 32: House Group 4, seven buildings round the largest court'})
face('five-top', G((978, 1692), (1130, 1697), (1152, 1782), (1170, 1868), (937, 1872), (955, 1775)), LOW, **{**court, 'ref': F9 + '; p. 32: the upper level of House Group 5'})
face('five', G((937, 1872), (1170, 1868), (1152, 1782), (1198, 1842), (1210, 1890), (1212, 2020), (1122, 2032), (1072, 2074), (786, 2084), (866, 2000), (905, 1846)), FIVE, **{**court, 'ref': F9 + '; p. 32: the lower court of House Group 5'})
face('north-west', G((462, 1625), (497, 1578), (360, 1800), (318, 1974), (284, 1978), (333, 1788)), STRIP, **{**way, 'surface': 'earth', 'label': 'way', 'ref': F9 + ': between House Group 4 and the wall that has fallen'})
face('west', G((284, 1978), (318, 1974), (786, 2084), (957, 2076), (985, 2116), (1000, 2110), (1006, 2130), (985, 2150), (646, 2352), (305, 2006)), WEST, **{**tread, 'sheer': 3.0, 'ref': F9 + ': the triangular terrace at the western end, with its gate'})
face('salient', G((234, 1800), (252, 1800), (330, 1800), (284, 1978), (176, 1956), (240, 1884)), -12.4, **{**tread, 'sheer': 2.6, 'ref': F9 + ': the outwork at the north-western corner'})
face('gate-side', G((957, 2076), (1046, 2072), (1050, 2084), (1000, 2110), (985, 2116)), FIVE - 1.6, **{**court, 'ref': F9 + ': the masonry beside the western gate'})

site.settle()
site.close(2.4)
site.open += [Point(p(999, 118)).buffer(1.2), Point(p(1053, 2093)).buffer(1.0)]  # where the road comes in, and the stair outside the western gate
site.banks(tread)
site.hold()

# --- Houses ---
HIP = [dict(fields=['roof', 'height'], evidence='inferred', why='Pp. 31-32: level walls without gables; hip roofs as Fejos takes them at Phuyupatamarka (p. 27)')]
def frame(q):
    """The rectangle a roof's plates lie on over four corners that make none quite."""
    m = [sum(c[k] for c in q) / 4 for k in (0, 1)]; e = [(q[1][k] - q[0][k] + q[2][k] - q[3][k]) / 2 for k in (0, 1)]; l = math.hypot(*e); e = [c / l for c in e]; f = (-e[1], e[0])
    w = abs(sum(((q[3][k] - q[0][k]) + (q[2][k] - q[1][k])) / 2 * f[k] for k in (0, 1)))
    return [(round(m[0] + e[0] * x + f[0] * y, 2), round(m[1] + e[1] * x + f[1] * y, 2)) for x, y in [(-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)]]
def hip(id, q, floor, height, ref, doors=(), windows=(), listed=False, pitch=48):
    c = [p(*a) for a in q]
    site.house(id, c, floor, height, gable=False, ref=F9 + ref, source='fejos1944', thick=0.7, batter=0, evidence='sourced', stone='rustic', roof=dict(type='hip', pitch=pitch, eave=0.4, thatch='ichu', rect=frame(c)), fills=HIP)
    site.houses[-1]['openings'] = [] if listed else [*[dict(type='door', at=list(L(d)[0]), width=0.85, height=1.75) for d in doors], *[dict(type='window', at=list(L(d)[0]), width=0.42, height=0.55, sill=1.1) for d in windows]]
    if listed: site.houses[-1]['walls'] = 'listed'
def free(id, q, y, h, thick=0.6, windows=(), ref='', stone='rustic', sill=1.1):
    walls.append(dict(id=id, kind='enclosure', line=[list(a) for a in L(*q)], thick=thick, foot=[(y if not isinstance(y, list) else y[i]) - 0.4 for i in range(len(q))], head=[(y if not isinstance(y, list) else y[i]) + h for i in range(len(q))] if isinstance(y, list) else y + h,
        batter=0, stone=stone, **({'windows': [dict(at=list(L(a)[0]), width=0.42, height=0.58, sill=sill) for a in windows]} if windows else {}), y=min(y) if isinstance(y, list) else y, ref=F9 + ref, **FJ))
H = 2.4
hip('house-one', [(1018, 953), (1170, 1030), (1132, 1106), (980, 1030)], ONE, H, '; p. 31: the large house of House Group 1', doors=[(1097, 992)], windows=[(1150, 1068)])
hip('house-triangle', [(1214, 918), (1276, 898), (1284, 936), (1246, 974)], ONE, 2.1, '; p. 31: the small, irregularly triangular house of House Group 1', doors=[(1265, 955)])
hip('house-small', [(966, 1033), (1012, 1057), (977, 1125), (932, 1100)], T1, 2.2, ': the small room at the terrace\'s level', doors=[(944, 1077)])
hip('house-three', [(944, 1160), (1080, 1214), (1030, 1290), (898, 1238)], THREE, H, '; p. 32: the central house of House Group 3', doors=[(966, 1266)], windows=[(1000, 1182), (1040, 1198)])
hip('house-three-south', [(1052, 1396), (1108, 1396), (1100, 1503), (1044, 1503)], THREE, 2.2, '; p. 32: the third house of House Group 3; its western side, which the figure leaves open, taken as its front', listed=True)
free('house-three-south-a', [(1050, 1436), (1052, 1396), (1108, 1396), (1100, 1503), (1040, 1503)], THREE, 2.2, ref=': the third house of House Group 3')
hip('house-long', [(630, 1231), (706, 1256), (624, 1556), (519, 1535)], YARD, 2.6, '; p. 31: the long room of House Group 2, two doors on the court', doors=[(673, 1378), (648, 1467)])
GB = [dict(fields=['roof', 'height'], evidence='sourced', why='P. 31: the two gabled houses, with stone pegs on the gables')]
gable = lambda id, q, ref, doors, windows=(): site.house(id, [p(*a) for a in q], YARD, 2.6, doors=doors, windows=windows, ref=F9 + ref, source='fejos1944', evidence='sourced', stone='coursed', fills=GB)
gable('house-gable-east', [(744, 1272), (886, 1316), (864, 1406), (721, 1362)], '; p. 31: the eastern gabled house', [(2, 0.5)], [(0, 2)])
gable('house-gable-west', [(692, 1497), (838, 1534), (815, 1622), (668, 1586)], '; p. 31: the western gabled house', [(0, 0.46)])
hip('house-south', [(1000, 1532), (1060, 1532), (1050, 1668), (990, 1654)], YARD, H, '; p. 31: the southern room, open towards the court', listed=True)
free('house-south-a', [(1000, 1532), (1060, 1532), (1050, 1668), (990, 1654), (992, 1622)], YARD, H, ref=': the southern room of House Group 2')
hip('house-four-north', [(512, 1592), (600, 1614), (512, 1902), (376, 1870)], FOUR, H, '; p. 32: the northern building with two doors', doors=[(573, 1703), (537, 1818)])
hip('house-four-west', [(376, 1870), (512, 1902), (512, 2006), (338, 1966)], FOUR, H, '; p. 32: a room on the western side', listed=True)
free('house-four-west-a', [(368, 1880), (338, 1966), (780, 2070), (786, 2068)], FOUR, H, ref=': the western wall of House Group 4')
free('house-four-west-b', [(534, 1925), (518, 2004)], FOUR, H, ref=': a wall between two rooms')
hip('house-four-open', [(534, 1908), (730, 1954), (707, 2050), (518, 2008)], FOUR, H, '; p. 32: the western building, open towards the court', listed=True)
free('house-four-open-a', [(727, 1956), (707, 2046)], FOUR, H, ref=': the end of the open building')
free('house-four-open-b', [(624, 1931), (639, 1935)], FOUR, H - 0.1, 0.5, ref=': a pier under the front\'s beam, inferred')
hip('house-four-east', [(651, 1632), (814, 1672), (798, 1734), (636, 1694)], FOUR, H, '; p. 32: the eastern building, open towards the court', listed=True)
free('house-four-east-a', [(637, 1690), (651, 1632), (814, 1672), (799, 1730)], FOUR, H, ref=': the eastern open building')
hip('house-four-south', [(864, 1677), (942, 1696), (862, 1988), (769, 1966)], FOUR, H, '; p. 32: two rooms side by side, drawn here under one roof', doors=[(838, 1757), (793, 1890)])
free('house-four-south-a', [(826, 1820), (896, 1838)], FOUR, H, 0.6, ref=': the wall between the two rooms')
hip('house-five-a', [(980, 1702), (1128, 1706), (1140, 1788), (962, 1784)], LOW, 2.2, '; p. 32: the first upper room of House Group 5', listed=True)
free('house-five-a-1', [(966, 1754), (980, 1702), (1128, 1706), (1138, 1776)], LOW, 2.2, ref=': the first upper room of House Group 5')
hip('house-five-b', [(962, 1784), (1140, 1790), (1136, 1862), (946, 1862)], LOW, 2.2, '; p. 32: the second upper room of House Group 5', doors=[(1040, 1862)])
hip('house-five-c', [(880, 1988), (1010, 1984), (1013, 2064), (880, 2070)], FIVE, H, '; p. 32: the closed lower room of House Group 5', doors=[(941, 1986)])
hip('house-five-d', [(1124, 1903), (1200, 1898), (1202, 2010), (1126, 2020)], FIVE, H, '; p. 32: the lower room open towards the court', listed=True)
free('house-five-d-1', [(1124, 1903), (1200, 1898), (1202, 2010), (1126, 2020)], FIVE, H, ref=': the open lower room of House Group 5')

# --- Walls that stand free ---
CURVE = [(990, 636), (1014, 732), (1140, 838), (1210, 870), (1243, 870), (1262, 840), (1254, 766), (1160, 612), (1132, 618)]
free('curved-wall', CURVE, COURT, 2.6, 0.75, windows=[(1045, 758), (1080, 788), (1115, 817), (1175, 854), (1257, 790), (1230, 727), (1200, 678)], ref='; p. 29: the semicircular building, its curved back wall with a row of small windows, its front mostly open', stone='coursed')
hip('curved', [(1000, 652), (1152, 606), (1262, 806), (1118, 836)], COURT, 2.6, '; p. 29: the semicircular building, "probably roofed despite its size"', listed=True, pitch=42)
for k, q in enumerate([(1046, 640), (1092, 626)]): free(f'curved-pier-{k + 1}', [(q[0] - 7, q[1] + 2), (q[0] + 7, q[1] - 2)], COURT, 2.5, 0.55, ref=': a pier under the beam of the open front, inferred')
free('road-wall', [(990, 122), (994, 405), (952, 520), (936, 584), (930, 650), (936, 690), (966, 738), (980, 776)], [COURT] * 4 + [-1.1, LAND, LAND, LAND], 0.8, 0.5, ref=': the wall along the outer side of the road')
free('one-passage', [(1138, 860), (1200, 906)], ONE, 1.5, 0.5, ref=': the wall between the passage and House Group 1')
free('one-west', [(1080, 846), (1020, 946)], ONE, 1.4, 0.6, ref=': the wall along the edge of House Group 1')
free('yard-wall', [(841, 1142), (812, 1192)], YARD, 1.6, 0.5, ref=': the wall between the way and the upper terrace')
free('alcove', [(690, 1492), (648, 1484), (632, 1558)], YARD, 2.1, 0.6, windows=(), ref='; p. 31: the alcove between two houses, four niches in it')
free('low-wall', [(648, 1172), (532, 1294), (518, 1366), (470, 1626), (342, 1790), (296, 1972)], [LOW, LOW, LOW, LOW, STRIP, STRIP], 0.75, 0.5, ref=': the outer wall along the lowest way')
free('three-south', [(1040, 1503), (1000, 1503), (966, 1484)], THREE, 1.5, 0.55, ref=': the wall round the south of House Group 3')
free('alcove-wing', [(690, 1540), (660, 1531)], YARD, 2.1, 0.5, ref='; p. 31: one of the two short wings that screen the alcove')
free('five-south', [(1050, 2062), (1074, 2064), (1118, 2024)], FIVE, 1.5, 0.55, ref=': the outer wall of House Group 5')
free('west-wall', [(300, 1998), (646, 2338), (960, 2146)], WEST, 1.0, 0.55, ref=': the wall of the western terrace')

# --- Water ---
water, bearing = [], lambda du, dv: round((105 + math.degrees(math.atan2(du, dv))) % 360, 1)
def bath(id, at, d, y, spout, run, ref):
    """A basin at `at`, the water leaving along d, in a small room."""
    o, l = p(*at), math.hypot(*d); f = (d[0] / l, d[1] / l); r = (f[1], -f[0])
    water.append(dict(id=id, kind='fountain', at=[round(c, 2) for c in o], size=[0.85, 0.7], bearing=bearing(*f), wall=0.68, run=run, y=y, depth=0.1, spout=spout, ref=F9 + ref, fills=[dict(fields=['size', 'depth', 'y', 'spout'], evidence='inferred', why='The plan shows the basins and the drain, not their heights')], **FJ))
    back = [(o[0] - f[0] * 0.93 + r[0] * k, o[1] - f[1] * 0.93 + r[1] * k) for k in (-1.0, 1.0)]
    for n, q in [('back', back), *[(s, [(o[0] + r[0] * 0.95 * k + f[0] * t, o[1] + r[1] * 0.95 * k + f[1] * t) for t in (-0.7, 1.2)]) for s, k in (('left', -1), ('right', 1))]]:
        walls.append(dict(id=f'{id}-{n}', kind='enclosure', line=[[round(c, 2) for c in a] for a in q], thick=0.45, foot=[y - 0.3] * 2, head=y + 1.75, batter=0, stone='fine-coursed', y=y, ref=F9 + ref, **FJ))
bath('bath-1', (1068, 1300), (-0.25, -1), THREE, 0.95, 1.4, '; p. 32: Bath 1, a small room into whose back wall the channel leads')
bath('bath-2', B2, (-0.89, 0.46), YARD, 0.86, 1.2, '; p. 32: Bath 2, fed by a covered drain from Bath 1')
bath('bath-3', B3, (-0.89, 0.46), LOW, 0.86, 1.3, '; p. 32: Bath 3, fed by a covered drain from Bath 2')
line = L(*C)
for k, (a, b) in enumerate(zip(line, line[1:])): water.append(dict(id=f'channel-{k + 1}', kind='channel', line=[list(a), list(b)], width=0.32, y=run[k], fall=round(run[k - 1] - run[k], 2) if k else 0, ref=F9 + '; pp. 29-31: the channel from the spring', fills=[dict(fields=['y', 'fall'], evidence='inferred', why='From the spring over the court down to Bath 1')], **FJ))

# --- Rocks ---
stone = lambda id, at, r, top, foot, turn=0, ref=': rock', **k: dict(id=id, at=list(L(at)[0]), r=list(r), turn=turn, top=top, foot=foot, ref=F9 + ref, **k, **FJ)
CARVED = '; p. 31: a huge boulder of white granite between House Groups 2 and 3, carved; it stands about four times a person\'s height in photographs'
rocks = [
    stone('boulder', (905, 1474), (1.3, 3.0), 1.3, YARD - 0.6, 4, CARVED),
    stone('boulder-south', (944, 1540), (2.0, 1.25), -1.9, YARD - 0.6, 8, CARVED),
    stone('court-rock', (722, 1714), (0.8, 0.6), FOUR + 0.8, FOUR - 0.4, 0, ': a rock in the court of House Group 4'),
    stone('court-rock-2', (686, 1902), (1.1, 1.5), FOUR + 1.3, FOUR - 0.4, -30, ': a rock in the court of House Group 4'),
    stone('spring-rock', (1222, 296), (2.2, 2.6), 4.6, -1.5, 40, ': rocks over the spring', lean=0.1),
    stone('spring-rock-2', (1150, 214), (2.8, 1.6), 4.4, -1, -20, ': rocks over the spring', lean=0.15),
    stone('spring-rock-3', (1292, 410), (1.5, 2.0), 1.6, -3, 10, ': rocks over the spring'),
    stone('foot-north', (560, 1420), (2.6, 4.4), -9.5, -20, 14, ': the rock of the spur, inferred', lean=0.2),
    stone('foot-west', (450, 2190), (3.6, 2.6), -14.6, -28, 44, ': the rock of the spur, inferred', lean=0.2),
]
site.write(OUT, dict(id='sayacmarca', name='Sayacmarca', frame='machu-picchu', origin=dict(lat=-13.228066, lon=-72.516849, bearing=105, datum=DATUM),
    about='Settlement on the crest of a narrow spur at about 3,600 m, reached by one long stair: an entrance court with a curved building, three terraces, five house groups on falling levels and three baths fed by a channel from a spring. Written by tools/stops/sayacmarca.py: the lines from Fejos\'s plan (1944, Fig. 9), the levels inferred from its stairs, the text (pp. 29-33) and photographs. Local v is the upper side of the figure, bearing 105; its place on the spur is good to about 15 m.',
    inUse='May 1520: in use; a station over the road (inferred).'), water=water, rocks=rocks,
    ends=[dict(road='sayacmarca-stair', at=list(L((999, 122))[0]), y=COURT)])

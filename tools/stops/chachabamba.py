#!/usr/bin/env python3
"""Lays out Chachabamba and writes its plan (data/regions/urubamba/stops/chachabamba.json).

    node tools/stops/ground.mjs --grid <dem.json> data/regions/urubamba/stops/chachabamba.json
    python3 tools/stops/chachabamba.py <dem.json> [out.json]

The lines are read off the survey plan of sector A (Bastante et al. 2020, Fig.
2): p(x, y) takes a point of the figure, in pixels at 288 dpi (1,067 to the 50 m
of its UTM grid), to plan metres, u east and v north. The levels follow from
the survey's contours, a metre apart, from Fejos (1944, pp. 37-41), who gives
1.5 m between the plazas, and from the photographs of both; Plaza 1 is 0.
"""
import math, sys
from shapely.geometry import LineString, Point, Polygon
from layout import Layout

DATUM = 2155  # Plaza 1; about 2170 m in truth, 15 m over the model's valley floor
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/regions/urubamba/stops/chachabamba.json'
site = Layout(sys.argv[1], DATUM, islands=True)
M = 50 / 1067
p = lambda x, y: ((x - 886) * M - 7.7, (983 - y) * M - 13)
G = lambda *q: Polygon([p(*a) for a in q])
L = lambda *q: [tuple(round(c, 2) for c in p(*a)) for a in q]
face, walls = site.face, site.walls

SV = dict(evidence='sourced', source='piaishm2')
F2 = 'Survey plan of sector A (Bastante et al., Fig. 2)'
court = dict(kind='platform', surface='earth', lay=True, thick=0.65, over=0.06, batter=4, stone='rustic', ref=F2, **SV)
lawn = dict(kind='terrace', surface='grass', thick=0.7, over=0.12, batter=4, stone='rustic', ref=F2, **SV)
way = dict(kind='path', surface='paved', lay=True, thick=0.6, over=0.05, batter=5, stone='rustic', ref=F2, **SV)
def flight(id, a, b, y0, y1, width, risers, ref=F2 + ': steps on the plan', bay=1.3): site.flight(id, p(*a), p(*b), y0, y1, width, risers, ref=ref, bay=bay)
INF = 'A short flight where the levels need one; inferred'

# --- Levels ---
ONE, TWO, SUNK, LOWER = 0, 1.5, -0.5, -2.1  # the plazas; the sunk courts either side; the floor of the lower baths
RIVER, ROAD, SOUTH, LANE, STRIP, SEB = -1.7, 2.1, 1.9, 0.8, 0.2, 0.8

# --- Stairs ---
flight('shrine-west', (984, 436), (958, 522), RIVER, ONE, 2.0, 9, F2 + ' and photographs: the stair between the shrine and Room 1')
flight('shrine-east', (1262, 512), (1234, 574), RIVER, ONE, 2.0, 8, F2 + ' and photographs: the stair east of the shrine')
flight('rooms-steps', (912, 462), (910, 490), -1.5, -0.8, 1.0, 4)
flight('passage-west', (931, 902), (920, 966), ONE, TWO, 1.5, 8, F2 + '; the passages beside the double wayrana join the plazas (p. 297); steps inferred')
flight('passage-east', (1201, 848), (1189, 910), ONE, TWO, 1.1, 8, F2 + '; the passages beside the double wayrana join the plazas (p. 297); steps inferred')
flight('sunk-west', (703, 892), (706, 922), SUNK, ONE, 1.0, 3)
flight('sunk-east', (1454, 1112), (1448, 1148), SUNK, STRIP, 1.0, 4)
flight('east-lane-steps', (1392, 935), (1386, 976), ONE, LANE, 1.2, 4, INF)
flight('strip-east', (1444, 1182), (1414, 1177), STRIP, LANE, 1.1, 3, INF)
flight('south-steps', (1136, 1200), (1131, 1228), TWO, SOUTH, 1.1, 2)
flight('lane-steps', (1352, 1228), (1345, 1280), LANE, SOUTH, 1.2, 6, INF)
flight('room-7-steps', (878, 1130), (878, 1164), 0.8, TWO, 1.1, 4, INF)
flight('road-steps', (604, 1332), (606, 1362), TWO, ROAD, 1.4, 3)

# --- The road to Choqesuysuy ---
R = [(7, 1333), (60, 1334), (200, 1313), (345, 1333), (420, 1337), (520, 1360), (620, 1379), (740, 1362), (810, 1366), (885, 1402), (960, 1406), (1100, 1428), (1280, 1452), (1380, 1456), (1530, 1448), (1680, 1438), (1740, 1428), (1824, 1428), (1900, 1450)]
road = LineString([p(*a) for a in R]).buffer(1.05, cap_style='flat', join_style='mitre')
face('road', road, ROAD, **{**way, 'thick': 0.4, 'label': 'road', 'ref': F2 + ': the road to Choqesuysuy, along the back of the site'})

# --- The baths' floors, the sunk courts, the terraces that feed the baths ---
bathfloor = {**way, 'label': 'floor of the baths', 'stone': 'coursed'}
face('baths-nw-floor', G((420, 296), (657, 346), (678, 255), (440, 205)), LOWER, **bathfloor)
face('baths-ne-floor', G((1512, 733), (1772, 838), (1808, 755), (1548, 650)), LOWER, **bathfloor)
face('baths-sw-floor', G((478, 965), (690, 922), (724, 914), (726, 943), (738, 1050), (487, 1088)), ONE, **bathfloor)
face('strip-east-floor', G((1436, 1150), (1692, 1195), (1682, 1248), (1418, 1208)), STRIP, **{**lawn, 'ref': F2 + ': the strip between the sunk court and the upper baths'})
face('baths-se-floor', G((1418, 1208), (1682, 1248), (1670, 1322), (1410, 1280)), SEB, **bathfloor)
SK = F2 + '; pp. 291, 297: the sunk courts either side of the plazas, three baths at their upper end and four at the lower'
face('sunk-court-west', G((405, 293), (657, 346), (724, 914), (690, 922), (478, 965)), SUNK, **{**lawn, 'ref': SK})
face('sunk-court-east', G((1490, 724), (1772, 838), (1692, 1195), (1436, 1150)), SUNK, **{**lawn, 'ref': SK})
OUTER = {**lawn, 'ref': F2 + ': a narrow terrace along the outside, here in stretches that rise with the ground'}
def along(a, b, t): return tuple(a[k] + (b[k] - a[k]) * t for k in (0, 1))
def bench(id, a, b, c, d, levels):
    """A strip between the sides a-b and d-c in stretches of equal length, each at its level."""
    n = len(levels)
    for k, y in enumerate(levels): face(f'{id}-{k + 1}', G(along(a, b, k / n), along(a, b, (k + 1) / n), along(d, c, (k + 1) / n), along(d, c, k / n)), y, **OUTER)
bench('bench-west', (405, 293), (478, 965), (447, 972), (376, 300), [-1.4, -0.5, 0.3])
bench('bench-east', (1772, 838), (1692, 1195), (1716, 1215), (1808, 853), [-1.6, -0.5])
face('head-east', G((1410, 1280), (1670, 1322), (1682, 1248), (1692, 1195), (1716, 1215), (1758, 1235), (1735, 1440), (1385, 1450)), 2.2, **{**lawn, 'ref': F2 + ': the ground behind the upper baths'})

# --- The middle: rooms behind, plazas, lanes ---
face('room-1-floor', G((655, 338), (965, 406), (945, 476), (672, 456)), -1.5, **court)
face('room-2-floor', G((672, 456), (945, 476), (930, 586), (842, 573), (838, 604), (686, 586)), -0.8, **court)
face('north-east', G((1265, 572), (1512, 668), (1490, 728), (1388, 702), (1392, 665), (1255, 640)), -0.8, **{**court, 'ref': F2 + ': a long narrow room or terrace behind Room 5'})
face('back-west', G((686, 586), (838, 604), (803, 815), (848, 840), (845, 905), (724, 914)), -0.2, **{**court, 'ref': F2 + ': Room 6 and the yard behind Room 3'})
face('east-lane-north', G((1388, 702), (1490, 728), (1452, 985), (1326, 965), (1340, 905)), ONE, **{**lawn, 'surface': 'earth', 'ref': F2 + ': the lane between the houses and the sunk court'})
face('east-lane', G((1326, 965), (1452, 985), (1410, 1280), (1395, 1265), (1283, 1246)), LANE, **{**lawn, 'surface': 'earth', 'ref': F2 + ': the lane between the houses and the sunk court'})
face('plaza-1', G((842, 573), (975, 592), (965, 520), (1000, 440), (1225, 480), (1265, 572), (1255, 640), (1392, 665), (1340, 905), (1212, 885), (1190, 914), (962, 879), (948, 950), (910, 938), (724, 943), (724, 914), (845, 905), (848, 840), (803, 815)), ONE,
     **{**court, 'label': 'plaza', 'ref': F2 + '; Fejos p. 39: Plaza 1, between the shrine and the double building'})
face('room-7-floor', G((724, 943), (910, 938), (905, 1160), (752, 1162), (738, 1050)), 0.8, **{**court, 'ref': F2 + ': Room 7'})
face('south', G((1150, 1206), (1283, 1246), (1395, 1265), (1410, 1280), (1385, 1450), (880, 1410), (884, 1298), (1112, 1338), (1128, 1206)), SOUTH, **{**court, 'surface': 'grass', 'kind': 'terrace', 'ref': F2 + ': Room 12 and the walled yard by the road'})
face('plaza-2', G((962, 879), (1190, 914), (1212, 885), (1340, 905), (1326, 965), (1283, 1246), (1128, 1206), (1112, 1338), (884, 1298), (905, 1160), (910, 938), (948, 950)), TWO,
     **{**court, 'label': 'plaza', 'over': 0, 'ref': F2 + '; Fejos p. 40: Plaza 2, 1.5 m higher than Plaza 1'})
face('head-west', G((487, 1088), (738, 1050), (752, 1162), (905, 1160), (884, 1298), (880, 1410), (810, 1366), (620, 1375), (488, 1350)), TWO, **{**lawn, 'ref': F2 + ': the ground behind the upper baths'})
face('riverside', G((657, 346), (678, 255), (960, 325), (1130, 370), (1320, 440), (1548, 650), (1512, 733), (1490, 728), (1512, 668), (1265, 572), (1225, 480), (1000, 440), (965, 520), (945, 476), (965, 406), (655, 338)), RIVER, **{**lawn, 'sheer': 1.6, 'ref': F2 + '; Fejos p. 39: access from the river bank to Plaza 1 on both sides of the boulder'})

# --- Over the road: the cistern, its race, the race of the eastern baths, a small house ---
CIST = (552, 1978); cc = p(*CIST)
face('cistern-floor', Point(cc).buffer(4.3, 5), 6.2, **{**court, 'ref': F2 + ', circle 3; Fejos pp. 39-40: a circular reservoir at the end of the canal'})
face('house-b-floor', G((975, 1700), (1090, 1705), (1095, 1815), (972, 1812)), 5.5, **{**court, 'ref': F2 + ': the small house of sector B (trench UE06)'})
water = []
def reach(id, C, y0, y1, w=0.5, bed=True):
    """A race down the hillside in level reaches, each on a bed of its own."""
    n = len(C) - 1; y = [round(y0 + (y1 - y0) * k / max(1, n - 1), 2) for k in range(n)]; strip = LineString([p(*q) for q in C]).buffer(w, cap_style='flat', join_style='mitre')
    for k in range(n):
        a, b = p(*C[k]), p(*C[k + 1]); l = math.dist(a, b); d = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); s = (-d[1] * 2, d[0] * 2)
        if bed: face(f'{id}-bed-{k + 1}', Polygon([(a[0] + s[0], a[1] + s[1]), (b[0] + s[0], b[1] + s[1]), (b[0] - s[0], b[1] - s[1]), (a[0] - s[0], a[1] - s[1])]).buffer(0.25).intersection(strip), y[k], **{**way, 'thick': 0.32, 'label': 'channel', 'ref': F2 + '; Fejos p. 39: separate channels from the cistern to the baths'})
        race(f'{id}-{k + 1}', C[k:k + 2], y[k], round(y[k - 1] - y[k], 2) if k else 0)
def race(id, C, y, fall=0, width=0.26):
    for k, (a, b) in enumerate(zip(L(*C), L(*C)[1:])): water.append(dict(id=id + ('' if k == 0 else f'.{k}'), kind='channel', line=[list(a), list(b)], width=width, y=y, fall=fall if k == 0 else 0, ref=F2 + '; Fejos p. 39: channels to the baths', fills=[dict(fields=['y', 'width'], evidence='inferred', why='No level or section is published')], **SV))
reach('race-west', [(556, 1886), (560, 1830), (564, 1774), (568, 1718), (570, 1662), (573, 1606), (576, 1550), (580, 1494), (586, 1440), (592, 1397)], 5.9, 2.35)
reach('race-east', [(1476, 1770), (1480, 1715), (1486, 1660), (1492, 1605), (1496, 1550), (1500, 1500), (1502, 1467)], 5.0, 2.45)

site.settle()
site.close(2.0)
site.open += [Point(p(*R[0])).buffer(1.1), Point(p(*R[-1])).buffer(1.1)]
site.banks(lawn)
site.hold()

# --- Houses ---
FJ = 'Fejos pp. 39-40'
GAB = [dict(fields=['roof', 'height'], evidence='sourced', why='Fejos pp. 39-40: steep gables with stone pegs; the thatch is inferred')]
def gabled(id, q, floor, height, ref, front=None, windows=(), niches=0, pillar=True, pitch=54, fronts=(), thick=0.75):
    site.house(id, [p(*a) for a in q], floor, height, windows=windows, front=front, pitch=pitch, ref=F2 + ref, source='piaishm2', evidence='sourced', fills=GAB, thick=thick)
    h = site.houses[-1]; h['openings'] = [o for o in h['openings'] if o['type'] != 'niche']; c = h['outline']; mid = lambda i, t: [round(c[i][k] + (c[(i + 1) % 4][k] - c[i][k]) * t, 2) for k in (0, 1)]
    for i in (1, 3): h['openings'] += [dict(type='niche', at=mid(i, (k + 1) / (niches + 1)), width=0.42, height=0.55, sill=1.0, depth=0.26) for k in range(niches)]
    for i in fronts: h['openings'].append(dict(type='front', at=mid(i, 0.5), width=round(math.dist(c[i], c[(i + 1) % 4]) - 1.7, 2), height=height - 0.32))
    for o in h['openings']:
        if o['type'] == 'front' and not pillar: o['pillar'] = False
        if o['type'] == 'window' and not o.get('gable'): o.update(width=0.6, height=0.75, sill=1.05)
gabled('room-3', [(803, 815), (842, 573), (975, 594), (940, 840)], ONE, 2.8, '; ' + FJ + ': Room 3, open to Plaza 1 on a pillar, four windows behind, four niches at either end', front=2, windows=[(0, 4)], niches=4)
gabled('room-5', [(1392, 665), (1340, 905), (1205, 882), (1250, 642)], ONE, 2.8, '; ' + FJ + ': Room 5, the like of Room 3 across the plaza', front=2, windows=[(0, 4)], niches=4)
gabled('double-wayrana', [(973, 795), (1196, 836), (1160, 992), (938, 952)], ONE, 3.9, '; ' + FJ + ': the double building, Rooms 4 and 8 back to back, each open to its plaza on a pillar', fronts=(0, 2), pitch=51)
gabled('room-10', [(1328, 990), (1283, 1244), (1150, 1220), (1196, 966)], TWO, 2.6, '; ' + FJ + ': Room 10, one very wide entrance on Plaza 2', front=2, niches=3, pillar=False)
gabled('room-11', [(1110, 1335), (886, 1297), (906, 1168), (1130, 1206)], TWO, 2.6, '; ' + FJ + ': Room 11, one very wide entrance on Plaza 2', front=2, niches=3, pillar=False)
ROUGH = [dict(fields=['roof', 'height'], evidence='inferred', why='Fejos p. 40: less carefully built rooms, perhaps stores, too ruined to restore; low hip roofs taken here')]
def frame(q):
    m = [sum(c[k] for c in q) / 4 for k in (0, 1)]; e = [(q[1][k] - q[0][k] + q[2][k] - q[3][k]) / 2 for k in (0, 1)]; l = math.hypot(*e); e = [c / l for c in e]; f = (-e[1], e[0])
    w = abs(sum(((q[3][k] - q[0][k]) + (q[2][k] - q[1][k])) / 2 * f[k] for k in (0, 1)))
    return [(round(m[0] + e[0] * x + f[0] * y, 2), round(m[1] + e[1] * x + f[1] * y, 2)) for x, y in [(-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)]]
def rough(id, q, floor, height, ref, doors=(), listed=False, pitch=46, fills=ROUGH):
    c = [p(*a) for a in q]
    site.house(id, c, floor, height, gable=False, ref=F2 + ref, source='piaishm2', thick=0.6, batter=0, evidence='sourced', stone='rustic', roof=dict(type='hip', pitch=pitch, eave=0.35, thatch='ichu', rect=frame(c)), fills=fills)
    site.houses[-1]['openings'] = [] if listed else [dict(type='door', at=list(L(d)[0]), width=0.85, height=1.7) for d in doors]
    if listed: site.houses[-1]['walls'] = 'listed'
rough('room-1', [(673, 353), (950, 414), (934, 468), (684, 444)], -1.5, 2.0, ': Room 1', doors=[(880, 463)])
rough('room-2', [(688, 470), (930, 498), (918, 578), (700, 575)], -0.8, 2.0, ': Room 2', doors=[(925, 535)])
rough('room-6', [(728, 782), (806, 788), (838, 896), (734, 900)], -0.2, 2.0, ': Room 6', doors=[(790, 898)])
rough('room-9', [(1214, 902), (1328, 920), (1320, 978), (1206, 960)], TWO, 2.0, ': Room 9', doors=[(1210, 930)])
rough('room-12', [(896, 1318), (1090, 1346), (1084, 1394), (890, 1374)], SOUTH, 2.0, ': Room 12', doors=[(893, 1346)])
rough('house-b', [(990, 1716), (1078, 1720), (1080, 1800), (988, 1798)], 5.5, 2.1, ': a small house with rounded corners, its door to the slope', doors=[(1034, 1799)])

# --- Walls that stand free ---
def free(id, q, y, h, thick=0.6, windows=(), ref='', stone='rustic', **k):
    walls.append(dict(id=id, kind='enclosure', line=[list(a) for a in L(*q)], thick=thick, foot=y - 0.4, head=[y + a for a in h] if isinstance(h, list) else y + h, batter=0, stone=stone, **({'windows': [dict(at=list(L(a)[0]), width=w, height=wh, sill=s) for a, w, wh, s in windows]} if windows else {}), y=y, ref=F2 + ref, **{**SV, **k}))
free('partition', [(968, 880), (1169, 913)], ONE, 7.9, 0.75, windows=[((1005, 886), 0.7, 0.95, 2.05), ((1046, 893), 0.75, 1.48, 1.52), ((1088, 900), 0.75, 1.48, 1.52), ((1130, 906), 0.7, 0.95, 2.05)], stone='coursed', ref='; Fejos pp. 39-40: the wall between Rooms 4 and 8 with four large windows, their lintels level, the sills of the middle two at the floor of Plaza 2')
for id, a, b, c, d in [('room-10', (1196, 975), (1187, 1040), (1174, 1158), (1155, 1212)), ('room-11', (912, 1172), (966, 1181), (1064, 1198), (1122, 1208))]:
    for k, q in enumerate([(a, b), (c, d)]): free(f'{id}-return-{k + 1}', [((q[0][0]) + (7 if id == 'room-10' else -1), q[0][1] + (1 if id == 'room-10' else 8)), (q[1][0] + (7 if id == 'room-10' else -1), q[1][1] + (1 if id == 'room-10' else 8))], TWO, 2.45, 0.7, stone='coursed', ref=': the wall beside the wide entrance')
free('room-7-west', [(845, 1154), (757, 1154), (744, 1050), (732, 951), (902, 946), (898, 1100)], 0.8, 1.9, 0.6, ref=': Room 7, taken here as a walled yard')
free('yard-wall', [(1183, 1256), (1270, 1262), (1384, 1284), (1366, 1430), (1115, 1398), (1120, 1360)], SOUTH, 1.5, 0.55, ref=': the walled yard behind Rooms 10 and 11')
free('south-wall', [(888, 1402), (960, 1394)], SOUTH, 1.2, 0.5, ref=': the wall along the road')
free('sunk-west-wall', [(669, 460), (694, 690), (717, 896)], SUNK, 1.9, 0.5, ref=': the wall between the sunk court and the rooms')
free('sunk-east-wall', [(1482, 742), (1452, 950), (1430, 1112)], ONE, 1.0, 0.55, ref=': the wall between the lane and the sunk court')

# --- The shrine ---
SH = '; Fejos p. 39: the edifice on the boulder, two courses of fitted blocks under field stone, a window in either end, a low wall towards the river with a pier in its middle'
TOP = 0.75
for lay, y0, h, st in [('fitted', TOP - 0.6, 1.4, 'fine-coursed')]:
    free('shrine-foot', [(1008, 556), (984, 552), (993, 510), (1016, 466), (1082, 455), (1150, 466), (1192, 488), (1184, 528), (1174, 560), (1152, 556)], y0, h, 0.62, stone=st, ref=SH)
free('shrine-west-wall', [(1008, 556), (984, 552), (993, 510), (1014, 470)], TOP + 0.24, 2.15, 0.58, windows=[((1001, 494), 0.5, 0.7, 0.85)], stone='rustic', ref=SH)
free('shrine-east-wall', [(1188, 494), (1184, 528), (1174, 560), (1152, 556)], TOP + 0.24, 2.15, 0.58, windows=[((1186, 512), 0.5, 0.7, 0.85)], stone='rustic', ref=SH)
free('shrine-back', [(1014, 470), (1082, 455), (1150, 466), (1188, 488)], TOP + 0.24, 1.0, 0.55, stone='rustic', ref=SH)
free('shrine-pier', [(1072, 457), (1092, 457)], TOP + 0.5, 1.8, 0.6, stone='rustic', ref=SH)
rough('shrine-roof', [(990, 556), (1000, 462), (1186, 474), (1178, 560)], TOP + 0.24, 2.15, '; Fejos p. 39: the pier supported a cross beam; the form of the roof is unknown', listed=True, pitch=44, fills=[dict(fields=['roof'], evidence='inferred', why='Fejos p. 39: a pier for the support of a cross beam; "not complete enough to determine the nature of the roof"')])

# --- Baths ---
bearing = lambda du, dv: round(math.degrees(math.atan2(du, dv)) % 360, 1)
def row(id, at, d, y, ground, half, out, ref):
    """Baths in a row against a terrace wall, each in a stall open at one side of its front."""
    l = math.hypot(*d); f = (d[0] / l, d[1] / l); r = (f[1], -f[0])
    for k, q in enumerate(at):
        e = p(*q); o = (e[0] + f[0] * 0.72, e[1] + f[1] * 0.72); n = f'{id}-{k + 1}'
        water.append(dict(id=n, kind='fountain', at=[round(c, 2) for c in o], size=[0.8, 0.7], bearing=bearing(*f), wall=0.68, run=out, y=y, depth=0.1, spout=round(ground - y - 0.18, 2), ref=F2 + ref, fills=[dict(fields=['size', 'depth', 'y', 'spout'], evidence='inferred', why='No section is published; Fejos p. 41: a shallow basin, walls no higher than the terrace')], **SV))
        W = lambda a, b: (round(e[0] + r[0] * a + f[0] * b, 2), round(e[1] + r[1] * a + f[1] * b, 2))
        for s, line in [('left', [W(-half, 0.1), W(-half, 2.0)]), ('right', [W(half, 0.1), W(half, 2.0), W(0.15, 2.0)])]:
            walls.append(dict(id=f'{n}-{s}', kind='enclosure', line=[list(c) for c in line], thick=0.42, foot=y - 0.3, head=ground - 0.05, batter=0, stone='coursed', y=y, ref=F2 + ref, **SV))
NOTE = '; Fejos pp. 40-41: each bath against the face of a terrace, its walls no higher'
row('bath-nw', [(451, 303), (505, 314), (561, 326), (617, 338)], (0.206, 0.979), LOWER, SUNK, 0.98, 2.9, ': the four lower baths on the west' + NOTE)
row('bath-ne', [(1580, 761), (1632, 782), (1685, 803), (1737, 824)], (0.374, 0.927), LOWER, SUNK, 0.98, 2.9, ': the four lower baths on the east' + NOTE)
row('bath-sw', [(512, 1084), (608, 1070), (704, 1055)], (-0.15, 0.989), ONE, TWO, 1.1, 2.9, ': the three upper baths on the west' + NOTE)
row('bath-se', [(1458, 1288), (1552, 1303), (1644, 1318)], (0.16, 0.987), SEB, 2.2, 1.1, 2.9, ': the three upper baths on the east' + NOTE)
# (Along the ground over them: from the road to the upper baths, and along both sides of the sunk courts to the lower ones.)
for k, C in enumerate([[(594, 1350), (612, 1290)], [(612, 1290), (560, 1200), (513, 1096)], [(612, 1290), (606, 1180), (609, 1082)], [(612, 1290), (684, 1180), (705, 1067)]]): race(f'feed-sw-{k + 1}', C, TWO)
for k, C in enumerate([[(1501, 1422), (1500, 1400)], [(1500, 1400), (1470, 1350), (1459, 1300)], [(1500, 1400), (1540, 1355), (1551, 1315)], [(1500, 1400), (1610, 1370), (1642, 1330)]]): race(f'feed-se-{k + 1}', C, 2.2)
for k, C in enumerate([[(500, 938), (470, 800), (428, 322)], [(428, 322), (640, 366)], [(698, 870), (668, 560), (646, 367)]]): race(f'feed-nw-{k + 1}', C, SUNK)
for k, C in enumerate([[(1672, 1176), (1746, 846)], [(1746, 846), (1575, 777)]]): race(f'feed-ne-{k + 1}', C, SUNK)
ring = Point(cc).buffer(3.15, 6).exterior
walls.append(dict(id='cistern', kind='enclosure', line=[[round(a, 2), round(b, 2)] for a, b in ring.coords], thick=0.95, foot=5.3, head=7.0, batter=0, stone='rustic', y=6.2, ref=F2 + ', circle 3; Fejos p. 40: a round ruin, crudely built, taken for a cistern', **SV))
water.append(dict(id='cistern-pool', kind='pool', outline=[[round(a, 2), round(b, 2)] for a, b in list(Point(cc).buffer(2.8, 5).exterior.coords)[:-1]], y=6.65, ref=F2 + ', circle 3; Fejos pp. 39-40', fills=[dict(fields=['y'], evidence='inferred', why='No level is published')], **SV))

# --- Rocks --- (cuts: over the boulder's foot; u to the right, v ahead)
FOOT = RIVER - 0.3
rocks = [
    dict(id='waka', at=list(L((1090, 495))[0]), r=[6.0, 3.5], turn=-10, top=0.68, foot=FOOT, lean=0.17, ref=F2 + '; Fejos p. 39 and Pls. 34-36: the boulder, upright to the river and smoothed off on top, two broad seats cut into it and a little flight of four steps at one side of them',
         cuts=[dict(u=[-1.5, 1.5], v=[-9, 0.0], y=0.3 - FOOT), dict(u=[-1.3, 1.3], v=[0.0, 1.3], y=0.74 - FOOT), *[dict(u=[2.3, 3.0], v=[-9, -2.0 + 0.36 * k], y=0.16 + 0.09 * k - FOOT) for k in range(1, 5)]], **SV),
    dict(id='court-rock', at=list(L((600, 690))[0]), r=[2.3, 1.5], turn=20, top=0.1, foot=SUNK - 0.6, low=True, ref='Photographs (Bastante et al., Fig. 8): a rock left in the sunk court', **SV),
]
site.write(OUT, dict(id='chachabamba', name='Chachabamba', frame='machu-picchu', origin=dict(lat=-13.186398, lon=-72.510323, bearing=0, datum=DATUM),
    about='Shrine and station on the valley floor, on the left bank of the Urubamba: a carved granite boulder with a small building on it, two plazas with a double gabled building between them, and fourteen baths at the four corners, fed from a round cistern. Written by tools/stops/chachabamba.py.',
    inUse='May 1520: in use (Late Horizon; two building phases; Bastante et al.).'), water=water, rocks=rocks,
    ends=[dict(road='chachabamba', at=list(L(R[0])[0]), y=ROAD), dict(road='chachabamba-bridge', at=[38, -33.4], y=ROAD)],
    open_too=[[-23, -60, 10], [-22, -46, 8], [-9, -47, 11], [6, -47, 11], [20, -44, 9], [-36, -30, 7], [-35, -8, 8], [40, -20, 7]])

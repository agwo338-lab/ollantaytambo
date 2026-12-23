#!/usr/bin/env python3
"""Lays out Choqesuysuy and writes its plan (data/regions/urubamba/stops/choqesuysuy.json).

    node tools/stops/ground.mjs --grid <dem.json> data/regions/urubamba/stops/choqesuysuy.json
    python3 tools/stops/choqesuysuy.py <dem.json> [out.json]

Lines, heights and round structures are the excavators' survey (choqesuysuy-survey.json beside
this, traced from Bastante et al. 2020, Fig. 2, with 2 m contours): plan metres, u east and v north of
UTM 18S 767650, 8540780; height 0 is the survey's 2140 m. A terrace is the band between two walls, at the
survey's median height there. The survey stands 20 m further east in the model and 13 m lower: so its
hillside fits the model's elevation data best (rms 5 m, against 8 m in place).
"""
import json, math, os, sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter
from shapely.geometry import LineString, Point, Polygon
from layout import Layout

DATUM, EAST = 2127, 20
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/regions/urubamba/stops/choqesuysuy.json'
SURVEY = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'choqesuysuy-survey.json')))
site = Layout(sys.argv[1], DATUM, islands=True)
face, walls = site.face, site.walls

# --- The survey's ground, laid over the model's ---
G = SURVEY['heights']; HT = np.array([[np.nan if q is None else q for q in G['y'][j * G['n']:(j + 1) * G['n']]] for j in range(G['m'])], float)
known = ~np.isnan(HT); near = distance_transform_edt(~known, return_distances=False, return_indices=True); FULL = HT[near[0], near[1]]
def H(u, v, field=FULL, g=G):
    x, y = (u - g['u0']) / g['s'], (v - g['v0']) / g['s']; i, j = min(g['n'] - 2, max(0, int(x))), min(g['m'] - 2, max(0, int(y))); a, b = min(1, max(0, x - i)), min(1, max(0, y - j))
    return float((1 - b) * ((1 - a) * field[j, i] + a * field[j, i + 1]) + b * ((1 - a) * field[j + 1, i] + a * field[j + 1, i + 1]))
S, END = 4, 64
R = dict(u0=G['u0'] - END - 2, v0=G['v0'] - END - 2, s=S); R['n'], R['m'] = (math.ceil(((G[k] - 1) * G['s'] + 2 * END + 4) / S) + 1 for k in ('n', 'm'))
U, V = R['u0'] + S * np.arange(R['n']), R['v0'] + S * np.arange(R['m'])
model = np.array([[site.ground(u, v) for u in U] for v in V]); on = np.zeros(model.shape, bool); diff = np.zeros(model.shape)
for j, v in enumerate(V):
    for i, u in enumerate(U):
        a, b = round((u - G['u0']) / G['s']), round((v - G['v0']) / G['s'])
        if 0 <= a < G['n'] and 0 <= b < G['m'] and known[b, a]: on[j, i] = True; diff[j, i] = H(u, v) - model[j, i]
away, idx = distance_transform_edt(~on, return_indices=True); wide = diff[idx[0], idx[1]]; wide = np.where(on, wide, gaussian_filter(wide, 3)); t = np.clip(away * S / END, 0, 1)
DY = wide * (1 - t * t * (3 - 2 * t)); DY[0, :] = DY[-1, :] = DY[:, 0] = DY[:, -1] = 0
site.ground = lambda u, v: H(u, v, model + DY, R)  # what the layout stands on

# --- Words ---
SV = dict(evidence='sourced', source='piaishm2')
F2 = 'Survey plan (Bastante et al. 2020, Fig. 2)'
court = dict(kind='platform', surface='earth', lay=True, thick=0.65, over=0.06, batter=2, stone='rustic', ref=F2, **SV)
lawn = dict(kind='terrace', surface='grass', thick=0.65, over=0.12, batter=1.5, stone='rustic', ref=F2 + '; Fejos p. 48: walls upright, of hammer-broken boulders', **SV)
way = dict(kind='path', surface='paved', lay=True, thick=0.6, over=0.05, batter=2, stone='rustic', ref=F2, **SV)
INF = 'A short flight where the levels need one; inferred'
def flight(id, a, b, y0, y1, width, risers=None, ref=F2 + ': steps on the plan', bay=1.3): site.flight(id, a, b, y0, y1, width, risers or max(2, round(abs(y1 - y0) / 0.2)), ref=ref, bay=bay)
def level(poly):
    q = poly.buffer(-0.9); q = q if not q.is_empty else poly.buffer(-0.3); q = q if not q.is_empty else poly; b = q.bounds
    s = [H(u, v) for u in np.arange(b[0], b[2] + 0.01, 0.8) for v in np.arange(b[1], b[3] + 0.01, 0.8) if q.contains(Point(u, v))]
    return round(float(np.median(s)) if s else H(q.centroid.x, q.centroid.y), 1)
def terrace(id, ring, y=None, **k): p = Polygon(ring).buffer(0); y = level(p) if y is None else y; face(id, p, y, **{**lawn, **k}); return y
def bands(id, rows, levels=None, **k):
    """Terraces between consecutive walls, from the lowest up; the last row only ends the one before it."""
    ys = [terrace(f'{id}-{i + 1}', [*a, *b[::-1]], (levels or {}).get(i + 1), **k) for i, (a, b) in enumerate(zip(rows, rows[1:]))]; print(id, *ys)
def quad(q): return [((x / 26 - 70), 52 - y / 26) for x, y in q]  # of the drawing the houses were read from

# --- Stairs and ways within the western half ---
flight('stair-main', (-48.4, 30.0), (-55.4, 14.9), 7.6, 12.2, 2.6, 24, F2 + '; Fejos p. 43: the staircase between the house groups')
flight('stair-lane', (-54.2, 11.6), (-49.9, 0.8), 12.2, 18.2, 1.6, 30, F2 + '; Fejos p. 43: the stairs up to the house on the outcrop')
flight('stair-turn', (-47.3, -3.3), (-45.3, -6.2), 18.2, 20.4, 1.6, 11)
flight('stair-bend', (-56.2, -4.7), (-57.6, -7.6), 24.0, 27.2, 1.6, 16)
flight('stair-wall', (-74.7, -5.0), (-87.5, -13.4), 32.0, 44.4, 2.6, 62, F2 + '; p. 271: the stair beside the enclosing wall, by which the terraces are reached')
flight('stair-over', (-89.6, -14.6), (-95.6, -20.6), 44.8, 51.6, 1.6, 34, 'Between the head of the long stair and the curved one; inferred', bay=1.3)
flight('stair-curve-1', (-96.7, -21.9), (-94.6, -24.2), 52.2, 54.6, 1.6, 12, F2 + ': the curved stair to the doorway of the crowned wall')
flight('stair-curve-2', (-94.0, -24.4), (-91.9, -25.5), 54.6, 57.0, 1.6, 12, F2 + ': the curved stair to the doorway of the crowned wall')
flight('stair-road', (-92.4, -28.4), (-94.6, -31.8), 57.6, 60.0, 1.8, 12, F2 + ': the stair from the doorway to the road over the site')
def stretch(id, line, y, w=0.95): face(id, LineString(line).buffer(w, cap_style='flat', join_style='mitre'), y, **{**way, 'ref': F2 + ': the way between the stairs; its levels from the contours'})
stretch('way-foot', [(-55.6, 14.6), (-55.9, 13.2), (-54.2, 11.6)], 12.2, 1.2)
stretch('way-1', [(-49.9, 0.8), (-49.3, -0.4), (-47.3, -3.3)], 18.2)
stretch('way-2', [(-45.3, -6.2), (-44.9, -7.2), (-46.8, -7.2)], 20.4)
flight('way-step-1', (-46.8, -7.2), (-49.4, -6.7), 20.4, 21.6, 1.6, 6)
stretch('way-3', [(-49.4, -6.7), (-51.2, -6.3)], 21.6)
flight('way-step-2', (-51.2, -6.3), (-53.6, -5.7), 21.6, 24.0, 1.6, 12)
stretch('way-4', [(-53.6, -5.7), (-55.4, -5.2), (-56.2, -4.7)], 24.0)
stretch('way-5', [(-57.6, -7.6), (-58.0, -8.3), (-60.6, -8.1)], 27.2)
flight('way-step-3', (-60.6, -8.1), (-62.8, -7.7), 27.2, 28.6, 1.6, 7)
stretch('way-6', [(-62.8, -7.7), (-66.4, -7.0)], 28.6)
flight('way-step-4', (-66.4, -7.0), (-68.6, -6.4), 28.6, 30.0, 1.6, 7)
stretch('way-7', [(-68.6, -6.4), (-70.6, -5.8)], 30.0)
flight('way-step-5', (-70.6, -5.8), (-73.4, -4.9), 30.0, 32.0, 1.6, 10)
stretch('way-8', [(-73.4, -4.9), (-74.7, -5.0)], 32.0)
stretch('way-9', [(-87.5, -13.4), (-88.6, -14.0), (-89.6, -14.6)], 44.6)
stretch('way-10', [(-95.6, -20.6), (-96.7, -21.9)], 52.0)
stretch('way-11', [(-91.9, -25.5), (-91.2, -26.4), (-92.4, -28.4)], 57.2)

# --- The crowned outcrop: 27 round structures on terraces (sector I) ---
PITS = SURVEY['pits']; DEEP = 0.8
RINGS = [  # each terrace of the outcrop: its outline and level
    ('spur-1', [(-75.1, -4.6), (-65.1, -10.8), (-68.5, -12.8), (-75.3, -8.6)], 33.6),
    ('spur-2', [(-75.3, -8.6), (-68.5, -12.8), (-70.8, -13.8), (-74.7, -11.6), (-76.0, -11.9), (-75.6, -9.6)], 37.0),
    ('spur-3', [(-76.0, -11.9), (-74.7, -11.6), (-70.8, -13.8), (-68.5, -13.8), (-65.2, -14.5), (-64.0, -16.6), (-65.6, -18.0), (-67.6, -19.1), (-69.4, -16.8), (-71.4, -16.5), (-71.4, -17.1), (-79.0, -12.8)], 40.2),
    ('spur-4', [(-79.0, -12.8), (-71.4, -17.1), (-71.4, -16.5), (-69.4, -16.8), (-67.6, -19.1), (-68.5, -20.4), (-70.5, -19.5), (-71.7, -18.2), (-73.3, -18.0), (-81.3, -14.1)], 42.6),
    ('spur-5', [(-81.3, -14.1), (-73.3, -18.0), (-71.7, -18.2), (-70.5, -19.5), (-70.9, -20.7), (-74.8, -20.1), (-76.4, -19.6), (-84.6, -16.8)], 45.6),
    ('spur-6', [(-84.6, -16.8), (-76.4, -19.6), (-77.2, -21.1), (-80.7, -20.9), (-87.0, -19.0)], 49.0),
    ('spur-7', [(-87.0, -19.0), (-80.7, -20.9), (-81.0, -22.0), (-83.6, -23.1), (-89.0, -21.3)], 52.0),
    ('spur-8', [(-89.0, -21.3), (-83.6, -23.1), (-84.6, -25.0), (-83.2, -27.3), (-88.6, -23.3)], 54.4),
    ('spur-9', [(-88.6, -23.3), (-83.2, -27.3), (-83.9, -28.6), (-88.3, -25.1)], 56.2),
    ('spur-10', [(-88.3, -25.1), (-83.9, -28.6), (-85.4, -29.4), (-87.1, -28.8), (-89.3, -25.8)], 58.0),
    ('spur-11', [(-83.0, -24.4), (-81.8, -22.1), (-79.6, -22.7), (-76.2, -26.2), (-75.2, -28.4), (-77.8, -29.2), (-82.6, -28.4), (-84.3, -25.8)], 52.8),
    ('spur-12', [(-79.6, -22.1), (-75.9, -22.6), (-73.0, -27.0), (-75.2, -28.4), (-76.2, -26.2), (-79.6, -22.7)], 50.6),
    ('spur-13', [(-76.2, -21.5), (-72.5, -22.3), (-71.0, -28.0), (-71.7, -28.6), (-75.2, -28.4), (-73.0, -27.0), (-75.9, -22.6)], 48.8),
    ('spur-14', [(-72.5, -22.3), (-70.9, -20.7), (-70.1, -20.2), (-67.3, -25.5), (-69.2, -28.2), (-71.7, -28.6), (-71.0, -28.0)], 46.6),
    ('spur-15', [(-68.9, -20.9), (-67.5, -19.8), (-63.8, -24.4), (-64.3, -25.4), (-63.8, -27.0), (-66.3, -28.8), (-68.3, -27.0), (-67.3, -25.5)], 43.8),
    ('spur-16', [(-67.5, -19.8), (-65.6, -18.0), (-64.2, -17.4), (-59.2, -26.9), (-60.1, -27.9), (-64.0, -27.8), (-63.8, -27.0), (-64.3, -25.4), (-63.8, -24.4)], 41.2),
    ('spur-17', [(-62.8, -12.6), (-57.9, -18.8), (-60.0, -19.9), (-58.6, -26.6), (-59.2, -26.9), (-64.2, -17.4), (-64.0, -16.6), (-65.2, -14.5)], 38.0),
    ('spur-18', [(-60.0, -19.9), (-57.8, -19.8), (-55.8, -25.9), (-56.6, -26.9), (-58.6, -26.6)], 36.2)]
PR = F2 + '; p. 270: eight platforms with twenty-seven round structures; Fejos pp. 46-47: pits lined with masonry, a few centimetres to 1.5 m deep, their use unknown'
def step(id, a, b, y0, y1): flight(id, a, b, y0, y1, 0.9, None, F2 + ': small flights between the platforms', bay=0.9)
step('spur-step-1', (-58.9, -20.9), (-60.6, -19.2), 36.2, 38.0); step('spur-step-2', (-63.6, -16.0), (-65.3, -16.6), 38.0, 40.2)
step('spur-step-3', (-66.8, -18.0), (-68.7, -18.9), 40.2, 42.6); step('spur-step-4', (-69.6, -19.0), (-71.6, -19.4), 42.6, 45.6)
step('spur-step-5', (-73.4, -19.2), (-76.2, -20.4), 45.6, 49.0); step('spur-step-6', (-79.0, -20.7), (-81.4, -21.4), 49.0, 52.0)
step('spur-step-7', (-83.9, -22.4), (-85.3, -23.8), 52.0, 54.4); step('spur-step-8', (-84.6, -26.0), (-85.7, -27.1), 54.4, 56.2)
step('spur-step-9', (-86.2, -26.4), (-87.2, -27.7), 56.2, 58.0)
for k, (u, v, r) in enumerate(PITS):
    y = next((y for _, q, y in RINGS if Polygon(q).buffer(0.2).contains(Point(u, v))), None)
    if y is None: print('pit off the terraces', u, v); continue
    face(f'pit-{k + 1}', Point(u, v).buffer(r - 0.3, 3), y - DEEP, **{**court, 'ref': PR, 'label': 'floor of a round pit'})
for id, q, y in RINGS: terrace(id, q, y, surface='grass', thick=0.6, ref=PR)

# --- The house on the outcrop (Fejos's group 3) ---
G3 = '; Fejos pp. 44-45: House Group 3, the best built of the site, on a terrace whose curved wall also encloses it'
face('court-outcrop', Polygon([(-59.5, -9.9), (-55.2, -11.4), (-53.8, -10.2), (-48.0, -10.8), (-46.5, -11.5), (-44.5, -13.9), (-44.5, -15.1), (-47.0, -22.2), (-49.2, -24.0), (-51.1, -20.6), (-55.9, -14.2)]), 28.0, **{**court, 'surface': 'grass', 'kind': 'terrace', 'ref': F2 + G3})

# --- The terraces west of the houses (sector II) ---
W2 = [[(-92.4, 60.2), (-61.5, 41.4)], [(-92.4, 59.9), (-87, 54.5), (-77.8, 47.4), (-76.2, 49), (-62.3, 40.6)],
    [(-92.5, 55.5), (-78, 45.6), (-76, 44), (-73.6, 42.5), (-66.7, 30.6), (-65.6, 28), (-52.2, 4)], [(-95.4, 54.8), (-76.4, 41), (-53.5, -0.4)],
    [(-97, 52.6), (-87, 45.4), (-85.6, 44.3), (-79, 39.3), (-76.7, 36), (-58, 1.5)], [(-98.7, 50.6), (-81.4, 38), (-60, -0.4)], [(-101.3, 50), (-97.5, 46.5), (-83.8, 36.6), (-62, -2)],
    [(-102.6, 49), (-97.8, 44), (-86.2, 35), (-64.6, -3)], [(-104.9, 47), (-101.3, 40.6), (-98, 38), (-89.6, 30.5), (-69.5, -5)], [(-106.3, 39.2), (-102.3, 38.4), (-91.6, 29.4), (-74.2, -2.5)],
    [(-105.2, 36.4), (-102.4, 35.4), (-94.4, 29), (-76.5, -3.7)], [(-103, 33.3), (-95.2, 26.2), (-78.5, -4.8)], [(-103.9, 31.8), (-96.5, 24), (-80.5, -6)], [(-104.8, 30.4), (-97.6, 22), (-82.1, -6.9)],
    [(-96.1, 14.4), (-84, -8.2)], [(-98.6, 14), (-86.4, -9.6)], [(-102.2, 16.7), (-87.7, -11)], [(-102.8, 13), (-95, -0.4), (-87.4, -14.4)], [(-103.6, 11), (-89.4, -15.4)], [(-105, 10), (-91.1, -17.2)], [(-107, 9.4), (-92.7, -18.8)], [(-108.5, 8.7), (-94.4, -20.4)], [(-111.3, 8.5), (-97.2, -20.6)]]
bands('west', [*W2[:2]]); bands('west-b', W2[2:])
terrace('west-corner', [(-72.6, 44.7), (-62.8, 38.9), (-66.2, 33), (-73, 43.7)])

# --- The houses by the stream (sector III) ---
K1 = '; Fejos pp. 45-46: House Group 4, rooms on an enclosing wall round a court; the excavators\' kancha 1 (p. 271)'
K2 = '; Fejos p. 46: House Groups 5 and 7, houses astride two levels; the excavators\' kancha 2 (pp. 271, 279)'
YARD, HALL, LOW, UP, NINE, EIGHT = 9.8, 8.8, 9.4, 11.6, 10.8, 13.4
face('fountain-floor', Polygon(quad([(605, 1062), (650, 1085), (628, 1128), (583, 1105)])), YARD - 0.35, **{**way, 'label': 'floor of the fountain', 'ref': F2 + '; Fejos p. 46: the fountain at the end of a narrow corridor'})
flight('yard-steps', *quad([(700, 895), (672, 860)]), YARD, HALL, 1.0, 5, INF)
flight('hall-steps', *quad([(858, 1160), (905, 1180)]), YARD, HALL, 1.0, 5, INF)
face('kancha-court', Polygon(quad([(382, 1026), (523, 780), (690, 862), (757, 780), (1040, 880), (838, 1232), (800, 1256)])), YARD, **{**court, 'ref': F2 + K1})
face('kancha-yard', Polygon(quad([(523, 780), (612, 598), (1085, 860), (1040, 880), (757, 780), (690, 862)])), HALL, **{**court, 'ref': F2 + K1 + ': the second court'})
face('kancha-hall', Polygon(quad([(1040, 880), (1085, 860), (1195, 948), (985, 1312), (838, 1232)])), HALL, **{**court, 'ref': F2 + K1 + ': an open hall along the wall with niches'})
flight('patio-steps', *quad([(395, 700), (372, 735)]), LOW, UP, 1.2, 11, INF, bay=0.9)
face('pair-low', Polygon(quad([(430, 466), (585, 565), (478, 750), (322, 640)])), LOW, **{**court, 'ref': F2 + K2})
face('pair-high', Polygon(quad([(322, 640), (478, 750), (398, 893), (238, 800)])), UP, **{**court, 'ref': F2 + K2})
face('pair-west-low', Polygon(quad([(240, 340), (430, 466), (322, 640), (165, 470)])), NINE, **{**court, 'ref': F2 + '; p. 271: the third and fourth groups, wholly fallen, perhaps two rooms each'})
face('pair-west-high', Polygon(quad([(165, 470), (322, 640), (238, 800), (95, 640)])), EIGHT, **{**court, 'ref': F2 + '; p. 271: the third and fourth groups, wholly fallen, perhaps two rooms each'})
terrace('strip-behind', [(-55.0, 11.8), (-53.0, 9.1), (-36.4, -0.7), (-34.0, 2.2), (-39.2, 3.6)], 12.0)
terrace('bank-behind', [(-52.6, 8.8), (-36.4, -0.9), (-38.9, -14.5), (-42.4, -14.0), (-43.2, -5.6), (-47.9, 0.8)], 15.0)
face('north-hall-floor', Polygon(quad([(707, 433), (1148, 688), (1077, 820), (633, 570)])), 7.8, **{**court, 'ref': F2 + '; Fejos p. 46: House Group 8, small compartments between piers'})
terrace('north-court', quad([(803, 255), (1246, 502), (1166, 652), (727, 398)]), 6.0, ref=F2)
terrace('north-block', [(-57, 52.2), (-40.5, 42.8), (-45.5, 34), (-56.4, 40.4), (-59, 42.1), (-60.9, 44.4)], 5.0)
terrace('north-terrace', [(-70.3, 66.5), (-58.8, 60.8), (-48.5, 54.4), (-41.5, 50.5), (-13.2, 34.5), (-14.9, 31.5), (-55.5, 54.7), (-69.8, 63.2)])
terrace('river-terrace-1', [(-72, 73.5), (-45, 57), (-10.5, 38), (-8, 44.3), (-36, 60.7), (-68.4, 78.1)], -2.6)

# --- The terraces over the stream and the baths ---
terrace('stream-1', [(-20.6, 31.8), (-16.7, 29.7), (-18.3, 27), (-22.2, 24), (-23.6, 26.5)])
terrace('stream-2', [(-18.3, 27), (-25.5, 12.1), (-25.6, 13.9), (-24.8, 18), (-22.2, 24)])
terrace('stream-3', [(-17.9, 26.5), (-14.9, 25.3), (-20.7, 10.2), (-25.5, 12.1)])
terrace('stream-4', [(-25.5, 12.1), (-20.7, 10.2), (-25.5, -0.6), (-31.3, 0.5), (-28.7, 7)])
terrace('stream-5', [(-14.9, 25.3), (-11.5, 25.8), (-15.6, 7.7), (-22.2, -9.6), (-24.7, -5.8), (-25.5, -0.6), (-20.7, 10.2)], thick=0.8)
B0, BD = (-33.9, -0.75), (7.5 / math.hypot(7.5, 3), -3 / math.hypot(7.5, 3)); BY = [8.2, 7.45, 6.7, 5.95, 5.2]  # the first bath, the row's way, their floors
bath = lambda k: (B0[0] + BD[0] * 2.0 * k, B0[1] + BD[1] * 2.0 * k); BN = (-BD[1], BD[0])
at = lambda k, along, out: (bath(k)[0] + BD[0] * along + BN[0] * out, bath(k)[1] + BD[1] * along + BN[1] * out)
BATHS = F2 + '; p. 271: five fountains one below the other, of dressed stone; Fejos p. 47: a row, each fed by the one above, with a stair along its north side'
for k, y in enumerate(BY): face(f'bath-floor-{k + 1}', Polygon([at(k, -1, -0.9), at(k, 1, -0.9), at(k, 1, 2.2), at(k, -1, 2.2)]), y, **{**way, 'stone': 'coursed', 'label': 'floor of the baths', 'ref': BATHS})
bands('gully', [[(-22.2, -9.8), (-36.3, -27)], [(-24.7, -5.8), (-32.8, -22)], [(-28.9, -5.4), (-32.7, -14.2), (-35.7, -21.5)], [(-30.9, -4.0), (-38.5, -21.3)], [(-34.6, -2.6), (-38.4, -16.8)]])

# --- The eastern half: the farm terraces (sector IV) ---
E4 = F2 + '; p. 272: the farm terraces, with canals and projecting steps; Fejos p. 48: twenty-three rows, 5 to 18 m wide'
WASH = 'Joined across the middle, where water has broken the walls since (Fejos p. 48)'
low = [[(0.5, 14), (8.2, 27), (9.4, 34.3), (11, 37), (14, 38.5), (17.4, 44), (19.5, 46.4), (36.2, 45), (36.2, 44), (55, 41), (80, 37.7), (108, 33.4), (112.3, 33.1)],
    [(5.6, 18), (18.3, 25.2), (31, 21.8), (49, 15.2), (61, 15), (77, 15), (98.8, 20.6), (118.5, 22.7)]]
terrace('farm-1', [*low[0], (118, 24.5), *low[1][::-1]], ref=E4)
terrace('farm-2', [(3, 14.8), *low[1][:-1], (98.8, 3), (83, 4.3), (77, 5.5), (45, 8.5), (26, 8.6), (26, 11), (10.2, 16.3)], ref=E4)
bands('farm-west', [[(10.2, 16.3), (26, 11), (26, 8.6), (45, 8.5), (77, 5.5), (83, 4.3), (98.8, 3)], [(9.8, 11), (25, 6.5), (98.8, -1.8)], [(6.4, 3.3), (22.5, -0.1), (73, -6.4), (98.8, -8.9)], [(7.2, -5.6), (59, -11.5), (73, -13.5), (99.4, -16)],
    [(4.3, -11.3), (73.5, -19.2), (99.4, -21.4)], [(2, -16.2), (60, -22.3), (74, -24.1), (99.6, -24.4)]], ref=E4)
bands('farm-mid', [[(2, -16.2), (60, -22.3), (73.6, -24.1)], [(4.2, -23), (50, -28), (73.2, -30.4)], [(0.3, -29.4), (50, -34.3), (73, -35.8)], [(2.6, -35.4), (46, -39.8), (73.4, -42)], [(2.1, -41.3), (40, -45.5), (69, -49), (73.6, -49)], [(0.3, -46.5), (40, -50.6), (52, -52.2), (73.8, -53.8)], [(0.3, -50.4), (28.5, -54.1), (73.8, -57.4)]], ref=E4 + '. ' + WASH)
bands('farm-east', [[(99.4, 1.4), (120.8, 5.8)], [(99.6, -3.8), (114, -0.3), (125.6, 3)], [(99.3, -13.2), (132.7, -3)], [(99.7, -16), (132.7, -5.2)], [(99.3, -18.8), (155.3, -3.4)], [(74, -24.1), (86, -25), (96, -24.6), (103, -23.2), (155.8, -7.9)],
    [(73.2, -30.8), (84, -31.2), (100, -29.2), (144.8, -15.2)], [(73, -35.3), (77.5, -37), (83, -36.8), (101.5, -33), (142.7, -19.5)], [(74.2, -47.4), (99, -38.1), (146, -21.5)], [(73.7, -53.8), (103, -41.5), (132.8, -30.4), (146.7, -25.8)],
    [(73.9, -57.3), (81, -54.4), (93, -48.5), (132.6, -34)], [(84, -56), (118, -42), (134, -36.9), (155, -32.4)], [(84, -57.8), (95, -52.2), (128, -40.2), (155, -34)], [(84.0, -64.4), (93, -59.4), (111.2, -51.6), (110.6, -48.7), (127.3, -42.9), (147.4, -38.4)], [(88.4, -66.2), (112.8, -54.6), (111.7, -51.8), (126, -46), (138, -43.7)]], ref=E4)

# --- The storehouses and the terraces beside them (sector V) ---
E5 = F2 + '; p. 272: five square rooms one above the other on platforms of their own, taken by the excavators for storehouses (pp. 278-279)'
QOLQA = [([(20.4, -54.4), (15.1, -53.6), (14.5, -58.0), (19.8, -59.0)], 34.6), ([(18.7, -59.6), (14.2, -58.9), (13.7, -63.2), (18.3, -63.9)], 37.2), ([(18.7, -64.6), (13.3, -63.9), (12.9, -67.7), (18.0, -68.5)], 39.8), ([(18.4, -69.2), (12.7, -68.4), (12.1, -73.5), (17.6, -74.3)], 42.4), ([(16.9, -75.5), (11.9, -74.5), (11.1, -79.1), (16.1, -79.9)], 45.2)]
UPS = [(20.9, -56.4), (20.0, -60.0), (19.6, -62.4), (19.6, -66.3), (20.2, -68.6), (22.6, -72.6), (24.6, -76.2), (25.4, -78.6)]; LV = [35.0, 38.0, 38.0, 41.4, 41.4, 47.6, 54.2, 57.6]
for k in (0, 2, 4, 5, 6): flight(f'rise-{k}', UPS[k], UPS[k + 1], LV[k], LV[k + 1], 1.3, None, F2 + '; Fejos p. 43: stairs on the west side of the outcrop, up between the house groups')
for k in (1, 3): stretch(f'rise-way-{k}', [UPS[k], UPS[k + 1]], LV[k], 0.85)
face('lookout', Polygon([(24.7, -80.2), (31.2, -81), (31, -78.4), (29.4, -75.6), (28.2, -73.6), (26.9, -74.4), (25.9, -77.0), (24.9, -78.2)]), 57.8, **{**court, 'surface': 'grass', 'kind': 'terrace', 'ref': F2 + '; Fejos pp. 43, 49: a flat terrace on top of the outcrop, with a round pit and a platform that commands the valley both ways'})
face('storey-6', Polygon([(20.4, -61.2), (27.0, -60.8), (28.8, -64.8), (25.6, -65.4), (20.5, -64.9)]), 41.0, **{**court, 'ref': F2 + '; p. 272: a sixth room at the foot of the rock'})
for k, (q, y) in enumerate(QOLQA):
    n = (0.25, -1.7) if k < 4 else (0.2, -1.1)
    face(f'store-{k + 1}-floor', Polygon([(q[0][0] + 0.3, q[0][1] + 0.45), (q[1][0] - 0.3, q[1][1] + 0.45), (q[2][0] - 0.3, q[2][1] - 0.5), (q[3][0] + 0.3, q[3][1] - 0.5)]), y, **{**court, 'ref': E5})
bands('store-west', [[(0.2, -51.8), (14.1, -53.8)], [(-3.0, -56.2), (13.3, -58.7)], [(-5.1, -60.7), (12.5, -63.6)], [(-13.5, -64), (11.5, -68.1)], [(-21, -67.7), (10.3, -73.7)]], ref=E5)
bands('store-top', [[(-27.3, -72.7), (-10, -77), (11.4, -82.6)], [(-27.5, -74.2), (2.3, -82.2), (10.5, -85)]], ref=F2)
terrace('group-1', [(33.3, -55.8), (44.0, -57.4), (43.6, -63.5), (30.8, -61.0)], 38.4, ref=F2 + '; Fejos p. 44: House Group 1, covered by wash, of which only some wall lines can be traced')

# --- The narrow levels left between those: walled on the plan too, or stepped with the slope ---
RY = -0.4  # the river road's terrace, over the lower field
face('river-way', Polygon([(-72, 73.5), (-45, 57), (-10.5, 38), (-13.2, 34.5), (-41.5, 50.5), (-48.5, 54.4), (-58.8, 60.8), (-70.3, 66.5)]), RY, **{**way, 'surface': 'earth', 'ref': F2 + ': the path along the river runs on a terrace of its own'})
face('pair-front', Polygon([(-62.5, 40.4), (-59, 42.1), (-45.5, 34), (-43.2, 37.8), (-41, 37), (-45, 29.5), (-49, 28.2), (-61, 38.6)]), 7.6, **{**way, 'surface': 'earth', 'ref': F2 + ': the foot of the stair'})
terrace('north-lane', [(-57.4, 56), (-55.5, 54.7), (-14.9, 31.5), (-16.7, 29.7), (-26, 29), (-42, 38), (-40, 43), (-57, 52.2)], 4.2)
terrace('hall-back', [(-47, 29.5), (-28.4, 18.4), (-25.6, 23.5), (-30, 28), (-45, 32)], 7.8)
terrace('hall-side', [(-29.5, 20), (-25.6, 24.6), (-21.8, 24.2), (-25.2, 12), (-31, 0.4), (-34, 1.5)], 7.8)
terrace('way-bank-1', [(-53.4, -0.6), (-47, -1.8), (-49, -6), (-55, -4.6), (-58.2, 1.4)])
terrace('way-bank-2', [(-58.2, 1.4), (-55, -4.6), (-57, -4.5), (-61.4, -7.8), (-64.8, -3), (-60, -0.4)])
terrace('way-bank-3', [(-64.8, -3), (-61.4, -7.8), (-67, -6.6), (-71.5, -5), (-69.4, -4.8)])
INNER, OUTER = LineString([(-74.7, -5.0), (-87.5, -13.4), (-89.6, -14.6), (-95.6, -20.6)]), LineString([(-75.2, -8.9), (-78.2, -11.4), (-81.7, -13.5), (-86.0, -16.8), (-90.6, -21.6)])
for k in range(8): terrace(f'wall-foot-{k + 1}', [INNER.interpolate(k / 8, normalized=True).coords[0], INNER.interpolate((k + 1) / 8, normalized=True).coords[0], OUTER.interpolate((k + 1) / 8, normalized=True).coords[0], OUTER.interpolate(k / 8, normalized=True).coords[0]], ref=F2 + '; Fejos p. 44: the steps of the enclosing wall follow the slope')

site.settle()
site.close(1.2)
site.open += [Point(-94.6, -31.8).buffer(1.1), Point(-48.4, 30.0).buffer(1.4), Point(20.9, -56.4).buffer(1.0), Point(-11.6, 36.2).buffer(1.3), Point(-70.9, 70.2).buffer(1.6), Point(-95.6, -20.6).buffer(0.5)]
site.hold()

# --- Houses ---
ROOF = [dict(fields=['roof', 'height'], evidence='inferred', why='Gables stand in groups 2, 3 and 4 (Fejos pp. 44-46; Bastante et al., Figs. 5, 6, 11); the thatch and the rest of the heights are inferred')]
def gabled(id, c, floor, height, ref, door=None, front=None, niches=0, windows=(), pitch=54, **k):
    site.house(id, c, floor, height, doors=[door] if door else (), windows=windows, front=front, pitch=pitch, ref=F2 + ref, source='piaishm2', evidence='sourced', fills=ROOF, thick=0.7, **k)
    h = site.houses[-1]; c = h['outline']; mid = lambda i, t: [round(c[i][q] + (c[(i + 1) % 4][q] - c[i][q]) * t, 2) for q in (0, 1)]
    h['openings'] = [o for o in h['openings'] if o['type'] != 'niche'] + [dict(type='niche', at=mid(i, (n + 1) / (niches + 1)), width=0.42, height=0.55, sill=1.0, depth=0.26) for i in (1, 3) for n in range(niches)]
gabled('kancha-room-1', quad([(543, 805), (694, 870), (645, 975), (500, 903)]), YARD, 2.7, K1, door=(2, 0.5), niches=2)
gabled('kancha-room-2', quad([(390, 1026), (582, 1120), (640, 998), (452, 900)]), YARD, 2.7, K1, door=(2, 0.55), niches=2)
gabled('kancha-room-3', quad([(798, 1246), (622, 1135), (676, 1018), (862, 1122)]), YARD, 2.7, K1, door=(2, 0.5), niches=3)
gabled('kancha-room-4', quad([(759, 785), (981, 896), (923, 1010), (707, 902)]), YARD, 2.8, K1 + ': the hall open to the court (wayrana)', front=2, niches=3)
gabled('kancha-room-5', quad([(842, 1222), (1045, 876), (1172, 950), (968, 1296)]), HALL, 2.8, K1 + ': a hall whose back wall with niches stands (Fejos Pl. 61); its open front inferred', front=2, niches=2)
gabled('room-6', quad([(425, 478), (572, 574), (500, 690), (352, 595)]), LOW, 2.6, K2, door=(2, 0.4), niches=1)
gabled('room-7', quad([(312, 678), (440, 765), (386, 872), (256, 790)]), UP, 2.6, K2, door=(0, 0.6), niches=1)
gabled('room-9', quad([(268, 372), (400, 462), (328, 570), (196, 477)]), NINE, 2.4, '; p. 271: the fallen groups', door=(2, 0.5))
gabled('room-8', quad([(200, 535), (322, 645), (236, 760), (118, 645)]), EIGHT, 2.4, '; p. 271: the fallen groups', door=(0, 0.5))
gabled('north-hall', quad([(662, 572), (1064, 798), (1119, 695), (718, 465)]), 7.8, 2.4, '; Fejos p. 46: House Group 8, three piers with connecting walls; taken as a hall open to the valley', front=2, pitch=48)
site.houses[-1]['openings'] = [{**o, 'pillars': 3} if o['type'] == 'front' else o for o in site.houses[-1]['openings']]
gabled('outcrop-house', [(-51.3, -12.3), (-47.0, -17.1), (-50.2, -19.7), (-54.5, -14.9)], 28.0, 3.5, G3 + '; a ledge for the attic floor, a window and a niche in either gable', door=(0, 0.5), niches=2, windows=[(2, 2)])
for k, (q, y) in enumerate(QOLQA): gabled(f'store-{k + 1}', q, y, 2.5, '; ' + E5[len(F2) + 2:] + '; Fejos p. 44: a row of five, each entered from the uphill side, with niches in the end walls', door=(2, 0.45), niches=2, windows=[(0, 2)] if k < 4 else (), pitch=50)
gabled('rock-room', [(25.4, -61.0), (20.6, -61.4), (20.8, -64.6), (26.1, -64.2)], 41.0, 2.5, '; Fejos p. 44: rooms built against the rock', door=(0, 0.35), niches=1)
gabled('group-1-east', [(43.4, -58.0), (39.4, -57.6), (39.0, -62.9), (43.1, -62.9)][1:] + [(43.4, -58.0)], 38.4, 2.4, '; Fejos p. 44: House Group 1', door=(0, 0.5))
gabled('group-1-west', [(35.4, -57.4), (33.8, -56.8), (31.9, -60.4), (34.2, -61.0)][1:] + [(35.4, -57.4)], 38.4, 2.2, '; Fejos p. 44: House Group 1', door=(2, 0.5))

# --- Free walls: the stepped double wall, the crowned walls ---
def free(id, line, y, head, thick=0.6, windows=(), ref='', stone='rustic', foot=None, **k):
    walls.append(dict(id=id, kind='enclosure', line=[[round(c, 2) for c in p] for p in line], thick=thick, foot=y - 0.9 if foot is None else foot, head=head, batter=0, stone=stone, **({'windows': [dict(at=list(a), width=w, height=h, sill=s) for a, w, h, s in windows]} if windows else {}), y=y, ref=F2 + ref, **{**SV, **k}))
DBL = '; Fejos p. 44: the double wall down the hill from the crowned wall, both halves stepped and their steps staggered'
def stepped(id, line, bay, up, thick, shift=0):
    l = LineString(line); n = max(1, round(l.length / bay)); cuts = [0, *[min(l.length, (k + shift) * l.length / n) for k in range(1 if shift == 0 else 0, n)], l.length]; cuts = sorted(set(round(c, 3) for c in cuts))
    for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
        p, q = l.interpolate(a), l.interpolate(b)
        if p.distance(q) < 0.25: continue
        h = [H(p.x, p.y), H(q.x, q.y)]; free(f'{id}-{k + 1}', [(p.x, p.y), (q.x, q.y)], round(max(h), 2), round(max(h) + up, 2), thick, ref=DBL, foot=round(min(h) - 1.6, 2))
stepped('double-outer', [(-75.6, -9.3), (-78.2, -11.0), (-81.7, -13.1), (-86.0, -16.4), (-90.3, -21.2)], 1.7, 1.5, 0.75)
stepped('double-inner', [(-76.2, -10.3), (-78.6, -11.9), (-82.2, -14.1), (-86.6, -17.6), (-89.7, -21.4)], 1.7, 1.9, 0.75, 0.5)
CROWN = '; Fejos pp. 43-44: the western ornamental facade, a wall in several setbacks, the first with four small niches, the second with three, its top stepped like a Dutch gable though not evenly, a doorway at its western side'
free('crown-base', [(-89.0, -26.4), (-87.4, -28.9), (-85.4, -29.8), (-84.2, -29.5)], 58.0, 60.4, 1.0, ref=CROWN, foot=55.5)
for k, (a, b, h) in enumerate([((-89.0, -26.4), (-88.3, -27.5), 61.6), ((-88.3, -27.5), (-87.5, -28.7), 63.0), ((-87.5, -28.7), (-86.5, -29.3), 64.2), ((-86.5, -29.3), (-85.5, -29.75), 63.2), ((-85.5, -29.75), (-84.7, -29.6), 61.9)]): free(f'crown-{k + 1}', [a, b], 58.0, h, 0.62, ref=CROWN, foot=60.0)
free('crown-door-left', [(-90.6, -22.4), (-90.3, -23.4)], 57.2, 60.2, 0.8, ref=CROWN); free('crown-door-right', [(-89.7, -25.2), (-89.1, -26.3)], 57.2, 60.6, 0.8, ref=CROWN)
walls.append(dict(id='crown-door', kind='gate', line=[[-90.5, -23.2], [-89.5, -25.4]], thick=0.8, foot=56.4, head=59.9, batter=0, stone='rustic', door=dict(at=[-90.0, -24.3], width=0.95, height=1.95), y=57.2, ref=F2 + CROWN, **SV))
EASTC = '; Fejos p. 43: the eastern ornamental facade, an isolated stepped wall pierced by a doorway to the road, now mostly gone; p. 272: an altar over its doorway. Heights after the western one'
for k, (a, b, h) in enumerate([((24.6, -80.4), (25.7, -80.5), 59.6), ((25.7, -80.5), (26.9, -80.7), 60.9), ((28.5, -80.95), (29.7, -81.1), 60.9), ((29.7, -81.1), (31.1, -81.2), 59.6)]): free(f'east-crown-{k + 1}', [a, b], 57.8, h, 0.8, ref=EASTC, foot=55.5)
walls.append(dict(id='east-crown-door', kind='gate', line=[[26.9, -80.7], [28.5, -80.95]], thick=0.8, foot=57.0, head=62.1, batter=0, stone='rustic', door=dict(at=[27.7, -80.82], width=0.85, height=1.9), y=57.8, ref=F2 + EASTC, **SV))
ring = Point(27.2, -78.2).buffer(1.15, 5).exterior.coords
free('lookout-ring', list(ring)[2:-2], 57.8, 58.7, 0.45, ref='; p. 272: two round structures at the top')
free('alcove', [(-56.6, -10.2), (-56.8, -11.3), (-55.3, -11.4), (-55.2, -10.3)], 28.0, 29.9, 0.45, ref='; Fejos p. 45: a large alcove with three small niches outside the doorway, perhaps once roofed')
free('kancha-wall-north', quad([(524, 782), (614, 604), (1072, 852)]), HALL, HALL + 2.0, 0.7, ref=K1 + ': the enclosing wall')
free('kancha-wall-south', quad([(392, 1040), (795, 1262)]), 12.0, 13.2, 0.5, ref=K1 + ': the enclosing wall, over the higher ground behind')

# --- Water ---
water = []
bearing = lambda d: round(math.degrees(math.atan2(d[0], d[1])) % 360, 1)
def race(id, line, y, fall=0, width=0.28, ref=''):
    for k, (a, b) in enumerate(zip(line, line[1:])): water.append(dict(id=id + ('' if k == 0 else f'.{k}'), kind='channel', line=[[round(c, 2) for c in a], [round(c, 2) for c in b]], width=width, y=y, fall=fall if k == 0 else 0, ref=F2 + ref, fills=[dict(fields=['y', 'width'], evidence='inferred', why='No level or section is published')], **SV))
for k, y in enumerate(BY):
    water.append(dict(id=f'bath-{k + 1}', kind='fountain', at=[round(c, 2) for c in at(k, 0, 0.1)], size=[0.85, 0.7], bearing=bearing(BN), wall=0.68, run=1.2, y=y, depth=0.12, spout=1.25, ref=BATHS, fills=[dict(fields=['size', 'depth', 'y', 'spout'], evidence='inferred', why='No section is published')], **SV))
    free(f'bath-{k + 1}-back', [at(k, -0.98, -0.75), at(k, 0.98, -0.75)], y, y + 1.65, 0.5, stone='coursed', ref=BATHS[len(F2):], foot=y - 0.6)
    free(f'bath-{k + 1}-side', [at(k, 0.9, -0.6), at(k, 0.9, 0.95)], y, y + 1.55, 0.42, stone='coursed', ref=BATHS[len(F2):], foot=y - 1.6)
f = quad([(612, 1103)])[0]; d = (0.44, 0.9); water.append(dict(id='kancha-fountain', kind='fountain', at=[round(f[0], 2), round(f[1], 2)], size=[0.9, 0.7], bearing=bearing(d), wall=0.6, run=0.9, y=YARD - 0.35, depth=0.2, spout=1.3, ref=F2 + '; Fejos p. 46: a basin closed by a finely dressed granite slab 8 cm thick, fed underground', fills=[dict(fields=['size', 'depth', 'y', 'spout'], evidence='inferred', why='No section is published')], **SV))
free('kancha-fountain-back', quad([(592, 1122), (622, 1138)]), YARD, YARD + 2.0, 0.5, stone='coursed', ref='; Fejos p. 46', foot=YARD - 0.8)
water.append(dict(id='spur-fountain', kind='fountain', at=[-72.6, -20.5], size=[0.8, 0.6], bearing=40, wall=0.6, run=0.8, y=45.6, depth=0.12, spout=1.1, ref=F2 + '; p. 270: one fountain among the round structures', fills=[dict(fields=['size', 'depth', 'y', 'spout'], evidence='inferred', why='No section is published')], **SV))
free('spur-fountain-back', [(-73.6, -20.3), (-72.4, -21.6)], 45.6, 47.2, 0.5, stone='coursed', ref='; p. 270', foot=45)

# --- The ways to and through the site ---
def smooth(ps, tol): return [[round(c, 1) for c in p] for p in LineString(ps).simplify(tol).coords]
RIVER = dict(width=1.8, surface='earth', evidence='inferred', source='piaishm2',
    ref=F2 + ': the path along the river, taken to lie on the Inca road from Chachabamba (Fejos p. 42: it comes down the bottom of the valley and apparently goes on towards Machu Picchu); how it crossed the stream is not known')
roads = [dict(id='river-road', line=[[120, 34.6], [108, 36.2], [96, 38.6], [85, 40.4], [70, 42.4], [55, 44.8], [42, 45.8], [34, 47.8], [25, 50.8], [18.4, 49], [13.6, 44.6], [9.4, 38.8], [5.5, 34.8], [0, 33.6], [-5, 34.6], [-11.6, 36.2]], y1=RY, **RIVER),
    dict(id='river-road-west', line=[[-70.4, 70.4], [-78, 69.4], [-84, 68.4], [-96, 68.6], [-106, 75.4], [-120, 82.6]], y0=RY, **RIVER)]
ROCK = '; Fejos pp. 43-44: the two groups stand on outcrops of granite, whose sides are bare rock; the shapes from the contours'
rocks = [dict(id=f'rock-{k + 1}', at=[u, v], r=[a, b], turn=turn, top=top, foot=foot, ref=F2 + ROCK, evidence='inferred', source='piaishm2') for k, (u, v, a, b, turn, top, foot) in enumerate([
    (-55.6, -16.6, 2.9, 6.4, 155, 34.4, 24.0),  # between the pits and the house
    (-43.9, -11.4, 1.9, 5.0, 8, 26.4, 12.0), (-45.0, -20.4, 2.2, 4.4, 162, 26.8, 12.0),  # under the house, over the stream
    (32.0, -70.8, 5.2, 8.4, 170, 55.4, 32.0)])]  # the eastern outcrop
EXTENT = [-125, -120, 160, 85]
site.write(OUT, dict(id='choqesuysuy', name='Choqesuysuy', frame='machu-picchu', origin=dict(lat=-13.187796, lon=round(-72.530666 + EAST / 108460, 6), bearing=0, datum=DATUM), extent=EXTENT,
    about='Settlement on either side of the stream of Phuyupatamarka, at its mouth in the Urubamba: farm terraces, two compounds of houses, a row of five storehouses, six baths, and two rock outcrops crowned by stepped walls, the western with twenty-seven round pits on its terraces. Written by tools/stops/choqesuysuy.py.',
    inUse='May 1520: in use (Late Horizon; Bastante and Pereyra, in Bastante (ed.) 2020).'), water=water, rocks=rocks, roads=roads, grain=3.2, fade=18,
    ends=[dict(road='choqesuysuy', at=[120, 34.6], y=round(site.ground(120, 34.6), 1))])
plan = json.load(open(OUT)); text = open(OUT).read(); rel = json.dumps(dict(u0=R['u0'], v0=R['v0'], s=S, n=R['n'], m=R['m'], dy=[round(float(x), 1) + 0.0 for x in DY.flatten()]))
i = text.index('"beds": {') + len('"beds": {'); open(OUT, 'w').write(text[:i] + '"relief": ' + rel + ', ' + text[i:]); json.load(open(OUT))
print('relief', R['n'], R['m'], round(float(DY.min()), 1), round(float(DY.max()), 1), '; size', os.path.getsize(OUT) // 1024, 'KB')

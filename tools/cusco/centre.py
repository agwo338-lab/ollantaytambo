"""The centre of Cusco as a plan: python3 tools/cusco/centre.py [picture.png]

Writes data/sites/cusco/plan/centre.json: the streets between the Saphi and the Tullumayu, the two walled rivers, the
blocks they leave and the kanchas in them, the double plaza and the terraces over the Saphi, for tools/bake/parts/
cusco-streets.mjs. The streets' lines are today's (OpenStreetMap), many of which keep Inca ones; which do not is not
known block by block. The levels are the elevation model's with the roofs of the modern city taken off, eased by hand.
The kanchas are laid out by rule. Nothing here is taken from a published reconstruction's drawings.
"""
import json, math, os, sys
from shapely.geometry import LineString, Polygon, Point, MultiPolygon, box
from shapely.ops import polygonize, unary_union

HERE = os.path.dirname(os.path.abspath(__file__)); PLAN = os.path.join(HERE, '../../data/sites/cusco/plan')
OLD = json.load(open(f'{PLAN}/streets.json'))

# --- Nodes: scene x, z (m east and south of the plaza's middle), level ---------------------------------------------------
N = {
    'S0': (-360, -322, 3420.3), 'S1': (-322, -276, 3418.5), 'S2': (-224, -160, 3412.8), 'S3': (-88, -25, 3402.6),
    'S4': (-1, 107, 3400.6), 'S5': (72, 199, 3396.2), 'S6': (137, 284, 3391.6), 'S7': (195, 345, 3388.9), 'S8': (239, 381, 3387.4),
    'T0': (195, -340, 3427.5), 'T1': (249, -253, 3421.5), 'T2': (271, -221, 3418.7), 'T3': (337, -116, 3411.5), 'T4': (382, -47, 3407.0),
    'T5': (417, 9, 3402.5), 'T6': (475, 98, 3394.6), 'T7': (517, 165, 3390.0), 'T8': (535, 292, 3386.4), 'T9': (566, 436, 3380.8), 'Ta': (601, 573, 3376.4), 'Tb': (610, 609, 3375.0),
    'H0': (-5, -109, 3407.0), 'H1': (-93, -208, 3423.5), 'H2': (-38, -231, 3430.5), 'H3': (-7, -242, 3432.3), 'H4': (57, -275, 3433.0), 'H5': (115, -302, 3432.8),
    'P1': (171, -197, 3423.4), 'P2': (195, -148, 3419.0), 'V1': (127, -144, 3419.8),
    'A1': (48, -136, 3420.0), 'A2': (63, -112, 3417.0), 'A3': (53, -85, 3411.0), 'A4': (30, -60, 3405.6),
    'Q0': (-285, -313, 3423.0), 'Q1': (-177, -194, 3414.6), 'Q2': (-146, -163, 3411.8), 'Q3': (-116, -187, 3415.4), 'Q4': (-32, -88, 3403.6),
    'M2': (452, 326, 3394.4), 'Z1': (430, 362, 3394.2), 'Z2': (449, 458, 3391.4), 'Z3': (455, 475, 3390.6), 'Z4': (514, 609, 3383.0),
}
# --- Streets: later ones end at earlier ones ------------------------------------------------------------------------------
LANE, WIDE = 2.6, 3.5
SAPHI, TULLU, DECK = 10.4, 7.5, 7.0
S = [  # id, label, nodes, width, into
    ('tullumayu', 'Street of the Tullumayu (Choquechaca, Tullumayo)', ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'Ta', 'Tb'], TULLU, None),
    ('saphi-upper', 'The Saphi above the plaza', ['S0', 'S1', 'S2', 'S3'], SAPHI, None),
    ('saphi-lower', 'The Saphi below the plaza', ['S4', 'S5', 'S6', 'S7', 'S8'], SAPHI, None),
    ('saphi-plaza', 'The Saphi under the plaza', ['S3', 'S4'], DECK, None),
    ('huaynapata', 'Street under Qolqampata (Suecia, Huaynapata, Ladrillos)', ['H0', 'H1', 'H2', 'H3', 'H4', 'H5', 'T0'], LANE, [None, 'tullumayu']),
    ('hatunrumiyoq', 'Hatunrumiyoq', ['B', 'T3'], WIDE, ['san-agustin', 'tullumayu']),
    ('ruinas', 'Street to the Tullumayu (Ruinas)', ['C', 'T4'], WIDE, ['san-agustin', 'tullumayu']),
    ('santa-monica', 'Lane to the Tullumayu (Santa Mónica)', ['@san-agustin:312,65', 'T5'], LANE, ['san-agustin', 'tullumayu']),
    ('cabracancha', 'Lane to the Tullumayu (Cabracancha)', ['@san-agustin:361,157', 'T6'], LANE, ['san-agustin', 'tullumayu']),
    ('abracitos', 'Lane to the Tullumayu (Abracitos)', ['M2', 'T8'], LANE, [None, 'tullumayu']),
    ('ahuacpinta', 'Street behind Qorikancha (Ahuacpinta)', ['M2', 'Z1', 'Z2', 'Z3', 'Z4'], WIDE, [None, None]),
    ('intiqhawarina', 'Lane to the Tullumayu (Intiqhawarina)', ['Z3', 'T9'], LANE, ['ahuacpinta', 'tullumayu']),
    ('lower-lane', 'Lane to the Tullumayu', ['Z4', 'Ta'], LANE, [None, 'tullumayu']),
    ('siete-culebras', 'Lane of the Seven Snakes (Siete Culebras)', ['@san-agustin:182,-175', 'T2'], LANE, ['san-agustin', 'tullumayu']),
    ('ataud', 'Lane up from the plaza (Almirante, Ataúd)', ['H3', 'A1', 'A2', 'A3', 'A4'], LANE, ['huaynapata', None]),
    ('tucuman', 'Lane behind the great hall (Córdoba del Tucumán)', ['A2', 'V1', '@san-agustin:187,-165'], LANE, ['ataud', 'san-agustin']),
    ('purgatorio', 'Lane up the hill (Purgatorio)', ['H4', 'V1'], LANE, ['huaynapata', 'tucuman']),
    ('teqsicocha', 'Street behind Qasana (Amargura, Teqsecocha, Procuradores)', ['S1', 'Q0', 'Q1', 'Q2', 'Q3', 'Q4'], LANE, ['saphi-upper', None]),
    ('tigre', 'Lane to the Saphi (Tigre)', ['S2', 'Q1'], LANE, ['saphi-upper', 'teqsicocha']),
]
# The rivers: width between the walls, depth of the bed under the banks at each node, whether a deck covers it.
CANAL = {'tullumayu': (2.0, [1.7] * 12, False), 'saphi-upper': (4.6, [2.4, 2.4, 2.4, 3.2], False), 'saphi-plaza': (4.6, [3.2, 6.0], True), 'saphi-lower': (4.6, [6.0, 4.4, 3.4, 2.9, 2.75], False)}
EXTEND = {'san-agustin': {'before': ['H5', 'P1', 'P2'], 'after': ['M2'], 'into': ['huaynapata', None]}}

rot = lambda f: (lambda a: ((math.sin(a), -math.cos(a)), ((-(-math.cos(a)), math.sin(a)) if f.get('right') else (-math.cos(a), -math.sin(a)))))(math.radians(f['azimuth']))
def scene(f, s, t):
    F = OLD['frames'][f]; d, q = rot(F); return (F['origin'][0] + d[0] * s + q[0] * t, F['origin'][1] + d[1] * s + q[1] * t)
XY = {k: (*scene(f, s, t), y) for k, (f, s, t, y) in OLD['nodes'].items()}; XY.update(N)
lines = {}
for st in OLD['streets']:
    e = EXTEND.get(st['id'], {}); lines[st['id']] = {'nodes': [XY[n] for n in e.get('before', []) + st['nodes'] + e.get('after', [])], 'width': st['width'], 'old': True}
def on(ref):
    """'@street:x,z': the point of that street's line nearest to (x, z), with its level."""
    sid, at = ref[1:].split(':'); x, z = map(float, at.split(',')); P = lines[sid]['nodes']; best = None
    for a, b in zip(P, P[1:]):
        l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; t = min(1, max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l2)); q = [a[i] + (b[i] - a[i]) * t for i in range(3)]
        d = math.hypot(q[0] - x, q[1] - z); best = min(best or (9e9,), (d, q))
    return tuple(best[1])
out_nodes, streets = {}, []
name = {}
for sid, label, nodes, width, into in S:
    ids = []
    for n in nodes:
        if n[0] == '@': p = on(n); n = f'x{len(name)}'; name[n] = p; XY[n] = p
        ids.append(n)
    lines[sid] = {'nodes': [XY[n] for n in ids], 'width': width}
    e = {'id': sid, 'label': label, 'nodes': ids, 'width': width, 'source': 'osm', 'evidence': 'inferred'}
    if into: e['into'] = into
    if sid in CANAL: w, deep, deck = CANAL[sid]; e['canal'] = {'width': w, 'deep': deep, 'deck': deck}
    streets.append(e)
used = {n for s in streets for n in s['nodes']} | {n for e in EXTEND.values() for n in e['before'] + e['after']}
for n in sorted(used):
    if n not in OLD['nodes']: x, z, y = XY[n]; out_nodes[n] = ['scene', round(x, 2), round(z, 2), round(y, 2)]
def level(x, z):
    """The level of the nearest street."""
    best = None
    for L in lines.values():
        for a, b in zip(L['nodes'], L['nodes'][1:]):
            l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; t = min(1, max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l2))
            d = math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - z) - L['width'] / 2; best = min(best or (9e9,), (d, a[2] + (b[2] - a[2]) * t))
    return best[1]

# --- The plaza ------------------------------------------------------------------------------------------------------------
lor = lambda s, t: scene('loreto', s, t)
lvl = lambda p, y: (p[0], p[1], y)
SIDE = ((-15.4, -89.9), (72.0, 8.5))  # its north-east side (the cathedral's front, OpenStreetMap)
HAUKAY = [(-88, -25, 3402.6), (-35, -86.5, 3403.5), (-15.4, -89.9, 3403.8), (72, 8.5, 3403.2), (112, 6, 3404.0), lvl(lor(-8.4, 50), 3404.2), lvl(lor(-6.5, 52.8), 3404.2), lvl(lor(-0.2, 1.75), 3402.0), lvl(lor(-0.2, -1.75), 3402.0), lvl(lor(0.6, -47), 3402.0), (-1, 107, 3400.6)]
KUSI = [(-88, -25, 3402.6), (-1, 107, 3400.6), (-55, 137, 3402.0), (-106, 171, 3404.0), (-160, 77, 3406.5), (-195, 11, 3408.5), (-134, 5, 3405.5)]
flat = lambda P: [p[:2] for p in P]
STAGE, STAGE_Y = 11.0, 3405.3  # the terrace before the great hall: depth, level
_l = math.dist(*SIDE); _d = ((SIDE[1][0] - SIDE[0][0]) / _l, (SIDE[1][1] - SIDE[0][1]) / _l); _n = (_d[1], -_d[0])
stage = [SIDE[0], SIDE[1], (SIDE[1][0] + _n[0] * STAGE, SIDE[1][1] + _n[1] * STAGE), (SIDE[0][0] + _d[0] * 14 + _n[0] * STAGE, SIDE[0][1] + _d[1] * 14 + _n[1] * STAGE)]
# The terraces over the Saphi, between Amarukancha or the street of the Sun above and the river below: matching points.
TOP = [lvl(lor(0.6, -47), 3402.0), lvl(lor(76, -44.7), 3400.7), lvl(lor(152, -42.4), 3399.5), lvl(lor(228.8, -40), 3398.2), lvl(lor(228.8, -1.75), 3398.2), (228, 288.5, 3397.4), (262, 330, 3396.6)]

# --- Blocks: what the streets leave ----------------------------------------------------------------------------------------
strip = lambda L: LineString([p[:2] for p in L['nodes']]).buffer(L['width'] / 2, cap_style=2, join_style=2, mitre_limit=5)
strips = unary_union([strip(L).buffer(0) for L in lines.values()])
def ring_of(b): F = b['frame']; return Polygon([scene(F, s, t) for s, t, _ in b['ring']])
old_blocks = unary_union([ring_of(b) for b in OLD['blocks']])
B = [  # id, label, outline before the streets are cut out of it, layout {rows, cols...}
    ('kiswarkancha', 'Kiswarkancha', [(20, -65), (30, -60), (53, -85), (63, -112), (127, -144), (187, -165), (195, -148), (241, -63), (126, 14), (112, 6), (72, 8.5)], 'The great hall stood where the cathedral is; six enclosures lay behind it towards Calle Palacio (Mar et al. 2021, p. 121)'),
    ('cora-cora', 'Cora Cora', [(-32, -88), (-116, -187), (-93, -208), (-5, -109), (-13, -92)], 'The houses of Inca Roca by the plaza (Garcilaso VII, 10)'),
    ('qasana', 'Qasana', [(-32, -88), (-88, -25), (-224, -160), (-177, -194), (-146, -163), (-116, -187)], 'The houses of Huayna Capac, or of Pachacuti, with the greatest hall of the city (Garcilaso VII, 10; Pizarro)'),
    ('amargura', 'Block over the Saphi', [(-322, -276), (-285, -313), (-177, -194), (-224, -160)], ''),
    ('yachaywasi', 'Block under Qolqampata', [(-5, -109), (-93, -208), (-38, -231), (-7, -242), (48, -136), (63, -112), (53, -85), (30, -60), (2, -86), (-10, -100)], 'Garcilaso (VII, 10) puts the schools north of the plaza'),
    ('waynapata', 'Block on Huaynapata', [(-7, -242), (57, -275), (127, -144), (63, -112), (48, -136)], ''),
    ('nasarenas', 'Block on Huaynapata', [(57, -275), (115, -302), (171, -197), (187, -165), (127, -144)], ''),
    ('choqechaka', 'Block over the Tullumayu', [(115, -302), (195, -340), (271, -221), (182, -175), (171, -197)], ''),
    ('snakes', 'Block over the Tullumayu', [(182, -175), (271, -221), (337, -116), (241, -63), (195, -148)], ''),
    ('inka-roqa', 'Hatunrumiyoq, the house of Inca Roca', [(241, -63), (337, -116), (382, -47), (281, 10)], 'A platform of green diorite some 61 by 46 m, the palace of Inca Roca or a sanctuary (Squier 1877; Mar et al. 2021)'),
    ('santa-monica-n', 'Block over the Tullumayu', [(281, 10), (382, -47), (417, 9), (312, 65)], ''),
    ('santa-monica-s', 'Block over the Tullumayu', [(312, 65), (417, 9), (475, 98), (361, 157)], ''),
    ('cabra-east', 'Terraced block over the Tullumayu', [(361, 157), (475, 98), (517, 165), (535, 292), (452, 326)], 'Seventeen to twenty-one walled enclosures stood on terraces east of Ahuacpinta (Mar et al. 2021)'),
    ('ahuacpinta-n', 'Terraced block over the Tullumayu', [(452, 326), (535, 292), (566, 436), (455, 475), (449, 458), (430, 362)], 'Seventeen to twenty-one walled enclosures stood on terraces east of Ahuacpinta (Mar et al. 2021)'),
    ('ahuacpinta-s', 'Terraced block over the Tullumayu', [(455, 475), (566, 436), (601, 573), (514, 609)], 'Seventeen to twenty-one walled enclosures stood on terraces east of Ahuacpinta (Mar et al. 2021)'),
]
HALLS = {  # block: [id, label, length, depth, doors, eave, ref, which ring edge (a point near it)]
    'qasana': ('qasana-hall', 'Great hall of Qasana', 62, 23, 9, 6.1, 'The greatest hall of the city held three thousand people (Garcilaso VII, 10); about 25 by 70 m in Mar et al. 2021 (p. 119)', (-60, -56), 38),
    'kiswarkancha': ('kiswar-hall', 'Great hall of Kiswarkancha', 68, 19, 7, 5.9, 'The hall where the Spaniards were besieged, used as the first church until 1559 (Mar et al. 2021, p. 121); its size is inferred', (36, -45), 42),
    'cora-cora': None,
}
TOWERS = {'qasana': [{'id': 'qasana-w', 'kind': 'qasana', 'at': [6.6, -6.4]}, {'id': 'qasana-e', 'kind': 'qasana', 'at': [69.4, -6.4]}]}
HALL_MORE = {'qasana': {'portal': True, 'back': [44.1]}, 'kiswarkancha': {'back': [67.58]}}  # its main door of coloured stone; doors to the courts behind, m along the frame
SET_BACK = {'qasana': 14}  # m from the plaza to the hall's front: room for the two towers beside the way in
# The palaces, drawn by hand in their block's frame instead of the grid: [rectangle, doors (the first is the main one), more].
# First a great court, then a smaller, then the innermost, each reached through the one before it.
COURTS = {
    'qasana': [([6.8, -83, 81.4, -39], ['t1', 't0'], {'rank': 'palace', 'pool': True}), ([9.6, -126.4, 89.4, -85], ['t1', 't0', 's0'], {'rank': 'palace'}), ([13.7, -174, 58.4, -128.4], ['t1'], {'rank': 'palace'})],
    'cora-cora': [([1.7, -30.2, 64, 0], ['s0', 't1'], {'rank': 'palace'}), ([66, -28.9, 132.4, 0], ['t1'], {'rank': 'palace'})],
    # The platform of the old wall at the west corner, some 61 by 46 m, level with the street's upper end; the slope falls away behind it.
    'inka-roqa': [([1.05, -79.7, 61, -34], ['t0'], {'rank': 'palace', 'y': 3412.95, 'tone': 'green'}), ([63, -79.1, 105, -41.2], ['t0'], {}), ([0.55, -32, 35.4, 0], ['t1'], {}), ([37.4, -32, 72.7, 0], ['t1'], {}), ([74.7, -39.2, 107.5, 0], ['t1'], {})],
}
HAND = {('cora-cora-1', 's0'): (0, 's0', 3, 0)}  # the slanting front on the plaza
PALACE = {'kiswarkancha-23', 'kiswarkancha-24', 'kiswarkancha-33', 'kiswarkancha-34'}  # the enclosures next to the great hall
FITTED = {'inka-roqa': {'side-1': (43.3, 104.4), 'side-2': (0, 46.5)}}  # m along the wall that are the old wall of fitted stones
WALL = {'kiswarkancha': 4.2, 'cora-cora': 3.6, 'qasana': 4.6, 'inka-roqa': 4.8}
blocks, polys = [], []
for bid, label, outline, ref in B:
    p = Polygon(outline).buffer(0).difference(strips).difference(old_blocks).difference(Polygon(flat(HAUKAY)).buffer(0)).difference(Polygon(stage)); p = max(p.geoms, key=lambda g: g.area) if isinstance(p, MultiPolygon) else p
    if bid == 'kiswarkancha':  # the terrace before the great hall
        p = p.difference(Polygon(stage).buffer(0.01, join_style=2))
        p = max(p.geoms, key=lambda g: g.area) if isinstance(p, MultiPolygon) else p
    r = [q for q in p.simplify(0.35).exterior.coords][:-1]
    # Corners that are no corners go, and edges too short for a wall.
    ch = True
    while ch:
        ch = False
        for i in range(len(r)):
            a, b, c, d = r[i - 1], r[i], r[(i + 1) % len(r)], r[(i + 2) % len(r)]; u, v, w = (b[0] - a[0], b[1] - a[1]), (c[0] - b[0], c[1] - b[1]), (d[0] - c[0], d[1] - c[1]); lu, lv, lw = math.hypot(*u), math.hypot(*v), math.hypot(*w)
            if abs(u[0] * v[1] - u[1] * v[0]) / (lu * lv) < 0.02 and u[0] * v[0] + u[1] * v[1] > 0: r.pop(i); ch = True; break
            if lv < 1.6:  # its neighbours meet instead
                den = u[0] * w[1] - u[1] * w[0]; j = (i + 1) % len(r)
                if abs(den) > 0.2 * lu * lw: t = ((c[0] - a[0]) * w[1] - (c[1] - a[1]) * w[0]) / den; r[i] = (a[0] + u[0] * t, a[1] + u[1] * t)
                r.pop(j); ch = True; break
    if Polygon(r).exterior.is_ccw: r.reverse()
    P = Polygon(r); polys.append(P)
    # Its frame: s along the longest edge, t to the right into the block or out of it.
    k = max(range(len(r)), key=lambda i: math.dist(r[i], r[(i + 1) % len(r)])); a, b = r[k], r[(k + 1) % len(r)]
    if bid in HALLS and HALLS[bid]: m = HALLS[bid][7]; k = min(range(len(r)), key=lambda i: LineString([r[i], r[(i + 1) % len(r)]]).distance(Point(m)) + (0 if math.dist(r[i], r[(i + 1) % len(r)]) > 30 else 99)); a, b = r[k], r[(k + 1) % len(r)]
    L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); q = (-d[1], d[0])
    az = math.degrees(math.atan2(d[0], -d[1])) % 360; loc = lambda x, z: ((x - a[0]) * d[0] + (z - a[1]) * d[1], (x - a[0]) * q[0] + (z - a[1]) * q[1])
    R = [loc(*v) for v in r]; Q = Polygon(R); s0, t0, s1, t1 = Q.bounds; inward = 1 if Q.representative_point().y > 0 else -1
    # Kanchas on a grid with alleys between them, each cell drawn in until it lies in the block.
    halls, held = [], None
    if bid in HALLS and HALLS[bid]:
        hid, hl, ln, dp, doors, eave, href, _, pitch = HALLS[bid]; ln = min(ln, L - 5); c = L / 2; back = SET_BACK.get(bid, 4.2); lo, hi = sorted([inward * back, inward * (back + dp)])
        halls.append({'id': hid, 'label': hl, 'rect': [round(c - ln / 2, 2), round(lo, 2), round(c + ln / 2, 2), round(hi, 2)], 'front': '-', 'doors': doors, 'eave': eave, 'pitch': pitch, 'ref': href}); held = inward * (back + dp + 2); halls[-1].update({'rank': 'palace', **HALL_MORE.get(bid, {})})
    T = (t0, t1) if held is None else ((held, t1) if inward > 0 else (t0, held)); ALLEY = 2.0
    ns, nt = max(1, round((s1 - s0) / 43)), max(1, round((T[1] - T[0]) / 40)); kan, ways = [], []
    cs, ct = (s1 - s0 - ALLEY * (ns - 1)) / ns, (T[1] - T[0] - ALLEY * (nt - 1)) / nt
    for i in range(ns):
        for j in range(nt):
            c = [s0 + i * (cs + ALLEY), T[0] + j * (ct + ALLEY), 0, 0]; c[2], c[3] = c[0] + cs, c[1] + ct
            free = Q.buffer(0.02); inner = Q.buffer(-2.2)
            # Draw the sides in, always the one that loses least of the block, until the rectangle fits.
            for _ in range(400):
                rect = box(*c)
                if free.contains(rect): break
                corners = [(c[0], c[1]), (c[2], c[1]), (c[2], c[3]), (c[0], c[3])]; best = None
                for e, g in ((0, .25), (1, .25), (2, -.25), (3, -.25)):
                    n = list(c); n[e] += g; w = box(*n); gain = rect.difference(free).area - w.difference(free).area; cost = rect.area - w.area - gain
                    if gain > 1e-6 and (best is None or gain / (cost + 0.3) > best[0]): best = (gain / (cost + 0.3), n)
                if not best: break
                c = best[1]
            if c[2] - c[0] < 15 or c[3] - c[1] < 15 or (c[2] - c[0]) * (c[3] - c[1]) < 330: continue
            kan.append({'id': f'{bid}-{i + 1}{j + 1}', 'use': bid, 'rect': [round(v, 2) for v in c]})
    if bid in COURTS: kan = [{'id': f'{bid}-{i + 1}', 'use': bid, 'rect': c, **more, '_doors': doors} for i, (c, doors, more) in enumerate(COURTS[bid])]; ns = nt = 1
    for kk in kan:
        if kk['id'] in PALACE: kk['rank'] = 'palace'
    # Where each opens: the nearest street, else the alley beside it.
    edges = [(R[i], R[(i + 1) % len(R)]) for i in range(len(R))]; openings = [[] for _ in edges]
    for kk in kan:
        x0, y0, x1, y1 = kk['rect']; sides = {'s0': ((x0, y0), (x0, y1), (-1, 0)), 's1': ((x1, y0), (x1, y1), (1, 0)), 't0': ((x0, y0), (x1, y0), (0, -1)), 't1': ((x0, y1), (x1, y1), (0, 1))}; best = None; wanted = kk.pop('_doors', None); found = {}
        for name_, (p, q2, nn) in sides.items():
            m = ((p[0] + q2[0]) / 2, (p[1] + q2[1]) / 2)
            for i, (u, v) in enumerate(edges):
                le = math.dist(u, v); de = ((v[0] - u[0]) / le, (v[1] - u[1]) / le); den = nn[0] * de[1] - nn[1] * de[0]
                if abs(den) < 0.7: continue
                h = ((u[0] - m[0]) * de[1] - (u[1] - m[1]) * de[0]) / den; along = ((m[0] + nn[0] * h - u[0]) * de[0] + (m[1] + nn[1] * h - u[1]) * de[1])
                if -0.1 < h < 60 and 3 < along < le - 3 and not any(box(*o['rect']).buffer(-0.1).crosses(LineString([m, (m[0] + nn[0] * h, m[1] + nn[1] * h)])) for o in kan + [{'rect': z['rect']} for z in halls] if o is not kk):
                    if best is None or h < best[0]: best = (h, name_, i, along)
                    if name_ not in found or h < found[name_][0]: found[name_] = (h, name_, i, along)
        kk['door'] = best[1] if best else 's1'; kk['_to'] = best
        if wanted: kk['door'] = wanted; kk['_to'] = [found.get(w) or HAND.get((kk['id'], w)) for w in wanted]
    # Alleys reach the street through the wall.
    for i in range(1, ns):
        s = s0 + i * (cs + ALLEY) - ALLEY / 2
        for e, (u, v) in enumerate(edges):
            le = math.dist(u, v)
            if abs(v[0] - u[0]) > 0.7 * le and min(u[0], v[0]) + 3 < s < max(u[0], v[0]) - 3: openings[e].append({'at': round(abs(s - u[0]) / abs(v[0] - u[0]) * le, 2), 'kind': 'door'})
    for j in range(1, nt):
        t = T[0] + j * (ct + ALLEY) - ALLEY / 2
        for e, (u, v) in enumerate(edges):
            le = math.dist(u, v)
            if abs(v[1] - u[1]) > 0.7 * le and min(u[1], v[1]) + 3 < t < max(u[1], v[1]) - 3: openings[e].append({'at': round(abs(t - u[1]) / abs(v[1] - u[1]) * le, 2), 'kind': 'door'})
    F = f'b-{bid}'; top = WALL.get(bid, 3.2)
    for h in halls: h['front'] = 't0' if inward > 0 else 't1'
    walls = []
    for e in range(len(edges)):
        le = math.dist(*edges[e]); o = [w for w in openings[e] if 2 < w['at'] < le - 2]
        walls.append({**({'open': True} if bid in HALLS and HALLS[bid] and e == k else {}), **({'fitted': FITTED[bid][f'side-{e + 1}']} if f'side-{e + 1}' in FITTED.get(bid, {}) else {}), 'key': f'side-{e + 1}', 'top': [top, top], 'openings': o, 'ref': (ref + '; ' if ref else '') + 'the wall on the street is inferred'})
    blocks.append({'id': bid, 'label': label, 'frame': F, 'light': True, 'ref': ref, 'ring': [[round(s, 2), round(t, 2), round(level(*r[i]), 2)] for i, (s, t) in enumerate(R)], 'walls': walls, 'kanchas': kan, 'halls': halls, **({'towers': TOWERS[bid]} if bid in TOWERS else {})})
    blocks[-1]['_f'] = {'origin': [round(a[0], 3), round(a[1], 3)], 'azimuth': round(az, 4), 'right': True}
frames = {'scene': {'origin': [0, 0], 'azimuth': 90, 'right': True}, **{b['frame']: b.pop('_f') for b in blocks}}
for b in blocks:
    for kk in b['kanchas']:
        to = kk.pop('_to')
        if isinstance(to, list): kk['to'] = [q[2] if q else None for q in to]
        elif to: kk['to'] = to[2]

# --- The ground between: the plaza without the river, the stage, the terraces, and what is left over ----------------------
rings = lambda g: [[[round(v, 2) for v in q] for q in list(p.exterior.coords)[:-1]] for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.area > 1.5]
bed = strip(lines['saphi-plaza']); sand = [Polygon(flat(P)).buffer(0).difference(strips.difference(bed)).difference(bed) for P in (HAUKAY, KUSI)]
def along(P, n):
    L = LineString(flat(P)); out = []
    for i in range(n + 1):
        p = L.interpolate(i / n, normalized=True); acc, at, y = 0, L.length * i / n, P[-1][2]
        for a, b in zip(P, P[1:]):
            l = math.dist(a[:2], b[:2])
            if at <= acc + l + 1e-6: y = a[2] + (b[2] - a[2]) * min(1, (at - acc) / l); break
            acc += l
        out.append((round(p.x, 2), round(p.y, 2), round(y, 2)))
    return out
low = [n for n in lines['saphi-lower']['nodes']][:-1]
off = strip(lines['saphi-lower']).exterior; foot = []
for i, p in enumerate(low):  # the river's near side, at the same nodes
    a, b = low[max(0, i - 1)], low[min(len(low) - 1, i + 1)]; l = math.dist(a[:2], b[:2]); n = ((b[1] - a[1]) / l, -(b[0] - a[0]) / l); foot.append((p[0] + n[0] * SAPHI / 2, p[1] + n[1] * SAPHI / 2, p[2]))
steps = {'top': along(TOP, 24), 'foot': along(foot, 24)}
terr = Polygon(flat(steps['top']) + flat(steps['foot'])[::-1]).buffer(0)
total = unary_union([strips, old_blocks, Polygon(stage), terr, *polys, *sand]); shut = total.buffer(9, join_style=2).buffer(-9, join_style=2)
shut = Polygon(max(shut.geoms, key=lambda g: g.area).exterior) if hasattr(shut, 'geoms') else Polygon(shut.exterior)
pampa = Polygon([scene('romeritos', s, t) for s, t in ((139, -54), (139, 108), (166, 108), (166, -54))])  # Intipampa keeps its own
left = shut.difference(total.buffer(0.02)).difference(pampa)
plaza = {'haukaypata': [[round(v, 2) for v in p] for p in HAUKAY], 'kusipata': [[round(v, 2) for v in p] for p in KUSI], 'sand': rings(sand[0]) + rings(sand[1]), 'stage': {'ring': [[round(v, 2) for v in p] for p in stage], 'y': STAGE_Y}}
plan = {'credit': 'Street lines © OpenStreetMap contributors, ODbL 1.0', 'note': 'Written by tools/cusco/centre.py; never by hand', 'frames': frames, 'nodes': out_nodes, 'streets': streets, 'extend': EXTEND,
        'blocks': blocks, 'plaza': plaza, 'terraces': steps, 'fills': rings(left), 'outline': rings(shut)}
json.dump(plan, open(f'{PLAN}/centre.json', 'w'), ensure_ascii=False, indent=None, separators=(',', ':'))
print(len(blocks), 'blocks', sum(len(b['kanchas']) for b in blocks), 'kanchas', round(sum(p.area for p in polys)), 'm2')
if len(sys.argv) > 1:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(16, 17))
    for L in lines.values(): g = strip(L); ax.fill(*g.exterior.xy, color='#ccb')
    for P in OLD['blocks']: ax.plot(*ring_of(P).exterior.xy, 'r-', lw=1)
    for b, P in zip(blocks, polys):
        ax.plot(*P.exterior.xy, 'k-', lw=1.2); f = frames[b['frame']]; A = math.radians(f['azimuth']); d = (math.sin(A), -math.cos(A)); q = (-d[1], d[0]); sc = lambda s, t: (f['origin'][0] + d[0] * s + q[0] * t, f['origin'][1] + d[1] * s + q[1] * t)
        for kk in b['kanchas'] + b['halls']:
            s0, t0, s1, t1 = kk['rect']; ax.fill(*zip(*[sc(s0, t0), sc(s1, t0), sc(s1, t1), sc(s0, t1)]), alpha=.35, color='g' if 'use' in kk else 'b')
            dr = kk.get('door') or kk['front']; dr = dr[0] if isinstance(dr, list) else dr; m = {'s0': (s0, (t0 + t1) / 2), 's1': (s1, (t0 + t1) / 2), 't0': ((s0 + s1) / 2, t0), 't1': ((s0 + s1) / 2, t1)}[dr]; ax.plot(*sc(*m), 'ro', ms=4)
        for e, w in enumerate(b['walls']):
            u, v = b['ring'][e], b['ring'][(e + 1) % len(b['ring'])]; le = math.dist(u[:2], v[:2])
            for o in w['openings']:
                if o['at'] is not None: g = o['at'] / le; ax.plot(*sc(u[0] + (v[0] - u[0]) * g, u[1] + (v[1] - u[1]) * g), 'b^', ms=4)
        c = P.representative_point(); ax.text(c.x, c.y, b['id'], ha='center', fontsize=8)
    for p in (*plaza['sand'], plaza['stage']['ring']): ax.plot(*zip(*(p + p[:1])), 'm-', lw=2)
    for p in plan['fills']: ax.fill(*zip(*p), color='r', alpha=.6)
    ax.fill(*terr.exterior.xy, color='y', alpha=.4); ax.plot(*shut.exterior.xy, 'c-', lw=1)
    for k, (x, z, y) in XY.items(): ax.text(x, z, f'{k} {y:.0f}', fontsize=6, color='b')
    ax.set_xlim(-380, 660); ax.set_ylim(660, -380); ax.set_aspect('equal'); ax.grid(alpha=.3); plt.tight_layout(); plt.savefig(sys.argv[1], dpi=80)

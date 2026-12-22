# The outline of the works: OpenStreetMap's (the ring `estate.json` was first made from) grown round every planned
# area with a margin, since the plans reach where OSM's outline cuts through the terraces. Run after fit.py when a
# plan's ring reaches past it; the bake reads data/sites/machu-picchu/estate.json (tools/bake/sites/machu-picchu.mjs).
#   python3 tools/cast/plan/estate.py [margin, 8 m]
import glob, json, sys
from shapely.geometry import Polygon
from shapely.ops import unary_union
D = 'data/sites/machu-picchu/'; m = float(sys.argv[1]) if len(sys.argv) > 1 else 8
E = json.load(open(D+'estate.json')); osm = Polygon(E['osm'])
P = [Polygon(json.load(open(f))['ring']['points']).buffer(m, join_style=2) for f in sorted(glob.glob(D+'plan/*.json'))]
U = unary_union([osm.buffer(0), *P]); U = max(getattr(U, 'geoms', [U]), key=lambda q: q.area).simplify(1.0)
E['ring'] = [[round(x, 1), round(z, 1)] for x, z in list(U.exterior.coords)[:-1]]
json.dump(E, open(D+'estate.json', 'w')); print(f'{osm.area/1e4:.2f} ha in OSM, {U.area/1e4:.2f} ha with the plans, {len(E["ring"])} points')

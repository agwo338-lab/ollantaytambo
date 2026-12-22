# The outline of the works: every planned area with a margin, the narrow gaps between them closed. Run after fit.py when
# a plan's ring changes; the bake reads data/sites/machu-picchu/estate.json (tools/bake/sites/machu-picchu.mjs): inside it
# the works lay the ground, outside it the hillside is the terrain's. (`osm`, OpenStreetMap's outline of the
# archaeological site, was the ring while parts of the llaqta were still drawn by rule; kept for comparison.)
#   python3 tools/cast/plan/estate.py [margin, 6 m]
import glob, json, sys
from shapely.geometry import Polygon
from shapely.ops import unary_union
D = 'data/sites/machu-picchu/'; m = float(sys.argv[1]) if len(sys.argv) > 1 else 6
E = json.load(open(D+'estate.json')); osm = Polygon(E['osm'])
P = [Polygon(json.load(open(f))['ring']['points']).buffer(m, join_style=2) for f in sorted(glob.glob(D+'plan/*.json'))]
U = unary_union(P).buffer(8).buffer(-8); U = max(getattr(U, 'geoms', [U]), key=lambda q: q.area); U = Polygon(U.exterior).simplify(1.0)
E['ring'] = [[round(x, 1), round(z, 1)] for x, z in list(U.exterior.coords)[:-1]]
json.dump(E, open(D+'estate.json', 'w')); print(f'{osm.area/1e4:.2f} ha in OSM, {U.area/1e4:.2f} ha with the plans, {len(E["ring"])} points')

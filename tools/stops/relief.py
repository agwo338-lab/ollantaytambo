#!/usr/bin/env python3
"""The finer ground of a stop on the corridor: what the elevation model itself (30 m) has there over the corridor's 45 m grid.

    BAKE_SITE=urubamba node tools/stops/ground.mjs --grid <dem.json> <plan.json>
    python3 tools/stops/relief.py <plan.json> <dem.json> <Copernicus tile.tif> <relief.json>

The tile is the one tools/fetch-dem.mjs reads. The difference is whole within 30 m of the plan's floors and goes
over to nothing 110 m from them. It becomes the plan's `model.beds.relief` (tools/bake/stops.mjs).
"""
import json, math, sys
import numpy as np, rasterio
from scipy.ndimage import map_coordinates
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

plan, dem, tile, out = sys.argv[1:]
plan, G = json.load(open(plan)), json.load(open(dem)); o = plan['origin']
assert not o.get('bearing'), 'a plan whose v is north'
site = unary_union([Polygon(f['outline']).buffer(0.1) for f in plan['floors']]).convex_hull
ds = rasterio.open(tile); a = ds.read(1).astype(float); K = 111320 * math.cos(math.radians(o['lat'])); base = np.array(G['y']).reshape(G['m'], G['n'])
S, FULL, END = 12.5, 30, 110
b = site.bounds; u0, v0 = (math.floor((b[k] - END) / S) * S for k in (0, 1)); n, m = (math.ceil((b[k + 2] + END - (u0, v0)[k]) / S) + 1 for k in (0, 1))
dy = []
for j in range(m):
    for i in range(n):
        u, v = u0 + i * S, v0 + j * S; d = site.distance(Point(u, v)); t = min(1, max(0, (d - FULL) / (END - FULL))); w = 1 - t * t * (3 - 2 * t)
        c, r = ~ds.transform * (o['lon'] + u / K, o['lat'] + v / 110640)
        dy.append(round(float(w * (map_coordinates(a[int(r) - 9:int(r) + 10, int(c) - 9:int(c) + 10], [[r - 0.5 - int(r) + 9], [c - 0.5 - int(c) + 9]], order=3)[0]
            - map_coordinates(base, [[(v - G['v0']) / G['s']], [(u - G['u0']) / G['s']]], order=1, mode='nearest')[0])), 1) + 0.0 if w else 0)
json.dump(dict(u0=u0, v0=v0, s=S, n=n, m=m, dy=dy), open(out, 'w')); D = np.array(dy); print(f'{n} x {m} nodes, {D.min()} to {D.max()} m')

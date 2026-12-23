"""How often, and at what height, cloud lies over the sites at the end of May.

  python3 tools/sky/s2-clouds.py

Needs numpy, scipy and rasterio, and data/raw/sky/dem.npz (tools/sky/fetch.py).
Reads the scene classification of every Sentinel-2 L2A scene of tile 18LYL
taken between 15 May and 15 June from 2017 on (Earth Search, no account), at
320 m. They are taken near 10:05 local solar time, an hour after the model's
moment. Prints, for the ground round Machu Picchu, Ollantaytambo and the high
ranges, the share of cloud by the height of the ground under it. The
numbers are quoted in src/shared/params/clouds.js; nothing else reads this.
"""
import json, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from rasterio.warp import transform
from scipy import ndimage as ni
import grid as g

SEARCH = 'https://earth-search.aws.element84.com/v1/search?collections=sentinel-2-l2a&bbox=-72.7,-13.3,-72.2,-13.1&datetime={0}-05-15T00:00:00Z/{0}-06-15T23:59:59Z&limit=100'
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='4', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif')
scenes = {}
for year in range(2017, 2027):
    for f in json.load(urllib.request.urlopen(SEARCH.format(year), timeout=60))['features']:
        if '18LYL' in f['id']:
            scenes[f['properties']['datetime'][:10]] = f['assets']['scl']['href']
def read(url):
    try:
        with rasterio.open('/vsicurl/' + url) as d:
            return d.read(1, out_shape=(343, 343)), d.transform * d.transform.scale(d.width / 343, d.height / 343), d.crs
    except rasterio.errors.RasterioIOError as e:
        print('skipped', url, str(e)[:80])
with ThreadPoolExecutor(6) as pool:
    got = [r for r in pool.map(read, scenes.values()) if r]
t, crs = got[0][1:]
c, r = np.meshgrid(np.arange(343) + .5, np.arange(343) + .5)
x, y = t * (c, r)
lon, lat = (np.reshape(v, c.shape) for v in transform(crs, 'EPSG:4326', x.ravel(), y.ravel()))
d = np.load(g.raw('dem.npz')); b = d['farBox']; n = d['far'].shape[0] / (b[3] - b[1])
z = ni.map_coordinates(ni.uniform_filter(d['far'], 3), [(b[3] - lat) * n, (lon - b[0]) * n], order=1)
scl = np.stack([a for a, *_ in got])
seen, cloud, thin = scl > 0, np.isin(scl, (8, 9)), scl == 10
print(len(got), 'scenes with data')
km = lambda lo, la: np.hypot((lon - lo) * 108.4, (lat - la) * 110.6)
for name, m in {'Machu Picchu, 8 km round': km(-72.5456, -13.1633) < 8, 'Ollantaytambo, 8 km round': km(-72.2633, -13.2581) < 8, 'both ranges, 40 km round': km(-72.4, -13.2) < 40}.items():
    print(name)
    each = [cloud[i][m & seen[i]].mean() for i in range(len(got)) if (m & seen[i]).sum() > 0.5 * m.sum()]
    cirrus = [thin[i][m & seen[i]].mean() for i in range(len(got)) if (m & seen[i]).sum() > 0.5 * m.sum()]
    q = np.percentile(each, (10, 25, 50, 75, 90))
    print('  share of ground under cloud, scenes at 10/25/50/75/90 %:', np.round(q, 2), 'mean', round(float(np.mean(each)), 2), 'thin cirrus', round(float(np.mean(cirrus)), 2), 'n', len(each))
    fair = [i for i in range(len(got)) if (m & seen[i]).sum() > 0.5 * m.sum() and 0.02 < cloud[i][m & seen[i]].mean() < 0.35]
    print('  scenes with 2 to 35 % cloud:', len(fair))
    for lo, hi in ((0, 2100), (2100, 2500), (2500, 3000), (3000, 3500), (3500, 4000), (4000, 4500), (4500, 5000), (5000, 7000)):
        k = m & (z >= lo) & (z < hi)
        if k.sum() < 15: continue
        print(f'  ground {lo}-{hi} m: all scenes {cloud[:, k][seen[:, k]].mean():.2f}; scenes of fair cloud {np.mean([cloud[i][k & seen[i]].mean() for i in fair]):.2f}')
floor = (km(-72.5456, -13.1633) < 8) & (z < 2150)
over = [cloud[i][floor & seen[i]].mean() for i in range(len(got)) if (floor & seen[i]).sum() > 0.5 * floor.sum()]
print('the gorge floor (under 2,150 m) near Machu Picchu: scenes with none', round(float(np.mean(np.array(over) < .01)), 2), 'with 1 to 50 %', round(float(np.mean((np.array(over) >= .01) & (np.array(over) < .5))), 2), 'covered', round(float(np.mean(np.array(over) >= .5)), 2), 'n', len(over))

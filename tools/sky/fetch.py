"""Heights and land cover of the far land, for tools/sky/land.py.

  python3 tools/sky/fetch.py

Needs numpy and rasterio. Reads with plain range requests and no account:
Copernicus GLO-30 (as the sites' terrain) at 60 m within a degree of the
region and 120 m beyond, and ESA WorldCover 2021 (CC BY 4.0) from its
overviews. Writes data/raw/sky/dem.npz and cover.npz (not committed), on
grids of longitude and latitude.
"""
import math
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from grid import REACH, X0, X1, Z0, Z1, lonlat, raw

COP = 'https://copernicus-dem-30m.s3.amazonaws.com'
WC = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map'
ENV = dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='2', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif')


def read(url, shape):
    with rasterio.Env(**ENV):
        try:
            with rasterio.open('/vsicurl/' + url) as d:
                return d.read(1, out_shape=shape)
        except rasterio.errors.RasterioIOError as e:
            if '404' in str(e) or 'not recognized' in str(e) or 'not exist' in str(e):
                return None                  # sea
            raise


def name(a, o, sep=''):
    f = lambda v, pos, neg, n: f'{neg if v < 0 else pos}{abs(v):0{n}d}'
    return f(a, 'N', 'S', 2) + sep + f(o, 'E', 'W', 3)


def mosaic(box, step, size, url, dtype, pool):
    """Tiles of `step` degrees at `size` cells each, the south-west corner naming them."""
    w, s, e, n = box
    out = np.zeros(((n - s) // step * size, (e - w) // step * size), dtype)
    todo = [(a, o) for a in range(s, n, step) for o in range(w, e, step)]
    for (a, o), t in zip(todo, pool.map(lambda p: read(url(*p), (size, size)), todo)):
        if t is None:
            print('no tile', a, o); continue
        r, c = (n - a) // step - 1, (o - w) // step
        out[r * size:(r + 1) * size, c * size:(c + 1) * size] = t
    return out


w, n = lonlat(X0 - REACH, Z0 - REACH); e, s = lonlat(X1 + REACH, Z1 + REACH)
far = [math.floor(w), math.floor(s), math.ceil(e), math.ceil(n)]
near = [-74, -15, -71, -12]
cop = lambda a, o: f'{COP}/Copernicus_DSM_COG_10_{name(a, o, "_00_")}_00_DEM/Copernicus_DSM_COG_10_{name(a, o, "_00_")}_00_DEM.tif'
wc = lambda a, o: f'{WC}/ESA_WorldCover_10m_2021_v200_{name(a, o)}_Map.tif'
with ThreadPoolExecutor(4) as pool:
    z = {}
    for k, box, size in (('near', near, 1800), ('far', far, 900)):
        z[k] = mosaic(box, 1, size, cop, np.float32, pool)
        print(k, box, z[k].shape, z[k].min(), z[k].max(), flush=True)
    np.savez(raw('dem.npz'), near=z['near'], nearBox=near, far=z['far'], farBox=far)
    # Tiles of three degrees, 36,000 cells a side: every 16th (0.3 arc-minutes) for the far, every 8th for the near.
    wide = lambda b: [math.floor(b[0] / 3) * 3, math.floor(b[1] / 3) * 3, math.ceil(b[2] / 3) * 3, math.ceil(b[3] / 3) * 3]
    b = wide(far)
    c = mosaic(b, 3, 4500, wc, np.uint8, pool)
    print('cover', b, c.shape, np.unique(c), flush=True)
    np.savez_compressed(raw('cover.npz'), cover=c, box=b)

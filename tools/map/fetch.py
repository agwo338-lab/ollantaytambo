"""Heights and land cover for the map's sheets, gridded to their pixels.

  python3 tools/map/fetch.py [sheet ...]

Needs numpy and rasterio. Reads, with plain range requests and no account:
  - ETOPO 2022 (NOAA, public domain): land and sea floor, 15 and 60 arc-seconds;
  - Copernicus GLO-30 (as the terrain; its overviews for the wider sheet);
  - ESA WorldCover 2021 (CC BY 4.0), from its overviews.
  - Natural Earth 1:10m lakes and playas (public domain).
Writes data/raw/map/<sheet>.npz (z in metres, one share per kind of cover)
and, for tools/map/lines.mjs, <sheet>.f32 (z) and <sheet>.u8 (run-off, water).
"""
import json, math, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from rasterio.windows import from_bounds, Window
from sheets import GRIDS, SHEETS, grid, raw, unmerc

DEG = 6378137 * math.pi / 180   # a degree in EPSG:3857's metres
ETOPO = 'https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data'
COP = 'https://copernicus-dem-30m.s3.amazonaws.com'
WC = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map'
NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson'
KINDS = {'tree': (10, 95), 'shrub': (20,), 'grass': (30, 100), 'crop': (40, 50), 'bare': (60,), 'snow': (70,), 'water': (80,), 'wet': (90,)}
ENV = dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='2', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif')


def ll(name, lat, lon):
    return name.format(f"{'N' if lat >= 0 else 'S'}{abs(lat):02d}", f"{'E' if lon >= 0 else 'W'}{abs(lon):03d}")


def tiles(kind, w, n, e, s):
    if kind == 'etopo60':
        return [f'{ETOPO}/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif']
    if kind == 'etopo15':     # named by the north-west corner, 15 degrees each
        return [ll(f'{ETOPO}/15s/15s_surface_elev_gtif/ETOPO_2022_v1_15s_{{}}{{}}_surface.tif', a, o)
                for a in range(math.ceil(n / 15) * 15, math.floor(s / 15) * 15, -15) for o in range(math.floor(w / 15) * 15, math.ceil(e / 15) * 15, 15)]
    step = 1 if kind == 'cop30' else 3   # by the south-west corner
    name = f'{COP}/Copernicus_DSM_COG_10_{{0}}_00_{{1}}_00_DEM/Copernicus_DSM_COG_10_{{0}}_00_{{1}}_00_DEM.tif' if kind == 'cop30' else f'{WC}/ESA_WorldCover_10m_2021_v200_{{}}{{}}_Map.tif'
    return [ll(name, a, o) for a in range(math.floor(s / step) * step, math.ceil(n / step) * step, step)
            for o in range(math.floor(w / step) * step, math.ceil(e / step) * step, step)]


def read(url, box, shrink):
    """The part of a tile inside the box, from the overview `shrink` times coarser; None where there is no tile."""
    w, n, e, s = box
    with rasterio.Env(**ENV):
        try:
            d = rasterio.open('/vsicurl/' + url)
        except rasterio.errors.RasterioIOError as err:
            if '404' in str(err) or '403' in str(err) or 'not exist' in str(err) or 'not recognized' in str(err):
                return None
            raise
        with d:
            b = d.bounds
            win = from_bounds(max(w, b.left), max(s, b.bottom), min(e, b.right), min(n, b.top), d.transform)
            c0, r0 = (math.floor(v / shrink) * shrink for v in (win.col_off, win.row_off))
            c1, r1 = min(d.width, math.ceil((win.col_off + win.width) / shrink) * shrink), min(d.height, math.ceil((win.row_off + win.height) / shrink) * shrink)
            if c1 <= c0 or r1 <= r0:
                return None
            shape = (max(1, (r1 - r0) // shrink), max(1, (c1 - c0) // shrink))
            a = d.read(1, window=Window(c0, r0, c1 - c0, r1 - r0), out_shape=shape)
            t = d.transform
            return a, from_origin(t.c + c0 * t.a, t.f + r0 * t.e, t.a * (c1 - c0) / shape[1], -t.e * (r1 - r0) / shape[0])


def gather(kind, box, shrink):
    urls = tiles(kind, *box)
    with ThreadPoolExecutor(8) as pool:
        got = list(pool.map(lambda u: read(u, box, shrink), urls))
    print(f'  {kind}: {sum(g is not None for g in got)} of {len(urls)} tiles')
    return [g for g in got if g is not None]


def onto(parts, W, H, x0, y0, k, value=lambda a: a, how=Resampling.average):
    """The tiles averaged onto the sheet's grid."""
    out = np.full((H, W), np.nan, np.float32)
    dst = from_origin(x0 * DEG, y0 * DEG, DEG / k, DEG / k)
    for a, t in parts:
        one = np.full((H, W), np.nan, np.float32)
        reproject(value(a).astype(np.float32), one, src_transform=t, src_crs='EPSG:4326', dst_transform=dst, dst_crs='EPSG:3857', resampling=how, dst_nodata=np.nan)
        out = np.where(np.isnan(out), one, out)
    return out


for f in ('ne_10m_lakes', 'ne_10m_playas'):
    if not os.path.exists(raw('ne', f'{f}.geojson')):
        urllib.request.urlretrieve(f'{NE}/{f}.geojson', raw('ne', f'{f}.geojson'))

for name in sys.argv[1:] or GRIDS:
    w, n, e, s, k, heights, shrink = GRIDS[name]
    W, H, x0, y0, _ = grid(name)
    box = (x0, float(unmerc(y0)), x0 + W / k, float(unmerc(y0 - H / k)))
    print(name, W, H)
    # Heights finer than the sheet are averaged; the nearest overview that is still finer.
    fine = {'etopo60': 60, 'etopo15': 240, 'cop30': 3600}[heights]
    z = onto(gather(heights, box, max(1, 2 ** math.floor(math.log2(fine / k))) if heights == 'cop30' else 1), W, H, x0, y0, k,
             how=Resampling.average if fine >= k else Resampling.cubic_spline)
    cover = gather('worldcover', box, shrink)
    shares = {g: np.nan_to_num(onto(cover, W, H, x0, y0, k, lambda a, c=c: np.isin(a, c))) for g, c in KINDS.items()}
    np.savez_compressed(raw(f'{name}.npz'), z=z, **{g: (v * 255).round().astype(np.uint8) for g, v in shares.items()})
    print('  z', np.nanmin(z), np.nanmax(z), 'missing', int(np.isnan(z).sum()))
    # Run-off by cover, for the rivers' size: a share of what a wet forest sheds.
    high = np.clip((z - 3500) / 1200, 0, 1)
    runoff = shares['tree'] + 0.8 * shares['snow'] + 0.7 * shares['wet'] + 0.5 * shares['water'] + (0.12 + 0.25 * high) * (shares['shrub'] + shares['grass'] + shares['crop']) + (0.01 + 0.2 * high) * shares['bare']
    z.astype('<f4').tofile(raw(f'{name}.f32'))
    np.stack([(np.clip(runoff, 0, 1) * 255).round(), (shares['water'] * 255).round()]).astype(np.uint8).tofile(raw(f'{name}.u8'))
    json.dump({'width': W, 'height': H, 'x0': x0, 'y0': y0, 'density': k}, open(raw(f'{name}.json'), 'w'))

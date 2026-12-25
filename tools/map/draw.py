"""Draws the map's sheets: shaded relief over the ground's own colours.

  python3 tools/map/draw.py [sheet ...] [--png dir]    (the Andes' three sheets together)

Needs numpy, scipy, shapely, rasterio, contourpy and Pillow, and the grids of
tools/map/fetch.py. Every sheet is drawn by one recipe, so that the finer lies
over the coarser without a change of colour: a tint from the land cover and
the height; light from the north-west, slopes exaggerated the more the coarser
the sheet; the larger forms shaded with the small; ridges set off from
valleys; warm light and cool shadow, and less contrast in the low country than
on the heights. Last, a sheet takes the broad tone of the one below it.
Writes src/map/ground/<sheet>.avif, sheets.json (boxes in degrees, px per
degree) and shores.json (coasts and lake shores as lines).
"""
import json, os, sys
import contourpy
import numpy as np
import shapely
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as ni
from shapely.geometry import LineString, shape
from sheets import SHEETS, OUT, PAD, grid, merc, raw, unmerc

QUALITY = {'continent': 56, 'andes-north': 56, 'andes-centre': 56, 'andes-south': 56, 'cusco-titicaca': 54, 'cusco': 52, 'urubamba': 52, 'yucay-cusco': 52}
# How much slopes are exaggerated, and the depth of shadow: a coarse sheet's averaged slopes are to read like a fine one's.
RELIEF = {'continent': (13, .66), 'andes-north': (3.5, .66), 'andes-centre': (3.5, .66), 'andes-south': (3.5, .66), 'cusco-titicaca': (2.0, .64), 'cusco': (1.25, .60), 'urubamba': (0.95, .58), 'yucay-cusco': (0.95, .58)}
UNDER = {'andes-north': 'continent', 'andes-centre': 'continent', 'andes-south': 'continent', 'cusco-titicaca': 'andes-centre', 'cusco': 'cusco-titicaca', 'urubamba': 'cusco', 'yucay-cusco': 'cusco'}

# Tints as printed (sRGB).
TINT = {
    'tree': (91, 110, 84), 'shrub': (150, 145, 110), 'grass': (172, 163, 122), 'crop': (170, 161, 120),
    'bare': (212, 196, 167), 'wet': (128, 138, 110), 'snow': (244, 246, 248),
}
PUNA = np.array((184, 169, 125.))        # grass and shrub above 3,800 m
ROCK = np.array((194, 179, 153.))        # bare ground above 4,300 m
SALT = np.array((229, 224, 212.))
SEA = [(-8000, (43, 62, 77)), (-4500, (58, 82, 97)), (-2500, (68, 94, 108)), (-200, (90, 118, 129)), (0, (108, 135, 143))]
LAKE = np.array((84, 114, 130.))
# WorldCover maps 2021. Forest since cleared for pasture, crops and gold is
# given back, and the desert to the irrigation schemes of Majes and La Joya:
# inside these boxes (west, south, east, north), below so many metres, fading
# over so many degrees; forest only where most of the country still has it.
CLEARED = [(-77.5, -15.0, -44, 3, 700, 5), (-72, -14, -68.6, -12, 450, 0.8), (-65, -20.5, -55, -14.5, 600, 2), (-81, -3, -77.5, 2, 600, 0.8)]
IRRIGATED = [(-72.4, -16.75, -71.7, -16.2, 1800, 0.03)]


def ramp(v, stops):
    xs, cs = np.array([s[0] for s in stops], float), np.array([s[1] for s in stops], float)
    return np.stack([np.interp(v, xs, cs[:, i]) for i in range(3)], -1)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, s):
    return ni.gaussian_filter(a, (s, s, 0) if a.ndim == 3 else s, truncate=3)


def light(z, cell, ve):
    """How lit a surface is by a light 45 degrees up in the north-west: 0 dark, flat ground 0.5, 1 full."""
    gy, gx = np.gradient(z)
    gx, gy = gx / cell * ve, gy / cell * ve
    s = (gx + gy) / np.sqrt(2)            # rising towards the south-east faces the light
    lit = (1 + s) / np.sqrt(2 * (1 + gx * gx + gy * gy))
    return np.where(lit > 0.7071, 0.5 + (lit - 0.7071) / 0.5858, 0.5 + (lit - 0.7071) / 1.7).clip(0, 1)


def ridges(z, power=0.75):
    """A fractional Laplacian (Brown's texture shading): ridges and valleys at every size, +-1."""
    H, W = z.shape
    f = np.hypot(np.fft.fftfreq(H)[:, None], np.fft.rfftfreq(W)[None])
    t = np.fft.irfft2(np.fft.rfft2(z - z.mean()) * f ** power, s=z.shape)
    return np.tanh(t / (1.6 * np.sqrt(blur(t * t, 60)) + 12))


def polygons(layer, name, keep):
    """Natural Earth areas on the sheet's grid, 0..1."""
    W, H, x0, y0, k = grid(name)
    shapes = [shapely.transform(shape(f['geometry']), lambda p: np.stack([p[:, 0], merc(p[:, 1])], -1)) for f in json.load(open(raw('ne', f'{layer}.geojson')))['features'] if f['geometry'] and keep(f['properties'])]
    return rasterize(shapes, out_shape=(H, W), transform=from_origin(x0, y0, 1 / k, 1 / k)).astype(float)


def draw(name, under):
    W, H, x0, y0, k = grid(name)
    d = np.load(raw(f'{name}.npz'))
    z = d['z'].astype(np.float64)
    lat = unmerc(y0 - (np.arange(H) + .5) / k)
    lon = x0 + (np.arange(W) + .5) / k
    cell = (111319.5 * np.cos(np.radians(lat)) / k)[:, None]
    share = {g: d[g] / 255. for g in list(TINT) + ['water']}
    wooded = smooth(0.35, 0.6, blur(share['tree'], 1.1 * k) / np.maximum(blur(sum(share[g] for g in TINT), 1.1 * k), 0.05)) if k < 1000 else 0
    for boxes, lost, was, where in ((CLEARED, ('grass', 'crop', 'shrub', 'bare'), 'tree', wooded), (IRRIGATED, ('grass', 'crop', 'tree', 'shrub'), 'bare', 1)):
        for w, s, e, n, top, edge in boxes:
            back = where * (smooth(0, edge, lon - w) * smooth(0, edge, e - lon))[None] * (smooth(0, edge, lat - s) * smooth(0, edge, n - lat))[:, None] * smooth(top + 150, top, z)
            for g in lost:
                share[was] = share[was] + share[g] * back
                share[g] = share[g] * (1 - back)
    # Coarse sheets take the cover a little blurred: what matters there is the country, not the field.
    share = {g: blur(v, 0.8 if k > 200 else 1.3) for g, v in share.items()}
    # Not the Sechura desert's floor, which lies below the sea.
    dry = sum(share[g] for g in TINT) > 0.5
    sea = blur(((z <= 0) & ~dry).astype(float), 0.7) if k < 900 else np.zeros_like(z)
    land = np.maximum(z, 0)

    tint = np.zeros((H, W, 3)); total = np.full((H, W), 1e-6)
    high, rock = smooth(3000, 4200, z), smooth(3900, 4900, z)
    for g, c in TINT.items():
        c = np.broadcast_to(np.array(c, float), (H, W, 3))
        if g in ('grass', 'shrub', 'crop'):
            c = c + (PUNA - c) * high[..., None]
        if g == 'bare':
            c = c + (ROCK - c) * rock[..., None]
        tint += c * share[g][..., None]; total += share[g]
    # Where the cover has nothing but water inland, the ground beside it.
    known = smooth(0.05, 0.4, total)[..., None]
    around = blur(tint, 6) / np.maximum(blur(total, 6), 1e-4)[..., None]
    tint = tint / total[..., None] * known + around * (1 - known)
    salt = blur(polygons('ne_10m_playas', name, lambda p: str(p['name']).startswith('Salar')), 1.5)[..., None] * smooth(0.4, 0.8, share['bare'])[..., None]
    tint = tint * (1 - salt) + SALT * salt

    ve, depth = RELIEF[name]
    s = 0.62 * light(land, cell, ve) + 0.38 * light(blur(land, 3.5), cell, ve * 1.7)
    s = s + 0.22 * (light(blur(land, 11), cell, ve * 2.4) - 0.5) + 0.13 * ridges(land) * (0.35 + 0.65 * smooth(200, 3500, z))
    v = (s - 0.5) * 2 * (0.72 + 0.28 * smooth(500, 4500, z))
    dark, lit = np.tanh(np.clip(-v, 0, None) * 1.15)[..., None], np.tanh(np.clip(v, 0, None) * 1.1)[..., None]
    # Snow is shaded less: its own light fills it.
    dark = dark * (1 - 0.35 * share['snow'][..., None])
    rgb = tint * (1 - dark * np.array((1.12, 1.0, 0.84)) * depth)
    rgb = rgb + (0.55 * np.array((255, 249, 232.)) + 0.45 * np.minimum(tint * 1.45, 255) - rgb) * lit * 0.62

    bed = ramp(z, SEA)
    b = (light(blur(np.minimum(z, 0), 1.2), cell, ve * 0.8) - 0.5) * 2
    rgb = rgb * (1 - sea[..., None]) + bed * (1 + 0.16 * b[..., None]) * sea[..., None]
    # Lakes: water that is no river (Lake Poopo, dry since 2015, from Natural Earth).
    water = share['water'] * (sea < 0.5)
    body = ni.binary_opening(water > 0.5, iterations=3 if k > 2000 else 2 if k > 200 else 1)
    lake = np.where(ni.binary_dilation(body, iterations=2), water, 0)
    if k < 200:
        lake = np.maximum(lake, blur(polygons('ne_10m_lakes', name, lambda p: p['featurecla'] != 'Reservoir' and p['name'] == 'Lago Poopó'), .8))
    a = smooth(0.35, 0.65, lake)[..., None]
    rgb = rgb * (1 - a) + LAKE * a

    if under is not None:
        # The broad tone of the sheet below (blurred over a few of its own pixels), so that neither edge nor zoom shows a step.
        below, (uw, uh, ux, uy, uk) = under
        at = np.meshgrid((uy - (y0 - (np.arange(H) + .5) / k)) * uk - .5, (x0 + (np.arange(W) + .5) / k - ux) * uk - .5, indexing='ij')
        base = np.stack([ni.map_coordinates(below[..., i], at, order=1, mode='nearest') for i in range(3)], -1)
        wide = 5 * k / uk
        rgb = rgb + 0.85 * (blur(base, wide) - blur(rgb, wide))
    return np.clip(rgb, 0, 255), (sea, lake)


# The Andes' three sheets give one set of shores, cut at these latitudes.
CUTS = {'andes-north': (90, -9.3), 'andes-centre': (-9.3, -23.2), 'andes-south': (-23.2, -90)}


def shores(name, sea, lake):
    """The half-way line of the water, in Mercator degrees x 4 px, as steps."""
    W, H, x0, y0, k = grid(name)
    unit, out = k * 4, []
    top, foot = (int(np.clip((y0 - merc(np.clip(a, -80, 80))) * k, PAD, H - PAD)) for a in CUTS.get(name, (80, -80)))
    for field in (sea, lake):
        if field.max() < 0.5:
            continue
        for line in contourpy.contour_generator(np.arange(W), np.arange(top, foot + 1), blur(field, 0.6)[top:foot + 1]).lines(0.5):
            p = np.stack([x0 + (line[:, 0] + .5) / k, y0 - (line[:, 1] + .5) / k], -1)
            if len(p) < 14:
                continue
            p = np.asarray(LineString(p).simplify(0.3 / k).coords)
            q = np.round(p * unit).astype(int)
            out.append(np.diff(q, axis=0, prepend=0).ravel().tolist())
    return {'unit': unit, 'lines': out}


if __name__ == '__main__':
    argv = sys.argv[1:]
    png = argv[argv.index('--png') + 1] if '--png' in argv else None
    names = [a for a in argv if a in SHEETS] or list(SHEETS)
    os.makedirs(OUT, exist_ok=True)
    path = f'{OUT}/shores.json'
    coast = json.load(open(path)) if os.path.exists(path) else {}
    parts = {}
    for name in names:
        up = UNDER.get(name)
        rgb, water = draw(name, (np.load(raw(f'{up}.rgb.npy')).astype(np.float64), grid(up)) if up else None)
        np.save(raw(f'{name}.rgb.npy'), rgb.astype(np.float32))
        im = Image.fromarray(rgb[PAD:-PAD, PAD:-PAD].round().astype(np.uint8))
        im.save(f'{OUT}/{name}.avif', quality=QUALITY[name], speed=3)
        if png:
            im.save(f'{png}/{name}.png')
        lines = shores(name, *water)
        w, n, e, s = SHEETS[name][:4]
        if name in CUTS:
            parts[name] = lines['lines']
            w, n, e, s = SHEETS['andes-north'][0], SHEETS['andes-north'][1], SHEETS['andes-centre'][2], SHEETS['andes-south'][3]
            lines['lines'] = sum(parts.values(), [])
        coast['andes' if name in CUTS else name] = {'unit': lines['unit'], 'box': [w, float(merc(n)), e, float(merc(s))], 'lines': lines['lines']}
        print(name, im.size, os.path.getsize(f'{OUT}/{name}.avif'), flush=True)
    json.dump(coast, open(path, 'w'), separators=(',', ':'))
    json.dump([{'id': name, 'west': w, 'north': round(float(merc(n)), 5), 'east': e, 'south': round(float(merc(s)), 5), 'density': k}
               for name, (w, n, e, s, k, *_) in SHEETS.items()], open(f'{OUT}/sheets.json', 'w'), indent=1)

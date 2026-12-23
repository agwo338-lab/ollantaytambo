"""The morning's clouds and the mist in the gorge.

  python3 tools/sky/clouds.py

Needs numpy, scipy and Pillow, and data/raw/sky/land.f32 (tools/sky/land.py;
run that again afterwards: the clouds beyond the corridor shade its picture).
Clouds stand on the ridges that reach their base, more on the wet side than
the dry (src/shared/params/clouds.js). The bakes light their ground from a
clear sky, so a cloud over the corridor stands only where its shadow falls
largely (SHADE) on ground the land shades anyway, and none shades a site or comes between it
and the sun. A cloud is one of SHAPES volumes, each cut into soft puffs that
carry the light at their place: the sun's through the cloud (two-stream) and
its gradient, and the sky's. Writes src/sky/data/clouds.json,
mist.json and mist.avif, and data/raw/sky/clouds.npz for land.py.
"""
import base64, json, os, subprocess
import numpy as np
from PIL import Image
from scipy import ndimage as ni
import grid as g

P = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { CLOUDS } from './src/shared/params/clouds.js';
import { values } from './src/shared/params/schema.js';
console.log(JSON.stringify(values(CLOUDS)));
"""]))
rng = np.random.default_rng(1520)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
SUN = g.SUN
y = np.fromfile(g.raw('land.f32'), '<f4').reshape(g.H, g.W)
def ground(x, z):
    return ni.map_coordinates(y, [np.atleast_1d(q) for q in g.to_uv(x, z)[::-1]], order=1, mode='nearest')
def shaded(x, z, h, reach=9000):
    """Whether the land stands between the points and the sun."""
    out = np.zeros(np.shape(x), bool)
    for s in np.arange(90, reach, 90.):
        out |= ground(x + SUN[0] * s, z + SUN[2] * s) > h + SUN[1] * s
    return out

# --- The shapes: bubbles heaped on a level base, their skin worn by noise.
SHAPES, CELL, SHADE = 22, 25., .35
def noise(shape, cells):
    a = rng.standard_normal([int(np.ceil(s / cells)) + 4 for s in shape])
    return ni.zoom(a, cells, order=3)[tuple(slice(cells, cells + s) for s in shape)]
def volume(kind):
    wide, deep, tall = (rng.uniform(700, 1700), rng.uniform(500, 1000), rng.uniform(280, 620)) if kind else (rng.uniform(300, 650), rng.uniform(260, 480), rng.uniform(140, 280))
    n = [int(v / CELL) + 16 for v in (wide, tall, deep)]
    X, Y_, Z = np.meshgrid(*[(np.arange(k) - (8 if i == 1 else k / 2)) * CELL for i, k in enumerate(n)], indexing='ij')
    f = np.full(X.shape, -1e9)
    for _ in range(int(wide * deep / 22000) + 8):
        a, r = rng.uniform(0, 2 * np.pi), np.sqrt(rng.uniform(0, 1))
        cx, cz = np.cos(a) * r * wide * .42, np.sin(a) * r * deep * .42
        top = tall * (1 - .75 * r) * rng.uniform(.45, 1)
        rad = np.clip(rng.uniform(.38, .62) * top + 40, 60, 230)
        f = np.maximum(f, rad - np.sqrt((X - cx) ** 2 + ((Y_ - max(top - rad, rad * .35)) * 1.05) ** 2 + (Z - cz) ** 2))
    f += 26 * noise(f.shape, 4) + 14 * noise(f.shape, 2)
    f = np.minimum(f, Y_ + 14 * noise(f.shape, 5) + 15)        # the base, nearly level
    return X, Y_, Z, np.clip(f / 45 + .3, 0, 1)
def march(rho, d, step=CELL):
    """Optical depth from every cell towards d."""
    out, idx = np.zeros(rho.shape), np.stack(np.indices(rho.shape)).astype(float)
    for k in range(1, 60):
        s = ni.map_coordinates(rho, idx + np.array(d)[:, None, None, None] * k * step / CELL, order=1, mode='constant')
        if not s.any(): break
        out += s
    return out * step * P['extinction']
shapes = []
for i in range(SHAPES):
    X, Y_, Z, rho = volume(i % 3 > 0)
    through = lambda t: 1 / (1 + .75 * (1 - P['asymmetry']) * t)   # two-stream, no absorption
    sun = through(march(rho, SUN) * 1.6)                           # (along a slanting way light also leaves sideways)
    sky = .55 * through(2 * march(rho, (0, 1, 0))) + .25 * through(march(rho, (.8, .1, .59))) + .2 * through(march(rho, (-.8, .1, -.59)))
    # A face turned to the sun takes more than one it grazes (the drops' many scatterings leave half of the difference).
    face = np.stack(np.gradient(ni.gaussian_filter(rho, 2.2))); face = -face / np.maximum(np.linalg.norm(face, axis=0), .004)
    sun *= .3 + .7 * np.clip(.15 + .85 * (face * np.array(SUN)[:, None, None, None]).sum(0), 0, 1)
    s2, k2 = ni.gaussian_filter(sun, 1.5), ni.gaussian_filter(sky, 1.5)
    grad = np.stack(np.gradient(s2, CELL))
    inside = ni.distance_transform_edt(rho > .35) * CELL
    puffs, spots = [], np.argwhere(rho > .45)
    grow = np.clip((len(spots) * CELL ** 3 / 9e7) ** (1 / 3), .9, 1.9)   # a large cloud, larger puffs
    order = rng.permutation(len(spots))
    for j in order:                                                # no two centres near each other: large ones within, small at the skin
        q = tuple(spots[j]); r = np.clip((45 + .7 * inside[q]) * grow, 60, 230); c = np.array([X[q], Y_[q], Z[q]])
        if all(((c - o[:3]) ** 2).sum() > (.85 * min(r, o[3])) ** 2 for o in puffs) and len(puffs) < 150:
            puffs.append(np.array([*c, r, s2[q], k2[q], *(grad[(slice(None), *q)] * r), min(1, .35 + inside[q] / 130)]))
    # Shreds round it: large and thin.
    skin = np.argwhere((rho > .1) & (rho < .45))
    for j in rng.choice(len(skin), min(len(skin), len(puffs) // 7), replace=False):
        q = tuple(skin[j]); puffs.append(np.array([X[q], Y_[q], Z[q], rng.uniform(110, 190) * grow, s2[q], k2[q], *(grad[(slice(None), *q)] * 100), rng.uniform(.05, .13)]))
    shapes.append(np.array(puffs))
print('puffs a shape', [len(s) for s in shapes])

# --- Where they stand.
cb = np.load(g.raw('cover.npz')); cover, box = cb['cover'], cb['box']
wetmap = ni.zoom(ni.gaussian_filter((cover[::20, ::20] == 10).astype(np.float32), 9000 / (110574 * (box[3] - box[1]) / cover[::20, ::20].shape[0])), 1)
def wet(x, z):
    lon, lat = g.lonlat(np.atleast_1d(x), np.atleast_1d(z))
    return smooth(.25, .75, ni.map_coordinates(wetmap, [(box[3] - lat) / (box[3] - box[1]) * wetmap.shape[0], (lon - box[0]) / (box[2] - box[0]) * wetmap.shape[1]], order=1, mode='nearest'))
sites = list(g.C['places'].values())
clouds, taken, stands = [], [], []
box0 = lambda x, z, m=0: (x > g.X0 - m) & (x < g.X1 + m) & (z > g.Z0 - m) & (z < g.Z1 + m)
tried = shadedOut = 0
OUTSIDE = 60000
TRIES = 330000, 9500                                               # over the corridor, and round it
while tried < sum(TRIES):
    tried += 1
    m = 0 if tried <= TRIES[0] else OUTSIDE
    x = rng.uniform(g.X0 - m, g.X1 + m); z = rng.uniform(g.Z0 - m, g.Z1 + m)
    near = box0(x, z, 3500)
    if m and box0(x, z): continue
    k = rng.integers(SHAPES); size = rng.uniform(.6, 1.1) if near else rng.choice((1., 1.4, 2.1), p=(.5, .35, .15)) * rng.uniform(.85, 1.2)
    if not box0(x, z, 25000): k = k // 3 * 3; size *= 1.7        # far off, few puffs do
    w = float(wet(x, z)[0]); base = P['baseWet'] * w + P['baseDry'] * (1 - w) + rng.normal(0, 90)
    half = np.abs(shapes[k][:, :3]).max(0)[[0, 2]].max() * size
    a = np.linspace(0, 2 * np.pi, 9)[:-1]
    peak = max(ground(x, z)[0], ground(x + np.cos(a) * 500, z + np.sin(a) * 500).max())
    chance = (P['coverHigh'] * w + P['coverDry'] * (1 - w)) * smooth(base - 900, base + 50, peak) * smooth(base + 900, base + 400, peak)
    if box0(x, z) and peak < base - 120: continue                  # over the corridor they hang on the crests
    if rng.uniform() > chance * (1 if near else .8): continue
    if any((x - o[0]) ** 2 + (z - o[1]) ** 2 < (.7 * (half + o[2])) ** 2 for o in taken): continue
    q = shapes[k] * 1.; px, py, pz = x + q[:, 0] * size, base + q[:, 1] * size, z + q[:, 2] * size
    # Its shadow: where each puff's falls.
    fx, fz, fy = px.copy(), pz.copy(), py.copy()
    for _ in range(12):
        h = np.maximum(ground(fx, fz), 0); t = (py - h) / SUN[1]; fx, fz = px - SUN[0] * t, pz - SUN[2] * t
    if min(np.hypot(fx - s['x'], fz - s['z']).min() for s in sites) < 2600: continue
    # Not between a site and the sun, even for an eye well above it.
    if near:
        over = box0(fx, fz)
        if over.any() and shaded(fx[over], fz[over], ground(fx[over], fz[over]) + 5).mean() < SHADE: shadedOut += 1; continue
        if any(np.hypot(x - s['x'], z - s['z']) < 3500 + half for s in sites): continue
    clear = py - ground(px, pz) - .45 * q[:, 3] * size             # clear of the slopes it leans on
    if (clear > 0).mean() < .45: continue
    clouds.append((x, base, z, k, size)); stands.append(clear > 0); taken.append((x, z, half))
clouds = np.array(clouds)
inbox = box0(clouds[:, 0], clouds[:, 2])
total = sum(int(q.sum()) for q in stands)
print(len(clouds), 'clouds,', int(inbox.sum()), 'over the corridor (', shadedOut, 'refused for their shadow ),', total, 'puffs')
# Which stand over the skyline from the two towns.
for name, s in g.C['places'].items():
    eye = float(ground(s['x'], s['z'])[0]) + 2; n = []
    for x, h, z, k, size in clouds:
        far = np.hypot(x - s['x'], z - s['z']); t = np.linspace(.02, .98, 200)
        rise = lambda q, d: (q - d * d * 6.83e-8 - eye) / d
        if rise(h + 250 * size, far) > rise(ground(s['x'] + (x - s['x']) * t, s['z'] + (z - s['z']) * t), far * t).max() + .003 and far < 60000: n.append(round(float(np.degrees(np.arctan2(x - s['x'], s['z'] - z)) % 360)))
    print(f'  seen from the middle of {name} at bearings', sorted(n))
np.savez(g.raw('clouds.npz'), clouds=clouds, stands=np.concatenate(stands), **{f's{i}': s for i, s in enumerate(shapes)})

# --- The mist: over the river below Machu Picchu.
mp = g.C['places']['machu-picchu']
d = np.load(g.raw('dem.npz')); nb = d['nearBox']; N = d['near']
MS, MW = 20., 512                                                  # m a texel
u, v = np.meshgrid((np.arange(MW) + .5) * MS, (np.arange(MW) + .5) * MS)
ox, oz = mp['x'] - 5120 , mp['z'] - 5120
x, z = ox + u, oz + v
lon, lat = g.lonlat(x, z)
G = ni.map_coordinates(N, [(nb[3] - lat) / (nb[3] - nb[1]) * N.shape[0] - .5, (lon - nb[0]) / (nb[2] - nb[0]) * N.shape[1] - .5], order=1)
floor = ni.gaussian_filter(ni.minimum_filter(G, int(1300 / MS)), 500 / MS)
def fbm(cells, seed):
    r = np.random.default_rng(seed)
    out = 0
    for c, a in cells:
        out = out + a * ni.zoom(r.standard_normal((MW // c + 5,) * 2), c, order=3)[c:c + MW, c:c + MW]
    return out
swell = fbm(((9, 7), (5, 5), (3, 3)), 5)                             # m: the sheet's own billows
top = floor + P['mistTop'] * (1 + .22 * fbm(((48, 1), (22, .5)), 3)) + swell
dark = ni.gaussian_filter(shaded(x, z, G + 60).astype(float), 160 / MS)
patch = smooth(-.6, 1.3, fbm(((40, .75), (17, .6), (8, .45), (4, .3), (2, .16)), 11) + 2.4 * (dark - .55))
low = smooth(2350, 2200, floor)                                    # the river's gorge, not its side valleys
deep = np.clip(top - np.maximum(G + 8, floor + 20), 0, 400) * patch * low
rim = np.minimum.reduce([u, v, MW * MS - u, MW * MS - v]); deep *= smooth(0, 900, rim)
tz, tx = np.gradient(top + 2.2 * swell, MS)
slant = np.clip((SUN[1] - tx * SUN[0] - tz * SUN[2]) / np.sqrt(1 + tx * tx + tz * tz), 0, 1)
lit = ni.gaussian_filter(1 - shaded(x, z, top).astype(float), 1.2) * slant
im = np.stack([np.sqrt(np.clip(deep / 250, 0, 1)), lit, np.clip((top - 1500) / 1500, 0, 1)], -1)
Image.fromarray((im * 255).round().astype(np.uint8)).save(f'{g.OUT}/mist.avif', quality=80, subsampling='4:4:4', speed=2)
print('mist: %.1f km2 deeper than 20 m, deepest %.0f m, %.0f %% of it sunlit' % ((deep > 20).sum() * MS * MS / 1e6, deep.max(), 100 * lit[deep > 20].mean()))
# Its sheet: every third texel, where there is any.
STEP = 3
rows = np.arange(0, MW - STEP, STEP); fat = ni.maximum_filter(deep, 5) > .5
cells = np.array([[r // STEP, c // STEP] for r in rows for c in rows if fat[r:r + STEP + 1, c:c + STEP + 1].any()], np.uint8)
T = np.round((ni.gaussian_filter(top, 1.5)[::STEP, ::STEP] - 1500) * 10).astype('<u2')
print('sheet', len(cells) * 2, 'triangles')

b64 = lambda a: base64.b64encode(a.tobytes()).decode()
table = []
for s in shapes:
    q = np.zeros((len(s), 10), np.int16)
    q[:, :4] = np.round(s[:, :4] * 4); q[:, 4:6] = np.round(s[:, 4:6] * 4096); q[:, 6:9] = np.round(np.clip(s[:, 6:9], -2, 2) * 4096); q[:, 9] = np.round(s[:, 9] * 4096)
    table.append(b64(q.astype('<i2')))
c = np.round(clouds * np.array([.1, 1, .1, 1, 1000])).astype(int)
json.dump({'shapes': table, 'clouds': c.ravel().tolist(), 'stands': b64(np.packbits(np.concatenate(stands), bitorder='little')), 'tops': b64(T), 'cells': b64(cells)}, open(f'{g.OUT}/clouds.json', 'w'), separators=(',', ':'))
size = lambda name: os.path.getsize(f'{g.OUT}/{name}')
json.dump({'note': 'Written by tools/sky/clouds.py.', 'x': round(ox, 1), 'z': round(oz, 1), 'texel': MS, 'size': MW, 'step': STEP, 'rows': int(T.shape[0]), 'picture': size('mist.avif'), 'clouds': size('clouds.json')}, open(f'{g.OUT}/mist.json', 'w'))
print('clouds.json', size('clouds.json'), 'mist.avif', size('mist.avif'))

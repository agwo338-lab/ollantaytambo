"""The far land: what it looks like from the region at the moment the bakes light.

  python3 tools/sky/land.py [--png dir]

Needs numpy, scipy, rasterio and Pillow, and the files of tools/sky/fetch.py.
On the grid of tools/sky/grid.py, for every cell: the height; the reflectance
its land cover has on the corridor's own ground (the median by class and
height); snow and ice at their extent of 1520; the sun, with the shadows the
land throws; the bake's sky between the ridges; one bounce. The product is
the picture the viewer lays over the mesh of tools/sky/mesh.mjs, in the bakes'
units (reflectance times irradiance): src/sky/data/land.avif. Writes the
heights for the mesh to data/raw/sky/.
"""
import gzip, json, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ni
import grid as g

P = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import { FAR_LAND } from './src/shared/params/farLand.js';
import { values } from './src/shared/params/schema.js';
import { LIGHTING, createSky } from './tools/bake/lighting.mjs';
import { skyRadianceFrom } from './src/shared/sky.js';
import { sunDirection } from './tools/sky/sun.mjs';
const S = sunDirection(), sky = createSky(S), dome = [];
for (let a = 0; a < 12; a++) for (let e = 0; e < 9; e++) {
  const az = (a + 0.5) * Math.PI / 6, el = (e + 0.5) * Math.PI / 18;
  dome.push(skyRadianceFrom(sky.model, [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]));
}
console.log(JSON.stringify({ ...values(FAR_LAND), sun: LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity), bounceSky: LIGHTING.bounceSky, level: sky.horizontal, dome }));
"""]))
W, H, SUN = g.W, g.H, g.SUN
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
blur = lambda a, s: ni.gaussian_filter(a, (s, s, 0) if a.ndim == 3 else s, truncate=3)

# --- Heights, from the elevation model averaged to about the grid's spacing.
d = np.load(g.raw('dem.npz'))
def pyramid(a, n):
    out = [a]
    for _ in range(n):
        a = a[:a.shape[0] // 2 * 2, :a.shape[1] // 2 * 2]
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
        out.append(a)
    return out
def sampler(levels, box, top):
    """Values by longitude and latitude, between the levels whose cells are `size` m."""
    w, s, e, n = box
    base = (n - s) * 110574 / levels[0].shape[0]
    def at(lon, lat, size):
        k = np.clip(np.log2(np.maximum(size / base, 1)), 0, len(levels) - 1.001)
        out = np.zeros(lon.shape, np.float32)
        for i, a in enumerate(levels):
            wt = np.clip(1 - np.abs(k - i), 0, 1)
            m = wt > 0
            if m.any():
                out[m] += wt[m] * ni.map_coordinates(a, [(n - lat[m]) / (n - s) * a.shape[0] - .5, (lon[m] - w) / (e - w) * a.shape[1] - .5], order=1, mode='nearest')
        return out
    return at
near, far = sampler(pyramid(d['near'], 2), d['nearBox'], 2), sampler(pyramid(d['far'], 4), d['farBox'], 4)
nb = d['nearBox']
def height(x, z):
    lon, lat = g.lonlat(x, z)
    size = np.sqrt(np.multiply(*g.spacing(x, z)))
    inside = np.minimum.reduce([lon - nb[0], nb[2] - lon, lat - nb[1], nb[3] - lat]) > 0.02
    return np.where(inside, near(np.clip(lon, nb[0], nb[2]), np.clip(lat, nb[1], nb[3]), size), far(lon, lat, size))

u, v = np.meshgrid(np.arange(W), np.arange(H))
x, z = g.to_xz(u, v)
y = height(x, z)
sx, sz = g.spacing(x, z)
which, bx, bz, away = g.nearest(x, z)                # the nearest corridor's ground, and how far it is
print('heights', W, H, y.min(), y.max(), flush=True)

# --- Reflectance: the corridor's, by class and height.
co = np.load(g.raw('cover.npz'))
cb, cover = co['box'], co['cover']
def classes(x, z):
    lon, lat = g.lonlat(x, z)
    r, c = ((cb[3] - lat) / (cb[3] - cb[1]) * cover.shape[0]).astype(int), ((lon - cb[0]) / (cb[2] - cb[0]) * cover.shape[1]).astype(int)
    return cover[np.clip(r, 0, cover.shape[0] - 1), np.clip(c, 0, cover.shape[1] - 1)]
grounds = []
for region in g.BOXES:
    meta = json.load(open(f'baked/{region}/manifest.json'))['ground']
    s8 = np.asarray(Image.open(f"baked/{meta['albedo']}").convert('RGB')) / 255.
    own = np.where(s8 <= .04045, s8 / 12.92, ((s8 + .055) / 1.055) ** 2.4)
    cz, cx = np.meshgrid(meta['z0'] + np.arange(meta['height']) * meta['spacing'], meta['x0'] + np.arange(meta['width']) * meta['spacing'], indexing='ij')
    grounds.append((meta, own, height(cx, cz), classes(cx, cz)))
own, cy, cc = np.concatenate([q[1].reshape(-1, 3) for q in grounds]), np.concatenate([q[2].ravel() for q in grounds]), np.concatenate([q[3].ravel() for q in grounds])
STEPS = np.array([1800, 2400, 3000, 3600, 4200, 4800.])
KINDS = {'tree': (10, 95), 'shrub': (20,), 'grass': (30, 40, 50, 100, 90), 'bare': (60,)}
tab = {}
for k, ids in KINDS.items():
    m, rows = np.isin(cc, ids), []
    for h in STEPS:
        q = m & (np.abs(cy - h) < 300)
        rows.append(np.median(own[q], 0) if q.sum() > 300 else [np.nan] * 3)
    rows = np.array(rows, float)
    for i in range(3):
        ok = ~np.isnan(rows[:, i]); rows[:, i] = np.interp(STEPS, STEPS[ok], rows[ok, i])
    tab[k] = rows
    print(k, np.round(rows, 3).tolist())
# A cell's cover: shares of the classes at 5 x 5 points in it.
share = {k: np.zeros((H, W), np.float32) for k in [*KINDS, 'snow', 'water']}
for i in range(5):
    for j in range(5):
        c = classes(x + (i - 2) / 5 * sx, z + (j - 2) / 5 * sz)
        for k, ids in {**KINDS, 'snow': (70,), 'water': (80,)}.items():
            share[k] += np.isin(c, ids) / 25
albedo = np.zeros((H, W, 3), np.float32)
total = np.full((H, W), 1e-6, np.float32)
for k in KINDS:
    albedo += share[k][..., None] * np.stack([np.interp(y, STEPS, tab[k][:, i]) for i in range(3)], -1)
    total += share[k]
albedo += share['water'][..., None] * np.array([.03, .04, .045]); total += share['water']
rock = np.stack([np.interp(y, STEPS, tab['bare'][:, i]) for i in range(3)], -1)
albedo = np.where(total[..., None] > .1, albedo / total[..., None], rock)
rng = np.random.default_rng(7)
noise = sum(ni.zoom(rng.standard_normal((H // k + 3, W // k + 3)), k, order=3)[:H, :W] * a for k, a in ((3, .35), (9, .5), (31, .5)))
albedo *= np.exp(.12 * noise)[..., None]
# At the seam the colour starts from the corridor's own and goes over to the classes'.
edge = np.zeros((H, W, 3), np.float32)
for k, (meta, ground, *_) in enumerate(grounds):
    m, soft = which == k, blur(ground, 3)
    idx = [(bz[m] - meta['z0']) / meta['spacing'], (bx[m] - meta['x0']) / meta['spacing']]
    edge[m] = np.stack([ni.map_coordinates(soft[..., i], idx, order=1, mode='nearest') for i in range(3)], -1)

# --- Snow and ice. The margin of 2021 by slopes of like exposure, then lower.
gy, gx = np.gradient(y)
gx, gz = gx / sx, gy / sz
nrm = np.stack([-gx, np.ones_like(gx), -gz], -1)
nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
slope = np.degrees(np.arccos(nrm[..., 1]))
lon0, lat0 = d['farBox'][0], d['farBox'][3]
Y = d['far']; n = Y.shape[0] / (d['farBox'][3] - d['farBox'][1])
rr, cc_ = np.meshgrid(np.arange(Y.shape[0]), np.arange(Y.shape[1]), indexing='ij')
S = cover[np.clip(((cb[3] - lat0 + (rr + .5) / n) / (cb[3] - cb[1]) * cover.shape[0]).astype(int), 0, cover.shape[0] - 1), np.clip(((lon0 - cb[0] + (cc_ + .5) / n) / (cb[2] - cb[0]) * cover.shape[1]).astype(int), 0, cover.shape[1] - 1)] == 70
S &= Y > 4300                                         # salt and cloud below
S = ni.binary_opening(S)
cell = 111319 * np.cos(np.radians(13.3)) / n * 110574 / n / 1e6
for name, (w, e, s_, n_) in {'Vilcabamba': (-73.2, -72.4, -13.7, -12.9), 'Urubamba': (-72.45, -71.8, -13.35, -12.95), 'Vilcanota with Quelccaya': (-71.5, -70.5, -14.6, -13.5)}.items():
    m = S[int((lat0 - n_) * n):int((lat0 - s_) * n), int((w - lon0) * n):int((e - lon0) * n)]
    print(f'snow and ice in the cover map, {name}: {m.sum() * cell:.0f} km2')
north = np.gradient(Y)[0] > 0                         # falls towards the north: the sunnier side
rim = S & ~ni.binary_erosion(S)
margin = []
for side in (north, ~north):
    e = rim & side                                    # summed over 10 x 10 cells of 123 m: this goes wide
    cells = lambda a: np.add.reduceat(np.add.reduceat(a, np.arange(0, a.shape[0], 10), 0), np.arange(0, a.shape[1], 10), 1)
    many, sums = cells(e.astype(np.float64)), cells(np.where(e, Y, 0).astype(np.float64))
    est = np.full(many.shape, 5050.)
    for sigma in (40, 10, 6):                         # 49, 12 and 7 km
        w = ni.gaussian_filter(many, sigma, truncate=2.5, mode='constant'); h = ni.gaussian_filter(sums, sigma, truncate=2.5, mode='constant') / np.maximum(w, 1e-9)
        t = np.clip(w * sigma * sigma * 6.3 / 60, 0, 1); est = est * (1 - t) + h * t
    margin.append(est)
lon, lat = g.lonlat(x, z)
back = [((lat0 - lat) * n - .5) / 10 - .45, ((lon - lon0) * n - .5) / 10 - .45]
line = np.where(gz > 0, ni.map_coordinates(margin[0], back, order=1, mode='nearest'), ni.map_coordinates(margin[1], back, order=1, mode='nearest'))
# (z grows southwards: ground rising with z faces north.)
line = blur(line, 2)
hollow = np.clip(blur(y, 4) - y, -60, 60)             # ice lies deeper in hollows, spurs stand out of it
fall = P['snowlineFall'] * smooth(0, P['snowlineBlend'], away)
reach_ = smooth(-70, 70, y + 0.8 * hollow + 25 * noise - (line - fall)) * (fall > 1)
snow = np.maximum(share['snow'] * (y > 4300), reach_ * smooth(4200, 4400, y))
grown = snow.copy()
cellkm2 = sx * sz / 1e6
snow *= 1 - smooth(*P['steepRock'], slope)
print('snow and ice beyond the corridor: 2021 %.0f km2, drawn %.0f km2; the margin near Salkantay %.0f m, near Ausangate %.0f m' % (
    (share['snow'] * cellkm2)[away > 0].sum(), (grown * cellkm2)[away > 0].sum(), *[line[int(b), int(a)] for a, b in [g.to_uv(*g.frame(-72.56, -13.35)), g.to_uv(*g.frame(-71.23, -13.8))]]))
t = np.exp(-away / 2500)[..., None] * (1 - snow[..., None]) * (edge.max(-1, keepdims=True) < .35)
albedo = albedo * (1 - t) + edge * t
firn = smooth(20, 170, y - (line - fall))[..., None]
albedo = albedo * (1 - snow[..., None]) + (np.array(P['ice']) * (1 - firn) + np.array(P['snow']) * firn) * snow[..., None]

# --- Light. Shadows: towards the sun until nothing is high enough.
level, dome, tan = np.array(P['level']), np.array(P['dome']).reshape(12, 9, 3), SUN[1] / np.hypot(SUN[0], SUN[2])
hx, hz = SUN[0] / np.hypot(SUN[0], SUN[2]), SUN[2] / np.hypot(SUN[0], SUN[2])
size = np.sqrt(sx * sz)
def at(x, z):
    return ni.map_coordinates(y, g.to_uv(x, z)[::-1], order=1, mode='nearest')
lit = np.ones((H, W), np.float32)
s = 1.2 * size
while (s * tan < y.max() - y.min()).any():
    over = at(x + hx * s, z + hz * s) - (y + s * tan)
    lit = np.minimum(lit, smooth(0.12, -0.12, over / size))      # soft over a fraction of a cell
    s = s + np.maximum(size * .8, s * .06)
    if s.min() * tan > 5200: break
# The clouds beyond the corridor (tools/sky/clouds.py) shade it too: each puff a soft disc where its shadow falls.
if os.path.exists(g.raw('clouds.npz')):
    c = np.load(g.raw('clouds.npz')); depth, n0 = np.zeros((H, W), np.float32), 0
    for x0, y0, z0, k, m in c['clouds']:
        q = c[f's{int(k)}'] * np.array([m, m, m, m, 1, 1, 1, 1, 1, 1]); stands = c['stands'][n0:n0 + len(q)]; n0 += len(q)
        for px, py, pz, pr, *_, o in q[stands]:
            fx, fz = x0 + px, z0 + pz
            for _i in range(8):
                h = float(at(np.array([fx]), np.array([fz]))[0]); t = (y0 + py - h) / SUN[1]
                fx, fz = x0 + px - SUN[0] * t, z0 + pz - SUN[2] * t
            u0, v0 = (float(q) for q in g.to_uv(fx, fz)); cu, cv = g.spacing(fx, fz); r = pr * 1.2
            a, b = int(max(1, r / cu + 1)), int(max(1, r / cv + 1)); iu, iv = int(u0), int(v0)
            if not (a < iu < W - a - 1 and b < iv < H - b - 1): continue
            box = np.s_[iv - b:iv + b + 2, iu - a:iu + a + 2]
            along = (x[box] - fx) * hx + (z[box] - fz) * hz; across = (x[box] - fx) * -hz + (z[box] - fz) * hx
            depth[box] += 1.6 * o * np.exp(-1.5 * ((along * SUN[1]) ** 2 + across ** 2) / (r * r))
    lit *= np.where(away > 0, .12 + .88 * np.exp(-depth), 1)
ns = np.maximum(0, nrm @ SUN)
direct = (lit * ns)[..., None] * np.array(P['sun'])
print('sunlit share', lit.mean(), flush=True)
# Sky: twelve bearings, the horizon of each from the land round about.
sky, seen = np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32)
da, de = np.pi / 6, np.pi / 18
for a in range(12):
    az = (a + .5) * da
    ax, az_ = np.sin(az), -np.cos(az)
    rise = np.zeros((H, W), np.float32)
    for k in (1.5, 3, 6, 12, 25, 50):
        rise = np.maximum(rise, (at(x + ax * size * k, z + az_ * size * k) - y) / (size * k))
    top = np.arctan(rise)
    for e in range(9):
        el = (e + .5) * de
        w = np.clip((el - top) / de + .5, 0, 1) * np.maximum(0, nrm[..., 0] * ax * np.cos(el) + nrm[..., 1] * np.sin(el) + nrm[..., 2] * az_ * np.cos(el)) * np.cos(el) * da * de
        sky += w[..., None] * dome[a, e]
        seen += w / np.pi
round_ = blur(albedo * (direct + P['bounceSky'] * level), 4)
E = direct + sky + np.clip(1 - seen, 0, 1)[..., None] * round_
light = albedo * E
y.astype('<f4').tofile(g.raw('land.f32'))

# --- The picture: a root, so that the dark keeps its steps; the scale and power are the viewer's too (src/sky/farLand.js).
SCALE, POWER = 3.0, 2.2
q = (np.clip(light / SCALE, 0, 1) ** (1 / POWER) * 255).round().astype(np.uint8)
im = Image.fromarray(q)
os.makedirs(g.OUT, exist_ok=True)
im.save(f'{g.OUT}/land.avif', quality=62, speed=2)
print('land.avif', im.size, os.path.getsize(f'{g.OUT}/land.avif'), 'brightest', light.max((0, 1)))
# What stands on it, at half the size: red the share under trees (shrubs 0.4), green snow.
half = lambda a: (a[:H // 2 * 2:2, :W // 2 * 2:2] + a[1:H // 2 * 2:2, :W // 2 * 2:2] + a[:H // 2 * 2:2, 1:W // 2 * 2:2] + a[1:H // 2 * 2:2, 1:W // 2 * 2:2]) / 4
kind = np.stack([half(np.clip(share['tree'] + .4 * share['shrub'], 0, 1) * (1 - snow)), half(snow), half(snow)], -1)
Image.fromarray((kind * 255).round().astype(np.uint8)).save(f'{g.OUT}/cover.avif', quality=45, speed=2)
json.dump({'note': 'Written by tools/sky/land.py.', 'box': g.BOX, 's0': g.S0, 'k': g.K, 'step': g.STEP, 'outer': g.OUTER, 'width': W, 'height': H, 'scale': SCALE, 'power': POWER, 'skylight': np.round(P['level'], 4).tolist(), 'picture': os.path.getsize(f'{g.OUT}/land.avif'), 'cover': os.path.getsize(f'{g.OUT}/cover.avif')}, open(f'{g.OUT}/land.json', 'w'))
if '--png' in sys.argv:
    out = sys.argv[sys.argv.index('--png') + 1]
    im.save(f'{out}/land.png'); Image.fromarray((np.clip(albedo, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(f'{out}/albedo.png')

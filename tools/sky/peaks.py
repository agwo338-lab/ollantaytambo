"""Whether the skyline stands where it should.

  python3 tools/sky/peaks.py

Needs data/raw/sky/dem.npz (fetch.py) and what mesh.mjs writes there. From
the plazas of the two sites: the skyline of the drawn ground (the corridor's
grid and the far land's mesh, as the viewer lowers them by the Earth's
curvature) against that of the elevation model at 30 and 120 m, and the
bearing, distance and height over the level of the named summits, each found
in the elevation model near its published place, with whether it is seen.
"""
import json
import numpy as np
from scipy import ndimage as ni
import grid as g

DROP = (1 - .13) / 2 / 6371008.8
d = np.load(g.raw('dem.npz'))
def dem(x, z):
    lon, lat = g.lonlat(x, z)
    def read(a, b):
        return ni.map_coordinates(a, [(b[3] - lat) / (b[3] - b[1]) * a.shape[0] - .5, (lon - b[0]) / (b[2] - b[0]) * a.shape[1] - .5], order=1, mode='nearest')
    b = d['nearBox']
    return np.where((lon > b[0]) & (lon < b[2]) & (lat > b[1]) & (lat < b[3]), read(d['near'], b), read(d['far'], d['farBox']))
OWN = []
for region, b in g.BOXES.items():
    m = json.load(open(f'data/regions/{region}/terrain/heightmap.json'))
    OWN.append((b, m, np.fromfile(f'data/regions/{region}/terrain/heightmap.f32', '<f4').reshape(m['height'], m['width'])))
def corridor(x, z):
    out = np.full(np.shape(x), -9999.)
    for b, m, h in OWN:
        r, c = (z - b['z0']) / m['spacing'], (x - b['x0']) / m['spacing']
        out = np.where((r >= 0) & (c >= 0) & (r <= m['height'] - 1) & (c <= m['width'] - 1), ni.map_coordinates(h, [r, c], order=1, mode='nearest'), out)
    return out
V = np.fromfile(g.raw('land-mesh.f32'), '<f4').reshape(-1, 3); T = np.fromfile(g.raw('land-mesh.u32'), '<u4').reshape(-1, 3)
E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
t = np.linspace(0, 1, 9)[None, :, None]
P = (V[E[:, 0]][:, None] * (1 - t) + V[E[:, 1]][:, None] * t).reshape(-1, 3)
STEP = .25
AZ = np.radians(np.arange(0, 360, STEP) + STEP / 2)
D = 300 * 1.012 ** np.arange(0, 560); D = D[D < 245000]
# The summits' places (the high points of their massifs in the elevation model; the highest within 1.5 km is taken).
PEAKS = {'Salkantay': (-72.544, -13.334), 'Huayanay': (-72.3822, -13.3244), 'Veronica (Wakaywillque)': (-72.3278, -13.1644), 'Pumasillo': (-72.8211, -13.2456), 'Humantay': (-72.585, -13.36), 'Chicón': (-71.9889, -13.2133), 'Ausangate': (-71.231, -13.789), 'Padreyoc': (-72.7422, -13.3778)}
def skyline(at, x0, z0, eye):
    A, R = np.meshgrid(AZ, D, indexing='ij')
    rise = np.degrees(np.arctan((at(x0 + np.sin(A) * R, z0 - np.cos(A) * R) - R * R * DROP - eye) / R))
    k = rise.argmax(1)
    return rise.max(1), D[k]
for name, lon, lat in (('Machu Picchu, Main Plaza', -72.5453, -13.1629), ('Ollantaytambo, plaza', -72.2633, -13.2581)):
    x0, z0 = (float(v) for v in g.frame(lon, lat))
    eye = float(dem(np.array([x0]), np.array([z0]))[0]) + 1.7
    true, far = skyline(dem, x0, z0, eye)
    drawn, _ = skyline(corridor, x0, z0, eye)
    q = P - (x0, eye, z0); r = np.hypot(q[:, 0], q[:, 2])
    b = (np.degrees(np.arctan2(q[:, 0], -q[:, 2])) % 360 / STEP).astype(int) % len(AZ)
    np.maximum.at(drawn, b, np.degrees(np.arctan((q[:, 1] - r * r * DROP) / r)))
    e = drawn - true; beyond = [i for i in range(len(AZ)) if not g.on(x0 + np.sin(AZ[i]) * far[i], z0 - np.cos(AZ[i]) * far[i])]
    print(f'{name}: eye {eye:.0f} m; drawn skyline less the model\'s: mean {e.mean():+.2f}, spread {e.std():.2f}, worst {np.abs(e).max():.2f} degrees; {100 * len(beyond) / len(AZ):.0f} % of it is far land' + (f' (there {e[beyond].mean():+.2f}, spread {e[beyond].std():.2f})' if beyond else ''))
    for p, (lo, la) in PEAKS.items():
        cx, cz = g.frame(lo, la); u, v = np.meshgrid(np.arange(-1500, 1501, 30.), np.arange(-1500, 1501, 30.)); H = dem(cx + u, cz + v); i = np.unravel_index(H.argmax(), H.shape)
        px, pz, top = float(cx + u[i]), float(cz + v[i]), float(H.max()); R = np.hypot(px - x0, pz - z0); az = np.degrees(np.arctan2(px - x0, z0 - pz)) % 360
        up = np.degrees(np.arctan((top - R * R * DROP - eye) / R)); k = int(az / STEP) % len(AZ)
        sky, seen = max(true[k - 1], true[k], true[(k + 1) % len(AZ)]), ''
        print(f'  {p}: {top:.0f} m, bearing {az:.1f}, {R / 1000:.1f} km, {up:.1f} degrees up; the skyline there {true[k]:.1f} (drawn {drawn[k]:.1f}): {"seen" if up > true[k] - .3 else "hidden"}')

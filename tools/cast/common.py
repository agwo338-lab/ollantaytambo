"""Shared helpers for the CAST scan tools: the Machu Picchu scene frame, the
OpenStreetMap control, the elevation model and the meshes, normalised.

Scene frame (src/shared/config.js): x east, z south, y metres above sea level
(EGM2008); equirectangular about the site's origin. Here 2D work uses
(E, N) = (x, -z).
"""
import json, math, os
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SITE = os.path.join(ROOT, 'data', 'sites', 'machu-picchu')
RAW = os.environ.get('CAST_RAW') or os.path.join(ROOT, 'data', 'raw', 'cast')
if not os.path.isdir(os.path.join(RAW, 'npz')):
    # Worktrees share the main checkout's raw downloads.
    main = os.path.join(ROOT.split('/.claude/worktrees/')[0], 'data', 'raw', 'cast')
    if os.path.isdir(main):
        RAW = main

ORIGIN = (-13.16333, -72.54556)  # SITES['machu-picchu'].origin (lat, lon)
M_PER_DEG_LAT = 110574.0
M_PER_DEG_LON = 111320.0 * math.cos(math.radians(ORIGIN[0]))


def to_scene(lon, lat):
    """WGS84 -> scene (x, z)."""
    return (np.asarray(lon) - ORIGIN[1]) * M_PER_DEG_LON, -(np.asarray(lat) - ORIGIN[0]) * M_PER_DEG_LAT


def to_lonlat(x, z):
    return ORIGIN[1] + np.asarray(x) / M_PER_DEG_LON, ORIGIN[0] - np.asarray(z) / M_PER_DEG_LAT


def osm_ways():
    d = json.load(open(os.path.join(SITE, 'osm', 'llaqta.json')))
    out = []
    for w in d['ways']:
        c = np.array(w['coords'], dtype=float)
        x, z = to_scene(c[:, 1], c[:, 0])
        out.append({'id': w['id'], 'tags': w.get('tags', {}), 'en': np.stack([x, -z], 1)})
    return out


def features():
    """The llaqta's feature layers, each feature with its scene (E, N) points."""
    out = []
    for layer in ['llaqta-terraces', 'llaqta-buildings', 'llaqta-plazas']:
        d = json.load(open(os.path.join(SITE, 'features', layer + '.geojson')))
        for f in d['features']:
            g = f['geometry']
            c = np.array(g['coordinates'][0] if g['type'] == 'Polygon' else g['coordinates'], dtype=float)
            x, z = to_scene(c[:, 0], c[:, 1])
            p = f['properties']
            out.append({'layer': layer, 'id': p['id'], 'kind': p['kind'], 'label': p.get('label'),
                        'attributes': p.get('attributes', {}), 'type': g['type'], 'en': np.stack([x, -z], 1)})
    return out


class DEM:
    """The site's heightmap (Copernicus GLO-30, EGM2008), bilinear as the bake's HeightField reads it."""

    def __init__(self):
        m = json.load(open(os.path.join(SITE, 'terrain', 'heightmap.json')))
        self.n, self.s, self.x0, self.z0 = m['size'], m['spacing'], m['originX'], m['originZ']
        self.h = np.fromfile(os.path.join(SITE, 'terrain', 'heightmap.f32'), dtype='<f4').reshape(self.n, self.n)

    def at(self, x, z):
        fx = (np.asarray(x) - self.x0) / self.s
        fz = (np.asarray(z) - self.z0) / self.s
        c = np.floor(fx).astype(int); r = np.floor(fz).astype(int)
        u = fx - c; v = fz - r
        h = self.h
        return (h[r, c] * (1 - u) + h[r, c + 1] * u) * (1 - v) + (h[r + 1, c] * (1 - u) + h[r + 1, c + 1] * u) * v


# How each mesh is stored: unit (metres per stored unit) and which way is up.
# Up is +z for all but the Temple of the Condor, stored with z down (its tree
# hangs below the terrace in a side view); that one is turned half round its
# x axis, (x, y, z) -> (x, -y, -z), a rotation, not a mirror.
MESHES = {
    'Intiwatana': {'unit': 1.0, 'flip': False, 'year': 2009, 'what': 'Intihuatana hilltop (2009)'},
    'Main_Temple': {'unit': 1.0, 'flip': False, 'year': 2009, 'what': 'Principal Temple (2009)'},
    'Water_Room': {'unit': 1.0, 'flip': False, 'year': None, 'what': 'Water Mirrors Room'},
    'Knob_Room': {'unit': 1.0, 'flip': False, 'year': None, 'what': 'Knob Room'},
    'Temple_Sun': {'unit': 0.001, 'flip': False, 'year': 2009, 'what': 'Temple of the Sun (2009)'},
    'Temple_Condor': {'unit': 0.001, 'flip': True, 'year': None, 'what': 'Temple of the Condor'},
}


def load_mesh(name):
    """Vertices in metres, z up, in the mesh's own frame; faces; grey."""
    d = np.load(os.path.join(RAW, 'npz', name + '.npz'))
    m = MESHES[name]
    v = d['xyz'] * m['unit']
    if m['flip']:
        v = v * np.array([1.0, -1.0, -1.0])
    return v, d['faces'], d['grey']

"""Register the CAST meshes to the Machu Picchu scene frame.

Usage: python3 -I tools/cast/register.py  ->  tools/cast/registration.json (+ a report)

Each mesh is in its own scanner-local frame (metres or millimetres, not
levelled, not georeferenced). Per mesh:

1. Level. Two estimates of true up: (a) the normal of the largest level
   floors (RANSAC planes over the lowest surface per 0.2 m cell, kept when the
   two largest agree within 1.5 deg), (b) the tilt that best explains the
   up-component of the steep (wall) faces' normals, nz = sin(batter) - n_h . u_h,
   which holds for walls in all directions whichever way their normals point.
   (a) is used where the floors agree, else (b).
2. Plan fit. The levelled mesh's wall faces (|nz| < 0.4), seen from above,
   against the OpenStreetMap building outlines, retaining walls and walls near
   the structure's mapped position: a search over rotation (1 deg, then
   0.1 deg) and translation (FFT cross-correlation of the wall image with the
   blurred OSM line image), then a trimmed point-to-line refinement. Scale is
   held at 1 (the stored units are metres or millimetres).
3. Height. The levelled mesh's ground cells against the Copernicus model
   (30 m, EGM2008) round them: median offset. This only fixes the datum to a
   few metres; relative levels within a mesh do not depend on it.
"""
import json, math, os, sys
import numpy as np
from scipy import ndimage, signal

sys.path.insert(0, os.path.dirname(__file__))
from common import MESHES, DEM, ROOT, load_mesh, osm_ways, to_scene

OUT = os.path.join(os.path.dirname(__file__), 'registration.json')

# Where each structure is mapped (OSM, src/landmarks.js), scene (E, N).
def en(lon, lat):
    x, z = to_scene(lon, lat)
    return np.array([float(x), float(-z)])

ANCHOR = {
    'Intiwatana': en(-72.545557, -13.16306),  # Wikidata Q76737966 (OSM node 874540036 is 13.8 m west)
    'Main_Temple': en(-72.54541, -13.16356),  # OSM node 4621573692
    'Temple_Sun': en(-72.54475, -13.16408),   # OSM node 874540057
    'Temple_Condor': en(-72.54454, -13.16358),  # OSM node 874540061
    'Water_Room': en(-72.54455, -13.16331),    # OSM point "Espejos de Agua" (on way 844865415)
    'Knob_Room': en(-72.54468, -13.16326),     # Group of the Mortars, OSM way 844865413
}
# The OpenStreetMap ways each mesh is fitted to: the structure's own outline
# where OSM traces it (the anchor is then that outline's centroid), else the
# walls round it.
TARGETS = {
    'Main_Temple': [844865406, 1436032057],  # the U-shaped outline and the building=yes inside it
    'Temple_Sun': [1436032059],               # the Torreón's outline (building=yes)
    'Temple_Condor': [1436032058],            # the Condor's outline (building=yes, takes in the rock)
    'Water_Room': [844865415],                # the outline holding the "Espejos de Agua" point
    'Intiwatana': [1460878298, 1460878299, 1460878300, 1460878301, 1460878302, 1460878303, 942151345],  # the walls ringing the summit
}
# The rotation each mesh is given. The outline fit leaves two to four
# candidate rotations within a few per cent of each other (rooms are near
# rectangles, the OSM outlines are good to a few metres), so the choice among
# them is made here, on the reasons given, and the fit refined about it.
CHOICE = {
    'Temple_Sun': {'around': 26.5, 'confidence': 'high',
                   'reason': 'Clear best peak (score 600 against 528): the enclosure on the outline, the curved wall in its cut-off corner.'},
    'Main_Temple': {'around': 116.0, 'confidence': 'medium',
                    'reason': 'The two best peaks (294 and 112-120 deg) differ by a half turn; the open side of the three-walled temple faces the Sacred Plaza (south-east of it), which only the second gives.'},
    'Water_Room': {'around': 20.0, 'confidence': 'medium',
                   'reason': 'Half-turn ambiguity (20 and 202 deg, scores 356 and 353). The Knob Room mesh shares this mesh\'s frame (both in metres, 23 m apart, floors tilted alike); at 20 deg it falls among the Mortars group buildings (ways 844865417, 844865418) and its own best fit is 27 deg; at 202 deg it falls 14 m from any building.'},
    'Knob_Room': {'frame': 'Water_Room', 'confidence': 'medium-low',
                  'reason': 'Placed with the Water Mirrors Room\'s transform (a shared scanner frame, see Water_Room); which OSM outline it is, is not known.'},
    'Intiwatana': {'around': 181.6, 'confidence': 'medium',
                   'reason': 'All candidates lie along the ridge (the OSM walls round the summit are parallel); 181.6 deg correlates with the elevation model (r = 0.38 on 2 m cells) where the half turn does not (r = -0.07). Position along the ridge axis uncertain by a few metres.'},
    'Temple_Condor': {'around': 341.0, 'confidence': 'medium-low',
                      'reason': 'The OSM outline (way 1436032058) does not constrain the 44 x 47 m scan; of the outline fit peaks, 341 deg correlates best with the elevation model (r = 0.76; 326 deg 0.66; the others negative). Check: the scan\'s level lawn with its tree (533 m2; Astete gives the Plaza del Pisonay, named for its tree, as 35 x 17 m) then covers two thirds of the Pisonay outline. Plan position uncertain by about 5 m.'},
}
# How far (m) from its anchor each mesh's centre may land. The Knob Room's
# place in the Group of the Mortars is not known, so it searches wider.
SEARCH = {'Knob_Room': 22.0}
SEARCH_DEFAULT = 5.0


def face_normals(v, f):
    a = v[f[:, 1]] - v[f[:, 0]]; b = v[f[:, 2]] - v[f[:, 0]]
    n = np.cross(a, b); ar = np.linalg.norm(n, axis=1)
    return n / np.maximum(ar, 1e-12)[:, None], ar / 2


def rot_to(u):
    """Rotation taking unit vector u to +z."""
    u = u / np.linalg.norm(u); z = np.array([0, 0, 1.0])
    k = np.cross(u, z); s = np.linalg.norm(k); c = u @ z
    if s < 1e-12:
        return np.eye(3)
    k /= s; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


def lowest_per_cell(v, res):
    i = np.floor((v[:, 0] - v[:, 0].min()) / res).astype(np.int64); j = np.floor((v[:, 1] - v[:, 1].min()) / res).astype(np.int64)
    key = i * 1000003 + j; o = np.lexsort((v[:, 2], key)); k = key[o]
    return v[o][np.r_[True, k[1:] != k[:-1]]]


def floor_up(v, rng):
    p = lowest_per_cell(v, 0.2)
    rem = np.ones(len(p), bool); planes = []
    for _ in range(3):
        P = p[rem]; best = None
        for _ in range(4000):
            s = P[rng.choice(len(P), 3, replace=False)]
            n = np.cross(s[1] - s[0], s[2] - s[0]); L = np.linalg.norm(n)
            if L < 1e-9: continue
            n /= L
            if n[2] < 0: n = -n
            if n[2] < math.cos(math.radians(12)): continue
            c = (np.abs((P - s[0]) @ n) < 0.03).sum()
            if best is None or c > best[0]: best = (c, n, s[0])
        c, n, s0 = best
        sel = np.abs((P - s0) @ n) < 0.03
        Q = P[sel]; A = np.c_[Q[:, 0], Q[:, 1], np.ones(len(Q))]
        co = np.linalg.lstsq(A, Q[:, 2], rcond=None)[0]
        nn = np.array([-co[0], -co[1], 1.0]); nn /= np.linalg.norm(nn)
        planes.append({'area': float(sel.sum() * 0.04), 'n': nn, 'z': float(Q[:, 2].mean())})
        idx = np.where(rem)[0]; rem[idx[sel]] = False
    return planes


def wall_up(n, ar):
    steep = np.abs(n[:, 2]) < 0.35
    N = n[steep]; W = ar[steep]
    h = np.hypot(N[:, 0], N[:, 1]); hx, hy = N[:, 0] / h, N[:, 1] / h
    X = np.c_[np.ones(len(N)), hx, hy]
    w = W.copy()
    for _ in range(6):
        co = np.linalg.lstsq(X * np.sqrt(w)[:, None], N[:, 2] * np.sqrt(w), rcond=None)[0]
        r = N[:, 2] - X @ co; s = 1.4826 * np.median(np.abs(r)); w = W * (np.abs(r) < 2.5 * s)
    u = np.array([-co[1], -co[2], 1.0])
    return u / np.linalg.norm(u)


def angle(a, b):
    return math.degrees(math.acos(min(1, abs(a @ b) / np.linalg.norm(a) / np.linalg.norm(b))))


def osm_segments(anchor, radius=40, ids=None):
    segs = []
    for w in osm_ways():
        t = w['tags']
        if ids is not None:
            if w['id'] not in ids: continue
        elif not (t.get('building') in ('ruins', 'yes') or t.get('barrier') in ('retaining_wall', 'wall')):
            continue
        p = w['en']
        if np.min(np.linalg.norm(p - anchor, axis=1)) > radius:
            continue
        for a, b in zip(p[:-1], p[1:]):
            segs.append((a, b, w['id']))
    return segs


def anchor_of(name):
    """The target outline's centroid where the mesh is fitted to a building's outline, else ANCHOR."""
    ids = TARGETS.get(name)
    if not ids or name == 'Intiwatana':
        return ANCHOR[name]
    pts = [w['en'][:-1] for w in osm_ways() if w['id'] in ids]
    return np.vstack(pts).mean(0)


def raster_segments(segs, x0, y0, res, W, H):
    img = np.zeros((H, W), np.float32)
    for a, b, _ in segs:
        L = np.linalg.norm(b - a); n = max(2, int(L / (res / 2)))
        t = np.linspace(0, 1, n)[:, None]; q = a + (b - a) * t
        i = ((q[:, 0] - x0) / res).astype(int); j = ((y0 - q[:, 1]) / res).astype(int)
        ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
        img[j[ok], i[ok]] = 1
    return img


def seg_dist(P, segs):
    """Distance of each point to the nearest segment, and that segment's unit normal."""
    A = np.array([s[0] for s in segs]); B = np.array([s[1] for s in segs])
    D = B - A; L2 = np.maximum((D ** 2).sum(1), 1e-12)
    best = np.full(len(P), np.inf); nrm = np.zeros((len(P), 2)); foot = np.zeros((len(P), 2))
    for k in range(0, len(A), 256):
        a, d, l2 = A[k:k + 256], D[k:k + 256], L2[k:k + 256]
        t = np.clip(((P[:, None, :] - a[None]) * d[None]).sum(2) / l2[None], 0, 1)
        q = a[None] + t[..., None] * d[None]
        dist = np.linalg.norm(P[:, None, :] - q, axis=2)
        m = dist.argmin(1); dm = dist[np.arange(len(P)), m]
        upd = dm < best
        best[upd] = dm[upd]
        dd = d[m[upd]]; nn = np.c_[-dd[:, 1], dd[:, 0]]; nrm[upd] = nn / np.linalg.norm(nn, axis=1)[:, None]
        foot[upd] = q[np.arange(len(P)), m][upd]
    return best, nrm, foot


def fit_plan(wpts, w, segs, anchor, search, res=0.25, mirror=False, step=1.0, around=None):
    """Rotation + translation of the levelled wall points (E, N) onto the OSM segments."""
    c0 = np.average(wpts, axis=0, weights=w)
    P0 = wpts - c0
    if mirror: P0 = P0 * np.array([-1, 1])
    R = np.max(np.linalg.norm(P0, axis=1)) + search + 4
    x0, y0 = anchor[0] - R, anchor[1] + R
    W = H = int(2 * R / res) + 1
    osm = raster_segments(segs, x0, y0, res, W, H)
    osm = ndimage.gaussian_filter(osm, 1.0 / res)
    osm = osm / (osm.max() + 1e-9)
    r = int(np.max(np.linalg.norm(P0, axis=1)) / res) + 2
    best = []
    thetas = np.arange(0, 360, step) if around is None else np.arange(around - 10, around + 10.01, 0.5)
    for th in thetas:
        c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
        Q = P0 @ np.array([[c, s], [-s, c]])
        img = np.zeros((2 * r + 1, 2 * r + 1), np.float32)
        i = np.clip((Q[:, 0] / res).astype(int) + r, 0, 2 * r); j = np.clip((-Q[:, 1] / res).astype(int) + r, 0, 2 * r)
        np.add.at(img, (j, i), w)
        cc = signal.fftconvolve(osm, img[::-1, ::-1], mode='same')
        # mesh centre at pixel (jj, ii): restrict to SEARCH of the anchor
        ci = int((anchor[0] - x0) / res); cj = int((y0 - anchor[1]) / res); m = int(search / res)
        win = cc[cj - m:cj + m + 1, ci - m:ci + m + 1]
        k = np.unravel_index(np.argmax(win), win.shape)
        best.append((float(win[k]), th, x0 + (ci - m + k[1]) * res, y0 - (cj - m + k[0]) * res))
    best.sort(reverse=True)
    top = best[0]
    peaks = []
    for b in best:
        if all(min(abs(b[1] - q[1]), 360 - abs(b[1] - q[1])) > 20 for q in peaks): peaks.append(b)
        if len(peaks) == 4: break
    # second-best peak more than 20 deg away (ambiguity)
    other = next((b for b in best if min(abs(b[1] - top[1]), 360 - abs(b[1] - top[1])) > 20), None)
    th, tx, ty = top[1], top[2], top[3]
    # refine: trimmed point-to-line (2D ICP with rotation)
    sub = np.random.default_rng(0).choice(len(P0), min(len(P0), 6000), replace=False, p=w / w.sum())
    S = P0[sub]
    for it in range(30):
        c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
        Rm = np.array([[c, s], [-s, c]])
        Q = S @ Rm + np.array([tx, ty])
        d, nrm, foot = seg_dist(Q, segs)
        trim = d < (1.5 if it > 5 else 3.0)
        # linearised point-to-line: unknowns dth (rad), dx, dy
        q = Q[trim]; nn = nrm[trim]; f = foot[trim]
        rel = q - np.array([tx, ty])
        J = np.c_[nn[:, 0] * (-rel[:, 1]) + nn[:, 1] * rel[:, 0], nn[:, 0], nn[:, 1]]
        e = ((f - q) * nn).sum(1)
        dth, dx, dy = np.linalg.lstsq(J, e, rcond=None)[0]
        th += math.degrees(dth); tx += dx; ty += dy
        if abs(dx) + abs(dy) < 1e-3 and abs(dth) < 1e-5: break
    c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
    Q = P0 @ np.array([[c, s], [-s, c]]) + np.array([tx, ty])
    d, _, _ = seg_dist(Q[sub], segs)
    return {'theta': th % 360, 't': [tx, ty], 'c0': c0.tolist(), 'mirror': mirror, 'score': top[0],
            'second': other[0] if other else None, 'second_theta': other[1] if other else None,
            'peaks': [[round(q[0], 1), q[1]] for q in peaks],
            'dist_median': float(np.median(d)), 'dist_p75': float(np.percentile(d, 75)), 'within1m': float((d < 1).mean()),
            'within2m': float((d < 2).mean())}


def structure_cells(p, res=0.25):
    """Plan positions of the cells that hold structure: wall bodies (the highest
    surface over 0.8 m above the lowest) and ground steps (the lowest surface
    falling over 0.4 m across 0.75 m). Weight 1 each."""
    i = np.floor((p[:, 0] - p[:, 0].min()) / res).astype(np.int64); j = np.floor((p[:, 1] - p[:, 1].min()) / res).astype(np.int64)
    W, H = i.max() + 1, j.max() + 1
    lo = np.full((H, W), np.inf); hi = np.full((H, W), -np.inf)
    np.minimum.at(lo, (j, i), p[:, 2]); np.maximum.at(hi, (j, i), p[:, 2])
    has = np.isfinite(lo)
    lof = np.where(has, lo, np.nan)
    mn = ndimage.minimum_filter(np.where(has, lo, np.inf), size=3); mx = ndimage.maximum_filter(np.where(has, lo, -np.inf), size=3)
    edge = has & ((hi - lo > 0.8) | ((mx - mn > 0.4) & np.isfinite(mx - mn)))
    jj, ii = np.nonzero(edge)
    pts = np.c_[p[:, 0].min() + (ii + 0.5) * res, p[:, 1].min() + (jj + 0.5) * res]
    return pts, np.ones(len(pts))


def apply(reg, v):
    """Mesh-native vertices (metres, z up, as load_mesh gives) -> scene (x, y, z)."""
    L = np.array(reg['level'])
    p = v @ L.T
    P = p[:, :2] - np.array(reg['plan']['c0'])
    if reg['plan']['mirror']: P = P * np.array([-1, 1])
    th = math.radians(reg['plan']['theta']); c, s = math.cos(th), math.sin(th)
    Q = P @ np.array([[c, s], [-s, c]]) + np.array(reg['plan']['t'])
    return np.c_[Q[:, 0], p[:, 2] + reg['dz'], -Q[:, 1]]


def main():
    rng = np.random.default_rng(7)
    dem = DEM()
    only = sys.argv[1:]
    out = json.load(open(OUT)) if only and os.path.exists(OUT) else {}
    for name, meta in sorted(MESHES.items(), key=lambda kv: 'frame' in CHOICE.get(kv[0], {})):
        if only and name not in only: continue
        if 'frame' in CHOICE.get(name, {}):
            ref = out[CHOICE[name]['frame']]
            out[name] = {**meta, 'level': ref['level'], 'plan': ref['plan'], 'dz': ref['dz'], 'choice': CHOICE[name],
                         'check': {'shares_frame_with': CHOICE[name]['frame']}}
            print(f"{name}: placed with {CHOICE[name]['frame']}'s transform")
            continue
        v, f, _ = load_mesh(name)
        n, ar = face_normals(v, f)
        planes = floor_up(v, rng)
        uw = wall_up(n, ar)
        uf = planes[0]['n']
        agree = angle(planes[0]['n'], planes[1]['n']) < 1.5 and planes[1]['area'] > 0.25 * planes[0]['area']
        if agree:
            uf = planes[0]['n'] * planes[0]['area'] + planes[1]['n'] * planes[1]['area']; uf /= np.linalg.norm(uf)
        use = 'floors' if agree else 'walls'
        up = uf if agree else uw
        L = rot_to(up)
        p = v @ L.T
        wpts, w = structure_cells(p)
        search = SEARCH.get(name, SEARCH_DEFAULT)
        radius = float(np.max(np.linalg.norm(wpts - wpts.mean(0), axis=1))) + search + 3
        anchor = anchor_of(name)
        segs = osm_segments(anchor, radius, TARGETS.get(name))
        fits = [fit_plan(wpts, w, segs, anchor, search, mirror=m) for m in (False, True)]
        plan = fits[0]  # a proper rotation: the mirror's score is kept as a check only
        ch = CHOICE.get(name, {})
        if 'around' in ch:
            peaks = plan['peaks']
            plan = fit_plan(wpts, w, segs, anchor, search, around=ch['around'])
            plan['peaks'] = peaks
        reg = {'level': L.tolist(), 'plan': plan, 'dz': 0.0}
        # height: ground cells (lowest per 1 m cell) against the DEM
        s = apply(reg, v)
        g = lowest_per_cell(np.c_[s[:, 0], -s[:, 2], s[:, 1]], 1.0)
        dz = float(np.median(dem.at(g[:, 0], -g[:, 1]) - g[:, 2]))
        reg['dz'] = dz
        reg['check'] = {
            'up_from': use, 'tilt_applied_deg': angle(up, np.array([0, 0, 1.0])),
            'floor_tilt_deg': angle(planes[0]['n'], np.array([0, 0, 1.0])), 'floor2_tilt_deg': angle(planes[1]['n'], np.array([0, 0, 1.0])),
            'wall_tilt_deg': angle(uw, np.array([0, 0, 1.0])), 'floor_vs_wall_deg': angle(uf, uw),
            'mirror_score': fits[1]['score'] / fits[0]['score'],
        }
        out[name] = {**meta, **reg, 'choice': ch}
        c = reg['check']
        print(f"{name}: level by {use} (tilt {c['tilt_applied_deg']:.2f} deg; floors {c['floor_tilt_deg']:.2f}/{c['floor2_tilt_deg']:.2f}, walls {c['wall_tilt_deg']:.2f}, floor-wall {c['floor_vs_wall_deg']:.2f}); "
              f"plan theta {plan['theta']:.1f} mirror {plan['mirror']} score {plan['score']:.0f} (2nd {plan['second'] or 0:.0f} at {plan['second_theta']}), "
              f"peaks {plan['peaks']}, wall-to-OSM median {plan['dist_median']:.2f} m p75 {plan['dist_p75']:.2f}, <1 m {plan['within1m']:.0%}, <2 m {plan['within2m']:.0%}; dz {dz:.2f}")
    json.dump(out, open(OUT, 'w'), indent=1)


if __name__ == '__main__':
    main()

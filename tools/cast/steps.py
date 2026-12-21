"""Terrace edges where the terraces stand too close for the whole-site pass
(measure_cloud.py, find_structures: edges more than 2.5 m from any
OpenStreetMap line, chained along one axis per patch of the 0.5 m grid): on
the Intihuatana hill and its flanks, and on the eastern flank below the
plateau's edge, the risers are 1.5-3 m apart and OpenStreetMap traces one in
two or three of them, and the 0.5 m grids hold the summit's edges only in
pieces. Ids (cast-step-N, cast-foot-N) run on across the regions.

Usage:
  CAST_CLOUD=<dir> python3 -I tools/cast/steps.py <scratch>
  -> data/sites/machu-picchu/levels/cast-steps.geojson
     (tools/cast/structures.mjs takes it on into llaqta-cast.geojson)

CAST_CLOUD is the directory read_cloud.py writes; the points in the regions'
box are moved into the scene frame (registration-2005.json) and kept in
<scratch>/steps-points.f32 (scene E, N, U float32), which later runs reuse
(CAST_CLOUD is then not needed).

Method, from the registered 2005 cloud:
- Surface: a 0.25 m grid of the lowest dense surface (measure_cloud.py's
  lowest_highest), less vegetation (cells over 2 m above the median of the
  3.5 m round them), as the whole-site grids.
- Heads of risers: cells over 0.8 m above the ground 1-1.5 m ahead and
  within 0.3 m of the ground 0.75 m behind, along the downhill direction of
  the surface smoothed over 1 m; each placed half a cell downhill.
- Lines: an oriented Hough transform (2 degree, 0.25 m bins; each head votes
  only for directions within 10 degrees of its own), strongest bin first:
  the heads within 0.3 m of the line facing its way within 20 degrees, cut
  where they leave a gap over 1.5 m, refitted by least squares; runs of 3 m
  or more with heads over at least half their length are kept and their
  heads removed, until no bin holds a run. Of two lines closer than 0.8 m,
  within 10 degrees and overlapping over half the shorter, the one with
  fewer heads is dropped (one edge drawn twice).
- Levels: the surface 0.4-1 m behind the line (the tread it holds) and
  0.6-1.2 m before it (the tread below), medians at 0.25 m stations; kept
  where the upper stands at least 0.5 m above the lower. Terraces have their
  lower side on the right, as in cast-structures.geojson.
- Feet of slopes: cells with the ground over 0.8 m higher 1-1.5 m behind
  (uphill) and within 0.3 m 0.75 m ahead, none of them within 1 m of a
  riser's head (an ordinary riser's foot lies under its head), are drawn
  into lines the same way; levels 0.2-0.6 m behind and 0.2-0.8 m before.
  They are the edges where a tread meets a slope the scan shows as such (the
  Intihuatana's east face above the Main Plaza's west terraces): written as
  terraces with ids cast-foot-N, which the build reads as having the
  hillside above them, so it closes no tread behind them.
- Stairs (STAIRS): axes read off the surface by eye where a band a few
  metres wide falls evenly between the treads (evidence inferred); width (the
  band within 0.3 m of the axis's level) and steps (measure_cloud.py's
  stair_steps on the raw points within 0.5 m of each leg) measured.
"""
import json, math, os, sys, warnings
import numpy as np
from scipy import ndimage

sys.path.insert(0, os.path.dirname(__file__))
import cloud
from common import SITE, to_lonlat
from measure_cloud import lowest_highest, stair_steps

DIR = os.path.join(SITE, 'levels')
# Scene (x, z) polygons the pass runs in: the Intihuatana hill with its
# flanks down to the Main Plaza's west terraces, the Sacred Plaza's north side
# and the western terraces inside the llaqta's outline.
REGIONS = {
    'Intihuatana hill and western flank': [(-57, -62), (2, -62), (18, -22), (20, 8), (4, 14), (-57, 16)],
    # Below the eastern plateau's edge, where the scan measures treads about
    # 2 m apart under the tall walls (log 2026-12-17, MP160, MP166).
    'Eastern flank': [(126, -55), (168, -55), (168, 32), (126, 32)],
}
# Stairs, their axes (scene x, z, in the cloud's own frame) read off the 0.25 m
# surface (where the ground falls evenly along a band a few metres wide between
# the treads on either side); width and profile are measured along them.
# - The flight from the Intihuatana's summit platform south (2,460 m at its
#   head, an even fall of about 0.5 m per metre along x 4-8 to z -2, a step,
#   then on to the stair the whole-site pass found, cast-stair-1, towards the
#   Sacred Plaza): the stair Reinhard (2020, p. 292) calls the most carefully
#   built of the site.
STAIRS = {
    'Stair from the Sacred Plaza to the Intihuatana': [(6.0, -7.8), (6.0, -2.0), (7.4, 3.0), (8.7, 5.6)],
}
RES = 0.25
DROP, AHEAD, BEHIND, FLAT, SMOOTH = 0.8, 1.0, 0.75, 0.3, 1.0
BAND, TURN, VOTE = 0.3, 20.0, 10.0
MIN_LEN, GAP, FILL = 3.0, 1.5, 0.5
TWIN = (0.8, 10.0, 0.5)
UPPER = 0.5
FOOT = 1.0


def box_of(polys, pad=3.0):
    xs = [p[0] for q in polys for p in q]; zs = [p[1] for q in polys for p in q]
    return [min(xs) - pad, max(xs) + pad, min(zs) - pad, max(zs) + pad]


def points(scratch, box):
    """Scene (E, N, U) points of the 2005 cloud in the box [x0, x1, z0, z1], cached."""
    path, meta = os.path.join(scratch, 'steps-points.f32'), os.path.join(scratch, 'steps-points.json')
    if os.path.exists(path) and os.path.exists(meta) and json.load(open(meta))['box'] == box:
        return np.fromfile(path, dtype='<f4').reshape(-1, 3)
    xyz, _ = cloud.load()
    M = cloud.matrix(cloud.load_reg())
    x0, x1, z0, z1 = box
    with open(path, 'wb') as f:
        for _, a in cloud.chunks(xyz, M):
            ok = (a[:, 0] >= x0) & (a[:, 0] < x1) & (-a[:, 1] >= z0) & (-a[:, 1] < z1)
            f.write(a[ok].astype('<f4').tobytes())
    json.dump({'box': box}, open(meta, 'w'))
    return np.fromfile(path, dtype='<f4').reshape(-1, 3)


def surface(P, box):
    """The lowest dense surface on a RES grid over the box (rows north to south), vegetation left out."""
    x0, x1, z0, z1 = box
    W, H = int(math.ceil((x1 - x0) / RES)), int(math.ceil((z1 - z0) / RES))
    i = np.floor((P[:, 0] - x0) / RES).astype(np.int64); j = np.floor((-P[:, 1] - z0) / RES).astype(np.int64)
    ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
    c, g, _, _ = lowest_highest(j[ok] * W + i[ok], P[ok, 2])
    G = np.full(W * H, np.nan); G[c] = g; G = G.reshape(H, W)
    med = nanmedian_box(G, int(round(1.75 / RES)))
    G[np.isfinite(G) & (G - med > 2.0)] = np.nan
    return {'x0': x0, 'z0': z0, 'res': RES}, G


def nanmedian_box(A, k):
    """Median over (2k+1)^2 cells ignoring NaN, blockwise."""
    H, W = A.shape; out = np.full((H, W), np.nan)
    P = np.pad(A, k, constant_values=np.nan)
    for r0 in range(0, H, 40):
        r1 = min(H, r0 + 40)
        st = np.stack([P[r0 + dj:r1 + dj, di:di + W] for dj in range(2 * k + 1) for di in range(2 * k + 1)], 0)
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            out[r0:r1] = np.nanmedian(st, 0)
    return out


def inside(poly, x, z):
    x = np.asarray(x); z = np.asarray(z); res = np.zeros(x.shape, bool)
    for (ax, az), (bx, bz) in zip(poly, poly[1:] + poly[:1]):
        res ^= ((az > z) != (bz > z)) & (x < (bx - ax) * (z - az) / ((bz - az) or 1e-12) + ax)
    return res


def sampler(meta, S):
    H, W = S.shape; x0, z0, r = meta['x0'], meta['z0'], meta['res']
    def at(x, z):
        i = np.floor((np.asarray(x) - x0) / r).astype(int); j = np.floor((np.asarray(z) - z0) / r).astype(int)
        ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
        v = np.full(np.shape(i), np.nan); v[ok] = S[j[ok], i[ok]]
        return v
    return at


def edge_points(meta, S, poly):
    """Heads of risers: flat behind, a drop ahead along the downhill direction."""
    x0, z0, r = meta['x0'], meta['z0'], meta['res']
    hole = np.isnan(S)
    idx = ndimage.distance_transform_edt(hole, return_distances=False, return_indices=True)
    F = ndimage.gaussian_filter(S[tuple(idx)], SMOOTH / r)
    gz, gx = np.gradient(F, r)
    g = np.hypot(gx, gz) + 1e-9
    jj, ii = np.nonzero(~hole)
    xc, zc = x0 + (ii + 0.5) * r, z0 + (jj + 0.5) * r
    dx, dz = -gx[jj, ii] / g[jj, ii], -gz[jj, ii] / g[jj, ii]
    at = sampler(meta, S)
    s0 = S[jj, ii]
    behind = at(xc - dx * BEHIND, zc - dz * BEHIND)
    ahead = np.fmin(at(xc + dx * AHEAD, zc + dz * AHEAD), at(xc + dx * AHEAD * 1.5, zc + dz * AHEAD * 1.5))
    head = (s0 - ahead > DROP) & (np.abs(behind - s0) < FLAT)
    x = xc[head] + dx[head] * r / 2; z = zc[head] + dz[head] * r / 2
    ok = inside(poly, x, z)
    heads = np.c_[x[ok], z[ok]], np.c_[dx[head], dz[head]][ok]
    # Feet of slopes: the mirror image (a rise behind, flat ahead), less those
    # within FOOT of a head (the foot of an ordinary riser, under its head).
    up = np.fmax(at(xc - dx * AHEAD, zc - dz * AHEAD), at(xc - dx * AHEAD * 1.5, zc - dz * AHEAD * 1.5))
    fwd = at(xc + dx * BEHIND, zc + dz * BEHIND)
    foot = (up - s0 > DROP) & (np.abs(fwd - s0) < FLAT)
    x = xc[foot] - dx[foot] * r / 2; z = zc[foot] - dz[foot] * r / 2
    ok = inside(poly, x, z)
    fp, fn = np.c_[x[ok], z[ok]], np.c_[dx[foot], dz[foot]][ok]
    if len(heads[0]) and len(fp):
        from scipy.spatial import cKDTree
        near = cKDTree(heads[0]).query(fp, distance_upper_bound=FOOT)[0]
        fp, fn = fp[~np.isfinite(near)], fn[~np.isfinite(near)]
    return heads, (fp, fn)


def hough_lines(P0, N):
    """Straight runs of heads facing one way (see the module's notes)."""
    C = P0.mean(0); P = P0 - C
    alive = np.ones(len(P), bool)
    ang = np.arctan2(N[:, 1], N[:, 0])
    TB = math.radians(2.0); RB = 0.25
    nt = int(round(2 * math.pi / TB)); span = int(round(math.radians(VOTE) / TB))
    rmax = np.linalg.norm(P, axis=1).max() + 1; nr = int(2 * rmax / RB) + 2
    need = MIN_LEN * FILL / RES
    lines, dead = [], set()
    while alive.sum() >= need:
        idx = np.nonzero(alive)[0]
        acc = np.zeros((nt, nr), np.int32)
        t0 = np.round(ang[idx] / TB).astype(int)
        for o in range(-span, span + 1):
            t = (t0 + o) % nt; th = t * TB
            rho = P[idx, 0] * np.cos(th) + P[idx, 1] * np.sin(th)
            np.add.at(acc, (t, np.round((rho + rmax) / RB).astype(int)), 1)
        for b in dead: acc[b] = 0
        b = np.unravel_index(np.argmax(acc), acc.shape)
        if acc[b] < need: break
        th = b[0] * TB; n = np.array([math.cos(th), math.sin(th)]); rho = b[1] * RB - rmax
        run = None
        for _ in range(3):  # gather, cut into runs, refit
            d = P[idx] @ n - rho
            face = (N[idx] @ n) > math.cos(math.radians(TURN))
            sel = idx[(np.abs(d) < BAND) & face]
            if len(sel) < 2: break
            u = np.array([-n[1], n[0]]); s = P[sel] @ u; o = np.argsort(s); s = s[o]; sel = sel[o]
            cuts = np.nonzero(np.diff(s) > GAP)[0] + 1
            a, e = max(zip(np.r_[0, cuts], np.r_[cuts, len(s)]), key=lambda q: s[q[1] - 1] - s[q[0]])
            pts = P[sel[a:e]]
            if len(pts) < 2: break
            c = pts.mean(0); _, _, vt = np.linalg.svd(pts - c)
            nn = np.array([-vt[0][1], vt[0][0]])
            if nn @ n < 0: nn = -nn
            n, rho = nn, float(c @ nn)
            run = sel[a:e]
        ok = False
        if run is not None and len(run) >= 2:
            u = np.array([-n[1], n[0]]); s = np.sort(P[run] @ u); L = s[-1] - s[0]
            cover = len(np.unique(np.floor(s / RES))) * RES / max(L, 1e-6)
            if L >= MIN_LEN and cover >= FILL:
                foot = rho * n
                lines.append({'a': C + foot + u * s[0], 'b': C + foot + u * s[-1], 'n': n, 'points': len(run), 'cover': round(float(cover), 2)})
                alive[run] = False; ok = True
        if not ok: dead.add(b)
    lines.sort(key=lambda l: -l['points'])
    kept = []
    for l in lines:
        if not any(twin(l, k) for k in kept): kept.append(l)
    return kept


def twin(p, q):
    up, uq = p['b'] - p['a'], q['b'] - q['a']
    Lp, Lq = np.linalg.norm(up), np.linalg.norm(uq)
    if abs(up @ uq) / (Lp * Lq) < math.cos(math.radians(TWIN[1])): return False
    u = uq / Lq; nq = np.array([-u[1], u[0]])
    if max(abs((p['a'] - q['a']) @ nq), abs((p['b'] - q['a']) @ nq)) > TWIN[0]: return False
    s = sorted([(p['a'] - q['a']) @ u, (p['b'] - q['a']) @ u])
    return min(s[1], Lq) - max(s[0], 0) > TWIN[2] * min(Lp, Lq)


def stair(P, at, axis):
    """Width (the band either side of the axis within 0.3 m of its level, median over 0.5 m stations), top,
    bottom and steps (measure_cloud.stair_steps on the raw points of each leg) of a stair along its axis."""
    widths, legs = [], []
    for (ax, az), (bx, bz) in zip(axis, axis[1:]):
        a, b = np.array([ax, az]), np.array([bx, bz]); L = np.linalg.norm(b - a); u = (b - a) / L; n = np.array([-u[1], u[0]])
        for t in np.arange(0.25, L, 0.5):
            q = a + u * t; y0 = at(q[0], q[1])
            if not np.isfinite(y0): continue
            ext = []
            for sg in (1, -1):
                o = 0.0
                while o < 4:
                    r = q + n * sg * (o + RES); y = at(r[0], r[1])
                    if np.isfinite(y) and abs(y - y0) > 0.3: break
                    o += RES
                ext.append(o)
            widths.append(sum(ext))
        st = stair_steps(P[:, [0, 1, 2]] * [1, -1, 1], [np.array([ax, -az]), np.array([bx, -bz])], half=0.5)
        legs.append(st or {})
    ys = [at(x, z) for x, z in (axis[0], axis[-1])]
    return {'width': round(float(np.median(widths)), 1), 'top': float(ys[0]), 'bottom': float(ys[1]), 'legs': legs,
            'length': round(float(sum(np.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(axis, axis[1:]))), 1)}


def side(at, a, b, n, d0, d1):
    """Median of the surface between d0 and d1 m along n off the line."""
    L = np.linalg.norm(b - a); u = (b - a) / L
    s, d = np.meshgrid(np.arange(0.125, L, RES), np.arange(d0, d1 + 1e-6, RES))
    q = a + u * s.ravel()[:, None] + n * d.ravel()[:, None]
    v = at(q[:, 0], q[:, 1]); v = v[np.isfinite(v)]
    return float(np.median(v)) if len(v) >= 6 else np.nan


def main():
    scratch = sys.argv[1]
    os.makedirs(scratch, exist_ok=True)
    box = box_of(REGIONS.values())
    P = points(scratch, box)
    meta, S = surface(P, box)
    at = sampler(meta, S)
    feats = []
    # Ids run on across the regions (cast-step-N, cast-foot-N are unique in the layer).
    kept = feet = 0
    for name, poly in REGIONS.items():
        (H, N), (FP, FN) = edge_points(meta, S, poly)
        lines = [(L, False) for L in hough_lines(H, N)] + [(L, True) for L in hough_lines(FP, FN)]
        k0, f0 = kept, feet
        for L, isfoot in lines:
            a, b, n = L['a'], L['b'], L['n']
            # A foot's upper side is the slope: read just above its foot.
            up, lo = (side(at, a, b, n, -0.6, -0.2), side(at, a, b, n, 0.2, 0.8)) if isfoot else (side(at, a, b, n, -1.0, -0.4), side(at, a, b, n, 0.6, 1.2))
            if not (np.isfinite(up) and np.isfinite(lo) and up - lo >= UPPER): continue
            # Lower side on the right: with x east and z south, the right of
            # travel along u (in x, z) is (-u.z, u.x).
            u = b - a
            if np.array([-u[1], u[0]]) @ n < 0: a, b = b, a
            lon, lat = to_lonlat(np.array([a[0], b[0]]), np.array([a[1], b[1]]))
            ref = f'CAST 2005 registered cloud (tDAR doi:10.6067/XCV8H70GPJ, MP2005_GR.txt), traced from its 0.25 m lowest surface (tools/cast/steps.py) near x {(a[0] + b[0]) / 2:.0f}, z {(a[1] + b[1]) / 2:.0f}'
            coords = [[round(float(p), 7), round(float(q), 7)] for p, q in zip(lon, lat)]
            if isfoot:
                feet += 1
                feats.append({'type': 'Feature', 'geometry': {'type': 'LineString', 'coordinates': coords},
                              'properties': {'id': f'cast-foot-{feet}', 'kind': 'terrace', 'label': 'Foot of a slope above a terrace, from the laser scan', 'article': 'machu-picchu',
                                             'source': 'cast2005', 'ref': ref, 'evidence': 'measured', 'confidence': 'high', 'region': name, 'heads': L['points'], 'cover': L['cover'],
                                             'attributes': {'riser': {'value': round(up - lo, 2), 'status': 'measured', 'source': 'cast2005',
                                                                      'note': f'ground 0.2-0.6 m behind and 0.2-0.8 m before: {up:.2f} above, {lo:.2f} below (m a.s.l., datum from the elevation model); the ground rises more than 0.8 m within 1.5 m behind the line and no riser head lies within 1 m of it: a slope, not a tread'}}}})
                continue
            kept += 1
            feats.append({'type': 'Feature', 'geometry': {'type': 'LineString', 'coordinates': coords},
                          'properties': {'id': f'cast-step-{kept}', 'kind': 'terrace', 'label': 'Retaining wall or platform edge, from the laser scan', 'article': 'machu-picchu',
                                         'source': 'cast2005', 'ref': ref,
                                         'evidence': 'measured', 'confidence': 'high', 'region': name, 'heads': L['points'], 'cover': L['cover'],
                                         'attributes': {'riser': {'value': round(up - lo, 2), 'status': 'measured', 'source': 'cast2005',
                                                                  'note': f'ground 0.4-1 m behind and 0.6-1.2 m before: {up:.2f} above, {lo:.2f} below (m a.s.l., datum from the elevation model)'}}}})
        print(f'{name}: {len(H)} heads, {len(FP)} feet, {len(lines)} lines, {kept - k0} edges and {feet - f0} feet kept')
    for k, (name, axis) in enumerate(STAIRS.items()):
        st = stair(P, at, axis)
        lon, lat = to_lonlat(np.array([p[0] for p in axis]), np.array([p[1] for p in axis]))
        found = [g for g in st['legs'] if g.get('steps')]
        steps = f"; on the raw points along its legs {', '.join(str(g['steps']) for g in found)} steps found, risers {', '.join(str(g['riser_median']) for g in found)} m" if found else '; steps not resolved'
        feats.append({'type': 'Feature', 'geometry': {'type': 'LineString', 'coordinates': [[round(float(p), 7), round(float(q), 7)] for p, q in zip(lon, lat)]},
                      'properties': {'id': f'cast-stair-hill-{k + 1}', 'kind': 'path', 'label': name, 'article': 'machu-picchu', 'source': 'cast2005',
                                     'ref': 'CAST 2005 registered cloud (tDAR doi:10.6067/XCV8H70GPJ, MP2005_GR.txt): axis read off its 0.25 m lowest surface (tools/cast/steps.py, STAIRS), width and profile measured along it; Reinhard 2020, p. 292',
                                     'evidence': 'inferred', 'confidence': 'high', 'region': list(REGIONS)[0],
                                     'note': f"top {st['top']:.2f}, bottom {st['bottom']:.2f} m a.s.l., {st['length']} m along its axis{steps}",
                                     'attributes': {'surface': 'steps', 'width': {'value': st['width'], 'status': 'measured', 'source': 'cast2005', 'note': 'band either side of the axis within 0.3 m of its level, median over 0.5 m stations of the 0.25 m surface'}}}})
        print(f"{name}: width {st['width']} m, {st['top']:.2f} to {st['bottom']:.2f} m over {st['length']} m{steps}")
    doc = {'type': 'FeatureCollection',
           'layer': {'title': 'Terrace edges on the Intihuatana hill and its flanks from the CAST 2005 cloud', 'source': 'cast2005',
                     'ref': 'CAST Machu Picchu 2005 registered cloud (tDAR doi:10.6067/XCV8H70GPJ), registered to OpenStreetMap (tools/cast/registration-2005.json)',
                     'method': ' '.join(__doc__.split('Method, from the registered 2005 cloud:')[1].split()),
                     'georeference': {'transform': 'none', 'note': "The cloud's own positions, as cast-structures.geojson."},
                     'notes': 'Taken on by tools/cast/structures.mjs into ../features/llaqta-cast.geojson. Data: Instituto Nacional de Cultura, Center for Advanced Spatial Technologies (University of Arkansas) and Cotsen Institute of Archaeology (UCLA), CC BY-NC 3.0.'},
           'features': feats}
    json.dump(doc, open(os.path.join(DIR, 'cast-steps.geojson'), 'w'), indent=1, allow_nan=False)
    print(f'cast-steps: {len(feats)} lines and stairs')


if __name__ == '__main__':
    main()

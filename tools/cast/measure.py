"""Measure the built levels of the Machu Picchu llaqta from the registered CAST meshes.

Usage: python3 -I tools/cast/measure.py [scratch-dir]

Reads tools/cast/registration.json (register.py) and the meshes
(data/raw/cast/npz, read_obj.py); writes into data/sites/machu-picchu/levels/:

  cast-ground.png   16-bit grey: the built surface (floors, treads, plazas,
                    stair treads, ground), cm above `base` in cast-levels.json, 0 = no data
  cast-top.png      16-bit grey: the highest surface per cell (wall tops), same coding
  cast-mask.png     8-bit: 0 no data, 1 ground, 2 edge (a wall foot or step in
                    the cell: the ground value is its lowest dense surface),
                    3 wall top (no ground seen: inside a wall's body), 4 vegetation
  cast-levels.json  grid header, the registration, per-feature levels
  cast-structures.geojson  retaining walls and platform edges the meshes show
                    that OpenStreetMap does not trace

and review images into the scratch directory.
"""
import json, math, os, sys
import numpy as np
from scipy import ndimage
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from common import MESHES, DEM, SITE, load_mesh, features, osm_ways, to_lonlat
from register import apply

HERE = os.path.dirname(__file__)
OUT = os.path.join(SITE, 'levels')
RES = 0.5
BASE = 2380.0  # m: PNG value 0 is reserved for no data; value v (cm) means BASE + v / 100


def sample_mesh(v, f, density=0.01):
    """Points on the triangles, about one per `density` m^2, plus the vertices."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1)
    n = np.minimum(np.ceil(area / density).astype(int), 50)
    idx = np.repeat(np.arange(len(f)), n)
    rng = np.random.default_rng(3)
    r1, r2 = rng.random(len(idx)), rng.random(len(idx))
    s = np.sqrt(r1)
    p = (1 - s)[:, None] * a[idx] + (s * (1 - r2))[:, None] * b[idx] + (s * r2)[:, None] * c[idx]
    return np.vstack([v, p])


def lowest_dense(cell, z, nmin=6, frac=0.05, band=0.10):
    """Per cell: the lowest z with at least max(nmin, frac*n) samples within `band` above it."""
    o = np.lexsort((z, cell)); c, zz = cell[o], z[o]
    starts = np.r_[0, np.nonzero(c[1:] != c[:-1])[0] + 1]; ends = np.r_[starts[1:], len(c)]
    out_c, out_z, out_top, out_n = [], [], [], []
    for s0, e0 in zip(starts, ends):
        zc = zz[s0:e0]; n = len(zc)
        need = max(nmin, int(frac * n))
        if n < need: continue
        hi = np.searchsorted(zc, zc + band, side='right') - np.arange(n)
        k = np.argmax(hi >= need)
        if hi[k] < need: continue
        out_c.append(c[s0]); out_z.append(np.median(zc[k:k + hi[k]])); out_n.append(n)
        # top: the highest dense surface (ignore a few stray points)
        lo = np.arange(n) - np.searchsorted(zc, zc - band, side='left') + 1
        kk = n - 1 - np.argmax((lo >= need)[::-1])
        out_top.append(zc[kk])
    return np.array(out_c), np.array(out_z), np.array(out_top), np.array(out_n)


def main():
    scratch = sys.argv[1] if len(sys.argv) > 1 else '/tmp/cast-review'
    os.makedirs(scratch, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    reg = json.load(open(os.path.join(HERE, 'registration.json')))
    pts, src = [], []
    for k, name in enumerate(MESHES):
        v, f, _ = load_mesh(name)
        p = apply(reg[name], sample_mesh(v, f))
        pts.append(p); src.append(np.full(len(p), k, np.uint8))
    P = np.vstack(pts); S = np.concatenate(src)
    x0 = math.floor(P[:, 0].min() / RES) * RES - RES; x1 = math.ceil(P[:, 0].max() / RES) * RES + RES
    z0 = math.floor(P[:, 2].min() / RES) * RES - RES; z1 = math.ceil(P[:, 2].max() / RES) * RES + RES
    W = int(round((x1 - x0) / RES)); H = int(round((z1 - z0) / RES))
    ci = ((P[:, 0] - x0) / RES).astype(int); cj = ((P[:, 2] - z0) / RES).astype(int)
    cell = cj * W + ci
    c, g, t, n = lowest_dense(cell, P[:, 1])
    G = np.full(H * W, np.nan); T = np.full(H * W, np.nan); G[c] = g; T[c] = t
    G = G.reshape(H, W); T = T.reshape(H, W)
    mask = np.zeros((H, W), np.uint8); mask[~np.isnan(G)] = 1
    mask[(T - G > 0.5)] = 2
    # Wall tops: higher than the ground on both sides at 1-1.5 m, no ground of their own.
    Gf = np.where(np.isnan(G), np.inf, G)
    top = np.zeros((H, W), bool)
    for dj, di in [(0, 2), (2, 0), (2, 2), (2, -2), (0, 3), (3, 0)]:
        a = np.roll(np.roll(Gf, dj, 0), di, 1); b = np.roll(np.roll(Gf, -dj, 0), -di, 1)
        top |= (G - a > 0.6) & (G - b > 0.6)
    top &= ~np.isnan(G)
    mask[top] = 3
    # Vegetation and overhangs: a blob standing over 2 m above the median of
    # the 3.5 m round it (a terrace edge stands at most half its riser above it).
    Gm = np.where(np.isnan(G), np.nan, G)
    med = ndimage.generic_filter(Gm, np.nanmedian, size=7, mode='constant', cval=np.nan)
    veg = (G - med > 2.0) & ~top
    mask[veg & ~np.isnan(G)] = 4
    ground = np.where(np.isin(mask, (1, 2)), G, np.nan)
    print(f'grid {W}x{H} at {RES} m, x {x0}..{x1}, z {z0}..{z1}; cells with data {np.isfinite(G).sum()}, ground {np.isfinite(ground).sum()} ({np.isfinite(ground).sum() * RES * RES:.0f} m2), wall tops {top.sum()}, vegetation {veg.sum()}')
    np.savez(os.path.join(scratch, 'grid.npz'), G=G, T=T, mask=mask, ground=ground, x0=x0, z0=z0, res=RES)

    def png16(a, path):
        v = np.where(np.isfinite(a), np.clip(np.round((a - BASE) * 100), 1, 65535), 0).astype(np.uint16)
        Image.fromarray(v).save(path, optimize=True)
    png16(ground, os.path.join(OUT, 'cast-ground.png'))
    png16(np.where(mask > 0, T, np.nan), os.path.join(OUT, 'cast-top.png'))
    Image.fromarray(mask).save(os.path.join(OUT, 'cast-mask.png'), optimize=True)
    return dict(x0=x0, z0=z0, W=W, H=H, ground=ground, top=np.where(mask > 0, T, np.nan), mask=mask, P=P, S=S, reg=reg)




# --- Stage 2: per-feature levels, the model comparison, review images ---------

def model_grid(model_dir):
    from levels import Grid
    m = json.load(open(os.path.join(model_dir, 'model-levels.json')))
    lev = np.fromfile(os.path.join(model_dir, 'model-levels.f32'), dtype='<f4').reshape(m['H'], m['W']).astype(float)
    kind = np.fromfile(os.path.join(model_dir, 'model-kind.u8'), dtype=np.uint8).reshape(m['H'], m['W'])
    return Grid(lev, m['x0'], m['z0'], m['step'], centred=True), kind, m


def mesh_of(en, P, S):
    """The meshes whose points fall inside or on the feature."""
    from matplotlib.path import Path
    names = list(MESHES)
    E, N = P[:, 0], -P[:, 2]
    box = (E > en[:, 0].min() - 1) & (E < en[:, 0].max() + 1) & (N > en[:, 1].min() - 1) & (N < en[:, 1].max() + 1)
    return sorted({names[k] for k in np.unique(S[box])})


def stage2(g, scratch, model_dir):
    from levels import Grid, area_level, wall_profile, stair_profile, stats
    reg = g['reg']
    ground = Grid(g['ground'], g['x0'], g['z0'], RES)
    top = Grid(g['top'], g['x0'], g['z0'], RES)
    model, mkind, mmeta = model_grid(model_dir)
    floors = mmeta['floors']
    feats = features()
    out = []
    for f in feats:
        en = f['en']; key = f"{f['layer']}:{f['id']}"
        # skip features wholly outside the scanned grid
        x, z = en[:, 0], -en[:, 1]
        if x.max() < g['x0'] or x.min() > g['x0'] + g['W'] * RES or z.max() < g['z0'] or z.min() > g['z0'] + g['H'] * RES:
            continue
        rec = {'key': key, 'kind': f['kind'], 'label': f['label']}
        if f['kind'] in ('claim', 'platform'):
            shrink = 0.6 if f['kind'] == 'claim' else 0.0
            s, cov = area_level(f, ground, shrink)
            if not s or cov < 0.1: continue
            ms, _ = area_level(f, model, shrink)
            rec.update({'measured': s, 'coverage': round(cov, 2), 'model': ms})
            if f['kind'] == 'claim':
                fl = floors.get(key)
                rec['model_floor'] = round(fl['y'], 2) if fl else None
                t, _ = area_level(f, top, 0.0)
                if t: rec['wall_top_max'] = round(t['p90'], 2)
        elif f['kind'] == 'terrace':
            w = wall_profile(f, ground, top)
            if not w or w['measured'] < 3 or w['coverage'] < 0.2: continue
            m = wall_profile(f, model)
            rec.update({'measured': w, 'model': m})
        elif f['kind'] == 'path':
            st = stair_profile(f, g['P'])
            if not st or st.get('coverage', 0) < 0.3: continue
            m = wall_profile  # unused
            p = f['en']
            mt = model.at(p[[0, -1], 0], -p[[0, -1], 1])
            rec.update({'measured': st, 'model': {'start': round(float(mt[0]), 2), 'end': round(float(mt[1]), 2)}})
        else:
            continue
        rec['meshes'] = mesh_of(en, g['P'], g['S'])
        rec['confidence'] = min((reg[m]['choice'].get('confidence', 'low') for m in rec['meshes']), key=['low', 'medium-low', 'medium', 'high'].index) if rec['meshes'] else None
        out.append(rec)
    return out


def review(g, recs, scratch, model_dir):
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    from levels import Grid
    model, _, _ = model_grid(model_dir)
    x0, z0, W, H = g['x0'], g['z0'], g['W'], g['H']
    ext = [x0, x0 + W * RES, -(z0 + H * RES), -z0]
    ways = osm_ways()
    def outlines(ax):
        for w in ways:
            t = w['tags']
            if t.get('building') in ('ruins', 'yes'): ax.plot(w['en'][:, 0], w['en'][:, 1], 'k-', lw=0.6)
            elif t.get('barrier') in ('retaining_wall', 'wall'): ax.plot(w['en'][:, 0], w['en'][:, 1], color='0.3', lw=0.6, ls='--')
            elif t.get('highway') == 'steps': ax.plot(w['en'][:, 0], w['en'][:, 1], 'm-', lw=0.8)
    G = g['ground']
    # hillshade + height
    gz = np.where(np.isfinite(G), G, np.nanmin(G))
    dy, dx = np.gradient(gz, RES)
    shade = np.clip(0.6 + 0.4 * (-dx - dy) / np.sqrt(1 + dx ** 2 + dy ** 2), 0, 1)
    Xg, Ng = np.meshgrid(x0 + (np.arange(W) + 0.5) * RES, -(z0 + (np.arange(H) + 0.5) * RES))
    for name, sub in [('cast-ground-overview.png', None)] + [(f'cast-ground-{m}.png', m) for m in MESHES]:
        fig, ax = plt.subplots(figsize=(10, 10))
        cm = plt.get_cmap('turbo')
        if sub:
            Pm = g['P'][g['S'] == list(MESHES).index(sub)]
            e, n = Pm[:, 0], -Pm[:, 2]
            sel = (Xg >= e.min()) & (Xg <= e.max()) & (Ng >= n.min()) & (Ng <= n.max()) & np.isfinite(G)
            lo, hi = np.percentile(G[sel], 1), np.percentile(G[sel], 99)
        else:
            lo, hi = np.nanpercentile(G, 1), np.nanpercentile(G, 99)
        norm = (G - lo) / (hi - lo)
        rgb = cm(np.clip(norm, 0, 1))[..., :3] * shade[..., None]
        rgba = np.dstack([rgb, np.isfinite(G).astype(float)])
        ax.imshow(rgba, extent=ext, origin='upper', interpolation='nearest')
        outlines(ax)
        if sub:
            P = g['P'][g['S'] == list(MESHES).index(sub)]
            e, n = P[:, 0], -P[:, 2]
            ax.set_xlim(e.min() - 6, e.max() + 6); ax.set_ylim(n.min() - 6, n.max() + 6)
            ax.set_title(f'{sub}: ground {lo:.1f}-{hi:.1f} m (turbo), OSM outlines black, walls dashed, stairs magenta')
        else:
            ax.set_xlim(ext[0] - 10, ext[1] + 10); ax.set_ylim(ext[2] - 10, ext[3] + 10)
            ax.set_title('CAST 2009 meshes, registered: built surface (hillshaded, colour by height), OSM outlines')
        ax.set_aspect('equal'); ax.set_xlabel('scene x (m east)'); ax.set_ylabel('scene -z (m north)')
        fig.savefig(os.path.join(scratch, name), dpi=90, bbox_inches='tight'); plt.close(fig)
    # coverage mask over the whole llaqta
    fig, ax = plt.subplots(figsize=(10, 12))
    outlines(ax)
    colours = np.array([[1, 1, 1, 0], [0.1, 0.6, 0.1, 1], [0.9, 0.6, 0.1, 1], [0.7, 0.1, 0.1, 1], [0.2, 0.3, 0.9, 1]])
    ax.imshow(colours[g['mask']], extent=ext, origin='upper', interpolation='nearest')
    ax.set_xlim(-200, 260); ax.set_ylim(-330, 150); ax.set_aspect('equal')
    ax.set_title('Coverage: green ground, orange edge, red wall top, blue vegetation; OSM outlines')
    fig.savefig(os.path.join(scratch, 'cast-coverage.png'), dpi=80, bbox_inches='tight'); plt.close(fig)
    # measured minus model
    Xc = x0 + (np.arange(W) + 0.5) * RES; Zc = z0 + (np.arange(H) + 0.5) * RES
    XX, ZZ = np.meshgrid(Xc, Zc)
    M = model.at(XX, ZZ)
    D = G - M
    for name, sub in [('cast-minus-model.png', None)] + [(f'cast-minus-model-{m}.png', m) for m in MESHES]:
        fig, ax = plt.subplots(figsize=(10, 10))
        im = ax.imshow(np.where(np.isin(g['mask'], (1, 2)), D, np.nan), extent=ext, origin='upper', cmap='RdBu_r', vmin=-4, vmax=4, interpolation='nearest')
        outlines(ax); plt.colorbar(im, ax=ax, shrink=0.7, label='measured - model (m)')
        if sub:
            P = g['P'][g['S'] == list(MESHES).index(sub)]
            e, n = P[:, 0], -P[:, 2]
            ax.set_xlim(e.min() - 6, e.max() + 6); ax.set_ylim(n.min() - 6, n.max() + 6)
        else:
            ax.set_xlim(ext[0] - 10, ext[1] + 10); ax.set_ylim(ext[2] - 10, ext[3] + 10)
        ax.set_aspect('equal'); ax.set_title(f'Measured ground minus current model{": " + sub if sub else ""} (datum per mesh from the DEM)')
        fig.savefig(os.path.join(scratch, name), dpi=90, bbox_inches='tight'); plt.close(fig)
    return D


def structures(g, min_drop=0.8, clear=2.5, min_len=3.0):
    """Steps in the measured ground (retaining walls, platform edges) and wall
    tops that no OpenStreetMap wall, outline or stair lies within `clear` m of:
    as traced lines in the feature layers' format (terrace: lower side on the
    right; wall: centreline)."""
    from register import seg_dist
    G, mask = g['ground'], g['mask']
    H, W = G.shape
    x0, z0 = g['x0'], g['z0']
    Xc = x0 + (np.arange(W) + 0.5) * RES; Zc = z0 + (np.arange(H) + 0.5) * RES
    XX, ZZ = np.meshgrid(Xc, Zc)
    segs = []
    for w in osm_ways():
        t = w['tags']
        if t.get('building') in ('ruins', 'yes') or t.get('barrier') in ('retaining_wall', 'wall') or t.get('highway') == 'steps':
            p = w['en']
            segs += [(a, b, w['id']) for a, b in zip(p[:-1], p[1:])]
    Gf = np.where(np.isfinite(G), G, -np.inf)
    edge = np.zeros_like(mask, bool)
    for dj, di in [(0, 2), (2, 0), (0, -2), (-2, 0)]:
        nb = np.roll(np.roll(Gf, dj, 0), di, 1)
        edge |= np.isfinite(G) & np.isfinite(nb) & (G - nb > min_drop)
    walls = mask == 3
    out = []
    for cls, m in (('terrace', edge), ('wall', walls)):
        cand = np.argwhere(m)
        if not len(cand): continue
        P = np.c_[XX[m], -ZZ[m]]
        d, _, _ = seg_dist(P, segs)
        keep = np.zeros_like(m); keep[m] = d > clear
        lab, n = ndimage.label(keep, structure=np.ones((3, 3)))
        for k in range(1, n + 1):
            jj, ii = np.nonzero(lab == k)
            pts = np.c_[Xc[ii], -Zc[jj]]
            if len(pts) < min_len / RES: continue
            c = pts.mean(0); u, sv, vt = np.linalg.svd(pts - c)
            t = (pts - c) @ vt[0]
            if np.ptp(t) < min_len: continue
            # order along the axis, average across it in 1 m bins, simplify
            bins = np.floor((t - t.min()) / 1.0).astype(int)
            line = np.array([pts[bins == b].mean(0) for b in np.unique(bins)])
            line = douglas_peucker(line, 0.4)
            # orient: the lower ground on the right (terrace); measure the drop
            mid = line[len(line) // 2 - 1: len(line) // 2 + 1].mean(0) if len(line) > 1 else line[0]
            dvec = line[-1] - line[0]; dvec /= np.linalg.norm(dvec)
            left = np.array([-dvec[1], dvec[0]])
            def side(sg):
                q = line + sg * 1.5 * left
                h = np.array([G[int((-y - z0) / RES), int((x - x0) / RES)] if 0 <= int((-y - z0) / RES) < H and 0 <= int((x - x0) / RES) < W else np.nan for x, y in q])
                return np.nanmedian(h) if np.isfinite(h).any() else np.nan
            hl, hr = side(1), side(-1)
            if cls == 'terrace' and np.isfinite(hl) and np.isfinite(hr) and hl < hr:
                line = line[::-1]; hl, hr = hr, hl
            out.append({'kind': cls, 'line': line, 'cells': int(len(pts)), 'upper': hl, 'lower': hr,
                        'top': float(np.nanmedian(G[jj, ii])) if cls == 'wall' else None})
    return out


def douglas_peucker(p, tol):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; d = b - a; L = np.linalg.norm(d)
    q = p - a
    dist = np.abs(d[0] * q[:, 1] - d[1] * q[:, 0]) / L if L > 0 else np.linalg.norm(q, axis=1)
    k = int(np.argmax(dist))
    if dist[k] > tol:
        return np.vstack([douglas_peucker(p[:k + 1], tol)[:-1], douglas_peucker(p[k:], tol)])
    return np.array([a, b])


def write_structures(found, reg, path):
    feats = []
    for n, f in enumerate(found):
        lon, lat = to_lonlat(f['line'][:, 0], -f['line'][:, 1])
        E, N = f['line'].mean(0)
        x, z = float(E), float(-N)
        mesh = min(MESHES, key=lambda m: 0 if (reg[m]['plan']['t'][0] - x) ** 2 + (reg[m]['plan']['t'][1] - N) ** 2 < 900 else 1)
        props = {'id': f"cast-{f['kind']}-{n + 1}", 'kind': f['kind'], 'label': 'Retaining wall or platform edge, from the laser scan' if f['kind'] == 'terrace' else 'Wall, from the laser scan',
                 'article': 'machu-picchu', 'source': 'cast2009', 'ref': f"CAST 2009 scan, traced from the registered mesh (tools/cast/measure.py) near x {x:.0f}, z {z:.0f}",
                 'evidence': 'measured', 'attributes': {}}
        if f['kind'] == 'terrace' and np.isfinite(f['upper']) and np.isfinite(f['lower']):
            props['attributes']['riser'] = {'value': round(float(f['upper'] - f['lower']), 2), 'status': 'measured', 'source': 'cast2009',
                                            'note': f"ground 1.5 m either side: {f['upper']:.2f} above, {f['lower']:.2f} below (datum from the elevation model)"}
        feats.append({'type': 'Feature', 'geometry': {'type': 'LineString', 'coordinates': [[round(float(a), 7), round(float(b), 7)] for a, b in zip(lon, lat)]}, 'properties': props})
    doc = {'type': 'FeatureCollection',
           'layer': {'title': 'Retaining walls, platform edges and walls the CAST scans show that OpenStreetMap does not trace', 'source': 'cast2009',
                     'ref': 'CAST Machu Picchu meshes (2009; tools/cast), registered to OpenStreetMap outlines (data/sites/machu-picchu/levels/cast-levels.json, meshes)',
                     'method': 'Steps of over 0.8 m across 1 m in the measured ground, and wall tops with no ground seen, more than 2.5 m from any OpenStreetMap wall, outline or stair; chained, averaged across in 1 m bins and simplified to 0.4 m. Terraces have their lower side on the right.',
                     'georeference': {'transform': 'none', 'note': 'Positions carry the meshes\' registration (0.3-0.7 m to the OSM outlines they were fitted to, plus OSM\'s own 3-5 m).'},
                     'notes': 'Not read by the bake yet: for the level-network stage. Data: Instituto Nacional de Cultura, Center for Advanced Spatial Technologies (University of Arkansas) and Cotsen Institute of Archaeology (UCLA), CC BY-NC 3.0.'},
           'features': feats}
    json.dump(doc, open(path, 'w'), indent=1)


def run():
    scratch = sys.argv[1] if len(sys.argv) > 1 else '/tmp/cast-review'
    model_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(scratch, 'model')
    g = main()
    recs = stage2(g, scratch, model_dir) if os.path.exists(os.path.join(model_dir, 'model-levels.json')) else []
    if recs:
        review(g, recs, scratch, model_dir)
    reg = g['reg']
    found = structures(g)
    write_structures(found, reg, os.path.join(OUT, 'cast-structures.geojson'))
    print(f"{sum(f['kind'] == 'terrace' for f in found)} steps and {sum(f['kind'] == 'wall' for f in found)} walls not in OSM -> cast-structures.geojson")
    meshes = {}
    for k, name in enumerate(MESHES):
        r = reg[name]; Pm = g['P'][g['S'] == k]
        meshes[name] = {
            'what': r['what'], 'year': r['year'], 'points': int((g['S'] == k).sum()),
            'transform': {'level': np.round(r['level'], 6).tolist(), 'centre': np.round(r['plan']['c0'], 3).tolist(),
                          'theta_deg': round(r['plan']['theta'], 2), 'to': np.round(r['plan']['t'], 3).tolist(), 'dz': round(r['dz'], 2),
                          'note': 'scene (E, N) = Rot(theta) . (level . v)[xy] - centre) + to, with Rot(theta) = [[cos, -sin], [sin, cos]] applied as row vector . [[c, s], [-s, c]]; y = (level . v)[z] + dz; v = the OBJ vertex in metres, z up (tools/cast/common.py MESHES, register.py apply)'},
            'plan_fit': {k2: (round(v, 2) if isinstance(v, float) else v) for k2, v in r['plan'].items() if k2 in ('dist_median', 'dist_p75', 'within1m', 'within2m', 'peaks')},
            'levelling': r.get('check', {}), 'choice': r['choice'],
            'extent': {'x': [round(float(Pm[:, 0].min()), 1), round(float(Pm[:, 0].max()), 1)], 'z': [round(float(Pm[:, 2].min()), 1), round(float(Pm[:, 2].max()), 1)],
                       'y': [round(float(np.percentile(Pm[:, 1], 0.5)), 2), round(float(np.percentile(Pm[:, 1], 99.5)), 2)]},
        }
    doc = {
        'title': 'Measured built levels of the Machu Picchu llaqta from the CAST laser scans',
        'source': 'cast2009',
        'credit': 'Instituto Nacional de Cultura, Center for Advanced Spatial Technologies (University of Arkansas) and Cotsen Institute of Archaeology (UCLA); CC BY-NC 3.0',
        'made_by': 'python3 -I tools/cast/read_obj.py; register.py; measure.py <scratch> <model-dir> (README.md in this folder)',
        'grid': {'x0': g['x0'], 'z0': g['z0'], 'res': RES, 'width': g['W'], 'height': g['H'], 'rowOrder': 'north to south (row j spans z0 + j res .. z0 + (j + 1) res)',
                 'base': BASE, 'encoding': 'PNG 16-bit grey; 0 = no data; height = base + value / 100 (m, EGM2008 by way of the elevation model, see datum)',
                 'files': {'ground': 'cast-ground.png', 'top': 'cast-top.png', 'mask': 'cast-mask.png'},
                 'mask': {'0': 'no data', '1': 'ground', '2': 'edge: a wall foot or step in the cell, ground is its lowest dense surface', '3': 'wall top, no ground seen', '4': 'vegetation or overhang'}},
        'datum': 'Each mesh is shifted to the median of the Copernicus model (30 m, EGM2008) under its lowest surface per 1 m cell. Relative levels within one mesh are measured (about 0.05 m, plus the levelling error over its extent); between meshes and against the sea they carry the elevation model\'s error at that place (a few metres; more on the Intihuatana hill, which the 30 m model does not resolve).',
        'meshes': meshes,
        'features': recs,
    }
    json.dump(doc, open(os.path.join(OUT, 'cast-levels.json'), 'w'), indent=1)
    print(f'{len(recs)} features measured -> {OUT}/cast-levels.json')


if __name__ == '__main__':
    run()

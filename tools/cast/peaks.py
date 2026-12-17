"""The surface of Huayna Picchu and Huchuy Picchu from the registered CAST
2005 cloud: the faces the scanners saw beyond the llaqta's northern end.

Usage:
  CAST_CLOUD=<dir> python3 -I tools/cast/peaks.py [<scratch>]

The llaqta's six stations saw the south and south-east faces of Huayna
Picchu to its summit (500-800 m off), and station 5 (`fromwp_view1-2`) stood
on Huchuy Picchu's summit and saw the knob round it and the ridge's second
knob north of it. The 30 m elevation model holds neither: Huayna Picchu's
highest node lies 130 m north of the summit and 145 m under it, and Huchuy
Picchu's ridge reads 70-90 m low (research/machu-picchu/ and the log of
2026-12-17).

Writes into data/sites/machu-picchu/levels/:

  cast-peaks.png   16-bit grey, 5 m cells over the box below: the surface the
                   scan sees (the median of the points' heights in the cell,
                   then a 3 x 3 median over the seen cells; the first surface
                   the laser meets, so the crowns of the scrub and trees on
                   the faces, as a surface model reads them), cm above `base`;
                   0 = no data
  cast-peaks.json  the grid header, the statistics and the method

and a review figure (scan, elevation model, difference) into <scratch>. Cells
with fewer than NMIN points, cells with no neighbour and spikes (more than
SPIKE m over the median of three or more neighbours) are dropped. The
registration is the cloud's (cloud.py): plan to about 3 m against
OpenStreetMap in the llaqta (9 m at the Sacred Rock), heights to the
elevation model's datum (registration-2005.json).
"""
import json, os, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import cloud
from common import SITE, DEM

OUT = os.path.join(SITE, 'levels')
RES = 5.0
BASE = 2300.0
BOX = (-250.0, 180.0, 250.0, 800.0)  # scene (E0, N0, E1, N1): north of the llaqta's outline (its northern edge at N 199)
NMIN, Q, SPIKE = 5, 0.5, 12.0


def main(scratch=None):
    xyz, _ = cloud.load()
    M = cloud.matrix(cloud.load_reg())
    E0, N0, E1, N1 = BOX
    W, H = int((E1 - E0) / RES), int((N1 - N0) / RES)
    cells, us = [], []
    for _, a in cloud.chunks(xyz, M):
        i = np.floor((a[:, 0] - E0) / RES).astype(np.int64); j = np.floor((N1 - a[:, 1]) / RES).astype(np.int64)
        ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
        cells.append(j[ok] * W + i[ok]); us.append(a[ok, 2].astype(np.float32))
    c = np.concatenate(cells); u = np.concatenate(us)
    order = np.lexsort((u, c)); c, u = c[order], u[order]
    starts = np.r_[0, np.flatnonzero(np.diff(c)) + 1]; ends = np.r_[starts[1:], len(c)]
    surf = np.full(W * H, np.nan); count = np.zeros(W * H, np.int64)
    for s, e in zip(starts, ends):
        k = c[s]; count[k] = e - s
        if e - s >= NMIN:
            surf[k] = u[s + int(round(Q * (e - s - 1)))]
    surf = surf.reshape(H, W); count = count.reshape(H, W)
    # Spikes and lone cells.
    pad = np.pad(surf, 1, constant_values=np.nan)
    neigh = np.stack([pad[1 + dj:H + 1 + dj, 1 + di:W + 1 + di] for dj in (-1, 0, 1) for di in (-1, 0, 1) if dj or di])
    nn = np.isfinite(neigh).sum(0)
    med = np.nanmedian(np.where(nn[None] > 0, neigh, 0), axis=0)
    lone = np.isfinite(surf) & (nn == 0)
    spike = np.isfinite(surf) & (nn >= 3) & (surf - med > SPIKE)
    surf[lone | spike] = np.nan
    # A 3 x 3 median over the seen cells: single cells read from a few points
    # at a grazing angle are noisy by metres.
    pad = np.pad(surf, 1, constant_values=np.nan)
    neigh = np.stack([pad[1 + dj:H + 1 + dj, 1 + di:W + 1 + di] for dj in (-1, 0, 1) for di in (-1, 0, 1)])
    seen0 = np.isfinite(surf)
    surf = np.where(seen0 & (np.isfinite(neigh).sum(0) >= 4), np.nanmedian(np.where(np.isfinite(neigh), neigh, np.nan), axis=0), surf)

    # The elevation model under the cells, for the record.
    dem = DEM()
    xs = E0 + (np.arange(W) + 0.5) * RES; ns = N1 - (np.arange(H) + 0.5) * RES
    X, Nn = np.meshgrid(xs, ns)
    model = dem.at(X, -Nn)
    seen = np.isfinite(surf)
    diff = (surf - model)[seen]

    def peak(e0, n0, e1, n1):
        m = seen & (X >= e0) & (X < e1) & (Nn >= n0) & (Nn < n1)
        k = np.unravel_index(np.argmax(np.where(m, surf, -np.inf)), surf.shape)
        return {'cells': int(m.sum()), 'top': round(float(surf[k]), 1), 'at': [round(float(X[k]), 1), round(float(-Nn[k]), 1)],
                'model_median_diff': round(float(np.median((surf - model)[m])), 1) if m.any() else None}

    v = np.where(seen, np.clip(np.round((surf - BASE) * 100), 1, 65535), 0).astype(np.uint16)
    Image.fromarray(v).save(os.path.join(OUT, 'cast-peaks.png'), optimize=True)
    meta = {
        'title': 'Huayna Picchu and Huchuy Picchu: the surface the CAST 2005 scan sees north of the llaqta',
        'source': 'cast2005',
        'made_by': 'tools/cast/peaks.py',
        'grid': {'x0': E0, 'z0': -N1, 'res': RES, 'width': W, 'height': H, 'base': BASE,
                 'rowOrder': 'north to south (row j spans scene z z0 + j res .. z0 + (j + 1) res; column i spans x x0 + i res ..)',
                 'encoding': 'PNG 16-bit grey; 0 = no data; height = base + value / 100 (m a.s.l., the cloud\'s datum: registration-2005.json)',
                 'file': 'cast-peaks.png'},
        'method': f'per {RES:g} m cell the median of the points\' heights where the cell holds {NMIN} or more (on a steep face the height at the cell\'s centre); '
                  f'lone cells and spikes over {SPIKE:g} m above the median of three or more neighbours dropped; then a 3 x 3 median over the seen cells (four or more). A surface model: '
                  'the crowns of the scrub and trees on the faces, as the elevation model (a radar surface model) reads them too.',
        'cells': int(seen.sum()), 'dropped': {'lone': int(lone.sum()), 'spikes': int(spike.sum())},
        'points': int(count.sum()),
        'minus_model': {'median': round(float(np.median(diff)), 1), 'p10': round(float(np.percentile(diff, 10)), 1), 'p90': round(float(np.percentile(diff, 90)), 1)},
        'huayna_picchu': peak(-250, 450, 250, 800),
        'huchuy_picchu': peak(-250, 180, 0, 320),
        'huchuy_north_knob': peak(-250, 320, 0, 450),
    }
    json.dump(meta, open(os.path.join(OUT, 'cast-peaks.json'), 'w'), indent=1)
    print(json.dumps({k: meta[k] for k in ('cells', 'dropped', 'points', 'minus_model', 'huayna_picchu', 'huchuy_picchu', 'huchuy_north_knob')}, indent=1))

    if scratch:
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        fig, ax = plt.subplots(1, 3, figsize=(18, 8)); ext = [E0, E1, N0, N1]
        for a_, img, t, cm, lo, hi in [(ax[0], surf, 'scan surface', 'terrain', 2300, 2700), (ax[1], model, 'elevation model', 'terrain', 2300, 2700),
                                      (ax[2], surf - model, 'scan - model', 'RdBu_r', -250, 250)]:
            im = a_.imshow(img, extent=ext, cmap=cm, vmin=lo, vmax=hi); a_.set_title(t); plt.colorbar(im, ax=a_)
        plt.tight_layout(); plt.savefig(os.path.join(scratch, 'cast-peaks.png'), dpi=70)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)

"""Review images for the levels measured from the CAST 2005 cloud.

Usage: python3 -I tools/cast/review_cloud.py <scratch> <model-dir> [E0 N0 E1 N1 name ...]

Reads <scratch>/classified.npz (measure_cloud.py), the model dump and the
structures layer; writes into <scratch>: cast05-ground.png (hillshaded ground
with OpenStreetMap and the traced structures), cast05-coverage.png,
cast05-minus-model.png and a close-up per extra box.
"""
import json, os, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

sys.path.insert(0, os.path.dirname(__file__))
from common import SITE, osm_ways, to_scene
from measure_cloud import BOX, RES, centres
from measure import model_grid


def overlays(ax, structures=True, lw=1.0):
    for w in osm_ways():
        t = w['tags']; p = w['en']
        if t.get('building') in ('ruins', 'yes'): ax.plot(p[:, 0], p[:, 1], 'k-', lw=0.7 * lw)
        elif t.get('barrier') in ('retaining_wall', 'wall'): ax.plot(p[:, 0], p[:, 1], color='w', lw=0.6 * lw)
        elif t.get('highway') == 'steps': ax.plot(p[:, 0], p[:, 1], 'm-', lw=1.0 * lw)
    if structures:
        d = json.load(open(os.path.join(SITE, 'levels', 'cast-structures.geojson')))
        for f in d['features']:
            c = np.array(f['geometry']['coordinates']); x, z = to_scene(c[:, 0], c[:, 1])
            col = {'terrace': 'r', 'wall': 'orange', 'path': 'lime'}[f['properties']['kind']]
            ax.plot(x, -z, '-', color=col, lw=1.6 * lw)


def shade(G):
    gz = np.where(np.isfinite(G), G, np.nanmin(G))
    dy, dx = np.gradient(gz, RES)
    return np.clip(0.6 + 0.5 * (-dx + dy) / np.sqrt(1 + dx ** 2 + dy ** 2), 0, 1)


def ground_image(G, box, path, title, lw=1.0, dpi=70):
    E, N = centres()
    sel = (E >= box[0]) & (E <= box[2]) & (N >= box[1]) & (N <= box[3]) & np.isfinite(G)
    lo, hi = np.percentile(G[sel], [1, 99])
    rgb = plt.get_cmap('turbo')(np.clip((G - lo) / (hi - lo), 0, 1))[..., :3] * shade(G)[..., None]
    w = 14; h = w * (box[3] - box[1]) / (box[2] - box[0])
    fig, ax = plt.subplots(figsize=(w, h))
    ax.imshow(np.dstack([rgb, np.isfinite(G)]), extent=[BOX[0], BOX[2], BOX[1], BOX[3]], origin='upper', interpolation='nearest')
    overlays(ax, lw=lw)
    sm = plt.cm.ScalarMappable(cmap='turbo', norm=plt.Normalize(lo, hi)); plt.colorbar(sm, ax=ax, shrink=0.6, label='ground, m a.s.l.')
    ax.set_xlim(box[0], box[2]); ax.set_ylim(box[1], box[3]); ax.set_aspect('equal'); ax.grid(alpha=0.3)
    ax.set_title(title, fontsize=10); ax.set_xlabel('scene x (m east)'); ax.set_ylabel('scene -z (m north)')
    fig.savefig(path, dpi=dpi, bbox_inches='tight'); plt.close(fig)


def main():
    scratch, model_dir = sys.argv[1], sys.argv[2]
    d = np.load(os.path.join(scratch, 'classified.npz'))
    G, mask, inside = d['ground'], d['mask'], d['inside']
    box = (-190, -330, 252, 200)
    ground_image(G, box, os.path.join(scratch, 'cast05-ground.png'),
                 'CAST 2005 cloud, registered: ground (lowest dense surface, 0.5 m), hillshaded; OSM buildings black, walls white, stairs magenta; traced: steps red, walls orange, stairs green')
    fig, ax = plt.subplots(figsize=(12, 14))
    colours = np.array([[1, 1, 1, 0], [0.1, 0.6, 0.1, 1], [0.9, 0.6, 0.1, 1], [0.7, 0.1, 0.1, 1], [0.2, 0.3, 0.9, 1], [0.75, 0.75, 0.75, 1]])
    ax.imshow(colours[mask], extent=[BOX[0], BOX[2], BOX[1], BOX[3]], origin='upper', interpolation='nearest')
    site = [w for w in osm_ways() if w['id'] == 157376572][0]['en']
    ax.plot(site[:, 0], site[:, 1], 'k--', lw=1)
    overlays(ax, structures=False, lw=0.6)
    ax.set_xlim(box[0], box[2]); ax.set_ylim(box[1], box[3]); ax.set_aspect('equal')
    ax.set_title('Coverage: green ground, orange edge, red wall top, blue vegetation/overhang, grey outside the outline (dashed)')
    fig.savefig(os.path.join(scratch, 'cast05-coverage.png'), dpi=70, bbox_inches='tight'); plt.close(fig)
    model, _, _ = model_grid(model_dir)
    E, N = centres()
    Dm = G - model.at(E, -N)
    fig, ax = plt.subplots(figsize=(12, 14))
    im = ax.imshow(np.where(inside, Dm, np.nan), extent=[BOX[0], BOX[2], BOX[1], BOX[3]], origin='upper', cmap='RdBu_r', vmin=-5, vmax=5, interpolation='nearest')
    overlays(ax, structures=False, lw=0.6)
    plt.colorbar(im, ax=ax, shrink=0.6, label='measured - model (m)')
    ax.set_xlim(box[0], box[2]); ax.set_ylim(box[1], box[3]); ax.set_aspect('equal')
    ax.set_title('Measured ground minus the current model\'s ground (one datum for the whole cloud)')
    fig.savefig(os.path.join(scratch, 'cast05-minus-model.png'), dpi=70, bbox_inches='tight'); plt.close(fig)
    extra = sys.argv[3:]
    for k in range(0, len(extra), 5):
        b = tuple(float(v) for v in extra[k:k + 4])
        ground_image(G, b, os.path.join(scratch, f'cast05-{extra[k + 4]}.png'), f'Close-up {extra[k + 4]}: ground hillshaded; OSM and traced structures', lw=2.0, dpi=80)
        fig, ax = plt.subplots(figsize=(14, 14 * (b[3] - b[1]) / (b[2] - b[0])))
        im = ax.imshow(np.where(inside, Dm, np.nan), extent=[BOX[0], BOX[2], BOX[1], BOX[3]], origin='upper', cmap='RdBu_r', vmin=-4, vmax=4, interpolation='nearest')
        overlays(ax, lw=2.0); plt.colorbar(im, ax=ax, shrink=0.6, label='measured - model (m)')
        ax.set_xlim(b[0], b[2]); ax.set_ylim(b[1], b[3]); ax.set_aspect('equal')
        fig.savefig(os.path.join(scratch, f'cast05-{extra[k + 4]}-minus-model.png'), dpi=80, bbox_inches='tight'); plt.close(fig)


if __name__ == '__main__':
    main()

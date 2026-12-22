"""The standing faces of a rock from one of the 2009 meshes, which see under its
overhangs where the 2005 grid looks down on its head: for each bearing about an
upright axis and each height, how far out the face stands. Coarse derived
numbers (0.3 m), like a plan's other rocks; the bake turns them into a solid.

Usage: python3 tools/cast/plan/wrap.py <area> [<rock> ..]

Reads the sketch's `rocks` with a `wrap`:
  { mesh, axis: [x, z], y: [from, to], arc: [from, to] (bearings in degrees, from east towards south),
    reach: [least, most] m from the axis, cap: [[bearing, y], ..] (the rock's head, over which its masonry stands),
    head: m a.s.l. or none (the bed the masonry stands on, behind the faces), back: how far it goes behind the axis outside the arc, off: [[x0, x1, y0, y1, z0, z1], ..] (not this rock) }
and writes `wrap` ({ axis, a: [from, step, count], y: [..], r: rows of heights by bearing, cap, head }) into the plan's rock. Run after fit.py.
"""
import json, re, sys
import numpy as np
from scipy import ndimage as ni
sys.path.insert(0, 'tools/cast')
from common import load_mesh
from register import apply

STEP = .3
area, only = sys.argv[1], sys.argv[2:]
sketch, path = json.load(open(f'tools/cast/plan/sketches/{area}.json')), f'data/sites/machu-picchu/plan/{area}.json'
plan, seen = json.load(open(path)), {}


def mesh(name):
    if name in seen: return seen[name]
    v, F, _ = load_mesh(name); p = apply(json.load(open('tools/cast/registration.json'))[name], v); m = json.load(open('tools/cast/registration-2005.json'))['meshes'][name]
    assert m['placed'], f'{name} is not placed in the 2005 frame'
    a = m['affine_from_2009_scene_ENU']; E = np.c_[p[:, 0], -p[:, 2], p[:, 1]]@np.array(a['A']).T+np.array(a['b']); V = np.c_[E[:, 0], E[:, 2], -E[:, 1]]
    N = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    seen[name] = V[F].mean(1), N; return seen[name]


for r in sketch['rocks']:
    w = r.get('wrap')
    if not w or (only and r['name'] not in only): continue
    P, N = mesh(w['mesh']); (ax, az), (y0, y1), (a0, a1), (r0, r1) = w['axis'], w['y'], w['arc'], w['reach']
    d = P[:, [0, 2]]-[ax, az]; rho = np.hypot(*d.T); mean = (r0+r1)/2; da = np.degrees(STEP/mean); n = round((a1-a0)/da); da = (a1-a0)/n; m = round((y1-y0)/STEP); dy = (y1-y0)/m
    t = (np.degrees(np.arctan2(d[:, 1], d[:, 0]))-a0) % 360
    ok = (t <= a1-a0) & (rho > r0) & (rho < r1) & (P[:, 1] > y0-dy) & (P[:, 1] < y1+dy) & ((N[:, 0]*d[:, 0]+N[:, 2]*d[:, 1])/np.maximum(rho, 1e-6) > .1)
    for x0, x1, b0, b1, z0, z1 in w.get('off', []): ok &= ~((P[:, 0] > x0) & (P[:, 0] < x1) & (P[:, 1] > b0) & (P[:, 1] < b1) & (P[:, 2] > z0) & (P[:, 2] < z1))
    if w.get('cap'): c = np.array(w['cap'], float); ok &= P[:, 1] < np.interp(t, (c[:, 0]-a0) % 360, c[:, 1])+.1
    R = np.full((m+1, n+1), np.nan); I, J = np.rint((P[ok, 1]-y0)/dy).astype(int), np.rint(t[ok]/da).astype(int); q = rho[ok]; o = np.lexsort((q, J, I)); I, J, q = I[o], J[o], q[o]
    k = I*(n+1)+J; s = np.flatnonzero(np.r_[True, k[1:] != k[:-1]]); e = np.r_[s[1:], len(k)]
    for a, b in zip(s, e):
        if b-a >= 12 and 0 <= I[a] <= m: R[I[a], J[a]] = np.median(q[a:b][-max(6, (b-a)*2//3):]) # the outer of two faces
    got = np.isfinite(R); near = R[tuple(ni.distance_transform_edt(~got, sampling=(1.6, 1), return_distances=False, return_indices=True))]; near = ni.median_filter(near, 5, mode='nearest'); near = np.where(got & (np.abs(np.nan_to_num(R)-near) < .45), R, near) # plants and stray points off
    for _ in range(40): near = np.where(got, near, ni.uniform_filter(near, 3, mode='nearest')) # what the mesh misses runs over from its neighbours
    near = ni.gaussian_filter(near, .6, mode='nearest')
    t_ = next(x for x in plan['rocks'] if x['name'] == r['name']); t_['wrap'] = dict(axis=w['axis'], a=[round(a0, 2), round(da, 3), n+1], y=[round(y0, 2), round(dy, 4), m+1], r=[[round(float(v), 2) for v in row] for row in near], **{k: w[k] for k in ('cap', 'head', 'back') if k in w})
    print(f"{area} {r['name']}: {m+1} heights x {n+1} bearings, {100*got.mean():.0f} % seen, {near.min():.1f} .. {near.max():.1f} m from the axis")
s_, num = json.dumps(plan, indent=1, ensure_ascii=False), r'(?:-?[\d.]+|null)' # laid out as fit.py does
open(path, 'w').write(re.sub(r'\[\s*('+num+r'(?:,\s*'+num+r')*)\s*\]', lambda m: '['+re.sub(r',\s*', ', ', m[1])+']', s_)+'\n')

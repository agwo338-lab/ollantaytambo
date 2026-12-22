# One wall of a CAST 2009 mesh (or its plan) seen straight on, with no perspective, at any scale: for reading off stones,
# niches and pegs. Shaded from the surface's own slope, so joints show.
#   python3 tools/cast/plan/ortho.py <mesh> x0,z0,x1,z1 out.png [--y 2440,2451] [--near -1 --far 1.5] [--px 120] [--grey]
# The viewer stands to the right of the line (seen from above, walking along it) and looks across it; distance along it runs left to right as seen, `near` and
# `far` are metres in front of and behind the line. With --plan the line is the box x0,z0,x1,z1 seen from above and
# --y cuts it. More than two points (x0,z0,x1,z1,x2,z2,…) unroll a curved wall. Scene metres. Reads registration-2005.json, so a mesh must be placed (check_meshes.py, place_mesh.py).
import argparse, json, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, 'tools/cast')

def scene_mesh(name):
    """Vertices in scene metres (x east, y up, z south), faces, grey."""
    from common import load_mesh
    from register import apply
    v, f, g = load_mesh(name)
    p = apply(json.load(open('tools/cast/registration.json'))[name], v)
    r = json.load(open('tools/cast/registration-2005.json'))['meshes'][name]['affine_from_2009_scene_ENU']
    q = np.c_[p[:, 0], -p[:, 2], p[:, 1]] @ np.array(r['A']).T + r['b']
    return np.c_[q[:, 0], q[:, 2], -q[:, 1]], f, g

def raster(U, V, D, f, W, H, attr):
    """Nearest surface (least D) per pixel; attr per vertex interpolated. U, V in pixels."""
    Z = np.full((H, W), np.inf); A = np.zeros((H, W, attr.shape[1])); F = np.full((H, W), -1)
    P = np.stack([U, V], 1)
    lo = np.floor(P[f].min(1)).astype(int); hi = np.ceil(P[f].max(1)).astype(int)
    keep = np.nonzero((hi[:, 0] >= 0) & (hi[:, 1] >= 0) & (lo[:, 0] < W) & (lo[:, 1] < H))[0]
    for t in keep:
        a, b, c = P[f[t]]; x0, y0 = max(0, lo[t, 0]), max(0, lo[t, 1]); x1, y1 = min(W-1, hi[t, 0]), min(H-1, hi[t, 1])
        d = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1+1), np.arange(y0, y1+1))
        u = ((X-a[0])*(c[1]-a[1])-(Y-a[1])*(c[0]-a[0]))/d; v = ((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/d
        m = (u >= -.01) & (v >= -.01) & (u+v <= 1.01); z = D[f[t, 0]]+(D[f[t, 1]]-D[f[t, 0]])*u+(D[f[t, 2]]-D[f[t, 0]])*v
        s = Z[y0:y1+1, x0:x1+1]; m &= z < s
        if not m.any(): continue
        s[m] = z[m]; q = attr[f[t]]; A[y0:y1+1, x0:x1+1][m] = (q[0]+(q[1]-q[0])*u[..., None]+(q[2]-q[0])*v[..., None])[m]
    return Z, A

if __name__ == '__main__':
    A = argparse.ArgumentParser(); A.add_argument('mesh'); A.add_argument('line'); A.add_argument('out'); A.add_argument('--y'); A.add_argument('--near', type=float, default=-1.); A.add_argument('--far', type=float, default=1.5)
    A.add_argument('--px', type=float, default=120); A.add_argument('--grey', action='store_true'); A.add_argument('--plan', action='store_true'); a = A.parse_args()
    p, f, g = scene_mesh(a.mesh); N = list(map(float, a.line.split(','))); x0, z0, x1, z1 = N[:4]
    if a.plan:
        s, o, y = p[:, 0]-x0, -p[:, 1], z1-p[:, 2]; L, y0, y1 = x1-x0, 0., z1-z0; c0, c1 = map(float, a.y.split(',')) if a.y else (-1e9, 1e9); near, far = -c1, -c0
    else:
        # o > 0: to the left of the line, away from the viewer; a vertex belongs to the nearest segment
        q = np.array(N).reshape(-1, 2); L = 0.; best = np.full(len(p), np.inf); s, o, y = np.zeros(len(p)), np.zeros(len(p)), p[:, 1]
        for i in range(len(q)-1):
            d = q[i+1]-q[i]; l = np.hypot(*d); d = d/l; v = p[:, [0, 2]]-q[i]; t = v@d; e = v@np.array([d[1], -d[0]])
            tc = np.clip(t, -1e9 if i == 0 else 0, 1e9 if i == len(q)-2 else l); r = np.hypot(e, t-tc); m = r < best; best[m] = r[m]; s[m] = L+tc[m]; o[m] = (np.sign(e)*r)[m]; L += l
        near, far = a.near, a.far; m = (s > 0) & (s < L) & (o > near) & (o < far)
        y0, y1 = map(float, a.y.split(',')) if a.y else (np.floor(y[m].min()), np.ceil(y[m].max()))
    ok = (o > near) & (o < far); f = f[ok[f].all(1)]
    W, H = int(L*a.px), int((y1-y0)*a.px); Z, G = raster(s*a.px, (y1-y)*a.px, o, f, W, H, g[:, None].astype(float))
    has = np.isfinite(Z); z = np.where(has, Z, 0); gy, gx = np.gradient(z, 1/a.px); sh = np.clip(.62+.5*(gx*.6-gy*.8)/np.sqrt(1+gx*gx+gy*gy), 0, 1)
    from scipy import ndimage as ni
    rel = np.clip((z-ni.uniform_filter(z, int(.5*a.px)))*8, -.35, .35)
    im = (np.clip(sh-rel*.8, 0, 1)*200*(G[..., 0]/max(1, np.percentile(G[has], 95)) if a.grey else 1)+30)*has
    I = Image.fromarray(np.clip(np.stack([im, im, np.where(has, im, 50)], -1), 0, 255).astype(np.uint8)); D = ImageDraw.Draw(I)
    for k in range(int(L)+1): D.line([(k*a.px, 0), (k*a.px, H)], fill=(60, 90, 140)); D.text((k*a.px+2, 2), f'{x0+k:.1f}' if a.plan else str(k), fill=(140, 200, 255))
    for k in range(int(np.ceil(y0)), int(y1)+1): D.line([(0, (y1-k)*a.px), (W, (y1-k)*a.px)], fill=(60, 90, 140)); D.text((2, (y1-k)*a.px+1), f'{z1-k:.1f}' if a.plan else str(k), fill=(140, 255, 160))
    I.save(a.out); print(f'{L:.2f} m, {len(f)} faces, {I.size}')

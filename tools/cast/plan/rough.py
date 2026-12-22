# Rough ground: a slope strewn with boulders (the quarry). Splits the scan's surface into the ground between the boulders
# (one smooth surface) and the boulders on it, each a convex block through its scanned points; bushes are left out. fit.py
# uses it for faces marked `"rough": true` and for `boulders`. Alone it draws what it reads:
#   python3 tools/cast/plan/rough.py <s> x0,z0,x1,z1 out.png [px/m]
import sys, numpy as np
from scipy import ndimage as ni
from scipy.spatial import ConvexHull
R = .2
disk = lambda k: np.hypot(*np.mgrid[-k:k+1, -k:k+1]) <= k
def fill(Y, known):
    """Holes filled smoothly from the known cells round them, coarse to fine."""
    F = Y[tuple(ni.distance_transform_edt(~known, return_distances=False, return_indices=True))]
    for s in (12, 6, 3, 1.5, 1):
        for _ in range(6): F = np.where(known, Y, ni.gaussian_filter(F, s, mode='nearest'))
    return F
def surfaces(lo, reach=3.2):
    """The lowest surface (0.2 m cells, NaN where unseen) -> the ground between the boulders, the surface itself"""
    seen = np.isfinite(lo); F = fill(np.where(seen, lo, 0), seen); trend = ni.gaussian_filter(F, 6/R, mode='nearest')
    d = F-trend; c = d[::2, ::2]; k = disk(int(reach/R/2)) # everything narrower than twice `reach` off, on the detrended surface
    op = ni.grey_dilation(ni.percentile_filter(c, 6, footprint=k, mode='nearest'), footprint=k, mode='nearest')
    op = np.repeat(np.repeat(op, 2, 0), 2, 1)[:d.shape[0], :d.shape[1]]; base = ni.gaussian_filter(np.minimum(op, d), 1.2/R, mode='nearest')+trend
    g = seen & (np.abs(F-base) < .5)
    return ni.gaussian_filter(fill(np.where(g, F, 0), g), .8/R, mode='nearest'), F
def boulders(lo, hi, run, ground, F, inside, x0, z0, least=.55, small=.5, most=22, one=False, top=1.5):
    """-> [{'p': vertices of a convex block}], each through the points the scan sees, run on a little into its shadow"""
    seen = np.isfinite(lo); med = ni.median_filter(F, 3, mode='nearest'); h = np.where(seen, np.fmax(np.nan_to_num(hi, nan=-1e9), med)-ground, 0); h = np.where(h > 14, 0, h)
    # each cell climbs to the highest cell within 0.6 m until it stands on a top: one block a top
    s = ni.gaussian_filter(np.minimum(med-ground, 6), top); up = ni.binary_opening(seen & inside & (h > min(.3, .6*least))); m_ = ni.binary_closing(up) & inside; v = np.where(m_, s, -9)
    J, I = np.mgrid[:s.shape[0], :s.shape[1]]; best, to = v.copy(), J*s.shape[1]+I; P_ = np.pad(v, 3, constant_values=-9)
    for a in range(-3, 4):
        for b in range(-3, 4):
            if a*a+b*b > 9: continue
            w_ = P_[3+a:3+a+s.shape[0], 3+b:3+b+s.shape[1]]; k = w_ > best; best[k] = w_[k]; to[k] = ((J+a)*s.shape[1]+I+b)[k]
    to = to.ravel()
    for _ in range(12): to = to[to]
    tops, lab = np.unique(np.where(m_.ravel(), to, -1), return_inverse=True); lab = lab.reshape(s.shape); lab = lab if tops[0] == -1 else lab+1
    if one: lab = np.where(up, 1, 0) # a single stone, whatever tops it has
    out = []; tex = np.abs(F-ni.median_filter(F, 5, mode='nearest'))
    for i, sl in enumerate(ni.find_objects(lab), 1):
        if sl is None: continue
        sl = tuple(slice(max(0, q.start-8), q.stop+8) for q in sl); q = (lab[sl] == i) & seen[sl]; a = q.sum()*R*R
        if a < small or np.median(tex[sl][q]) > .2: continue
        J, I = np.nonzero(q); X = x0+(I+sl[1].start+.5)*R; Z = z0+(J+sl[0].start+.5)*R; Y = med[sl][q]; T = np.maximum(Y, np.where(run[sl][q] >= 3, hi[sl][q], Y)); g_ = ground[sl][q]
        cap = np.percentile(T-g_, 97); T = np.minimum(T, g_+cap)
        if cap < least: continue
        w = np.sqrt(a)
        if cap > 1.3*w and not one: cap = 1.3*w; T = np.minimum(T, g_+cap); Y = np.minimum(Y, T) # taller than wide: two tops run together
        P = np.stack([X, T, Z], 1); lowp = np.stack([X, np.minimum(Y, g_)-.35, Z], 1)
        # into the shadow: the mean direction of the unseen cells round it, as deep as a third of the block's width
        ring_ = ni.binary_dilation(q, iterations=4) & ~q & ~seen[sl]
        extra = []
        if ring_.sum() > 12:
            jj, ii = np.nonzero(ring_); v = np.array([ii.mean()-I.mean(), jj.mean()-J.mean()]); l = np.hypot(*v)
            if l > .5: v = v/l*min(1.6, .45*w); extra = [P+[v[0], -.18*cap, v[1]], lowp+[v[0], 0, v[1]]]
        C = np.vstack([P, lowp, *extra])
        try: V = simple(C, most)
        except Exception: continue
        out.append(dict(p=V, h=float(cap), a=float(a)))
    return out
def scatter(B, ground, unseen, clear, x0, z0, share, seed):
    """Where the scan is in shadow: its own boulders again, turned, as thick on the ground as it sees them (`share`), clear of the seen ones."""
    rng = np.random.default_rng(seed); free = unseen.copy(); want = share*unseen.sum()*R*R; got = 0; out = []
    J, I = np.nonzero(unseen); pool = [b for b in B if .6 < b['a'] < 14]
    for t in range(4000):
        if got >= want or not len(J) or not pool: break
        k = rng.integers(len(J)); j, i = J[k], I[k]; b = pool[rng.integers(len(pool))]; c = b['p'].mean(0); a = rng.uniform(0, 2*np.pi); k_ = rng.uniform(.8, 1.25); q = k_*np.stack([(b['p'][:, 0]-c[0])*np.cos(a)-(b['p'][:, 2]-c[2])*np.sin(a), (b['p'][:, 1]-b['p'][:, 1].max()+b['h'])*.8, (b['p'][:, 0]-c[0])*np.sin(a)+(b['p'][:, 2]-c[2])*np.cos(a)], 1)
        r = np.hypot(q[:, 0], q[:, 2]).max(); n = int(r/R)+1; s = np.s_[max(0, j-n):j+n+1, max(0, i-n):i+n+1]
        jj, ii = np.ogrid[s[0].start-j:min(s[0].stop, free.shape[0])-j, s[1].start-i:min(s[1].stop, free.shape[1])-i]; d = jj*jj+ii*ii <= (r*.62/R)**2
        if not free[s][d].all() or not clear[s][d].all(): continue
        free[s] &= ~d; got += b['a']; out.append(dict(p=q+[x0+(i+.5)*R, ground[j, i], z0+(j+.5)*R], h=b['h'], a=b['a'], inferred=True))
    return out
def simple(C, most):
    """The hull's points, thinned to at most `most`: farthest-point order, so its corners stay"""
    V = C[ConvexHull(C).vertices]; k = [int(np.argmax(np.linalg.norm(V-V.mean(0), axis=1)))]; d = np.linalg.norm(V-V[k[0]], axis=1)
    while len(k) < min(most, len(V)) and d.max() > .22: k.append(int(d.argmax())); d = np.minimum(d, np.linalg.norm(V-V[k[-1]], axis=1))
    return V[k][ConvexHull(V[k]).vertices]
if __name__ == '__main__':
    from PIL import Image, ImageDraw
    S, out = sys.argv[1], sys.argv[3]; x0, z0, x1, z1 = map(float, sys.argv[2].split(',')); px = int(sys.argv[4]) if len(sys.argv) > 4 else 14
    g = np.load(f'{S}/grid.npz'); sl = np.s_[int((z0+200)/R):int((z1+200)/R), int((x0+190)/R):int((x1+190)/R)]
    lo, hi, run = (g[k][sl] for k in ('lo', 'hi', 'run')); gr, F = surfaces(lo); B = boulders(lo, hi, run, gr, F, np.ones_like(lo, bool), x0, z0)
    dy, dx = np.gradient(gr, R); sh = np.clip(.6-.32*(dx+dy)/np.sqrt(1+dx*dx+dy*dy), 0, 1); im = np.stack([sh*v for v in (110, 180, 100)], -1); im[~np.isfinite(lo)] *= .6
    I = Image.fromarray(im.astype(np.uint8)).resize((int((x1-x0)*px), int((z1-z0)*px)), Image.BICUBIC); D = ImageDraw.Draw(I); L = np.array([-.5, .7, -.5])/np.linalg.norm([-.5, .7, -.5])
    for b in sorted(B, key=lambda b: b['p'][:, 1].max()):
        V = b['p']; H = ConvexHull(V)
        T = [(V[t].mean(0)[1], e[:3], V[t]) for t, e in zip(H.simplices, H.equations) if e[1] > .02]
        for _, e, t in sorted(T, key=lambda q: q[0]): c = int(255*np.clip(.35+.6*(e@L), 0, 1)); D.polygon([((p[0]-x0)*px, (p[2]-z0)*px) for p in t], fill=(c, c, int(c*.95)))
    I.save(out); print(len(B), 'boulders,', round(sum(b['a'] for b in B)), 'm2,', sum(len(b['p']) for b in B), 'points; heights', np.percentile([b['h'] for b in B], [10, 50, 90, 100]).round(1))

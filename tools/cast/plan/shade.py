# The cloud from above as a shaded surface, 5 cm a cell: stairs, small courts, rubble. The lowest returns of each cell; `levels` writes heights (metres above 2400) every 2 m.
#   python3 tools/cast/plan/shade.py <s> x0,z0,x1,z1 out.png [--px 40] [--cell .05] [--levels]
import argparse, glob, sys, numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw
from scipy import ndimage as ni
A = argparse.ArgumentParser(); A.add_argument('s'); A.add_argument('box'); A.add_argument('out'); A.add_argument('--px', type=float, default=40); A.add_argument('--cell', type=float, default=.05); A.add_argument('--levels', action='store_true'); a = A.parse_args([v if not v[:2].lstrip('-')[:1].isdigit() else ' '+v for v in sys.argv[1:]])
x0, z0, x1, z1 = map(float, a.box.split(','))
def f(p):
    b = np.load(p, mmap_mode='r'); b = np.asarray(b[:, :3]); m = (b[:, 0] > x0) & (b[:, 0] < x1) & (-b[:, 1] > z0) & (-b[:, 1] < z1); return b[m]
with Pool(4) as P: C = np.vstack(P.map(f, sorted(glob.glob(f'{a.s}/cloud/*.npy')), 1))
c = a.cell; W, H = int((x1-x0)/c), int((z1-z0)/c); h = np.full(W*H, np.inf); np.minimum.at(h, np.clip(((-C[:, 1]-z0)/c).astype(int), 0, H-1)*W+np.clip(((C[:, 0]-x0)/c).astype(int), 0, W-1), C[:, 2]); h = h.reshape(H, W)
seen = np.isfinite(h); d, k = ni.distance_transform_edt(~seen, return_indices=True); q = ni.median_filter(h[tuple(k)], 3); gz, gx = np.gradient(q, c); s = np.clip(.62-.4*(gx+gz)/np.sqrt(1+gx*gx+gz*gz), 0, 1)
t = (q-np.percentile(q, 2))/max(1e-6, np.percentile(q, 98)-np.percentile(q, 2)); t = np.clip(t, 0, 1); im = np.stack([s*(120+135*t), s*200, s*(255-135*t)], -1); im[d > 4] = 15
I = Image.fromarray(im.clip(0, 255).astype('u1')).resize((int((x1-x0)*a.px), int((z1-z0)*a.px)), Image.NEAREST); D = ImageDraw.Draw(I)
for v in range(int(np.ceil(x0)), int(x1)+1): D.line([((v-x0)*a.px, 0), ((v-x0)*a.px, 14 if v % 5 else 1e4)], fill=(90, 90, 110)); D.text(((v-x0)*a.px+2, 2), str(v), fill=(255, 255, 160))
for v in range(int(np.ceil(z0)), int(z1)+1): D.line([(0, (v-z0)*a.px), (14 if v % 5 else 1e4, (v-z0)*a.px)], fill=(90, 90, 110)); D.text((2, (v-z0)*a.px+1), str(v), fill=(255, 255, 160))
if a.levels:
    for x in np.arange(np.ceil(x0)+.5, x1, 2):
        for z in np.arange(np.ceil(z0)+.5, z1, 2):
            j, i = int((z-z0)/c), int((x-x0)/c)
            if d[j, i] < 5: D.text(((x-x0)*a.px-10, (z-z0)*a.px-5), f'{q[j, i]-2400:.1f}', fill=(20, 255, 60))
I.save(a.out)

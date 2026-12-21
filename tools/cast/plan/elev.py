# A wall seen straight on: the cloud within `depth` m either side of a line, as an elevation (distance along x, height up), shaded by how far the points stand before (light) or behind (dark) the line. Doorways, windows and niches are the holes and the dark squares.
#   python3 tools/cast/plan/elev.py <s> x0,z0,x1,z1 out.png [--y 2430,2440] [--depth 0.6] [--px 60]
import argparse, glob, numpy as np
from PIL import Image, ImageDraw
A=argparse.ArgumentParser(); A.add_argument('s'); A.add_argument('line'); A.add_argument('out'); A.add_argument('--y'); A.add_argument('--depth',type=float,default=.6); A.add_argument('--px',type=float,default=60); a=A.parse_args()
x0,z0,x1,z1=map(float,a.line.split(',')); p=np.array([x0,z0]); q=np.array([x1,z1]); L=np.hypot(*(q-p)); d=(q-p)/L; n=np.array([d[1],-d[0]]) # n: to the left of the line, seen from above
P=[]
for f in sorted(glob.glob(f'{a.s}/cloud/*.npy')):
    c=np.load(f,mmap_mode='r')
    for i in range(0,len(c),4_000_000):
        b=np.asarray(c[i:i+4_000_000,:3]); v=b[:,[0,1]]*[1,-1]-p; s=v@d; o=v@n; m=(s>-.5)&(s<L+.5)&(np.abs(o)<a.depth); P.append(np.c_[s[m],o[m],b[m,2]])
P=np.vstack(P); y0,y1=map(float,a.y.split(',')) if a.y else (np.percentile(P[:,2],.5)-.3,np.percentile(P[:,2],99.8)+.3)
W,H=int((L+1)*a.px),int((y1-y0)*a.px); c=.05; w,h=int((L+1)/c),int((y1-y0)/c); i=((P[:,0]+.5)/c).astype(int); j=((y1-P[:,2])/c).astype(int); m=(i>=0)&(i<w)&(j>=0)&(j<h)
N=np.zeros((h,w)); O=np.zeros((h,w)); np.add.at(N,(j[m],i[m]),1); np.add.at(O,(j[m],i[m]),P[m,1]); g=np.where(N>0,60+190*np.clip(.5+O/np.maximum(N,1)/a.depth/2,0,1),0).astype(np.uint8)
im=Image.fromarray(np.stack([g,g,np.where(N>0,g,40)],-1).astype(np.uint8)).resize((W,H),Image.NEAREST); D=ImageDraw.Draw(im)
for v in range(0,int(L)+1): D.line([((v+.5)*a.px,0),((v+.5)*a.px,H)],fill=(60,90,140)); D.text(((v+.5)*a.px+2,2),str(v),fill=(140,200,255))
for v in range(int(np.ceil(y0)),int(y1)+1): D.line([(0,(y1-v)*a.px),(W,(y1-v)*a.px)],fill=(60,90,140)); D.text((2,(y1-v)*a.px+1),str(v),fill=(140,255,160))
im.save(a.out); print(f'{L:.2f} m, {len(P)} points, {im.size}')

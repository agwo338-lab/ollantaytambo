# A vertical cut along a line: the cloud within `half` m of it in white and, if model-parts.mjs has run, the model cut there in red. Floors, sills, parapets and what a wall holds up read best here.
#   python3 tools/cast/plan/section.py <s> x0,z0,x1,z1 out.png [--y 2425,2444] [--half 0.15] [--px 50]
import argparse, os, numpy as np
from PIL import Image, ImageDraw
A=argparse.ArgumentParser(); A.add_argument('s'); A.add_argument('line'); A.add_argument('out'); A.add_argument('--y'); A.add_argument('--half',type=float,default=.15); A.add_argument('--px',type=float,default=50); a=A.parse_args()
x0,z0,x1,z1=map(float,a.line.split(',')); p=np.array([x0,z0]); d=np.array([x1-x0,z1-z0]); L=np.hypot(*d); d=d/L; n=np.array([-d[1],d[0]]); px=a.px
C=np.fromfile(f'{a.s}/web/cloud.f32',dtype='<f4').reshape(-1,4); v=C[:,[0,2]]-p; s=v@d; m=(s>0)&(s<L)&(np.abs(v@n)<a.half); s,y=s[m],C[m,1]
assert len(s), 'no points there: does view/cloud.py cover this box?'
y0,y1=map(float,a.y.split(',')) if a.y else (y.min()-1,np.percentile(y,99.8)+1)
I=Image.new('RGB',(int(L*px),int((y1-y0)*px)),(20,20,20)); D=ImageDraw.Draw(I)
for k in range(int(L)+1): D.line([(k*px,0),(k*px,I.height)],fill=(50,60,90)); D.text((k*px+2,I.height-12),str(k),fill=(140,200,255))
for k in range(int(np.ceil(y0)),int(y1)+1): D.line([(0,(y1-k)*px),(I.width,(y1-k)*px)],fill=(50,60,90)); D.text((2,(y1-k)*px+1),str(k),fill=(140,255,160))
D.point([(float(i),float(j)) for i,j in zip(s*px,(y1-y)*px)],fill=(235,235,235))
if os.path.exists(f'{a.s}/web/ruin.f32'):
    T=np.fromfile(f'{a.s}/web/ruin.f32',dtype='<f4').reshape(-1,3,3).astype(float); q=T[:,:,[0,2]]-p; o,t=q@n,q@d
    for i in np.nonzero((o.min(1)<0)&(o.max(1)>0)&(t.max(1)>0)&(t.min(1)<L))[0]:
        c=[]
        for j,k in ((0,1),(1,2),(2,0)):
            if (o[i,j]<0)!=(o[i,k]<0): u=o[i,j]/(o[i,j]-o[i,k]); c.append(((t[i,j]+(t[i,k]-t[i,j])*u)*px,(y1-T[i,j,1]-(T[i,k,1]-T[i,j,1])*u)*px))
        if len(c)==2: D.line(c,fill=(255,70,70))
I.save(a.out); print(f'{L:.2f} m, {len(s)} points, {I.size}')

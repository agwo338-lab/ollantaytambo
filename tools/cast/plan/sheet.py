import numpy as np, sys, json
sys.path.insert(0,'tools/cast')
from PIL import Image, ImageDraw
from scipy import ndimage as ni
from common import osm_ways
S=sys.argv[1]; x0,z0,x1,z1=map(float,sys.argv[2].split(',')); px=int(sys.argv[3]); out=sys.argv[4]; layers=sys.argv[5].split(',')
g=np.load(f'{S}/grid.npz'); R=.2; i0,i1=int((x0+190)/R),int((x1+190)/R); j0,j1=int((z0+200)/R),int((z1+200)/R)
lo=g['lo'][j0:j1,i0:i1]; run=g['run'][j0:j1,i0:i1]; hi=g['hi'][j0:j1,i0:i1]
has=np.isfinite(lo); f=np.where(has,lo,0); d=ni.gaussian_filter(has.astype(float),.7); s=np.where(d>.05,ni.gaussian_filter(f,.7)/np.maximum(d,1e-6),np.nan)
gy,gx=np.gradient(s,R); sh=np.clip(.55+.45*(-gx*.7-gy*.7)/np.sqrt(1+gx*gx+gy*gy),0,1); sh=np.where(np.isfinite(sh),sh,.5)
im=np.stack([sh]*3,-1)*np.where(has,1,0)[...,None]*200+30*(~has)[...,None]
face=run>=6; t=np.clip(run/40,0,1)
im[face]=np.stack([255*np.ones_like(t),190-150*t,60*np.ones_like(t)],-1)[face]
I=Image.fromarray(im.astype(np.uint8)).resize((int((x1-x0)*px),int((z1-z0)*px)),Image.NEAREST); D=ImageDraw.Draw(I)
P=lambda x,z:((x-x0)*px,(z-z0)*px)
if 'osm' in layers:
  for w in osm_ways():
    t=w['tags']; c=None
    if t.get('barrier') or t.get('man_made')=='embankment': c=(0,220,120)
    elif t.get('building') or t.get('historic'): c=(120,200,255)
    elif t.get('highway')=='steps': c=(255,120,255)
    if c: D.line([P(a,-b) for a,b in w['en']],fill=c,width=2)
if 'model' in layers:
  sx=np.fromfile(f'{S}/sx.f32','<f4').reshape(1272,884); sz=np.fromfile(f'{S}/sz.f32','<f4').reshape(1272,884)
  def un(p): # model frame -> scan frame: less the shift
    i=min(883,max(0,int((p[0]+190)/.5))); j=min(1271,max(0,int((p[1]+200)/.5))); return P(p[0]-sx[j,i],p[1]-sz[j,i])
  for w in json.load(open(f'{S}/walls.json')): D.line([un(w['a']),un(w['b'])],fill=(0,230,255) if w['key'] else (255,90,255),width=2)
I.save(out)

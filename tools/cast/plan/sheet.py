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
for l in layers: # heights=2430:2442: the lowest surface coloured by height, blue low to red high
  if l.startswith('heights='):
    from matplotlib import colormaps
    y0,y1=map(float,l[8:].split(':')); im=np.where(has[...,None],colormaps['turbo'](np.clip((np.where(has,lo,y0)-y0)/(y1-y0),0,1))[...,:3]*(.6+.4*sh[...,None])*255,20)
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
  for w in json.load(open(f'{S}/walls.json')): D.line([P(*w['a']),P(*w['b'])],fill=(0,230,255) if w['key'] else (255,90,255),width=2)
if 'grid' in layers: # a line and its number every 10 m, for reading coordinates off
  for v in range(int(np.ceil(x0/10)*10),int(x1)+1,10): D.line([P(v,z0),P(v,z1)],fill=(70,90,120)); D.text((P(v,0)[0]+3,2),str(v),fill=(160,200,255))
  for v in range(int(np.ceil(z0/10)*10),int(z1)+1,10): D.line([P(x0,v),P(x1,v)],fill=(70,90,120)); D.text((2,P(0,v)[1]+2),str(v),fill=(160,200,255))
if 'levels' in layers: # the ground's height every 5 m (metres above 2400)
  for z in np.arange(np.ceil(z0/5)*5+2.5,z1,5):
    for x in np.arange(np.ceil(x0/5)*5+2.5,x1,5):
      a=lo[max(0,int((z-z0-.6)/R)):int((z-z0+.6)/R),max(0,int((x-x0-.6)/R)):int((x-x0+.6)/R)]; a=a[np.isfinite(a)]
      if len(a)>8 and np.percentile(a,90)-np.percentile(a,10)<.4: D.text(P(x-1.2,z-.4),f'{np.median(a)-2400:.1f}',fill=(120,255,160))
I.save(out)

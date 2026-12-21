# Draft plan of a sector straight from the scan: wall lines typed (retaining / free-standing), joined; ground cut along them.
import numpy as np, json, sys, time
from scipy import ndimage as ni
from PIL import Image, ImageDraw
t0=time.time(); S=sys.argv[1]; R=.2; box=list(map(float,sys.argv[2].split(','))); x0,z0,x1,z1=box
g=np.load(f'{S}/grid.npz'); i0,i1=round((x0+190)/R),round((x1+190)/R); j0,j1=round((z0+200)/R),round((z1+200)/R)
lo,hi,run=(g[k][j0:j1,i0:i1] for k in('lo','hi','run')); H,W=lo.shape
def smp(a,xy): i=np.clip(((xy[...,0]-x0)/R).astype(int),0,W-1); j=np.clip(((xy[...,1]-z0)/R).astype(int),0,H-1); return a[j,i]
L=[]
for s in json.load(open(f'{S}/segs-all.json')):
    a,b=np.array(s['a']),np.array(s['b']); c=(a+b)/2
    if not(x0<c[0]<x1 and z0<c[1]<z1): continue
    l=np.linalg.norm(b-a); L.append(dict(a=a,b=b,u=(b-a)/l,len=l,foot=s['foot'],top=s['top']))
# the band at the top behind the face: a tread (wide) or a wall's head (0.4-1.3 m, then a drop or nothing seen)
for s in L:
    t=np.arange(.1,s['len'],R); n=np.array([-s['u'][1],s['u'][0]]); best=(0,1)
    for sg in(1,-1):
        w=0
        for d in np.arange(.1,3,.2):
            h=smp(hi,s['a']+t[:,None]*s['u']+n*sg*d); f=np.isfinite(h)
            ok=(np.abs(h[f]-s['top'])<.4).sum()/len(t)
            if ok<.3: 
                if d>.35: break
            else: w=d
        if w>best[0]: best=(w,sg)
    s['band'],s['up']=best; s['H']=s['top']-s['foot']; s['kind']='free' if best[0]<1.5 else 'retain'
# drop clutter: short pieces with nothing parallel or meeting them, low ones
def ends(s): return s['a'],s['b']
def dseg(p,s): q=np.clip((p-s['a'])@s['u'],0,s['len']); return np.linalg.norm(p-s['a']-q*s['u'])
L=[s for s in L if s['H']>=.5]
L=[s for s in L if s['len']>=2.5 or sum(min(dseg(p,o) for p in ends(s))<1.2 for o in L if o is not s and o['len']>2)>=1]
# collinear pieces joined over gaps to 1.3 m (a doorway where the wall stands free), twins dropped
ch=True; doors=[]
while ch:
    ch=False; L.sort(key=lambda s:-s['len'])
    for i,s in enumerate(L):
        for o in L[i+1:]:
            if abs(s['u']@o['u'])<np.cos(np.radians(9)): continue
            n=np.array([-s['u'][1],s['u'][0]]); off=[(p-s['a'])@n for p in ends(o)]
            if max(map(abs,off))>.35: continue
            t=sorted((p-s['a'])@s['u'] for p in ends(o)); gap=max(t[0]-s['len'],-t[1])
            if gap>1.6: continue
            if gap>.55 and s['kind']=='free' and o['kind']=='free': doors.append((s['a']+s['u']*(s['len'] if t[0]>0 else t[1]),s['a']+s['u']*(t[0] if t[0]>0 else 0.)))
            a=s['a']+min(0,t[0])*s['u']; b=s['a']+max(s['len'],t[1])*s['u']; w=s['len'],o['len']
            s.update(a=a,b=b,len=np.linalg.norm(b-a),foot=np.average([s['foot'],o['foot']],weights=w),top=np.average([s['top'],o['top']],weights=w)); L=[q for q in L if q is not o]; ch=True; break
        if ch: break
# ends run on to the line they point at, or meet it at a corner
nj=0
for s in L:
    for e in('a','b'):
        p=s[e]; d=s['u'] if e=='b' else -s['u']; best=None
        for o in L:
            if o is s: continue
            M=np.array([d,-o['u']]).T
            if abs(np.linalg.det(M))<.35: continue
            t,q=np.linalg.solve(M,o['a']-p)
            if -.8<t<2.0 and -2.0<q<o['len']+2.0 and (best is None or abs(t)<abs(best)): best=t
        if best is not None: s[e]=p+d*best; nj+=1
    s['len']=np.linalg.norm(s['b']-s['a']); 
L=[s for s in L if s['len']>1]
# ground: seen, clear of the faces and wall heads; carried to the lines, never across them
face=ni.binary_dilation(run>=5,iterations=1); D=Image.new('1',(W,H)); dr=ImageDraw.Draw(D); hd=Image.new('1',(W,H)); hr=ImageDraw.Draw(hd)
pt=lambda p:((p[0]-x0)/R,(p[1]-z0)/R)
for s in L:
    dr.line([pt(s['a']),pt(s['b'])],fill=1,width=2)
    if s['kind']=='free':
        n=np.array([-s['u'][1],s['u'][0]])*s['up']*.5; hr.line([pt(s['a']+n),pt(s['b']+n)],fill=1,width=7)
bar=np.array(D); head=np.array(hd)
med=ni.median_filter(np.where(np.isfinite(lo),lo,0),15); seed=np.isfinite(lo)&~face&~bar&~head&(run<4)
# a seed that stands over 1.2 m above the lowest ground within 1.5 m on its own side of the lines is a plant or a head
G=np.where(seed,lo,np.nan)
def spread(G,n):
    for _ in range(n):
        acc=np.zeros_like(G); w=np.zeros_like(G)
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0)):
            q=np.roll(G,(dy,dx),(0,1)); f=np.isfinite(q); acc[f]+=q[f]; w[f]+=1
        new=np.isnan(G)&~bar&(w>0); 
        if not new.any(): break
        G=G.copy(); G[new]=acc[new]/w[new]
    return G
F=spread(G,60); far=np.isnan(F); F=spread(F,400)
for _ in range(25): # smooth inside each side only
    acc=np.zeros_like(F); w=np.zeros_like(F)
    for dy,dx in((0,1),(0,-1),(1,0),(-1,0),(0,0)):
        q=np.roll(F,(dy,dx),(0,1)); f=np.isfinite(q)&(np.abs(q-F)<.6); acc[f]+=q[f]; w[f]+=1
    F=np.where(w>0,acc/np.maximum(w,1),F)
# level pieces: neighbours within 4 cm, 8 m2 or more, within 0.35 m overall -> one level
gx=np.abs(np.diff(F,axis=1,prepend=F[:,:1])); gy=np.abs(np.diff(F,axis=0,prepend=F[:1])); lab,n=ni.label((gx<.04)&(gy<.04)&np.isfinite(F)&~bar)
ix=np.arange(1,n+1); ar=ni.sum(np.ones_like(F),lab,ix)*R*R; k=0
sl=ni.find_objects(lab)
for m in np.nonzero(ar>=8)[0]:
    c=sl[m]; v=lab[c]==m+1; h=F[c][v]; a,b,q=np.percentile(h,[10,90,50])
    if b-a<.35: F[c][v]=q; k+=1
O=dict(box=box,W=W,H=H,walls=[dict(a=s['a'].tolist(),b=s['b'].tolist(),kind=s['kind'],up=int(s['up']),band=float(s['band']),foot=float(s['foot']),top=float(s['top'])) for s in L],doors=[[p.tolist(),q.tolist()] for p,q in doors])
json.dump(O,open(f'{S}/plan.json','w')); np.where(np.isfinite(F),F,np.nan).astype('<f4').tofile(f'{S}/plan-ground.f32'); np.save(f'{S}/plan-far.npy',far)
from collections import Counter
for q in('retain','free'): print(q,sum(s['kind']==q for s in L),round(sum(s['len'] for s in L if s['kind']==q)),'m')
print('joined ends',nj,'of',2*len(L),'doors',len(doors),'level pieces',k,'time',round(time.time()-t0,1),'s')
b=np.where(np.isfinite(F),F,np.nan); hh=(b-np.nanmin(b))
sh=np.stack([ (np.where(np.isfinite(b),(b*7919//.25)%97/97*70+60,20)) ]*3,-1); sh[far&np.isfinite(b)]*=[.6,.6,.9]
I=Image.fromarray(sh.astype(np.uint8)).resize((W*2,H*2),Image.NEAREST); d=ImageDraw.Draw(I)
for s in L: d.line([tuple(2*v for v in pt(s['a'])),tuple(2*v for v in pt(s['b']))],fill=(0,230,255) if s['kind']=='retain' else (255,220,60),width=3)
for p,q in doors: d.line([tuple(2*v for v in pt(p)),tuple(2*v for v in pt(q))],fill=(255,80,200),width=4)
I.save(f'{S}/e.png')

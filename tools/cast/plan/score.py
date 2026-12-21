# How the model's walls lie on the scan's (parallel within 12 degrees), beside the same walls moved 6 and 9 m eight ways (random).
import numpy as np, json, sys
from scipy.spatial import cKDTree
sys.path.insert(0,'tools/cast')
from common import features
S=sys.argv[1]
def smp(L,d=.25):
    P,A,I=[],[],[]
    for k,(a,b) in enumerate(L):
        a,b=np.array(a,float),np.array(b,float); l=np.linalg.norm(b-a)
        if l<.3: continue
        m=max(2,int(l/d)+1); P.append(a+(b-a)*np.linspace(0,1,m)[:,None]); A+= [np.arctan2(*(b-a)[::-1])]*m; I+=[k]*m
    return np.vstack(P),np.array(A),np.array(I)
SG=json.load(open(f'{S}/segs-all.json')); F,FA,_=smp([(s['a'],s['b']) for s in SG if np.hypot(s['b'][0]-s['a'][0],s['b'][1]-s['a'][1])>=2.5]); T=cKDTree(F)
sx=np.fromfile(f'{S}/sx.f32','<f4').reshape(1272,884); sz=np.fromfile(f'{S}/sz.f32','<f4').reshape(1272,884)
def un(P): i=np.clip(((P[:,0]+190)/.5).astype(int),0,883); j=np.clip(((P[:,1]+200)/.5).astype(int),0,1271); return P-np.c_[sx[j,i],sz[j,i]]
def dist(P,A,T,FA,k=60,r=3.):
    d,i=T.query(P,k=k,distance_upper_bound=r); ok=np.isfinite(d); da=np.where(ok,np.abs((FA[np.minimum(i,len(FA)-1)]-A[:,None]+np.pi/2)%np.pi-np.pi/2),9); d=np.where(da<np.radians(12),d,np.inf); return d.min(1)
sys.path.insert(0,'tools/cast')
from common import *
import common
def ll(f):
    d=json.load(open(f)); L=[]
    for q in d['features']:
        if q['geometry']['type']!='LineString': continue
        e=[(lambda p:(p[0],-p[1]))(common.to_scene(*c)) for c in q['geometry']['coordinates']]; L+=[((a[0],-a[1]),(b[0],-b[1])) for a,b in zip(e[:-1],e[1:])]
    return L
W=json.load(open(f'{S}/walls.json')); P,A,I=smp([(w['a'],w['b']) for w in W]); P=un(P)
near=cKDTree(F).query(P)[0]<4; print('model wall near scanned lines %.0f of %.0f m'%(near.sum()*.25,len(P)*.25)); P,A,I=P[near],A[near],I[near]
def s(n,P): d=dist(P,A,T,FA); r=[(d<t).mean()*100 for t in(.3,.5,1,2)]; print(f'{n:22s}',*(f'{x:.0f}' for x in r)); return r

def pr(n,P,A):
    d=dist(P,A,T,FA); v=[(d<t).mean()*100 for t in(.5,1,2)]; z=np.mean([[(dist(P+r*np.array([np.cos(q),np.sin(q)]),A,T,FA)<t).mean()*100 for t in(.5,1,2)] for r in(6,9) for q in np.radians(range(0,360,45))],0)
    print(f'{n:26s}{len(P)*.25:6.0f} m  '+' '.join(f'{x:3.0f} (random {y:2.0f})' for x,y in zip(v,z)))
WW=[W[k] for k in I]; key=np.array([w['key'] or '' for w in WW]); kd=np.array([w['kind'] for w in WW])
osm=np.char.startswith(key,'llaqta-terraces'); cast=np.char.startswith(key,'llaqta-cast')
print('share of length within .5/1/2 m of a parallel scanned wall')
pr('all walls',P,A); pr('  traced from the scan',P[cast],A[cast]); pr('  traced from OSM',P[osm],A[osm]); 
o=~osm&~cast; pr('  added by rules',P[o],A[o])
bl=[f['en'] for f in features() if f['layer']=='llaqta-buildings']; BP,BA,_=smp([((a[0],-a[1]),(b[0],-b[1])) for e in bl for a,b in zip(e[:-1],e[1:])]); BP=un(BP); m=cKDTree(F).query(BP)[0]<4; pr('house outlines',BP[m],BA[m])
from collections import Counter
print(Counter(k.split(':')[0] for k in key[o]).most_common(8))

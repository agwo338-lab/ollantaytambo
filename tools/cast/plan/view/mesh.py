import numpy as np, json, os, sys
S=sys.argv[1]; os.makedirs(f'{S}/web',exist_ok=True); P=json.load(open(f'{S}/plan.json')); W,H=P['W'],P['H']; x0,z0,x1,z1=P['box']; R=.2; F=np.fromfile(f'{S}/plan-ground.f32','<f4').reshape(H,W)
T=[]
# ground as cells' tops, stepped cells joined only when within 0.6 m
F2=F.copy()
for _ in range(4):
    n=np.isnan(F2); q=np.stack([np.roll(F2,s,(0,1)) for s in((0,1),(0,-1),(1,0),(-1,0))]); 
    m=np.where(np.isfinite(q),q,-1e9).max(0); F2[n&(m>-1e8)]=m[n&(m>-1e8)]
F2=np.where(np.isfinite(F2),F2,np.nanmin(F2)); X=x0+(np.arange(W)+.5)*R; Z=z0+(np.arange(H)+.5)*R
V=np.stack([np.broadcast_to(X,(H,W)),F2,np.broadcast_to(Z[:,None],(H,W))],-1).astype('f4')
a,b,c,d=V[:-1,:-1],V[:-1,1:],V[1:,:-1],V[1:,1:]; T.append(np.stack([a,c,b,b,c,d],2).reshape(-1,3))
def at(p): i=int(np.clip((p[0]-x0)/R,0,W-1)); j=int(np.clip((p[1]-z0)/R,0,H-1)); return F2[j,i]
def boxm(a,b,n,t,y0,y1):
    A=[a,b,b+n*t,a+n*t]; lo=[np.r_[p[0],y0,p[1]] for p in A]; up=[np.r_[p[0],y1,p[1]] for p in A]; q=[]
    for k in range(4): m=(k+1)%4; q+=[lo[k],lo[m],up[m],lo[k],up[m],up[k]]
    q+=[up[0],up[1],up[2],up[0],up[2],up[3]]; T.append(np.array(q,'f4'))
for s in P['walls']:
    a,b=np.array(s['a']),np.array(s['b']); l=np.linalg.norm(b-a); u=(b-a)/l; n=np.array([-u[1],u[0]])*s['up']; m=(a+b)/2
    ts=np.linspace(0,l,max(2,int(l/1.))); up=np.median([at(a+u*t+n*.9) for t in ts]); dn=np.median([at(a+u*t-n*.7) for t in ts])
    e=a-u*.02,b+u*.02
    if s['kind']=='retain': boxm(*e,n,.5,min(dn,s['foot'])-.3,max(up,s['foot']+.3)+.03)
    else: boxm(*e,n,.8,min(dn,s['foot'])-.3,s['top'])
np.vstack(T).astype('<f4').tofile(f'{S}/web/plan.f32')
C=[]
for k in range(48):
    p=np.load(f'{S}/cloud/{k}.npy'); m=(p[:,0]>x0)&(p[:,0]<x1)&(-p[:,1]>z0)&(-p[:,1]<z1); C.append(p[m])
C=np.vstack(C); C=C[np.random.default_rng(0).permutation(len(C))[:9_000_000]]; print(len(C)); I=np.clip((C[:,3]-np.percentile(C[:,3],2))/(np.percentile(C[:,3],98)-np.percentile(C[:,3],2)),0,1)
np.c_[C[:,0],C[:,2],-C[:,1],I].astype('<f4').tofile(f'{S}/web/cloud.f32')

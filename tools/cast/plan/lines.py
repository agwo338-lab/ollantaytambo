# Straight wall lines straight from the scan's vertical faces.
import numpy as np, json, sys, time
from scipy import ndimage as ni
from scipy.spatial import cKDTree
t0=time.time(); S=sys.argv[1]; R=.2; x0,z0,x1,z1=map(float,sys.argv[2].split(','))
g=np.load(f'{S}/grid.npz'); i0,i1=int((x0+190)/R),int((x1+190)/R); j0,j1=int((z0+200)/R),int((z1+200)/R)
run=g['run'][j0:j1,i0:i1]; foot=g['foot'][j0:j1,i0:i1]; top=g['top'][j0:j1,i0:i1]; lo=g['lo'][j0:j1,i0:i1]; hi=g['hi'][j0:j1,i0:i1]
jj,ii=np.nonzero(run>=5); P=np.c_[ii,jj]*R+R/2; Tt,Ft=top[jj,ii],foot[jj,ii]; T=cKDTree(P)
nb=T.query_ball_point(P,1.0); n=len(P); th=np.zeros(n); q=np.zeros(n)
for k,b in enumerate(nb):
    if len(b)<6: continue
    c=np.cov(P[b].T); w,v=np.linalg.eigh(c); th[k]=np.arctan2(v[1,1],v[0,1]); q[k]=1-w[0]/max(w[1],1e-9)
near=T.query_ball_point(P,.65); used=np.zeros(n,bool); segs=[]
ad=lambda a,b: abs((a-b+np.pi/2)%np.pi-np.pi/2)
for s in np.argsort(-q):
    if used[s] or q[s]<.85: continue
    mem=[s]; used[s]=True; h=0; c=P[s].copy(); a=th[s]; last=1
    while h<len(mem):
        for m in near[mem[h]]:
            if used[m] or q[m]<.6 or ad(th[m],a)>np.radians(16): continue
            d=P[m]-c
            if abs(-np.sin(a)*d[0]+np.cos(a)*d[1])>.3: continue
            used[m]=True; mem.append(m)
            if len(mem)>=1.4*last and len(mem)>5:
                last=len(mem); X=P[mem]; c=X.mean(0); w,v=np.linalg.eigh(np.cov(X.T)); a=np.arctan2(v[1,1],v[0,1])
        h+=1
    if len(mem)<6: continue
    X=P[mem]; c=X.mean(0); w,v=np.linalg.eigh(np.cov(X.T)); u=v[:,1]; t=(X-c)@u; lo_,hi_=t.min(),t.max()
    if hi_-lo_<1.2 or len(np.unique((t/R).round()))<.6*(hi_-lo_)/R: continue
    segs.append(dict(c=c,u=u,t0=lo_,t1=hi_,mem=mem,foot=float(np.percentile(Ft[mem],20)),top=float(np.percentile(Tt[mem],80))))
print(len(segs),'raw lines',round(sum(s['t1']-s['t0'] for s in segs)),'m',round(time.time()-t0,1),'s')
# side of each: the ground 0.5-1.3 m to the left and right
def side(s,sg):
    u=s['u']; nrm=np.array([-u[1],u[0]])*sg; t=np.arange(s['t0'],s['t1'],R); v=[]
    for d in(.5,.7,.9,1.1,1.3):
        p=(s['c']+t[:,None]*u+nrm*d)/R; a=p[:,0].astype(int); b=p[:,1].astype(int); ok=(a>=0)&(b>=0)&(a<lo.shape[1])&(b<lo.shape[0]); v.append(lo[b[ok],a[ok]])
    v=np.concatenate(v); v=v[np.isfinite(v)]; return float(np.median(v)) if len(v)>=5 else None
for s in segs:
    L,Rr=side(s,1),side(s,-1); s['L'],s['R']=L,Rr; H=s['top']-s['foot']
    kind='?'
    if L is not None and Rr is not None:
        d=abs(L-Rr); kind='retain' if d>.5*H and d>.4 else 'free'
    elif L is not None or Rr is not None:
        y=L if L is not None else Rr; kind='retain' if y>s['foot']+.6*H else '?'
    s['kind']=kind
from collections import Counter
print({k:(sum(1 for s in segs if s['kind']==k),round(sum(s['t1']-s['t0'] for s in segs if s['kind']==k))) for k in('retain','free','?')})
O=[dict(a=[float(v) for v in s['c']+s['t0']*s['u']+[x0,z0]],b=[float(v) for v in s['c']+s['t1']*s['u']+[x0,z0]],foot=s['foot'],top=s['top'],L=s['L'],R=s['R'],kind=s['kind']) for s in segs]
json.dump(O,open(f'{S}/segs-all.json','w')); print(round(time.time()-t0,1),'s')

import numpy as np, sys
from multiprocessing import Pool
S=sys.argv[1]; R=0.2; X0,N1=-190.,200.; W,H=2210,3180; ZB=0.1; Z0=2300.
def f(k):
    p=np.load(f'{S}/cloud/{k}.npy'); i=((p[:,0]-X0)/R).astype(np.int64); j=((N1-p[:,1])/R).astype(np.int64); z=((p[:,2]-Z0)/ZB).astype(np.int64)
    ok=(i>=0)&(i<W)&(j>=0)&(j<H)&(z>=0)&(z<4096)
    key=((j[ok]*W+i[ok])<<12)|z[ok]
    u,c=np.unique(key,return_counts=True); return u,c
with Pool(4) as P: r=P.map(f,range(48),1)
u=np.concatenate([a for a,_ in r]); c=np.concatenate([b for _,b in r]); o=np.argsort(u,kind='stable'); u=u[o]; c=c[o]
st=np.r_[0,np.nonzero(np.diff(u))[0]+1]; n=np.add.reduceat(c,st); u=u[st]
keep=n>=2; u=u[keep]; n=n[keep]
cell=u>>12; z=u&4095
st=np.r_[0,np.nonzero(np.diff(cell))[0]+1]; en=np.r_[st[1:],len(u)]
lo=np.full(W*H,np.nan,np.float32); hi=lo.copy(); nb=np.zeros(W*H,np.uint8); cnt=np.zeros(W*H,np.int32); run=np.zeros(W*H,np.uint8); fz=lo.copy(); ft=lo.copy()
cc=cell[st]; lo[cc]=Z0+z[st]*ZB+ZB/2; hi[cc]=Z0+z[en-1]*ZB+ZB/2; nb[cc]=np.minimum(255,en-st); cnt[cc]=np.add.reduceat(n,st)
# longest run of occupied height bins (gaps of one allowed): a vertical face
brk=np.r_[True,(cell[1:]!=cell[:-1])|(z[1:]-z[:-1]>2)]; rs=np.nonzero(brk)[0]; re=np.r_[rs[1:],len(u)]
L=re-rs; rc=cell[rs]; o=np.lexsort((L,rc)); rc=rc[o]; last=np.r_[rc[1:]!=rc[:-1],True]; k=o[last]
run[cell[rs[k]]]=np.minimum(255,z[re[k]-1]-z[rs[k]]+1); fz[cell[rs[k]]]=Z0+z[rs[k]]*ZB; ft[cell[rs[k]]]=Z0+(z[re[k]-1]+1)*ZB
np.savez(f'{S}/grid.npz',lo=lo.reshape(H,W),hi=hi.reshape(H,W),nb=nb.reshape(H,W),cnt=cnt.reshape(H,W),run=run.reshape(H,W),foot=fz.reshape(H,W),top=ft.reshape(H,W))
print('cells seen',np.isfinite(lo).mean(),'face cells',(run>=6).sum()*R*R,'m2 plan')

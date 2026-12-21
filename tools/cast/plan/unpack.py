import sys, os, numpy as np, pandas as pd, io
sys.path.insert(0,'tools/cast')
import cloud
from multiprocessing import Pool
SRC='data/raw/cast/tdar/x/Machu_Picchu_2005/Machu_Picchu_2005/MP2005_L2/MP2005_GR.txt'
S=sys.argv[1]; os.makedirs(f'{S}/cloud',exist_ok=True); M=cloud.matrix(cloud.load_reg()); size=os.path.getsize(SRC); N=48
BOX=(-190.,-436.,252.,200.)
def work(k):
    a,b=size*k//N,size*(k+1)//N
    with open(SRC,'rb') as f:
        if a: f.seek(a-1); f.readline()
        a=f.tell(); 
        if a>=b: return 0
        f.seek(b-1); f.readline(); e=f.tell(); f.seek(a); buf=f.read(e-a)
    d=pd.read_csv(io.BytesIO(buf),sep=' ',header=None,engine='c',dtype=np.float32,skipinitialspace=True).to_numpy()
    p=d[:,:3].astype(np.float64)@M[:,:3].T+M[:,3]
    m=(p[:,0]>=BOX[0])&(p[:,0]<BOX[2])&(p[:,1]>=BOX[1])&(p[:,1]<BOX[3])
    np.save(f'{S}/cloud/{k}.npy',np.c_[p[m],d[m,3] if d.shape[1]>3 else 0].astype(np.float32))
    return int(m.sum()),len(d)
with Pool(4) as p: r=p.map(work,range(N),1)
print(sum(x[0] for x in r),sum(x[1] for x in r))

from p_common import *
from scipy.spatial import cKDTree
B=np.load('brush0.npz'); h=B['h']; x=B['i']+.5+X0; z=B['j']+.5+Z0; tr=np.load(S+'geo/trees.npy'); d,_=cKDTree(tr[:,:2]).query(np.c_[x,z],workers=4); ok=(d>1.6)&(h>.55); x,z,h,gr=x[ok],z[ok],h[ok],B['gr'][ok]; rng=np.random.default_rng(8)
o=np.argsort(-h+rng.random(len(h))*.5); x,z,h,gr=x[o],z[o],h[o],gr[o]; key=(x//2.2).astype('i8')*100000+(z//2.2).astype('i8'); _,f=np.unique(key,return_index=True); x,z,h,gr=x[f],z[f],h[f],gr[f]            # one to every two metres
fir=(gr>.035)&(h>1.15)&(rng.random(len(h))<.8); print('brush',len(h),'little firs',fir.sum()); p=(h>.8)|(rng.random(len(h))<.4); x,z,h,fir=x[p],z[p],h[p],fir[p]; o=np.lexsort((x//32,z//32)); x,z,h,fir=x[o],z[o],h[o],fir[o]; x=x+rng.uniform(-.5,.5,len(x)); z=z+rng.uniform(-.5,.5,len(z))
u=lambda v,lo_,s:np.clip(np.round((v-lo_)/s),0,65535).astype('<u2'); a_,b_=u(x,X0,.0625),u(z,Z0,.0725); by=lambda v:v.astype('u1').tobytes()
open(O+'/brush.bin','wb').write(K.gz(np.uint32(len(x)).tobytes()+by(a_&255)+by(a_>>8)+by(b_&255)+by(b_>>8)+by(np.clip(np.round(h*50),1,255))+by(fir))); print('kept',len(x),'firs',fir.sum(),'file',sz('brush.bin'),'%.0fs'%(time.time()-t0))

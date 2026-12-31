"""Bushes, stumps and little trees under four metres that the laser saw in the open, each at its own height above the ground."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,time; from scipy import ndimage as nd
S=WORK; t0=time.time(); wx0,wx1,wz0,wz1=-1728,1728,-2048,2560; H,W=wz1-wz0,wx1-wx0
D=np.load(S+'geo/dem1.npy')[wz0+2816:wz1+2816,wx0+2560:wx1+2560]; tp=np.load(S+'geo/top.npz'); T=tp['top'][wz0+2816:wz1+2816,wx0+2560:wx1+2560]; cls=tp['cls'][wz0+2816:wz1+2816,wx0+2560:wx1+2560]; chm=np.load(S+'geo/chm.npy'); v=np.where((T<-1e8)|(cls==6),0,T-D)
gy,gx=np.gradient(nd.gaussian_filter(D,1)); sl=np.hypot(gx,gy); near=nd.maximum_filter(chm,7)>4.5; T3=np.load(S+'bake/terrain.npz'); up=lambda a:nd.zoom(a,1.5,order=1)[:H,:W]; g=up(T3['g']); p=up(T3['p'])
m=(v==nd.maximum_filter(v,3))&(v>.45)&(v<4.2)&~near&(sl<1.05)&(g<.4)&(p<.2); j,i=np.where(m); h=v[j,i]; print('spots',len(h),'by height',np.histogram(h,[.45,.8,1.2,1.8,2.5,4.2])[0])
R=np.load(S+'geo/naip.npy'); a=R[np.clip(((j+wz0+1792+.5)*1.5).astype(int),0,R.shape[0]-1),np.clip(((i+wx0+1536+.5)*1.5).astype(int),0,R.shape[1]-1)].astype('f4'); gr=(a[:,1]-a[:,0])/(a.sum(1)+1); print('greenness',np.percentile(gr,[5,25,50,75,95]).round(3)); tr=np.load(S+'geo/trees.npy'); print('trees now',tr.shape,np.histogram(tr[:,2],[0,1.5,2.5,3.5,5,10,60])[0]); np.savez_compressed('brush0.npz',i=i,j=j,h=h.astype('f4'),gr=gr.astype('f4'),rgb=a.astype('u1')); print('%.0fs'%(time.time()-t0))

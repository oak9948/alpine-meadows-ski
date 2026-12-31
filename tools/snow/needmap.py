"""How deep the snow must be to bury each 1.5 m of the hill: laser shape for the detail, satellite passes for how much shows at each depth."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json,time; from scipy import ndimage as nd; from scipy.special import ndtr
S=WORK; t0=time.time(); G=nd.gaussian_filter
wx0,wx1,wz0,wz1=-1728,1728,-2048,2560; W,H=wx1-wx0,wz1-wz0; C=1.5; N,M=int(W/C),int(H/C)
D=np.load(S+'geo/dem1.npy')[wz0+2816:wz1+2816,wx0+2560:wx1+2560].astype('f4'); chm=np.load(S+'geo/chm.npy').astype('f4')
T=np.load(S+'geo/top.npz')['top'][wz0+2816:wz1+2816,wx0+2560:wx1+2560]; veg=np.clip(np.where(T<-1e8,0,T-D),0,40)
rng=np.random.default_rng(5); n=lambda s:(lambda a:(a-a.mean())/a.std())(G(rng.standard_normal((H,W)).astype('f4'),s))
gy,gx=np.gradient(G(D,1)); sl=np.hypot(gx,gy); gy,gx=np.gradient(G(D,4)); sl4=np.hypot(gx,gy); convex=D-G(D,12)
hold_=(1-np.clip((sl4-.75)/.75,0,.93))*np.clip(1.05-convex*.05,.35,1.5)       # share of the snowfall that stays on this slope
stand=D-G(D,3.2); rough=np.sqrt(np.maximum(0,G((D-G(D,2))**2,2.5)))
low=np.where((veg>.25)&(veg<2.4),veg,0); low=nd.grey_dilation(low,3)*.9; low[nd.maximum_filter(chm,5)>3]*=.25   # brush and stones the laser saw, away from tree crowns
phys=np.maximum((stand+.13)/hold_,np.where(sl>1.12,np.clip((sl-1.12)/.45,0,1)*np.clip(.35+rough*2.4,0,1.15)*9,0)); phys=np.maximum(phys,low*.62)
z=stand/.45+np.clip((sl-.55)/.45,0,1.6)*.9+np.clip(low,0,1.6)*.8+rough*1.2+n(2.2)*.35+n(7)*.25
s=7.; mu=G(z,s); sd=np.sqrt(np.maximum(G(z*z,s)-mu*mu,.02)); q=1-ndtr((z-mu)/sd)                             # 0 = first to show, 1 = last
c=np.load('curves.npz'); E,kn=c['E'].copy(),c['kn']; can=c['can']
for i in range(len(kn)): E[i]=np.where(can>.12,nd.median_filter(E[i],5),nd.median_filter(E[i],3)*.5+E[i]*.5)
bias=.010*np.exp(-kn/1.5)+.004; E=np.maximum(E-bias[:,None,None],0); E=np.minimum.accumulate(E,0)
zz=(np.arange(H)+.5+wz0+2120)/10-.5; xx=(np.arange(W)+.5+wx0+1800)/10-.5; gz,gxx=np.meshgrid(zz,xx,indexing='ij'); U=np.stack([nd.map_coordinates(e,[gz,gxx],order=1,mode='nearest').astype('f4') for e in E])
need=np.where(q<U[-1],kn[-1]+(1-q/np.maximum(U[-1],1e-4))*1.8,0).astype('f4')
for i in range(len(kn)-1,0,-1): f=(U[i-1]-q)/np.maximum(U[i-1]-U[i],1e-5); m=(q>=U[i])&(q<U[i-1]); need=np.where(m,kn[i-1]+np.clip(f,0,1)*(kn[i]-kn[i-1]),need)
m=q>=U[0]; need=np.where(m,kn[0]*np.clip((1-q)/np.maximum(1-U[0],1e-3),0,1),need)
sat=need.copy(); need=np.maximum(sat*.92,np.clip(phys,0,9)); need=np.where(sl4>1.5,np.maximum(need,6),need)
np.savez_compressed('need1m.npz',need=need.astype('f2'),sat=sat.astype('f2'),phys=np.clip(phys,0,9).astype('f2'),veg=low.astype('f2'),hold=hold_.astype('f2'))
for d in (.3,.5,.8,1.2,1.8,2.6,4): print('depth %.1f m: showing %.2f%% of the hill, satellites alone %.2f%%, shape alone %.2f%%'%(d,(need>d).mean()*100,(sat>d).mean()*100,(phys>d).mean()*100))
print('%.0fs'%(time.time()-t0))

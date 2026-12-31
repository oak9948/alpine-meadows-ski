"""For every ten-metre cell: how much snow the ground needs before it disappears, from 248 satellite passes."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import json,numpy as np,time; from scipy import ndimage as nd; from PIL import Image
t0=time.time(); S=WORK; D=np.load('stack.npz'); A=D['a'].astype('f4'); off=D['off']; P=json.load(open('pick.json'))
A=np.where(off[:,None,None,None]>0,A,A)/1e4                       # reflectance
g,sw,r,n,b=[A[:,i] for i in range(5)]; nd_=(g-sw)/np.maximum(g+sw,1e-3); vi=(n-r)/np.maximum(n+r,1e-3)
dark=(g<.03)
fsc=np.clip((nd_-.05)/.55,0,1)*np.clip((g-.04)/.10,0,1); fsc[dark]=np.clip((nd_[dark]-.2)/.5,0,1)
nz,nx=g.shape[1:]; C=10; X0,Z0=-1800,-2120
dem=np.load(S+'geo/dem1.npy'); zz,xx=np.meshgrid((np.arange(nz)+.5)*C+Z0,(np.arange(nx)+.5)*C+X0,indexing='ij'); el=nd.map_coordinates(nd.uniform_filter(dem,10),[zz+2816-.5,xx+2560-.5],order=1,mode='nearest')
d7=np.array([p['d784'] for p in P])*.0254; d8=np.array([p['d848'] for p in P])*.0254; k=np.clip((el-2057)/(2441-2057),-.4,1.5)
H=d8[:,None,None]+(d7-d8)[:,None,None]*k; H=np.maximum(H,0)
melt=np.array([p['melt'] for p in P]); sn=np.array([p['snow'] for p in P])
np.savez_compressed('fsc.npz',fsc=(fsc*255).astype('u1'),H=H.astype('f2'),el=el.astype('f4'),melt=melt)
W=(melt==0)&(np.maximum(d7,d8)>.08); print('winter passes',W.sum(),'melt',((melt==1)&(np.maximum(d7,d8)>.08)).sum())
edges=[.1,.3,.5,.75,1,1.4,1.9,2.6,5]; 
for tag,M in(('winter',W),('melt',(melt==1)&(np.maximum(d7,d8)>.08))):
    f,h=fsc[M],H[M]; out=[]
    for a,c in zip(edges,edges[1:]):
        m=(h>=a)&(h<c); q=np.where(m,f,np.nan); out.append((a,c,int(m.sum()/f[0].size*1),round(float(np.nanmean(q)),3)))
    print(tag,out)
print('%.0fs'%(time.time()-t0))

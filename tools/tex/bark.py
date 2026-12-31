"""Conifer bark, painted from scratch: long furrows, plates that split and flake, in a tile 0.6 m wide and 2.4 m tall."""
import numpy as np,sys
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
W,H=256,1024; r=np.random.default_rng(8); y,x=np.mgrid[0:H,0:W].astype('f4')
def nz(sx,sy,seed): g=gf(np.random.default_rng(seed).standard_normal((H,W)),(sy,sx),mode='wrap'); return g/g.std()
def worley(nx,ny,seed,wx,wy,st): # plates: distance to the nearest edge between cells, stretched along the trunk
    q=np.random.default_rng(seed); cw,ch=W/nx,H/ny; X=x+wx; Y=y+wy; ci=np.floor(X/cw).astype(int); cj=np.floor(Y/ch).astype(int); P=q.random((ny,nx,2))*.8+.1; V=q.random((ny,nx)); d1=np.full((H,W),1e9); d2=d1.copy(); v=np.zeros((H,W))
    for dj in(-1,0,1):
        for di in(-1,0,1):
            i=ci+di; j=cj+dj; p=P[j%ny,i%nx]; dx=(i+p[...,0])*cw-X; dy=((j+p[...,1])*ch-Y)*st; d=np.hypot(dx,dy); near=d<d1; d2=np.where(near,d1,np.minimum(d2,d)); v=np.where(near,V[j%ny,i%nx],v); d1=np.where(near,d,d1)
    return d2-d1,v
wx=nz(7,34,1)*5+nz(2.5,10,2)*1.6; wy=nz(10,20,3)*10
e1,v1=worley(9,8,4,wx,wy,.21); e2,v2=worley(17,30,5,wx*1.1,wy*.8,.42); e3,v3=worley(34,74,6,wx*.8,wy*.6,.55)
s=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1))
fw=np.clip(1+.55*nz(9,40,21),.25,2.4); furrow=s(.1,5.2*fw,e1); crack=s(0,3.0*np.clip(1+.6*nz(6,20,22),.2,2.5),e2); flake=s(0,2.0,e3)
h=furrow*(.60+.20*v1+.34*(crack-.6)+.12*(v2-.5)+.18*(flake-.6)+.10*(v3-.5))+.03*nz(.8,3.2,7)*furrow+.02*nz(.7,.7,9); h=np.clip(h,0,1)
plate=np.stack([.300+.075*v2+.06*v3,.196+.050*v2+.045*v3,.130+.036*v2+.038*v3],-1); grey=np.stack([.250,.228,.205],0)*np.ones_like(plate); k=np.clip(.46+.30*nz(26,60,11)*.6+.35*(v1-.5),0,.85)[...,None]; c=plate*(1-k)+grey*k
c=c*(.22+1.02*h)[...,None]; deep=np.array([.078,.050,.036]); c=deep*(1-furrow[...,None])+c*furrow[...,None]; c*=1+.10*nz(1.0,5,12)[...,None]*furrow[...,None]
Image.fromarray((np.clip(c*1.75,0,1)**.4545*255+.5).astype('u1')).save(sys.argv[1]+'/bark.webp',quality=84,method=6)

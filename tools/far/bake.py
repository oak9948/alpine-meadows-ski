import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,tifffile,sys,glob,math,warnings; warnings.filterwarnings('ignore')
from scipy import ndimage as nd; from PIL import Image
S=WORK; sys.path.insert(0,S+'bake'); import pack as K
A=np.zeros((1344,1344),'f4')
for i,(b,a) in enumerate([(0,0),(0,1),(1,0),(1,1)]): A[b*672:b*672+672,a*672:a*672+672]=tifffile.imread(S+f'far/t/mid{i}.tif')
def at(a,half,X,Z,o=1): n=a.shape[0]; return nd.map_coordinates(a,[(Z+half)/(2*half)*n-.5,(X+half)/(2*half)*n-.5],order=o,mode='nearest')
g=lambda half,n:np.meshgrid(*[((np.arange(n)+.5)/n*2-1)*half]*2)
md=nd.median_filter(A,5); bad=nd.binary_dilation(np.abs(A-md)>45,iterations=2); print('spikes',int(bad.sum())); A=np.where(bad,nd.median_filter(A,9),A)
X,Z=g(10240,1280); mid=at(A,10752,X,Z)
n=2**10; T={}
for f in glob.glob(S+'far/t/10_*.png'):
    _,x,y=f[:-4].split('/')[-1].split('_'); a=np.asarray(Image.open(f).convert('RGB')).astype('f4'); T[int(x),int(y)]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
xs=sorted({k[0] for k in T}); ys=sorted({k[1] for k in T}); F=np.block([[T[x,y] for x in xs] for y in ys])
X,Z=g(51200,1024); lo=X/86435-120.2375; la=np.radians(39.1545-Z/111018); px=((lo+180)/360*n-xs[0])*256; py=((1-np.arcsinh(np.tan(la))/np.pi)/2*n-ys[0])*256
far=nd.map_coordinates(nd.gaussian_filter(F,.6),[py-.5,px-.5],order=1,mode='nearest'); md=nd.median_filter(far,5); bad=nd.binary_dilation(np.abs(far-md)>240,iterations=1); print('far spikes',int(bad.sum())); far=np.where(bad,md,far); print('mid',mid.min(),mid.max(),'far',far.min(),far.max())
def look(a,H,half,az,el,b=None,azb=0,elb=0):
    N=a.shape[0]; X,Z=g(half,N); h=at(nd.gaussian_filter(H,.7),half,X,Z); d=2*half/N; gy,gx=np.gradient(h,d); nn=1/np.sqrt(1+gx**2+gy**2)
    def norm(R,az,el):
        s=(math.sin(math.radians(az))*math.cos(math.radians(el)),math.sin(math.radians(el)),-math.cos(math.radians(az))*math.cos(math.radians(el))); c=np.clip((-gx*s[0]+s[1]-gy*s[2])*nn,0,1)/s[1]; R=R/1e4; return R/(.16+.84*np.clip(c,.05,1.5))[...,None],c
    R,c=norm(a,az,el)
    if b is not None:
        R2,c2=norm(b,azb,elb); m=(a.max(2)<.6); R[m]=R2[m]; c[m]=c2[m]; void=m&(b.max(2)<.6)
    else: void=a.max(2)<.6
    L=R[...,:3].mean(2); nds=(R[...,1]-R[...,3])/(R[...,1]+R[...,3]+1e-3); t=lambda e0,e1,x:(lambda u:u*u*(3-2*u))(np.clip((x-e0)/(e1-e0),0,1))
    slope=np.hypot(gx,gy); water=(L<.055)&(slope<.03)&(nds>.05)|((np.abs(h-1898)<3.5)&(X>6000)&(L<.2)); water=nd.binary_opening(nd.binary_closing(water,iterations=2),iterations=2)&~void
    # snow stays snow in the shade; what is dark in both is forest; what never was white is rock or sagebrush
    tree=1-t(.05,.72,L); tree=np.where((c<.3)&(nds>.82),tree*.35,tree); bare=(1-t(-.05,.22,nds))*(L>.05)
    if void.any(): hn=np.clip((2450-h)/500,0,1); tree[void]=(.35+.5*hn)[void]; bare[void]=0; R[void]=.2
    snow=np.array([.90,.93,.97]); wood=np.array([.045,.066,.06]); col=snow*(1-tree[...,None])+wood*tree[...,None]; col=col*(1-bare[...,None])+np.clip(R[...,:3],.04,.6)*bare[...,None]
    col[water]=[.012,.045,.085]; return col,water,tree
def srgb(c): return np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
a=np.load(S+'far/s2a.npz'); b=np.load(S+'far/s2b.npz')
cm,wm,tm=look(a['mid'],mid,10240,152,46); cf,wf,tf=look(a['far'],far,51200,152,46,b['far'],159,35)
for nme,c in(('mid',cm),('far',cf)): im=Image.fromarray((srgb(c)*255+.5).astype('u1')); im.save(S+f'far/{nme}.webp',quality=82,method=6); im.resize((1000,1000),Image.LANCZOS).save(S+f'far/{nme}_c.png')
X,Z=g(10240,1280); lake=at(wm.astype('f4'),10240,X,Z)>.5; X,Z=g(51200,1024); lakef=at(wf.astype('f4'),51200,X,Z)>.5
tahoe=far[lakef&(np.abs(far-1897)<6)]; print('Tahoe level',np.median(tahoe))
mid[lake&(np.abs(mid-1898)<6)]=1896.5; far[lakef&(np.abs(far-1898)<8)]=1896.5
np.savez_compressed(S+'far/geo.npz',mid=mid.astype('f4'),far=far.astype('f4'),lake=lake,lakef=lakef,tm=tm.astype('f4'))
import os
print({k:round(len(K.gz(v))/1e6,2) for k,v in dict(mid=K.pack(mid,.1),far=K.pack(far,.5)).items()},{k:round(os.path.getsize(S+f'far/{k}.webp')/1e6,2) for k in('mid','far')})
h=np.load(S+'bake/terrain.npz'); hh=h['h']; print({s:round(len(K.gz(K.pack(hh,s)))/1e6,2) for s in(.02,.03,.04)},{k:round(len(K.gz(K.pack8(h[k])))/1e6,2) for k in 'gmp'},'rock',round(len(K.gz(K.pack8(h['rock'])))/1e6,2))

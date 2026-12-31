import json,numpy as np,rasterio,warnings,concurrent.futures as cf,time,os
from rasterio.warp import transform; from scipy import ndimage as nd; from rasterio.windows import Window
warnings.filterwarnings('ignore'); X0,X1,Z0,Z1=-1800,1800,-2120,2600; C=10; nx,nz=(X1-X0)//C,(Z1-Z0)//C
IT={q['id']:q for q in json.load(open('items.json'))}; P=json.load(open('pick.json'))
x=(np.arange(nx)+.5)*C+X0; z=(np.arange(nz)+.5)*C+Z0; X,Z=np.meshgrid(x,z); lo,la=X/86435.-120.2375,39.1545-Z/111018.
def read(j):
    t,k,href=j
    for a in range(4):
        try:
            with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=3,GDAL_HTTP_RETRY_DELAY=1), rasterio.open(href) as d:
                g=GR.get(d.transform.a); 
                if g is None:
                    ex,ey=transform('EPSG:4326',d.crs,lo.ravel(),la.ravel()); inv=~d.transform; c=np.array([inv.a*np.array(ex)+inv.b*np.array(ey)+inv.c,inv.d*np.array(ex)+inv.e*np.array(ey)+inv.f]).reshape(2,nz,nx); GR[d.transform.a]=g=c
                c0,r0=int(g[0].min())-2,int(g[1].min())-2; w=Window(c0,r0,int(g[0].max())-c0+3,int(g[1].max())-r0+3); A=d.read(1,window=w).astype('f4')
            return j,nd.map_coordinates(A,[g[1]-r0-.5,g[0]-c0-.5],order=1,mode='nearest')
        except Exception as e: err=e; time.sleep(1+a)
    return j,None
GR={}; B=('green','swir16','red','nir','blue'); J=[(r['t'],k,IT[r['id']]['a'][k]) for r in P for k in B]; t0=time.time(); read(J[0]); read(J[1])
out=np.zeros((len(P),len(B),nz,nx),'f4'); ix={r['t']:i for i,r in enumerate(P)}; bad=0
with cf.ThreadPoolExecutor(28) as p:
    for (t,k,h),a in p.map(read,J):
        if a is None: bad+=1; out[ix[t],B.index(k)]=np.nan
        else: out[ix[t],B.index(k)]=a
off=[IT[r['id']]['off'] for r in P]; np.savez_compressed('stack.npz',a=out.astype('f2') if 0 else np.nan_to_num(out).astype('u2'),off=np.array([1 if o else 0 for o in off])); print(out.shape,'bad',bad,'%.0fs'%(time.time()-t0),'offset flags',sum(1 for o in off if o))

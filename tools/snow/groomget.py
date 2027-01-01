"""Downloads those of the dry-spell passes that the snow map did not already need."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import json,numpy as np,rasterio,warnings,concurrent.futures as cf,time
from rasterio.warp import transform; from scipy import ndimage as nd; from rasterio.windows import Window
warnings.filterwarnings('ignore'); S=WORK
X0,X1,Z0,Z1=-1800,1800,-2120,2600; C=10; nx,nz=(X1-X0)//C,(Z1-Z0)//C
IT={q['id']:q for q in json.load(open(S+'snow/items.json'))}; P0={p['t'] for p in json.load(open(S+'snow/pick.json'))}; P=[q for q in json.load(open('dry.json')) if q[0] not in P0]
x=(np.arange(nx)+.5)*C+X0; z=(np.arange(nz)+.5)*C+Z0; X,Z=np.meshgrid(x,z); lo,la=X/86435.-120.2375,39.1545-Z/111018.
GR={}
def read(j):
    t,k,href=j; err=None
    for a in range(4):
        try:
            with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=3,GDAL_HTTP_RETRY_DELAY=1), rasterio.open(href) as d:
                g=GR.get(d.transform.a)
                if g is None:
                    ex,ey=transform('EPSG:4326',d.crs,lo.ravel(),la.ravel()); inv=~d.transform; g=np.array([inv.a*np.array(ex)+inv.b*np.array(ey)+inv.c,inv.d*np.array(ex)+inv.e*np.array(ey)+inv.f]).reshape(2,nz,nx); GR[d.transform.a]=g
                c0,r0=int(g[0].min())-2,int(g[1].min())-2; w=Window(c0,r0,int(g[0].max())-c0+3,int(g[1].max())-r0+3); A=d.read(1,window=w).astype('f4')
            return j,nd.map_coordinates(A,[g[1]-r0-.5,g[0]-c0-.5],order=1,mode='nearest')
        except Exception as e: err=e; time.sleep(1+a)
    print('bad',t,k,err); return j,None
B=('green','swir16','red','nir','blue'); J=[(r[0],k,IT[r[6]]['a'][k]) for r in P for k in B]; t0=time.time(); read(J[0]); read(J[1])
out=np.zeros((len(P),5,nz,nx),'f4'); ix={r[0]:i for i,r in enumerate(P)}
with cf.ThreadPoolExecutor(20) as p:
    for (t,k,h),a in p.map(read,J):
        if a is not None: out[ix[t],B.index(k)]=a
np.savez_compressed('stack2.npz',a=np.nan_to_num(out).astype('u2'),t=np.array([r[0] for r in P])); print(out.shape,'%.0fs'%(time.time()-t0))

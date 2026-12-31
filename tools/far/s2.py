import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import json,urllib.request,numpy as np,rasterio,warnings,concurrent.futures as cf
from rasterio.warp import transform; from rasterio.enums import Resampling; warnings.filterwarnings('ignore')
S=WORK
import sys
it=json.loads(urllib.request.urlopen('https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/'+sys.argv[1],timeout=60).read())
print('offset applied',it['properties'].get('earthsearch:boa_offset_applied'),[ (k,it['assets'][k]['href'][-22:]) for k in('red','green','blue','nir','swir16')])
def grid(cx,cz,half,n): c=(np.arange(n)+.5)/n*2*half-half; X,Z=np.meshgrid(c+cx,c+cz); return X/86435.-120.2375,39.1545-Z/111018.
def fetch(k,half,n,cx=0,cz=0):
    with rasterio.open(it['assets'][k]['href']) as d:
        lo,la=grid(cx,cz,half,n); st=max(1,n//64); ix=np.r_[np.arange(0,n,st),n-1]; lo2,la2=lo[np.ix_(ix,ix)],la[np.ix_(ix,ix)]
        x,y=transform('EPSG:4326',d.crs,lo2.ravel(),la2.ravel()); r,c=~d.transform*(np.array(x),np.array(y)) if 0 else (None,None)
        inv=~d.transform; px=np.array([inv*(a,b) for a,b in zip(x,y)]).reshape(*lo2.shape,2)
        x0,x1=int(px[...,0].min())-4,int(px[...,0].max())+4; y0,y1=int(px[...,1].min())-4,int(px[...,1].max())+4; f=max(1,(x1-x0)/n*1.0); w=rasterio.windows.Window(x0,y0,x1-x0,y1-y0); o=(int((y1-y0)/f),int((x1-x0)/f))
        a=d.read(1,window=w,out_shape=o,resampling=Resampling.average,boundless=True,fill_value=0).astype('f4')
        from scipy import ndimage as nd
        u=np.interp(np.arange(n),ix,np.arange(len(ix))); zz,xx=np.meshgrid(u,u,indexing='ij')
        P=[nd.map_coordinates(px[...,q],[np.clip(zz,0,px.shape[0]-1),np.clip(xx,0,px.shape[1]-1)],order=1) for q in(0,1)]
        return nd.map_coordinates(a,[(P[1]-y0)/f-.5,(P[0]-x0)/f-.5],order=1,mode='nearest')
jobs=[(k,h,n) for h,n in((10240,2048),(51200,2048)) if (h>2e4 or sys.argv[2]=='a') for k in('red','green','blue','swir16')]
with cf.ThreadPoolExecutor(4) as p: R=list(p.map(lambda j:fetch(*j),jobs))
np.savez_compressed(S+f'far/s2{sys.argv[2]}.npz',**({'mid':np.dstack(R[:4]).astype('f4')} if sys.argv[2]=='a' else {}),far=np.dstack(R[-4:]).astype('f4')); print('ok'); sys.exit()
from PIL import Image
for n,a in(('mid',np.dstack(R[:3])),('far',np.dstack(R[4:7]))): Image.fromarray((np.clip(a/1e4,0,1)**.55*255).astype('u1')).resize((1000,1000),Image.LANCZOS).save(S+f'far/{n}.png'); print(n,np.percentile(a,[1,50,99]))

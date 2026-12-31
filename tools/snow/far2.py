"""Pull one more Sentinel-2 pass for the scenery beyond the resort: thin snow, 16 December 2026."""
import json,numpy as np,rasterio,warnings,concurrent.futures as cf,time; from rasterio.warp import transform; from rasterio.enums import Resampling; from scipy import ndimage as nd
warnings.filterwarnings('ignore'); IT=[q for q in json.load(open('items.json')) if q['t']=='2026-12-16']; print([(q['id'],q['cc'],q['nod'],round(q['el'],1),round(q['az'])) for q in IT])
def grid(half,n): c=(np.arange(n)+.5)/n*2*half-half; X,Z=np.meshgrid(c,c); return X/86435.-120.2375,39.1545-Z/111018.
def fetch(j):
    q,k,half,n=j
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=3), rasterio.open(q['a'][k]) as d:
        lo,la=grid(half,n); st=max(1,n//64); ix=np.r_[np.arange(0,n,st),n-1]; lo2,la2=lo[np.ix_(ix,ix)],la[np.ix_(ix,ix)]; x,y=transform('EPSG:4326',d.crs,lo2.ravel(),la2.ravel()); inv=~d.transform; px=np.array([inv*(a,b) for a,b in zip(x,y)]).reshape(*lo2.shape,2)
        x0,x1=int(px[...,0].min())-4,int(px[...,0].max())+4; y0,y1=int(px[...,1].min())-4,int(px[...,1].max())+4; f=max(1,(x1-x0)/n); w=rasterio.windows.Window(x0,y0,x1-x0,y1-y0); a=d.read(1,window=w,out_shape=(int((y1-y0)/f),int((x1-x0)/f)),resampling=Resampling.average,boundless=True,fill_value=0).astype('f4')
        u=np.interp(np.arange(n),ix,np.arange(len(ix))); zz,xx=np.meshgrid(u,u,indexing='ij'); P=[nd.map_coordinates(px[...,q2],[np.clip(zz,0,px.shape[0]-1),np.clip(xx,0,px.shape[1]-1)],order=1) for q2 in(0,1)]; return j,nd.map_coordinates(a,[(P[1]-y0)/f-.5,(P[0]-x0)/f-.5],order=1,mode='constant',cval=0)
t0=time.time(); J=[(q,k,h,n) for q in IT for h,n in((10240,2048),(51200,2048)) for k in('red','green','blue','swir16')]
R={}
with cf.ThreadPoolExecutor(8) as p:
    for (q,k,h,n),a in p.map(fetch,J): R[(q['grid'],h,k)]=a
def join(h): 
    L=[np.dstack([R[(g,h,k)] for k in('red','green','blue','swir16')]) for g in sorted({q['grid'] for q in IT})]; o=L[0]
    for b in L[1:]: m=o.max(2)<1; o[m]=b[m]
    return o
np.savez('thin.npz',mid=join(10240),far=join(51200)); print('%.0fs'%(time.time()-t0),[round(float((np.load('thin.npz')[k].max(2)<1).mean()),3) for k in('mid','far')])

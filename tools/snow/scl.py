"""How clear is each satellite pass over the ski area itself? Reads only the scene-class pixels there."""
import json,numpy as np,rasterio,warnings,concurrent.futures as cf,time,os
from rasterio.warp import transform_bounds; from rasterio.windows import from_bounds,Window
warnings.filterwarnings('ignore'); os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MAX_RETRY='3',GDAL_HTTP_RETRY_DELAY='1',VSI_CACHE='TRUE')
W,E,S,N=[ -1700/86435-120.2375, 1700/86435-120.2375, 39.1545-2300/111018, 39.1545+1800/111018 ]
it=json.load(open('items.json')); by={}
for q in it:
    if q['grid']!='MGRS-10SGJ' or 'scl' not in q['a']: continue
    k=q['t']; o=by.get(k)
    if o is None or (q['nod'] or 0)<(o['nod'] or 0) or ((q['nod'] or 0)==(o['nod'] or 0) and q['id']>o['id']): by[k]=q
L=sorted(by.values(),key=lambda q:q['t']); print(len(L),'dates',flush=True)
def one(q):
    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=3,GDAL_HTTP_RETRY_DELAY=1), rasterio.open(q['a']['scl']) as d:
            b=transform_bounds('EPSG:4326',d.crs,W,S,E,N); w=from_bounds(*b,transform=d.transform).round_offsets().round_lengths(); a=d.read(1,window=w)
        c=np.bincount(a.ravel(),minlength=12)/a.size; return dict(t=q['t'],id=q['id'],cloud=round(float(c[8]+c[9]+c[10]+c[3]*0),3),nodata=round(float(c[0]+c[1]),3),snow=round(float(c[11]),3),shadow=round(float(c[2]+c[3]),3))
    except Exception as e: return dict(t=q['t'],id=q['id'],err=str(e)[:80])
t0=time.time()
with cf.ThreadPoolExecutor(24) as p: R=list(p.map(one,L))
json.dump(R,open('scl.json','w')); ok=[r for r in R if 'err' not in r]; print(len(ok),'read',len(R)-len(ok),'failed','%.0fs'%(time.time()-t0)); print('clear',sum(r['cloud']<.06 and r['nodata']<.01 for r in ok))

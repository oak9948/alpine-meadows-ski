# tiles of the 1 m USGS elevation model over a wide box, in the game's local metres
import sys,math,concurrent.futures as cf,urllib.request,urllib.parse,os
LON0,LAT0=-120.2375,39.1545; MLON,MLAT=86435.,111018.
X0,X1,Z0,Z1=-2560,2560,-2816,3328; T=1024; out='geo/dem'; os.makedirs(out,exist_ok=True)
jobs=[]
for z in range(Z0,Z1,T):
    for x in range(X0,X1,T): jobs.append((x,z))
def get(j):
    x,z=j; f=f'{out}/{x}_{z}.tif'
    if os.path.exists(f) and os.path.getsize(f)>100000: return f,'have'
    w=LON0+x/MLON; e=LON0+(x+T)/MLON; n=LAT0-z/MLAT; s=LAT0-(z+T)/MLAT
    u='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?'+urllib.parse.urlencode(dict(bbox=f'{w},{s},{e},{n}',bboxSR=4326,imageSR=4326,size=f'{T},{T}',format='tiff',pixelType='F32',interpolation='RSP_BilinearInterpolation',adjustAspectRatio='false',f='image'))
    for k in range(4):
        try:
            d=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'ski-map-research/1.0'}),timeout=60).read()
            if len(d)>100000: open(f,'wb').write(d); return f,len(d)
        except Exception as ex: err=str(ex)
    return f,'FAIL'
with cf.ThreadPoolExecutor(6) as p:
    for r in p.map(get,jobs): print(*r)

import urllib.request,urllib.parse,os,concurrent.futures as cf,math
os.makedirs('far/t',exist_ok=True); LON0,LAT0=-120.2375,39.1545; MLON,MLAT=86435.,111018.
def get(j):
    f,u=j
    if os.path.exists(f) and os.path.getsize(f)>2000: return f,'have'
    for k in range(4):
        try:
            d=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'ski-map-research/1.0'}),timeout=60).read()
            if len(d)>900: open(f,'wb').write(d); return f,len(d)
        except Exception as e: err=e
    return f,'FAIL'
J=[]
for i,(x,z) in enumerate([(-10752,-10752),(0,-10752),(-10752,0),(0,0)]):
    T=10752; b=f'{LON0+x/MLON},{LAT0-(z+T)/MLAT},{LON0+(x+T)/MLON},{LAT0-z/MLAT}'
    J.append((f'far/t/mid{i}.tif','https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?'+urllib.parse.urlencode(dict(bbox=b,bboxSR=4326,imageSR=4326,size='672,672',format='tiff',pixelType='F32',interpolation='RSP_BilinearInterpolation',adjustAspectRatio='false',f='image'))))
n=2**10; tx=lambda lo:(lo+180)/360*n; ty=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
for x in range(int(tx(LON0-54000/MLON)),int(tx(LON0+54000/MLON))+1):
    for y in range(int(ty(LAT0+54000/MLAT)),int(ty(LAT0-54000/MLAT))+1): J.append((f'far/t/10_{x}_{y}.png',f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/10/{x}/{y}.png'))
with cf.ThreadPoolExecutor(8) as p: R=list(p.map(get,J))
print(len(J),[r for r in R if r[1]=='FAIL'])

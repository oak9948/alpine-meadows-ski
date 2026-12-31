import json,urllib.request,sys,time
U='https://earth-search.aws.element84.com/v1/search'
def post(b):
    for k in range(6):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request(U,data=json.dumps(b).encode(),headers={'Content-Type':'application/json','User-Agent':'snow-map-research/1.0'}),timeout=60).read())
        except Exception as e: err=e; time.sleep(2+2*k)
    raise err
out={}; import concurrent.futures as cf
def yr(r):
    b={"collections":["sentinel-2-l2a"],"intersects":{"type":"Point","coordinates":[-120.2375,39.149]},"query":{"eo:cloud_cover":{"lt":40}},"limit":60,"datetime":r}; L=[]; page=0
    while True:
        d=post(b); L+=d['features']; nl=[l for l in d.get('links',[]) if l.get('rel')=='next']
        if not nl or not d['features'] or page>8: return L
        b=nl[0].get('body') or b; page+=1
R=[f'{y}-{a}T00:00:00Z/{y+(1 if c<a else 0)}-{c}T00:00:00Z' for y in range(2017,2027) for a,c in (('10-01','12-31'),('01-01','03-31'),('04-01','07-20'))]
with cf.ThreadPoolExecutor(4) as p:
    for L in p.map(yr,R):
        for f in L: out[f['id']]=dict(id=f['id'],t=f['properties']['datetime'][:10],cc=round(f['properties']['eo:cloud_cover'],1),grid=f['properties'].get('grid:code'),off=f['properties'].get('earthsearch:boa_offset_applied'),el=f['properties'].get('view:sun_elevation'),az=f['properties'].get('view:sun_azimuth'),nod=f['properties'].get('s2:nodata_pixel_percentage'),a={k:f['assets'][k]['href'] for k in('red','green','blue','nir','swir16','scl') if k in f['assets']})
o=sorted(out.values(),key=lambda q:q['t']); json.dump(o,open('items.json','w')); print(len(o),{q['grid'] for q in o},o[0]['t'],o[-1]['t'])

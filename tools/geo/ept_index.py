# which laser-survey blocks cover the ski area
import json,math,urllib.request,concurrent.futures as cf,sys
P='CA_SierraNevada_5_2022'; B=f'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/{P}/'
E=json.load(open(f'geo/ept_{P}.json')); b=E['bounds']; S=b[3]-b[0]
LON0,LAT0=-120.2375,39.1545; MLON,MLAT=86435.,111018.; R=6378137
def merc(x,z):
    lo=LON0+x/MLON; la=LAT0-z/MLAT; return math.radians(lo)*R, math.log(math.tan(math.pi/4+math.radians(la)/2))*R
x0,z0,x1,z1=map(float,sys.argv[1:5]); D=int(sys.argv[5])
mx0,my1=merc(x0,z0); mx1,my0=merc(x1,z1)
def hit(k):
    d,x,y,z=k; s=S/2**d; X=b[0]+x*s; Y=b[1]+y*s; return X<mx1 and X+s>mx0 and Y<my1 and Y+s>my0
keys={}
def load(k):
    u=B+'ept-hierarchy/'+'-'.join(map(str,k))+'.json'
    for i in range(4):
        try: return json.loads(urllib.request.urlopen(u,timeout=40).read())
        except Exception as e: err=e
    raise err
todo=[(0,0,0,0)]
with cf.ThreadPoolExecutor(16) as p:
    while todo:
        nx=[]
        for h in p.map(load,todo):
            for ks,n in h.items():
                k=tuple(map(int,ks.split('-')))
                if k[0]>D or not hit(k): continue
                if n==-1: nx.append(k)
                elif n>0: keys[k]=n
        todo=nx
from collections import Counter
c=Counter(); 
for k,n in keys.items(): c[k[0]]+=n
print(len(keys),{d:(sum(1 for k in keys if k[0]==d),n) for d,n in sorted(c.items())},'zscale',E['schema'][2])
json.dump(['-'.join(map(str,k)) for k in keys],open('geo/keys.json','w'))

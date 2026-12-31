import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
# laser returns -> highest point per metre, plus raw points along the lifts and at the base
import json,math,urllib.request,numpy as np,laspy,io,sys,time
from multiprocessing import Pool
S0=WORK
B='https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_SierraNevada_5_2022/ept-data/'
LON0,LAT0=-120.2375,39.1545; MLON,MLAT=86435.,111018.; R=6378137.
X0,Z0,W,H=-2560,-2816,5120,6144
near=np.load(S0+'geo/near.npy')
def job(k):
    for i in range(5):
        try: d=urllib.request.urlopen(B+k+'.laz',timeout=60).read(); break
        except Exception as e: err=e; time.sleep(1+i)
    else: return k,None
    p=laspy.read(io.BytesIO(d)); c=np.asarray(p.classification); X=np.asarray(p.x); Y=np.asarray(p.y); Z=np.asarray(p.z).astype('f4')
    x=(np.degrees(X/R)-LON0)*MLON; z=(LAT0-np.degrees(2*np.arctan(np.exp(Y/R))-np.pi/2))*MLAT
    ok=(c!=7)&(c!=18)&(x>=X0)&(x<X0+W-1)&(z>=Z0)&(z<Z0+H-1)
    x,z,Z,c=x[ok],z[ok],Z[ok],c[ok]; it=np.asarray(p.intensity)[ok]; nr=np.asarray(p.number_of_returns)[ok]
    if not len(x): return k,()
    idx=((z-Z0).astype(np.int64)*W+(x-X0).astype(np.int64)); o=np.lexsort((Z,idx)); I=idx[o]; last=np.r_[I[1:]!=I[:-1],True]; first=np.r_[True,I[1:]!=I[:-1]]
    n=near.ravel()[idx]
    return k,(I[last].astype('u4'),Z[o][last],c[o][last].astype('u1'),Z[o][first], np.c_[x[n],z[n],Z[n]].astype('f4'),c[n].astype('u1'),nr[n].astype('u1'),it[n].astype('u2'))
if __name__=='__main__':
    D=int(sys.argv[1]); keys=[k for k in json.load(open(S0+'geo/keys.json')) if int(k.split('-')[0])<=D]
    if D==11: # only the finest blocks that touch a lift or the base
        E=json.load(open(S0+'geo/ept_CA_SierraNevada_5_2022.json'))['bounds']; s=(E[3]-E[0])/2**11; keep=[]
        for k in keys:
            d,a,b,_=map(int,k.split('-'))
            if d<11: keep.append(k); continue
            xs=[]; 
            for mx in(E[0]+a*s,E[0]+(a+1)*s):
                xs.append((math.degrees(mx/R)-LON0)*MLON)
            zs=[(LAT0-math.degrees(2*math.atan(math.exp(my/R))-math.pi/2))*MLAT for my in(E[1]+b*s,E[1]+(b+1)*s)]
            i0,i1=int(max(0,min(xs)-X0)),int(max(0,max(xs)-X0)); j0,j1=int(max(0,min(zs)-Z0)),int(max(0,max(zs)-Z0))
            if near[j0:j1+1,i0:i1+1].any(): keep.append(k)
        keys=keep
    print(len(keys),'blocks',flush=True); t=time.time()
    top=np.full(W*H,-1e9,'f4'); cls=np.zeros(W*H,'u1'); low=np.full(W*H,1e9,'f4'); raw=[]; bad=0
    with Pool(7) as p:
        for n,(k,r) in enumerate(p.imap_unordered(job,keys,chunksize=2)):
            if r is None: bad+=1; continue
            if not r: continue
            i,z,c,l=r[:4]; m=z>top[i]; top[i[m]]=z[m]; cls[i[m]]=c[m]; low[i]=np.minimum(low[i],l)
            if len(r[4]): raw.append(r[4:])
            if n%250==0: print(n,round(time.time()-t),flush=True)
    np.savez_compressed(S0+'geo/top_s.npz',top=top.reshape(H,W),cls=cls.reshape(H,W),low=low.reshape(H,W))
    np.savez(S0+'geo/near_s.npz',p=np.concatenate([r[0] for r in raw]),c=np.concatenate([r[1] for r in raw]),nr=np.concatenate([r[2] for r in raw]),it=np.concatenate([r[3] for r in raw]))
    print('done',round(time.time()-t),'bad',bad,'raw',sum(len(r[0]) for r in raw))

import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json,sys,math,os; from scipy import ndimage as nd
S=WORK; sys.path.insert(0,S+'bake'); import pack as K,runs as RU; O=sys.argv[1]; os.makedirs(O,exist_ok=True)
t=np.load(S+'bake/terrain.npz'); h=t['h']; C=1.5; X0,Z0=-1728,-2048; M,N=h.shape; G=nd.gaussian_filter
at=lambda a,x,z:nd.map_coordinates(a,[(np.asarray(z)-Z0)/C-.5,(np.asarray(x)-X0)/C-.5],order=1,mode='nearest'); D1=np.load(S+'geo/dem1.npy'); ground=lambda x,z:float(D1[int(z+2816),int(x+2560)])
# ---- trees ----
T=np.load(S+'geo/trees.npy'); x,z,ht,ra,cv=T.T; pave=at(t['p'],x,z); g=at(t['g'],x,z); y=at(h,x,z); snow=np.clip(y-np.array([ground(a,b) for a,b in zip(x,z)]),0,3)
rng=np.random.default_rng(3); hv=ht-snow; keep=(hv>1.6)&(pave<.3)&~((g>.85)&(hv<4)); x,z,ra,cv,y,hv=[a[keep] for a in(x,z,ra,cv,y,hv)]
hi=np.clip((y-2330)/150,0,1); r=rng.random(len(x)); broad=ra/np.maximum(hv,1)
kind=np.where(r<.50,0,np.where(r<.72,1,np.where(r<.90,2,3)))                # 0 red fir 1 mountain hemlock 2 Jeffrey / western white pine 3 lodgepole
kind=np.where((broad>.24)&(hv>7)&(cv<.45),2,kind); kind=np.where((hi>.5)&(hv<9)&(rng.random(len(x))<.65),4,kind)  # 4 whitebark, wind-bent
kind=np.where((hv>9)&(cv<.3)&(rng.random(len(x))<.02),5,kind)                 # 5 dead snag
b=int(np.argmin(np.hypot(x-839,z+1049)+(hv<9)*50)); kind[b]=2; hv[b]=max(hv[b],14); ra[b]=6; print('broccoli',x[b],z[b],hv[b])
ra=np.clip(ra+.6,.9,hv*.24+.8); o=np.lexsort((x//48,z//48)); x,z,hv,ra,kind=[a[o] for a in(x,z,hv,ra,kind)]
q=lambda v,lo,s:np.round((v-lo)/s).astype('<u2'); xs,zs=q(x,X0,.0625),q(z,Z0,.0725)
B=np.uint32(len(x)).tobytes()+(xs&255).astype('u1').tobytes()+(xs>>8).astype('u1').tobytes()+(zs&255).astype('u1').tobytes()+(zs>>8).astype('u1').tobytes()+np.clip(np.round(hv*4),1,255).astype('u1').tobytes()+np.clip(np.round(ra*16),1,255).astype('u1').tobytes()+kind.astype('u1').tobytes(); open(O+'/trees.bin','wb').write(K.gz(B)); print(len(x),'trees',np.bincount(kind))
# ---- open sky ----
hh=G(h,1)[::2,::2]; sky=np.zeros_like(hh); c=C*2
for k in range(8):
    a=k*math.pi/4; dx,dz=math.cos(a),math.sin(a); m=np.zeros_like(hh)
    for d in(1,2,3,5,8,12,18,27,40,60,90): m=np.maximum(m,(np.roll(hh,(-round(dz*d),-round(dx*d)),(0,1))-hh)/(math.hypot(round(dz*d),round(dx*d))*c))
    sky+=1/np.sqrt(1+m*m)*0+ (1-m/np.sqrt(1+m*m))
sky/=8; cov=np.zeros_like(hh); np.add.at(cov,(np.clip(((z-Z0)/c).astype(int),0,hh.shape[0]-1),np.clip(((x-X0)/c).astype(int),0,hh.shape[1]-1)),np.minimum(1,ra*ra*hv/160)); cov=np.clip(G(cov,2.2)*2.6,0,1); ao=np.clip((sky-.35)/.62,0,1)*(1-.5*cov)
for n,b in dict(height=K.pack(h,.02),mask=b''.join(K.pack8(t[k]) for k in('g','m','rock','p')),sky=K.pack8(np.round(G(ao,.8)[::2,::2]*64)/64)).items(): open(f'{O}/{n}.bin','wb').write(K.gz(b))
f=np.load(S+'far/geo.npz'); 
for n,s in(('mid',.1),('far',.5)): open(f'{O}/{n}.bin','wb').write(K.gz(K.pack(f[n],s)+K.pack8(f['lake' if n=='mid' else 'lakef'].astype('f4')))); open(f'{O}/{n}.webp','wb').write(open(S+f'far/{n}.webp','rb').read())
# ---- lines ----
def smooth(P,s=9,step=9):
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; k=np.r_[True,np.diff(d)>.01]; P,d=P[k],d[k]; u=np.linspace(0,d[-1],max(3,int(d[-1]/2)+1)); Q=np.c_[np.interp(u,d,P[:,0]),np.interp(u,d,P[:,1])]
    e=np.r_[2*Q[0]-Q[1:60][::-1]] if len(Q)>60 else None; w=min(s/2,len(Q)/8); Q2=nd.gaussian_filter1d(np.vstack([2*Q[0]-Q[::-1],Q,2*Q[-1]-Q[::-1]]),w,axis=0)[len(Q):2*len(Q)]; m=max(1,round(step/2)); i=np.unique(np.r_[np.arange(0,len(Q2),m),len(Q2)-1]); return [[round(float(a),1),round(float(b),1)] for a,b in Q2[i]]
from skimage.graph import route_through_array
from PIL import Image,ImageDraw
TX,TZ,TH=x.copy(),z.copy(),hv.copy(); block=np.zeros((M,N),'f4'); 
for a,b,hh_ in zip(TX,TZ,TH):
    i,j=int((a-X0)/C),int((b-Z0)/C)
    for dj in range(-2,3):
        for di in range(-2,3):
            if 0<=j+dj<M and 0<=i+di<N: d=math.hypot((i+di+.5)*C+X0-a,(j+dj+.5)*C+Z0-b); block[j+dj,i+di]=max(block[j+dj,i+di],1. if d<1.3+hh_*.012 else .45 if d<2.6 else .12 if d<3.6 else 0)
gy_,gx_=np.gradient(G(h,1.2),C); steep_=np.hypot(gx_,gy_)
def thread(P,name): # skiers go between the trees and round the rock: let each ungroomed line find that way close to where it is drawn
    P=np.array(P,float); pad=34; x0_,z0_=P.min(0)-pad; x1_,z1_=P.max(0)+pad; i0,j0=max(0,int((x0_-X0)/C)),max(0,int((z0_-Z0)/C)); i1,j1=min(N,int((x1_-X0)/C)),min(M,int((z1_-Z0)/C)); im=Image.new('L',(i1-i0,j1-j0),0); q=[((a-X0)/C-i0,(b-Z0)/C-j0) for a,b in P]; ImageDraw.Draw(im).line(q,fill=1,width=1); D_=nd.distance_transform_edt(np.asarray(im)==0)*C; sl=np.s_[j0:j1,i0:i1]; H_=h[sl]
    cost=1+block[sl]*60+np.clip(t['rock'][sl]*2.2,0,1)*70+(D_/9)**2*1.1+np.clip(steep_[sl]-1.0,0,1)*22; cost[D_>32]=1e4; way=[]; cut=[q[0]]; acc=0
    for a,b in zip(q,q[1:]):
        acc+=math.dist(a,b)
        if acc*C>150: cut.append(b); acc=0
    if cut[-1]!=q[-1]: cut.append(q[-1])
    def free(p): # keep the way points themselves out of trunks and rock
        a,b=int(p[1]),int(p[0]); w=6; s_=cost[max(0,a-w):a+w+1,max(0,b-w):b+w+1]; k=np.unravel_index(np.argmin(s_),s_.shape); return (max(0,a-w)+int(k[0]),max(0,b-w)+int(k[1]))
    pts_=[free(p) for p in cut]
    for a,b in zip(pts_,pts_[1:]): r_,_=route_through_array(cost,a,b,fully_connected=True,geometric=True); way+=r_ if not way else r_[1:]
    w_=np.array(way,float); w_=nd.gaussian_filter1d(w_,1.6,axis=0,mode='nearest'); return [((b+i0+.5)*C+X0,(a+j0+.5)*C+Z0) for a,b in w_[::3]]+[((w_[-1][1]+i0+.5)*C+X0,(w_[-1][0]+j0+.5)*C+Z0)]
for r in RU.R:
    if not r['g']: r['pts']=thread(r['pts'],r['name'])
runs=[dict(name=r['name'],d=r['d'],g=r['g'],w=r['hw'],m=r['m'],pts=smooth(r['pts'],9 if r['g'] else 3,9 if r['g'] else 6),more=[smooth(m) for m in r['more'] if len(m)>1]) for r in RU.R]
osm=json.load(open(S+'geo/osm2.json'))['elements']; xy=lambda a:((a['lon']+120.2375)*86435,(39.1545-a['lat'])*111018); q2=np.load(S+'geo/near_main.npz'); P=q2['p']
INFO={'Summit Six':('six',6,5.0,'Doppelmayr'),'Roundhouse':('uni',4,5.0,''),'Sherwood Express':('stealth',4,5.0,''),'Treeline Cirque':('leitner',4,5.0,''),'Scott':('ctec',3,2.4,''),'Lakeview':('ctec2',3,2.4,''),'Alpine Bowl':('yanbarn',2,2.4,''),'Yellow':('yan',2,2.4,''),'Kangaroo':('yan',2,2.3,''),'Meadow':('yan',2,1.9,''),'Subway':('yan',2,1.9,''),'Base to Base Gondola':('gondola',0,5.5,'')}
lifts=[]
for e in osm:
    tg=e.get('tags',{}); n=tg.get('name')
    if e['type']!='way' or n not in INFO or 'aerialway' not in tg: continue
    L=[xy(a) for a in e['geometry']]
    if n=='Base to Base Gondola': L=[p for p in L if p[1]>-2700][::-1]
    elif ground(*L[0])>ground(*L[-1]): L=L[::-1]
    tw=[]
    for i,p in enumerate(L):
        dd=np.hypot(P[:,0]-p[0],P[:,1]-p[1])<3.2; gy=ground(*p); yy=P[dd,2]; yy=np.sort(yy[(yy>gy+3)&(yy<gy+32)])[-6:]; end=i in(0,len(L)-1); H=float(np.median(yy))-gy if len(yy)>=3 else (7. if end else 14.)
        tw.append([round(p[0],1),round(p[1],1),round(gy+(min(H,8.5) if end else H),1)])
    # one bad reading must not kink the rope
    for i in range(1,len(tw)-1):
        a,b,cc=tw[i-1][2],tw[i][2],tw[i+1][2]
        if b<min(a,cc)-9 or b>max(a,cc)+14: tw[i][2]=round((a+cc)/2,1)
    k=INFO[n]; lifts.append(dict(name=n,style=k[0],seats=k[1],speed=k[2],tw=tw))
bld=[]; from PIL import Image,ImageDraw; TP=np.load(S+'geo/top.npz')['top']
for e in osm:
    tg=e.get('tags',{})
    if e['type']!='way' or 'building' not in tg: continue
    Q=[xy(a) for a in e['geometry']]; a=np.array(Q)
    if a[:,0].min()<X0+8 or a[:,0].max()>-X0-8 or a[:,1].min()<Z0+8 or a[:,1].max()>2550: continue
    x0,z0=np.floor(a.min(0)).astype(int); x1,z1=np.ceil(a.max(0)).astype(int); im=Image.new('1',(int(x1-x0)+1,int(z1-z0)+1)); ImageDraw.Draw(im).polygon([(u-x0,v-z0) for u,v in Q],fill=1); m=np.array(im); sl=np.s_[z0+2816:z0+2816+m.shape[0],x0+2560:x0+2560+m.shape[1]]; hh2=TP[sl]; gg=D1[sl]; k=m&(hh2>-1e8)&(hh2-gg>1.5); lo=float(gg[m].min()) if m.any() else ground(*Q[0])
    r=np.percentile((hh2-lo)[k],[15,50,90]) if k.sum()>4 else np.array([3,3.4,4]); roof=None
    if m.sum()>205 and k.sum()>60:
        R=np.where(k,hh2-lo,np.nan); w=2; hN=(R.shape[0]+w-1)//w; wN=(R.shape[1]+w-1)//w; Q2=np.full((hN,wN),np.nan)
        for b in range(hN):
            for c2 in range(wN):
                q3=R[b*w:b*w+w,c2*w:c2*w+w]; mm=m[b*w:b*w+w,c2*w:c2*w+w]
                if mm.mean()>=.4 and np.isfinite(q3).any(): Q2[b,c2]=np.nanmedian(q3)
        okm=np.isfinite(Q2); med=nd.generic_filter(np.where(okm,Q2,np.nan),lambda v:np.nanmedian(v) if np.isfinite(v).any() else np.nan,size=3); Q2=np.where(okm,med,np.nan); roof=dict(x=int(x0),z=int(z0),w=wN,h=[None if not np.isfinite(v) else round(float(v),1) for v in Q2.ravel()])
    bld.append(dict(**({'roof':roof} if roof else {}),name=tg.get('name',''),kind=tg['building'],area=int(m.sum()),h=[round(float(v),1) for v in r],lo=round(lo,1),pts=[[round(u,1),round(v,1)] for u,v in Q[:-1]]))
# ski area boundary, joined end to end
W=[[xy(a) for a in m['geometry']] for m in json.load(open(S+'geo/bound.json'))['elements'][0]['members'] if m.get('geometry')]; ring=list(W.pop(0))
while W:
    i,rev=min(((i,r) for i in range(len(W)) for r in(0,1)),key=lambda k:math.dist(ring[-1],W[k[0]][-1 if k[1] else 0])); w=W.pop(i); ring+=(w[::-1] if rev else w)[1:]
park=[]; 
for e in osm:
    if e['type']=='way' and e.get('tags',{}).get('highway')=='service' and e.get('geometry'):
        L=[xy(a) for a in e['geometry']]
        if all(-215<p[0]<95 and -1420<p[1]<-1100 for p in L) and e['tags'].get('service')=='parking_aisle': park.append([[round(a,1),round(b,1)] for a,b in L])
json.dump(dict(cell=C,x0=X0,z0=Z0,nx=N,nz=M,runs=runs,lifts=lifts,buildings=bld,boundary=[[round(a,1),round(b,1)] for a,b in ring],parking=park),open(O+'/mountain.json','w'),separators=(',',':'))
print('runs',len(runs),'lifts',[(l['name'],len(l['tw'])) for l in lifts],'buildings',len(bld),'ring',len(ring),'aisles',len(park)); print({f:round(os.path.getsize(O+'/'+f)/1e6,2) for f in sorted(os.listdir(O))},'total',round(sum(os.path.getsize(O+'/'+f) for f in os.listdir(O))/1e6,2))

import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json,time
from scipy import ndimage as nd
S=WORK; X0,Z0,W,H=-2560,-2816,5120,6144; t0=time.time()
D=np.load(S+'geo/dem1.npy'); T=np.load(S+'geo/top.npz'); top,cls=T['top'],T['cls']
wx0,wx1,wz0,wz1=-1728,1728,-2048,2560
sl=np.s_[wz0-Z0:wz1-Z0,wx0-X0:wx1-X0]; D=D[sl]; top=top[sl]; cls=cls[sl]
print('classes of highest return',dict(zip(*[a.tolist() for a in np.unique(cls,return_counts=True)])),'no data %',(top<-1e8).mean()*100)
h=np.where(top>-1e8,top-D,0); h[cls==2]=0
gy,gx=np.gradient(nd.gaussian_filter(D,1)); sl2=np.hypot(gx,gy)
# cables, chairs and towers: blank along lifts; buildings: class 6
from PIL import Image,ImageDraw
im=Image.new('L',(wx1-wx0,wz1-wz0)); d=ImageDraw.Draw(im); LON0,LAT0=-120.2375,39.1545; MLON,MLAT=86435.,111018.
q=lambda g:((g['lon']-LON0)*MLON-wx0,(LAT0-g['lat'])*MLAT-wz0)
for e in json.load(open(S+'geo/osm2.json'))['elements']:
    tg=e.get('tags',{}); 
    if e['type']!='way' or not e.get('geometry'): continue
    P=[q(g) for g in e['geometry']]
    if tg.get('aerialway') in('chair_lift','gondola'): d.line(P,fill=1,width=13); [d.ellipse([p[0]-14,p[1]-14,p[0]+14,p[1]+14],fill=1) for p in(P[0],P[-1])]
    elif 'building' in tg: d.polygon(P,fill=1); d.line(P+[P[0]],fill=1,width=5)
block=np.array(im)>0
h[block|(cls==6)]=0; h[h>60]=0
# a cliff edge also stands above the map below it: only believe returns that also stand above everything uphill
hi=nd.maximum_filter(D,size=5); fake=(sl2>.9)&(top<hi+1.2); h[fake]=0
np.save(S+'geo/chm.npy',h.astype('f4'))
s=nd.gaussian_filter(h,.8); out=[]
# window grows with height, like crowns do
best=np.zeros_like(s,bool)
for lo,hi2,r in((2.6,6,1),(6,12,2),(12,20,2),(20,60,3)):
    yy,xx=np.mgrid[-r:r+1,-r:r+1]; fp=(yy*yy+xx*xx)<=r*r+1; m=nd.maximum_filter(s,footprint=fp); best|=(s==m)&(h>=lo*.8)&(s>=lo*.72)&(s<hi2)
z,x=np.nonzero(best); ht=np.maximum(nd.maximum_filter(h,3)[z,x],s[z,x]); o=np.argsort(-ht); z,x,ht=z[o],x[o],ht[o]
# drop peaks inside a taller neighbour's crown
grid={}; keep=[]
for i in range(len(z)):
    c=(z[i]//4,x[i]//4); ok=True
    for a in(-1,0,1):
        for b in(-1,0,1):
            for j in grid.get((c[0]+a,c[1]+b),()):
                if (z[i]-z[j])**2+(x[i]-x[j])**2<(1.2+.07*ht[j])**2: ok=False; break
            if not ok: break
        if not ok: break
    if ok: grid.setdefault(c,[]).append(i); keep.append(i)
z,x,ht=z[keep],x[keep],ht[keep]
# crown radius: how far the canopy stays above 45% of the peak
cover=nd.uniform_filter((h>2).astype('f4'),11)[z,x]
rad=np.zeros(len(z)); 
for k in range(1,8):
    n=0
    for a in np.arange(0,6.283,.785): n+= h[np.clip(np.round(z+np.sin(a)*k).astype(int),0,h.shape[0]-1),np.clip(np.round(x+np.cos(a)*k).astype(int),0,h.shape[1]-1)]>.4*ht
    rad[(n>=5)&(rad==k-1)]=k
rad=np.clip(rad,1,.22*ht+1.2)
A=np.c_[x+wx0+.5,z+wz0+.5,ht,rad,cover].astype('f4'); np.save(S+'geo/trees.npy',A)
print(len(A),'trees; height pct',np.percentile(ht,[5,25,50,75,95,99.9]).round(1),'radius',np.percentile(rad,[5,50,95]),'%.0fs'%(time.time()-t0))
for a,b in((2.5,5),(5,10),(10,20),(20,30),(30,60)): print(a,b,((ht>=a)&(ht<b)).sum())

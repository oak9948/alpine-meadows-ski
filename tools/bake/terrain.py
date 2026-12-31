"""Winter surface on a 1.5 m grid: laser ground + drifted snowpack + groomed corridors; and where rock, moguls and pavement show."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json,time,sys
from scipy import ndimage as nd
from PIL import Image,ImageDraw
sys.path.insert(0,WORK+'bake'); import runs as RU
S=WORK; t0=time.time(); G=nd.gaussian_filter
X0,Z0=-2560,-2816; wx0,wx1,wz0,wz1=-1728,1728,-2048,2560; W,H=wx1-wx0,wz1-wz0; C=1.5; N,M=int(W/C),int(H/C)
D=np.load(S+'geo/dem1.npy')[wz0-Z0:wz1-Z0,wx0-X0:wx1-X0].astype('f4')
rng=np.random.default_rng(5); n=lambda s:(lambda a:(a-a.mean())/a.std())(G(rng.standard_normal((H,W)).astype('f4'),s))
gy,gx=np.gradient(G(D,1)); sl=np.hypot(gx,gy); gy,gx=np.gradient(G(D,4)); sl4=np.hypot(gx,gy)
wide=G(D,12); convex=D-wide                                 # + on ridges and knobs, - in gullies
depth=1.8*(1-np.clip((sl4-.75)/.75,0,.93))*np.clip(1.05-convex*.05,.35,1.5)
snow=G(D,3.2)+depth
bare=D-snow                                                 # rock standing out of the snowpack
steep=np.clip((sl-1.12)/.45,0,1)                            # faces too steep to hold snow
rough=np.sqrt(np.maximum(0,G((D-G(D,2))**2,2.5)))           # broken ground
base=np.maximum((bare+.12)/.5,steep*np.clip(.35+rough*2.4,0,1.15)); rock=np.clip(base+n(2)*.12*np.clip(base*3,0,1),0,1)
# trees hold their own drifts, not cliffs
chm=np.load(S+'geo/chm.npy'); 
# ---- groomed corridors ----
def line(im,P,w): d=ImageDraw.Draw(im); q=[(p[0]-wx0,p[1]-wz0) for p in P]; d.line(q,fill=255,width=int(w)); [d.ellipse([a-w/2,b-w/2,a+w/2,b+w/2],fill=255) for a,b in q]
gm=Image.new('L',(W,H)); core=Image.new('L',(W,H)); mg=np.zeros((H,W),'f4')
for r in RU.R:
    L=[r['pts']]+r['more']
    if r['g']:
        for i,P in enumerate(L): line(gm,P,r['hw']*2*(1 if i==0 else .72)); line(core,P,min(9,r['hw'])*2*.62)
    if r['m']:
        im=Image.new('L',(W,H)); 
        for P in L: line(im,P,r['hw']*2)
        mg=np.maximum(mg,G(np.asarray(im,'f4')/255,5)*r['m'])
# the learning area and the ground around every lift station are groomed flat too
ImageDraw.Draw(gm).polygon([(a-wx0,b-wz0) for a,b in [(-222,-1062),(-150,-1040),(-60,-1036),(-10,-1036),(70,-1150),(105,-1345),(150,-1345),(168,-1000),(150,-880),(75,-900),(0,-925),(-80,-905),(-215,-960)]],fill=255)
ImageDraw.Draw(gm).polygon([(a-wx0,b-wz0) for a,b in [(120,-690),(215,-690),(262,-600),(235,-500),(140,-520),(104,-600)]],fill=255)
for e in json.load(open(S+'geo/osm2.json'))['elements']:
    if e['type']=='way' and e.get('tags',{}).get('aerialway')=='chair_lift':
        P=[((a['lon']+120.2375)*86435,(39.1545-a['lat'])*111018) for a in e['geometry']]
        if P[0][1]<-1800: continue
        for a in(P[0],P[-1]): line(gm,[a,(a[0]+1,a[1])],56); line(core,[a,(a[0]+1,a[1])],24)
gm=np.asarray(gm)>0; core=np.asarray(core)>0
trees=nd.binary_dilation(chm>2.5,iterations=3); gm&=~(trees|(rock>.5)|(sl4>.72)); gm=nd.binary_opening(gm,iterations=4)|core
lab,k=nd.label(gm); sz=np.bincount(lab.ravel()); gm&=sz[lab]>900
g=np.clip(G(gm.astype('f4'),2.2)*1.5-.25,0,1)
# cats leave a firm, even bench: smooth along and across, bridge creeks
wideg=np.clip(G(gm.astype('f4'),6)*2,0,1)
fill=nd.grey_closing(G(D,1.5)[::2,::2],size=(19,19)); fill=np.asarray(Image.fromarray(fill.astype('f4')).resize((W,H),Image.BICUBIC))
bridged=np.maximum(G(D,3),G(np.minimum(fill,G(D,3)+9),4)-.4)
gsurf=G(bridged,6)+1.9
rock*=1-np.clip(G(core.astype('f4'),3)*3,0,1); rock*=1-g
Hs=snow+(gsurf-snow)*g*wideg
keep=np.clip(rock*1.6,0,1); out=np.maximum(Hs,Hs+(np.maximum(D,Hs-.15)-Hs)*keep); face=np.clip((sl-1.05)/.4,0,1)*(1-g); out=out+(np.minimum(out,D+.35)-out)*face
# ---- pavement: roads and lots kept clear in winter ----
osm=json.load(open(S+'geo/osm2.json'))['elements']; pv=Image.new('L',(W,H)); d=ImageDraw.Draw(pv); q=lambda a:((a['lon']+120.2375)*86435-wx0,(39.1545-a['lat'])*111018-wz0)
for e in osm:
    t=e.get('tags',{}); 
    if e['type']!='way' or not e.get('geometry'): continue
    P=[q(a) for a in e['geometry']]
    if t.get('amenity')=='parking' and len(P)>3: d.polygon(P,fill=255)
    elif t.get('highway') in('unclassified','tertiary','residential') or (t.get('highway')=='service' and t.get('service')!='driveway' and P[0][1]+wz0<-1050): d.line(P,fill=255,width=8 if t['highway']!='service' else 6)
pv=np.asarray(pv,'f4')/255; box=np.zeros((H,W),bool); box[-1420-wz0:-1085-wz0,-215-wx0:95-wx0]=1; lots=nd.binary_closing((pv>.5)&box,iterations=9)&(chm<2)&(sl4<.2); pv=np.maximum(pv,lots*1.); pv*=(g<.2)*(sl4<.35); pv=G(pv,1.0); lot=np.clip(G(pv,2)*2,0,1); out=out+(G(D,4)+.15-out)*lot
bank=np.clip(G(pv,3)-pv,0,1)*(1-pv); out+=bank*2.2*(1+.35*n(3))
tv=Image.new('L',(W,H)); line(tv,[r for r in RU.R if r['name']=='High Traverse'][0]['pts'],9); tv=np.clip(G(np.asarray(tv,'f4')/255,2.5)*1.5,0,1); out=out+(G(out,5)-out)*tv; rock*=1-tv; rock*=1-lot; mg*=(1-g)*(1-np.clip(rock*2,0,1))*np.clip((sl4-.24)/.16,0,1)*np.clip((.95-sl4)/.2,0,1)*(1-np.clip(nd.uniform_filter((chm>4).astype('f4'),9)*2.2,0,.75))
# lift stations stand on built-up level ground
yy,xx=np.mgrid[0:H,0:W]
for e in osm:
    if e['type']=='way' and e.get('tags',{}).get('aerialway')=='chair_lift':
        P=[q(a) for a in e['geometry']]
        if P[0][1]+wz0<-1800: continue
        for a,b in((P[0],P[1]),(P[-1],P[-2])):
            u=np.array([b[0]-a[0],b[1]-a[1]]); u/=np.hypot(*u); i0,i1,j0,j1=[int(v) for v in(a[0]-40,a[0]+40,a[1]-40,a[1]+40)]; X=xx[j0:j1,i0:i1]-a[0]; Z=yy[j0:j1,i0:i1]-a[1]; al=X*u[0]+Z*u[1]; ac=X*-u[1]+Z*u[0]; d=np.hypot(np.maximum(np.abs(al-2)-9,0),np.maximum(np.abs(ac)-6,0)); w=np.clip(1-d/17,0,1); w=w*w*(3-2*w); sub=out[j0:j1,i0:i1]; t=sub[d<=0].mean(); out[j0:j1,i0:i1]=sub+(t-sub)*w; rock[j0:j1,i0:i1]*=1-w
# ---- to the 1.5 m grid ----
def res(a,pre=.55): 
    a=G(a,pre); z=(np.arange(M)+.5)*C-.5; x=(np.arange(N)+.5)*C-.5; return nd.map_coordinates(a,np.meshgrid(z,x,indexing='ij'),order=1,mode='nearest')
h=res(out); r=res(rock,.4); g2=res(g); m2=res(mg,1); p2=res(pv,.5)
np.savez_compressed(S+'bake/terrain.npz',h=h.astype('f4'),rock=r.astype('f4'),g=g2.astype('f4'),m=m2.astype('f4'),p=p2.astype('f4'))
print(h.shape,h.min(),h.max(),'groomed ha',g2.sum()*C*C/1e4,'rock %',(r>.5).mean()*100,'mogul ha',m2.sum()*C*C/1e4,'%.0fs'%(time.time()-t0))

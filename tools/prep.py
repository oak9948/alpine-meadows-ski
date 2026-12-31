"""Bakes USGS elevation + aerial imagery + OpenStreetMap into the game's data files. usage: prep.py <raw dir> <out dir>"""
import sys,json,math,numpy as np,tifffile
from PIL import Image
from scipy import ndimage as nd
raw,out=sys.argv[1:3]
N,S=1152,3.0; LON0,LAT0=-120.2375,39.1545; MLON,MLAT=86435.,111018.
B=(-120.264,39.136,-120.210,39.178)
xy=lambda lat,lon:(round((lon-LON0)*MLON,1),round((LAT0-lat)*MLAT,1))
c=(np.arange(N)+.5)*S-N*S/2; X,Z=np.meshgrid(c,c)
lon=LON0+X/MLON; lat=LAT0-Z/MLAT
def samp(a,o=1):
    h,w=a.shape; return nd.map_coordinates(a,[(B[3]-lat)/(B[3]-B[1])*h-.5,(lon-B[0])/(B[2]-B[0])*w-.5],order=o,mode='nearest')
els=json.load(open(raw+'/osm.json'))['elements']
H0=samp(tifffile.imread(raw+'/dem.tif').astype(float))
# groomed corridors get a machine-smoothed surface, the rest a season's snowpack
g=np.zeros((N,N)); runs=[]; lifts=[]; bld=[]
KEEP={'Summit Six','Roundhouse','Alpine Bowl','Lakeview','Sherwood Express','Yellow','Kangaroo','Scott','Treeline Cirque','Subway','Meadow','Base to Base Gondola'}
ele=lambda p:float(H0[min(N-1,max(0,int(p[1]/S+N/2))),min(N-1,max(0,int(p[0]/S+N/2)))])
for e in els:
    t=e.get('tags',{}); gm=e.get('geometry')
    if not gm: continue
    P=[xy(q['lat'],q['lon']) for q in gm]; inside=[abs(p[0])<1690 and abs(p[1])<1690 for p in P]
    if t.get('name') in KEEP and 'aerialway' in t: 
        if ele(P[0])>ele(P[-1]): P=P[::-1]
        lifts.append(dict(name=t['name'],kind=t['aerialway'],cap=int(t.get('aerialway:occupancy',0) or 0),pts=P))
    elif 'piste:type' in t and all(inside) and gm[0]['lat']<39.172 and len(P)>1:
        if ele(P[0])<ele(P[-1]): P=P[::-1]
        runs.append(dict(id=e['id'],name=t.get('name',''),d=t.get('piste:difficulty','intermediate'),g=int(t.get('piste:grooming')=='classic'),pts=P))
    elif 'building' in t and all(inside): bld.append(dict(name=t.get('name',''),pts=P))
from PIL import ImageDraw
im=Image.new('L',(N,N));d=ImageDraw.Draw(im)
for r in runs:
    if r['g']: d.line([(p[0]/S+N/2,p[1]/S+N/2) for p in r['pts']],fill=255,width=9)
g=nd.gaussian_filter(np.array(im)/255.,1.5)
# creeks under groomed runs are bridged with snow: close gullies up to ~50 m wide
wide=np.clip(nd.gaussian_filter(np.array(im)/255.,4)*2,0,1)
Hb=H0+(nd.gaussian_filter(nd.grey_closing(H0,size=(17,17))-H0,2))*wide
H=nd.gaussian_filter(H0,1.0)*(1-wide)+(nd.gaussian_filter(Hb,1.0)*(1-g)+nd.gaussian_filter(Hb,3.0)*g)*wide
# The one hand edit: a 25 m knoll blocks the runout to the Sherwood chair, so a cat road is graded through it.
S0=[r for r in runs if r['name']=='Sherwood Run'][0]; path=S0['pts'][-6:]; cum=[0]
for a,b in zip(path,path[1:]): cum.append(cum[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
best=np.full((N,N),1e9); tgt=np.zeros((N,N))
for k,(a,b) in enumerate(zip(path,path[1:])):
    dx,dz=b[0]-a[0],b[1]-a[1]; t=np.clip(((X-a[0])*dx+(Z-a[1])*dz)/(dx*dx+dz*dz),0,1); dd=np.hypot(X-a[0]-t*dx,Z-a[1]-t*dz)
    hh=ele(path[0])+(ele(path[-1])-ele(path[0]))*(cum[k]+t*(cum[k+1]-cum[k]))/cum[-1]; m=dd<best; best[m]=dd[m]; tgt[m]=hh[m]
w=np.exp(-(np.maximum(0,best-14)/32)**2); H=np.where(H>tgt,H+(tgt-H)*w,H)
print('Sherwood end, before/after:',[(round(ele(p)),round(float(H[int(p[1]/S+N/2),int(p[0]/S+N/2)]))) for p in S0['pts'][-9:]])
q=np.clip(np.round((H-1900)*50),0,65535).astype(np.uint16) # 2 cm steps
img=np.asarray(Image.open(raw+'/base.jpg').convert('RGB')).astype(float)
R,G,Bl=[samp(nd.gaussian_filter(img[...,i],1.0)) for i in range(3)]
lum=(R+G+Bl)/3; gy,gx=np.gradient(H0,S); sl=np.hypot(gx,gy)
tree=np.clip((69-lum)/24,0,1)*np.clip((G-R+6)/10,0,1)*np.clip(1-(H0-2380)/170,.12,1)
tree=nd.gaussian_filter(tree,1.3)*(1-np.clip(g*2,0,1))
sat=(np.maximum(np.maximum(R,G),Bl)-np.minimum(np.minimum(R,G),Bl))/(lum+1)
rock=np.clip((sl-.62)/.35,0,1)*np.clip(1.4-tree*3,0,1)+np.clip((lum-95)/40,0,1)*np.clip((.35-sat)/.15,0,1)*np.clip((sl-.3)/.3,0,1)*.8
rock=nd.gaussian_filter(np.clip(rock,0,1),.7)*(1-g)
Image.fromarray(np.dstack([q>>8,q&255,(np.clip(tree,0,1)*255)]).astype('uint8')).save(out+'/height.png',optimize=True)
Image.fromarray((np.clip(rock,0,1)*255).astype('uint8')).save(out+'/rock.png',optimize=True)
json.dump(dict(n=N,cell=S,base=1900,runs=runs,lifts=lifts,buildings=bld),open(out+'/mountain.json','w'),separators=(',',':'))
# distant country: 120 m grid, Lake Tahoe included
tx0,tx1,ty0,ty1=678,683,1561,1564
F=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
for x in range(tx0,tx1+1):
    for y in range(ty0,ty1+1):
        a=np.asarray(Image.open(f'{raw}/t/12_{x}_{y}.png').convert('RGB')).astype(float)
        F[(y-ty0)*256:(y-ty0+1)*256,(x-tx0)*256:(x-tx0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
n=2**12; W,Hh=400,260; dx=110.
fx=(np.arange(W)-150)*dx; fz=(np.arange(Hh)-130)*dx; FX,FZ=np.meshgrid(fx,fz)
flon=LON0+FX/MLON; flat=np.radians(LAT0-FZ/MLAT)
px=((flon+180)/360*n-tx0)*256; py=((1-np.arcsinh(np.tan(flat))/np.pi)/2*n-ty0)*256
print('far px',px.min(),px.max(),py.min(),py.max(),F.shape)
f=nd.map_coordinates(nd.gaussian_filter(F,1),[py-.5,px-.5],order=1,mode='nearest')
fq=np.clip(np.round(f*10),0,65535).astype(np.uint16)
Image.fromarray(np.dstack([fq>>8,fq&255,fq*0]).astype('uint8')).save(out+'/far.png',optimize=True)
print('far',f.min(),f.max(),'H',H.min(),H.max(),'runs',len(runs),'bld',len(bld),'tree%',(tree>.35).mean(),'rock%',(rock>.4).mean())
for l in lifts: print(l['name'],l['kind'],l['cap'],len(l['pts']),round(ele(l['pts'][0])*3.2808),round(ele(l['pts'][-1])*3.2808))
v=np.clip(200+gx*-90+gy*-60,60,255); p=np.dstack([v*(1-tree*.8),v*(1-tree*.5),v*(1-tree*.8)]); p=p*(1-rock[...,None]*.7)+np.array([150,70,40])*rock[...,None]*.7; p=p*(1-g[...,None]*.4)+np.array([60,120,255])*g[...,None]*.4
Image.fromarray(np.clip(p,0,255).astype('uint8')).save(raw+'/check.png')

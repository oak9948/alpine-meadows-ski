"""The snow surface at three depths. The middle one is the hill as it already is in the game; the other two are stored as differences from it."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json,time,sys; from scipy import ndimage as nd; from PIL import Image,ImageDraw
S=WORK; sys.path.insert(0,S+'bake'); import runs as RU; t0=time.time(); G=nd.gaussian_filter
wx0,wx1,wz0,wz1=-1728,1728,-2048,2560; W,H=wx1-wx0,wz1-wz0; C=1.5; N,M=int(W/C),int(H/C)
D=np.load(S+'geo/dem1.npy')[wz0+2816:wz1+2816,wx0+2560:wx1+2560].astype('f4'); need=np.load('need.npz')['need'].astype('f4'); hold_=np.load('need1m.npz')['hold'].astype('f4'); T=np.load(S+'bake/terrain.npz')
up=lambda a:nd.map_coordinates(a,np.meshgrid((np.arange(H)+.5)/C-.5,(np.arange(W)+.5)/C-.5,indexing='ij'),order=1,mode='nearest').astype('f4')
g=up(T['g']); pv=up(T['p']); F=np.load('drift.npy'); zz=(np.arange(H)+.5+wz0+2120)/10-.5; xx=(np.arange(W)+.5+wx0+1800)/10-.5; F=nd.map_coordinates(F,np.meshgrid(zz,xx,indexing='ij'),order=1,mode='nearest').astype('f4')
gy,gx=np.gradient(G(D,1)); sl=np.hypot(gx,gy); wideg=np.clip(G(g,4)*1.6,0,1)
fill=nd.grey_closing(G(D,1.5)[::2,::2],size=(19,19)); fill=np.asarray(Image.fromarray(fill.astype('f4')).resize((W,H),Image.BICUBIC)); bridged=np.maximum(G(D,3),G(np.minimum(fill,G(D,3)+9),4)-.4); bank=G(bridged,6)
# keep still: what is dug out and kept level all winter
fix=np.clip(G(pv,5)*3,0,1); yy,xg=np.mgrid[0:H,0:W]
for e in json.load(open(S+'geo/osm2.json'))['elements']:
    tg=e.get('tags',{}); 
    if e['type']!='way' or not e.get('geometry'): continue
    P=[((a['lon']+120.2375)*86435-wx0,(39.1545-a['lat'])*111018-wz0) for a in e['geometry']]
    if tg.get('aerialway') in('chair_lift','gondola'): pts=[P[0],P[-1]]; R0,R1=16,52
    elif 'building' in tg: a=np.array(P); pts=[tuple(a.mean(0))]; R0=float(np.hypot(*(a-a.mean(0)).T).max())+3; R1=R0+20
    else: continue
    for a,b in pts:
        i0,i1,j0,j1=int(max(0,a-R1)),int(min(W,a+R1)),int(max(0,b-R1)),int(min(H,b+R1))
        if i1<=i0 or j1<=j0: continue
        d=np.hypot(xg[j0:j1,i0:i1]-a,yy[j0:j1,i0:i1]-b); u=np.clip((R1-d)/(R1-R0),0,1); fix[j0:j1,i0:i1]=np.maximum(fix[j0:j1,i0:i1],u*u*(3-2*u))
def state(d,drift):
    s=3.2*(d/1.8)**.55; dep=d*hold_*(1+(F-1)*drift); snow=G(D,s)+dep; gs=bank+d*.94+.2*0; top=snow+(gs-snow)*g*wideg
    keep=np.clip((need-dep)/(.35+.25*d),0,1)*(1-g); keep=G(keep,.7); out=np.maximum(top,top+(np.maximum(D,top-.15)-top)*keep); face=np.clip((sl-1.05)/.4,0,1)*(1-g); return out+(np.minimum(out,D+.2+d*.10)-out)*face
A,B,Z=state(.45,.6),state(1.8,0),state(4.6,1.)
def res(a,pre=.55): a=G(a,pre); return nd.map_coordinates(a,np.meshgrid((np.arange(M)+.5)*C-.5,(np.arange(N)+.5)*C-.5,indexing='ij'),order=1,mode='nearest')
h=T['h']; b=res(B); print('middle state against the game now: rms %.2f m, 95%% within %.2f m'%(np.sqrt(((b-h)**2).mean()),np.percentile(np.abs(b-h),95)))
edge=np.minimum.reduce([xg,W-1-xg,yy,H-1-yy]).astype('f4'); fade=np.clip((edge-6)/90,0,1); still=(1-fix)*fade
lo=res((A-B)*still); hi=res((Z-B)*still); nd1=res(need*(1-.9*np.clip(g*1.1,0,1))*(1-np.clip(fix*1.2,0,1)*.95),.35)
tv=Image.new('L',(W,H)); dr=ImageDraw.Draw(tv); [dr.line([(p[0]-wx0,p[1]-wz0) for p in r['pts']],fill=255,width=9) for r in RU.R if r['name']=='High Traverse']; tv=res(np.clip(G(np.asarray(tv,'f4')/255,2.5)*1.5,0,1)); nd1*=1-tv*.8
print('thin',np.percentile(lo,[1,50,99]).round(2),'deep',np.percentile(hi,[1,50,99]).round(2)); np.savez_compressed('surface.npz',lo=lo.astype('f4'),hi=hi.astype('f4'),need=nd1.astype('f4'),fix=res(fix).astype('f4'),F=res(F,2).astype('f4')); print('%.0fs'%(time.time()-t0))

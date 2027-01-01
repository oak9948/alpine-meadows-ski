"""For every dry-spell pass: how much sun really falls on each ten-metre square, with the shadows of ridges and trees worked out from the laser points."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json,math,datetime as dt,time; from scipy import ndimage as nd
S=WORK; X0,Z0=-1800,-2120; t0=time.time()
D=np.load(S+'geo/dem1.npy'); T=np.load(S+'geo/top.npz')['top']; T=np.where(T>D,T,D).astype('f4'); T=np.minimum(T,D+45)
pad=640; j0,i0=Z0-pad+2816,X0-pad+2560; 
def grab(A): # with an edge, so that shadows from outside come in
    jj=np.clip(np.arange(j0,j0+4720+2*pad),0,A.shape[0]-1); ii=np.clip(np.arange(i0,i0+3600+2*pad),0,A.shape[1]-1); return A[np.ix_(jj,ii)]
c=2.5; T=grab(T)[:6000,:4880]; D=grab(D)[:6000,:4880].astype('f4'); blk=5; c=5.
dem=D.reshape(1200,blk,976,blk).mean((1,3)); top=np.quantile(T.reshape(1200,blk,976,blk).transpose(0,2,1,3).reshape(1200,976,-1),.7,axis=2).astype('f4'); print(dem.shape,'%.0fs'%(time.time()-t0))
sm=nd.gaussian_filter(dem,1); gz,gx=np.gradient(sm,c); q=1/np.sqrt(1+gx*gx+gz*gz)
def sun(t):
    d=dt.datetime.fromisoformat(t); n=d.timetuple().tm_yday; g=2*math.pi*(n-1+.78)/365; eq=229.18*(7.5e-5+.001868*math.cos(g)-.032077*math.sin(g)-.014615*math.cos(2*g)-.040849*math.sin(2*g)); de=.006918-.399912*math.cos(g)+.070257*math.sin(g)-.006758*math.cos(2*g)+.000907*math.sin(2*g)
    ha=math.radians((18*60+50+eq-4*120.24)/4-180); la=math.radians(39.15); el=math.asin(math.sin(la)*math.sin(de)+math.cos(la)*math.cos(de)*math.cos(ha)); return math.atan2(-math.sin(ha),math.tan(de)*math.cos(la)-math.sin(la)*math.cos(ha)),el
p=int(pad/c); core=np.s_[p:p+944,p:p+720]; dry=[q_[0] for q_ in json.load(open('dry.json'))]; out=[]
def shift(A,dj,di): return nd.shift(A,(-dj,-di),order=1,mode='nearest',prefilter=False)
# a few passes share nearly the same sun: group them by day of the year
key={}; 
for t in dry: az,el=sun(t); key.setdefault((round(math.degrees(az)/1.5),round(math.degrees(el)/1.5)),[]).append(t)
print(len(key),'sun positions'); ans={}
for k,L in key.items():
    az,el=sun(L[0]); dx,dz=math.sin(az),-math.cos(az); te=math.tan(el); lit=np.ones_like(dem); s=1.2
    while s<120:
        h=shift(top,dz*s,dx*s); lit=np.minimum(lit,np.clip((dem+.5+s*c*te-h)/(1.2+.02*s*c)+.5,0,1)); s*=1.13
    ci=np.clip(-gx*q*math.sin(az)*math.cos(el)+q*math.sin(el)+gz*q*math.cos(az)*math.cos(el),0,1); v=(lit*ci)[core]; r=v.reshape(472,2,360,2).mean((1,3)).astype('f4')
    for t in L: ans[t]=r
# open sky, in eight directions
svf=np.zeros_like(dem)
for a in range(8):
    dx,dz=math.cos(a*math.pi/4),math.sin(a*math.pi/4); m=np.zeros_like(dem)
    for s in(1,2,3,5,8,12,18,27,40,60,90): m=np.maximum(m,(shift(top,dz*s,dx*s)-dem)/(s*c))
    svf+=1/(1+m*m)
svf=(svf/8*(.5+.5*q))[core].reshape(472,2,360,2).mean((1,3)).astype('f4')
np.savez('lit.npz',t=np.array(dry),lit=np.array([ans[t] for t in dry],'f4'),svf=svf); print('%.0fs'%(time.time()-t0))

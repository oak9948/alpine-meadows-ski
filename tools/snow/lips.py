"""Where a lip can stand: every point of every crest line gets the drop of the ground beyond it and the tallest lip it may carry. Nothing under a chair, at a station, house, sign or rope, or over the middle of a run;
at most half a metre beside easy and intermediate runs and groomed strips. Writes lips.bin: for each line its length, its side (0 loaded by southwest storms, 1 the other), then x, z, the drop 3, 6 and 9 metres on, the limit and the strength."""
import os,sys,json,pickle,gzip,struct; WORK=os.path.join(os.environ.get('WORK','.'),''); import numpy as np; from scipy import ndimage as nd
S=WORK; OUT=sys.argv[1]; X0,Z0,C=-1728,-2048,1.5; h=np.load(S+'bake/terrain.npz')['h'].astype('f4'); J=json.load(open(OUT+'/mountain.json')); gd=np.load(S+'snow/groomd.npy').astype('f4'); R=pickle.load(open('big.pkl','rb'))
at=lambda a,x,z,o=1:nd.map_coordinates(a,[(np.asarray(z)-Z0)/C-.5,(np.asarray(x)-X0)/C-.5],order=o,mode='nearest'); hs=nd.gaussian_filter(h,.8); can=nd.uniform_filter((np.load(S+'geo/chm.npy',mmap_mode='r')[::3,::3]>3).astype('f4'),5)
T=gzip.open(OUT+'/trees.bin').read(); n=struct.unpack('<I',T[:4])[0]; u=lambda k:np.frombuffer(T,'u1',n,4+k*n).astype('f4'); TX,TZ,TH=(u(0)+256*u(1))*.0625+X0,(u(2)+256*u(3))*.0725+Z0,u(4)/4; TX,TZ=TX[TH>3],TZ[TH>3]
def dist(P,x,z):
    P=np.array(P,float); d=np.full(len(x),1e9)
    for (ax,az),(bx,bz) in zip(P,P[1:]): dx,dz=bx-ax,bz-az; t=np.clip(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz+1e-9),0,1); d=np.minimum(d,np.hypot(x-ax-dx*t,z-az-dz*t))
    return d
ramp=lambda d,a,b:np.clip((d-a)/(b-a),0,1); L=[]
for side,k in enumerate('AB'):
    for l in R[k]:
        p=l[:,:2]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; m=max(4,int(round(d[-1]/4))+1); q=np.linspace(0,d[-1],m); x,z=np.interp(q,d,p[:,0]),np.interp(q,d,p[:,1]); tx,tz=np.gradient(x),np.gradient(z); nx,nz=-tz,tx; f=np.interp(q,d,l[:,2]),np.interp(q,d,l[:,3])
        if (nx*f[0]+nz*f[1]).sum()<0: x,z,tx,tz,q=x[::-1],z[::-1],-tx[::-1],-tz[::-1],d[-1]-q[::-1]; nx,nz=-tz,tx
        r=np.hypot(nx,nz); nx,nz=nx/r,nz/r; turn,w=np.interp(q,d,l[:,4])[:],np.interp(q,d,l[:,6]); st=np.clip(w,-.12,.35); y=at(hs,x,z); D=[np.maximum(0,y-at(hs,x+nx*a,z+nz*a)-st*a) for a in(3,6,9)]; K=np.full(m,6.5)
        for lf in J['lifts']: P=[(a[0],a[1]) for a in lf['tw']]; K*=ramp(dist(P,x,z),17,32); [np.multiply(K,ramp(np.hypot(x-a[0],z-a[1]),45,70),out=K) for a in(P[0],P[-1])]
        for b in J['buildings']: a=np.array(b['pts']); c=a.mean(0); K*=ramp(np.hypot(x-c[0],z-c[1])-np.hypot(*(a-c).T).max(),16,30)
        for a in((-937,407,45),(-946,482,26),(-745,728,30),(-158,645,12)): K*=ramp(np.hypot(x-a[0],z-a[1]),a[2],a[2]+15)
        for r_ in J['runs']:
            easy=r_['g'] or r_.get('go') or r_['d'] in('easy','intermediate')
            for P in [r_['pts'],*r_['more']]:
                if min(np.hypot(a[0]-x.mean(),a[1]-z.mean()) for a in P)>d[-1]/2+90: continue
                e=dist(P,x,z); K*=ramp(e,7,17)
                if easy: K=np.where(e<r_['w']+12,np.minimum(K,.5),K)
            K*=ramp(dist(r_['pts'][:max(2,int(50/9))],x,z),11,20)
        K*=ramp(dist(J['boundary'],x,z),5,12); K*=ramp(1728-np.abs(x),100,130)*ramp(2304-np.abs(z-256),100,130); g=np.maximum.reduce([at(gd,x+nx*a,z+nz*a) for a in(-8,-4,0,4,8)]); K=np.where(g>-5,np.minimum(K,.4),K); td=np.array([np.hypot(TX-a,TZ-b).min() for a,b in zip(x+nx*3,z+nz*3)]); K*=ramp(td,1.5,4.5)
        up=np.max([(at(hs,x-nx*a+nz*b,z-nz*a-nx*b)-y)/np.hypot(a,b) for a in(25,45,80,130,200,280) for b in(-.35*a,0,.35*a)],0) # in the lee of something higher there is no wind to build one
        u,v=((-.743,.669),(.743,-.669))[side]; up=np.maximum(up,np.max([(at(hs,x+u*a-v*b,z+v*a+u*b)-y)/np.hypot(a,b) for a in(25,45,80,130,200,280) for b in(-.35*a,0,.35*a)],0))
        wood=np.mean([nd.map_coordinates(can,[(z-nz*a-Z0)/3-.5,(x-nx*a-X0)/3-.5],order=1,mode='nearest') for a in(10,22,36)],0); V=np.clip(.35+.65*ramp(turn,.34,.8),0,1)*(1-.75*np.clip(wood*2.2,0,1))*(1-ramp(up,.06,.30))*(1-ramp(np.abs(nd.gaussian_filter1d(np.gradient(y),2)/np.maximum(np.hypot(tx,tz),.5)),.30,.52)) # nor down the side of a rib; K[[0,-1]]=0
        K=np.minimum(K,nd.minimum_filter1d(K,3)+1.2); L.append(dict(side=side,x=x,z=z,D=D,K=K,V=V,nx=nx,nz=nz))
# two lips facing the same way need room between them: the weaker one gives way
L.sort(key=lambda l:-(l['K']*l['V']*l['D'][1]).sum())
for i,a in enumerate(L):
    for b in L[:i]:
        if b['side']!=a['side'] or abs(a['x'].mean()-b['x'].mean())>900: continue
        k=b['K']>.25
        if not k.any(): continue
        q=np.hypot(a['x'][:,None]-b['x'][None,k],a['z'][:,None]-b['z'][None,k]); j=q.argmin(1); near=(q.min(1)<30)&((a['nx']*b['nx'][k][j]+a['nz']*b['nz'][k][j])>-.2); a['K'][near]=0; a['K']=np.minimum(a['K'],nd.minimum_filter1d(a['K'],3)+1.2)
B=b''; n=v=0; tot=[0,0]
for l in L:
    e=np.nonzero(l['K']*l['V']*l['D'][2]>.12)[0]
    if len(e)<4: continue
    a,b=max(0,e[0]-2),min(len(l['x']),e[-1]+3); s=slice(a,b); m=b-a; n+=1; v+=m; tot[l['side']]+=(l['K'][s]>.3).sum()*4; u8=lambda q,c:np.clip(np.round(q[s]*c),0,255).astype('u1').tobytes(); B+=struct.pack('<HH',m,l['side'])+np.round((l['x'][s]-X0)*16).astype('<u2').tobytes()+np.round((l['z'][s]-Z0)*14).astype('<u2').tobytes()+u8(l['D'][0],50)+u8(l['D'][1],30)+u8(l['D'][2],20)+u8(l['K'],39)+u8(l['V'],255)+(b'\0' if m&1 else b'')
open(OUT+'/lips.bin','wb').write(gzip.compress(B,9,mtime=0)); print(n,'lines',v,'points; may carry a lip: %d m loaded by southwest storms, %d m on the other side; %d bytes'%(*tot,os.path.getsize(OUT+'/lips.bin')))

"""Close-up snow, drawn from what ski videos of Alpine show: tracked-out powder, crumbs, wind ripples, late-day scratches."""
import numpy as np,math,sys,time; from PIL import Image,ImageDraw; from scipy import ndimage as nd
which=sys.argv[1]; t0=time.time(); n=1024; G=lambda a,s:nd.gaussian_filter(a,s,mode='wrap')
def fbm(b,o,g=.5,seed=0):
    r=np.random.default_rng(seed); a=np.zeros((n,n)); w=1
    for k in range(o): x=G(r.standard_normal((n,n)),n/(b*2**k)/2.2); a+=w*x/x.std(); w*=g
    return a/a.std()
def save(h,px,ks=1.,name=which):
    dy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px); dx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px); k=1/np.sqrt(1+dx*dx+dy*dy); cav=np.clip(.5+(h-G(h,7))/(h.std()*2.2)*.5,0,1); lo,hi=np.percentile(h,[.5,99.5]); H=np.clip((h-lo)/(hi-lo),0,1); print(name,'std %.4f m'%h.std(),'slope %.2f'%np.abs(dx*k).mean(),'range %.3f m'%(hi-lo),'%.0fs'%(time.time()-t0)); np.savez(f'{name}.npz',a=(np.clip(np.dstack([-dx*k*.5+.5,-dy*k*.5+.5,H,cav]),0,1)*255+.5).astype('u1'))
if which=='chop':                                                                                        # twelve metres of skied-out snow
    size=12.; px=size/n; r=np.random.default_rng(11); h=fbm(3,2,seed=1)*.035+fbm(9,3,.55,seed=3)*.014
    def cut(P,w,depth,berm,soft):                                                                        # one ski or a skid: a trough with snow thrown to the outside
        global h
        x0,y0=np.floor(P.min(0)-w/px*2-14).astype(int); x1,y1=np.ceil(P.max(0)+w/px*2+14).astype(int); W,H=min(n*2,x1-x0),min(n*2,y1-y0); im=Image.new('L',(W,H)); T=np.gradient(P,axis=0); T/=np.hypot(*T.T)[:,None]+1e-9; e=np.sin(np.linspace(.06,.97,len(P))*math.pi)**.6*w/px/2; o=np.c_[-T[:,1],T[:,0]]*e[:,None]; ImageDraw.Draw(im).polygon([(a-x0,b-y0) for a,b in np.vstack([P+o,(P-o)[::-1]])],fill=255)
        a=np.asarray(im,'f4')/255; g=nd.gaussian_filter(a,soft); wd=nd.gaussian_filter(a,w/px*.42+2.2); sh=nd.shift(wd,(o[len(o)//2][1]*1.1,o[len(o)//2][0]*1.1),order=1); jj=(np.arange(H)+y0)%n; ii=(np.arange(W)+x0)%n; add=-depth*g+berm*np.clip(sh*1.3-g*.9,0,1)*(.6+.8*LUMP[np.ix_(jj,ii)]); np.add.at(h,np.ix_(jj,ii),add)
    LUMP=np.clip(.5+fbm(70,3,.7,seed=9)*.3,0,1)
    for t in range(330):
        old=(t/330)**.7*.85+.15; R=r.uniform(3.5,14)/px; a0=r.normal(0,.9); da=r.uniform(1.2,4.6)/px/R*r.choice([-1,1]); s=np.linspace(0,1,26); c=r.random(2)*n; an=a0+da*s; P=np.c_[c[0]+R*(np.cos(an)-math.cos(a0)),c[1]+R*(np.sin(an)-math.sin(a0))]; w=r.choice([.10,.12,.16,.3,.5],p=[.3,.25,.2,.15,.1]); d=r.uniform(.020,.055)*old; gap=r.uniform(.16,.34)/px; N=np.array([math.cos(a0+da/2),math.sin(a0+da/2)])
        for k in((0,1) if w<.2 else (0,)): cut(P+N*gap*k,w,d,d*r.uniform(.5,1.1),r.uniform(.9,2.4))
    q=r.integers(0,n,(5200,2)); L=np.zeros((n,n)); np.maximum.at(L,(q[:,0],q[:,1]),r.random(5200)**2.2); h=G(h,.9); big=np.clip(h-G(h,16),0,1); h+=np.clip(G(L,1.6)*13,0,1.1)*.018+np.clip(G(np.roll(L,300,0),2.8)*34,0,1.2)*.020*(.4+30*big); h+=fbm(90,3,.7,seed=4)*.0022; save(h,px)
if which=='crumb':                                                                                       # under your feet: two metres and a half of broken snow
    size=2.6; px=size/n; r=np.random.default_rng(5); Y,X=np.mgrid[0:n,0:n]; wu,wv=fbm(9,5,.62,seed=21)*9,fbm(9,5,.62,seed=22)*9; wp=lambda a:nd.map_coordinates(a,[(Y+wu)%n,(X+wv)%n],order=1,mode='wrap'); h=fbm(5,5,.62,seed=2)*.0075
    def chunks(cnt,rad,ht,flat):
        L=np.zeros((n,n)); q=r.random((cnt,2))*n; R=rad[0]+(rad[1]-rad[0])*r.random(cnt)**2.2
        for (cx,cy),R0 in zip(q,R):
            w=int(R0*1.7)+2; yy,xx=np.mgrid[-w:w+1,-w:w+1]; a=r.random()*6.28; u=(xx*math.cos(a)+yy*math.sin(a))/R0; v=(-xx*math.sin(a)+yy*math.cos(a))/(R0*r.uniform(.45,1)); dd=np.maximum(np.maximum(np.abs(u),np.abs(v)),(np.abs(u)+np.abs(v))*.74); b=np.clip((1-dd)*2.6,0,1)*(.75+.25*np.clip(u*math.cos(a)+v*.5,-1,1))*R0*px*ht; ix=np.ix_((yy[:,0]+int(cy))%n,(xx[0]+int(cx))%n); L[ix]=np.maximum(L[ix],b)
        return wp(L)
    h+=chunks(5200,(2,8),.85,0)*.9+chunks(520,(6,22),.60,0)*np.clip(.6+fbm(4,3,.6,seed=31)*.5,.1,1.3)+chunks(40,(18,40),.36,0)*.8; h+=fbm(60,4,.75,seed=8)*.0015; h=G(h,1.0); save(h,px)
if which=='wind':                                                                                        # fourteen metres of sastrugi and ripples, wind blowing along +x
    size=14.; px=size/n; y,x=np.mgrid[0:n,0:n]/n; w1=G(fbm(3,3,.6,seed=3),4)*.05; w2=fbm(5,3,.6,seed=6)*.035; ph=6.283*(9*(x+w1)+1.4*w2*6); rip=np.maximum(0,np.sin(ph+.6*np.sin(ph)))**1.5; amp=np.clip(.35+fbm(4,3,.6,seed=12)*.5,0,1.4); long=fbm(4,1,seed=1); st=nd.gaussian_filter(np.random.default_rng(4).standard_normal((n,n)),(5,46),mode='wrap'); st/=st.std(); st2=nd.gaussian_filter(np.random.default_rng(14).standard_normal((n,n)),(2.2,20),mode='wrap'); st2/=st2.std(); ed=np.tanh((st+.2)*2.2); h=rip*amp*.040+ed*.013*np.clip(1.2-amp,0,1)+st2*.0024+long*.012+fbm(110,3,.7,seed=7)*.0009; save(G(h,.8),px)
if which=='worn':                                                                                        # eight metres of a groomer after lunch: scratches run along y
    size=8.; px=size/n; r=np.random.default_rng(6); h=fbm(4,3,.5,seed=2)*.008
    for sx,am in((1.4,.0021),(3.2,.0034),(7,.0040)): s=nd.gaussian_filter(r.standard_normal((n,n)),(n*.055,sx),mode='wrap'); h+=s/s.std()*am
    L=np.zeros((n,n)); q=r.integers(0,n,(2600,2)); np.maximum.at(L,(q[:,0],q[:,1]),r.random(2600)**2.5); h+=np.clip(G(L,1.3)*9,0,1)*.0065+fbm(100,3,.7,seed=9)*.0011; save(G(h,.8),px)

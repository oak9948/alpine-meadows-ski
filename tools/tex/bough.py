"""Conifer boughs seen from above: needles with their own coverage, and the order in which falling snow covers them."""
import numpy as np,math,sys,time; from PIL import Image,ImageDraw; from scipy import ndimage as nd
kind=sys.argv[1]; S=2048; r=np.random.default_rng(7 if kind=='fir' else 19); t0=time.time(); rot=lambda v,a:np.array([v[0]*math.cos(a)-v[1]*math.sin(a),v[0]*math.sin(a)+v[1]*math.cos(a)])
im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im); twm=Image.new('L',(S,S)); td=ImageDraw.Draw(twm); F=[]
def frond(a,ang,l,lev,shade,bend=0):
    a=np.array(a,float); w=np.array([math.cos(ang),math.sin(ang)]); n=max(4,int(l/24)); P=[a]; b=r.normal(0,.12)+bend
    for i in range(n): w=rot(w,b/n+r.normal(0,.015)); P.append(P[-1]+w*l/n)
    F.append((P,lev,shade)); return P
at=lambda P,f:(lambda q:P[int(q)]+(P[min(len(P)-1,int(q)+1)]-P[int(q)])*(q%1))(f*(len(P)-1))
def ang(P,f): q=at(P,f); q2=at(P,min(1,f+.05))-at(P,max(0,f-.02)); return q,math.atan2(q2[1],q2[0])
main=frond((S*.012,S*.5),0,S*(.95 if kind=='fir' else .80),0,.7)
if kind=='fir':
    k=19
    for i in range(k):
        f=.05+.91*(i+r.random()*.5)/k; reach=math.sin(min(1,f*2.0+.20)*1.72)*(1-.84*max(0,f-.30)/.70)
        for sd in(-1,1):
            if r.random()<.05: continue
            q,a=ang(main,f); l=S*.43*reach*(.76+.42*r.random()); P=frond(q,a+sd*(1.04-.36*f+r.normal(0,.07)),l,1,.55+.45*r.random(),-sd*.16); m=int(l/44)
            for j in range(m):
                g=.08+.88*(j+.3*r.random())/max(1,m)
                for s2 in(-1,1):
                    if r.random()<.90: q,a=ang(P,g); P2=frond(q,a+s2*(.82-.2*g),l*.31*(1-.70*g)*(.7+.6*r.random()),2,.45+.55*r.random(),-s2*.1)
else:
    for i in range(17):
        f=.10+.86*(i+r.random()*.6)/17; sd=(-1)**i; q,a=ang(main,f); l=S*.36*(1-.60*max(0,f-.35)/.65)*(1-.4*max(0,.35-f))*(.6+.55*r.random()); P=frond(q,a+sd*(.98-.42*f+r.normal(0,.14)),l,1,.6+.4*r.random(),-sd*.3)
        for j in range(8): g=.22+.76*j/8; q,a=ang(P,g); frond(q,a+(-1)**j*(.72+r.normal(0,.18)),l*.36*(.6+.6*r.random()),2,.55+.45*r.random(),r.normal(0,.3))
for P,lev,sh in sorted(F,key=lambda f:f[2]+r.random()*.35-(.6 if f[1]==0 else 0)):
    P2=[tuple(p) for p in P]; d.line(P2,fill=(int(58*sh+22),int(44*sh+17),int(33*sh+14),255),width=(12,7,4)[lev],joint='curve'); td.line(P2,fill=255,width=(18,22,19)[lev] if kind=='fir' else (14,20,40)[lev]); tot=sum(math.dist(P[i],P[i+1]) for i in range(len(P)-1)); hue=r.normal(0,1)
    if kind=='fir': N=int(tot*.46); lo,ln,sp,wd,pw=(.12 if lev==0 else .0),(21,21,17)[lev],1.05,3,1.
    else: N=int(330 if lev==2 else 170); lo,ln,sp,wd,pw=.30 if lev==2 else .62,60,.62,3,.62
    for _ in range(N):
        f=lo+(1-lo)*r.random()**pw; q=at(P,min(.999,f)); t=at(P,min(1,f+.04))-at(P,max(0,f-.04)); t=t/(np.hypot(*t)+1e-6); sd=1 if r.random()<.5 else -1; an=sp*(.6+.65*r.random())*(1 if kind=='fir' else abs(r.normal(0,1))); e=rot(t,sd*an)*ln*(.6+.65*r.random()); tip=.45+.55*f; c=sh*tip*(.55+.65*r.random())
        col=(int(17+48*c+5*hue*c),int(23+53*c),int(15+27*c-5*hue*c),255) if kind=='fir' else (int(20+56*c+6*hue*c),int(27+62*c),int(15+30*c-4*hue*c),255); d.line([tuple(q),tuple(q+e)],fill=col,width=wd)
a=np.asarray(im,'f4')/255; tw=np.asarray(twm,'f4')/255; al=a[...,3]
# snow settles first where the sprays are thickest, then bridges the gaps, last it hangs off the edges
n=lambda s:(lambda x:(x-x.mean())/x.std())(nd.gaussian_filter(r.standard_normal((S,S)).astype('f4'),s)); body=nd.gaussian_filter(np.maximum(al,tw),16); wide=nd.gaussian_filter(np.maximum(al,tw),46); sil=nd.binary_closing(body>.16,iterations=10,structure=np.ones((3,3)))
score=body*1.0+wide*1.35+tw*.12+n(40)*.24+n(14)*.15+n(5)*.05; score[~sil]=-9; v=score[sil]; o=np.empty(len(v)); o[np.argsort(-v)]=np.linspace(0,1,len(v)); T=np.ones((S,S),'f4')*1.0; T[sil]=o*.92; T=np.minimum(T+(~sil)*.08,1); T=nd.gaussian_filter(T,2.2); relief=np.clip(.5+n(22)*.16+n(8)*.10+n(3)*.04,0,1); print('silhouette',sil.mean().round(3),'needles',(al>.5).mean().round(3))
c=a[...,:3]*al[...,None]; w=al.copy()
for q in(3,9,27): c2=np.dstack([nd.gaussian_filter(c[...,k],q) for k in range(3)]); w2=nd.gaussian_filter(w,q); k=w<.02; c=np.where(k[...,None],c2/np.maximum(w2,1e-4)[...,None]*.02*(w2>1e-4)[...,None],c); w=np.where(k,np.where(w2>1e-4,.02,0),w)
Q=1024; f=lambda x:np.asarray(Image.fromarray((np.clip(x,0,1)*255).astype('u1')).resize((Q,Q),Image.LANCZOS)); np.savez(f'{kind}.npz',rgba=f(np.dstack([c/np.maximum(w,1e-4)[...,None],al])),snow=f(np.dstack([T,relief,np.clip(wide*1.3,0,1)]))); print(kind,'%.0fs'%(time.time()-t0))

"""Original textures, all drawn from scratch: skied-out snow, fine snow, volcanic rock, bark and conifer boughs."""
import numpy as np,math,sys; from PIL import Image,ImageDraw,ImageFilter; from scipy import ndimage as nd; from scipy.spatial import cKDTree
O=sys.argv[1]; which=sys.argv[2]; rng=np.random.default_rng(11); G=lambda a,s:nd.gaussian_filter(a,s,mode='wrap')
def fbm(n,b,o,g=.5,seed=0):
    r=np.random.default_rng(seed); a=np.zeros((n,n)); w=1
    for k in range(o): x=G(r.standard_normal((n,n)),n/(b*2**k)/2.2); a+=w*x/x.std(); w*=g
    return a/a.std()
def norm(h,px): dy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px); dx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px); k=1/np.sqrt(1+dx*dx+dy*dy); return -dx*k,-dy*k
def save(n,*ch,q=90): Image.fromarray(np.clip(np.dstack(ch)*255+.5,0,255).astype('u1')).save(f'{O}/{n}.webp',quality=q,method=6)
def worley(n,k,seed):
    r=np.random.default_rng(seed); p=r.random((k,2)); P=np.vstack([p+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); y,x=np.mgrid[0:n,0:n]/n; d,i=cKDTree(P).query(np.c_[x.ravel(),y.ravel()],k=2); return d[:,0].reshape(n,n)*math.sqrt(k),d[:,1].reshape(n,n)*math.sqrt(k),(i[:,0]%k).reshape(n,n)
if which=='snow':
    n=1024; size=22.; px=size/n; h=fbm(n,4,2,seed=1)*.030+fbm(n,11,3,.55,seed=3)*.020+fbm(n,30,3,.6,seed=2)*.0085
    def stroke(path,w,depth,berm,soft=.8,taper=False):
        global h
        im=Image.new('L',(n*3,n*3)); d=ImageDraw.Draw(im)
        if taper: # wide in the belly of the turn, thin where the ski came in and left
            T=np.gradient(path,axis=0); T/=np.hypot(*T.T)[:,None]+1e-9; e=np.sin(np.linspace(.04,.97,len(path))*math.pi)**.7*w/px/2; o=np.c_[-T[:,1],T[:,0]]*e[:,None]; d.polygon([tuple(p+n) for p in np.vstack([path+o,(path-o)[::-1]])],fill=255)
        else: d.line([tuple(p+n) for p in path],fill=255,width=max(1,int(round(w/px))),joint='curve')
        a=np.asarray(im,'f4').reshape(3,n,3,n).max((0,2))/255; g=G(a,soft); wide=G(a,w/px*.55+1.6); h-=depth*g; h+=berm*np.clip(wide-g*.8,0,1)
    # turns scraped by many people: short arcs of all widths, each with its ridge of pushed snow, older ones half buried
    for t in range(190):
        old=(t/190)**.8*.85+.15; R=rng.uniform(5,17)/px; a0=rng.random()*6.283; da=rng.uniform(2.2,7.5)/px/R*rng.choice([-1,1]); s=np.linspace(0,1,40); c=rng.random(2)*n; an=a0+da*s; P=np.c_[c[0]+R*(np.cos(an)-math.cos(a0)),c[1]+R*(np.sin(an)-math.sin(a0))]
        P=P-np.floor(P.mean(0)/n)*n; w=rng.uniform(.22,1.0); stroke(P,w,rng.uniform(.010,.024)*old,rng.uniform(.020,.050)*old,rng.uniform(1.0,2.6),True)
    # a few clean pairs of tracks over the top
    for t in range(26):
        ang=rng.random()*6.283; L=n*1.1; m=140; s=np.linspace(0,1,m); amp=rng.uniform(.03,.12)*n; wl=rng.uniform(.5,1.2); ph=rng.random()*6.28; u=(s-.5)*L; v=amp*np.sin(s*6.283/wl+ph); c=rng.random(2)*n; P=np.c_[c[0]+u*math.cos(ang)-v*math.sin(ang),c[1]+u*math.sin(ang)+v*math.cos(ang)]; T=np.gradient(P,axis=0); T/=np.hypot(*T.T)[:,None]; N=np.c_[-T[:,1],T[:,0]]; gap=rng.uniform(.09,.16)/px; old=rng.uniform(.3,.9)
        for k in(-1,1): stroke(P+N*gap*k,.085,.020*old,.010*old,1.2)
    lum=np.zeros((n,n)); k=rng.integers(0,n,(2600,2)); lum[k[:,0],k[:,1]]=rng.random(2600)**3; h+=G(lum,1.5)*.75+G(lum,3.2)*1.1; h=G(h,.7)
    nx,ny=norm(h,px); hh=(h-h.min())/(h.max()-h.min()); print('chop',h.std(),np.abs(nx).mean()); save('chop',nx*.5+.5,ny*.5+.5,np.clip((h-h.mean())/h.std()*.17+.5,0,1),q=92)
    n=512; px=2.4/n; h=fbm(n,8,5,.62,seed=5)*.0045; f=fbm(n,40,3,.7,seed=6); h+=.0016*f; y=np.arange(n)/n; w=fbm(n,3,2,seed=9); h+=.0022*np.sin(6.283*(7*y[:,None]+.55*w)); nx,ny=norm(h,px); print('fine',np.abs(nx).mean()); save('fine',nx*.5+.5,ny*.5+.5,np.clip(fbm(n,14,4,.6,seed=8)*.17+.5,0,1),q=90)
if which=='rock':
    n=1024; r=np.random.default_rng(4); Y,X=np.mgrid[0:n,0:n]
    def warp(a,s,k,sd): u=fbm(n,s,4,.55,seed=sd)*k; v=fbm(n,s,4,.55,seed=sd+1)*k; return nd.map_coordinates(a,[(Y+u)%n,(X+v)%n],order=1,mode='wrap')
    ridge=sum(w*(1-np.abs(np.clip(fbm(n,b,2,.5,seed=40+b),-2.2,2.2))/1.1) for b,w in((3,1),(7,.6),(15,.36),(33,.2),(70,.11))); ridge=warp(ridge,5,26,60)
    d1,d2,i1=worley(n,26,1); e1,e2,j1=worley(n,150,2); f1,f2,k1=worley(n,1500,3); slab=warp(r.random(26)[i1],6,34,70); block=warp(r.random(150)[j1],9,22,80); crack=warp(np.clip((d2-d1)*5,0,1),6,34,70); fine=warp(np.clip((e2-e1)*4.5,0,1),9,22,80); peb=warp(np.clip(1-f1,0,1)**.7,20,5,90)
    h=ridge*.30+slab*.42+block*.22+crack*.13+fine*.07+peb*.10+fbm(n,60,4,.7,seed=21)*.022; h=G(h,.6); px=3.2/n; nx,ny=norm(h*.30,px); print('rock',np.abs(nx).mean())
    q=np.percentile(h,[1,99]); t=np.clip((h-q[0])/(q[1]-q[0]),0,1); tone=.075+.12*t+.045*(slab-.5)+.03*(block-.5)+.014*fbm(n,40,4,.7,seed=22); warm=.5+.5*np.tanh(fbm(n,3,3,seed=23)+(slab-.5)*2); R=tone*(1.06+.20*warm); Gc=tone*(1.0+.02*warm); B=tone*(.96-.12*warm)
    li=np.clip(fbm(n,12,5,.65,seed=24)-1.0,0,1)*np.clip(t*2.2-.8,0,1); R=R+li*.12; Gc=Gc+li*.125; B=B+li*.07; rust=np.clip(fbm(n,7,5,.6,seed=25)-1.1,0,1)*.6; R+=rust*.10; Gc+=rust*.035
    cav=np.clip(.62+(h-G(h,10))*2.6,.3,1.3); s=lambda c:np.clip(c*cav,0,1)**(1/2.2); save('rock',s(R),s(Gc),s(B),q=86); save('rockn',nx*.5+.5,ny*.5+.5,t,q=88)
    n=256; v=fbm(n,3,5,.6,seed=31); y,x=np.mgrid[0:n,0:n]/n; pl=np.abs(np.sin(6.283*(5*x+.35*G(rng.standard_normal((n,n)),9)*9+.25*np.sin(6.283*2*y))))**.5; pl=np.clip(pl*(.7+.3*np.sin(6.283*(3*y+x))),0,1); b=.16+.22*pl+.04*v; save('bark',np.clip(b*1.22,0,1)**.4545,np.clip(b*.86,0,1)**.4545,np.clip(b*.64,0,1)**.4545,q=84)
if which=='bough':
    S=2048; r=np.random.default_rng(7); rot=lambda v,a:np.array([v[0]*math.cos(a)-v[1]*math.sin(a),v[0]*math.sin(a)+v[1]*math.cos(a)])
    def bough(snow,kind):
        im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im); twm=Image.new('L',(S,S)); td=ImageDraw.Draw(twm); fronds=[]
        def frond(a,ang,l,lev,shade):
            a=np.array(a,float); v=np.array([math.cos(ang),math.sin(ang)]); bend=r.normal(0,.10)+(.18 if ang>0 else -.18)*(lev>0)*-1; n=max(4,int(l/26)); P=[a]; w=v.copy()
            for i in range(n): w=rot(w,bend/n); P.append(P[-1]+w*l/n)
            fronds.append((P,lev,shade)); return P
        L=S*.93; main=frond((S*.015,S*.5),0,L,0,.7); at=lambda P,f:(lambda q:P[int(q)]+(P[min(len(P)-1,int(q)+1)]-P[int(q)])*(q%1))(f*(len(P)-1))
        if kind=='fir':
            k=15
            for i in range(k):
                f=.05+.90*(i+r.random()*.4)/k; reach=(math.sin(min(1,f*1.9+.18)*1.75)*(1-.80*max(0,f-.32)/.68))
                for sd in(-1,1):
                    if r.random()<.08: continue
                    l=S*.40*reach*(.78+.4*r.random()); P=frond(at(main,f),sd*(1.02-.32*f+r.normal(0,.05)),l,1,.55+.45*r.random()); m=int(l/52)
                    for j in range(m):
                        g=.10+.86*j/m
                        for s2 in(-1,1):
                            if r.random()<.88: q=at(P,g); q2=at(P,min(1,g+.05))-q; frond(q,math.atan2(q2[1],q2[0])+s2*(.80-.2*g),l*.30*(1-.72*g)*(.75+.5*r.random()),2,.5+.5*r.random())
        else:
            for i in range(13):
                f=.16+.80*(i+r.random()*.5)/13; sd=(-1)**i; l=S*.36*(1-.5*abs(f-.45))*(.65+.5*r.random()); P=frond(at(main,f),sd*(.95-.4*f+r.normal(0,.12)),l,1,.6+.4*r.random())
                for j in range(5): g=.30+.66*j/5; q=at(P,g); q2=at(P,min(1,g+.05))-q; frond(q,math.atan2(q2[1],q2[0])+(-1)**j*(.75+r.normal(0,.15)),l*.34*(.7+.5*r.random()),2,.6+.4*r.random())
        r2=sorted(fronds,key=lambda f:(f[2]+r.random()*.3))
        for P,lev,sh in r2:
            P2=[tuple(p) for p in P]; d.line(P2,fill=(int(66*sh+14),int(50*sh+12),int(38*sh+10),255),width=(9,6,4)[lev],joint='curve'); td.line(P2,fill=255,width=(16,20,17)[lev] if kind=='fir' else (10,12,12)[lev])
            tot=sum(math.dist(P[i],P[i+1]) for i in range(len(P)-1))
            if kind=='fir': N=int(tot*.34); lo,ln,sp,wd=(.10 if lev==0 else .0),(24,25,20)[lev],1.02,4
            else: N=int(150 if lev==2 else 210); lo,ln,sp,wd=.50,46,.72,4
            for _ in range(N):
                f=lo+(1-lo)*r.random()**(1 if kind=='fir' else .7); q=at(P,min(.999,f)); t=at(P,min(1,f+.04))-at(P,max(0,f-.04)); t=t/(np.hypot(*t)+1e-6); sd=1 if r.random()<.5 else -1; an=sp*(.65+.6*r.random())*(1 if kind=='fir' else abs(r.normal(0,1))); e=rot(t,sd*an)*ln*(.65+.6*r.random()); tip=.55+.45*f; c=(sh*tip*(.65+.55*r.random())); col=(int(12+38*c),int(24+56*c),int(17+34*c),255)
                d.line([tuple(q),tuple(q+e)],fill=col,width=wd)
        a=np.asarray(im,'f4')/255
        if snow: # settled snow: patches that follow the sprays, thick in the middle, broken at the edges
            t=np.asarray(twm,'f4')/255; body=nd.gaussian_filter(t,9); lo=nd.gaussian_filter(r.standard_normal((S,S)),46); lo/=lo.std(); hi=nd.gaussian_filter(r.standard_normal((S,S)),8); hi/=hi.std(); X=np.arange(S)/S
            v=body*(1.05 if kind=='fir' else 2.3)+lo*(.55 if kind=='fir' else .42)+hi*.17-((1.72-1.30*snow) if kind=='fir' else (1.62-1.28*snow))-.25*np.clip(.22-X,0,1)*4; m=np.clip(v*6,0,1)*(body>.05); edge=np.clip(m-nd.gaussian_filter(m,(11,7)),-1,1); lit=np.clip(.90+.30*(np.roll(edge,(-5,-3),(0,1)))+.03*hi,.60,1); col=np.dstack([lit*.945,lit*.968,lit]); al=np.maximum(a[...,3],m); a=np.dstack([a[...,:3]*(1-m[...,None])+col*m[...,None],al])
        al=a[...,3:]; c=a[...,:3]*al; w=al.copy()
        for q in(3,9,27): c2=np.dstack([nd.gaussian_filter(c[...,k],q) for k in range(3)]); w2=nd.gaussian_filter(w,(q,q,0)); fill=c2/np.maximum(w2,1e-4); k=(w<.02); c=np.where(k,fill*.02*(w2>1e-4),c); w=np.where(k,np.where(w2>1e-4,.02,0),w)
        return Image.fromarray((np.clip(np.dstack([c/np.maximum(w,1e-4),al]),0,1)*255).astype('u1'),'RGBA').resize((768,768),Image.LANCZOS)
    A=Image.new('RGBA',(1536,1536)); A.paste(bough(.26,'fir'),(0,0)); A.paste(bough(.72,'fir'),(768,0)); A.paste(bough(.22,'pine'),(0,768)); A.paste(bough(.62,'pine'),(768,768)); A.save(O+'/bough.webp',quality=84,method=6,exact=True)
    P=Image.new('RGB',(1536,1536),(120,140,170)); P.paste(A,mask=A.split()[3]); P.save(O+'/../bough_view.png')

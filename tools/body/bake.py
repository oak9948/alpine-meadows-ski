"""Sculpts the skier from distance fields, gives every point a skeleton weight and a material, and writes three levels of detail."""
import numpy as np,sys,struct,gzip,json
from skimage.measure import marching_cubes
import fast_simplification as fs
O=sys.argv[1]; r0=np.random.default_rng(2); LAT=r0.random((16,16,16)).astype('f4')
def vn(p,f): # smooth value noise
    q=p*f; i=np.floor(q).astype(int); t=q-i; t=t*t*(3-2*t); g=lambda a,b,c:LAT[(i[...,0]+a)&15,(i[...,1]+b)&15,(i[...,2]+c)&15]; x,y,z=t[...,0],t[...,1],t[...,2]
    return ((g(0,0,0)*(1-x)+g(1,0,0)*x)*(1-y)+(g(0,1,0)*(1-x)+g(1,1,0)*x)*y)*(1-z)+((g(0,0,1)*(1-x)+g(1,0,1)*x)*(1-y)+(g(0,1,1)*(1-x)+g(1,1,1)*x)*y)*z-.5
A=lambda *v:np.array(v,'f4')
def cone(p,a,b,ra,rb): v=b-a; t=np.clip(((p-a)@v)/(v@v),0,1); return np.linalg.norm(p-a-t[...,None]*v,axis=-1)-(ra+(rb-ra)*t)
def ell(p,c,r): q=p-c; k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/(r*r),axis=-1)+1e-9; return k0*(k0-1)/k1
def box(p,c,h,r): q=np.abs(p-c)-(h-r); return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
smax=lambda a,b,k:-smin(-a,-b,k); sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# ---- skeleton at rest: standing, arms held a little away; forward is -z, right is +x ----
ARM=np.array([.6428,-.7660,0]); J={}
for s,k in((-1,'L'),(1,'R')):
    J['sh'+k]=A(s*.180,1.435,.012); J['el'+k]=J['sh'+k]+A(s*.6428,-.766,0)*.285; J['wr'+k]=J['el'+k]+A(s*.6428,-.766,0)*.262; J['hip'+k]=A(s*.095,.93,.0); J['kn'+k]=A(s*.108,.505,-.006); J['an'+k]=A(s*.115,.105,.012)
BONES=['pelvis','spine','chest','head','upL','upR','foL','foR','haL','haR','thL','thR','shL','shR','ftL','ftR','skL','skR','poL','poR']
def torso(p):
    Y=[.770,.788,.812,.850,.90,.99,1.10,1.23,1.34,1.42,1.475,1.52]; RX=[.192,.197,.213,.221,.216,.202,.189,.202,.211,.194,.118,.082]; RZ=[.160,.164,.180,.187,.181,.164,.150,.157,.157,.132,.096,.078]; CZ=[.006,.006,.008,.012,.013,.008,.004,.008,.012,.012,.010,.006]
    y=p[...,1]; rx=np.interp(y,Y,RX); rz=np.interp(y,Y,RZ); z=p[...,2]-np.interp(y,Y,CZ); k=(np.abs(p[...,0]/rx)**2.4+np.abs(z/rz)**2.4)**(1/2.4); return np.maximum((k-1)*np.minimum(rx,rz)*.92,np.maximum(.776-y,y-1.525))
def crease(p,f,w): # cloth folds: long soft ridges with narrow valleys, bent out of line by slower noise
    q=p*A(*f); q=q+w*np.stack([vn(p,5.3),vn(p+3.1,6.1),vn(p+7.7,4.7)],-1); n=vn(q,1.)*2; return np.clip(1-np.abs(n)*2.2,0,1)**1.6
def folds(p,d,amp): return d+amp
def hood(p): # folded back: a soft pouch with its open edge rolled round the back of the neck
    y=p[...,1]; x=np.abs(p[...,0]); z=p[...,2]; pouch=np.where(y<1.400,ell(p,A(0,1.400,.122),A(.124,.112,.064)),ell(p,A(0,1.400,.122),A(.124,.092,.066)))
    pouch=pouch-.0060*crease(p+4.4,(15,19,9),3.)+.0026*np.exp(-(p[...,0]/.0040)**2)+.0020*np.exp(-((x-.060)/.0036)**2); rz,cz=.094,.030; k=np.hypot(p[...,0]/.108,(z-cz)/rz)
    ring=np.hypot((k-1)*.100,(y-(1.464+.022*np.clip((z-cz)/rz,-1,1)))*.80)-.0235-.003*vn(p,18); ring=np.where(z>-.02,ring,ring+(-.02-z)*.6); return smin(pouch,ring,.012),ring-pouch
def jacket(p):
    d=torso(p); y=p[...,1]; x=np.abs(p[...,0]); z=p[...,2]
    body=sm(1.44,1.36,y)*sm(.79,.83,y); slant=p.copy(); slant[...,1]=y+np.sqrt(x*x+.0036)*.62*np.where(z>0,1,.6)+p[...,0]*.34+.055*vn(p+2.2,7)       # folds hang from the shoulder blades and pile up over the waist
    d=d-body*(.0085*crease(slant,(5,15,5),2.6)+.0045*crease(slant+1.7,(11,30,11),3.4))+body*.0030
    d=d+.0046*np.sin(y*74+vn(p,6)*8+p[...,0]*9)*np.exp(-((y-.865)/.045)**2)                               # gathered above the hem
    for s in(-1,1):
        q=p*A(s,1,1); a,b,c=J['shR'],J['elR'],J['wrR']; e=c-(c-b)*.02
        up=cone(q,a-A(.030,-.010,0),b,.081,.068); lo=cone(q,b,e,.069,.056); sl=smin(up,lo,.03); u=(q-a)@A(.6428,-.766,0); w=q-a-u[...,None]*A(.6428,-.766,0); ang=np.arctan2(w[...,2],w@A(.766,.6428,0)); h=np.stack([u*1.,ang*.075,np.full_like(u,s*.4)],-1)
        sl=sl-sm(.03,.12,u)*sm(.525,.49,u)*(.0085*crease(h,(26,7,1),3.2)+.0040*crease(h+2.3,(52,17,1),3.6)-.0032)
        near=np.exp(-((u-.285)/.070)**2); sl=sl+near*.0062*np.sin(u*122+3.2*vn(q,9)*2+ang*1.2)*(.45+.55*np.cos(ang-2.6)); sl=sl-np.exp(-((u-.470)/.030)**2)*.0050+np.exp(-((u-.520)/.018)**2)*-.0030-np.exp(-((u-.4985)/.0022)**2)*-.0022   # sleeve bells a little above the cuff
        d=smin(d,np.maximum(sl,u-.545),.042)
    d=smin(d,hood(p)[0],.009); d=smax(d,-ell(p,A(0,1.545,.060),A(.083,.075,.066)),.012)
    neck=np.maximum(np.abs(np.hypot(p[...,0]/1.08,z-.004)-.078)-.011,np.abs(y-1.535)-.034); d=smin(d,neck-.004,.016)
    d=d+.0024*np.exp(-((y-1.352)/.0030)**2)*(z>0)*(x<.2)+.0020*np.exp(-((z-.006)/.0030)**2)*(y<1.30)*(x>.10)      # back yoke and side seams
    d=d-np.exp(-((y-.790)/.010)**2)*.0040+np.exp(-((y-.8055)/.0028)**2)*.0030-np.exp(-((y-1.203)/.006)**2)*.0012*(z>.03)-.0024*np.exp(-(p[...,0]/.0055)**2)*(z<0)*(y<1.5)                         # hem and zip
    return d
def pants(p): # shell trousers: full seat, a soft break at the knee, and legs that fall over the boots
    d=ell(p,A(0,.900,.008),A(.180,.172,.142)); d=smin(d,box(p,A(0,.985,.004),A(.165,.045,.125),.04),.05)
    q=p.copy(); q[...,0]=np.abs(q[...,0]); d=smin(d,ell(q,A(.078,.868,.060),A(.094,.100,.088)),.04)      # both legs at once, so they never melt together
    a,b=J['hipR'],J['knR']; y=q[...,1]; x=q[...,0]-.111; z=q[...,2]; ang=np.arctan2(x,-z); back=.5-.5*np.cos(ang); o=np.sign(p[...,0])*1.7
    th=cone(q,a+A(.006,-.02,.004),b+A(.001,0,-.002),.104,.082); sh=cone(q,b+A(.001,0,-.002),A(.117,.09,.004),.082,.093); l=smin(th,sh,.07)
    l=l+.0040*np.sin(ang*3+o+vn(q,4)*7+y*4)*sm(.86,.62,y)*sm(.10,.30,y)                                                       # long soft drapes
    l=l+np.exp(-((y-.525)/.070)**2)*.0040*np.sin(y*88+ang*1.3+o+vn(q,6)*6)*(.25+.75*back)                                     # creases behind the knee
    l=l+np.exp(-((y-.205)/.060)**2)*.0042*np.sin(y*78+ang*1.1+o+vn(q,6)*7)+.0035*vn(p,10)                                     # gathering on the boot
    l=l+.038*sm(.735,.790,y); l=l-np.exp(-((y-.108-.20*np.clip(-z,-.05,.12))/.010)**2)*.0028; l=np.maximum(l,.098+.20*np.clip(-z,-.05,.12)-y); d=smin(d+.038*sm(.735,.790,p[...,1]),l,.05)
    return d
def boot(p):
    d=1e3*np.ones(p.shape[:-1],'f4')
    for s in(-1,1):
        q=p*A(s,1,1)-A(.115,0,0); f=box(q,A(0,.062,-.045),A(.052,.046,.158),.036); toe=ell(q,A(0,.055,-.165),A(.053,.046,.062)); heel=ell(q,A(0,.065,.085),A(.050,.060,.045)); f=smin(smin(f,toe,.03),heel,.03); shaft=cone(q,A(0,.10,.020),A(0,.325,-.022),.064,.071); f=smin(f,shaft,.05); f=np.maximum(f,q[...,1]-.330); f=np.maximum(f,-q[...,1]+.012)
        for yy,zz in((.165,-.058),(.215,-.070),(.268,-.080)): f=smin(f,box(q,A(.012,yy,zz-.004),A(.040,.0075,.010),.005),.006)
        f=smin(f,box(q,A(.02,.108,-.092),A(.036,.007,.012),.005),.006); sole=box(q,A(0,.014,-.045),A(.036,.014,.176),.008); f=np.minimum(f,sole); d=np.minimum(d,f)
    return d
def hand(p): # a glove closed round the grip, which runs along z in the hand
    d=1e3*np.ones(p.shape[:-1],'f4')
    for s in(-1,1):
        q=p*A(s,1,1)-J['wrR']; ax=A(.6428,-.766,0); si=A(.766,.6428,0); u=q@ax; w=q@si; z=q[...,2]; h=np.stack([w,u,z],-1); g=cone(h,A(0,-.03,0),A(0,.030,0),.045,.040); palm=box(h,A(.004,.062,.0),A(.026,.040,.046),.022); g=smin(g,palm,.03)
        for i in range(4): zz=-.036+.0245*i; g=smin(g,smin(cone(h,A(.010,.092,zz),A(-.030,.108,zz),.0145,.014),cone(h,A(-.030,.108,zz),A(-.046,.078,zz),.014,.013),.006),.007)
        g=smin(g,smin(cone(h,A(-.006,.036,-.040),A(-.036,.060,-.052),.017,.0155),cone(h,A(-.036,.060,-.052),A(-.052,.088,-.034),.0155,.014),.008),.012); g=smin(g,np.maximum(cone(h,A(0,-.045,0),A(0,.004,0),.054,.050),np.abs(u+.02)-.030),.012); d=np.minimum(d,g)
    return d
HC=A(0,1.665,-.012)
def shell(p): return smin(ell(p,HC,A(.121,.132,.146)),ell(p,HC+A(0,-.045,.035),A(.119,.098,.115)),.03)
def helmet(p):
    q=p-HC; o=shell(p); inn=ell(p,HC,A(.104,.117,.128)); o=o+.0035*np.exp(-((np.abs(q[...,0])-.052)/.006)**2)*(q[...,1]>.05)*sm(.13,.08,q[...,2]); d=smax(o,-inn,.008); face=box(p,HC+A(0,-.085,-.13),A(.088,.105,.12),.05); d=smax(d,-face,.012); d=smax(d,-(q[...,1]+.118),.012); br=np.maximum(np.abs(ell(p,HC+A(0,.004,-.004),A(.125,.135,.152)))-.004,np.maximum(np.abs(q[...,1]-.030)-.010,q[...,2]+.06)); d=np.minimum(d,br); d=smax(d,-np.maximum(vents(p),-.012-shell(p)),.003); dial=np.maximum(box(p,HC+A(0,-.074,.126),A(.030,.016,.016),.010),-1); return smin(d,dial,.006)
def vents(p): # slots cut through the shell in three rows, longer toward the back
    q=p-HC; d=1e3*np.ones(p.shape[:-1],'f4'); x=np.abs(q[...,0]); up=q[...,1]
    for cx,cz,l,w in((.026,-.064,.020,.0075),(.026,-.008,.026,.0085),(.026,.056,.026,.0085),(.076,-.030,.022,.0070),(.078,.026,.024,.0075),(.070,.080,.018,.0070)):
        e=np.maximum(np.abs(q[...,2]-cz)-(l-w),0); m=np.hypot(x-cx-(q[...,2]-cz)*(-.10 if cx>.05 else .04),e)-w; d=np.minimum(d,np.where(up>.02,m,1))
    return d
def head(p): d=ell(p,HC+A(0,-.012,.004),A(.092,.116,.112)); d=smin(d,ell(p,HC+A(0,-.088,-.050),A(.058,.062,.060)),.045); d=smin(d,cone(p,A(0,1.46,.006),A(0,1.60,.0),.074,.074),.04); return d+.003*np.sin(p[...,1]*150+vn(p,14)*5)*sm(1.60,1.56,p[...,1])
def goggle(p): q=p-HC; o=ell(p,HC+A(0,-.024,-.006),A(.116,.110,.158)); d=smax(np.abs(o)-.010,np.abs(q[...,1]+.024)-.044-.010*np.abs(q[...,0])*4,.010); d=smax(d,q[...,2]+.052,.010); nose=ell(p,HC+A(0,-.078,-.135),A(.020,.022,.05)); return smax(d,-nose,.008)
def lens(p): q=p-HC; o=ell(p,HC+A(0,-.024,-.010),A(.114,.108,.166)); d=smax(np.abs(o)-.006,np.abs(q[...,1]+.024)-.034,.012); d=smax(d,q[...,2]+.074,.008); nose=ell(p,HC+A(0,-.078,-.135),A(.030,.032,.06)); return smax(d,-nose,.008)
def strap(p): q=p-HC; o=shell(p)-.0042; return np.maximum(np.maximum(np.abs(o)-.0030,np.abs(q[...,1]+.026)-.018),-(q[...,2]+.066))   # a band laid on the helmet
def pack(p): # small backpack
    d=box(p,A(0,1.255,.190),A(.112,.165,.048),.042); d=smin(d,box(p,A(0,1.185,.238),A(.086,.075,.014),.013),.02); d=d+.003*vn(p,16)
    for s in(-1,1): q=p*A(s,1,1); d=smin(d,box(q,A(.075,1.32,.150),A(.018,.10,.05),.012),.02)
    return d
M=dict(jacket=0,pants=1,glove=2,boot=3,helmet=4,goggle=5,lens=6,strap=7,skin=8,ski=9,bind=10,pole=11,pack=12)
PART=[('jacket',jacket,(-.60,.745,-.24),(.60,1.60,.25),.0055,(21000,3400,640,150)),('pants',pants,(-.26,.06,-.21),(.26,1.05,.21),.0075,(8200,1700,320,110)),('boot',boot,(-.20,-.01,-.26),(.20,.35,.16),.0055,(3600,700,160,48)),('glove',hand,(-.68,.82,-.09),(.68,1.12,.09),.0045,(3400,560,90,28)),('helmet',helmet,(-.15,1.52,-.19),(.15,1.82,.17),.0032,(8200,900,260,70)),('skin',head,(-.12,1.44,-.15),(.12,1.80,.14),.0065,(1300,300,90,24)),('goggle',goggle,(-.14,1.57,-.19),(.14,1.72,.0),.0042,(1500,260,0,0)),('lens',lens,(-.13,1.58,-.20),(.13,1.70,-.02),.0045,(900,180,60,14)),('strap',strap,(-.14,1.59,-.12),(.14,1.70,.18),.0034,(1300,240,0,0))]
def grad(f,p,e=.0025): return np.stack([f(p+A(e,0,0))-f(p-A(e,0,0)),f(p+A(0,e,0))-f(p-A(0,e,0)),f(p+A(0,0,e))-f(p-A(0,0,e))],-1)
def surf(f,lo,hi,h):
    ax=[np.arange(a,b+h,h,dtype='f4') for a,b in zip(lo,hi)]; g=np.stack(np.meshgrid(*ax,indexing='ij'),-1); v=np.concatenate([f(g[i:i+24]) for i in range(0,len(ax[0]),24)]).astype('f4'); P,F,_,_=marching_cubes(v,0,spacing=(h,h,h)); return (P+np.array(lo)).astype('f4'),F[:,::-1].astype(np.int32)
def weights(P,part):
    W=np.zeros((len(P),20),'f4'); y=P[:,1]; b=BONES.index
    if part in('helmet','goggle','lens','strap'): W[:,3]=1; return W
    if part=='skin': k=sm(1.52,1.60,y); W[:,3]=k; W[:,2]=1-k; return W
    if part=='pack': W[:,2]=1; return W
    if part in('boot','glove'):
        s=(P[:,0]>0).astype(int); 
        if part=='boot': k=sm(.13,.21,y)*.75; W[np.arange(len(P)),14+s]=1-k; W[np.arange(len(P)),12+s]=k
        else: W[np.arange(len(P)),8+s]=1
        return W
    if part=='jacket':
        c=sm(1.10,1.28,y); sp=sm(.86,1.04,y); W[:,2]=c; W[:,1]=(1-c)*sp; W[:,0]=(1-c)*(1-sp)
        for s,k in((0,'L'),(1,'R')):
            sg=1 if s else -1; q=P*A(sg,1,1); u=(q-J['shR'])@A(.6428,-.766,0); off=np.linalg.norm(q-J['shR']-u[:,None]*A(.6428,-.766,0),axis=1); a=sm(-.045,.075,u)*sm(.150,.095,off)*(q[:,0]>.05); el=sm(.285-.055,.285+.055,u); W*=(1-a)[:,None]; W[:,4+s]+=a*(1-el); W[:,6+s]+=a*el
    if part=='jacket':
        h=sm(.985,.76,y)*(.34+.44*sm(.09,-.07,P[:,2])); mid=sm(-.07,.07,P[:,0]); body=(np.abs(P[:,0])<.215); h=h*body; W*=(1-h)[:,None]; W[:,10]+=h*(1-mid); W[:,11]+=h*mid
    if part=='pants':
        up=sm(.84,.965,y); s=(P[:,0]>0); mid=sm(-.035,.035,P[:,0]); kn=sm(.505+.06,.505-.06,y); W[:,0]=up
        ft=sm(.24,.10,y)*.5
        for i,m in((0,1-mid),(1,mid)): W[:,10+i]=(1-up)*m*(1-kn); W[:,12+i]=(1-up)*m*kn*(1-ft); W[:,14+i]=(1-up)*m*kn*ft
    return W
def ski(nl): # one ski and binding under the right boot, then mirrored; sidecut, tip and tail rocker, camber
    out=[]; n=(34,16,8,3)[nl]; L=1.76; z=np.linspace(.46*L,-.54*L,n+1); f=(z.max()-z)/L; w=np.interp(f,[0,.03,.12,.48,.84,.93,.975,1],[.030,.052,.0555,.0425,.0610,.0600,.040,.006]); y=np.where(f>.80,((f-.80)/.20)**2.1*.135,0)+np.where(f<.07,((.07-f)/.07)**2*.030,0); th=np.interp(f,[0,.1,.45,.85,1],[.006,.010,.016,.009,.005])
    P=[];UV=[];F=[]
    def ring(col): 
        i0=len(P)
        for i in range(n+1):
            for x,dy in col(i): P.append((x,y[i]+dy,z[i])); UV.append((x/.122+.5,f[i]))
        return i0
    top=ring(lambda i:[(-w[i]*.93,th[i]),(0,th[i]+.0012),(w[i]*.93,th[i])]); sd=ring(lambda i:[(w[i]*.93,th[i]),(w[i],th[i]*.45),(w[i],0)]); sl=ring(lambda i:[(-w[i],0),(-w[i],th[i]*.45),(-w[i]*.93,th[i])]); bt=ring(lambda i:[(w[i],0),(0,0),(-w[i],0)])
    for k0 in(top,sd,sl,bt):
        for i in range(n):
            for j in(0,1): a=k0+i*3+j; F+=[(a,a+1,a+3),(a+1,a+4,a+3)]
    return np.array(P,'f4'),np.array(UV,'f4'),np.array(F,np.int32)
def boxes(B): # rounded-look blocks for bindings, from [centre, half size, taper]
    P=[];F=[]
    for c,h,t in B:
        i=len(P); 
        for sy in(-1,1):
            for sx,sz in((-1,-1),(1,-1),(1,1),(-1,1)): k=t if sy>0 else 1; P.append((c[0]+sx*h[0]*k,c[1]+sy*h[1],c[2]+sz*h[2]*k))
        for q in((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)): F+=[(i+q[0],i+q[2],i+q[1]),(i+q[0],i+q[3],i+q[2])]
    return np.array(P,'f4'),np.array(F,np.int32)
def tube(prof,seg,axis): # prof: (distance, radius)
    P=[];F=[]
    for d,rr in prof:
        for i in range(seg): a=i/seg*6.28318; P.append((np.cos(a)*rr,d,np.sin(a)*rr))
    for j in range(len(prof)-1):
        for i in range(seg): a=j*seg+i; b=j*seg+(i+1)%seg; F+=[(a,a+seg,b),(b,a+seg,b+seg)]
    return np.array(P,'f4'),np.array(F,np.int32)
def flat(P,F,sharp=.6): # vertex normals, splitting only hard edges
    vol=np.einsum('ij,ij->i',P[F[:,0]],np.cross(P[F[:,1]],P[F[:,2]])).sum(); F=F if vol>0 else F[:,::-1]
    n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; key=np.round(P,4); _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel(); acc={}
    for fi,t in enumerate(F):
        for v in t: acc.setdefault(inv[v],[]).append(fi)
    Q=[];N=[];S=[];G=[]
    for fi,t in enumerate(F):
        g=[]
        for v in t: m=n[[k for k in acc[inv[v]] if n[k]@n[fi]>sharp]].sum(0); g.append(len(Q)); Q.append(P[v]); N.append(m/(np.linalg.norm(m)+1e-9)); S.append(v)
        G.append(g)
    return np.array(Q,'f4'),np.array(N,'f4'),np.array(S),np.array(G,np.int32)
hi={k:surf(f,lo,hii,h) for k,f,lo,hii,h,_ in PART}; print({k:len(v[1]) for k,v in hi.items()})
blob=b''; head_=[]; last={}
for lv in range(4):
    P=[];N=[];W=[];MT=[];UV=[];F=[];n0=0
    def push(p,nn,w,m,uv,f):
        global n0
        P.append(p);N.append(nn);W.append(w);MT.append(np.full(len(p),m));UV.append(uv);F.append(f+n0);n0+=len(p)
    for k,f,lo,hii,h,target in PART:
        if not target[lv]: continue
        p2,t2=last.get(k,hi[k]); 
        for _ in range(4):
            if len(t2)>target[lv]*1.15: p2,t2=fs.simplify(p2,t2,target_reduction=min(.995,1-target[lv]/len(t2)),agg=4 if lv<3 else 8)
        last[k]=(p2,t2); p2=p2.astype('f4').copy(); p2=HC+(p2-HC)*(1-.16*sm(1.60,1.66,p2[:,1]))[:,None] if k=='skin' and lv>1 else p2; p2=p2.astype('f4'); g=grad(f,p2,(.002,.004,.012,.02)[lv]); g/=np.linalg.norm(g,axis=1)[:,None]+1e-9; uv=np.zeros((len(p2),2),'f4'); fn=np.cross(p2[t2[:,1]]-p2[t2[:,0]],p2[t2[:,2]]-p2[t2[:,0]]); t2=t2 if (fn*g[t2].sum(1)).sum()>0 else t2[:,::-1]
        if k=='jacket': h,rg=hood(p2); b0=torso(p2); m=sm(.010,.001,h)*sm(1.27,1.30,p2[:,1])*(np.abs(p2[:,0])<.16)*(p2[:,2]>-.03); uv[:,1]=m*np.where(rg<-.004,2,1)*.5; uv[:,0]=np.exp(-((h-.0065)/.0045)**2)*sm(.0012,.004,h)*(p2[:,2]>.02)*(np.abs(p2[:,0])<.17)*(p2[:,1]<1.50)*(p2[:,1]>1.24)
        if k=='helmet': uv[:,0]=np.clip(-(vents(p2)-.0012)/.0035+.5,0,1)
        push(p2,g.astype('f4'),weights(p2,k),M[k],uv,t2.astype(np.int32))
    for s in(0,1):
        sg=1 if s else -1; X=A(sg*.115,-.044,0); w=np.zeros(20,'f4'); w[16+s]=1; p,uv,t=ski(lv); q,nn,ix,g=flat(p,t); push(q+X,nn,np.tile(w,(len(q),1)),M['ski'],uv[ix],g)
        B=[((0,.026,-.045),(.034,.010,.20),.9),((0,.046,-.232),(.030,.018,.030),.75),((0,.060,-.245),(.020,.014,.018),.7),((0,.046,.150),(.032,.020,.034),.8),((0,.074,.158),(.022,.018,.022),.6),((.047,.030,.02),(.004,.010,.05),.9),((-.047,.030,.02),(.004,.010,.05),.9)][:7 if lv<2 else 2 if lv<3 else 1]
        p,t=boxes(B); q,nn,ix,g=flat(p,t); push(q+X,nn,np.tile(w,(len(q),1)),M['bind'],np.zeros((len(q),2),'f4'),g)
        w=np.zeros(20,'f4'); w[18+s]=1; seg=(12,8,4,3)[lv]; p,t=tube([(.07,.012),(-.07,.012),(-.075,.007),(-1.1,.005)] if lv==3 else [(.075,.0),(.075,.013),(.055,.0165),(.02,.0150),(-.02,.0158),(-.07,.0140),(-.075,.0085),(-.55,.0078),(-1.02,.0055),(-1.021,.012),(-1.03,.046),(-1.036,.046),(-1.042,.010),(-1.10,.004),(-1.105,0)],seg,1); q,nn,ix,g=flat(p,t,.75); uv=np.zeros((len(q),2),'f4'); uv[:,1]=q[:,1]; push(q+J['wrR']*A(sg,1,1),nn,np.tile(w,(len(q),1)),M['pole'],uv,g)
    P,N,W,MT,UV,F=[np.concatenate(a) for a in(P,N,W,MT,UV,F)]; o=np.argsort(-W,axis=1)[:,:4]; ww=np.take_along_axis(W,o,1); ww/=ww.sum(1)[:,None]
    q=np.round(P*8000).astype('<i2'); nq=np.round(N*127).astype('i1'); wq=np.round(ww*255).astype('u1'); uq=np.round(np.clip(UV,-1.2,1.2)*16000).astype('<i2'); F=F.astype('<u2' if len(P)<65536 else '<u4'); parts=[q.tobytes(),nq.tobytes(),o.astype('u1').tobytes(),wq.tobytes(),MT.astype('u1').tobytes(),uq.tobytes(),F.tobytes()]; off=[]
    for b in parts: blob+=b'\0'*((-len(blob))%4); off.append(len(blob)); blob+=b
    head_.append(dict(nv=len(P),ni=int(F.size),off=off,big=bool(F.dtype.itemsize==4))); print('level',lv,len(P),'points',len(F),'triangles')
js=json.dumps(dict(levels=head_,joints={k:[round(float(x),4) for x in v] for k,v in J.items()},bones=BONES,mats=M)).encode(); js+=b' '*((-len(js))%4); open(O,'wb').write(gzip.compress(struct.pack('<I',len(js))+js+blob,9,mtime=0)); import os; print(os.path.getsize(O))

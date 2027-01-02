"""Sculpts the dogs from distance fields: one anatomy, eight breeds and Rooster with their own numbers, all on the same 29 bones, in four levels of detail.
usage: bake.py OUT_FOLDER [breed ...]     forward is -z, right is +x, metres"""
import numpy as np,sys,struct,gzip,json,os
from scipy.spatial import cKDTree
from scipy import sparse
from scipy.ndimage import binary_dilation
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
import fast_simplification as fs
np.seterr(all='ignore')
r0=np.random.default_rng(5); LAT=r0.random((32,32,32)).astype('f4')
def vn(p,f=1.): # smooth value noise, -.5 to .5
    q=p*np.asarray(f,'f4'); i=np.floor(q).astype(int); t=q-i; t=t*t*(3-2*t); g=lambda a,b,c:LAT[(i[...,0]+a)&31,(i[...,1]+b)&31,(i[...,2]+c)&31]; x,y,z=t[...,0],t[...,1],t[...,2]
    return ((g(0,0,0)*(1-x)+g(1,0,0)*x)*(1-y)+(g(0,1,0)*(1-x)+g(1,1,0)*x)*y)*(1-z)+((g(0,0,1)*(1-x)+g(1,0,1)*x)*(1-y)+(g(0,1,1)*(1-x)+g(1,1,1)*x)*y)*z-.5
A=lambda *v:np.array(v,'f4')
def cone(p,a,b,ra,rb): a=np.asarray(a,'f4'); b=np.asarray(b,'f4'); v=b-a; t=np.clip(((p-a)@v)/(v@v),0,1); return np.linalg.norm(p-a-t[...,None]*v,axis=-1)-(ra+(rb-ra)*t)
def ell(p,c,r): q=p-np.asarray(c,'f4'); r=np.asarray(r,'f4'); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/(r*r),axis=-1)+1e-9; return k0*(k0-1)/k1
def box(p,c,h,r): q=np.abs(p-np.asarray(c,'f4'))-(np.asarray(h,'f4')-r); return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
CC={}
def crv(x,X,Y): # a smooth curve through the given points
    k=(tuple(X),tuple(Y)); f=CC.get(k)
    if f is None: T=np.linspace(X[0],X[-1],257); f=CC[k]=(T,PchipInterpolator(X,Y)(T).astype('f4'))
    return np.interp(x,*f).astype('f4')
BONES=['hips','loin','chest','neck','head','jaw','earL','earR','tail0','tail1','tail2','tail3','armL','armR','foreL','foreR','wristL','wristR','handL','handR','thighL','thighR','shankL','shankR','hockL','hockR','footL','footR','tongue']; BI={k:i for i,k in enumerate(BONES)}
MAT=dict(coat=0,eye=1,jaw=2,tongue=3,ear=4,vest=5,claw=6,tooth=7,tag=8)

# ---------- the breeds ----------
# H: height at the withers. U: the height this trunk would have on legs of the usual length, so a corgi is a middling dog let down on short legs. L: breast bone to buttock.
# Profiles run from breast bone to buttock, as parts of U measured from the withers (1) down. Leg joints are parts of H.
ST=[0,.10,.22,.36,.50,.64,.78,.90,1]
BASE=dict(H=.58,L=.66,top=[.74,.90,1.0,.955,.925,.915,.905,.87,.76],bot=[.60,.49,.425,.42,.45,.50,.55,.60,.68],wid=[.075,.145,.185,.205,.200,.165,.165,.150,.085],sq=2.25,
  fz=.285,elb=.47,bone=1.05,angl=0.,hockh=.245,stif=.50,hip=.79,thigh=1.,
  neck=(.80,-.03,1.085,-.235),nr=(.205,.140),nx=1.12,hl=.235,sw=1.,sh=1.,ck=1.,mz=dict(l=1.,w=1.,h=1.,stop=1.,drop=0.,lift=0.),eye=dict(x=.0310,y=.0245,z=-.0565,r=.0118,w=.0102,h=.0074,tilt=.05),
  ear=dict(kind='drop',l=.096,w=.036,x=.047,y=.036,z=.004,out=.030,fwd=-.016),tail=dict(kind='plume',l=.52,r=.036,y=.865,drop=.10),
  coat=.010,ruff=.35,skirt=.35,feather=.40,breech=.50,clump=.0055,vest=0)
def breed(**k):
    b=json.loads(json.dumps(BASE))
    for q,v in k.items(): b[q]={**b[q],**v} if isinstance(v,dict) else v
    return b
BREEDS=dict(
  golden=breed(vest=1),
  labrador=breed(vest=1,H=.57,L=.63,top=[.74,.89,.99,.945,.925,.92,.91,.87,.76],bot=[.61,.50,.45,.445,.47,.52,.575,.62,.69],wid=[.08,.15,.19,.205,.20,.17,.165,.15,.085],bone=1.10,neck=(.80,-.03,1.055,-.225),nr=(.205,.150),hl=.24,sw=1.05,ck=1.08,mz=dict(w=1.06,h=1.06,l=.98),ear=dict(l=.080,w=.034,y=.040,z=.010,out=.031,fwd=-.010,th=.0045),tail=dict(kind='otter',l=.50,r=.033,y=.885,drop=.06),coat=.0035,ruff=0.,skirt=0.,feather=0.,breech=0.,clump=.0010),
  collie=breed(vest=1,H=.52,L=.61,bone=.90,wid=[.07,.135,.175,.19,.185,.155,.155,.14,.08],neck=(.80,-.04,1.075,-.255),nr=(.20,.135),hl=.215,sw=.94,mz=dict(l=1.03,w=.84,h=.88,stop=.8),eye=dict(x=.0300,h=.0068,tilt=.12),ear=dict(kind='prick',l=.090,w=.031,x=.040,y=.042,z=.012,fold=.50,turn=.60,lean=.46,back=.08,deep=.62,th=.0050),tail=dict(kind='plume',l=.58,r=.031,y=.812,drop=.62),coat=.014,ruff=.75,skirt=.62,feather=.60,breech=.80,clump=.0065),
  rooster=breed(H=.56,L=.65,top=[.74,.90,.995,.95,.93,.925,.91,.87,.76],bot=[.60,.49,.44,.435,.455,.505,.555,.61,.68],wid=[.085,.165,.208,.226,.226,.196,.182,.165,.09],bone=1.06,neck=(.80,-.03,1.05,-.230),nr=(.215,.158),hl=.235,sw=1.08,ck=1.08,mz=dict(l=.94,w=1.08,h=1.08,stop=.85),eye=dict(h=.0068,tilt=.10),ear=dict(kind='prick',l=.092,w=.036,x=.044,y=.042,z=.010,turn=.62,lean=.52,back=.06,deep=.60,th=.0048,tip=.56),tail=dict(kind='otter',l=.54,r=.030,y=.885,drop=.06),coat=.0045,ruff=.05,skirt=0.,feather=0.,breech=.08,clump=.0012),   # somebody's own dog, from two photographs; both ears up
  shepherd=breed(vest=1,H=.63,L=.73,top=[.72,.90,1.0,.955,.925,.895,.86,.81,.69],bot=[.60,.495,.45,.445,.47,.515,.56,.60,.66],wid=[.07,.13,.165,.18,.175,.15,.15,.135,.08],bone=1.0,angl=.055,hip=.76,neck=(.80,-.03,1.09,-.235),nr=(.195,.140),hl=.255,sw=.95,sh=.97,mz=dict(l=1.08,w=.92,h=.96,stop=.62),eye=dict(h=.0066,tilt=.18),ear=dict(kind='prick',l=.080,w=.033,x=.039,y=.041,z=.008,turn=.42,lean=.20,back=.02,deep=.70,tip=.66),tail=dict(kind='sabre',l=.60,r=.032,y=.795,drop=.85),coat=.010,ruff=.45,skirt=.06,feather=.10,breech=.40,clump=.0038),
  husky=breed(H=.57,L=.63,bot=[.63,.53,.485,.48,.505,.55,.60,.64,.70],wid=[.07,.14,.18,.19,.185,.16,.155,.14,.08],bone=.97,neck=(.80,-.04,1.07,-.225),nr=(.21,.158),hl=.222,sw=.98,mz=dict(l=.93,w=.90,h=.90,stop=.85),eye=dict(h=.0062,tilt=.30,w=.0104),ear=dict(kind='prick',l=.066,w=.031,x=.035,y=.044,z=.008,turn=.36,lean=.13,back=.02,deep=.72,th=.0062,tip=.58),tail=dict(kind='brush',l=.58,r=.033,y=.885,drop=.10),coat=.015,ruff=.60,skirt=.05,feather=.05,breech=.35,clump=.0042),
  corgi=breed(H=.28,U=.43,L=.50,bot=[.66,.58,.535,.53,.545,.575,.615,.65,.71],wid=[.085,.155,.195,.205,.20,.175,.175,.16,.09],fz=.28,elb=.44,bone=.98,hockh=.27,stif=.50,hip=.66,thigh=.84,neck=(.82,-.03,1.13,-.215),nr=(.205,.158),hl=.198,sw=1.0,mz=dict(l=.88,w=.84,h=.86,stop=.85),eye=dict(x=.0300),ear=dict(kind='prick',l=.082,w=.036,x=.037,y=.043,z=.008,turn=.40,lean=.28,back=.02,deep=.62,th=.0050,tip=.46),tail=dict(kind='bob',l=.11,r=.040,y=.865,drop=.10),coat=.012,ruff=.55,skirt=.16,feather=.12,breech=.55,clump=.0042),
  # Tofu: compact blue-gray domestic shorthair, rounded head, short muzzle, tall ears and a long tapering tail.
  tofu=breed(H=.285,U=.335,L=.37,top=[.76,.91,1.,.97,.94,.93,.95,.94,.83],bot=[.61,.54,.50,.48,.48,.50,.55,.60,.68],wid=[.085,.155,.205,.218,.22,.205,.195,.175,.095],sq=2.,fz=.26,elb=.47,bone=.82,hockh=.25,stif=.49,hip=.77,thigh=.89,neck=(.83,-.035,1.10,-.22),nr=(.19,.135),nx=1.03,hl=.174,sw=1.11,sh=1.14,ck=1.08,mz=dict(l=.32,w=.86,h=.72,stop=1.),eye=dict(x=.032,y=.026,z=-.057,r=.015,w=.013,h=.011,tilt=.16),ear=dict(kind='prick',l=.100,w=.044,x=.045,y=.043,z=.006,turn=.30,lean=.40,back=.025,deep=.56,th=.0045,tip=.48),tail=dict(kind='whip',l=.91,r=.030,y=.90,drop=.10),coat=.004,ruff=0.,skirt=0.,feather=0.,breech=0.,clump=.0010),
  bernese=breed(H=.66,L=.75,top=[.74,.90,1.0,.96,.94,.935,.925,.885,.77],bot=[.57,.46,.395,.39,.41,.45,.505,.57,.66],wid=[.09,.165,.205,.225,.22,.19,.185,.17,.095],bone=1.28,thigh=1.05,neck=(.80,-.02,1.055,-.225),nr=(.225,.165),hl=.265,sw=1.08,sh=1.04,ck=1.05,mz=dict(l=.93,w=1.08,h=1.06),ear=dict(l=.098,w=.039,x=.053,y=.046,z=.000,out=.036,fwd=-.014,th=.0070),tail=dict(kind='plume',l=.52,r=.036,y=.815,drop=.60),coat=.018,ruff=.50,skirt=.62,feather=.62,breech=.75,clump=.0062),
  dachshund=breed(H=.235,U=.365,L=.50,top=[.76,.90,1.0,.96,.945,.945,.935,.89,.77],bot=[.66,.575,.53,.525,.545,.585,.625,.66,.71],wid=[.08,.145,.180,.185,.175,.155,.155,.14,.08],fz=.26,elb=.45,bone=.98,hockh=.28,stif=.52,hip=.70,thigh=.80,neck=(.82,-.02,1.25,-.245),nr=(.195,.135),hl=.205,sw=.88,sh=.92,ck=.90,mz=dict(l=1.12,w=.74,h=.80,stop=.30,drop=-.004),eye=dict(x=.0290,y=.0235),ear=dict(l=.108,w=.035,x=.041,y=.032,z=.012,out=.029,fwd=-.008,th=.0042),tail=dict(kind='whip',l=.72,r=.025,y=.885,drop=.14),coat=.0025,ruff=0.,skirt=0.,feather=0.,breech=0.,clump=.0006))

def build(name):
    B=BREEDS[name]; H=B['H']; U=B.get('U',H); L=B['L']; zA=-L/2; zB=L/2; zf=zA+B['fz']*U; s=B['hl']/.235; J={}; Y=lambda a:H-(1-np.asarray(a,'f4'))*U
    top=lambda t:crv(t,ST,Y(B['top'])); bot=lambda t:crv(t,ST,Y(B['bot'])); wid=lambda t:crv(t,ST,np.array(B['wid'])*U); ce=.102*U/L*1.05
    lx=.60*max(B['wid'])*U; bo=B['bone']; c=B['coat']; hs=.55+.45*bo
    # ---- joints ----
    n0=A(0,Y(B['neck'][0]),zf+B['neck'][1]*U); n1=A(0,Y(B['neck'][2]),zf+B['neck'][3]*U); HC=n1+A(0,.030*s,-.030*s)
    J['hips']=A(0,top(.80)-.13*U,zA+.80*L); J['loin']=A(0,top(.60)-.12*U,zA+.60*L); J['chest']=A(0,top(.40)-.14*U,zA+.40*L); J['neck']=n0; J['head']=n1; J['jaw']=HC+A(0,-.024,-.004)*s; J['tongue']=HC+A(0,-.0677,-.0634)*s
    for k,g in(('L',-1),('R',1)):
        J['arm'+k]=A(g*lx,Y(.79),zf-.015*U); J['fore'+k]=A(g*lx*1.10,B['elb']*H,zf+.035*U); J['wrist'+k]=A(g*lx*1.06,.185*H*(.9+.1*bo),zf); J['hand'+k]=A(g*lx*1.06,.050*U,zf-.030*U)
        hz=zB-.165*U; J['thigh'+k]=A(g*lx*.86,B['hip']*H,hz); J['shank'+k]=A(g*lx*1.16,B['stif']*H,hz-.135*U); J['hock'+k]=A(g*lx*1.02,B['hockh']*H,hz+(.085+B['angl'])*U); J['foot'+k]=A(g*lx*1.02,.045*U,hz+(.060+B['angl'])*U)
        E=B['ear']; J['ear'+k]=HC+A(g*E['x'],E['y'],E['z'])*s
    T=B['tail']; root=dict(plume=1.0,otter=1.38,brush=1.05,sabre=1.12,bob=1.30,whip=1.22)[T['kind']]*T['r']*U/.58; t0=A(0,float(top(.935))-root*.96+T.get('up',0.)*U,zB-.080*U); dr=A(0,-T['drop'],1.); dr/=np.linalg.norm(dr); tl=T['l']*U
    for i in range(4): J[f'tail{i}']=t0+dr*tl*i/4
    TE=t0+dr*tl; R=lambda k:J[k+'R']
    # ---- body ----
    def lock(p,fy,fz,f=34,al=7): # locks of hair: long soft ridges lying along (fy,fz)
        u=fy*p[...,1]+fz*p[...,2]; w=fz*p[...,1]-fy*p[...,2]; q=np.stack([p[...,0]*f,w*f,u*al],-1); q=q+1.0*np.stack([vn(p,9),vn(p+3.1,8),vn(p+7.7,7)],-1); n=vn(q)*2; n2=vn(q*A(2.2,2.2,1.5)+9)*2
        return np.clip(1-np.abs(n)*1.9,0,1)**1.3-.45+.45*(np.clip(1-np.abs(n2)*1.9,0,1)-.4)
    def clumps(p): # back along the trunk, down the neck and breast, straight down the legs
        y=p[...,1]; z=p[...,2]; lg=sm(.56*H,.40*H,y); fr=sm(zf+.10*U,zf-.06*U,z-.25*(y-.7*H))*(1-lg); re=sm(zB-.30*U,zB-.10*U,z)*(1-lg)*.6; return lg*lock(p,-.97,.24,40,8)+fr*lock(p,-.90,.43,30,6)+re*lock(p,-.80,.60)+(1-lg-fr-re)*lock(p,-.34,.94)
    def trunk(p,grow=0.):
        z=p[...,2]; t=(z-zA)/L-.035; e=np.sqrt(np.clip(1-np.clip(np.maximum((ce+.045-t)/ce,(t-1+ce)/ce),0,1)**2,1e-5,1)); tp=top(t); bt=bot(t); w=wid(t)*(.08+.92*e)+grow; cy=tp*.47+bt*.53; up=(tp-cy)*(.08+.92*e)+grow; dn=(cy-bt)*(.08+.92*e)+grow; y=p[...,1]-cy; ry=np.where(y>0,up,dn); n=B['sq']
        k=(np.abs(p[...,0]/w)**n+np.abs(y/ry)**n)**(1/n); d=(k-1)*np.minimum(w,ry)*.95; return np.maximum(d,np.maximum(zA+.080*L-grow-z,z-zB-.02*L-grow))
    br=B['breech']*.16*U
    def legs(p): # both sides at once, so the two never melt together
        q=p.copy(); q[...,0]=np.abs(q[...,0]); h=c*.5
        d=ell(q,R('arm')*A(.92,1,1)+A(0,-.055*U,-.02*U),A(.085*U*hs,.190*U,.150*U)); d=smin(d,cone(q,A(lx*.98,Y(.64),zf-.060*U),R('fore'),.088*U*hs+h,.068*U*bo+h),.05*U)
        el=cone(q,R('fore'),R('wrist'),.064*U*bo+h,.045*U*bo+h*.8); el=smin(el,ell(q,R('fore')+A(0,.005*U,.030*U),A(.034*U*bo,.040*U,.040*U)),.03*U); d=smin(d,el,.045*U)
        d=smin(d,ell(q,R('wrist')+A(0,0,-.004*U),A(.044*U*bo,.044*U,.044*U*bo)+h*.6),.02*U); d=smin(d,cone(q,R('wrist'),R('hand')+A(0,.010*U,.004*U),.041*U*bo+h*.7,.044*U*bo+h*.6),.02*U)
        ct=(R('thigh')*.55+R('shank')*.45)*A(.98,1,1)+A(0,.005*U,.040*U); rz=.175*U*B['thigh']; qb=q.copy(); dz=qb[...,2]-ct[2]; qb[...,2]=ct[2]+np.where(dz>0,dz*rz/(rz+.62*br),dz); r=ell(qb,ct,A(.098*U*B['thigh']+.08*br,.215*min(H*1.12,U)+.10*br,rz)); r=smin(r,cone(q,A(lx*.84,float(Y(.60)),zB-.115*U),R('hock')+A(0,.075*U,.016*U),.066*U+.30*br,.030*U+.10*br),.055*U); r=smin(r,cone(q,R('thigh')+A(0,-.03*U,.02*U),R('shank')+A(0,0,.014*U),.125*U*B['thigh'],.084*U),.06*U)
        r=smin(r,cone(q,R('shank')+A(0,0,.014*U),R('hock')+A(0,.014*U,-.004*U),.076*U*bo+h,.042*U*bo+h*.7),.05*U); r=smin(r,ell(q,R('hock')+A(0,.014*U,.008*U),A(.033*U*bo,.040*U,.036*U*bo)+h*.5),.03*U); r=smin(r,cone(q,R('hock'),R('foot')+A(0,.010*U,-.004*U),.039*U*bo+h*.7,.044*U*bo+h*.6),.025*U)
        return d,r
    def paw(p,front): # four toes and a heel pad
        k=(1. if front else .93)*U*hs; q=p.copy(); q[...,0]=np.abs(q[...,0]); q=(q-J[('hand' if front else 'foot')+'R']*A(1,0,1))/k; d=ell(q,A(0,.050,-.014),A(.058,.048,.066))
        for x,z,r in((-.034,-.056,.0220),(-.0125,-.077,.0235),(.0125,-.077,.0235),(.034,-.056,.0220)): d=smin(d,smin(cone(q,A(x*.8,.052,-.020),A(x,.041,z),.022,r),ell(q,A(x*1.02,.027,z-.007),A(.0190,.026,.0215)),.010),.013)
        return np.maximum(d,-q[...,1]-.002)*k
    def claws(p):
        d=1e3*np.ones(p.shape[:-1],'f4'); q=p.copy(); q[...,0]=np.abs(q[...,0])
        for f in(1,0):
            k=(1. if f else .93)*U*hs; w=(q-J[('hand' if f else 'foot')+'R']*A(1,0,1))/k
            for x,z in((-.036,-.072),(-.0130,-.095),(.0130,-.095),(.036,-.072)): d=np.minimum(d,cone(w,A(x,.030,z),A(x*1.04,.010,z-.020),.0065,.0022)*k)
        return d
    def neck(p):
        q=p*A(B['nx'],1,1); d=cone(q,n0,n1+A(0,-.018*s,.006*s),B['nr'][0]*U,B['nr'][1]*U); return smin(d,ell(p,A(0,Y(.665),zf-.120*U),A(.680*B['wid'][2]*U,.175*U,.155*U)),.08*U)
    def tail(p):
        k=T['kind']; v=TE-t0; t=np.clip(((p-t0)@v)/(v@v),-.15,1); e=p-t0-t[...,None]*v; r=T['r']*U/.58; n=np.linalg.norm(e,axis=-1)
        if k=='plume': # a tail with a fringe hanging from it
            d=n-crv(t,[-.15,0,.1,.5,.85,1],[1.25,1.15,1.0,.95,.70,.25])*r; w=crv(t,[0,.10,.40,.78,1],[.05,.50,1.,.85,.10])*(.155 if B['skirt']<.5 else .135)*U*(1+.75*vn(p,(9,9,46))+.55*vn(p+3.3,(20,20,105))); nr=A(0,-v[2],v[1])/np.linalg.norm(v); nr=-nr if nr[1]>0 else nr; h=e@nr; fr=np.maximum(np.abs(p[...,0])-.030*U*crv(t,[0,.2,.9,1],[1,1,.7,.3])*np.clip(1-h/(w+1e-4)*.8,.1,1),np.abs(h-w*.45)-w*.55); return smin(d,np.maximum(fr,(np.abs((p-t0)@v/(v@v)-.5)-.48)*.3),.030*U)
        P=dict(otter=([-.15,0,.15,.6,.9,1],[1.45,1.42,1.30,.85,.50,.25]),brush=([-.15,0,.12,.45,.75,.93,1],[.95,1.0,1.40,2.0,1.85,1.1,.4]),sabre=([-.15,0,.15,.5,.8,1],[1.05,1.1,1.40,1.55,1.25,.3]),bob=([-.15,0,.5,1],[1.3,1.3,1.1,.55]),whip=([-.15,0,.2,1],[1.45,1.25,1.,.30]))[k]; return n-crv(t,*P)*r
    fe=B['feather']*.16*U; sk=B['skirt']*.16*U
    def fringes(p): # feathers behind the forelegs, the skirt under the belly, breeches
        q=p.copy(); q[...,0]=np.abs(q[...,0]); y=p[...,1]; z=p[...,2]; d=1e3*np.ones(y.shape,'f4'); no=vn(p,(26,10,26))*.5+vn(p+4,(60,20,60))*.35
        if fe>.004: a,b=R('fore')+A(0,-.01*U,.045*U),R('wrist')+A(0,.03*U,.030*U); t=np.clip((a[1]-y)/(a[1]-b[1]),0,1); w=fe*crv(t,[0,.35,1],[1.,.9,.25]); d=np.minimum(d,np.maximum(np.abs(q[...,0]-(a[0]+(b[0]-a[0])*t))-.020*U*(1-.4*t),np.maximum(np.abs(z-(a[2]+(b[2]-a[2])*t)-w*.42)-w*(.58+no*.5),np.maximum(y-a[1]-.02*U,b[1]-y))))
        if sk>.004: t=(z-zA)/L; yb=bot(t); w=sk*crv(t,[.12,.22,.45,.66,.80],[.5,1.,.85,.55,.15]); d=np.minimum(d,np.maximum(np.abs(p[...,0])-crv(t,[.1,.25,.6,.8],[.06,.095,.085,.05])*U*np.clip((y-(yb-w))/(w+.05*U),.12,1),np.maximum(np.abs(y-(yb+.03*U-w*.5))-(w*.5+.03*U)-w*no*.9,np.maximum(zA+.14*L-z,z-zA-.80*L))))
        return d
    def onface(p): q=(p-HC)/s; return sm(.085,-.01,q[...,2])*sm(.14,.10,np.linalg.norm(q*A(1,1,.7),axis=-1))
    def furry(p): # how long the hair is, in metres
        y=p[...,1]; leg=sm(.50*H,.30*H,y); pw=sm(.16*H,.07*H,y); f=onface(p); nk=sm(.11*U,.0,np.linalg.norm((p-(n0+n1)/2)*A(1,.8,.8),axis=-1)-.14*U); v=TE-t0; ta=((p-t0)@v)/(v@v); q=(p-HC)/s; jw=sm(-.001,.004,upper(q)-lower(shut(q)))*sm(-.030,-.062,q[...,2])*(np.linalg.norm(q,axis=-1)<.22); return c*(1-.50*leg-.25*pw)*(1-.82*np.maximum(f,jw))*(1+.5*B['ruff']*nk*(1-f))*(1+.9*sm(.05,.25,ta)*(T['kind']=='plume')*(p[...,2]>t0[2]))
    def body(p,detail=1):
        d=trunk(p); lf,lr=legs(p); d=smin(d,lf,.060*U); d=smin(d,lr,.065*U); tz=(p[...,2]-zA)/L; d=smax(d,p[...,1]-top(np.clip(tz,0,.97))-.004*U-.5*sm(.46,.30,tz),.035*U); d=smin(d,neck(p)-B['ruff']*.030*U,.11*U); d=smin(d,tail(p),.055*U); d=smin(d,fringes(p),.022*U)
        for f in(1,0): d=smin(d,paw(p,f),.016*U)
        d=smin(d,skull(p),.030*s)
        if detail: f=onface(p); d=d-(1-f)*(1-sm(.24*H,.12*H,p[...,1]))*B['clump']*clumps(p)-.0012*vn(p,(90,40,40))*(1-f)
        return d
    # ---- head: in the head's own frame, as if every head were a golden's ----
    M=B['mz']; ML=.128*M['l']; Ey=B['eye']; ec=A(Ey['x']*(.5+.5*B['sw']),Ey['y'],Ey['z']); gaze=A(.23 if name=='tofu' else .36,.02,-1); gaze/=np.linalg.norm(gaze); gu=np.cross(gaze,A(0,1,0)); gu/=np.linalg.norm(gu); gu=-gu if gu[0]<0 else gu; gv=np.cross(gu,gaze); gv=gv if gv[1]>0 else -gv; ct,st=np.cos(Ey['tilt']),np.sin(Ey['tilt']); gu,gv=gu*ct+gv*st,gv*ct-gu*st
    mu=[0,.16,.38,.66,.88,1]; ns=1-M['stop']; dp=M['drop']; mh=M['h']; mt=lambda t:crv(t,mu,np.array([.038,.0215+.014*ns,.0165+.010*ns,.0135+.003*ns,.0110,.0030])+dp*np.array(mu)); mw=lambda t:crv(t,mu,np.array([.049/M['w']*(.5+.5*M['w']),.0405,.0350,.0325,.0295,.0215])*M['w'])
    ml=[0,.12,.25,.45,.66,.84,.94,1]; mb=lambda t:crv(t,ml,np.array([-.0270,-.0365,-.0440,-.0495*mh,-.0492*mh,-.0440*mh,-.0375*mh,-.0290*mh])+dp*np.array(ml)) # the lip line: lowest in the middle, turned up at the corner
    HJ=A(0,-.024,-.004); OPEN=.36; co,so=np.cos(OPEN),np.sin(OPEN)
    def shut(q): r=q-HJ; o=q.copy(); o[...,1]=HJ[1]+r[...,1]*co-r[...,2]*so; o[...,2]=HJ[2]+r[...,1]*so+r[...,2]*co; return o # where a point of the open jaw is when the mouth is closed
    def lower(q): # the jaw, drawn closed: it tucks in behind the upper lip
        z=q[...,2]; t=(-.026-z)/ML; u=t/.955; e=np.sqrt(np.clip(1-np.clip((u-.80)/.20,0,1)**2.2,1e-4,1)); w=(mw(t)-.0052*sm(.05,.35,t))*(.30+.70*e); tp=mb(t)+.0050; bt=crv(t,[-.3,0,.3,.6,.88,1],np.array([-.070,-.0710,-.0700,-.0675,-.0640,-.0575])*(.45+.55*mh))+dp*np.clip(t,0,1); cy=(tp+bt)/2; ry=(tp-bt)/2*(.50+.50*e); k=(np.abs(q[...,0]/w)**2.5+np.abs((q[...,1]-cy)/ry)**2.5)**(1/2.5); return np.maximum((k-1)*np.minimum(w,ry),np.maximum(-.26-t,u-1)*ML)
    def mouth(q): # between the lips, and the hollow behind them: two fields, both negative inside
        c=shut(q); z=q[...,2]; t=(-.026-z)/ML; tc=(-.026-c[...,2])/ML; x=np.abs(q[...,0]); gap=np.maximum(np.maximum(q[...,1]-mb(t)+.0004,mb(tc)+.0046-c[...,1]),z+.0455); ends=np.maximum(z+.055,-.026-ML*.90-z); up=np.maximum(np.maximum(x-(mw(t)-.0078),q[...,1]-mb(t)-.0115),mb(t)-.004-q[...,1]); dn=np.maximum(np.maximum(x-(mw(tc)-.0125),mb(tc)-.0045-c[...,1]),c[...,1]-mb(tc)-.008); return gap,np.maximum(np.minimum(up,dn),ends)
    def upper(q):
        m=q.copy(); m[...,0]=np.abs(m[...,0]); x=m[...,0]; y=q[...,1]; z=q[...,2]; sw=B['sw']; sh=B['sh']
        d=ell(q,A(0,.012,.012),A(.063*sw,.055*sh,.076));
        if name=='tofu': d=smin(d,ell(m,A(.034,-.009,-.033),A(.036,.038,.043)),.021) # rounded cheek and whisker pad
        d=smin(d,ell(m,A(.013*sw,.027*sh,-.030),A(.037*sw,.034*sh,.040)),.024); d=smin(d,ell(m,A(.038*sw,-.022,-.008),A(.029*sw*B['ck'],.038,.050)),.028); d=smin(d,ell(m,A(.028*sw,.0385*sh,-.050),A(.018,.0090,.015)),.014)
        t=(-.026-z)/ML; e=np.sqrt(np.clip(1-np.clip((t-.80)/.20,0,1)**2.2,1e-4,1)); tp=mt(t); bt=mb(t)-.0016; w=mw(t)*(.42+.58*e); cy=(tp+bt)/2; ry=(tp-bt)/2*(.45+.55*e); n=2.7; k=(np.abs(x/w)**n+np.abs((y-cy)/ry)**n)**(1/n); d=smin(d,np.maximum((k-1)*np.minimum(w,ry),np.maximum(-.02-t,t-1.0)*ML),.020)
        d=smin(d,ell(m,A(.0160*M['w'],-.0300*mh+dp*.7,-.026-ML*.72),A(.0158*M['w'],.0172*mh,.032)),.010)                     # lips
        ny=mt(np.array(.93)); nz=-.026-ML; d=smin(d,ell(q,A(0,ny-.0085,nz+.002),A(.0168*(.25+.75*M['w']),.0112,.0115)),.0060); nw=.25+.75*M['w']       # nose leather, nostrils, the groove below
        d=smax(d,-ell(m,A(.0078*nw,ny-.0100,nz-.0080),A(.0040,.0034,.0062)),.003); d=smax(d,-box(m,A(.0135*nw,ny-.0125,nz-.0020),A(.0050,.0012,.0070),.001),.002); d=smax(d,-box(q,A(0,ny-.0270,nz-.004),A(.0008,.010,.010),.0005),.002)
        f=m-ec; n=np.linalg.norm(f,axis=-1); d=smin(d,n-.0148,.009); lid=np.maximum((np.abs((f@gu)/Ey['w'])**2.1+np.abs((f@gv)/Ey['h'])**1.9)**.5-1,-(f@gaze)/.01); d=smax(d,-lid*.0062,.0024); return np.minimum(d,n-Ey['r']*.93) # lids round the eye
    def skull(p): q=(p-HC)/s; d=smin(upper(q),lower(shut(q)),.0015+.017*sm(-.062,-.030,q[...,2])); g,h=mouth(q); return smax(smax(d,-g,.0026),-h,.0030)*s
    TG=np.array([[-.040,-.0450],[-.075,-.0440],[-.108,-.0415],[-.132,-.0355],[-.1450,-.0315],[-.1535,-.0340],[-.1590,-.0405],[-.1615,-.0485]]); TG[:,0]=-.026+(TG[:,0]+.026)*M['l']; TG[:,1]+=dp*np.linspace(0,1,8)
    def tongue(p): # it lies in the jaw, comes up over the lower teeth and hangs a little
        q=shut((p-HC)/s); best=np.full(q.shape[:-1],9.,'f4'); at_=np.zeros(q.shape[:-1],'f4'); side=at_.copy(); zy=q[...,[2,1]]
        for i in range(7): a_,b_=TG[i],TG[i+1]; v=b_-a_; u=np.clip(((zy-a_)@v)/(v@v),0,1); r=zy-a_-u[...,None]*v; dd=np.linalg.norm(r,axis=-1); m=dd<best; best=np.where(m,dd,best); at_=np.where(m,(i+u)/7,at_)
        w=crv(at_,[0,.4,.7,.86,.95,1],[.0120,.0145,.0160,.0158,.0125,.0060])*(.3+.7*M['w']); x=np.abs(q[...,0]); dish=.0012*np.cos(np.clip(x/w,0,1)*3.1); k=(np.abs(x/w)**2.4+np.abs((best+dish*.5)/.0040)**2.4)**(1/2.4); return (k-1)*.0040*s
    def teeth(p,low):
        q=(p-HC)/s; q=shut(q) if low else q; m=q.copy(); m[...,0]=np.abs(m[...,0]); w=M['w']; zc=-.026-ML*.80; yb=float(mb(np.array(.80))); yc=float(mb(np.array(.87))); return (cone(m,A(.0118*w,yc+.002,zc-.0085),A(.0122*w,yc+.0135,zc-.0095),.0029,.0006) if low else cone(m,A(.0168*w,yb+.010,zc+.002),A(.0166*w,yb-.0095,zc+.004),.0032,.0006))*s
    Eo=B['ear']
    def earaxes(): ax=A(Eo['lean'],1,Eo['back']); ax/=np.linalg.norm(ax); fd=A(Eo['turn'],0,-1); fd=fd-ax*(fd@ax); fd/=np.linalg.norm(fd); ac=np.cross(ax,fd); return ax,fd,ac if ac[0]>0 else -ac
    def prick(p,g): # an upright ear: a cup with a rounded rim, open to the front. gives the field, how far up, how far across, the field of the hollow
        ax,fd,ac=earaxes(); f=((p-HC)/s)*A(g,1,1)-A(Eo['x'],Eo['y'],Eo['z']); l=Eo['l']; w=Eo['w']; v=f@ax; h=f@fd; u=f@ac; fo=Eo.get('fold',0.); extra=0.
        if fo: # the tip tips over to the front, in a soft curve
            vk=l*(1-fo); rb=.0115; th=2.45; a=np.arctan2(v-vk,rb-h); a=np.where(a<-1.5708,a+6.2832,a); r=np.hypot(v-vk,rb-h); bent=(v>vk)|(h>rb); mid=bent&(a<=th)&(a>=0); far=bent&(a>th); cx,sx=np.cos(th),np.sin(th); X=v-vk; Y_=rb-h; along=X*cx*-1*-1+0; tang=X*np.cos(th)*1.0; 
            v2=np.where(mid,vk+rb*np.clip(a,0,th),v); h2=np.where(mid,rb-r,h); ta=X*np.cos(th)-Y_*np.sin(th)*1.0; ra=X*np.sin(th)+Y_*np.cos(th); ta=-(-ta); v3=vk+rb*th+np.maximum(-(Y_*np.sin(th)-X*np.cos(th)),0); h3=rb-ra; v=np.where(far,v3,v2); h=np.where(far,h3,h2)
        t=v/l; x=np.clip((t-.20)/.80,0,1); W=w*(.84+.16*sm(-.15,.20,t))*np.maximum(1-x**1.35,0)**Eo.get('tip',.60)+1e-4; W=W*(.50+.50*sm(-.022,.020,v)); D_=W*Eo.get('deep',.66)*(1-.30*np.clip(t,0,1)); th_=Eo.get('th',.0044)*(1-.30*np.clip(t,0,1)); hc=.20*D_-.0035*np.clip(t,0,1)
        k=np.hypot(u/W,(h-hc)/D_); do=np.maximum((k-1)*np.minimum(W,D_),np.maximum(v-l,-v-.022)); Wi=np.maximum(W-th_,1e-4); Di=np.maximum(D_-th_,1e-4); ki=np.hypot(u/Wi,(h-hc-th_*.35)/Di); di=np.maximum((ki-1)*np.minimum(Wi,Di),.009-v); d=smax(do,-di,.0030); d=smax(d,h-hc-.16*D_,.0042); return d*s,t,u/W,di
    def ear(p,g):
        if Eo['kind']!='drop': return prick(p,g)[0]
        f=((p-HC)/s)*A(g,1,1)-A(Eo['x'],Eo['y'],Eo['z']); l=Eo['l']; w=Eo['w']; v=-f[...,1]; t=np.clip(v/l,-.35,1.1); xs=Eo['out']*crv(t,[-.35,-.18,-.02,.16,.45,.75,1.1],[-1.2,-.55,.30,.78,1.,.98,.78]); zc=-.014*t-.004+Eo['fwd']*t; hw=w*np.minimum(sm(-.34,.10,t)*.52+.48,np.sqrt(np.clip(1-np.clip((t-.30)/.70,0,1)**2.5,0,1)))+1e-4; u=(f[...,2]-zc)/hw; n=np.clip(np.abs(u),0,1.3); xs=xs-.013*n**2+.0016*np.sin(f[...,2]*190+t*3)*sm(.1,.6,t); th=Eo.get('th',.0058)*(1-.40*np.minimum(n,1)**2)*(1-.20*np.clip(t,0,1)); return smax((np.abs(f[...,0]-xs)-th)*.85,np.maximum((np.abs(u)-1)*np.minimum(hw,.02),np.maximum((v-l)*.8,-v-.021)),.006)*s # a leaf that dives into the skull at the top, stands out a little, then hangs
    def panel(p): y=p[...,1]; z=p[...,2]; return zf-.015*U-.16*np.maximum(Y(.98)-y,0),zA+(.575-.06*sm(Y(.9),Y(.6),y))*L,Y(.60)+.030*U*np.cos((z-zf-.10*U)/(.30*U)*3.1)
    def vest(p): # patrol vest: a saddle that hugs the chest, a breast strap, a belly strap and a handle on top
        x=np.abs(p[...,0]); z=p[...,2]; y=p[...,1]; f=smin(smin(trunk(p),legs(p)[0],.06*U),neck(p)-B['ruff']*.015*U,.10*U); z1,z2,yb=panel(p); rim=sm(.045,.0,z2-z)*(z>z1+.02)*(y>yb); f=f-(.0065+c*.30)*(1-.72*rim); sh=np.abs(f)-.0042; d=smax(smax(z1-z,z-z2,.05*U),yb-y,.05*U); d=np.maximum(sh,np.maximum(d,y-Y(1.06)))
        bl=np.maximum(sh,np.maximum(np.abs(z-(zf+.245*U))-.030*U,y-Y(.66))); bs=np.maximum(sh,np.maximum(np.abs(y-(Y(.655)+.42*(z-zf+.06*U)))-.036*U,z-zf-.01*U)); d=np.minimum(d,np.minimum(bl,bs)); hy=top(.36)+.034*U+c*.3; hz=zf+.14*U
        return np.minimum(d,np.maximum(np.maximum(np.abs(np.hypot((y-hy+.018*U)*1.29,np.maximum(np.abs(z-hz)-.030*U,0))-.040*U)-.0035,x-.016*U),hy-.03*U-y))
    def tag(p): # blue disc on the front of the collar, slightly tilted with the neck
        c=n0*.30+n1*.70+A(0,-.027,-.056)
        q=p-c
        return smax(np.hypot(q[...,0],q[...,1]*.80-q[...,2]*.60)-.0125,np.abs(q[...,1]*.60+q[...,2]*.80)-.0022,.0010)
    return dict(tag=tag,panel=panel,mouth=mouth,upper=upper,lower=lower,shut=shut,mb=mb,mw=mw,prick=prick,earaxes=earaxes,B=B,J=J,H=H,U=U,L=L,s=s,HC=HC,body=body,skull=skull,tongue=tongue,teeth=teeth,ear=ear,claws=claws,vest=vest,furry=furry,onface=onface,zf=zf,zA=zA,zB=zB,t0=t0,TE=TE,lx=lx,ec=ec,gaze=gaze,gu=gu,gv=gv,n0=n0,n1=n1,ML=ML,bot=bot,top=top,Y=Y,mt=mt)

# ---------- from field to surface ----------
def surf(f,lo,hi,h): # coarse first, then fine only near the surface
    c=h*4; lo=np.asarray(lo,'f8'); n=[int(np.ceil((b-a)/c))+1 for a,b in zip(lo,hi)]; P=np.stack(np.meshgrid(*[lo[i]+np.arange(n[i])*c for i in range(3)],indexing='ij'),-1).astype('f4'); D=f(P); N=[(k-1)*4+1 for k in n]; up=lambda a:np.repeat(np.repeat(np.repeat(a,4,0),4,1),4,2)[:N[0],:N[1],:N[2]]; V=up(D).astype('f4'); M=binary_dilation(up(np.abs(D)<c*2.2),iterations=3); I=np.argwhere(M); Q=(lo+I*h).astype('f4'); out=np.empty(len(Q),'f4')
    for a in range(0,len(Q),300000): out[a:a+300000]=f(Q[a:a+300000])
    V[M]=out; v,t,_,_=marching_cubes(V,0.); return (v*h+lo).astype('f4'),t.astype(np.int32)
def grad(f,p,e): o=np.eye(3,dtype='f4')*e; return np.stack([f(p+o[i])-f(p-o[i]) for i in range(3)],-1)
def links(v,t): a=sparse.coo_matrix((np.ones(len(t)*3),(np.r_[t[:,0],t[:,1],t[:,2]],np.r_[t[:,1],t[:,2],t[:,0]])),shape=(len(v),)*2).tocsr(); a=a+a.T; a.data[:]=1; return a
def biggest(v,t,keep=1): # drop crumbs
    k,l=sparse.csgraph.connected_components(links(v,t),False); ok=np.isin(l,np.argsort(-np.bincount(l))[:keep]); m=np.cumsum(ok)-1; t=t[ok[t[:,0]]]; return v[ok],m[t].astype(np.int32)
def sphere(c,r,n=12):
    a=np.repeat(np.arange(n+1)/n*np.pi,2*n); b=np.tile(np.arange(2*n)/n*np.pi,n+1); P=np.stack([np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)],-1); i,j=np.meshgrid(np.arange(2*n),np.arange(n)); i=i.ravel(); j=j.ravel(); q=j*2*n+i; w=j*2*n+(i+1)%(2*n); return (P*r+c).astype('f4'),np.r_[np.stack([q,w,q+2*n],-1),np.stack([w,w+2*n,q+2*n],-1)].astype(np.int32)
unit=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
def weights(D,p): # which bones carry each point, before smoothing over the surface
    J=D['J']; U=D['U']; H=D['H']; L=D['L']; zA=D['zA']; zB=D['zB']; zf=D['zf']; s=D['s']; HC=D['HC']; lx=D['lx']; Y=D['Y']; x,y,z=p.T; ax=np.abs(x); W=np.zeros((len(p),len(BONES)),'f4'); right=(x>0)
    a=sm(zA+.40*L,zA+.62*L,z); b=sm(zA+.62*L,zA+.86*L,z); W[:,2]=1-a; W[:,1]=a*(1-b); W[:,0]=a*b
    v=D['n1']-D['n0']; u=((p-D['n0'])@v)/(v@v); kh=sm(-.032*s,.030*s,(p-(HC+A(0,-.030,.052)*s))@A(0,.35,-.937))*sm(.25,.60,u); kn=np.maximum(sm(-.25,.55,u)*sm(zf+.16*U,zf-.04*U,z),kh); W*=(1-kn)[:,None]; W[:,3]=kn*(1-kh/np.maximum(kn,1e-6)); W[:,4]=kh
    q=(p-HC)/s; kj=sm(-.0012,.0035,D['upper'](q)-D['lower'](D['shut'](q)))*sm(-.014,-.056,q[:,2])*(np.abs(q[:,0])<.07)*sm(.30,.20,np.linalg.norm(q,axis=1)); W*=(1-kj)[:,None]; W[:,5]+=kj
    v=D['TE']-D['t0']; t=((p-D['t0'])@v)/(v@v); off=np.linalg.norm(p-D['t0']-np.clip(t,0,1)[:,None]*v,axis=1); kt=sm(-.05,.12,t)*sm(.24*U,.15*U,off)*(z>D['t0'][2]-.02*U); W*=(1-kt)[:,None]; tt=t*4; e=[np.ones_like(t)]+[sm(i-.28,i+.28,tt) for i in(1,2,3)]+[np.zeros_like(t)]
    for i in range(4): W[:,8+i]+=kt*e[i]*(1-e[i+1])
    for names,RR,lift in((('arm','fore','wrist','hand'),(.150,.115,.100,.100),(Y(.90),Y(.54))),(('thigh','shank','hock','foot'),(.215,.140,.105,.100),(Y(.95),Y(.64)))):
        P=[J[n+'R'] for n in names]; P.append(P[3]+A(0,-.045*U,-.07*U)); q=np.stack([ax,y,z],-1); best=np.full(len(p),9.); rr=np.zeros(len(p))
        for i in range(4):
            v=P[i+1]-P[i]; t=np.clip(((q-P[i])@v)/(v@v),0,1); d=np.linalg.norm(q-P[i]-t[:,None]*v,axis=1); R0=RR[i]+((RR[i+1] if i<3 else .1)-RR[i])*t; R0=R0*U*(1+.55*sm(0,.06*U,z-(P[i]+t[:,None]*v)[:,2])); r=d/R0; m=r<best; best=np.where(m,r,best)
        wl=sm(1.30,.80,best)*sm(.22*lx,.70*lx,ax)*sm(lift[0],lift[1],y)*sm(0,.02,1.02*np.ones(len(p))); ch=np.zeros((len(p),4),'f4'); run=np.ones(len(p))
        for i in(1,2,3): d1=unit(P[i]-P[i-1]); d2=unit(P[i+1]-P[i]); r=(.050,.030,.014)[i-1]*U; b=sm(-r,r,(q-P[i])@unit(d1+d2)); ch[:,i-1]=run*(1-b); run=run*b
        ch[:,3]=run; W*=(1-wl)[:,None]
        for i,n in enumerate(names): W[right,BI[n+'R']]+=(wl*ch[:,i])[right]; W[~right,BI[n+'L']]+=(wl*ch[:,i])[~right]
    return W/W.sum(1)[:,None]
def smooth_on(v,t,W,n): a=links(v,t); d=sparse.diags(1/np.maximum(np.asarray(a.sum(1)).ravel(),1)); a=(d@a).astype('f4'); [W:=.45*W+.55*(a@W) for _ in range(n)]; return W
def flow(D,p): # which way the hair lies
    J=D['J']; U=D['U']; H=D['H']; x,y,z=p.T; zf=D['zf']; lg=sm(.56*H,.42*H,y); fr=sm(zf+.10*U,zf-.08*U,z-.25*(y-.7*H)); f=D['onface'](p); v=unit((D['TE']-D['t0'])[None])[0]; t=((p-D['t0'])@v)/np.linalg.norm(D['TE']-D['t0']); tl=sm(-.02,.10,t)*(z>D['t0'][2]-.02*U); nose=D['HC']+A(0,.005,-.026-D['ML'])*D['s']; hd=unit(p-nose)*A(1,1,1)+A(0,-.10,.30)
    F=A(0,-.34,.94)*(1-fr)[:,None]+A(0,-.90,.43)*fr[:,None]; F=F*(1-lg)[:,None]+A(0,-.97,.24)*lg[:,None]; F=F*(1-tl)[:,None]+(v+A(0,-.35,0))*tl[:,None]; F=F*(1-f)[:,None]+hd*f[:,None]; return unit(F)
def swell(D): # into a space where the head is nearly twice its size, and back
    s=D['s']; c=D['HC']+A(0,-.015,-.06)*s; R=np.linspace(0,3,6000)*s; G=R*(1+.95*sm(.52*s,.075*s,R)); ray=lambda p,X,Y:(lambda r:(c+(p-c)*(np.interp(r,X,Y)/np.maximum(r,1e-9))[...,None]).astype('f4'))(np.linalg.norm(p-c,axis=-1)); return lambda p:ray(p,R,G),lambda w:ray(w,G,R),c
def squeeze(D,v,t,n,agg=4): # fewer triangles, kept longest where the face is
    to,back,_=swell(D); w=to(v)
    for _ in range(5):
        if len(t)>n*1.12: w,t=fs.simplify(w,t,target_reduction=min(.97,1-n/len(t)),agg=agg)
    return back(w),t
def order(P): # neighbours next to each other, which packs better
    q=((P-P.min(0))/(np.ptp(P,0).max()+1e-9)*1023).astype(np.int64); k=np.zeros(len(P),np.int64)
    for b in range(10):
        for a in range(3): k|=((q[:,a]>>b)&1)<<(3*b+a)
    return np.argsort(k)
def delta(a): a=np.asarray(a); return np.concatenate([np.diff(a[:,i].astype(np.int64),prepend=0) for i in range(a.shape[1])]) # column by column, each as the step from the one before
def bake(name,out):
    D=build(name); B,H,U,s,HC,J=(D[k] for k in('B','H','U','s','HC','J')); h=.0031*max(.62,min(1,U/.58)); lo=A(-.32*U-.03,-.004,HC[2]-.20*s); hi=A(.32*U+.03,HC[1]+.12*s,D['TE'][2]+.05); got={}
    def part(k,f,lo,hi,h,keep,tri,mat): v,t=surf(f,lo,hi,h); v,t=biggest(v,t,keep); got[k]=(f,v,t,tri,mat,h)
    to,back,c0=swell(D); big=to(np.stack(np.meshgrid(*[np.linspace(lo[i],hi[i],25) for i in range(3)],indexing='ij'),-1).reshape(-1,3).astype('f4')); part('coat',lambda w:(lambda q:D['body'](q)*(np.linalg.norm(w-c0,axis=-1)/np.maximum(np.linalg.norm(q-c0,axis=-1),1e-6)))(back(w)),np.minimum(lo,big.min(0))-h*4,np.maximum(hi,big.max(0))+h*4,h,1,(10200,3300,1000,300),'coat'); f,v,t=got['coat'][:3]; got['coat']=(D['body'],back(v),t)+got['coat'][3:]; a,b=HC-A(.10,.16,.21)*s,HC+A(.10,.06,.05)*s;
    if name!='tofu':
        part('tongue',D['tongue'],a,b,.0016*s,1,(260,110,0,0),'tongue'); part('claw',D['claws'],lo,A(hi[0],.06*U,hi[2]),.0026*U/.58,16,(560,0,0,0),'claw')
        part('tooth1',lambda p:D['teeth'](p,1),a,b,.0011*s,2,(90,0,0,0),'tooth')
    else:
        c=D['n0']*.30+D['n1']*.70+A(0,-.027,-.056)
        part('tag',D['tag'],c-A(.018,.018,.018),c+A(.018,.018,.018),.001,1,(120,60,32,0),'tag')
    for g,n in((-1,'earL'),(1,'earR')): part(n,lambda p,g=g:D['ear'](p,g),HC-A(.15,.16,.12)*s,HC+A(.15,.19,.13)*s,.0021*s,1,(620,300,80,24),'ear')
    if B['vest']: part('vest',D['vest'],lo,hi,.0036,4,(2600,900,300,90),'vest')
    # weights on the finest surface, then smoothed along it
    f,v,t=got['coat'][:3]; W=smooth_on(v,t,weights(D,v),70); tree=cKDTree(v); f0=lambda p:D['body'](p,0); blob=b''; head=[]; last={}
    def skin(k,p):
        W2=np.zeros((len(p),len(BONES)),'f4')
        if k=='coat' or k=='vest':
            d,i=tree.query(p,k=3); q=1/(d+1e-5); q/=q.sum(1)[:,None]; W2=(W[i]*q[...,None]).sum(1)
        elif k=='tag': W2[:,3]=1
        elif k=='tooth1': W2[:,5]=1
        elif k=='tongue': W2[:,28]=1
        elif k=='tooth0' or k=='eye': W2[:,4]=1
        elif k in('earL','earR'): E=B['ear']; v=(p-J[k])/s; r=-v[:,1]/E['l'] if E['kind']=='drop' else v@unit(A(E['lean']*(1 if k=='earR' else -1),1,E['back'])[None])[0]/E['l']; b=sm(-.12,.30,r) if E['kind']=='drop' else sm(-.22,.10,r); W2[:,BI[k]]=b; W2[:,4]=1-b
        elif k=='claw': W2[np.arange(len(p)),np.where(p[:,2]<0,18,26)+(p[:,0]>0)]=1
        return W2
    for lv in range(4):
        cols=[[] for _ in range(8)]; F=[]; n0=0
        def push(p,n,w,mat,fl,fur,ext,t):
            nonlocal n0
            for c,x in zip(cols,(p,n,w,np.full(len(p),MAT[mat]),fl,fur,ext)): c.append(x)
            F.append(t+n0); n0+=len(p)
        for k,(f,v0,t0_,tri,mat,hh) in got.items():
            if not tri[lv]: continue
            p,t=last.get(k,(v0,t0_)); n=tri[lv]*(1 if k!='coat' else max(.8,min(1.15,U/.55)))*((1,1,1.5,2.6)[lv] if k=='coat' and H<.8*U else 1); # short legs are the first thing to go, so short dogs keep more far off
            p,t=squeeze(D,p,t,int(n)) if k=='coat' else (lambda r:r)(fs.simplify(p,t,target_reduction=min(.99,1-n/len(t)),agg=4) if len(t)>n*1.1 else (p,t)); last[k]=(p,t); p=p.astype('f4'); t=t.astype(np.int32)
            g=unit(grad(f,p,(.0016,.003,.007,.012)[lv]*(1 if k in('coat','vest') else .6))); fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); t=t if (fn*g[t].sum(1)).sum()>0 else t[:,::-1]; n=len(p); q=(p-HC)/s; fl=flow(D,p); fl=unit(fl-(fl*g).sum(1)[:,None]*g); fur=np.zeros(n); ext=np.zeros((n,4),'f4')
            if k=='coat':
                fur=D['furry'](p); ao=np.ones(n)
                for d in(.02,.05,.10): ao=np.minimum(ao,.25+.85*np.clip(f0(p+g*d*U/.58)/(d*U/.58),0,1))
                ex,ey=D['ec'],B['eye']; m=q*A(np.sign(1),1,1); m[:,0]=np.abs(m[:,0]); e=m-ex; rim=sm(1.55,1.12,(np.abs((e@D['gu'])/ey['w'])**2.1+np.abs((e@D['gv'])/ey['h'])**1.9)**.5)*(np.linalg.norm(e,axis=1)<.022); ML=D['ML']; c=D['shut'](q); tu=(-.026-q[:,2])/ML; tl=(-.026-c[:,2])/ML; gp,ho=D['mouth'](q); ju=D['upper'](q)-D['lower'](c); kj=sm(-.0012,.0035,ju); deep=lambda w:sm(.0014,.0042,-np.minimum(D['upper'](w),D['lower'](w))); inm=(deep(q)*(1-kj)+deep(c)*kj)*sm(-.036,-.044,q[:,2]); fr=sm(-.041,-.048,q[:,2])*(gp<.0075)*(tu<1.12); lips=np.zeros(n); pad=sm(-.5,-.9,g[:,1])*sm(.030*U,.012*U,p[:,1])
                ny=D['mt'](np.array(.93)); no=sm(1.24,1.0,np.linalg.norm((q-A(0,ny-.0085,-.026-ML+.001))/(A(.0168*(.25+.75*B['mz']['w']),.0112,.0125)+.0012),axis=1)); ext=np.stack([ao,np.maximum(np.maximum(rim,np.maximum(lips,inm)),pad),np.maximum(no,inm),np.zeros(n)],-1); fur=fur*(1-np.maximum(rim,np.maximum(np.maximum(lips,inm),no)))*(1-sm(.013 if lv else .006,.004 if lv else .001,gp)*(q[:,2]<-.036))
                if B['vest']: z1,z2,yb=D['panel'](p); ed=np.minimum(np.minimum(p[:,2]-z1,z2-p[:,2]),p[:,1]-yb)*(p[:,1]<D['Y'](1.07)); fur=fur*(1-.9*sm(-.012,.004,ed)); p=(p-g*(.013*sm(.004,.050,ed))[:,None]).astype('f4') # flat under the vest, and a little in, so it never shows through
            elif k in('earL','earR'):
                sg=1 if k=='earR' else -1; ext[:,0]=1
                if B['ear']['kind']=='drop': ext[:,1]=sm(.05,.55,g@A(-sg,0,0)); fur=(B['coat']*.45+.0015)*(1-.7*ext[:,1]); fl=A(0,-1,.12)*np.ones((n,1))
                else: # how deep in the cup, and a fringe of longer hair along the inner front edge
                    ax,fd,ac=D['earaxes'](); m3=A(sg,1,1); _,tt,uu,di=D['prick'](p,sg); ins=sm(.0022,.0006,np.abs(di)); rimf=sm(.35,.75,(g*m3)@fd)*(1-ins); edge=sm(-.35,-.80,uu)*sm(.95,.70,tt)*sm(-.10,.05,tt)*np.maximum(rimf,ins*.55); ext[:,0]=np.where(ins>.3,.34+.66*sm(.02,.80,tt),1); ext[:,1]=np.maximum(ins,rimf*.45); ext[:,2]=edge; fur=(B['coat']*.38+.0016)*(1-.85*ins)*(1-.3*np.clip(tt,0,1))+edge*.0115; fl=ax*(1-.45*edge)[:,None]+ac*(.95*edge)[:,None]+fd*(.35*edge)[:,None]; fl=fl*m3
                fl=unit(fl-g*(g*fl).sum(1)[:,None])
            elif k=='vest': z1,z2,yb=D['panel'](p); ed=np.minimum(np.minimum(p[:,2]-z1,z2-p[:,2]),p[:,1]-yb); ext[:,0]=1; ext[:,1]=np.clip(ed/.06+.25,0,1); ext[:,2]=(ed<-.004)
            else: ext[:,0]=1
            push(p,g,skin(k,p),mat,fl,fur,ext,t)
        for g in(-1,1): # eyes: the hair channels carry where the eye is looking
            c=HC+D['ec']*A(g,1,1)*s; r=B['eye']['r']*s; p,t=sphere(c,r,(9,6,4,3)[lv]); n=unit(p-c); m=n*A(g,1,1); keep=(m@D['gaze'])[t].max(1)>-.1; t=t[keep]; t=t if lv<9 else t; fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); t=t if (fn*n[t].sum(1)).sum()>0 else t[:,::-1]; u,i=np.unique(t,return_inverse=True); push(p[u],n[u],skin('eye',p[u]),'eye',np.stack([m@D['gu'],m@D['gv'],m@D['gaze']],-1)[u],np.zeros(len(u)),np.tile(A(1,0,0,0),(len(u),1)),i.reshape(t.shape).astype(np.int32))
        P,N,W3,MT,FL,FU,EX=[np.concatenate(c) for c in cols[:7]]; F=np.concatenate(F); o=np.argsort(-W3,axis=1)[:,:4]; ww=np.take_along_axis(W3,o,1); ww/=ww.sum(1)[:,None]; wq=np.round(ww*255).astype(int); wq[:,0]+=255-wq.sum(1); ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); F=F[ok]; od=order(P); back_=np.argsort(od); P,N,MT,FL,FU,EX,o,wq=[x[od] for x in(P,N,MT,FL,FU,EX,o,wq)]; F=back_[F]; k0=F.argmin(1); F=np.stack([F[np.arange(len(F)),(k0+i)%3] for i in range(3)],-1); F=F[np.lexsort((F[:,1],F[:,0]))]
        D8=lambda a:(delta(a)&255).astype('u1'); cells=[(delta(np.round(P*16000))&65535).astype('<u2'),D8(np.c_[np.round(N*127),MT]),D8(o),D8(wq),D8(np.c_[np.round(FL*90),np.round(np.clip(FU*4000,0,127))]),D8(np.round(np.clip(EX,0,1)*255)),(delta(F)&65535).astype('<u2')]; off=[]
        for b in cells: blob+=b'\0'*((-len(blob))%4); off.append(len(blob)); blob+=b.tobytes()
        head.append(dict(nv=len(P),ni=int(F.size),off=off)); print(name,'level',lv,len(P),'points',len(F),'triangles')
    R=lambda v:[round(float(x),4) for x in v]; js=json.dumps(dict(levels=head,joints={k:R(v) for k,v in J.items()},bones=BONES,H=H,U=round(float(U),4),L=D['L'],s=round(s,4),HC=R(HC),ML=round(D['ML'],4),zf=round(float(D['zf']),4),tail=[R(D['t0']),R(D['TE'])],lx=round(lx_(D),4),belly=round(float(D['Y'](min(B['bot']))),4),open=.36,lips=[round(float(D['mb'](np.array(x))),5) for x in(0,.12,.25,.45,.66,.84,.94,1)])).encode(); js+=b' '*((-len(js))%4); data=gzip.compress(struct.pack('<I',len(js))+js+blob,9,mtime=0); open(os.path.join(out,f'dog-{name}.bin'),'wb').write(data); print(name,len(data),'bytes')
lx_=lambda D:float(D['lx'])
if __name__=='__main__':
    for n in sys.argv[2:] or BREEDS: bake(n,sys.argv[1])

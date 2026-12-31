"""Ten-metre curves: share of each cell still bare at each snow depth; forest cells filled in from open ground like them."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import json,numpy as np,time; from scipy import ndimage as nd; from PIL import Image
S=WORK; t0=time.time(); D=np.load('stack.npz'); A=D['a'].astype('f4')/1e4; P=json.load(open('pick.json')); q=np.load('fsc.npz'); H=q['H'].astype('f4'); el=q['el']; melt=q['melt']
g,sw,r,n,b=[A[:,i] for i in range(5)]; nd_=(g-sw)/np.maximum(g+sw,1e-3); fsc=np.clip((nd_-.02)/.55,0,1); fsc=np.where(g<.012,np.nan,fsc)
nz,nx=el.shape; X0,Z0,C=-1800,-2120,10; dem=np.load(S+'geo/dem1.npy')[Z0+2816:Z0+2816+nz*C,X0+2560:X0+2560+nx*C]; T=np.load(S+'geo/top.npz')['top'][Z0+2816:Z0+2816+nz*C,X0+2560:X0+2560+nx*C]; veg=np.clip(np.where(T<0,0,T-dem),0,40)
B=lambda a:a.reshape(nz,C,nx,C).mean((1,3)); can=B((veg>2.2).astype('f4')); dm=B(dem); gy,gx=np.gradient(nd.gaussian_filter(dm,.8),C); sl=np.hypot(gx,gy); asp_n=gy/np.maximum(sl,.02)*np.clip(sl*3,0,1); asp_e=-gx/np.maximum(sl,.02)*np.clip(sl*3,0,1)   # +n: faces north, +e: faces east
rough=np.sqrt(B((dem-nd.gaussian_filter(dem,3))**2)); wide=nd.gaussian_filter(dm,4)-dm
hold=np.arange(len(P))%6==3; win=(melt==0); use=win&~hold; kn=np.array([.15,.35,.6,.9,1.25,1.7,2.3,3.2],'f4')
def curve(M):
    E=np.zeros((len(kn),nz,nx),'f4'); 
    for i,k in enumerate(kn):
        w=np.exp(-.5*((np.log(H[M]+.05)-np.log(k+.05))/.22)**2); w=np.where(np.isnan(fsc[M]),0,w); E[i]=(w*np.nan_to_num(1-fsc[M])).sum(0)/np.maximum(w.sum(0),1e-3)
    return np.minimum.accumulate(E,0)
E=curve(use); open_=can<.12; print('open share',open_.mean(),[round(float(E[i][open_].mean()),3) for i in range(len(kn))])
# lakes and roads aside, learn how bare ground depends on the lie of the land, for places hidden under trees
F=np.stack([np.ones_like(el),(el-2250)/250,asp_n,asp_e,asp_n*sl,sl,sl**2,np.clip(rough,0,1.5),np.clip(wide/10,-1,1)],-1); L=np.log(np.clip(E,.01,.97)/(1-np.clip(E,.01,.97))); full=E.copy()
for i in range(len(kn)):
    y=L[i][open_]; W=F[open_]; c,*_=np.linalg.lstsq(W,y,rcond=None); pr=1/(1+np.exp(-(F@c))); r2=1-((y-W@c)**2).mean()/y.var(); print('knot',kn[i],'r2 %.2f'%r2,np.round(c,2))
    w=np.clip((.30-can)/.18,0,1); res=nd.gaussian_filter(np.where(open_,L[i]-F@c,0),2.5)/np.maximum(nd.gaussian_filter(open_.astype('f4'),2.5),.05); fill=1/(1+np.exp(-(F@c+res*.8))); full[i]=E[i]*w+fill*(1-w)
full=np.minimum.accumulate(full,0); np.savez_compressed('curves.npz',E=full,raw=E,kn=kn,can=can,sl=sl,an=asp_n,ae=asp_e,rough=rough,el=el)
# check against passes that were held back
ix=np.where(win&hold)[0]; err=[]
for i in ix:
    h=H[i]; e=np.zeros((nz,nx),'f4'); 
    for a in range(len(kn)-1): m=(h>=kn[a])&(h<kn[a+1]); f=(h-kn[a])/(kn[a+1]-kn[a]); e=np.where(m,full[a]*(1-f)+full[a+1]*f,e)
    e=np.where(h<kn[0],full[0]+(1-full[0])*(1-h/kn[0]),e); e=np.where(h>=kn[-1],full[-1],e); ok=open_&~np.isnan(fsc[i]); real=1-fsc[i]; err.append((P[i]['t'],P[i]['d784'],round(float(e[ok].mean()),3),round(float(real[ok].mean()),3),round(float((np.abs(e-real)[ok]<.25).mean()),3)))
print('held back',len(ix)); [print(*x) for x in err[::2]]; print('mean share of open cells within a quarter: %.3f'%np.mean([x[4] for x in err])); print('%.0fs'%(time.time()-t0))
im=np.dstack([full[1],full[3],full[6]]); Image.fromarray((np.clip(im,0,1)*255).astype('u1')).resize((nx*2,nz*2)).save('curves.png')

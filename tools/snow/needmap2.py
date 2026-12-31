"""Scale the shape-only depths so the share showing in the open matches the satellites, join both, and compare with real passes."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json,time; from scipy import ndimage as nd; from PIL import Image
S=WORK; t0=time.time(); q=np.load('need1m.npz'); sat,phys,veg,hold_=[q[k].astype('f4') for k in('sat','phys','veg','hold')]; H,W=sat.shape; wx0,wz0=-1728,-2048
c=np.load('curves.npz'); kn,Ef,can10=c['kn'],c['E'],c['can']; zz=(np.arange(H)+.5+wz0+2120)/10-.5; xx=(np.arange(W)+.5+wx0+1800)/10-.5; gz,gx=np.meshgrid(zz,xx,indexing='ij'); can=nd.map_coordinates(can10,[gz,gx],order=1,mode='nearest'); op=can<.10
D=np.load(S+'geo/dem1.npy')[wz0+2816:wz0+2816+H,wx0+2560:wx0+2560+W]; gy,gxx=np.gradient(nd.gaussian_filter(D,1.2)); sl=np.hypot(gxx,gy)
tg=np.array([1.55*float(e[can10<.10].mean())+.003 for e in Ef]); print('target share',np.round(tg,3))
ps=np.sort(phys[op]); cut=[float(ps[int((1-min(t,.999))*(len(ps)-1))]) for t in tg]; print('shape depth that gives it',np.round(cut,2),'for',kn)
xs=np.r_[0,cut,max(9,cut[-1]+1)]; ys=np.r_[0,kn,9]; xs=np.maximum.accumulate(xs+np.arange(len(xs))*1e-4); p2=np.interp(phys,xs,ys).astype('f4')
cliff=np.clip((sl-1.25)/.4,0,1); p2=np.maximum(p2,cliff*6)
need=np.maximum(sat*.9,p2); need=np.maximum(need,0); need[nd.uniform_filter((need>0).astype('f4'),3)<.2]*=.6
np.savez_compressed('need.npz',need=need.astype('f2'))
for d in (.3,.5,.8,1.2,1.8,2.6,4): print('depth %.1f m: open ground showing %.2f%%, all %.2f%%'%(d,(need[op]>d).mean()*100,(need>d).mean()*100))
# ---- against real passes, ten metres to a cell ----
A=np.load('stack.npz')['a'].astype('f4')/1e4; P=json.load(open('pick.json')); g,sw,r,n,b=[A[:,i] for i in range(5)]; f=np.clip(((g-sw)/np.maximum(g+sw,1e-3)-.02)/.55,0,1); HH=np.load('fsc.npz')['H'].astype('f4')
ix=[i for i in range(len(P)) if i%6==3 and P[i]['melt']==0]
def cell(m): m=m[(-2040-wz0):(-2040-wz0)+4590,8:8+3430]; return m.reshape(459,10,343,10).mean((1,3))
sl_=np.s_[8:8+459,8:8+343]; out=[]
for i in ix:
    h=nd.map_coordinates(HH[i],[gz,gx],order=1,mode='nearest'); m=cell((need>h).astype('f4')); real=1-f[i][sl_]; ok=(can10[sl_]<.12)&(g[i][sl_]>.012); out.append((P[i]['t'],P[i]['d784'],P[i]['d848'],m[ok].mean(),real[ok].mean(),(np.abs(m-real)[ok]<.25).mean()))
print('passes',len(out)); [print(o[0],o[1],o[2],'game %.3f real %.3f agree %.3f'%o[3:]) for o in out[::2]]; print('mean agreement %.3f, median %.3f'%(np.mean([o[5] for o in out]),np.median([o[5] for o in out])))
# ---- picture: Scott, Sherwood and Wolverine at three depths ----
rgb=np.load(S+'geo/naip.npy'); im=[]
for d in (.4,1.0,2.0):
    a=np.dstack([np.where(need>d,k,235) for k in(105,78,62)]).astype('u1'); a[np.load(S+'geo/chm.npy')>3]=(38,58,44); im.append(np.asarray(Image.fromarray(a).resize((W//3,H//3),Image.BOX)))
Image.fromarray(np.hstack(im)).save('need.png'); print('%.0fs'%(time.time()-t0))

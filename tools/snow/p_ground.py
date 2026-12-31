from p_common import *
import json
P=json.load(open('pick.json')); q=np.load('stack.npz')['a']; ix=[i for i,p in enumerate(P) if p['snow']<.02 and p['t'][5:7] in('09','10','11')]; print([P[i]['t'] for i in ix]); a=np.median(q[ix][:,[2,0,4]].astype('f4')/1e4,0).transpose(1,2,0)      # red green blue, ten metres, autumn
c=np.load('curves.npz'); can=c['can']; w=np.clip((.30-can)/.25,0,1)**2; w[(a.max(2)<.035)]=0; acc=np.zeros_like(a); W_=np.zeros(w.shape)
for s,k in ((.8,1.),(2.5,.02),(8,.0004),(30,1e-6)): acc+=np.dstack([G(a[...,i]*w,s) for i in range(3)])*k; W_+=G(w,s)*k
fill=acc/np.maximum(W_,1e-9)[...,None]; b=np.clip(1-w,0,1)[...,None]; base=a*(1-b)+fill*b
gw,gh=2304,3072; x=(np.arange(gw)+.5)*1.5+X0; z=(np.arange(gh)+.5)*1.5+Z0; co=np.meshgrid((z+2120)/10-.5,(x+1800)/10-.5,indexing='ij'); col=np.dstack([nd.map_coordinates(base[...,i],co,order=1,mode='nearest') for i in range(3)])
A=np.load(S+'geo/naip.npy'); L=A.astype('f4').mean(2); L[L<3]=np.nan; ok=np.isfinite(L); L=np.nan_to_num(L,nan=110.); chm=np.load(S+'geo/chm.npy'); m=nd.uniform_filter(L,31); d=np.clip(nd.gaussian_filter(L,.8)/np.maximum(m,20),.55,1.6); d[~ok]=1
Xg,Zg=np.meshgrid(x,z); det=nd.map_coordinates(d,[(Zg+1792)*1.5-.5,(Xg+1536)*1.5-.5],order=1,mode='constant',cval=1); t=nd.maximum_filter(chm,7)>2.2; bad=t[np.clip((Zg-Z0).astype(int),0,t.shape[0]-1),np.clip((Xg-X0).astype(int),0,t.shape[1]-1)]; det[bad]=1; det[det>1.45]=1
out=np.clip(col*det[...,None],.01,.6); s=np.where(out<=.0031308,out*12.92,1.055*out**(1/2.4)-.055)*255; im=Image.fromarray(s.astype('u1')); im.save(O+'/ground.webp',quality=74,method=4); im.resize((576,768)).save('ground.png'); print('ground',sz('ground.webp'),s.mean((0,1)).round(),'%.0fs'%(time.time()-t0))

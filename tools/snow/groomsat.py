"""Brightness of the snow itself, with sun and shade taken out, and from that the mark a snowcat leaves. Writes groom2.npz, which groom.py reads."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json,warnings; warnings.filterwarnings('ignore')
from scipy import ndimage as nd; from PIL import Image,ImageDraw
S=WORK; G=nd.gaussian_filter; X0,Z0=-1800,-2120
A=np.load('dry_u2.npy',mmap_mode='r'); can=np.load('sat_idx.npz')['can']; L=np.load('lit.npz'); svf=L['svf']; M=json.load(open(S+'w-snow/docs/data/mountain.json')); R={r['name']:r for r in M['runs']}
D10=np.load(S+'geo/dem1.npy',mmap_mode='r')[Z0+2816:Z0+2816+4720:5,X0+2560:X0+2560+3600:5].astype('f4').reshape(472,2,360,2).mean((1,3)); cn=G(can,1.3)
def mask(pts,w): im=Image.new('L',(3600,4720)); ImageDraw.Draw(im).line([(a-X0,b-Z0) for a,b in pts],fill=255,width=w); return np.asarray(im.resize((360,472),Image.BOX))>200
gm=np.zeros((472,360),bool)
for r in M['runs']:
    if r['g']:
        for q in [r['pts'],*r['more']]: gm|=mask(q,int(r['w']*2+14))
seg=lambda n,a,b:[p for i,p in enumerate(R[n]['pts']) if a<=i/len(R[n]['pts'])<=b]
yes=mask(seg('Sherwood Run',.25,.9),24)|mask(seg('Mountain View',.3,.9),18)|mask(seg('Alpine Bowl',.15,.45),24); im=Image.new('L',(360,472)); ImageDraw.Draw(im).polygon([((a-X0)/10,(b-Z0)/10) for a,b in [(640,-40),(800,-60),(820,60),(700,110),(640,60)]],fill=255); no=(np.asarray(im)>0)&~mask(R['Mountain View']['pts'],60); no|=mask(R['South Face']['pts'],60)|mask(R['Sherwood Face']['pts'],40)|mask(R['Wolverine Saddle']['pts'],40); no&=~mask(R['Sherwood Run']['pts'],70)
V,ts=[],[]
for i,t in enumerate(L['t']):
    t=str(t); b=np.maximum(A[i].astype('f4')/1e4,.004); x=L['lit'][i]; x=x/np.percentile(x,99); ok=(can<.12)&(x>.3)&((b[0]-b[1])/(b[0]+b[1])>.66)&(b[2]/b[4]>.78)
    F=np.stack([x,svf,np.ones_like(x),cn,(D10-2250)/300*x],-1); tr=ok&~gm
    if tr.sum()<1500: continue
    v=[]
    for k in range(5):
        y=b[k]; w=np.ones(tr.sum()); f=F[tr]; yy=y[tr]
        for _ in range(4): c=np.linalg.lstsq(f*w[:,None],yy*w,rcond=None)[0]; e=yy-f@c; s=1.48*np.median(np.abs(e)); w=1/np.maximum(1,np.abs(e)/(1.5*s))
        v.append(np.where(ok,np.log(y/np.maximum(F@c,.02)),np.nan).astype('f4'))
    V.append(np.stack([v[0],v[3]-v[0],v[2]-v[4],v[1]-v[3],v[2]-v[0]]).astype('f2')); ts.append(t)
print(len(V)); nm=['green','nir-green','red-blue','swir-nir','red-green']
X,Y=[],[]
for i in range(len(V)):
    q=V[i].astype('f4'); a,b=yes&np.isfinite(q[0]),no&np.isfinite(q[0])
    if a.sum()<50 or b.sum()<100: continue
    m,s=np.median(q[:,b],1,keepdims=True),q[:,b].std(1,keepdims=True); X+=[((q[:,a]-m)/s).T,((q[:,b]-m)/s).T]; Y+=[np.ones(a.sum()),np.zeros(b.sum())]
X=np.vstack(X); Y=np.hstack(Y); w=np.linalg.solve(np.cov(X[Y==1].T)+np.cov(X[Y==0].T)+.02*np.eye(5),X[Y==1].mean(0)-X[Y==0].mean(0)); w/=np.linalg.norm(w); print(dict(zip(nm,w.round(2))),'single contrasts',dict(zip(nm,(X[Y==1].mean(0)-X[Y==0].mean(0)).round(2))))
Z=[]
for i in range(len(V)):
    q=V[i].astype('f4'); b=no&np.isfinite(q[0]); b=b if b.sum()>100 else np.isfinite(q[0])&~gm; m,s=np.median(q[:,b],1)[:,None,None],q[:,b].std(1)[:,None,None]; Z.append((((q-m)/s)*w[:,None,None]).sum(0).astype('f2'))
Z=np.array(Z); med=np.where(np.isfinite(Z).sum(0)>len(Z)*.3,np.nanmedian(Z,0),np.nan); np.savez('groom2.npz',z=med,all=Z.astype('f2'),t=np.array(ts),nir=np.nanmedian(np.array([v[1] for v in V]),0).astype('f4')); print(len(Z),'yes %.2f no %.2f spread %.2f'%(np.nanmedian(med[yes]),np.nanmedian(med[no]),np.nanstd(med[no])))

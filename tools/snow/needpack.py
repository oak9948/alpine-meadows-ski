import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,io,sys; from scipy import ndimage as nd; from PIL import Image
S=WORK; sys.path.insert(0,S+'bake'); import pack as K
q=np.load('surface.npz'); need=np.clip(q['need'],0,9); LV=np.array([0,.18,.28,.40,.55,.75,1.0,1.3,1.7,2.2,2.9,3.8,5,7,9])
chm=np.load(S+'geo/chm.npy'); cn=nd.maximum_filter(chm,5)>3; cn=cn[(np.arange(3072)*1.5+.7).astype(int)][:,(np.arange(2304)*1.5+.7).astype(int)]
def lev(a): return np.abs(a[...,None]-LV).argmin(-1) if 0 else np.searchsorted((LV[1:]+LV[:-1])/2,a)
for tag,a in (('raw',need),('median',nd.median_filter(need,3)),('mix',None)):
    if a is None:
        a=nd.median_filter(need,3); a=np.where((need>1.2),np.maximum(need,a),a); a=np.where(cn&(a<1.4),a*.35,a); a[a<.14]=0; lab,k=nd.label(a>.14); sz=np.bincount(lab.ravel()); a[(sz[lab]<4)&(a<1.2)]=0
    L=lev(a).astype('u1'); b=io.BytesIO(); Image.fromarray(L*17).save(b,'WEBP',lossless=True,quality=100,method=6); z=K.gz(K.pack8(L*17/255.)); print(tag,'webp %.2f MB'%(len(b.getvalue())/1e6),'gz %.2f MB'%(len(z)/1e6),'share showing at .5,1,2 m',[(round(float((LV[L]>d).mean()*100),2),round(float((need>d).mean()*100),2)) for d in(.5,1,2)])
np.save('needL.npy',L); open('need_mix.webp','wb').write(b.getvalue())
T=np.load(S+'bake/terrain.npz'); print('others gz',round(len(K.gz(b''.join(K.pack8(T[k]) for k in('g','m','p'))))/1e6,2))

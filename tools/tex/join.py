import numpy as np,sys,os; from PIL import Image; O=sys.argv[1]; a,b=np.load('fir.npz'),np.load('pine.npz')
Image.fromarray(np.hstack([a['rgba'],b['rgba']]),'RGBA').save(O+'/bough.webp',quality=82,method=4,exact=True); Image.fromarray(np.hstack([a['snow'],b['snow']])).save(O+'/boughs.webp',quality=86,method=4); print(os.path.getsize(O+'/bough.webp')//1000,os.path.getsize(O+'/boughs.webp')//1000,'KB')
v=[]
for q in(a,b):
    c=q['rgba'].astype('f4')/255; s=q['snow'].astype('f4')/255; row=[]
    for L in(0,.3,.6,.95):
        m=np.clip((L-s[...,0])/.05+.5,0,1)*(L>0); th=np.clip((L-s[...,0])*3,0,1); gy,gx=np.gradient(th*9+s[...,1]*2.5); lit=np.clip(.86-.10*gx-.13*gy,.5,1); al=np.maximum(c[...,3],m); rgb=c[...,:3]*(1-m[...,None])+np.dstack([lit*.95,lit*.97,lit])*m[...,None]; row.append(rgb*al[...,None]+np.array([.42,.52,.68])*(1-al[...,None]))
    v.append(np.hstack(row))
Image.fromarray((np.vstack(v)*255).astype('u1')).resize((1600,800),Image.LANCZOS).save('view.png')

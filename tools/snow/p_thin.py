from p_common import *
import re
src=open(S+'far/bake.py').read(); head=src.split("a=np.load(S+'far/s2a.npz')")[0]; exec(head)                 # its terrain grids and its look()
q=np.load('thin.npz'); which=sys.argv[1]; a=q[which].astype('f4'); H_,half_=(mid,10240) if which=='mid' else (far,51200)
c,w,t=look(a,H_,half_,164,25.8,a if which=='far' else None,164,25.8); im=np.asarray(Image.open(S+f'far/{which}.webp').convert('RGB')).astype('f4')
v=(srgb(c)*255); void=nd.binary_dilation(a.max(2)<1,iterations=3); vb=np.clip(G(void.astype('f4'),6)*1.6,0,1)[...,None]; v=v*(1-vb)+im*vb
lake=np.load(S+'far/geo.npz')['lake' if which=='mid' else 'lakef']; lk=np.asarray(Image.fromarray((lake*255).astype('u1')).resize((v.shape[1],v.shape[0]),Image.BILINEAR)).astype('f4')[...,None]/255; v=v*(1-lk)+im*lk
Image.fromarray(np.clip(v+.5,0,255).astype('u1')).save(O+f'/{which}thin.webp',quality=74,method=4); Image.fromarray(np.clip(np.hstack([v,im]),0,255).astype('u1')).resize((1600,800)).save(f'thin_{which}.png'); print(which,sz(f'{which}thin.webp'),'%.0fs'%(time.time()-t0))

from p_common import *
import shutil; T=np.load(S+'bake/terrain.npz'); open(O+'/mask.bin','wb').write(K.gz(b''.join(K.pack8(T[k]) for k in('g','m','p')))); shutil.copy('need_mix.webp',O+'/need.webp'); a=np.asarray(Image.open(O+'/need.webp').convert('L')); print('need',a.shape,np.unique(a).tolist(),sz('need.webp'),'mask',sz('mask.bin'))

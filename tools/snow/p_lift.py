from p_common import *
q=np.load('surface.npz'); lo,hi=half(q['lo']),half(q['hi']); open(O+'/lift.bin','wb').write(K.gz(K.pack(lo,.05)+K.pack(hi,.08)+K.pack8(np.clip(half(half(half(q['F'])))/2.2,0,1)))); print('lift',sz('lift.bin'),lo.min(),hi.max(),'%.0fs'%(time.time()-t0))

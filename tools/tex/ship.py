import numpy as np,os,sys; from PIL import Image; O='out'
for n in('chop','crumb','wind','worn','rock','soil'):
    q=np.load(n+'.npz'); f=n+('n' if n in('rock','soil') else ''); Image.fromarray(q['a'][...,:3]).save(f'{O}/{f}.webp',quality=86,method=4)
    if n in('rock','soil'): Image.fromarray(q['c'][...,:3]).save(f'{O}/{n}.webp',quality=80,method=4)
print({f:os.path.getsize(O+'/'+f)//1000 for f in sorted(os.listdir(O))})

"""Crests and rollers: lines along which the winter surface breaks over, each with the way it faces. lipbreak.py finds them, liplines.py joins them, lips.py says how much room a lip has there."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,time,math; from scipy import ndimage as nd
t0=time.time(); C=1.5; h=np.load(WORK+'bake/terrain.npz')['h'].astype('f4'); M,N=h.shape; H=nd.gaussian_filter(h,1.8)
def at(A,dx,dz): return nd.shift(A,(-dz/C,-dx/C),order=1,mode='nearest',prefilter=False)
for name,mid in(('A',45),('B',225)):
    best=np.full(h.shape,-9,'f4'); lee=np.zeros_like(best); win=np.zeros_like(best); ang=np.zeros(h.shape,'f4')
    for a in range(mid-90,mid+90,15):
        e=(math.sin(math.radians(a)),-math.cos(math.radians(a))); l=(at(H,e[0]*3,e[1]*3)-at(H,e[0]*19,e[1]*19))/16; w=(at(H,-e[0]*19,-e[1]*19)-at(H,-e[0]*3,-e[1]*3))/16; t=np.where(l>.36,l-np.maximum(w,-.35),-9); k=t>best; best[k]=t[k]; lee[k]=l[k]; win[k]=w[k]; ang[k]=a
    np.savez('big%s.npz'%name,t=best.astype('f2'),l=lee.astype('f2'),w=win.astype('f2'),a=ang.astype('i2')); print(name,(best>.35).mean(),'%.0fs'%(time.time()-t0))

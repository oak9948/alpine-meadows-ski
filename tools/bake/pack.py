import numpy as np,gzip,struct,zlib
def pack(a,step,lo=None):
    """grid -> small: quantise, predict each cell from its neighbours, store what is left over"""
    lo=float(a.min()) if lo is None else lo; q=np.round((a-lo)/step).astype(np.int32); p=np.zeros_like(q)
    p[0,1:]=q[0,:-1]; p[1:,0]=q[:-1,0]; p[1:,1:]=q[1:,:-1]+q[:-1,1:]-q[:-1,:-1]
    r=q-p; z=np.where(r>=0,2*r,-2*r-1).astype(np.uint32); assert z.max()<65536
    b=(z&255).astype('u1').tobytes()+(z>>8).astype('u1').tobytes(); h=struct.pack('<4sIIff',b'ALPG',a.shape[1],a.shape[0],step,lo)
    return h+b
def pack8(a):
    q=np.clip(np.round(a*255),0,255).astype(np.int16); p=np.zeros_like(q); p[:,1:]=q[:,:-1]; return struct.pack('<4sIIff',b'ALP8',a.shape[1],a.shape[0],1/255,0)+((q-p)&255).astype('u1').tobytes()
def gz(b): return gzip.compress(b,9,mtime=0)

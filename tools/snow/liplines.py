"""Join the sharpest points of each break into lines."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,math,json,time; from scipy import ndimage as nd; from skimage.morphology import skeletonize,remove_small_objects; from skimage.filters import apply_hysteresis_threshold
from PIL import Image,ImageDraw
t0=time.time(); X0,Z0,C=-1728,-2048,1.5; h=np.load(WORK+'bake/terrain.npz')['h']; M,N=h.shape
def trace(sk): # walk a one-pixel skeleton into lines, breaking it where it forks
    P=set(map(tuple,np.argwhere(sk))); nb=lambda p:[(p[0]+a,p[1]+b) for a in(-1,0,1) for b in(-1,0,1) if (a or b) and (p[0]+a,p[1]+b) in P]; deg={p:len(nb(p)) for p in P}; out=[]; seen=set()
    def walk(p,q):
        L=[p,q]; seen.add(frozenset((p,q)))
        while deg[q]==2:
            n=[r for r in nb(q) if r!=L[-2]]; 
            if not n or frozenset((q,n[0])) in seen: break
            seen.add(frozenset((q,n[0]))); q=n[0]; L.append(q)
        return L
    for p in P:
        if deg[p]!=2:
            for q in nb(p):
                if frozenset((p,q)) not in seen: out.append(walk(p,q))
    for p in P:
        if deg[p]==2 and all(frozenset((p,q)) not in seen for q in nb(p)): out.append(walk(p,nb(p)[0]))
    return out
def lines(name,hi=.50,lo=.34):
    q=np.load('big%s.npz'%name); t=nd.gaussian_filter(q['t'].astype('f4').clip(0,3),.7); a=np.radians(q['a'].astype('f4')); ex,ez=np.sin(a),-np.cos(a); jj,ii=np.nonzero(t>lo); f=lambda k:nd.map_coordinates(t,[jj+ez[jj,ii]*k,ii+ex[jj,ii]*k],order=1); v=t[jj,ii]; pk=(v>=f(1.))&(v>=f(-1.))&(v>=f(3.))&(v>=f(-3.)); m=np.zeros(h.shape,bool); m[jj[pk],ii[pk]]=1
    m=nd.binary_closing(m,np.ones((3,3)),iterations=2); m&=t>lo*.9; m=apply_hysteresis_threshold(np.where(m,t,0),lo,hi); m=remove_small_objects(m,14,connectivity=2); sk=skeletonize(m); L=trace(sk); out=[]
    # join pieces whose ends nearly meet and point the same way
    L=[np.array(l,float) for l in L if len(l)>3]; 
    ch=True
    while ch:
        ch=False; L.sort(key=lambda l:-len(l))
        for i in range(len(L)):
            best=None
            for j in range(len(L)):
                if i==j: continue
                for ei in(0,1):
                    for ej in(0,1):
                        A=L[i] if ei else L[i][::-1]; B=L[j] if not ej else L[j][::-1]; g=np.hypot(*(B[0]-A[-1]))
                        if g>7: continue
                        da=A[-1]-A[max(-6,-len(A))]; db=B[min(5,len(B)-1)]-B[0]; c=(da@db)/(np.hypot(*da)*np.hypot(*db)+1e-9)
                        if c>.5 and (best is None or g<best[0]): best=(g,j,np.vstack([A,B]))
            if best: L[i]=best[2]; L.pop(best[1]); ch=True; break
    for l in L:
        d=np.r_[0,np.cumsum(np.hypot(*np.diff(l,axis=0).T))]*C
        if d[-1]<26: continue
        u=np.arange(0,d[-1]+.1,1.0); p=np.c_[np.interp(u,d,l[:,0]),np.interp(u,d,l[:,1])]; w=min(9,len(p)/6); p=np.c_[nd.gaussian_filter1d(p[:,0],w,mode='nearest'),nd.gaussian_filter1d(p[:,1],w,mode='nearest')]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]*C; u=np.linspace(0,d[-1],max(3,int(round(d[-1]/3))+1)); p=np.c_[np.interp(u,d,p[:,0]),np.interp(u,d,p[:,1])]
        g=lambda A:nd.map_coordinates(A,[p[:,0],p[:,1]],order=1); s,c_=g(np.sin(a)),g(np.cos(a)); x,z=(p[:,1]+.5)*C+X0,(p[:,0]+.5)*C+Z0; out.append(np.c_[x,z,s,-c_,g(t),g(q['l'].astype('f4')),g(q['w'].astype('f4'))])
    return out
if __name__=='__main__':
    import pickle; R={k:lines(k) for k in 'AB'}; pickle.dump(R,open('big.pkl','wb')); print({k:(len(v),round(sum(len(l)*3 for l in v)/1000,1)) for k,v in R.items()},'%.0fs'%(time.time()-t0))

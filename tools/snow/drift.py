"""Where snow lasts longest in spring is where it drifts deepest: a depth factor for every ten metres."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json; from scipy import ndimage as nd; from PIL import Image
S=WORK; A=np.load('stack.npz')['a'].astype('f4')/1e4; P=json.load(open('pick.json')); c=np.load('curves.npz'); can=c['can']; el=c['el']; H=np.load('fsc.npz')['H'].astype('f4')
g,sw=A[:,0],A[:,1]; f=np.clip(((g-sw)/np.maximum(g+sw,1e-3)-.02)/.55,0,1); ml=np.array([p['melt'] for p in P])==1; d=np.array([(p['d784']+p['d848'])/2 for p in P]); snow=np.array([p['snow'] for p in P])
use=ml&(snow>.01)&(snow<.93); print('melt passes used',use.sum()); z=f[use]; pers=z.mean(0); op=can<.12
# take out the plain effect of height above sea level, keep the lie of the land
x=el[op]; k=np.polyfit(x,pers[op],1); r=pers-np.polyval(k,el); w=op.astype('f4'); r=nd.gaussian_filter(r*w,1.3)/np.maximum(nd.gaussian_filter(w,1.3),.03); lo,md,hi=np.percentile(r[op],[4,50,96]); F=np.where(r<md,.5+.5*np.clip((r-lo)/(md-lo),0,1),1+.75*np.clip((r-md)/(hi-md),0,1.25)); F=nd.gaussian_filter(F,1)
np.save('drift.npy',F.astype('f4')); print('F',np.percentile(F,[2,25,50,75,98]).round(2)); Image.fromarray((np.clip(F/2,0,1)*255).astype('u1')).resize((720,944)).save('drift.png')

"""Alpine's rock: red-brown volcanic breccia, blocky with lumps set in it, pale lichen on the tops; and the litter of bare ground."""
import numpy as np,math,sys,time; from PIL import Image; from scipy import ndimage as nd; from scipy.spatial import cKDTree
which=sys.argv[1]; t0=time.time(); n=1024; G=lambda a,s:nd.gaussian_filter(a,s,mode='wrap')
def fbm(b,o,g=.5,seed=0):
    r=np.random.default_rng(seed); a=np.zeros((n,n)); w=1
    for k in range(o): x=G(r.standard_normal((n,n)),n/(b*2**k)/2.2); a+=w*x/x.std(); w*=g
    return a/a.std()
def worley(k,seed):
    r=np.random.default_rng(seed); p=r.random((k,2)); P=np.vstack([p+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); y,x=np.mgrid[0:n,0:n]/n; d,i=cKDTree(P).query(np.c_[x.ravel(),y.ravel()],k=2,workers=4); return d[:,0].reshape(n,n)*math.sqrt(k),d[:,1].reshape(n,n)*math.sqrt(k),(i[:,0]%k).reshape(n,n)
Y,X=np.mgrid[0:n,0:n]; warp=lambda a,s,k,sd:nd.map_coordinates(a,[(Y+fbm(s,4,.55,seed=sd)*k)%n,(X+fbm(s,4,.55,seed=sd+1)*k)%n],order=1,mode='wrap'); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
def save(name,h,px,col,cav,extra): dy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px); dx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px); k=1/np.sqrt(1+dx*dx+dy*dy); lo,hi=np.percentile(h,[.5,99.5]); np.savez(name+'.npz',a=(np.clip(np.dstack([-dx*k*.5+.5,-dy*k*.5+.5,(h-lo)/(hi-lo),cav]),0,1)*255+.5).astype('u1'),c=(np.clip(np.dstack([srgb(col),extra]),0,1)*255+.5).astype('u1')); print(name,'slope %.2f'%np.abs(dx*k).mean(),'colour',(srgb(col).mean((0,1))*255).round(),'%.0fs'%(time.time()-t0))
if which=='rock':
    r=np.random.default_rng(4); px=4.2/n; d1,d2,i1=worley(20,1); e1,e2,j1=worley(120,2); f1,f2,k1=worley(900,3); g1,_,m1=worley(5200,6)
    slab=warp(r.random(20)[i1],6,34,70); block=warp(r.random(120)[j1],9,20,80); crack=warp(np.clip((d2-d1)*4.5,0,1)**.6,6,34,70); fine=warp(np.clip((e2-e1)*4,0,1)**.6,9,20,80); clast=warp(np.clip(1-f1*1.05,0,1)**.55*(r.random(900)[k1]**1.5),20,5,90); peb=np.clip(1-g1*1.1,0,1)**.6*(r.random(5200)[m1]**2); tilt=warp(np.cos(r.random(20)[i1]*6.28)*(X%n)/n+np.sin(r.random(20)[i1]*6.28)*(Y%n)/n,6,34,70)*0
    ridge=sum(w*(1-np.abs(np.clip(fbm(b,2,.5,seed=40+b),-2.2,2.2))/1.1) for b,w in((4,1),(9,.6),(19,.34),(41,.2),(85,.12))); h=ridge*.20+slab*.42+block*.24+crack*.20+fine*.10+clast*.20+peb*.05+fbm(70,4,.75,seed=21)*.024; h=G(h,.7)*.34
    t=np.clip((h-np.percentile(h,1))/np.ptp(np.percentile(h,[1,99])),0,1); tone=np.clip(.066+.085*t+.035*(slab-.5)+.03*(block-.5)+.045*clast*(r.random(900)[k1]-.35)+.012*fbm(50,4,.7,seed=22),.018,.4); red=np.clip(.5+.35*fbm(3,3,seed=23)+(slab-.5)*.7,0,1)
    col=np.dstack([tone*(1.16+.34*red),tone*(.93+.02*red),tone*(.80-.18*red)]); li=np.clip(fbm(11,5,.65,seed=24)-1.05,0,1)*np.clip(t*2.4-.9,0,1); col=col*(1-li[...,None]*.6)+np.array([.26,.27,.15])*li[...,None]*.6; gr=np.clip(fbm(8,5,.6,seed=29)-1.0,0,1)*np.clip(t*2-.6,0,1); col=col*(1-gr[...,None]*.45)+np.array([.24,.235,.22])*gr[...,None]*.45; cav=np.clip(.62+(h-G(h,9))/h.std()*.9,.18,1); save('rock',h,px,col*np.clip(.45+.62*cav,0,1.1)[...,None],cav,red)
else:                                                                                                    # soil, gravel, needles and flattened twigs: five metres
    r=np.random.default_rng(9); px=5./n; e1,e2,j1=worley(700,2); g1,g2,m1=worley(5200,6); wq=lambda a:nd.map_coordinates(a,[(Y+fbm(14,4,.6,seed=41)*7)%n,(X+fbm(14,4,.6,seed=42)*7)%n],order=1,mode='wrap'); st=G(wq(np.clip((1-e1*1.25)*2.2,0,1)*(r.random(700)[j1]>.74)),1.6); pb=np.clip(1-g1*1.1,0,1)**.55*(r.random(5200)[m1]>.4); tw=np.zeros((n,n))
    from PIL import ImageDraw
    im=Image.new('L',(n,n)); d=ImageDraw.Draw(im)
    for _ in range(1500):
        x,y=r.random(2)*n; a=r.random()*3.14; l=r.uniform(8,60); c=(math.cos(a)*l,math.sin(a)*l)
        for ox in(-n,0,n):
            for oy in(-n,0,n): d.line([x+ox,y+oy,x+c[0]+ox,y+c[1]+oy],fill=int(r.uniform(90,255)),width=int(r.choice([1,1,2,3])))
    tw=np.asarray(im,'f4')/255; h=fbm(5,4,.55,seed=1)*.02+st*.05+pb*.014+tw*.012+fbm(80,3,.7,seed=4)*.004; h=G(h,.7); v=1+.10*fbm(12,4,.6,seed=5)+st*.16-.10*(1-st)+pb*.12+tw*.30*(fbm(30,2,seed=8)>.2)-tw*.14; col=np.clip(np.dstack([v,v*.99,v*.97])*.36,0,1); cav=np.clip(.6+(h-G(h,8))/h.std()*.7,.2,1); save('soil',h,px,col*np.clip(.6+.45*cav,0,1.1)[...,None],cav,np.clip(st+tw*.5,0,1))

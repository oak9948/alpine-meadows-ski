"""Where the cats drive: for every spot, how far it lies inside or outside the nearest groomed strip. Writes mask.bin, and the corrected lines into mountain.json.
Strips follow the run lines, a whole number of five-metre passes wide, and stop at trees, rock and steep ground. The satellite index from groomsat.py moves the lines
that lie beside their strip, and the summit camera showed the edge of Alpine Bowl's."""
import os,sys,json,gzip; WORK=os.path.join(os.environ.get('WORK','.'),''); S=WORK; sys.path.insert(0,S+'bake')
import numpy as np,pack as K; from scipy import ndimage as nd; from PIL import Image,ImageDraw
OUT=sys.argv[1]; X0,Z0,C=-1728,-2048,1.5; M,N=3072,2304; PASS=5.0; T=np.load(S+'bake/terrain.npz'); J=json.load(open(OUT+'/mountain.json')); R={r['name']:r for r in J['runs']}; G=nd.gaussian_filter
NOW_AND_THEN=['Robin Hood',"Scotty's Beam",'Winter Road',"Ray's Rut",'Wolverine Bowl','D-8']    # the satellites or the daily reports show a cat there only on some nights
USUAL=['Wolverine Bowl']                                  # of those, the ones somebody who skis there says are normally groomed
SHERWOOD=[[70.4,506.6],[72.9,502.3],[76.1,497.3],[79.9,491.7],[84.3,485.7],[89.2,479.7],[94.4,473.8],[99.8,468.4],[105.6,463.4],[111.6,458.9],[117.9,454.7],[124.5,450.7],[131.2,446.5],[137.9,442.0],[144.4,437.1],[150.8,431.8],[157.1,426.3],[163.1,420.7],[169.1,415.2],[175.1,410.1],[181.1,405.5],[187.1,401.6],[192.9,398.6],[198.4,396.5],[203.4,395.1],[206.2,394.5],[229.3,390.3],[234.9,389.4],[241.3,388.5],[248.5,387.7],[256.1,387.0],[264.0,386.5],[272.0,385.9],[280.0,385.3],[288.0,384.5],[295.9,383.6],[303.7,382.7],[311.4,382.1],[319.0,382.1],[326.6,383.0],[334.0,384.8],[341.4,387.5],[348.7,390.9],[356.0,394.9],[363.2,399.2],[370.2,403.6],[377.1,408.0],[383.6,412.3],[389.7,416.6],[395.1,420.7],[399.5,424.8],[402.7,429.0],[404.2,433.3],[404.2,437.9],[402.6,442.9],[400.0,448.1],[396.8,453.7],[393.9,459.4],[391.6,465.2],[390.5,471.0],[390.6,476.6],[391.7,481.7],[393.6,486.3],[395.9,490.0],[397.4,492.0]]    # the ridge from the top of Sherwood Express past Treeline Cirque, out east and down the switchback, where the aerial photograph shows the road. Trees felled for it since the survey are left out here and in forest.js
SCOTT=[[[868.0,-567.2],[864.7,-564.3],[860.2,-561.1],[854.6,-558.2],[848.2,-555.7],[841.2,-553.9],[833.5,-552.7],[825.4,-552.4],[817.0,-553.0],[808.5,-554.5],[800.0,-556.8],[791.6,-559.7],[783.4,-562.9],[775.3,-566.3],[767.5,-569.9],[760.1,-573.6],[753.4,-577.0],[748.0,-579.8],[746.6,-580.6]],[[845.7,-557.4],[841.0,-560.1],[835.1,-563.8],[828.5,-568.4],[821.6,-573.6],[814.9,-579.4],[808.5,-585.7],[802.5,-592.4],[796.9,-599.4],[791.9,-606.8],[787.7,-614.4],[784.5,-622.3],[781.9,-630.3],[779.7,-638.2],[777.3,-646.1],[774.6,-654.0],[771.5,-662.1],[768.1,-670.3],[764.7,-678.6],[761.2,-687.0],[757.4,-695.2],[753.3,-703.2],[748.8,-710.8],[743.8,-718.0],[738.6,-724.8],[733.6,-731.1],[729.1,-736.7],[725.5,-741.4],[722.9,-745.0],[722.9,-745.0]],[[876.6,-566.5],[880.4,-562.6],[885.4,-557.6],[891.0,-551.7],[896.6,-545.0],[901.6,-537.6],[905.9,-529.6],[909.7,-521.2],[913.3,-512.9],[916.5,-505.1],[919.3,-498.3],[921.4,-493.0],[921.4,-493.0]]]    # from the top of the Scott chair: west past Bobby's and Scott Ridge to Scott Chute, north along the ridge to Gentian Gully and Subway Cirque, southeast to Winter Road and the Lakeview side. Winter satellites show a cat on all three near the chair
WOLVERINE=[[-926.0,426.0],[-928.7,414.5],[-927.4,404.3],[-924.0,393.4],[-919.6,382.6],[-914.5,371.9],[-908.9,361.4],[-903.3,350.7],[-898.9,339.7],[-897.0,328.1],[-897.5,316.2],[-899.9,304.5],[-903.4,292.9],[-906.7,281.4],[-909.3,270.0],[-912.3,259.2],[-917.8,249.4],[-925.1,240.2],[-932.7,231.8],[-941.3,225.7],[-951.3,222.0],[-961.1,217.2],[-969.8,209.6],[-977.4,200.3],[-983.8,190.2],[-989.0,179.3],[-993.6,168.3],[-998.6,157.4],[-1003.7,146.8],[-1006.5,136.7],[-1005.3,128.7],[-1001.0,123.0]]    # the cat track along the ridge from the top of Summit Six: the gentlest line that keeps off rock and trees and ten metres back from the drop
PASSES={'Sherwood Run':10,'Alpine Bowl':8,'Wolverine Bowl':5,'D-8':3,'Mountain View':7,'Scott Ridge':6}          # measured; the rest keep the width they had, rounded
# ---- lines moved onto the strip the satellites see, where both sides of it are open ----
q=np.load(S+'snow/groom2.npz')['z'].astype('f4'); ok=np.isfinite(q); zz=np.where(ok,q,0); w=ok.astype('f4'); at=lambda a,x,y:nd.map_coordinates(a,[(y+2120)/10-.5,(x+1800)/10-.5],order=1,mode='nearest')
def centre(P):
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; t=np.gradient(P,axis=0); t/=np.hypot(*t.T)[:,None]; n=np.c_[-t[:,1],t[:,0]]; off=np.arange(-45,46,3.); X=P[:,None,0]+n[:,None,0]*off; Y=P[:,None,1]+n[:,None,1]*off; v=at(zz,X,Y)/np.maximum(at(w,X,Y),.01); v=np.where(at(w,X,Y)>.7,v,0); v=nd.gaussian_filter1d(v,4,axis=0,mode='nearest')
    k=np.exp(-(off/14.)**2); k-=k.mean(); s=np.stack([np.correlate(np.pad(r,15,mode='edge'),k,'same')[15:-15] for r in v]); s-=np.abs(off)*.012*s.max(); o=off[s.argmax(1)]; o=nd.gaussian_filter1d(nd.median_filter(o,9,mode='nearest'),6,mode='nearest'); f=np.clip(np.minimum(d,d[-1]-d)/90,0,1); o*=f; return [[round(float(a),1),round(float(b),1)] for a,b in P+n*o[:,None]],o
if not J.get('strips'):
    for n in('Sherwood Run','Mountain View'): R[n]['pts'],o=centre(R[n]['pts']); print(n,'moved over by',o.min().round(1),'to',o.max().round(1),'m')
for r in J['runs']:
    if r['name'] in NOW_AND_THEN: r['g']=0; r['go']=1; r['gw']=PASSES.get(r['name'],round(2*r['w']/PASS))*PASS/2; r.update({'usual':1} if r['name'] in USUAL else {})
    elif r['g']: n=PASSES.get(r['name'],max(2,round(2*r['w']/PASS))); r['w']=n*PASS/2
ab=R['Alpine Bowl']; ab['reach']=90; near=lambda L,x,z,d:min(np.hypot(p[0]-x,p[1]-z) for p in L)<d; ab['more']=[L for L in ab['more'] if not near(L,-772,575,14) or near(L,-900,440,60)]      # no cat goes down under the Alpine Bowl chair
J['strips']=dict(pass_=PASS,roads=[[[-931,425],[-934,455],[-933,500],[-927,545],[-922,580]],WOLVERINE,SHERWOOD,*SCOTT],bowl=[[-905,392],[-880,372],[-848,385],[-806,418],[-764,470],[-742,512],[-770,536],[-786,556],[-793,574],[-812,577],[-838,566],[-862,545],[-884,510],[-900,470],[-908,430]])
# ---- distance to the edge ----
d=np.full((M,N),-99,'f4'); xs=X0+(np.arange(N)+.5)*C; zs=Z0+(np.arange(M)+.5)*C
def line(P,hw):
    for (ax,az),(bx,bz) in zip(P,P[1:]):
        W=hw+9; i0,i1=max(0,int((min(ax,bx)-W-X0)/C)),min(N,int((max(ax,bx)+W-X0)/C)+2); j0,j1=max(0,int((min(az,bz)-W-Z0)/C)),min(M,int((max(az,bz)+W-Z0)/C)+2); X,Z=xs[i0:i1],zs[j0:j1,None]; dx,dz=bx-ax,bz-az; t=np.clip(((X-ax)*dx+(Z-az)*dz)/(dx*dx+dz*dz+1e-9),0,1); d[j0:j1,i0:i1]=np.maximum(d[j0:j1,i0:i1],hw-np.hypot(X-ax-dx*t,Z-az-dz*t))
def poly(P):
    P=np.array(P+[P[0]],float); x0,z0=P.min(0)-10; x1,z1=P.max(0)+10; i0,i1,j0,j1=int((x0-X0)/C),int((x1-X0)/C)+1,int((z0-Z0)/C),int((z1-Z0)/C)+1; X,Z=np.meshgrid(xs[i0:i1],zs[j0:j1]); e=np.full(X.shape,1e9); ins=np.zeros(X.shape,bool)
    for (ax,az),(bx,bz) in zip(P,P[1:]):
        dx,dz=bx-ax,bz-az; t=np.clip(((X-ax)*dx+(Z-az)*dz)/(dx*dx+dz*dz+1e-9),0,1); e=np.minimum(e,np.hypot(X-ax-dx*t,Z-az-dz*t)); ins^=((az>Z)!=(bz>Z))&(X<dx*(Z-az)/(dz+1e-12)+ax)
    d[j0:j1,i0:i1]=np.maximum(d[j0:j1,i0:i1],np.where(ins,e,-e))
for r in J['runs']:
    if r['g'] or r.get('go'):
        for k,P in enumerate([r['pts'],*r['more']] if r['g'] else [r['pts']]): line(P,(r['w'] if r['g'] else r['gw'])*(1 if k==0 or r['g'] and r['w']<=10 else 1. if r['name']=='Alpine Bowl' else .75)+.25)
for P in J['strips']['roads']: line(P,5.25)
poly(J['strips']['bowl'])
for P in([(-222,-1062),(-150,-1040),(-60,-1036),(-10,-1036),(70,-1150),(105,-1345),(150,-1345),(168,-1000),(150,-880),(75,-900),(0,-925),(-80,-905),(-215,-960)],[(120,-690),(215,-690),(262,-600),(235,-500),(140,-520),(104,-600)]): poly(list(P))
ends=[(a[0],a[1]) for l in J['lifts'] if l['seats'] for a in(l['tw'][0],l['tw'][-1])]; [line([a,(a[0]+.5,a[1])],26) for a in ends]
d=np.where(d>-90,d,-9)
# narrow slivers between two strips get their last pass too
gap=nd.binary_closing(d>0,nd.generate_binary_structure(2,1),iterations=5)&(d<=0); d=np.where(gap,.6,d)
chm=np.load(S+'geo/chm.npy',mmap_mode='r'); jj,ii=(zs-Z0).astype(int),(xs-X0).astype(int); tree=nd.maximum_filter(np.asarray(chm)>2.5,3)[np.ix_(np.clip(jj,0,chm.shape[0]-1),np.clip(ii,0,chm.shape[1]-1))]; h=T['h']; gz,gx=np.gradient(G(h,2.7),C); steep=np.hypot(gx,gz)
core=np.zeros((M,N),bool)
for a in ends: core|=(np.hypot(xs[None]-a[0],zs[:,None]-a[1])<11)
cut=np.zeros((M,N),bool)
for a,b in [s for L in(SHERWOOD,*SCOTT) for s in zip(L,L[1:])]:
    for t in np.linspace(0,1,6): cut|=np.hypot(xs[None]-a[0]-(b[0]-a[0])*t,zs[:,None]-a[1]-(b[1]-a[1])*t)<8.5
tree&=~cut
bad=(tree|(T['rock']>.5)|(steep>.74))&~core; bad=nd.binary_opening(bad,iterations=1)|(tree&~core); d=np.minimum(d,nd.distance_transform_edt(~bad).astype('f4')*C-2.2); m=d>0; mo=nd.binary_opening(m,iterations=2); d=np.where(m&~mo,-.6,d)
lab,k=nd.label(d>0); sz=np.bincount(lab.ravel()); d=np.where((d>0)&(sz[lab]<250),-.6,d); g=np.clip(.5+d/16,0,1); old=T['g']>.5; new=d>0; print('groomed: was %.0f ha, is %.0f ha; taken away %.1f, added %.1f'%tuple(v.sum()*C*C/1e4 for v in(old,new,old&~new,new&~old)))
mg=T['m']*1.
if R['Wolverine Bowl'].get('go'): pass
open(OUT+'/mask.bin','wb').write(K.gz(K.pack8(g)+K.pack8(mg)+K.pack8(T['p']))); json.dump(J,open(OUT+'/mountain.json','w'),separators=(',',':')); np.save(S+'snow/groomd.npy',d.astype('f2')); print('mask.bin',os.path.getsize(OUT+'/mask.bin'))

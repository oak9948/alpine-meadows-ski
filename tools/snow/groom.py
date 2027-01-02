"""Where the cats drive: for every spot, how far it lies inside or outside the nearest groomed strip. Writes mask.bin, and the corrected lines into mountain.json.
Strips follow the run lines, a whole number of five-metre passes wide, and stop at trees, rock and steep ground. The satellite index from groomsat.py moves the lines
that lie beside their strip, and the summit camera showed the edge of Alpine Bowl's."""
import os,sys,json,gzip; WORK=os.path.join(os.environ.get('WORK','.'),''); S=WORK; sys.path.insert(0,S+'bake')
import numpy as np,pack as K; from scipy import ndimage as nd; from PIL import Image,ImageDraw
OUT=sys.argv[1]; X0,Z0,C=-1728,-2048,1.5; M,N=3072,2304; PASS=5.0; T=np.load(S+'bake/terrain.npz'); J=json.load(open(OUT+'/mountain.json')); R={r['name']:r for r in J['runs']}; G=nd.gaussian_filter
NOW_AND_THEN=['Robin Hood',"Scotty's Beam",'Winter Road',"Ray's Rut",'Wolverine Bowl','D-8']    # the satellites or the daily reports show a cat there only on some nights
USUAL=['Wolverine Bowl']                                  # of those, the ones somebody who skis there says are normally groomed
SHERWOOD=[[70.4,506.6],[72.9,502.3],[76.1,497.3],[79.9,491.7],[84.3,485.7],[89.2,479.7],[94.4,473.8],[99.8,468.4],[105.6,463.4],[111.6,458.9],[117.9,454.7],[124.5,450.7],[131.2,446.5],[137.9,442.0],[144.4,437.1],[150.8,431.8],[157.1,426.3],[163.1,420.7],[169.1,415.2],[175.1,410.1],[181.1,405.5],[187.1,401.6],[192.9,398.6],[198.4,396.5],[203.4,395.1],[206.2,394.5],[229.3,390.3],[234.9,389.4],[241.3,388.5],[248.5,387.7],[256.1,387.0],[264.0,386.5],[272.0,385.9],[280.0,385.3],[288.0,384.5],[295.9,383.6],[303.7,382.7],[311.4,382.1],[319.0,382.1],[326.6,383.0],[334.0,384.8],[341.4,387.5],[348.7,390.9],[356.0,394.9],[363.2,399.2],[370.2,403.6],[377.1,408.0],[383.6,412.3],[389.7,416.6],[395.1,420.7],[399.5,424.8],[402.7,429.0],[404.2,433.3],[404.2,437.9],[402.6,442.9],[400.0,448.1],[396.8,453.7],[393.9,459.4],[391.6,465.2],[390.5,471.0],[390.6,476.6],[391.7,481.7],[393.6,486.3],[395.9,490.0],[397.4,492.0]]    # the ridge from the top of Sherwood Express past Treeline Cirque, out east and down the switchback, where the aerial photograph shows the road. Trees felled for it since the survey are left out here and in forest.js
SCOTT=[[[867.0,-588.0],[872.9,-586.6],[875.9,-581.3],[874.5,-575.4],[868.7,-573.1],[862.5,-573.3],[856.2,-574.2],[850.0,-574.4],[843.7,-573.4],[837.7,-571.6],[831.8,-569.4],[826.1,-566.9],[820.4,-564.2],[814.7,-561.5],[808.9,-559.1],[802.8,-557.4],[796.6,-556.9],[790.3,-557.7],[784.3,-559.4],[778.5,-561.8],[772.9,-564.7],[767.5,-567.9],[762.2,-571.3],[756.9,-574.7],[751.5,-577.9],[745.9,-580.8],[740.0,-583.0]],[[838.0,-571.5],[831.9,-572.0],[825.9,-573.7],[820.4,-576.5],[815.3,-580.0],[810.7,-584.0],[806.4,-588.4],[802.4,-593.1],[798.7,-598.1],[795.2,-603.2],[791.9,-608.4],[788.8,-613.7],[785.9,-619.2],[783.5,-624.9],[781.8,-630.8],[780.1,-636.8],[778.4,-642.7],[776.5,-648.6],[774.5,-654.4],[772.3,-660.2],[769.9,-665.9],[767.6,-671.6],[765.2,-677.3],[762.9,-683.0],[760.5,-688.7],[757.8,-694.3],[755.1,-699.8],[752.2,-705.3],[749.0,-710.5],[745.5,-715.7],[741.8,-720.6],[738.1,-725.5],[734.2,-730.3],[730.3,-735.1],[726.5,-740.0],[722.9,-745.0]],[[874.0,-577.0],[878.2,-571.9],[882.9,-567.1],[887.6,-562.4],[892.1,-557.6],[896.5,-552.6],[900.5,-547.3],[904.2,-541.8],[907.6,-536.0],[910.7,-530.2],[913.5,-524.1],[915.9,-517.9],[918.2,-511.7],[920.2,-505.3],[922.0,-498.9],[923.6,-492.5],[925.0,-486.0]],[[867.2,-586.1],[866.1,-580.2],[866.2,-574.2],[867.6,-568.4],[870.1,-562.9],[873.3,-557.8],[877.0,-553.1],[881.1,-548.7],[885.3,-544.4],[889.6,-540.3],[894.0,-536.1],[898.3,-531.9],[902.5,-527.6],[906.5,-523.2],[910.4,-518.6],[914.2,-513.9],[917.7,-509.1],[921.2,-504.2],[924.4,-499.1],[927.6,-494.0],[930.3,-488.7],[929.5,-483.3],[923.7,-482.1],[918.0,-483.7],[913.1,-487.2],[908.7,-491.3],[904.2,-495.3],[899.4,-498.9],[894.3,-502.1],[889.1,-505.0],[883.8,-507.8],[878.5,-510.6],[873.2,-513.4],[867.9,-516.2],[862.5,-519.0],[857.2,-521.8],[851.9,-524.6],[846.6,-527.4],[841.3,-530.3],[836.0,-533.1],[830.8,-536.0],[825.5,-538.9],[820.3,-541.8],[815.1,-544.8],[809.9,-547.8],[804.7,-550.9],[799.6,-554.0],[794.5,-557.2],[789.5,-560.5],[784.5,-563.8],[779.5,-567.2],[774.6,-570.7]]]    # the top of the Scott chair, after a video taken from the chair: off it, right round the hut and straight back down beside the line, like a boomerang, then past Bobby's and Scott Ridge to Scott Chute; along the ridge to Gentian Gully and Subway Cirque; southeast to Winter Road and the Lakeview side; and the turnaround: southeast down the road, round the hairpin above Winter Road and back to the tops of Bobby's, Summer Road and Scott Ridge, from OpenStreetMap and the aerial photograph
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

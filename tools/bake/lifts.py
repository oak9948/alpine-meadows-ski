"""Lift lines: tower positions from OpenStreetMap, tower and cable heights measured from the laser returns."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import numpy as np,json
S=WORK; D=np.load(S+'geo/dem1.npy'); H=lambda x,z:float(D[int(z+2816),int(x+2560)])
q=np.load(S+'geo/near_main.npz'); P=q['p']; c=q['c']
osm=json.load(open(S+'geo/osm2.json'))['elements']; xy=lambda g:((g['lon']+120.2375)*86435,(39.1545-g['lat'])*111018)
keep=['Summit Six','Roundhouse','Alpine Bowl','Yellow','Kangaroo','Scott','Lakeview','Sherwood Express','Treeline Cirque','Meadow','Subway','Base to Base Gondola']; out=[]
for e in osm:
    t=e.get('tags',{})
    if e['type']!='way' or t.get('name') not in keep or 'aerialway' not in t: continue
    L=[xy(g) for g in e['geometry']]; 
    if t['name']!='Base to Base Gondola' and H(*L[0])>H(*L[-1]): L=L[::-1]
    a,b=np.array(L[0]),np.array(L[-1]); u=(b-a)/np.hypot(*(b-a)); r=[]
    for i,p in enumerate(L):
        if not(-2500<p[0]<2500 and -2750<p[1]<3200): continue
        d=np.hypot(P[:,0]-p[0],P[:,1]-p[1]); k=(d<3.2); y=P[k,2]; g=H(*p); 
        # tower: cluster of returns well above ground right at the mapped spot
        hi=np.sort(y[(y>g+3)&(y<g+32)])[-6:] if len(y) else []
        r.append((round(p[0],1),round(p[1],1),round(float(np.median(hi))-g,1) if len(hi)>=3 else None,int(k.sum())))
    print(t['name'],[(i,x[2],x[3]) for i,x in enumerate(r)]); out.append((t['name'],r))

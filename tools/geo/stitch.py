import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import tifffile,numpy as np,json
from PIL import Image,ImageDraw,ImageFont
S=WORK; X0,Z0,W,H=-2560,-2816,5120,6144; LON0,LAT0=-120.2375,39.1545; MLON,MLAT=86435.,111018.
D=np.load(S+'geo/dem1.npy'); print(D.min(),D.max(),np.isnan(D).sum())
gy,gx=np.gradient(D); L=np.clip(150+(-gx*.6-gy*.8)*-95,20,255) if 0 else np.clip(175+(gx*70+gy*70)*1.0,20,255)
print('roughness check (is this really 1 m?):',np.abs(D[1000:1200,1000:1200]-(D[1000:1200,999:1199]+D[1000:1200,1001:1201])/2).mean())
im=Image.fromarray(L.astype('u1')).convert('RGB'); d=ImageDraw.Draw(im); F=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',44)
q=lambda g:((g['lon']-LON0)*MLON-X0,(LAT0-g['lat'])*MLAT-Z0)
els=json.load(open(S+'geo/osm2.json'))['elements']
for e in json.load(open(S+'geo/bound.json'))['elements']:
    if 1:
        for m in e['members']:
            if m.get('geometry'): P=[q(g) for g in m['geometry']]; d.line(P,fill=(255,210,0),width=12); print('boundary',m.get('role'),len(P),[round(v) for v in(min(p[0] for p in P)+X0,max(p[0] for p in P)+X0,min(p[1] for p in P)+Z0,max(p[1] for p in P)+Z0)])
for e in els:
    t=e.get('tags',{})
    if e['type']!='way' or not e.get('geometry'): continue
    P=[q(g) for g in e['geometry']]
    if 'piste:type' in t: d.line(P,fill={'easy':(0,170,60),'novice':(0,170,60),'intermediate':(30,90,230)}.get(t.get('piste:difficulty'),(0,0,0)),width=8)
    elif 'aerialway' in t: d.line(P,fill=(220,20,40),width=12)
    elif 'building' in t: d.polygon(P,fill=(120,60,20))
    elif t.get('natural')=='cliff': d.line(P,fill=(230,90,0),width=8)
for e in els:
    t=e.get('tags',{})
    if t.get('name') and e['type']=='way' and ('piste:type' in t or 'aerialway' in t) and e.get('geometry'):
        g=e['geometry'][len(e['geometry'])//2]; d.text(q(g),t['name'],font=F,fill=(200,0,200),stroke_width=4,stroke_fill='white')
    if t.get('natural') in('peak','tree') and t.get('name') and e['type']=='node': d.text(q(e),'^'+t['name'],font=F,fill=(0,0,0),stroke_width=4,stroke_fill='white')
im.save(S+'geo/over.png'); im.resize((W//4,H//4),Image.LANCZOS).save(S+'geo/over_s.png')

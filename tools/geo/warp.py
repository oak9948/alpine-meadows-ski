import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import fitz,numpy as np,json
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as nd
S=WORK; M=np.load(S+'geo/pdf2w.npy'); K=5
p=fitz.open(S+'research/mdp.pdf')[72]; pm=p.get_pixmap(matrix=fitz.Matrix(K,K)); im=np.frombuffer(pm.samples,'u1').reshape(pm.height,pm.width,pm.n)[...,:3].astype('f4')
A=M[:2].T; Ai=np.linalg.inv(A); t=M[2]
W=json.load(open(S+'geo/ways.json')); f=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',17)
def sheet(n,x0,z0,x1,z1,sc,ids=True):
    w,h=int((x1-x0)*sc),int((z1-z0)*sc); X,Z=np.meshgrid(x0+np.arange(w)/sc,z0+np.arange(h)/sc); q=np.einsum('ij,jhw->ihw',Ai,np.stack([X-t[0],Z-t[1]]))*K
    o=np.dstack([nd.map_coordinates(im[...,c],[q[1],q[0]],order=1,cval=255) for c in range(3)]); I=Image.fromarray(o.astype('u1')); d=ImageDraw.Draw(I)
    for k,P in W.items():
        P=[((a-x0)*sc,(b-z0)*sc) for a,b in P]
        if not any(0<=a<w and 0<=b<h for a,b in P): continue
        d.line(P,fill=(255,0,255),width=2); a=P[len(P)//2]
        if ids: d.text((a[0]+4,a[1]+3),k,font=f,fill=(190,0,190),stroke_width=3,stroke_fill='white')
    I.save(S+'geo/w_'+n+'.png'); print(n,w,h)
sheet('summit',-1130,-160,-150,800,1.45); sheet('mid',-700,-900,420,150,1.3); sheet('lake',150,-650,1420,640,1.1); sheet('ridge',-320,250,500,720,1.8); sheet('scott',150,-1500,950,-350,1.2); sheet('sher',-250,380,850,1420,1.3)

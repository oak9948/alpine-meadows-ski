import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import fitz,numpy as np,json
from PIL import Image,ImageDraw,ImageFont
S=WORK; M=np.load(S+'geo/pdf2w.npy')
p=fitz.open(S+'research/mdp.pdf')[72]; segs=[]
for x in p.get_drawings():
    c=tuple(round(v,2) for v in(x['color'] or ()))
    if round(x['width'] or 0,2)!=.72 or c not in((0,0,0),(0,0,1),(0,1,0)): continue
    pts=[]
    for it in x['items']:
        if it[0]=='l': pts+= [it[1],it[2]] if not pts else [it[2]]
        elif it[0]=='c': pts+=[it[1],it[4]] if not pts else [it[4]]
    if len(pts)>1:
        w=np.array([[q.x,q.y,1] for q in pts])@M; L=np.hypot(*np.diff(w,axis=0).T).sum()
        if L<90 and np.hypot(*(w[-1]-w[0]))>.8*L: segs.append((w,L,c))
print(len(segs))
# dash-dot chains: join nearest compatible ends
used=[False]*len(segs); E=np.array([[s[0][0],s[0][-1]] for s in segs]); chains=[]
def grow(ch,c):
    while True:
        e=ch[-1]; d=ch[-1]-ch[-2]; d=d/(np.hypot(*d)+1e-9); best=None
        D=np.hypot(E[...,0]-e[0],E[...,1]-e[1])
        for i,j in zip(*np.where(D<26)):
            if used[i] or segs[i][2]!=c: continue
            w=segs[i][0] if j==0 else segs[i][0][::-1]; t=w[-1]-e; t=t/(np.hypot(*t)+1e-9); g=w[0]-e; cs=float(t@d)
            if cs<.72: continue
            k=D[i,j]+ (1-cs)*40
            if best is None or k<best[0]: best=(k,i,w)
        if best is None: return ch
        used[best[1]]=True; ch+=list(best[2])
for i in sorted(range(len(segs)),key=lambda i:-segs[i][1]):
    if used[i] or segs[i][1]<9: continue
    used[i]=True; c=segs[i][2]; ch=grow(list(segs[i][0]),c); ch=grow(ch[::-1],c); ch=np.array(ch); L=np.hypot(*np.diff(ch,axis=0).T).sum()
    if L>90: chains.append((ch,c,L))
print(len(chains)); D=np.load(S+'geo/dem1.npy'); H=lambda q:float(D[int(q[1]+2816),int(q[0]+2560)])
out=[]
for k,(ch,c,L) in enumerate(chains):
    if H(ch[0])<H(ch[-1]): ch=ch[::-1]
    # thin to ~20 m
    r=[ch[0]]
    for q in ch[1:]:
        if np.hypot(*(q-r[-1]))>18: r.append(q)
    if np.hypot(*(ch[-1]-r[-1]))>4: r.append(ch[-1])
    out.append(dict(id=k,c='kbg'[[(0,0,0),(0,0,1),(0,1,0)].index(c)],L=round(L),pts=[[round(float(a)),round(float(b))] for a,b in r])); print(k,out[-1]['c'],round(L*3.281),'ft',round(H(ch[0])*3.281),round(H(ch[-1])*3.281),out[-1]['pts'][0],out[-1]['pts'][len(r)//2],out[-1]['pts'][-1])
json.dump(out,open(S+'geo/chains.json','w'))

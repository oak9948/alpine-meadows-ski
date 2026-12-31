"""A balanced set of clear passes: every snow depth, mostly winter, plus melt and bare ground."""
import json,collections
R=[r for r in json.load(open('scl.json')) if 'err' not in r and r['cloud']<.035 and r['nodata']<.01]
sn={}
for s in json.load(open('sno.json')):
    for e in s['data']:
        if e['stationElement']['elementCode']=='SNWD': sn[s['stationTriplet'][:3]]={v['date']:v['value'] for v in e['values'] if v.get('value') is not None}
P=[]; B=collections.defaultdict(list)
for r in R:
    a,b=sn['784'].get(r['t']),sn['848'].get(r['t'])
    if a is None or b is None: continue
    r['d784'],r['d848']=a,b; m=int(r['t'][5:7]); r['melt']=int(m in(4,5,6,7)); h=(a+b)/2
    if h<1 and r['snow']<.03: key=('bare',)
    else: key=(r['melt'],min(int(h//8),20))
    B[key].append(r)
for k,L in sorted(B.items(),key=str):
    L.sort(key=lambda r:(-int(r['t'][:4]>='2022'),r['cloud'],r['t'])); n=10 if k==('bare',) else 14 if k[0]==0 else 8; st=max(1,len(L)/n); q=[L[int(i*st)] for i in range(min(n,len(L)))]; P+=q
P=sorted({r['t']:r for r in P}.values(),key=lambda r:r['t']); json.dump(P,open('pick.json','w')); print(len(P),'passes',{str(k):len(v) for k,v in sorted(B.items(),key=str)}); print(P[-1])

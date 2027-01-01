"""Clear winter passes at least four days after the last snow: then a groomed strip has its own colour. Writes dry.json."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import json,datetime as dt
S=WORK
sn={}
for s in json.load(open(S+'snow/sno.json')):
    for e in s['data']:
        if e['stationElement']['elementCode']=='SNWD': sn[s['stationTriplet'][:3]]={v['date']:v['value'] for v in e['values'] if v.get('value') is not None}
print({k:(min(v),max(v),len(v)) for k,v in sn.items()})
day=lambda t,k:(dt.date.fromisoformat(t)+dt.timedelta(days=k)).isoformat()
def since(t):
    for k in range(0,40):
        a=[sn[s].get(day(t,-k)) for s in('784','848')]; b=[sn[s].get(day(t,-k-1)) for s in('784','848')]
        if any(x is not None and y is not None and x-y>=3 for x,y in zip(a,b)): return k
    return 40
R=[r for r in json.load(open(S+'snow/scl.json')) if 'err' not in r]; print(len(R),R[0])
L=[]
for r in R:
    a,b=sn['784'].get(r['t']),sn['848'].get(r['t'])
    if a is None or b is None or r['cloud']>.04 or r['nodata']>.02: continue
    m=int(r['t'][5:7])
    if m in(12,1,2,3) and a>=40 and b>=15: L.append((r['t'],a,b,since(r['t']),r['cloud'],round(r['snow'],2),r['id']))
P={p['t'] for p in json.load(open(S+'snow/pick.json'))}
d=[q for q in L if q[3]>=4]; print(len(L),'deep clear winter passes;',len(d),'at least four days after snow;',sum(q[0] in P for q in d),'already here')
for q in d: print(q[0],q[1],q[2],'dry days',q[3],'have' if q[0] in P else '')
json.dump([q for q in d],open('dry.json','w'))

"""Every Alpine run: official name, rating and grooming from the resort's feed; lines from OpenStreetMap (w:id) and the 2015 master plan survey (c:n)."""
import os; WORK=os.path.join(os.environ.get('WORK','.'),'')  # folder holding the downloads and in-between files
import json,numpy as np
S=WORK
W={}
for e in json.load(open(S+'geo/osm2.json'))['elements']:
    t=e.get('tags',{})
    if e['type']=='way' and 'piste:type' in t:
        P=[((g['lon']+120.2375)*86435,(39.1545-g['lat'])*111018) for g in e['geometry']]
        if P[0][1]>-1800: W.setdefault(str(e['id'])[-4:],[]).append((e['id'],P))
C={c['id']:c['pts'] for c in json.load(open(S+'geo/chains.json'))}
def w(k,a=None,b=None,near=None):
    L=W[k]; P=L[0][1] if near is None else min(L,key=lambda q:abs(q[1][0][0]-near[0])+abs(q[1][0][1]-near[1]))[1]
    return cut(P,a,b)
def c(k,a=None,b=None): return cut(C[k],a,b)
def cut(P,a,b): # keep the part between the points nearest a and b
    P=[tuple(p) for p in P]; n=lambda q:min(range(len(P)),key=lambda i:(P[i][0]-q[0])**2+(P[i][1]-q[1])**2)
    i=0 if a is None else n(a); j=len(P)-1 if b is None else n(b)
    return P[i:j+1] if i<=j else P[j:i+1][::-1]
TRAV=json.load(open(S+'geo/trav.json'))
B,G,K,KK='intermediate','easy','advanced','expert'
R=[] # name, rating, groomed, half width, moguls 0..1, main line, other lines
def run(n,d,g,hw,m,main,*more): R.append(dict(name=n,d=d,g=g,hw=hw,m=m,pts=main,more=list(more)))
SUM=[(-927,430),(-917,464),(-909,493),(-896,520),(-878,541)]
# ---- Summit, Alpine Bowl, Roundhouse, Yellow, Kangaroo ----
run('Alpine Bowl',B,1,30,0,SUM+w('1433'),c(33),w('5877')+w('5882'),w('1432',(-795,465),(-428,436)),w('1430'),w('1431'),w('1428'),w('1429'))
run('Sunspot',B,1,17,0,w('1426')+w('1427'))
run('Rock Garden',B,1,26,0,[(-429,22),(-431,70)]+w('5765',(-430,117),None),w('1433',(-442,249),None),w('1403'))
run('Upper Weasel One',B,1,15,0,w('1411')+w('1409')+w('1408')+w('1404'))
run('Loop Road',B,1,11,0,w('1406')+w('1405'),w('1383'),w('1410'))
run('Yellow Trail',B,1,20,0,w('1402'))
run('Fall Line',B,0,15,.35,c(12))
run("Ladies' Slalom",B,1,20,0,w('1401',None,(-90,-410))+w('1400',(-78,-416),None))
run('Dance Floor',B,1,28,0,w('1399'))
run('Charity',B,1,18,0,w('5620')+w('1398'))
run('Boomerang',B,1,16,0,w('5631'))
run('Banana Chute',B,0,13,.4,c(9))
run('Sympathy Face',K,0,26,.6,w('1394'))
run("Werner's Schuss",B,1,22,0,w('5634',None,(-442,-437)))
run('Wolverine',B,1,17,0,[(-650,-187)]+w('5618'),w('1397'))
run('East Runout',B,1,24,0,w('5634',(-442,-437),None)+w('5632',(-364,-536),(-262,-666)))
run("Sandy's Corner",B,1,26,0,w('5632',(-262,-666),None))
run('West Runout',B,1,20,0,w('5628'),w('5627'))
run('Kangaroo Ridge',B,0,13,.1,[(-470,-590),(-430,-655),(-388,-700),(-352,-765),(-318,-838),(-296,-900)])
run("Nick's Run",B,1,22,0,w('5629'))
run('Kangaroo Main Run',B,1,24,0,w('5630'))
run("Gunner's Knob",K,0,12,.2,w('1609'),w('1610'))
run('Peril Ridge',K,0,15,.4,[(-921,399)]+c(32,(-890,330),None))
run("Pete's Peril",KK,0,20,.6,c(10))
run('North Peril',K,0,15,.5,c(72))
run('D-8',K,0,10,.3,c(68)); run('D-7',K,0,11,.35,[(-785,190),(-794,150)]+w('1416',(-787,107),None)); run('D-6',K,0,10,.3,[(-905,232)]+c(46)); run('D-5',K,0,9,.25,w('1414')+[(-926,92),(-905,55)])
run('Wolverine Bowl',K,0,45,.35,w('1417'),c(39))
run('Wolverine Saddle',K,0,18,.15,[(-1118,-18),(-1078,-24),(-1036,-26),(-985,-24),(-930,-34),(-870,-58),(-815,-85)])
run('The Face',K,0,30,.8,w('1384')); run('Face Cliffs',KK,0,12,.5,w('1601')); run('Waterfall',K,0,20,.4,w('1595')+[(-524,-440),(-486,-500),(-452,-560)],c(21,(-781,-295),(-560,-520)))
run("Idiot's Delight",KK,0,8,.1,w('5752')+[(-905,-172),(-850,-160),(-790,-152)])
run('Lower Beaver Entrance',K,0,12,.2,w('1593'))
run('South Beaver',KK,0,20,.15,w('8421',near=(-1131,-317))+w('8422',None,(-902,-579)))
run('Beaver Bowl',KK,0,45,.15,w('1591')+w('8422',(-880,-590),None))
run('Three Sisters',K,0,24,.2,c(35),w('1594'))
E1=w('5026'); run('Estelle Bowl',KK,0,45,.1,cut(E1,(-1364,-924),(-658,-1296)),cut(E1,(-1241,-683),(-1364,-924)))
run("Bernie's Bowl",KK,0,40,.1,w('1571',(-1311,-1262),None),w('1571',(-1364,-924),(-1311,-1262)))
run('The Buttress',KK,0,20,.1,w('1570')); run('Poma Rocks',K,0,20,.15,w('1568')); run('Pond Slope',K,0,26,.15,w('1569'))
run('Top Alpine Bowl',K,0,30,.15,[(-706,712),(-740,668),(-775,622),(-792,570),(-775,515),(-735,462)])
run('High Traverse',K,0,7,0,TRAV)
run('Palisades',K,0,18,.5,c(40,None,(-413,346)),w('1578'))
run('Keyhole Slopes',KK,0,16,.45,c(27)); run('The Keyhole',K,0,9,.3,w('1582')+[(-452,520),(-440,480)])
run('Lower Saddle',K,0,24,.4,w('1567'))
run("Terry's Return",B,1,16,0,w('1432',(-428,436),None))
run('High Yellow Face',KK,0,20,.45,c(63)); run('High Yellow Gully',KK,0,13,.4,c(66)); run('Our Father',KK,0,10,.2,c(64)); run('Counterweight Gully',KK,0,14,.6,w('1382')+cut(C[65],(44,339),None))
# ---- Treeline Cirque, Weasel, Scott, Lakeview ----
run('Sherwood Cliffs',KK,0,12,.3,c(19),w('1379'),w('1372')); run('Hidden Knolls',K,0,24,.5,c(69)); run("Art's Knob",K,0,10,.2,[(303,341),(313,318),(314,285),(303,248),(292,212),(290,172)]); run('Expert Shortcut',K,0,14,.5,w('1621'))
run('Hot Wheels Gully',K,0,12,.7,w('1613')); run('Weasel Run',B,1,22,0,w('1673')); run('East Creek',B,1,16,0,w('1672')); run('Skateboard Alley',B,0,11,.1,w('1562')); run('Tiegel',B,1,24,0,w('1674'),w('1605'))
run('Return Road',B,1,12,0,w('1652')); run("Reily's Run",B,1,15,0,w('1624')); run('To Lakeview',B,1,9,0,w('1659')+w('1656')+w('1655'))
SCOTT_TOP=[(867.2,-586.1),(866.1,-580.2),(866.2,-574.2),(867.6,-568.4),(870.1,-562.9),(873.3,-557.8),(877.0,-553.1),(881.1,-548.7),(885.3,-544.4),(889.6,-540.3),(894.0,-536.1),(898.3,-531.9),(902.5,-527.6),(906.5,-523.2),(910.4,-518.6),(914.2,-513.9),(917.7,-509.1),(921.2,-504.2),(924.4,-499.1),(927.6,-494.0),(930.3,-488.7),(929.5,-483.3),(923.7,-482.1),(918.0,-483.7),(913.1,-487.2),(908.7,-491.3),(904.2,-495.3),(899.4,-498.9),(894.3,-502.1),(889.1,-505.0),(883.8,-507.8),(878.5,-510.6),(873.2,-513.4),(867.9,-516.2),(862.5,-519.0),(857.2,-521.8),(851.9,-524.6),(846.6,-527.4),(841.3,-530.3),(836.0,-533.1),(830.8,-536.0),(825.5,-538.9),(820.3,-541.8),(815.1,-544.8),(809.9,-547.8),(804.7,-550.9),(799.6,-554.0),(794.5,-557.2),(789.5,-560.5),(784.5,-563.8),(779.5,-567.2),(774.6,-570.7)]    # off the Scott chair down the road, round the hairpin and back to the crest: OpenStreetMap way 452731670 (Summer Road), hairpin as wide as in the aerial photograph
SR=w('1670'); run('Scott Ridge',B,1,17,0,SCOTT_TOP+[p for p in w('1671') if p[0]<769]); run("Bobby's Run",B,1,20,0,w('1662')); run('Standard Run',B,1,17,0,w('1661')); run('Summer Road',B,1,18,0,SCOTT_TOP[:41]+cut(SR,(823,-539),None)); run('Winter Road',B,1,17,0,w('1660'))
run('Leisure Lane',B,1,14,0,w('1668')+[(868,-528),(860,-566)] if 0 else w('1668'),cut(SR,(868,-586),(926,-493)))
run('Mountain View',B,1,20,0,w('1667')); run("Scotty's Beam",B,1,19,0,w('1665')); run('Twilight Zone',B,1,17,0,w('1664')); run('Outer Limits',B,1,21,0,w('1666')); run('Shooting Star',B,1,14,0,w('1663')); run('Scott Meadow',B,0,20,0,c(22)); run('Lakeview to Weasel',B,1,11,0,w('1669'))
run('Scott Chute',KK,0,26,.7,w('1645')); run('Chute That Seldom Slides',K,0,22,.5,w('1644'))
run('Promised Land',K,0,34,.3,c(61),w('1640')); run('Subway Cirque',K,0,30,.25,c(18)+c(17),w('1637')); run('Gentian Gully',K,0,18,.3,c(58),w('1636',(865,-575),(773,-714)))
run('Lower 40 Face',K,0,24,.2,w('1633',(794,-1238),(640,-1251))+c(56),w('8257')); run('Lower 40 Gully',K,0,12,.3,w('1634'))
run('Meadow Beginner Area',G,1,26,0,w('8381'),w('8379'),w('8378')); run('Subway Beginner Area',G,1,24,0,w('8383'),w('1648'))
# ---- Sherwood ----
run('Sherwood Run',B,1,24,0,w('1653')); run('Robin Hood',B,1,17,0,[(64,526),(84,492)]+w('1650')); run('Maid Marian',B,1,14,0,[(84,488),(159,497)]+w('1651',(159,497),(272,518))+[(312,552),(352,585),(408,632),(468,690)],w('1651',(272,518),None),[(222,398),(221,440),(216,476),(234,492)])
run("Nottingham's Notch",B,0,8,.2,[(300,392),(316,412),(319,446),(326,486),(352,528),(396,582),(440,632),(480,690)])
run("Ray's Rut",B,1,10,0,w('1654')); run('Sherwood Face',K,0,34,.5,c(29)); run('South Face',K,0,60,.25,c(41),w('1629')); run('West Gully',K,0,14,.2,[(-262,690),(-215,765),(-150,845)]+w('1630')); run('East Gully',K,0,14,.2,[(-158,653),(-110,735),(-45,815)]+w('1631')); run('South Face Access',K,0,9,0,c(1))
run('Upper Saddle',K,0,32,.25,[(-560,676),(-578,760),(-570,850),(-535,940),(-480,1020),(-420,1100)]); run('CB Chute',K,0,12,.25,w('1566')+[(-408,930),(-370,1010)])
run('Sun Bowl',K,0,40,.4,[(-700,770),(-668,850),(-615,930),(-555,1010),(-490,1075),(-420,1120)]); run('Big Bend Bowl',K,0,34,.2,w('1565')); run('Big Bend Keyhole',K,0,12,.1,[(-770,1262),(-738,1250),(-705,1236),(-668,1205),(-625,1172),(-560,1155),(-490,1145),(-415,1148)])
run('S.P. Bowl',K,0,45,.15,w('1564')); run('Grouse Saddle',KK,0,26,.1,[(-545,2128),(-500,2085),(-452,2020),(-408,1950),(-352,1890),(-290,1845)]); run('Grouse Rock',KK,0,20,.1,[(-468,2225)]+w('1563'))
run('CK Bench',K,0,20,.1,[(-215,1960),(-150,1890),(-70,1820),(10,1740),(80,1660)]); run('Sherwood Creek',K,0,16,.1,[(-127,1721),(-60,1640),(-15,1560),(40,1490),(110,1440),(200,1420),(300,1420),(400,1425),(500,1425),(590,1395),(660,1352)])
if __name__=='__main__':
    D=np.load(S+'geo/dem1.npy'); H=lambda q:float(D[int(q[1]+2816),int(q[0]+2560)]); print(len(R))
    feed=json.load(open(S+'research/mtn61.json')); F={}
    for a in feed['MountainAreas']:
        if a['Name'] in('Summit Peak','Scott/Lakeview Peak','Sherwood Bowl'):
            for t in a['Trails']: F[t['Name']]=(t['TrailIcon'],t['Grooming'])
    n={r['name'].replace('D-','D') for r in R}; print('in feed, not drawn:',sorted(set(F)-n)); print('drawn, not in feed:',sorted(n-set(F)))
    I={'BlueSquare':B,'BlackDiamond':K,'DoubleBlackDiamond':KK,'GreenCircle':G}
    for r in R:
        f=F.get(r['name'].replace('D-','D')); 
        if f and I[f[0]]!=r['d']: print('rating differs',r['name'],f[0],r['d']); r['d']=I[f[0]]
        P=r['pts']; e=[H(p) for p in P]; up=max((max(e[i:])-e[i] for i in range(len(e))),default=0); L=sum(np.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]) for i in range(1,len(P)))
        if up>4 or e[0]<e[-1]: print('climbs',r['name'],round(up,1),'of',round(e[0]-e[-1]),'over',round(L))

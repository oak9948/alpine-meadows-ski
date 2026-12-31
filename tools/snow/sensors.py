"""Daily snow depth from the two USDA stations either side of the hill (784 at 8,010 ft, 848 at 6,750 ft), for every day there might be a picture."""
import json,urllib.request
U='https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data?stationTriplets=784:CA:SNTL,848:CA:SNTL,809:CA:SNTL&elements=SNWD,WTEQ&duration=DAILY&beginDate=2017-01-01&endDate=2026-12-31'
d=json.loads(urllib.request.urlopen(urllib.request.Request(U,headers={'User-Agent':'snow-map-research/1.0'}),timeout=120).read()); json.dump(d,open('sno.json','w')); print([(s['stationTriplet'],{e['stationElement']['elementCode']:len(e['values']) for e in s['data']}) for s in d])

# 지하철역 -> 버스 정류장 이름 연결. 사용: stations.js에서 뽑은 /tmp/stations.json 필요(문서 03 참고). 결과는 /tmp/work/match2.json

import json,re,math,collections
st=json.load(open('/tmp/stations.json'))
regs={r:json.load(open(f'data/bus/{r}.json')) for r in ['seoul','incheon']}
def dist(a,b):
    dy=(a[0]-b[0])/1e5*111000; dx=(a[1]-b[1])/1e5*111000*math.cos(math.radians(37.5)); return math.hypot(dx,dy)
SUF=r'(?:$|[^가-힣]|입구|사거리|삼거리|앞|광장|환승센터|버스환승센터|남부|북부|동부|서부)'
def parts(nm):
    return [p for p in re.split(r'[.·]',re.sub(r'\s','',nm)) if p]
out={};review=[];stats=collections.Counter()
for s in st:
    n=re.sub(r'\s','',s['name'])
    base=n[:-1] if n.endswith('역') else n
    pat=re.compile('^(?:KTX)?'+re.escape(base)+r'(?:남부|북부)?역'+SUF)
    hits=[]
    for reg,d in regs.items():
        for i,(nm,la,lo,ars) in enumerate(d['stops']):
            if not la or '미정차' in nm or '(가상)' in nm: continue
            if any(pat.match(p) for p in parts(nm)): hits.append((reg,i,nm,la,lo))
    key=s['wiki'] or s['name']
    if not hits: stats['none']+=1; continue
    las=sorted(h[3] for h in hits); los=sorted(h[4] for h in hits)
    c=(las[len(las)//2],los[len(los)//2])
    keep=[h for h in hits if dist((h[3],h[4]),c)<=600]
    far=[h for h in hits if h not in keep]
    stats['matched']+=1
    if far: review.append((key,[h[2] for h in far][:5]))
    out[key]={'name':s['name'],'lines':s['lines'],'lat':c[0],'lon':c[1],
              'stops':[[h[0],h[1],round(dist((h[3],h[4]),c))] for h in keep]}
json.dump(out,open('/tmp/work/match2.json','w'),ensure_ascii=False)
print(stats,len(st)); print('review',len(review))
for r in review: print(' ',r)

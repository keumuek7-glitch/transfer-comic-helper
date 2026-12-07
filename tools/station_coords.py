# 앱 역 목록(/tmp/stations.json)에 전국도시철도역사정보 XLSX의 위도·경도를 붙인다. 사용: python tools/station_coords.py <xlsx> → /tmp/work/stcoords.json

import openpyxl,json,re,collections,sys
wb=openpyxl.load_workbook(sys.argv[1],read_only=True)
rows=[]
for r in list(wb.active.iter_rows(values_only=True))[1:]:
    r=list(r)
    try: r[9]=float(r[9]); r[10]=float(r[10])
    except (TypeError,ValueError): continue
    rows.append(r)
LM={'L1':['I4101','I4102','I1101','I4401'],'L2':['S1102','S1121','S1122'],'L3':['I1103','I4106'],'L4':['I1104','I4103','I4104'],
'L5':['S1105'],'L6':['S1106'],'L7':['S1107'],'L8':['S1108','S4108'],'L9':['S1109'],'SB':['I11D1'],'SU':['I4105','I28K1'],'GJ':['I4108'],
'AR':['I28A1'],'GC':['I41K2','I4108'],'GG':['I41K5'],'SH':['I41WS'],'UI':['L11UI'],'SL':['L11SL'],'GA':[],'IC1':['S2801'],'IC2':['S2802'],
'EV':['L41E1'],'UJ':['L41U1'],'GP':['L41G1']}
def nz(s): s=re.sub(r'\s','',str(s)); s=re.sub(r'\(.*?\)','',s); s=s.replace('·','').replace('.',''); return s[:-1] if s.endswith('역') and len(s)>2 else s
idx=collections.defaultdict(list)
for r in rows:
    if r[9] and 36.6<r[9]<38.3 and 126.2<r[10]<128.0: idx[nz(r[1])].append(r)
st=json.load(open('/tmp/stations.json'))
out={};miss=[];amb=[]
for s in st:
    key=s['wiki'] or s['name']
    names={nz(s['name'])}
    if '(' in s['name']: names.add(nz(re.sub(r'\(.*?\)','',s['name']))); names.add(nz(re.search(r'\((.*?)\)',s['name']).group(1)))
    c=[r for n in names for r in idx.get(n,[])]
    codes={x for l in s['lines'] for x in LM[l]}
    lc=[r for r in c if r[2] in codes]
    use=lc or c
    if not use: miss.append(key); continue
    la=sum(r[9] for r in use)/len(use); lo=sum(r[10] for r in use)/len(use)
    spread=max(abs(r[9]-la)+abs(r[10]-lo) for r in use)
    if spread>0.01: amb.append((key,[(r[1],r[3],round(r[9],3),round(r[10],3)) for r in use])); 
    if spread>0.01 and lc: use=lc
    if spread>0.01 and not lc: continue
    out[key]=[round(la*1e5),round(lo*1e5)]
json.dump(out,open('/tmp/work/stcoords.json','w'),ensure_ascii=False)
print('coords',len(out),'miss',len(miss)); print('MISS',miss); print('AMB'); [print(' ',a) for a in amb]

# 일본어판 위키백과 노선 문서(CC BY-SA 4.0)의 역 목록 표에서 일본어 한자 역명을 뽑아 station-kanji.js 를 만든다.
# 표의 한글 역명이 공식 자료(station-codes.js)와 같은 역만 담는다. 확인 안 되는 역은 넣지 않는다(추측 금지).
# 실행: python3 tools/build_station_kanji.py
import collections, json, os, re, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(__file__), '..')
T={'L1':'首都圏電鉄1号線','L2':'ソウル交通公社2号線','L3':'首都圏電鉄3号線','L4':'首都圏電鉄4号線','L5':'ソウル交通公社5号線','L6':'ソウル交通公社6号線','L7':'ソウル交通公社7号線','L8':'ソウル交通公社8号線','L9':'ソウル市メトロ9号線','SB':'新盆唐線','SU':'首都圏電鉄水仁・盆唐線','GJ':'首都圏電鉄京義・中央線','AR':'仁川国際空港鉄道','GC':'京春線','GG':'京江線','SH':'西海線','UI':'ソウル軽電鉄牛耳新設線','SL':'新林線','GA':'首都圏広域急行鉄道A路線','IC1':'仁川交通公社1号線','IC2':'仁川交通公社2号線','EV':'龍仁軽電鉄','UJ':'議政府軽電鉄','GP':'金浦都市鉄道'}

def fetch(title):
    for _ in range(4):
        url = 'https://ja.wikipedia.org/w/index.php?' + urllib.parse.urlencode({'title': title, 'action': 'raw'})
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'station-name-check/1.0'})
            s = urllib.request.urlopen(req, timeout=30).read().decode()
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(int(e.headers.get('retry-after') or 60) + 5)
            continue
        time.sleep(6)  # 사이트의 요청 제한을 넘지 않게
        m = re.match(r'#(?:REDIRECT|転送)\s*\[\[([^\]#]+)', s, re.I)
        if not m:
            return s
        title = m.group(1)
    raise RuntimeError(f'받지 못함: {title}')

codes=json.loads(open(ROOT+'/station-codes.js',encoding='utf-8').read().split('= ',1)[1].rstrip().rstrip(';'))
key=lambda n: re.sub(r'역$','',re.sub(r'[(（].*?[)）]','',n).replace(' ','').strip()).strip()
KO=re.compile(r'\{\{\s*(?:lang\s*\|\s*ko|ko icon)\s*\|\s*([가-힣0-9][가-힣0-9.·・ ]*)',re.I)
LINK=re.compile(r'\[\[\s*([^\]|#]*駅[^\]|#]*)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]')
have={}; 
for k in codes:
    l,n=k.split('|'); have.setdefault(l,{})[key(n)]=k
out={}; conflicts=[]
for l in have:
    s=fetch(T[l])
    for row in re.split(r'\n\|-|\n\{\|',s):
        kos=[key(x) for x in KO.findall(row)]
        hit=[x for x in kos if x in have[l]]
        if not hit: continue
        first=KO.search(row).start()
        links=[m for m in LINK.finditer(row) if m.start()<first]
        if not links: continue
        m=links[-1]
        name=(m.group(2) or m.group(1)).strip()
        name=re.sub(r"'''|<.*?>|[「」]",'',name)
        name=re.sub(r'\s*[(（].*?[)）]','',name)
        name=re.sub(r'(駅)+$','',name).strip()
        if not re.search(r'[\u4e00-\u9fff]',name) or re.search(r'[가-힣{}\[\]|]',name): continue
        k=have[l][hit[0]]
        if k in out and out[k]!=name: conflicts.append((k,out[k],name)); continue
        out[k]=name
with open(os.path.join(ROOT, 'station-kanji.js'), 'w', encoding='utf-8') as f:
    f.write('// 자동 생성(tools/build_station_kanji.py). 일본어 한자 역명: 일본어판 위키백과 노선 문서 (CC BY-SA 4.0)\n')
    f.write('const STATION_KANJI = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(out), '/', len(codes), '/ 서로 다른 표기', conflicts)

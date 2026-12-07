"""지하철역 → 가까운 버스 정류장 연결표(data/bus/station-stops.json) 만들기. 서울·인천·경기.

사용: python tools/build_station_stops.py <역목록 json> <역좌표 json>
  역목록 json: stations.js에서 뽑은 [{name, wiki, lines}] (문서 03 참고)
  역좌표 json: tools/station_coords.py 결과 {역키: [위도*1e5, 경도*1e5]}

방법
 1) 이름: 정류장 이름('.'·'·'로 나눈 부분)이 '역명역…'으로 시작하면 후보.
    역 좌표가 있으면 역에서 1,200m 안 후보만(좌표 파일이 수백 m 어긋난 역이 있어 넉넉히),
    없으면 후보들의 가운데에서 600m 안.
 2) 반경: 이름으로 못 붙인 역은 역 좌표 반경 300m 안 정류장.
 (미정차)·(가상) 정류장은 뺀다.
"""
import json, re, math, sys, collections

st = json.load(open(sys.argv[1]))
co = json.load(open(sys.argv[2]))
REG = {'s': 'seoul', 'i': 'incheon', 'g': 'gyeonggi'}
D = {k: json.load(open(f'data/bus/{v}.json'))['stops'] for k, v in REG.items()}
ALL = [(k, i, s) for k, S in D.items() for i, s in enumerate(S) if s[1] and '미정차' not in s[0] and '(가상)' not in s[0]]

def dist(a, b):
    dy = (a[0] - b[0]) / 1e5 * 111000
    dx = (a[1] - b[1]) / 1e5 * 111000 * math.cos(math.radians(37.5))
    return math.hypot(dx, dy)

SUF = r'(?:$|[^가-힣]|입구|사거리|삼거리|앞|광장|환승센터|버스환승센터|남부|북부|동부|서부)'
def parts(nm):
    return [p for p in re.split(r'[.·]', re.sub(r'\s', '', nm)) if p]

# 이름 → 정류장 빠른 찾기용: 각 부분의 앞 두 글자로 묶음
idx = collections.defaultdict(list)
for k, i, s in ALL:
    for p in parts(s[0]):
        p2 = re.sub(r'^KTX', '', p)
        idx[p2[:2]].append((k, i, s))

out, stats = {}, collections.Counter()
for x in st:
    key = x['wiki'] or x['name']
    n = re.sub(r'\s', '', x['name'])
    base = n[:-1] if n.endswith('역') else n
    pat = re.compile('^(?:KTX)?' + re.escape(base) + r'(?:남부|북부)?역' + SUF)
    seen, hits = set(), []
    for k, i, s in idx.get(base[:2], []):
        if (k, i) in seen: continue
        if any(pat.match(p) for p in parts(s[0])):
            seen.add((k, i)); hits.append((k, i, s))
    c = co.get(key)
    keep = []
    if hits:
        if c:
            keep = [(k, i, dist(c, (s[1], s[2]))) for k, i, s in hits if dist(c, (s[1], s[2])) <= 1200]
            center = c
        else:
            las = sorted(s[1] for _, _, s in hits); los = sorted(s[2] for _, _, s in hits)
            center = (las[len(las) // 2], los[len(los) // 2])
            keep = [(k, i, dist(center, (s[1], s[2]))) for k, i, s in hits if dist(center, (s[1], s[2])) <= 600]
        if keep:
            # 이름 연결은 정류장 묶음 가운데를 위치로 쓴다(역 좌표가 어긋난 역 대비)
            las = sorted(D[k][i][1] for k, i, _ in keep); los = sorted(D[k][i][2] for k, i, _ in keep)
            mid = (las[len(las) // 2], los[len(los) // 2])
            out[key] = [mid[0], mid[1], sorted([[k, i, round(dist(mid, (D[k][i][1], D[k][i][2])))] for k, i, _ in keep], key=lambda r: r[2]), 'n']
            stats['name'] += 1
            continue
    if c:
        near = [[k, i, round(dist(c, (s[1], s[2])))] for k, i, s in ALL if abs(s[1] - c[0]) < 400 and abs(s[2] - c[1]) < 500 and dist(c, (s[1], s[2])) <= 300]
        if near:
            out[key] = [c[0], c[1], sorted(near, key=lambda r: r[2]), 'r']
            stats['radius'] += 1
            continue
    stats['none'] += 1

res = {"note": "지하철역 → 가까운 버스 정류장. 값=[위도×1e5, 경도×1e5, [[지역 s=서울|i=인천|g=경기, data/bus/<지역>.json stops index, 거리 m],...], 방식]. "
               "방식 n=정류장 이름('○○역…')으로 연결(위치는 그 정류장들의 가운데), r=역 좌표(전국도시철도역사정보 20260630) 반경 300m.",
       "stations": out}
json.dump(res, open('data/bus/station-stops.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(dict(stats), 'of', len(st))
print('none:', [x['wiki'] or x['name'] for x in st if (x['wiki'] or x['name']) not in out])

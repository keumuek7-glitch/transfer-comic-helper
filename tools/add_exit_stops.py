#!/usr/bin/env python3
"""이름이 옆 역으로 된 정류장을 이 역에도 잇기 → data/bus/station-stops.json 에 더한다

build_station_stops.py는 정류장 이름('○○역…')으로 역에 붙인다. 그래서 '신사역' 정류장은 논현역 출구가 더 가까워도 논현역에서 걸어가는 길로 나오지 않는다.
사용: python3 tools/add_exit_stops.py <자료 폴더>   (여러 번 돌려도 같다)
- PAIRS: 늘 쓰는 쌍. stations에 더한다.
- 그 밖에 출구에서 FIND_M 안에 있고 걷는 길이 확인된 정류장은 more[역키]=[[지역, index, m, 횡단보도 수],...]에 따로 둔다.
  앱(bus-route.js trip)은 more까지 넣어 찾은 길이 환승·시간·걷기·횡단보도 어느 것도 나빠지지 않고 확실히 나을 때만 쓴다
  (사용자 승인 12-29: 모두 넣으면 나빠지는 길이 좋아지는 길보다 많았다).
자료 폴더와 걷는 길 검사는 build_exit_maps.py와 같다. 검사를 통과한 출구에서 걷는 거리(m)를 넣고, 통과하는 출구가 없으면 더하지 않는다.
차례: build_station_stops.py → 이것 → build_stop_exits.py → build_exit_maps.py
"""
import json, os, sys, math
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_exit_maps import EXIT_SNAP, STOP_SNAP, Net, xy
from build_stop_exits import ROOT, load, norm

# (역키, 지역, 정류장 index): 논현역 8·9번 출구 → '신사역' 가운데 정류장 22016, '신사역.푸른저축은행' 22015 (사용자 요청 12-29)
PAIRS = [('논현', 's', 5731), ('논현', 's', 5477)]
FILE = 'data/bus/station-stops.json'
FIND_M = 300  # 출구에서 정류장까지 (m)


def main():
    net, data = Net(sys.argv[1]), load(FILE)
    stations, stops = data['stations'], {'s': load('data/bus/seoul.json')['stops']}
    listed = defaultdict(set)
    for k, v in load('data/exits.json').items():
        if k != '_work':
            listed[norm(k.split('|')[1])] |= {e[0] for e in v}
    centers, where = {k: xy(v[1] / 1e5, v[0] / 1e5) for k, v in stations.items()}, defaultdict(list)
    for lon, lat, no in load('tools/source/subway-entrances-osm.json')['e']:
        p = xy(lon, lat)
        k = min(centers, key=lambda c: math.dist(p, centers[c]))
        if no in listed[norm(k)]:
            where[k].append((no, p))

    def walk(key, s, limit=900):
        """(걷는 m, 횡단보도 수, 출구): 횡단보도를 적게, 다음은 짧게"""
        o, best = xy(s[2] / 1e5, s[1] / 1e5), None
        for no, p in where[key]:
            if math.dist(p, o) > limit:
                continue
            a, t = net.snaps(p, EXIT_SNAP, False), net.snaps(o, STOP_SNAP, True)
            r = net.route(a[0], t[0], limit) if a and t else None
            if r and all(net.verified(x) for x in r[2]) and (best is None or (len(r[2]), r[0]) < (best[1], best[0])):
                best = (r[0], len(r[2]), no)
        return best

    for key, reg, i in PAIRS:
        g, lst = walk(key, stops[reg][i]), stations[key][2]
        lst[:] = [x for x in lst if x[:2] != [reg, i]]
        if g:
            lst.append([reg, i, round(g[0])])
        print(key, stops[reg][i][0], stops[reg][i][3], g)
    more = defaultdict(list)
    for key in where:
        have = {i for r, i, _ in stations[key][2] if r == 's'}
        for i, s in enumerate(stops['s']):
            if i in have or not s[1] or '미정차' in s[0] or '(가상)' in s[0]:
                continue
            o = xy(s[2] / 1e5, s[1] / 1e5)
            g = walk(key, s, FIND_M) if min(math.dist(p, o) for _, p in where[key]) <= FIND_M else None
            if g:
                more[key].append(['s', i, round(g[0]), g[1]])
    data['more'] = dict(sorted(more.items()))
    print('더 둔 정류장', sum(map(len, more.values())), '쌍, 역', len(more))
    with open(os.path.join(ROOT, FILE), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()

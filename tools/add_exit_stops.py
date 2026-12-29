#!/usr/bin/env python3
"""이름이 옆 역으로 된 정류장을 이 역에도 잇기 → data/bus/station-stops.json 에 더한다

build_station_stops.py는 정류장 이름('○○역…')으로 역에 붙인다. 그래서 '신사역' 정류장은 논현역 출구가 더 가까워도 논현역에서 걸어가는 길로 나오지 않는다.
사용: python3 tools/add_exit_stops.py <자료 폴더>          PAIRS를 더한다 (여러 번 돌려도 같다)
      python3 tools/add_exit_stops.py <자료 폴더> --find   같은 경우가 더 있는지 찾기만 한다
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
FIND_M = 300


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

    if '--find' in sys.argv:
        found = []
        for key in where:
            have = {i for r, i, _ in stations[key][2] if r == 's'}
            for i, s in enumerate(stops['s']):
                if i in have or not s[1] or '미정차' in s[0] or '(가상)' in s[0]:
                    continue
                o = xy(s[2] / 1e5, s[1] / 1e5)
                if min(math.dist(p, o) for _, p in where[key]) > FIND_M:
                    continue
                g = walk(key, s, FIND_M)
                if g:
                    found.append((key, s[0], s[3], i, round(g[0]), g[1], g[2]))
        print(json.dumps(found, ensure_ascii=False))
        return
    for key, reg, i in PAIRS:
        g, lst = walk(key, stops[reg][i]), stations[key][2]
        lst[:] = [x for x in lst if x[:2] != [reg, i]]
        if g:
            lst.append([reg, i, round(g[0])])
        print(key, stops[reg][i][0], stops[reg][i][3], g)
    with open(os.path.join(ROOT, FILE), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()

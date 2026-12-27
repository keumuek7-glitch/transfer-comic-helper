#!/usr/bin/env python3
"""내린 정류장과 목적지(정류장 이름에 든 병원·학교·관공서 등)의 위치 관계 → data/bus/stop-spots.json

사용: python3 tools/build_stop_spots.py <자료 폴더> <OSM 결과.json>
OSM 결과는 tools/fetch_stop_spots.js 를 브라우저에서 돌려 받는다 (© OpenStreetMap contributors, ODbL).
  {match: {정류장: [[정류장 이름에 든 말, OSM id]…]}, geo: {OSM id: [종류, 바깥선 또는 점 [위도, 경도, …]]}}
자료 폴더는 build_exit_maps.py 와 같다 (서울의 걷는 길과 횡단보도).

규칙 (추측 금지)
1. 정류장 이름에 든 말과 OSM 이름이 같을 때만 쓴다. 같은 이름이 120m 넘게 떨어져 둘 이상이면 뺀다 (fetch_stop_spots.js).
2. 정류장에서 그 자리의 바깥선까지 300m, 점으로만 있으면 250m 안이어야 한다.
3. 들어가는 문의 위치는 모르므로 걷는 길을 긋지 않는다. 바깥선·둘레 길·확인된 횡단보도만 그린다.
결과: spots = [[종류, 바깥선 [위도, 경도, …] (1e5 배)]…], stops["지역+index"] = {p: [[이름, spot 번호]…], b: 둘레 길, x: 횡단보도} (정류장 0,0, [동, 북] m)
"""
import json, math, os, sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_exit_maps import Net, flat, line_near, seg_near, simplify, xy
from build_stop_exits import ROOT, load

AREA_M, POINT_M, ROAD_M, ROADS = 300, 250, 110, 12


def inside(p, ring):
    hit = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            hit = not hit
    return hit


def main():
    net = Net(sys.argv[1])
    osm = json.load(open(sys.argv[2], encoding='utf-8'))
    stops = {r: load(f'data/bus/{f}.json')['stops'] for r, f in (('s', 'seoul'), ('i', 'incheon'), ('g', 'gyeonggi'))}
    shape = {}
    for k, (kind, pts) in osm['geo'].items():
        ring = [xy(pts[i + 1], pts[i]) for i in range(0, len(pts), 2)]
        if len(ring) > 3:
            if ring[0] == ring[-1]:
                ring = ring[:-1]
            half = max(range(len(ring)), key=lambda i: math.dist(ring[0], ring[i]))
            for tol in (3, 6, 10, 16):
                small = simplify(ring[:half + 1], tol)[:-1] + simplify(ring[half:] + ring[:1], tol)[:-1]
                if len(small) <= 14:
                    break
            ring = small if len(small) > 2 else ring
        shape[k] = kind, ring
    spots, no, out, why = [], {}, {}, Counter()
    for sid, got in osm['match'].items():
        s = stops[sid[0]][int(sid[1:])]
        o = xy(s[2] / 1e5, s[1] / 1e5)
        keep, ends = [], []
        for name, k in got:
            if k not in shape:
                why['바깥선 없음'] += 1; continue
            ring = shape[k][1]
            if len(ring) > 2:
                d, q = (0, o) if inside(o, ring) else line_near(o, ring + ring[:1])[:2]
            else:
                d, q = math.dist(o, ring[0]), ring[0]
            if d > (AREA_M if len(ring) > 2 else POINT_M):
                why['너무 멂'] += 1; continue
            if len(ring) < 3 and d < 15:
                why['점이 정류장과 겹침'] += 1; continue
            if k not in no:
                no[k] = len(spots)
                spots.append([shape[k][0], [v for p in ring for v in (round((p[1] / 111000 + 37.5) * 1e5), round((p[0] / 88200 + 127) * 1e5))]])
            keep.append([name, no[k]]); ends.append(q)
        if not keep:
            continue
        rec = {'p': keep}
        roads, xing = [], []
        for i in net.grid.near(o, 4) | {i for q in ends for i in net.grid.near(q, 2)}:
            ln = net.line[i]
            d = min(min(seg_near(p, o, q)[0] for p in (ln[0], ln[-1], ln[len(ln) // 2])) for q in ends)
            if i in net.cross:
                if d < 70 and net.len[i] > 6 and net.verified(ln):
                    xing.append((d, i))
            elif d < ROAD_M and net.len[i] > 25:
                roads.append((net.len[i], i))
        if roads:
            rec['b'] = [flat(net.line[i], o, 6) for _, i in sorted(roads, reverse=True)[:ROADS]]
        if xing:
            rec['x'] = [flat(net.line[i], o, 8) for _, i in sorted(xing)[:6]]
        out[sid] = rec; why[f'{sid[0]} 약도'] += 1; why['둘레 길 있음'] += bool(roads)
    note = ('내린 정류장과 목적지 위치. tools/build_stop_spots.py. Places (c) OpenStreetMap contributors, ODbL 1.0 '
            'https://opendatacommons.org/licenses/odbl/1-0/ · 길: 서울특별시 열린데이터광장 OA-21208·OA-21209·OA-23081')
    with open(os.path.join(ROOT, 'data/bus/stop-spots.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': note, 'spots': spots, 'stops': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(dict(why.most_common()), '자리', len(spots))


if __name__ == '__main__':
    main()

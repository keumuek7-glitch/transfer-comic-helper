#!/usr/bin/env python3
"""지하철 → 버스 갈아타기: 정류장마다 가장 가까운 역 출구 번호 → data/bus/stop-exits.json

자료
- tools/source/subway-entrances-osm.json: 역 출구 위치·번호. © OpenStreetMap contributors (ODbL 1.0),
  Geofabrik south-korea 2026-12-11 추출본(yj-yu/koreaworld-rpg의 data/transit/subway-entrances-osm.json). 서울과 바로 옆 지역만 있다.
- data/exits.json: 역마다 실제로 있는 출구 번호(국가철도공단). 여기에 없는 번호는 쓰지 않는다.
- 정류장 이름에 적힌 출구 번호(예: 삼성역2번출구).

규칙 (추측 금지: 하나라도 어긋나면 번호를 넣지 않고 앱은 예전 문장을 쓴다)
1. 정류장 이름에 이 역의 출구 번호가 적혀 있으면 그 번호. 단 그 출구가 가장 가까운 출구보다 60m 넘게 멀면 버린다.
2. 아니면 직선거리로 가장 가까운 출구. 단 400m 안이고, 역 가운데보다 150m 넘게 멀지 않을 때만(그보다 멀면 출구 자료가 빠진 역).
   둘째로 가까운 출구와 10m도 차이가 안 나면(중앙차로 정류장 등) 두 번호를 다 적는다. 셋 이상이 비슷하면 쓰지 않는다.
3. 공사 중(_work)인 출구는 쓰지 않는다.
4. 공단 목록에 없는 번호는, 목록에 이 역의 노선 일부가 빠져 있고(신분당선 등) 다른 역과 헷갈리지 않는 자리일 때만 쓴다.
결과: stations[역키]["지역+정류장 index"] = [출구, 출구에서 정류장까지 m 또는 null, (둘째 출구)]
station-stops.json, 버스 자료, exits.json을 다시 만들면 이것도 다시 만든다: python3 tools/build_stop_exits.py
"""
import json, math, os, re
from collections import defaultdict

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NEAR_MAX, CENTER_SLACK, GAP_MIN, NAME_SLACK, STATION_MAX = 400, 150, 10, 60, 600


def load(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return json.load(f)


def dist(a, b, c, d):
    return math.hypot((a - c) * 111000, (b - d) * 88000)


def norm(n):
    return re.sub(r'역$', '', re.sub(r'\(.*?\)', '', n).strip())


def station_lines():
    """stations.js의 LINE_SEGMENTS → 역 이름별 노선 id"""
    with open(os.path.join(ROOT, 'stations.js'), encoding='utf-8') as f:
        body = f.read().split('const LINE_SEGMENTS = {')[1].split('\n};')[0]
    lines, cur = defaultdict(set), None
    for row in body.split('\n'):
        m = re.match(r'\s*([A-Z0-9]+): \[', row)
        cur = m.group(1) if m else cur
        for seg in re.findall(r"'([^']*)'", row):
            for tok in seg.split(','):
                lines[norm(tok.split('=')[0])].add(cur)
    return lines


def exit_order(no):
    return [int(x) for x in no.split('-')]


def named_exit(stop, station):
    for name, no in re.findall(r'([가-힣A-Za-z0-9]+)역\s*\(?(\d+(?:-\d+)?)번\s*출구', stop):
        if name == station:
            return no
    return None


def main():
    osm = load('tools/source/subway-entrances-osm.json')['e']
    exits = load('data/exits.json')
    linked = load('data/bus/station-stops.json')
    # more: 앱이 견주어 볼 때만 쓰는 정류장 (tools/add_exit_stops.py)
    stations = {k: [v[0], v[1], v[2] + [x[:3] for x in linked.get('more', {}).get(k, [])], *v[3:]] for k, v in linked['stations'].items()}
    stops = {r: load(f'data/bus/{f}.json')['stops'] for r, f in (('s', 'seoul'), ('i', 'incheon'), ('g', 'gyeonggi'))}

    valid, listed, work = defaultdict(set), defaultdict(set), defaultdict(set)
    for k, v in exits.items():
        if k != '_work':
            line, st = k.split('|')
            valid[norm(st)] |= {e[0] for e in v}
            listed[norm(st)].add(line)
    for k, v in exits.get('_work', {}).items():
        work[norm(k.split('|')[1])] |= set(v)

    # 출구는 가장 가까운 역의 것으로 본다
    of_station, lines = defaultdict(list), station_lines()
    for lon, lat, no in osm:
        by_st = defaultdict(lambda: 1e9)
        for k, v in stations.items():
            by_st[norm(k)] = min(by_st[norm(k)], dist(lat, lon, v[0] / 1e5, v[1] / 1e5))
        (d, st), (d2, _) = sorted((d, k) for k, d in by_st.items())[:2]
        if d > STATION_MAX:
            continue
        of_station[st].append((lat, lon, no))
        if no and lines[st] - listed[st] and d * 2 <= d2:
            valid[st].add(no)

    out, total, by_name, by_near, by_two = {}, 0, 0, 0, 0
    for key, v in stations.items():
        st, res = norm(key), {}
        for reg, i, center_m in v[2]:
            total += 1
            name, la, lo = stops[reg][i][0], stops[reg][i][1] / 1e5, stops[reg][i][2] / 1e5
            near = {}
            for lat, lon, no in of_station[st]:
                near[no] = min(near.get(no, 1e9), dist(lat, lon, la, lo))
            order = sorted((d, no) for no, d in near.items())
            no = named_exit(name, st)
            if no:
                if no in work[st] or (no in near and near[no] - order[0][0] > NAME_SLACK):
                    continue
                res[f'{reg}{i}'] = [no, round(near[no]) if no in near else None]
                by_name += 1
            elif order:
                d = order[0][0]
                close = [(x, no) for x, no in order if x - d < GAP_MIN]
                if len(close) > 2 or d > min(NEAR_MAX, center_m + CENTER_SLACK):
                    continue
                if any(no not in valid[st] or no in work[st] for _, no in close):
                    continue
                nos = sorted((no for _, no in close), key=exit_order)
                res[f'{reg}{i}'] = [nos[0], round(close[-1][0]), *nos[1:]]
                by_near += 1
                by_two += len(nos) == 2
        if res:
            out[key] = res
    note = ('역 -> 정류장별 가까운 출구 [번호, 출구에서 m]. tools/build_stop_exits.py. '
            'Exit positions (c) OpenStreetMap contributors, ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/')
    with open(os.path.join(ROOT, 'data/bus/stop-exits.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': note, 'stations': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(f'역-정류장 {total}쌍 중 {by_name + by_near} (이름 {by_name}, 거리 {by_near}, 그중 두 출구 {by_two}), 역 {len(out)}/{len(stations)}')


if __name__ == '__main__':
    main()

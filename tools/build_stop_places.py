#!/usr/bin/env python3
"""버스 정류장 둘레의 실제 배치 → data/bus/stop-places.json   (서울 정류장만, 자료 3개는 build_exit_maps.py 와 같다)

사용: python3 tools/build_stop_places.py <자료 폴더>
좌표는 정류장이 0,0이고 [앞 = 버스가 가는 쪽, 왼 = 가는 쪽을 보고 왼쪽] m 단위다.

규칙 (추측 금지: 하나라도 어긋나면 넣지 않고 앱은 예전 그림을 쓴다)
1. 찻길 방향 = 정류장 15m 안 걷는 길의 방향. 버스가 가는 쪽 = 그 정류장을 지나는 노선들의 앞뒤 정류장으로 정하고, 노선끼리 어긋나면 뺀다.
2. 우리나라 버스는 오른쪽 문으로 타므로 찻길은 늘 정류장의 왼쪽이다. 150m 안 횡단보도가 정말 왼쪽으로 건너야 한다.
   찻길 폭도 그 횡단보도의 길이로 정한다. 횡단보도가 없으면 폭을 모르므로 뺀다.
3. 인도에서 찻길 쪽으로 8m 넘게 떨어졌거나 찻길 안에 다른 정류장이 있으면 길 가운데인지 알 수 없어 뺀다. 걸어서는 횡단보도로만 나갈 수 있는 자리(길 가운데 정류장)는 횡단보도가 양쪽으로 나 있어야 하고, 길가 정류장은 왼쪽으로만 나 있어야 한다.
4. 횡단보도는 시설 자료(OA-23081)와 15m 안에서 맞는 것만 쓴다.
5. 출구(OpenStreetMap)와 다른 정류장은 자료 위치가 찻길 안으로 들어가면 뺀다.
6. 길 가운데인지는 정류장 번호(뒤 세 자리가 100 미만이면 가운데)와도 맞아야 한다.
결과: stops["지역+정류장 index"] = {h: 버스가 가는 방위각, l: 왼쪽 찻길 폭, r: 오른쪽 찻길 폭(길 가운데 정류장만), x: 횡단보도 앞뒤 위치들,
      s: 옆길 횡단보도 [앞, 길이, …], e: [[출구, 앞, 왼]…], o: [[정류장 번호, 앞, 왼]…]}
"""
import json, math, os, sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_exit_maps import Grid, Net, STOP_SNAP, bearing, line_near, median_no, norm, xy
from build_stop_exits import ROOT, load

SEE, FAR = 100, 150  # 그림에 넣는 앞뒤 거리, 찻길 폭을 재는 횡단보도까지 거리
CURB = 8             # 정류장 쪽 인도로 보는 옆 거리


def axis(line, p, half=15):
    """점 p 가까이에서 선의 방향 (단위 벡터)"""
    _, _, at, _ = line_near(p, line)
    def pos(d):
        for a, b in zip(line, line[1:]):
            n = math.dist(a, b)
            if d <= n and n:
                return (a[0] + (b[0] - a[0]) * d / n, a[1] + (b[1] - a[1]) * d / n)
            d -= n
        return line[-1]
    total = sum(math.dist(a, b) for a, b in zip(line, line[1:]))
    a, b = pos(max(0, at - half)), pos(min(total, at + half))
    n = math.dist(a, b)
    return ((b[0] - a[0]) / n, (b[1] - a[1]) / n) if n > 4 else None


def main():
    net = Net(sys.argv[1])
    bus = load('data/bus/seoul.json')
    stops = [xy(s[2] / 1e5, s[1] / 1e5) for s in bus['stops']]
    dirs = defaultdict(list)
    for r in bus['routes']:
        seq = r[1]
        for a, s, b in zip([None, *seq], seq, [*seq[1:], None]):
            a = stops[a] if a is not None else stops[s]
            b = stops[b] if b is not None else stops[s]
            dirs[s].append((b[0] - a[0], b[1] - a[1]))
    stations = load('data/bus/station-stops.json')['stations']
    centers = {norm(k): xy(v[1] / 1e5, v[0] / 1e5) for k, v in stations.items()}
    listed, work = defaultdict(set), set()
    for k, v in load('data/exits.json').items():
        if k == '_work':
            work = {(norm(q.split('|')[1]), n) for q, ns in v.items() for n in ns}
        else:
            listed[norm(k.split('|')[1])] |= {e[0] for e in v}
    exits = []
    for lon, lat, no in load('tools/source/subway-entrances-osm.json')['e']:
        p = xy(lon, lat); st = min(centers, key=lambda k: math.dist(p, centers[k]))
        if no in listed[st] and (st, no) not in work:
            exits.append((no, p))
    out, why = {}, Counter()

    def place(i, o):
        if not dirs[i]:
            return '지나는 노선 없음'
        near = net.snaps(o, STOP_SNAP, True)
        if not near:
            return '둘레에 걷는 길 없음'
        head = [(d[0] / n, d[1] / n) for d in dirs[i] for n in [math.hypot(*d)] if n > 20]
        way, seen, by_no = None, False, median_no(bus['stops'][i][3])
        for gap, link, q, *_ in near:  # 가까운 길부터, 버스가 가는 쪽과 나란한 길을 찾는다 (옆 골목 빼기)
            mid = net.island(link)  # 길 가운데 정류장은 자료에서 승강장이 횡단보도의 일부로 적힌 곳이 많다
            if by_no is not None and mid != by_no:
                continue
            u = axis(net.line[link], o) if mid or link not in net.cross else None
            if not u:
                continue
            seen = True
            dots = [d[0] * u[0] + d[1] * u[1] for d in head]
            ok = [d for d in dots if abs(d) > 0.6]
            if ok and len(ok) >= 0.8 * len(dots) and abs(sum(1 if d > 0 else -1 for d in ok)) >= 0.9 * len(ok):
                way = u if sum(ok) > 0 else (-u[0], -u[1]); break
        if not way:
            return '버스 가는 쪽이 분명하지 않음' if seen else '길 방향을 모름'
        u = way
        loc = lambda p: ((p[0] - o[0]) * u[0] + (p[1] - o[1]) * u[1], -(p[0] - o[0]) * u[1] + (p[1] - o[1]) * u[0])
        side_m = loc(q)[1]  # 인도가 정류장의 왼쪽(+)·오른쪽(-) 몇 m인가
        if not mid and 3 < side_m <= 13:  # 정류장 위치가 건물 쪽으로 밀려 적힌 곳: 인도까지 옮겨서 본다
            raw = loc
            loc = lambda p: (raw(p)[0], raw(p)[1] - side_m)
        elif gap > (13 if mid and by_no else CURB):
            return '인도에서 떨어져 있어 길 가운데인지 모름'
        across, side = [], []
        for c in {c for c in net.grid.near(o, 3) if c in net.cross}:
            a, b = loc(net.line[c][0]), loc(net.line[c][-1])
            da, dl = abs(b[0] - a[0]), abs(b[1] - a[1])
            if math.hypot(da, dl) < 3 or min(abs(a[0]), abs(b[0])) > FAR or not net.verified(net.line[c]):
                continue
            if dl > 1.7 * da:
                across.append((min(a[1], b[1]), max(a[1], b[1]), (a[0] + b[0]) / 2))
            elif da > 1.7 * dl and max(abs(a[1]), abs(b[1])) < CURB:
                side.append((min(a[0], b[0]), da))
        # 정류장 쪽 인도에서 이어지는 횡단보도: [왼쪽 끝, 오른쪽 끝, 앞뒤 위치]
        found = []
        for at in sorted({round(c[2]) for c in across}, key=abs):
            if any(abs(at - f[2]) < 12 for f in found):
                continue
            seg = [c for c in across if abs(c[2] - at) < 12]
            left = right = None
            for sign in (1, -1):
                end = None
                spans = sorted((min(sign * a, sign * b), max(sign * a, sign * b)) for a, b, _ in seg)
                for a, b in spans:
                    if (end is None and abs(a) < CURB and b > 5) or (end is not None and a < end + 5 and b > end):
                        end = b
                if sign == 1: left = end
                else: right = end
            if left or right:
                found.append((left or 0, right or 0, at))
        if not found:
            return '가까운 횡단보도가 없어 찻길 폭을 모름'
        good = [f for f in found if (f[0] and f[1] if mid else f[0] and not f[1])]
        if not good or (not mid and any(f[1] for f in found if abs(f[2]) < SEE)):
            return '횡단보도와 정류장 쪽이 어긋남'
        L, R, _ = min(good, key=lambda f: abs(f[2]))
        if not 5 <= L <= 60 or R > 60:
            return '찻길 폭이 이상함'
        others = [(bus['stops'][j][3], loc(stops[j])) for j in close.near(o, 2) if j != i and bus['stops'][j][3] and dirs[j] and math.dist(stops[j], o) > 8]
        if not mid and any(abs(q[0]) < SEE and 5 < q[1] < L - 5 for _, q in others):
            return '찻길 안에 다른 정류장이 있어 길 가운데인지 모름'
        rec = {'h': round(bearing((0, 0), u)) % 360, 'l': round(L)}
        if mid:
            rec['r'] = round(R)
        rec['x'] = sorted(f[2] for f in found if abs(f[2]) <= SEE and abs(f[0] - L) < 10)
        if side and not mid:
            rec['s'] = [round(v) for s in sorted(side) if -SEE < s[0] < SEE for v in s]
        off = lambda q: abs(q[0]) <= SEE and -R - 25 < q[1] < L + 25 and not 2.5 < q[1] < L - 1.5 and not (mid and -R + 1.5 < q[1] < -2.5)
        ex = [(n, loc(p)) for n, p in exits if math.dist(p, o) < SEE + 40]
        ex = sorted((q[0] ** 2 + q[1] ** 2, n, q) for n, q in ex if off(q))
        if ex:
            rec['e'] = [[n, round(q[0]), round(q[1])] for _, n, q in ex[:6]]
        ot = sorted((q[0] ** 2 + q[1] ** 2, a, q) for a, q in others if off(q))
        if ot:
            rec['o'] = [[a, round(q[0]), round(q[1])] for _, a, q in ot[:3]]
        return rec

    close = Grid()
    for i, p in enumerate(stops):
        close.add([p], i)
    no = {}
    for i, p in enumerate(stops):
        r = place(i, p)
        if isinstance(r, str):
            why[r] += 1; no[i] = r
        else:
            out[f's{i}'] = r; why['배치 있음'] += 1
    note = ('버스 정류장 둘레 배치. tools/build_stop_places.py. 서울특별시 열린데이터광장 OA-21208·OA-21209·OA-23081, '
            'exits (c) OpenStreetMap contributors, ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/')
    with open(os.path.join(ROOT, 'data/bus/stop-places.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': note, 'stops': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(dict(why.most_common()), '길 가운데', sum('r' in v for v in out.values()), '횡단보도 보임', sum(bool(v['x']) for v in out.values()),
          '출구', sum('e' in v for v in out.values()), '정류장', len(stops))
    m = [i for i, s in enumerate(bus['stops']) if '(중)' in s[0]]
    print('이름에 (중)인 곳:', len(m), Counter('가운데' if 'r' in out.get(f's{i}', {}) else '길가' if f's{i}' in out else no[i] for i in m))


if __name__ == '__main__':
    main()

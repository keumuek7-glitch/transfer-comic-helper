#!/usr/bin/env python3
"""지하철 출구 → 버스 정류장 걷는 길 약도 자료 → data/bus/exit-maps.json

사용: python3 tools/build_exit_maps.py <자료 폴더>   (pip install pyproj openpyxl)
자료 폴더에 서울 열린데이터광장에서 받은 파일 3개를 그대로 둔다 (커서 저장소에는 넣지 않는다, 모두 무료)
- OA-21208 서울시 자치구별 도보 네트워크 공간정보.csv  : 걷는 길 (노드·링크, WGS84)
- OA-21209 서울시 대로변 횡단보도 위치정보.csv          : 위 링크 가운데 횡단보도인 것
- OA-23081 서울시 교차로 및 횡단보도 시설·위치정보_*.xlsx: 실제 횡단보도 시설 점 (EPSG:5186) → 대조용
출구 위치는 tools/source/subway-entrances-osm.json (© OpenStreetMap contributors, ODbL), 출구 번호는 stop-exits.json (걷는 길로 재서 더 나으면 바꾼다).

규칙 (추측 금지: 하나라도 어긋나면 약도를 만들지 않고 앱은 글 안내만 쓴다)
1. 출구 20m 안, 정류장 15m 안에 걷는 길이 있어야 한다.
2. 비슷하게 가까운 다른 길(+6m 안)에 붙였을 때 거리가 40m 넘게 달라지면 버린다 (길 건너편과 헷갈리는 곳).
3. 육교·터널·교량·지하 통로를 지나야만 닿으면 버린다.
4. 건너는 큰길 횡단보도마다 15m 안에 시설 자료(OA-23081)의 횡단보도가 있어야 한다.
5. 걷는 길이 직선거리의 2배 + 100m 보다 길면 버린다.
6. 출구가 둘이면 둘 다 통과해야 한다 (아니면 7). 50m보다 짧고 건너지 않는 곳은 약도가 필요 없어 뺀다.
7. 출구 고르기: 걷는 길로 재서(횡단보도 한 번은 60m로 친다) 40m 넘게 나은 다른 출구가 있으면 그 출구로 바꾼다
   (직선으로는 가까워도 길 건너편인 출구를 피한다). 정류장 이름에 출구 번호가 적힌 곳은 바꾸지 않는다.
   가까운 출구가 위 검사에서 떨어지면, 검사를 통과하고 직선거리 + 100m 안에 걸어가는 출구를 쓴다.
   두 출구 중 하나가 60m 넘게 못하거나 더 많이 건너면 나은 쪽만 남긴다.
8. 갈 때와 올 때 같은 출구 (사용자 요청 12-27): 같은 역의 다른 정류장과 출구를 맞출 때 쓸 출구를 o 에 더 둔다.
   검사를 모두 통과하고, 두 정류장을 합쳐 횡단보도를 더 건너지 않고 SAME_M 넘게 더 걷지 않는 것만 (앱의 sameExit 와 같은 규칙).
9. WISH: 사용자가 출구를 정해 준 곳은 위 검사만 통과하면 더 짧은 출구가 있어도 그 출구만 쓴다 (o도 두지 않는다).
결과: maps["역키|지역+정류장 index"] = {m: 걷는 m, e: [[출구, 길, 횡단보도들]], o: 맞출 때만 쓰는 출구들(e와 같은 꼴), i: 길 가운데 정류장이면 1, t: 그쪽 역, b: 둘레 길}
길은 정류장을 0,0으로 한 m 단위 [동, 북, 동, 북, …].
"""
import csv, glob, heapq, json, math, os, re, sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_stop_exits import ROOT, load, named_exit, norm

EXIT_SNAP, STOP_SNAP, ALT_M, ALT_DIFF, XING_CHECK, MIN_M, ISLAND_M = 20, 15, 6, 40, 15, 50, 400
SAME_M = 150  # 갈 때와 올 때를 합쳐 이만큼까지는 더 걸어도 같은 출구로
# 논현역 ↔ 신사역 가운데 정류장 22016·22015는 왕복 모두 9번 출구 (사용자 결정 12-29). 8번과 거리·횡단보도 수가 거의 같다: 208m·310m, 저마다 1번
WISH = {('논현', 's5731'): '9', ('논현', 's5477'): '9'}
BAD_FLAGS = ('지하철네트워크', '교량', '터널', '육교')
KX, KY = 88200, 111000


def xy(lon, lat):
    return ((lon - 127) * KX, (lat - 37.5) * KY)


def wkt(s):
    return [xy(float(a), float(b)) for a, b in re.findall(r'(\d+\.\d+) (\d+\.\d+)', s)]


def seg_near(p, a, b):
    """점 p에서 선분 ab까지: (거리, 가장 가까운 점, 비율)"""
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = dx * dx + dy * dy
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / n)) if n else 0
    q = (a[0] + t * dx, a[1] + t * dy)
    return math.dist(p, q), q, t


def line_near(p, line):
    """(거리, 가까운 점, 그 점까지 선을 따라간 길이, 몇 번째 선분)"""
    best, run = (1e9,), 0
    for i in range(len(line) - 1):
        d, q, _ = seg_near(p, line[i], line[i + 1])
        if d < best[0]:
            best = (d, q, run + math.dist(line[i], q), i)
        run += math.dist(line[i], line[i + 1])
    return best


def length(line):
    return sum(math.dist(a, b) for a, b in zip(line, line[1:]))


def simplify(line, tol):
    if len(line) < 3:
        return line
    d, k = max((seg_near(line[i], line[0], line[-1])[0], i) for i in range(1, len(line) - 1))
    if d <= tol:
        return [line[0], line[-1]]
    return simplify(line[:k + 1], tol)[:-1] + simplify(line[k:], tol)


class Grid:
    def __init__(self, size=60):
        self.s, self.g = size, defaultdict(set)

    def add(self, line, v):
        for a, b in zip(line, line[1:] or line):
            n = int(math.dist(a, b) // (self.s / 2)) + 1
            for k in range(n + 1):
                self.g[int((a[0] + (b[0] - a[0]) * k / n) // self.s), int((a[1] + (b[1] - a[1]) * k / n) // self.s)].add(v)

    def near(self, p, r=1):
        cx, cy = int(p[0] // self.s), int(p[1] // self.s)
        return {v for i in range(-r, r + 1) for j in range(-r, r + 1) for v in self.g.get((cx + i, cy + j), ())}


def median_no(ars):
    """서울 정류장 번호 뒤 세 자리가 100보다 작으면 길 가운데 정류장이다. 걷는 길 자료로 따로 가린 것과 90% 넘게 맞는다.
    둘이 어긋나는 곳은 쓰지 않는다. 서울 번호가 아니면 None"""
    return int(ars[2:]) < 100 if re.fullmatch(r'(0[1-9]|1\d|2[0-5])\d{3}', ars or '') else None


class Net:
    def __init__(self, src):
        find = lambda k: next(f for f in glob.glob(os.path.join(src, '*')) if k in os.path.basename(f))
        read = lambda f: csv.DictReader(open(f, encoding='cp949'))
        cross = {r['링크 ID'] for r in read(find('대로변')) if r['링크 WKT']}
        same = {}
        self.line, self.ends, self.cross, self.adj, self.grid = {}, {}, set(), defaultdict(list), Grid()
        for r in read(find('도보')):
            if r['노드링크 유형'] != 'LINK' or r['링크 유형 코드'][:1] != '1' or any(r[f] == '1' for f in BAD_FLAGS):
                continue
            i, ln = r['링크 ID'], wkt(r['링크 WKT'])
            if len(ln) < 2:
                continue
            # 구 경계에서는 똑같은 자리에 노드가 둘이라 길이 끊겨 있다 (예: 논현역 앞 횡단보도). 좌표가 같으면 한 노드로 본다
            a, b = (same.setdefault((round(p[0], 1), round(p[1], 1)), n) for p, n in ((ln[0], r['시작노드 ID']), (ln[-1], r['종료노드 ID'])))
            self.line[i], self.ends[i] = ln, (a, b)
            self.adj[a].append(i); self.adj[b].append(i)
            self.grid.add(ln, i)
            if i in cross:
                self.cross.add(i)
        self.len = {i: length(ln) for i, ln in self.line.items()}
        from openpyxl import load_workbook
        from pyproj import Transformer
        tr = Transformer.from_crs(5186, 4326, always_xy=True)
        rows = list(load_workbook(find('시설'), read_only=True).worksheets[0].iter_rows(values_only=True))[1:]
        rows = [(float(r[7]), float(r[8])) for r in rows if r[7] and r[8]]
        self.tgis = Grid()
        for lon, lat in zip(*tr.transform(*zip(*rows))):
            p = xy(lon, lat); self.tgis.add([p], p)

    def snaps(self, p, limit, cross_ok):
        out = []
        for i in self.grid.near(p):
            if not cross_ok and i in self.cross:
                continue
            d, q, at, k = line_near(p, self.line[i])
            if d <= limit:
                out.append((d, i, q, at, k))
        return sorted(out)

    def route(self, a, b, limit):
        """붙인 점 a → b. (길이, 점들, 횡단보도 묶음들) 또는 None"""
        _, ia, qa, sa, ka = a
        _, ib, qb, sb, kb = b
        if ia == ib:
            ln = self.line[ia]
            mid = ln[ka + 1:kb + 1] if sa <= sb else ln[kb + 1:ka + 1][::-1]
            pts = [qa, *mid, qb]
            return abs(sa - sb), pts, [pts] if ia in self.cross else []
        D, B = {}, {}
        for n, d in zip(self.ends[ia], (sa, self.len[ia] - sa)):
            if d < D.get(n, 1e9):
                D[n], B[n] = d, None
        goal = {}
        for n, d in zip(self.ends[ib], (sb, self.len[ib] - sb)):
            goal[n] = min(goal.get(n, 1e9), d)
        h = [(d, n) for n, d in D.items()]; heapq.heapify(h)
        best, end, done = limit, None, set()
        while h:
            d, n = heapq.heappop(h)
            if n in done or d >= best:
                continue
            done.add(n)
            if n in goal and d + goal[n] < best:
                best, end = d + goal[n], n
            for i in self.adj[n]:
                m = self.ends[i][1] if self.ends[i][0] == n else self.ends[i][0]
                if d + self.len[i] < min(limit, D.get(m, 1e9)):
                    D[m], B[m] = d + self.len[i], (n, i); heapq.heappush(h, (D[m], m))
        if end is None:
            return None
        steps, n = [], end
        while B[n]:
            p, i = B[n]
            steps.append((i, self.line[i] if self.ends[i][0] == p else self.line[i][::-1])); n = p
        steps.reverse()
        la, lb = self.line[ia], self.line[ib]
        first = [qa, *(la[:ka + 1][::-1] if n == self.ends[ia][0] and (n != self.ends[ia][1] or sa <= self.len[ia] / 2) else la[ka + 1:])]
        last = [*(lb[:kb + 1] if end == self.ends[ib][0] and (end != self.ends[ib][1] or sb <= self.len[ib] / 2) else lb[kb + 1:][::-1]), qb]
        steps = [(ia, first), *steps, (ib, last)]
        pts, runs, on = [], [], False
        for i, ln in steps:
            pts += ln
            if i in self.cross and length(ln) > 2:
                if on:
                    runs[-1] += ln
                else:
                    runs.append(list(ln))
                on = True
            elif length(ln) > 2:
                on = False
        return best, pts, runs

    def verified(self, run):
        return any(line_near(p, run)[0] <= XING_CHECK for q in run for p in self.tgis.near(q))

    def island(self, i):
        """횡단보도를 건너지 않고는 나갈 수 없는 작은 자리(중앙차로 정류장 등)인가"""
        if i in self.cross:
            near = [j for n in self.ends[i] for j in self.adj[n] if j not in self.cross]
            return bool(near) and all(self.island(j) for j in near) or not near
        seen, todo, total = {i}, [i], 0
        while todo:
            j = todo.pop(); total += self.len[j]
            if total > ISLAND_M:
                return False
            for n in self.ends[j]:
                for k in self.adj[n]:
                    if k not in seen and k not in self.cross:
                        seen.add(k); todo.append(k)
        return True


def bearing(a, b):
    return math.degrees(math.atan2(b[0] - a[0], b[1] - a[1]))


def turn(a, b):
    return abs((a - b + 180) % 360 - 180)


def toward(st, a, b, pts, centers):
    """걷는 쪽에 있는 다른 역 이름: 처음 걷는 쪽과 정류장 쪽이 모두 25도 안일 때만"""
    run, p = 0, pts[-1]
    for q, r in zip(pts, pts[1:]):
        run += math.dist(q, r)
        if run >= 60:
            p = r; break
    best = None
    for k, c in centers.items():
        d = math.dist(a, c)
        if k == st or not 300 < d < 1500:
            continue
        w = bearing(a, c)
        if turn(w, bearing(a, b)) <= 25 and turn(w, bearing(a, p)) <= 25 and (not best or d < best[0]):
            best = (d, k)
    return best[1] if best else None


def flat(line, o, tol=2):
    return [round(v) for p in simplify(line, tol) for v in (p[0] - o[0], p[1] - o[1])]



def same_exits(cand, chosen, fixed):
    """한 역의 정류장마다, 다른 정류장과 같은 출구를 쓰려고 더 둘 출구 번호. cand: 정류장 -> {출구: (걷는 m, 횡단보도 수)},
    chosen: 정류장 -> 지금 고른 출구들, fixed: 약도 없이 번호만 있는 정류장의 출구 번호들"""
    best = {s: min((cand[s][n] for n in ns), key=lambda c: (c[1], c[0])) for s, ns in chosen.items()}
    extra = lambda s, n: (cand[s][n][1] - best[s][1], cand[s][n][0] - best[s][0])
    fits = lambda x, m: x <= 0 and m <= SAME_M
    more = {s: {n for n in fixed if n in cand[s] and fits(*extra(s, n))} for s in cand}
    for a in cand:
        for b in cand:
            if a >= b:
                continue
            ok = [(x, m, n) for n in cand[a].keys() & cand[b].keys() for x, m in [map(sum, zip(extra(a, n), extra(b, n)))] if fits(x, m)]
            if ok:
                n = min(ok)[2]
                more[a].add(n); more[b].add(n)
    return {s: sorted(ns - set(chosen[s])) for s, ns in more.items()}


def main():
    net = Net(sys.argv[1])
    osm = load('tools/source/subway-entrances-osm.json')['e']
    linked = load('data/bus/station-stops.json')
    # more: 앱이 견주어 볼 때만 쓰는 정류장 (tools/add_exit_stops.py)
    stations = {k: [v[0], v[1], v[2] + [x[:3] for x in linked.get('more', {}).get(k, [])], *v[3:]] for k, v in linked['stations'].items()}
    exits = load('data/bus/stop-exits.json')['stations']
    stops = {r: load(f'data/bus/{f}.json')['stops'] for r, f in (('s', 'seoul'), ('i', 'incheon'), ('g', 'gyeonggi'))}
    centers = {norm(k): xy(v[1] / 1e5, v[0] / 1e5) for k, v in stations.items()}
    where = defaultdict(list)
    for lon, lat, no in osm:
        p = xy(lon, lat)
        st = min(centers, key=lambda k: math.dist(p, centers[k]))
        where[st, no].append(p)
    listed, work = defaultdict(set), set()
    for k, v in load('data/exits.json').items():
        if k == '_work':
            work = {(norm(q.split('|')[1]), n) for q, ns in v.items() for n in ns}
        else:
            listed[norm(k.split('|')[1])] |= {e[0] for e in v}
    cost = lambda g: g[1][0] + 60 * len(g[1][2])
    verified = defaultdict(dict)
    out, why, swapped, single, rescued = {}, Counter(), 0, 0, 0
    for key, v in exits.items():
        for sid, (no, _, *no2) in v.items():
            s = stops[sid[0]][int(sid[1:])]
            o = xy(s[2] / 1e5, s[1] / 1e5)

            def one(n):
                cand = where.get((norm(key), n))
                if not cand:
                    return '출구 위치 없음'
                a = min(cand, key=lambda p: math.dist(p, o))
                A, T = net.snaps(a, EXIT_SNAP, False), net.snaps(o, STOP_SNAP, True)
                if not A or not T:
                    return '둘레에 걷는 길 없음'
                lim = 2 * math.dist(a, o) + 100
                r = net.route(A[0], T[0], lim)
                if not r:
                    return '길이 이어지지 않음'
                for x in [x for x in A[1:] if x[0] <= A[0][0] + ALT_M]:
                    q = net.route(x, T[0], lim + 100)
                    if not q or abs(q[0] - r[0]) > ALT_DIFF:
                        return '길 건너편과 헷갈림'
                for x in [x for x in T[1:] if x[0] <= T[0][0] + ALT_M]:
                    q = net.route(A[0], x, lim + 100)
                    if not q or abs(q[0] - r[0]) > ALT_DIFF:
                        return '길 건너편과 헷갈림'
                if not all(net.verified(x) for x in r[2]):
                    return '횡단보도 자료가 서로 다름'
                return a, r, T[0][1]
            nos = [no, *no2]
            got = [one(n) for n in nos]
            bad = next((g for g in got if isinstance(g, str)), None)
            if bad and not named_exit(s[0], norm(key)):
                # 자료로 확인되는 다른 출구가 있고, 그 길이 못 쓰는 출구까지의 직선거리 + 100m 안이면 그 출구로 (돌아가는 길은 쓰지 않는다)
                ok = {n: g for n in listed[norm(key)] | set(nos) if (norm(key), n) not in work for g in [one(n)] if not isinstance(g, str)}
                n = min(ok, key=lambda n: cost(ok[n]), default=None)
                far = min((math.dist(p, o) for q in nos for p in where.get((norm(key), q), ())), default=0) + 100
                if n and ok[n][1][0] <= far:
                    nos, got, bad = [n], [ok[n]], None; rescued += 1
            if bad:
                why[bad] += 1; continue
            if not named_exit(s[0], norm(key)):
                others = {n: one(n) for n in listed[norm(key)] - set(nos) if (norm(key), n) not in work}
                others = {n: g for n, g in others.items() if not isinstance(g, str)}
                n = min(others, key=lambda n: cost(others[n]), default=None)
                if n and cost(others[n]) < min(map(cost, got)) - 40:
                    nos, got = [n], [others[n]]; swapped += 1
            if len(nos) == 2:
                w = min(range(2), key=lambda k: cost(got[k]))
                if cost(got[1 - w]) > cost(got[w]) + 60 or len(got[0][1][2]) != len(got[1][1][2]):
                    nos, got = [nos[w]], [got[w]]; single += 1
            wish = WISH.get((key, sid))
            if wish:
                g = one(wish)
                if isinstance(g, str):
                    raise SystemExit(f'정해 준 출구를 쓸 수 없음: {key} {sid} {wish}번 {g}')
                nos, got = [wish], [g]
            m = max(g[1][0] for g in got)
            if m < MIN_M and not any(g[1][2] for g in got):
                why['가까워서 필요 없음'] += 1; continue
            rec = {'m': round(m / 10) * 10}
            line = lambda n, g: [n, flat([g[0], *g[1][1]], o), [flat(x, o) for x in g[1][2]]]
            rec['e'] = [line(n, g) for n, g in zip(nos, got)]
            mid, by_no = net.island(got[0][2]) and all(g[1][2] for g in got), median_no(s[3])
            if by_no and not all(g[1][2] for g in got):
                why['번호는 길 가운데인데 건너지 않음'] += 1; continue
            if mid and by_no is not False:
                rec['i'] = 1
            ways = {toward(norm(key), g[0], o, g[1][1], centers) for g in got}
            if len(ways) == 1 and None not in ways:
                rec['t'] = ways.pop()
            near = {i for g in got for p in g[1][1] for i in net.grid.near(p) if line_near(p, net.line[i])[0] < 30 and i not in net.cross}
            rec['b'] = [flat(net.line[i], o, 4) for i in sorted(near)]
            out[f'{key}|{sid}'] = rec
            every = dict(zip(nos, got))
            if not named_exit(s[0], norm(key)):
                every.update((n, g) for n, g in others.items() if g[1][2] or 'i' not in rec)
            verified[key][sid] = {n: (g[1][0], len(g[1][2]), line(n, g)) for n, g in every.items()}
            why['약도'] += 1
    for key, cand in verified.items():
        fixed = {n for sid, (no, _, *no2) in exits[key].items() if sid not in cand for n in (no, *no2)}
        for sid, ns in same_exits(cand, {sid: [e[0] for e in out[f'{key}|{sid}']['e']] for sid in cand}, fixed).items():
            if ns and (key, sid) not in WISH:
                out[f'{key}|{sid}']['o'] = [cand[sid][n][2] for n in ns]
    note = ('출구→정류장 약도. tools/build_exit_maps.py. 서울특별시 열린데이터광장 OA-21208·OA-21209·OA-23081, '
            'exits (c) OpenStreetMap contributors, ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/')
    with open(os.path.join(ROOT, 'data/bus/exit-maps.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': note, 'maps': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(dict(why.most_common()), '역', len({k.split('|')[0] for k in out}), '횡단보도 건넘', sum(any(e[2] for e in r['e']) for r in out.values()),
          '길 가운데', sum('i' in r for r in out.values()), '방향 역', sum('t' in r for r in out.values()), '출구 바꿈', swapped, '두 출구 중 하나만', single, '확인되는 다른 출구로', rescued, '맞출 때 쓸 출구', sum(len(r.get('o', ())) for r in out.values()))


if __name__ == '__main__':
    main()

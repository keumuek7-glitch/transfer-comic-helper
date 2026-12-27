#!/usr/bin/env python3
"""내린 정류장과 목적지(정류장 이름에 든 병원·학교·관공서 등)의 위치 관계 → data/bus/stop-spots.json

사용: python3 tools/build_stop_spots.py <자료 폴더> <OSM 결과.json>
OSM 결과는 tools/fetch_stop_spots.js 를 브라우저에서 돌려 받는다 (© OpenStreetMap contributors, ODbL).
  {match: {정류장: [[정류장 이름에 든 말, OSM id]…]}, geo: {OSM id: [종류, 바깥선 또는 점 [위도, 경도, …]]}}
자료 폴더는 build_exit_maps.py 와 같다 (서울의 걷는 길과 횡단보도).

규칙 (추측 금지)
1. 정류장 이름에 든 말과 OSM 이름이 같을 때만 쓴다. 같은 이름이 120m 넘게 떨어져 둘 이상이면 뺀다 (fetch_stop_spots.js).
2. 정류장에서 그 자리의 바깥선까지 300m, 점으로만 있으면 250m 안이어야 한다.
3. 정류장에서 첫 목적지까지 걷는 길(w)은 서울의 걷는 길 자료로 잰다. 끝은 걷는 길이 바깥선 안으로 들어가는 자리이고(e=1, 안쪽으로 15m 넘게 이어지는 길만),
   그런 자리가 없으면 바깥선에서 12m 안까지 온 길의 끝이다. 정문인지, 건물의 문이 어디인지는 자료로 모른다.
   건너는 횡단보도가 모두 시설 자료와 맞고, 정류장을 옆 길에 붙여도 거리가 비슷하고, 4의 위치 관계와도 맞아야 한다.
4. 길 어느 쪽인지(r)는 정류장 배치(stop-places.json)로 찻길 방향과 폭이 확인된 곳만 적는다.
   m = 길 가운데 정류장(횡단보도로만 나간다), a = 목적지가 온통 찻길 건너편, f = 온통 정류장 쪽이고 60m 안, s = 온통 정류장 쪽.
   목적지가 정류장 앞뒤 80m 밖이거나(길이 굽을 수 있다) 찻길 양쪽에 걸치면 적지 않는다.
   배치가 없는 곳은 걷는 길로 본다: 목적지 바깥선에서 12m 안 인도까지 가는 가장 짧은 길이
   확인된 횡단보도를 건너면 x, 횡단보도 없이 바로 이어지고 40m 안이면 f. 같은 방법을 배치가 있는 곳에 대 보아 맞는지 센다.
   길 가운데 정류장은 배치가 없어도 승강장이 횡단보도로만 이어지면 m 이다.
결과: spots = [[종류, 바깥선 [위도, 경도, …] (1e5 배)]…], stops["지역+index"] = {p: [[이름, spot 번호]…], w: [걷는 길, 횡단보도들], e: 안으로 들어감, x: 횡단보도} (정류장 0,0, [동, 북] m)
"""
import json, math, os, sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_exit_maps import ALT_DIFF, ALT_M, STOP_SNAP, Net, flat, line_near, median_no, seg_near, simplify, xy
from build_stop_exits import ROOT, load

AREA_M, POINT_M = 300, 250


def inside(p, ring):
    hit = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            hit = not hit
    return hit


def walk_side(o, d, q, net):
    if d < 3:
        return None
    a, b = net.snaps(o, 15, False), net.snaps(q, 12, False)
    got = [r for x in a[:1] for y in b[:3] for r in [net.route(x, y, 2.5 * d + 120)] if r]
    if not got:
        return None
    m, _, runs = min(got, key=lambda r: r[0])
    if runs:
        return 'x' if all(net.verified(r) for r in runs) else None
    return 'f' if d <= 40 and m <= 1.5 * d + 30 else None


def cut(a, b, c, d):
    """선분 ab 와 cd 가 만나는 점의 ab 위 비율"""
    r, s = (b[0] - a[0], b[1] - a[1]), (d[0] - c[0], d[1] - c[1])
    n = r[0] * s[1] - r[1] * s[0]
    if not n:
        return None
    t, u = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / n, ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / n
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


def gates(net, o, ring):
    """걷는 길이 바깥선을 지나 안으로 들어가는 자리들 (route 에 넣는 꼴)"""
    out, edges = [], list(zip(ring, ring[1:] + ring[:1]))
    for i in net.grid.near(o, 7):
        if i in net.cross:
            continue
        run, ln = 0, net.line[i]
        for k, (a, b) in enumerate(zip(ln, ln[1:])):
            for t in {t for c, d in edges for t in [cut(a, b, c, d)] if t is not None}:
                out.append((0, i, (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), run + math.dist(a, b) * t, k))
            run += math.dist(a, b)
    return out


def leads_in(net, goal, ring, deep=15, far=90):
    """그 자리에서 안쪽으로 걸어 바깥선에서 15m 넘게 들어갈 수 있는가. 길가 인도가 바깥선에 스친 것은 문이 아니다"""
    _, i, p, at, _ = goal
    edge = ring + ring[:1]
    todo, seen = [(i, 0, at, -1), (i, 0, at, 1)], set()
    while todo:
        i, run, at, way = todo.pop()
        ln, total = net.line[i], net.len[i]
        while run <= far and 0 <= at + 3 * way <= total:
            at += 3 * way; run += 3
            left, k = at, 0
            while k < len(ln) - 2 and left > math.dist(ln[k], ln[k + 1]):
                left -= math.dist(ln[k], ln[k + 1]); k += 1
            t = left / (math.dist(ln[k], ln[k + 1]) or 1)
            q = (ln[k][0] + (ln[k + 1][0] - ln[k][0]) * t, ln[k][1] + (ln[k + 1][1] - ln[k][1]) * t)
            if not inside(q, ring):
                break
            if line_near(q, edge)[0] >= deep:
                return True
        else:
            n = net.ends[i][way > 0]
            if run <= far and n not in seen:
                seen.add(n)
                todo += [(j, run, 0 if net.ends[j][0] == n else net.len[j], 1 if net.ends[j][0] == n else -1) for j in net.adj[n] if j != i and j not in net.cross]
    return False


def way_in(net, o, d, q, ring, side):
    """정류장 → 목적지 걷는 길: (길, 안으로 들어가는가) 또는 못 쓰는 까닭"""
    if d < 3:
        return '정류장이 목적지 안'
    stop = net.snaps(o, STOP_SNAP, True)
    if not stop:
        return '둘레에 걷는 길 없음'
    ends = [g for g in gates(net, o, ring) if leads_in(net, g, ring)] if len(ring) > 2 else []
    lim, best = 2 * d + 150, None
    for enter, goals in ((1, ends), (0, net.snaps(q, 12 if len(ring) > 2 else 20, False)[:3])):
        got = [(r, g) for g in goals for r in [net.route(stop[0], g, lim)] if r]
        if got:
            best = (*min(got, key=lambda x: x[0][0] + 60 * len(x[0][2])), enter); break
    if not best:
        return '길이 이어지지 않음'
    r, goal, enter = best
    for x in [x for x in stop[1:] if x[0] <= stop[0][0] + ALT_M]:
        alt = net.route(x, goal, lim + 100)
        if not alt or abs(alt[0] - r[0]) > ALT_DIFF:
            return '길 건너편과 헷갈림'
    if not r[2] and r[0] > 2 * d + 60:  # 건너지도 않는데 멀리 돌면 못 믿는다
        return '돌아가는 길'
    if not all(net.verified(x) for x in r[2]):
        return '횡단보도 자료가 서로 다름'
    if side in ('m', 'a', 'x') and not r[2] or side in ('f', 's') and r[2]:
        return '위치 관계와 어긋남'
    return r, enter


def side_of(place, by_no, o, d, q, ring, net, deck):
    if place and 'r' in place or by_no and any(n[1] in deck for n in net.snaps(o, 15, True)):
        # 목적지가 승강장과 같은 자리(광장 등)이면 말하지 않는다
        return 'm' if d > 5 else None
    if not place or by_no:
        return None if by_no or not net else walk_side(o, d, q, net)
    t = math.radians(place['h'])
    loc = lambda p: ((p[0] - o[0]) * math.sin(t) + (p[1] - o[1]) * math.cos(t), -(p[0] - o[0]) * math.cos(t) + (p[1] - o[1]) * math.sin(t))
    if abs(loc(q)[0]) > 80:
        return None
    # 바깥선 가운데 정류장 앞뒤 80m 안에 드는 부분만 본다 (멀리는 길이 굽을 수 있다)
    pts = [loc((a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20)) for a, b in zip(ring, ring[1:] + ring[:1]) for k in range(20)]
    lat = [p[1] for p in pts if abs(p[0]) <= 80]
    if min(lat) > place['l'] - 4:
        return 'a'
    if max(lat) < 4:
        return 'f' if d <= 60 else 's'
    return None


def main():
    net = Net(sys.argv[1])
    places = load('data/bus/stop-places.json')['stops']
    osm = json.load(open(sys.argv[2], encoding='utf-8'))
    stops = {r: load(f'data/bus/{f}.json')['stops'] for r, f in (('s', 'seoul'), ('i', 'incheon'), ('g', 'gyeonggi'))}
    shape, full = {}, {}
    for k, (kind, pts) in osm['geo'].items():
        ring = [xy(pts[i + 1], pts[i]) for i in range(0, len(pts), 2)]
        if len(ring) > 3:
            if ring[0] == ring[-1]:
                ring = ring[:-1]
            full[k] = ring
            half = max(range(len(ring)), key=lambda i: math.dist(ring[0], ring[i]))
            for tol in (3, 6, 10, 16):
                small = simplify(ring[:half + 1], tol)[:-1] + simplify(ring[half:] + ring[:1], tol)[:-1]
                if len(small) <= 24:
                    break
            ring = small if len(small) > 2 else ring
        shape[k] = kind, ring
    # 길 가운데 승강장도 횡단보도로 적힌 곳이 많다: 정류장이 바로 위에 있는 것은 횡단보도로 그리지 않는다
    deck = set()
    for s in stops['s']:
        p = xy(s[2] / 1e5, s[1] / 1e5)
        if median_no(s[3]):
            deck |= set([n[1] for n in net.snaps(p, 15, True) if net.island(n[1])][:1])
    spots, no, out, why, check = [], {}, {}, Counter(), Counter()
    for sid, got in osm['match'].items():
        s = stops[sid[0]][int(sid[1:])]
        o = xy(s[2] / 1e5, s[1] / 1e5)
        keep, keep_id, ends, rings = [], [], [], []
        for name, k in got:
            if name.endswith(('환승센터', '정류장', '정류소')):  # 정류장 자신이다
                why['정류장 자신'] += 1; continue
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
            keep.append([name, no[k]]); keep_id.append(k); ends.append(q); rings.append((d, q, ring))
        if not keep:
            continue
        rec = {'p': keep}
        side = side_of(places.get(sid), sid[0] == 's' and median_no(s[3]), o, *rings[0], net if sid[0] == 's' else None, deck)
        if side:
            rec['r'] = side
        why['위치 관계 ' + (side or '모름')] += 1
        if sid in places and side in ('a', 'f'):
            other = walk_side(o, *rings[0][:2], net)
            check[side, other] += 1
            if (side, other) in (('a', 'f'), ('f', 'x')):  # 두 방법이 어긋나면 적지 않는다
                del rec['r']
        got = way_in(net, o, *rings[0][:2], full.get(keep_id[0], rings[0][2]), rec.get('r')) if sid[0] == 's' else '서울 밖'
        if isinstance(got, str):
            why['길 없음: ' + got] += 1
            xing = []
            for i in net.grid.near(o, 4):
                ln = net.line[i]
                d = min(min(seg_near(p, o, q)[0] for p in (ln[0], ln[-1], ln[len(ln) // 2])) for q in ends[:1])
                if i in net.cross and i not in deck and d < 70 and net.len[i] > 6 and net.verified(ln):
                    xing.append((d, i))
            if xing:
                rec['x'] = [flat(net.line[i], o, 8) for _, i in sorted(xing)[:6]]
        else:
            (_, pts, runs), enter = got
            rec['w'] = [flat([o, *pts], o), [flat(x, o) for x in runs]]
            if enter:
                rec['e'] = 1
            why['걷는 길 (들어가는 자리까지)' if enter else '걷는 길 (바깥선 앞까지)'] += 1
        out[sid] = rec; why[f'{sid[0]} 약도'] += 1
    note = ('내린 정류장과 목적지 위치. tools/build_stop_spots.py. Places (c) OpenStreetMap contributors, ODbL 1.0 '
            'https://opendatacommons.org/licenses/odbl/1-0/ · 길: 서울특별시 열린데이터광장 OA-21208·OA-21209·OA-23081')
    with open(os.path.join(ROOT, 'data/bus/stop-spots.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': note, 'spots': spots, 'stops': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(dict(why.most_common()), '자리', len(spots), '\n두 방법 비교 (배치, 걷는 길):', dict(check))


if __name__ == '__main__':
    main()

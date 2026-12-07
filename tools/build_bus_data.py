"""버스 공공데이터(서울·인천) -> 앱 내장용 압축 JSON.

사용: python tools/build_bus_data.py <원본폴더> <출력폴더>
원본폴더에 필요한 파일(이름 그대로):
  서울시버스노선별정류소정보(20261102).xlsx   (서울 열린데이터광장 OA-1095)
  인천광역시_버스노선별 정류장 현황_20260630.csv (공공데이터포털 15048265)
  국토교통부_전국 버스정류장 위치정보_20261109.csv (공공데이터포털 15067528, 인천 좌표 보완용)

출력 JSON 형식(한 지역당 한 파일):
  {"region","source","date",
   "stops":  [[이름, 위도*1e5(정수), 경도*1e5(정수), 정류소번호(ARS), 정류소ID], ...],
   "routes": [[노선이름, [정류장 index 순서...], 회차 index(없으면 -1), (경기만) 노선유형코드], ...]}
정류소ID는 서울·인천·경기가 같은 체계라, 앱에서 같은 ID 정류장을 하나로 합친다.
경기 원본(GBIS 기반정보, 공공데이터포털 인증키로 받은 주소): route…V2.txt, routestation…V2.txt, station…V2.txt
좌표가 없는 정류장은 위도·경도 0.
"""
import csv, json, sys, os, collections
import openpyxl

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

def coord(v):
    try:
        return round(float(v) * 1e5)
    except (TypeError, ValueError):
        return 0

def save(name, region, source, date, stops, routes):
    data = {"region": region, "source": source, "date": date,
            "stops": stops, "routes": routes}
    p = os.path.join(OUT, name)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(p, os.path.getsize(p), "bytes,", len(stops), "stops,", len(routes), "routes")

# ---------- 서울 ----------
wb = openpyxl.load_workbook(os.path.join(SRC, "서울시버스노선별정류소정보(20261102).xlsx"), read_only=True)
rows = list(wb.active.iter_rows(values_only=True))[1:]
stop_idx, stops = {}, []
by_route = collections.defaultdict(list)
names = {}
for rid, rname, seq, node, ars, sname, x, y in rows:
    node = str(node)
    if node not in stop_idx:
        stop_idx[node] = len(stops)
        stops.append([str(sname), coord(y), coord(x), str(ars or ""), node])
    by_route[str(rid)].append((int(seq), stop_idx[node]))
    names[str(rid)] = str(rname)
routes = [[names[r], [i for _, i in sorted(v)], -1] for r, v in by_route.items()]
routes.sort(key=lambda r: r[0])
save("seoul.json", "서울", "서울 열린데이터광장 OA-1095 서울시버스노선별정류소정보(20261102)", "2026-11-02", stops, routes)

# ---------- 인천 ----------
mol = {}
with open(os.path.join(SRC, "국토교통부_전국 버스정류장 위치정보_20261109.csv"), encoding="cp949") as f:
    for r in csv.reader(f):
        if len(r) > 8 and r[8] == "인천BIS":
            mol[r[5]] = r  # 모바일단축번호 = 인천 정류소번호
with open(os.path.join(SRC, "인천광역시_버스노선별 정류장 현황_20260630.csv"), encoding="utf-8-sig") as f:
    inc = list(csv.DictReader(f))
stop_idx, stops = {}, []
by_route = collections.defaultdict(list)
names, nocoord, virtual = {}, set(), 0
for r in inc:
    if "(가상)" in r["정류소명"]:
        virtual += 1
        continue  # 실제 정류장이 아닌 가상 지점은 뺀다
    sid = r["정류소아이디"]
    if sid not in stop_idx:
        m = mol.get(r["정류소번호"])
        if not m:
            nocoord.add(sid)
        stop_idx[sid] = len(stops)
        stops.append([r["정류소명"], coord(m[2]) if m else 0, coord(m[3]) if m else 0, r["정류소번호"], sid])
    by_route[r["노선아이디"]].append((int(r["순번"]), stop_idx[sid], r["상_하행"]))
    names[r["노선아이디"]] = r["노선번호"]
routes = []
for rid, v in by_route.items():
    v.sort()
    seq = [i for _, i, _ in v]
    turn = next((k for k, (_, _, d) in enumerate(v) if d == "하행"), -1)
    routes.append([names[rid], seq, turn])
routes.sort(key=lambda r: r[0])
save("incheon.json", "인천", "공공데이터포털 15048265 인천광역시_버스노선별 정류장 현황_20260630 + 국토교통부 전국 버스정류장 위치정보_20261109(좌표)", "2026-06-30", stops, routes)
print("인천 좌표 없는 정류장:", len(nocoord), "/ 가상 지점 제외 행:", virtual)

# ---------- 경기 ----------
import glob
def recs(f):
    t = open(f, encoding="utf-8").read().split("^")
    h = t[0].split("|")
    return [dict(zip(h, r.split("|"))) for r in t[1:] if r and not r.startswith(h[0] + "|")]
rf = sorted(glob.glob(os.path.join(SRC, "route*V2.txt")))
rf = [f for f in rf if "routestation" not in f and "routeline" not in f]
if rf:
    ver = os.path.basename(rf[-1])[5:13]
    R = {r["routeId"]: r for r in recs(rf[-1])}
    ST = {r["stationId"]: r for r in recs(os.path.join(SRC, f"station{ver}V2.txt"))}
    RS = recs(os.path.join(SRC, f"routestation{ver}V2.txt"))
    stop_idx, stops = {}, []
    by_route = collections.defaultdict(list)
    skipped = set()
    for r in RS:
        rid = r["routeId"]
        info = R.get(rid)
        if not info or "(예약)" in info["routeName"]:
            skipped.add(rid); continue  # 예약제 노선은 아무나 탈 수 없어 뺀다
        sid = r["stationId"]
        if sid not in stop_idx:
            st = ST.get(sid, {})
            stop_idx[sid] = len(stops)
            stops.append([r["stationName"], coord(r["y"] or st.get("y")), coord(r["x"] or st.get("x")), st.get("mobileNo", ""), sid])
        by_route[rid].append((int(r["staOrder"]), stop_idx[sid], r["upDown"]))
    routes = []
    for rid, v in by_route.items():
        v.sort()
        turn = next((k for k, (_, _, d) in enumerate(v) if d == "하행"), -1)
        routes.append([R[rid]["routeName"], [i for _, i, _ in v], turn, R[rid]["routeTypeCd"]])
    routes.sort(key=lambda r: r[0])
    save("gyeonggi.json", "경기", f"공공데이터포털 경기도_기반정보(GBIS) {ver}", f"{ver[:4]}-{ver[4:6]}-{ver[6:]}", stops, routes)
    print("경기 예약제 등 제외 노선:", len(skipped))

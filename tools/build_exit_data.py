"""국가철도공단 '출구별 주요장소' CSV(CP949)들을 앱용 data/exits.json으로 만든다.

사용: python3 -I tools/build_exit_data.py 출력.json 파일1.csv 파일2.csv ...
출처: 공공데이터포털 국가철도공단_서울교통공사·코레일지하철·인천1호선·수도권9호선
      출구별 주요장소 (2026-06-30 기준, 이용허락범위 제한 없음)
형식: { "노선id|역이름": [["출구", "시설", "시설", ...], ...], ...,
       "_work": { "노선id|역이름": ["공사 중 표시가 있던 출구", ...] } }
"""
import csv, json, re, sys

LINE = {'1호선': 'L1', '2호선': 'L2', '3호선': 'L3', '4호선': 'L4', '5호선': 'L5', '6호선': 'L6',
        '7호선': 'L7', '8호선': 'L8', '9호선': 'L9', '수인분당': 'SU', '경춘': 'GC', '경의중앙': 'GJ',
        '경강': 'GG', '서해': 'SH', '인천1호선': 'IC1'}
# 파일과 앱의 역 이름이 다른 것
RENAME = {'총신대입구': '이수'}


def norm(s):
    s = re.sub(r'\(.*?\)', '', s).strip()
    s = re.sub(r'역$', '', s)
    return RENAME.get(s, s)


def exit_key(e):
    m = re.match(r'(\d+)(?:-(\d+))?', e)
    return (int(m.group(1)), int(m.group(2) or 0), e) if m else (999, 0, e)


def main(out, files):
    data = {}
    work = {}
    for f in files:
        with open(f, encoding='cp949', errors='replace', newline='') as fh:
            rows = list(csv.reader(fh))
        for r in rows[1:]:
            if len(r) < 5:
                continue
            line = LINE.get(r[1].strip())
            if not line:
                continue
            ex = r[3].strip().replace('번', '')
            place = re.sub(r'\s+', ' ', r[4]).strip()
            k = f'{line}|{norm(r[2])}'
            # '**** 공사중 ****', '신규 출구 설치 공사중' 은 시설이 아니라 출구 상태 표시
            if '공사중' in place:
                work.setdefault(k, set()).add(ex)
                place = re.sub(r'\*+\s*공사중\s*\*+', '', place).strip()
                if '출구' in place and '공사중' in place:
                    place = ''
            if not ex or not place:
                continue
            lst = data.setdefault(k, {}).setdefault(ex, [])
            if place not in lst:
                lst.append(place)
    res = {k: [[e, *v[e]] for e in sorted(v, key=exit_key)] for k, v in sorted(data.items())}
    res['_work'] = {k: sorted(v, key=exit_key) for k, v in sorted(work.items())}
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump(res, fh, ensure_ascii=False, separators=(',', ':'))
    print(len(res), 'station-lines', sum(len(v) for v in res.values()), 'exits')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])

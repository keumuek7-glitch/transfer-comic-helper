# 공식 자료(서울 열린데이터광장 OA-15442)에서 역번호·로마자·일본어·중국어 표기를 뽑아 station-codes.js 를 만든다.
# 실행: python3 tools/build_station_codes.py
import csv, json, os, re

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'data', 'i18n', 'seoul_stations_OA-15442.csv')
LINE_ID = {
    '01호선': 'L1', '02호선': 'L2', '03호선': 'L3', '04호선': 'L4', '05호선': 'L5', '06호선': 'L6',
    '07호선': 'L7', '08호선': 'L8', '09호선': 'L9', '신분당선': 'SB', '수인분당선': 'SU', '경의선': 'GJ',
    '공항철도': 'AR', '경춘선': 'GC', '경강선': 'GG', '서해선': 'SH', '우이신설경전철': 'UI', '신림선': 'SL',
    'GTX-A': 'GA', '인천선': 'IC1', '인천2호선': 'IC2', '용인경전철': 'EV', '의정부경전철': 'UJ', '김포도시철도': 'GP',
}


def norm(name):
    return re.sub(r'역$', '', re.sub(r'\(.*?\)', '', name).strip())


# 일본어·중국어 역명은 괄호 안 부역명을 뺀다
def norm_cjk(name):
    return re.sub(r'[(（].*?[)）]', '', name).strip()


out = {}
with open(SRC, encoding='utf-8-sig') as f:
    for r in csv.DictReader(f):
        line = LINE_ID.get(r['LINE_NUM'])
        if line and r['FR_CODE'] and r['STATION_NM_ENG']:
            out[f"{line}|{norm(r['STATION_NM'])}"] = [r['FR_CODE'].strip(), r['STATION_NM_ENG'].strip().replace('`', "'"),
                                                 norm_cjk(r['STATION_NM_JPN']), norm_cjk(r['STATION_NM_CHN'])]
with open(os.path.join(ROOT, 'station-codes.js'), 'w', encoding='utf-8') as f:
    f.write('// 자동 생성(tools/build_station_codes.py). 역번호·로마자·일본어·중국어 역명: 서울 열린데이터광장 OA-15442\n')
    f.write('const STATION_CODES = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(out))

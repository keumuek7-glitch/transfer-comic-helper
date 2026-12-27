# 환승 만화 도우미

자녀가 출발역·도착역만 넣으면 어르신용 왕복 지하철 환승 안내 만화(세로 한 장 이미지)를 만들어 카톡·문자로 보낼 수 있는 무료 웹앱입니다. 빌드 없는 정적 사이트입니다.

## 다국어와 역번호

- 화면 위에서 **화면 언어**와 **받는 사람 언어(만화·문자)** 를 따로 고를 수 있습니다: 한국어·日本語·English·中文. 음성 안내는 없습니다.
- 외국어에서는 역명 앞에 노선색 동그라미 역번호를, 옆이나 아래에 그 나라말 표기를 함께 씁니다(영어는 로마자, 일본어·중국어는 공식 역명). 역 이름은 로마자(예: Jamsil)·일본어(チャムシル·한자 外大前)·중국어(蚕室)로도 검색됩니다. 일본어 한자 역명은 `station-kanji.js`(생성 `python3 tools/build_station_kanji.py`, 일본어판 위키백과 CC BY-SA 4.0).
- 버스 정류장과 출구 주변 시설 이름은 공식 외국어 표기가 없어 한글 그대로 둡니다.
- 번역(`messages.js`)은 원어민 확인 전입니다.
- 역번호·로마자: `station-codes.js` (원본 `data/i18n/`, 생성 `python3 tools/build_station_codes.py`, 서울 열린데이터광장 OA-15442)
- 버스로 갈아탈 때의 출구 번호: `data/bus/stop-exits.json` (생성 `python3 tools/build_stop_exits.py`). 출구 위치는 © OpenStreetMap contributors, 이 파일과 `tools/source/subway-entrances-osm.json`은 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 서울과 바로 옆 지역 위주이고, 확실하지 않은 정류장은 번호 없이 예전 문장이 나옵니다.
- 출구에서 정류장까지 약도: `data/bus/exit-maps.json` (생성 `python3 tools/build_exit_maps.py <자료 폴더>`). 걷는 길·횡단보도는 서울 열린데이터광장 [OA-21208](https://data.seoul.go.kr/dataList/OA-21208/S/1/datasetView.do)·OA-21209·OA-23081(2026-12-27 받음), 출구 위치는 © OpenStreetMap contributors([ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)). 자료끼리 맞지 않는 곳은 약도 없이 글 안내만 나옵니다(기준은 파일 맨 위). 현장 확인은 하지 않았습니다.

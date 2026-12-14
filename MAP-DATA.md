# 대전 모의주행 지도 데이터

2026-12-14에 구성한 용운동 행정복지센터 인근에서 충남대학교 중앙도서관 인근까지의 고정 예시다. 경로의 출발점과 도착점은 공개 장소 근처의 도로에 맞춘 좌표다. 개인 위치 기록을 포함하지 않는다.

## 원본과 이용 조건

- [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [지도 오류 수정](https://www.openstreetmap.org/fixthemap)
- [OpenFreeMap](https://openfreemap.org/) · [© OpenMapTiles](https://openmaptiles.org/). OpenFreeMap planet 20261122_124456_pt, 확대 수준 14, x 13986–13993, y 6412–6416의 벡터 타일 40개를 사용했다.
- [FOSSGIS OSRM](https://routing.openstreetmap.de/about.html) 자동차 경로. 시작 127.461555, 36.328139 및 도착 127.346059, 36.370153을 입력하고 전체 경로와 단계별 회전 안내를 받았다.

## 재사용과 가공

이 저장소의 [daejeon-data.mjs](./daejeon-data.mjs)와 [demo-trip.mjs](./demo-trip.mjs)는 ODbL 1.0으로 제공하는 가공 데이터다. 앱의 단일 파일에서도 importmap의 같은 이름 항목을 Base64 디코딩하면 동일한 자료를 얻을 수 있다.

- 지도 좌표는 동경 127.4도, 북위 36.35도 기준 동·북 방향 미터 단위 근사값이다. 경도 차에 89600, 위도 차에 111195를 곱해 반올림했다.
- streets는 도로 등급, buildings는 렌더링용 높이, regions는 물·녹지·시설 분류가 첫 값이며 이후 x와 y가 반복된다. labels는 위치와 명칭이다. 원본을 경로 주변으로 제한하고 세부 윤곽을 단순화했다. 건물 높이에는 추정값이 있다.
- coords는 경도와 위도 순서의 경로 좌표다. steps는 위치·도로명·한국어로 변환한 동작이다. 시간은 재생용 40km/h와 가상 신호 대기 기준이다.
- 차량 장면의 건물과 차로는 설명용 가상 표현이다. 경로의 실제 차로 수, 현재 교통 상황 또는 통행 가능 여부를 나타내지 않는다. 실제 운전 안내에 사용하지 않는다.

Last-Author: Codex
2026-12-14 · 대전 지리 기반 모의주행

- demo-trip.mjs와 daejeon-data.mjs에 실제 공개 도로 경로와 지도 추출본을 포함했다. MAP-DATA.md에 출처와 가공 조건을 정리했다. geo-map.mjs, drive-view.mjs, map.css는 차량 시점과 지도를 함께 표시한다. app.js와 simulation.js에서 구간을 골라 재생할 수 있다. map-view.js는 모의주행 위치를 건너뛸 때 현재 경로 방향을 반영한다.
- serve.cjs로 실행하거나 export-offline.cjs로 단일 파일을 생성한다. 60개 단위 테스트와 Chromium 및 WebKit의 모바일 웹 재생을 확인했다. 독립 파일에서 외부 요청 없이 구간 이동·도착·재시작을 확인했다.
- 고정 경로의 차량 장면은 가상이며 신호와 속도는 예시다. 실제 GPS와 카카오 SDK, 네이티브 실기기는 미검증이다. 향후 SDK 선 선택과 핀치, GPS 출발 보정과 경로 이탈 재탐색을 확인한다. 실제 신호 아이콘과 docs/CODESPACES_RECOVERY.md 운영 이슈는 별도 유지. main 병합과 배포는 하지 않는다.

Last-Author: Codex
2026-12-14 · 자동 경로 비교와 모바일 모의주행

- main 0e8e0b0 기준. routing.js와 app.js에서 장소 확정 시 350ms 후 자동 비교한다. 수동 제출·입력 변경·주행 시작 시 예약과 이전 응답을 무효화한다. 프리셋과 GPS 출발지 보정은 기존 조회를 재사용한다.
- map-view.js는 같은 좌표열을 제외한 대안 최대 3개를 선택 경로 아래에 그리고 주행 중 숨긴다. map-view.test.mjs에서 교체와 복원을 검증한다.
- app.js, map.css에서 모의주행 조작을 주행 화면으로 옮김. simulation.js와 simulation.test.mjs에서 예시 경로를 기본 40km/h로 계산. next-signal.mjs는 잘못된 교차로 응답을 한국어로 안내한다.
- node --test 54개 통과. mobile-check.cjs는 Playwright Chromium Pixel 7과 WebKit iPhone 14 프로필에서 모의 SDK·장소·경로로 요청 취소, 경로 선택, 배속과 도착을 확인했다. 오프라인 용운동 → 충남대는 가상 시계로 완료했다.
- 다음 검증은 실제 카카오 SDK의 선 터치·핀치와 GPS 출발지 교정·이탈 재탐색이다. 기기 및 실시간 신호 미검증. 실제 신호 아이콘 작업과 docs/CODESPACES_RECOVERY.md 운영 이슈는 별도 유지. main 병합·배포 제외.

Last-Author: Codex
2026-12-14 · 3D 모의주행과 목적지 안내

- drive-view.mjs가 선택한 경로 좌표를 원근 투영한다. 건물·차선·가로등은 가상 배경이다. app.js, map.css, serve.cjs에서 3D 모의주행, 2D 전환, 목적지·잔여 거리·미니 경로·도착 핀을 연결했다. GPS 주행은 기존 지도 유지.
- simulation.js에서 재생 위치를 조절하고 정차 중에는 경로 진행을 고정한다. drive-view.test.mjs, simulation.test.mjs, mobile-check.cjs로 화면 전환, 시간 및 거리, 도착과 재개를 확인했다.
- node --test 57개 통과. Playwright Chromium Pixel 7, WebKit iPhone 14 환경에서 모의 API와 오프라인 예시로 확인했다. 데스크톱과 모바일 가로·세로 화면도 확인했다. 실제 GPS·SDK·실기기 미검증.
- 다음 검증은 실제 카카오 SDK의 선 터치·핀치와 GPS 출발지 교정·이탈 재탐색이다. 실제 신호 아이콘 작업과 docs/CODESPACES_RECOVERY.md 운영 이슈는 별도 유지. main 병합·배포 제외.

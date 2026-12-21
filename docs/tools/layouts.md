# 레이아웃 시안 (시안형)
- 용도: UI 레이아웃을 바꿀 때 시안 3개를 와이어프레임 PNG 로 먼저 보여 주고 사용자가 고르게 한다(`docs/automation.md` 3장).
- 링크: 결정 표 `docs/layouts/README.md`(https://github.com/atho3398/bleach-hollow-Ascension/blob/main/docs/layouts/README.md).
- 파일: 그림 `docs/layouts/pending/<이름>.png`, 스크립트 `docs/layouts/pending/src/<이름>-wire.cjs`(Node+Playwright chromium, deviceScaleFactor 2, 글꼴 WenQuanYi Zen Hei; 세로 폰 모습 = 90° 돌려 0.4621배로 오른쪽 합성, 예제 `l5b-wire.cjs`).
- 규칙: 844×390 틀 안 회색 도형·짧은 라벨만(색·그림 없음, 색은 bha 토큰 이름으로 제안) · 안 3개는 확실히 다르게 · 겹침은 굵은 점선+⚠ · 그림 → SendUserFile(render) → README 표 한 줄+'## L번호' 절 → main 푸시 → 마스터 보고 · 결정 칸 = 고른 안+날짜+사용자 원문 한 줄.
- 현재 상태: 상시 세션 없앰(12-21). 결정 대기 시안 없음(L1~L8 결정 완료), 미푸시 없음. L5 blockslot-B1.png 에 연결 점선 남음(결정 = 선 없음), L7 펫 시안은 git 2cd2fbe. (인계 수신 12-21)
- 남은 일: 없음(요청 시).
- 새 세션이 읽을 것: `docs/layouts/README.md` → `docs/automation.md` 3장 → `l5b-wire.cjs`. 사용자 원문은 짧은 반말, 고른 안·수정 요청을 원문 그대로 기록.

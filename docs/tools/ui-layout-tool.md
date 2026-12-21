# UI 배치 도구 · 그림 바꾸기 (도구형)
- 용도: 방(두 종족)·월드맵·시장의 물건 위치·크기·이름·그림 바꾸기, 소모품 등 그림 교체(배율·각도·위치). 기획서 17절.
- 링크: 배치 도구 = 배포 주소 `?layout` (https://atho3398.github.io/bleach-hollow-Ascension/?layout) · 그림 바꾸기 = `/art-studio/` · 허브 `/tools/`.
- 파일: `src/ui/bha/layoutTool.ts`(화면)·`layoutDraft.ts`(초안 모델·내보내기·적용)·`layout-tool.css`·`src/main.ts`(?layout 분기)·`room.ts`·`engine/faction.ts`; 데이터 `src/data/factions/{hollow,shinigami}.json` 의 room/market/worldmap, `src/data/rooms/*.json`; 테스트 `tests/c258-layout-tool.test.ts`. 그림 바꾸기 = `art-studio/index.html`(`vite build --mode studio`).
- 규칙: 사용자가 `bha-layout-*.json` 을 올리면 resolved 값을 종족 json 에 반영(y 91.2 초과는 91.2) · 그림은 `prop.<x>`(공용)·월드맵 `place.<p>.<종족>` · 큰 업로드 webp 재압축 · 종족 분기 하드코딩 금지·bha 토큰만 · 배경 2MB 초과 data URL 은 runtimeUrl(blob) · 보고에 도구 링크 포함.
- 현재 상태: 상시 세션 없앰(12-21). 받은 내보내기 전부 적용·배포 완료, 마지막 패치 C.652. 새 방 기능은 만들기만 됨(방 용도는 사용자가 나중에 알려 줌). (인계 수신 12-21)
- 남은 일: 앞으로 올라오는 내보내기 JSON 적용·배포.
- 새 세션이 읽을 것: `docs/gdd/17-tech-deploy-tools.md` 'UI 배치 도구' 항목 → `layoutDraft.ts` exportFile/applyDraft → `tests/c258-layout-tool.test.ts` 마지막 describe.

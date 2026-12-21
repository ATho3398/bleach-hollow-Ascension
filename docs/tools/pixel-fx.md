# 픽셀FX 이펙트 배치 (도구형)
- 용도: 전투 1배 화면 위에서 공격 계열 6개×1·2·3블록의 타격 수·간격·이펙트(레이어)·위치·크기·각도 맞추기. 기획서 180장(보관본)·17절.
- 링크: https://claude.ai/artifact/8zYJY6nUzygqcDZGRG32to (db `fx/editor`·`fx/fixed`).
- 파일: `scripts/pixelfx/tool/`(README 에 json 구조), 만들기 `node scripts/pixelfx/tool/build.mjs`(먼저 `npm run fx:fetch`), 게임 반영 `npm run fx -- add`.
- 규칙: 사용자가 도구에서 ㅇㅋ 한 뒤에만 게임에 적용 · 자국 위치 식은 `src/ui/bha/pixelFx.ts`·`src/ui/attackFx.ts` 와 같게.
- 현재 상태: 상시 세션 없앰(12-21). 인계 미수신 — 옛 세션 session_01YVaigFiaja9wMnt7JPXHNy.
- 남은 일: 인계 수신 후 채움.
- 새 세션이 읽을 것: `scripts/pixelfx/tool/README.md`.

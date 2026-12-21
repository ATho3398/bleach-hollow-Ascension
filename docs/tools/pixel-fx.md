# 픽셀FX 이펙트 배치 (도구형)
- 용도: 전투 1배 화면 위에서 공격 계열 6개×1·2·3블록의 타격 수·간격·이펙트(레이어)·위치·크기·각도 맞추기. 기획서 180장(보관본)·17절.
- 링크: https://claude.ai/artifact/8zYJY6nUzygqcDZGRG32to (db `fx/editor`·`fx/fixed`).
- 파일: `scripts/pixelfx/tool/`(README 에 json 구조), 만들기 `node scripts/pixelfx/tool/build.mjs`(먼저 `npm run fx:fetch`), 게임 반영 `npm run fx -- add`.
- 규칙: `.claude/skills/pixelfx/SKILL.md`('이 프로젝트에서' 절 먼저) · `npm run fx:fetch` → 새 이펙트는 `scripts/pixelfx/custom/` → `npm run fx -- add custom/<이름> --name <이름>` · 사용자 ㅇㅋ 뒤 `node scripts/pixelfx/tool/apply.mjs <fixed.json>` 으로 종족 json families[].pixelFx 반영 · 후보는 GIF 만 · Patch Pixel 글꼴 금지 · 진화 연출은 hollow·shinigami evolveFx.byKind 둘 다 · 보고 끝에 도구 링크.
- 현재 상태: 상시 세션 없앰(12-21). 진화 특수 연출(허무·사냥꾼·절제·혈·각성·안정)·도트 피해 숫자·속성 로고(C.719)·pixelfx 0.3.1(C.774) 반영 끝. 코등이 56장은 별도 세션. 부속 페이지: 진화 연출 미리보기 https://claude.ai/artifact/GPP8HcMs8HRNTyhDKiWZ9Y · 숫자 표시 초안 https://claude.ai/artifact/UuEZ7ipC4gpnpJqmPMUtBo. (인계 수신 12-21)
- 남은 일: 4속성형 연출(사용자 레퍼런스 대기) · 숫자 표시 가격 6영옥 임시(확정 대기) · 크리티컬 '호로 균열' 상점 추가 여부 · 블록 디자인 질문 답 대기.
- 새 세션이 읽을 것: CLAUDE.md → `.claude/skills/pixelfx/SKILL.md` → dev-log 끝(C.774·C.719·C.639) → `scripts/pixelfx/tool/README.md` → `docs/design/tsuba/RULES.md`(코등이).

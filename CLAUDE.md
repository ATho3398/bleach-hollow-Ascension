# 파일 읽기 규칙 (토큰 절약, 2026-12-11)

- `docs/archive/` 는 읽지 않는다. 옛 결정을 찾아야 할 때만 Bash `grep -n` 으로 해당 줄 주변만 본다(Read 도구는 `.claude/settings.json` deny 로 막혀 있다).
- 기획은 `docs/GDD.md` 목차를 먼저 보고 필요한 `docs/gdd/` 주제 파일만 읽는다. 기획을 고칠 때는 해당 주제 파일을 고친다(버전은 `docs/GDD.md` 첫 줄, 이력은 `docs/gdd/20-changelog.md`).
- **고칠 파일은 `docs/code-map.md` 표에서 먼저 찾는다.** `src/game.ts`·`src/engine/combat/combat.ts`·`src/config/balance.ts`·`scripts/balance.ts` 는 입구(목록)이고 내용은 `src/game/`·`src/engine/combat/core/`·`src/config/balance/`·`scripts/balance/` 에 역할별로 나뉘어 있다(C.946, 파일당 600줄 이하 유지).
- 큰 .ts 파일(`src/engine/expedition/expedition.ts`·`src/engine/combat/evoUnique.ts`· 화면 `src/ui/*.ts` 중 아직 안 나눈 것 등)은 통째로 읽지 않는다. grep 으로 함수·키를 찾고 그 주변만 offset/limit 으로 읽는다.
- `docs/dev-log.md` 는 최근 항목만 읽는다.
- 작업 보고는 짧게 쓰고, 이미 아는 내용은 반복하지 않는다.

# 프로젝트

블리치 할로우 어센션 (Bleach Hollow Ascension) — 블리치 세계관의 **호로** 또는 **사신**을 키우는 다마고치형 로그라이크 육성 게임. 둥지 → 루프 원정(지형 타일 배치) → 실시간 자동 전투 + 스킬 블록 체인(기획서 7절) → 흡수(빌드) → 진화·승급. 호로판과 사신판은 엔진이 같고 종족 설정 파일(faction config)로만 달라진다.

- **기획서: `docs/GDD.md` 목차 + `docs/gdd/` 주제 파일 (현재 버전은 `docs/GDD.md` 첫 줄).** 이 문서가 기준이다. 지금 게임의 최종 규칙만 담는다(v6, 주제별 20절). 20절에 변경 이력이 있다.
- **기획이 바뀌면 코드만 고치지 말고 기획서도 같이 수정하고 버전을 올린다**(v6.000 → v6.001, 20절에 한 줄). 장을 뒤에 덧붙이지 않고 **해당 절의 규칙을 그 자리에서 고친다**.
- 개발 순서(로드맵)는 기획서 19절, 패치 기록은 `docs/dev-log.md`(최신 = 파일 끝, C.0~C.699는 `docs/archive/dev-log-archive.md`). 기획 문서는 `docs/GDD.md`(목차)·`docs/gdd/` 하나뿐이다(옛 기획서 v5 전문 246장은 `docs/archive/GDD-archive-v5.md`, 옛 변경 이력(20절 최근 30줄 앞)·인수인계 줄은 `docs/archive/GDD-history.md` — 읽지 않아도 됨). 코드 주석·dev-log 의 옛 번호 "GDD n장"은 보관본 장 번호다(새 절은 기획서 부록 A 대응표로 찾는다).

## 반드시 지킬 것

1. **기획서의 [미정] 항목 중 시스템·규칙을 바꾸는 결정은 임의로 정하지 않는다.** 구현에 필요하면 멈추고 사용자에게 질문한다. **이름·문구·단순 수치처럼 데이터만 바꾸면 되는 [미정]·[초안]은 기다리지 않고 임시값(`provisional` 표시)으로 먼저 구현한다**(사용자 2026-12-09 "앞으로 뭐 할때 뭐 이름이라던가, 단순 수치 정하는거 나 기다리지말고 일단 구현해. 하고 나중에 데이터만 바꾸면되는데 왜 딜레이시켜 자꾸. 뭔가 시스템을 바꾸고 그런거면 몰라"). 임시값은 확정이라고 쓰지 않는다(18절).
2. **종족별 분기를 코드에 하드코딩하지 않는다.** 항상 "이건 엔진인가, 종족 설정인가"를 구분한다. `if (faction === 'hollow')` 같은 코드 금지. 종족 차이는 `src/data/factions/*.json`에서 읽는다. 3번째 종족이 config 파일 하나로 추가되는 구조를 유지한다.
3. **적 체력·공격력은 절대값이 아니라 "플레이어 기본 공격 N회 분량"으로 정의한다**(`hpInAttacks`, `attackInAttacks`). 기준 플레이어 = **그 원정 난이도의 권장 단계**(★n = n단계, 기획서 6-8). 내 능력치는 절대값이라 진화하면 실제로 강해진다. 전투 시간 목표는 기획서 7-15(배속 없음·1배 고정)을 따른다.
4. **런 로그(기획서 16-2)는 처음부터 저장 구조에 넣는다.** 히든 조건이 나중에 붙으므로 지금 안 남기면 못 붙인다. 구조는 `src/engine/runLog.ts`, 저장 구조는 `src/game/`(타입 `types.ts`).
5. **용어 표기는 기획서를 따른다**(웨코문도, 아쥬커스, 세군도 에타파, 레스렉시온 등).
6. **보고와 질문은 한국어로 한다.**
7. **UI는 `bha-` 클래스와 디자인 토큰으로만 꾸민다**(새 색·간격 임의 추가 금지, 부족하면 마스터에 제안).

## 기술 스택 (기획서 17절)

- 모바일 웹 게임(가로 기준 844×390, 세로로 든 폰은 화면을 90° 돌려 표시 — 기획서 14절), 한국어. Vite + TypeScript(strict), 화면은 외부 라이브러리 없이 DOM/CSS.
- 오프라인 그대로 + 로그인했을 때만 클라우드 저장(Firebase Google·이메일 로그인 + Firestore, GDD 16-4 — SDK 는 로그인 때만 동적 import). 게임 실행 중 AI API 호출 없음. 테스트는 vitest.
- 배포: GitHub Pages(`.github/workflows/pages.yml`), https://atho3398.github.io/bleach-hollow-Ascension/

## 폴더 구조 (기획서 2-3 기준)

```
docs/GDD.md          기획서 목차 (첫 줄 = 버전, 본문은 docs/gdd/ 주제 파일, 로드맵 포함)
docs/dev-log.md      패치 기록
docs/code-map.md     무엇을 고치려면 어느 파일 (나눈 파일 안내표)
docs/automation.md   운영 규칙(현재 규칙만, 날짜별 원문은 automation-history.md)
src/engine/          루프, 전투(combat/, 고정 틱), 흡수, 리스크, 진화 판정, 런 로그 — 종족 무관 공통 로직
src/data/
  factions/          hollow.json, shinigami.json (티어명, 블록·역할 표시명, 리스크 게이지명, 슬롯 위치, 외형 변화, 등급 방식)
  enemies/           양쪽 공유 적 테이블
  traits/            흡수 특성 (표현 텍스트만 종족별 분리)
  tiles/             지형 타일 (종족별 스킨)
  titles/            등급·히든 등급·특별 태그 정의 + 조건 슬롯(조건은 미정, 구조만)
  그 밖 폴더         evolution·transcendents·hogyoku·pets·rooms 등 — 종족 무관 데이터
src/ui/bha/          디자인 시스템(토큰·테마·컴포넌트 CSS·아이콘 스프라이트·글꼴)과 공용 DOM 헬퍼 — 화면 전용 헬퍼는 src/ui/bha/<영역>.ts
docs/design/bha-design/  디자인 패키지 원본 (수정 금지, HANDOFF.md 부터 읽는다)
src/config/balance.ts  밸런스 입구 — BALANCE_VERSION·키 목록. 수치는 src/config/balance/ 영역별 파일 (임시값은 provisional 구역)
src/game.ts          게임 상태·세이브 입구 — 내용은 src/game/ (types·version·migrations·care·idle·expedition …, 런 로그 포함)
src/engine/combat/combat.ts  전투 엔진 입구 — 내용은 src/engine/combat/core/
scripts/balance.ts   밸런스 점검 입구 — 구간은 scripts/balance/
src/version.ts       PATCH_LABEL / STAGE_LABEL
```

# 작업 규칙

- **사용량 절약(2026-10-20)**: `docs/gdd/` 주제 파일·`docs/dev-log.md` 전체를 읽지 않는다 — 지시된 절만 grep으로 찾아 부분 읽기(`docs/archive/GDD-archive-v5.md` 는 옛 장을 꼭 확인해야 할 때만). 옛 패치 기록은 `docs/archive/dev-log-archive.md`, dev-log 는 끝(최신)에서 1~2소절만. 캡처는 1배·10장 이내, 테스트는 작업 중 관련 파일만. 자세한 규칙은 `docs/automation.md` 5장.
- 세션 운영·모델 선택(코딩 세션 기본 Opus)·막혔을 때 규칙은 `docs/automation.md`를 따른다.
- **기획서 19절 로드맵에서 사용자가 시작하라고 하지 않은 새 시스템은 구현하지 않는다.**
- 패치할 때마다 배포까지 한다: 커밋·푸시 후 main 에 푸시하면 GitHub Actions(`.github/workflows/pages.yml`)가 타입체크·테스트·밸런스 점검·빌드 후 배포한다.
- 푸시 전에 CI 와 같은 순서로 `npm run typecheck` → `npm test` → `npm run balance:check` → `npm run build` 를 통과시킨다(문서만 바뀐 커밋은 생략). 밸런스 수치를 바꿨으면 `npm run balance` 결과도 보고한다.
- 패치마다 `PATCH_LABEL`(`src/version.ts`)을 `docs/dev-log.md`의 최신 소절 번호로, `STAGE_LABEL`을 기획서 19절 로드맵 표의 단계(예 `S-23`)로 갱신한다.
- **수치·글을 바꾸기 전에 `src/config/patch/patch.json`(사용자가 패치 툴로 고친 값)을 본다**: 같은 항목이 있으면 툴 값이 이긴다(코드 기본값만 바꿔도 게임은 안 바뀐다). 사용자가 새 값을 지시했으면 그 패치 줄도 지운다. 방·시장·월드맵 자리는 `src/config/patch/layout.json` 이 종족 json 을 이긴다. 밸런스 파일을 새로 만들면 맨 끝에 `patchTree(...)` 한 줄(`docs/tools/patch-tool.md`).
- 밸런스 수치는 모두 `src/config/balance/` 에 둔다. 수치를 바꾸면 `src/config/balance.ts` 의 `BALANCE_VERSION` 을 올린다. 세이브 구조를 바꾸면 `src/game/version.ts` 의 `SAVE_FORMAT_VERSION` 을 올린다. 형식을 올리면 **옛 세이브를 이어 쓰는 마이그레이션을 같이 만든다**(기획서 16-3). `MIN_LOADABLE_SAVE_FORMAT` 은 2026-11-13 사용자 지시로 형식 87부터 새로 시작(MIN_LOADABLE = 87, 옛 '54 고정'의 예외 — 기획서 16-3).

# 패치 툴 (도구형) — 1단계 C.976, 2단계(툴 하나로) C.978
- 용도: 사용자가 AI 세션 없이 수치·가격·문구·화면 배치·그림을 고쳐 게임에 올린다. 기획서 17-5.
- 링크: https://atho3398.github.io/bleach-hollow-Ascension/tools/ (탭 바로 열기 = `#values`·`#layout`·`#art`·`#fx`·`#doll`·`#publish`). 옛 주소 `?layout`·`art-studio/`·`tools/patch/` 는 여기로 이어진다.
- 빌드: `vite build --mode tools` → `dist/tools/`(게임 덩어리·서비스 워커 미리 캐시에 안 섞임). 개발 서버에서는 `/tools/index.html`. 빌드할 때만 게임 그림 주소 앞을 `../` 로 바꾼다(`vite.config.ts` toolBasePlugin).

## 파일
| 무엇 | 어디 |
| --- | --- |
| 수치·문구 파일 | `src/config/patch/patch.json` |
| 배치 파일 · 게임에 얹기 | `src/config/patch/layout.json` · `src/ui/bha/layoutBoot.ts` |
| 읽기·얹기·합치기·표지(순수 함수) | `src/config/patch/core.ts` |
| 게임 값에 얹는 곳 · 어떤 패치를 쓰나(file/try/draft/off) | `src/config/patch/runtime.ts`(`patchTree`) |
| 해보기 탭 | `src/config/patch/tryout.ts` · 띠·끄기 `src/ui/testMode.ts` · 창 잠금 `src/tabLock.ts` |
| 짧은 점검(새 게임·전투·상점) | `src/config/patch/smoke.ts` (CI 와 툴이 같이 씀) |
| 데이터 JSON 감싸기 · 밸런스 주석 → 칸 이름 | `scripts/patch/vitePlugin.ts` · `balanceLabels.ts` |
| CI 검사 | `scripts/patch/check.ts` · `smoke.ts` (`npm run patch:check`) |
| 툴 껍데기 · 탭 약속 | `src/tools/main.ts`(`TABS`) · `src/tools/ctx.ts` |
| 수치·문구 탭 | `src/tools/values/` — `leaves`(고칠 수 있는 칸 규칙) · `labels`(낱말 사전) · `catalog`(분류·물건·칸) · `auto`(계산 결과) · `rules`(값 검사) · `draft`(편집본) · `view` |
| UI 배치 탭 | `src/tools/layout/` — `view`(안쪽 화면을 띄움) · `frame`(안쪽 화면 `tools/layout.html`, 게임 CSS) · `store`(편집본) / 화면 `src/ui/bha/layoutTool.ts` · 모델 `layoutDraft.ts` · 파일 읽기·쓰기·합치기·검사 `layoutFile.ts` |
| 그림 바꾸기 탭 | `src/tools/art/` — `view` · `read`(PNG 검사) · `history`(예전 그림) · `store`(편집본) / 목록·배치 편집·커밋 내용 `src/studio/` / 브라우저 보관함·해보기 적용 `src/config/patch/tryArt.ts` |
| 이펙트·종이인형 탭, 맨 아래 링크 | `src/tools/links.ts` |
| 게임에 반영 탭 | `src/tools/publish/` — `view` · `changes`(바뀐 것 목록) · `bundle`(한 커밋·붙여넣을 글) · `precheck` + `src/tools/check.ts` |
| 같이 쓰는 것 | `src/tools/shared/` — `key`(열쇠) · `repo`(읽기·한 커밋·이력·실행 상태) · `live`(배포 지켜보기) · `undo`(되돌리기) · `root`(게임 주소) |
| 테스트 | `tests/c976-patch-tool.test.ts` · `c978-one-tool` · `c258-layout-tool` · `c828-studio` (가짜 GitHub = `tests/helpers/fakeGitHub.ts`) |

## 새 탭 더하기
1. `ToolTab { id, name, mount(box, ctx) → { show(item?) } }` 를 만들고 `src/tools/main.ts` 의 `TABS` 에 한 줄. `mount` 는 처음 열 때 한 번, `show` 는 볼 때마다.
2. 값이 밸런스·데이터 JSON 이면 `ctx.draft.set(paths, value)` 만 부르면 저장·되돌리기·해보기·반영·이력이 다 따라온다. 있는 칸만 바꿀 수 있다.
3. 자기 파일이 따로 있으면 편집본 하나(`ctx.layout`·`ctx.art` 처럼)를 만들어 ① 고칠 때 `undo.push` ② `ctx.pending`·`changes.ts` 에 줄 ③ `bundle.ts` `planBundle` 에 파일 ④ `Expect`(완료 판정)를 더한다.
4. 화면은 `bha-pt-*` 클래스와 디자인 토큰만. 게임 CSS 전체가 필요한 화면은 배치 탭처럼 안쪽 화면으로 띄운다. 보안 머리글(CSP)은 풀지 않는다.

## 이펙트·종이인형을 탭으로 옮기려면
- **이펙트**(지금은 [열기] 링크): 값이 Claude 아티팩트 안 저장소(`fx/editor`·`fx/fixed`)에 있고, 반영이 컴퓨터에서 도는 스크립트(`scripts/pixelfx/tool/apply.mjs` — 이펙트 그림 묶음을 새로 구워 `public/fx` 에 넣음)다. 옮기려면 ① 그림 굽기를 브라우저에서 돌게 ② 아티팩트에 저장된 확정 값 옮기기 ③ 저장소에 없는 그림 라이브러리(pixelfx)를 빌드에 넣기.
- **종이인형**(지금은 [열기] 링크): 반영이 파이썬 스크립트(부위 그림 묶음 합치기·`promote.py`)이고 '게임 넣어' 라고 할 때만 게임에 들어가는 규칙이다. 옮기려면 ① 합치기를 브라우저로 ② 작업본·게임본 두 벌을 툴에서 다루는 방식 결정.

## 규칙
- 새 밸런스 파일은 맨 끝에 `patchTree('balance/<파일>', <상수>);` 를 단다. 데이터 JSON 은 저절로 들어간다.
- 테스트·`balance:check` 는 늘 패치 없이 돈다. 패치를 얹어 돌리려면 `BHA_PATCH=on`.
- 배치 파일이 종족 json 을 이긴다. 코드에서 방·시장·월드맵 자리를 바꿀 때는 `layout.json` 에 같은 칸이 있나 보고 그 줄을 지운다.
- 평소 게임은 툴 저장본을 읽지 않는다 — `?patchtry=1` 탭만. 배치 = localStorage `bha.layoutTool.v1`(옛 배치 도구와 같은 칸이라 이어받는다), 그림 = IndexedDB `bha-tool`.
- 새 그림 파일은 열쇠가 있어야 올라간다(GitHub 글상자는 글자만). 크기·위치만 바꾼 것은 글자라 열쇠 없이도 된다.
- 새 방은 배치 파일에 담기기만 한다 — 게임에 잇는 것은 용도를 들은 뒤 코딩 세션이 한다.
- 열쇠 글자는 저장소·기록·주소·오류 글에 남기지 않는다(`hideKey`).
- 새 칸이 '고급'에 숨으면 밸런스 파일 그 칸 **윗줄 주석**을 짧은 한국어 이름으로 시작하거나 `labels.ts` 낱말을 더한다.
- 이름을 물건 이름으로 알아보는 장비(이름 있는 영웅 장비)는 이름을 바꾸면 이미 가진 것은 옛 이름·기본 그림으로 남는다.

## 아직 못 고치는 글
코드 안에 직접 적힌 화면 글(버튼·안내·알림)은 툴에 없다. 분량과 방법은 dev-log C.976.

# 패치 툴 (도구형) — 1단계 C.976, 2단계(툴 하나로) C.978, 화면 글 C.979, 옵션 넣고 빼기 C.1003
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
| 해보기 탭 | 화면 `try.html`(`vite build --mode try`) · `src/config/patch/tryout.ts` · 띠·끄기 `src/ui/testMode.ts` · 창 잠금 `src/tabLock.ts` |
| 짧은 점검(새 게임·전투·상점) | `src/config/patch/smoke.ts` (CI 와 툴이 같이 씀) |
| 데이터 JSON 감싸기 · 밸런스 주석 → 칸 이름 | `scripts/patch/vitePlugin.ts` · `balanceLabels.ts` |
| CI 검사 | `scripts/patch/check.ts` · `smoke.ts` (`npm run patch:check`) |
| 툴 껍데기 · 탭 약속 | `src/tools/main.ts`(`TABS`) · `src/tools/ctx.ts` |
| 수치·문구 탭 | `src/tools/values/` — `leaves`(고칠 수 있는 칸 규칙) · `labels`(낱말 사전) · `catalog`(분류·물건·칸) · `auto`(계산 결과) · `rules`(값 검사) · `draft`(편집본) · `view` / 옵션: `fxCatalog`(고르는 목록·기본값·경고·전투력 어림) · `fxCard`(옵션 칸) · `fxPicker`(고르는 창) · `fxInputs`(수치 칸) |
| UI 배치 탭 | `src/tools/layout/` — `view`(안쪽 화면을 띄움) · `frame`(안쪽 화면 `tools/layout.html`, 게임 CSS) · `store`(편집본) / 화면 `src/ui/bha/layoutTool.ts` · 모델 `layoutDraft.ts` · 파일 읽기·쓰기·합치기·검사 `layoutFile.ts` |
| 그림 바꾸기 탭 | `src/tools/art/` — `view` · `read`(PNG 검사) · `history`(예전 그림) · `store`(편집본) / 목록·배치 편집·커밋 내용 `src/studio/` / 브라우저 보관함·해보기 적용 `src/config/patch/tryArt.ts` |
| 이펙트·종이인형 탭, 맨 아래 링크 | `src/tools/links.ts` |
| 게임에 반영 탭 | `src/tools/publish/` — `view` · `changes`(바뀐 것 목록) · `bundle`(한 커밋·붙여넣을 글) · `precheck` + `src/tools/check.ts` |
| 같이 쓰는 것 | `src/tools/shared/` — `key`(열쇠) · `repo`(읽기·한 커밋·이력·실행 상태) · `live`(배포 지켜보기) · `undo`(되돌리기) · `root`(게임 주소) |
| 테스트 | `tests/c976-patch-tool.test.ts` · `c978-one-tool` · `c1003-fx-options` · `c258-layout-tool` · `c828-studio` (가짜 GitHub = `tests/helpers/fakeGitHub.ts`) |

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

## 옵션 넣고 빼기 (C.1003)
- 쓰는 법: 물건 → [옵션 추가] → 큰 종류 → 세부 → 수치 → [이 옵션 넣기]. 줄 왼쪽 이름 = 다른 옵션으로 바꾸기, [빼기] 뒤 그 자리 [되돌리기], [원래대로] = 그 물건 옵션 전부.
- 되는 목록(`core.ts` `FX_LISTS`): `data/gear/gear#legends/@id/unique` · `data/titles/titles#@id/effects` · `data/extraFx#gear|pets|forms/<id>`(추가 효과, `src/data/extraFx.ts` 가 빈 목록을 저절로 만든다). 다른 자리의 배열은 읽지 않는다.
- 저장: `"경로": { "v": [효과…], "base": [효과…] }` 목록 하나가 한 줄(형식 번호는 1 그대로). 옛 줄 `…/unique/0/pct` 도 계속 읽는다. 둘이 같이 있으면 **목록 줄이 이긴다**(CI 경고). 툴에서 옵션을 고치는 순간 옛 줄은 목록 한 줄로 모인다.
- 합치기: 한쪽이 목록, 다른 쪽이 그 안의 칸을 고쳤으면 부딪힘으로 묻는다.
- 틀린 값: 모양이 틀리면 그 줄만 건너뛰고, 종류·종족·수치가 틀리면 그 목록만 원래대로(`readUniqueFx` → `undoPatchedFx`). 툴과 CI 는 막는다.
- 공격속도는 새로 넣을 때 `attackSpeed`(적은 만큼 빨라짐) 하나만 보인다. 능력치 방식(`stat aspd`)은 `old: true` — 저장된 줄만 '공격속도(능력치)'로 열린다. 블록속도는 능력치 방식이라 실제 빠르기를 함께 적는다(`speedNote`). 찾기는 '스텟'을 '스탯'으로 읽고 '증가·업' 꼬리말을 뗀다. (C.1005)
- **새 효과 종류를 더할 때**: `src/data/uniqueFx.ts`(칸·검사) → `legendUnique.ts`(하는 일) → `uniqueText.ts`(글) → `combatPower.ts`(어림 몫) → `fxCatalog.ts` `FX_GROUPS` 에 한 줄. 빠지면 `c1003-fx-options` 가 실패한다.

## 화면 글 (C.979)
| 무엇 | 어디 |
| --- | --- |
| 글 찾기 · 흐름 따라가기 | `scripts/patch/uiText/scan.ts` · `flow.ts` (결과는 `node_modules/.cache/bha-ui-text.json`, 약 15초) |
| 빌드 플러그인 | `scripts/patch/uiText/plugin.ts` — bake(게임) · live(해보기 게임) · list(툴 목록) · mark(점검) |
| 이름표·자리표·글 검사 | `src/config/patch/uiTextCore.ts` |
| 해보기 게임에서만 도는 것 | `src/config/patch/uiText.ts` · `src/ui/textPick.ts`(글 고치기) · `src/tools/textPick.css` |
| 툴 목록·화면 묶음 · 카드 | `src/tools/values/uiTexts.ts`(`SCREENS`) · `uiCard.ts` |

- 이름표 = `text/<파일>#<원래 글>`(같은 파일에 같은 글이 또 있으면 `/2`, `/3`). 줄 번호가 없어 다른 줄이 바뀌어도 안 풀린다.
- **코드의 화면 글을 바꿀 때**: `patch.json` 에 `text/<그 파일>#<옛 글>` 이 있나 본다. 있으면 툴 값이 이기고 있던 것이다 — 새 이름표로 옮기거나 지운다. 안 옮기면 그 줄은 쉬고 툴·CI 가 경고한다.
- 새 화면 파일이 '그 밖의 화면'에 뜨면 `SCREENS` 에 한 줄.
- 고칠 수 있어야 할 글이 없으면 `scanRepo().out` 의 `why`·`at`(막힌 자리)을 본다. 화면 모양만 정하는 비교면 `flow.ts` `VETTED` 에 그 식을 그대로 적는다. 판정·저장이면 두지 않는다.
- 흐름 규칙을 고쳤으면 `BHA_UI_TEXT=mark npx vitest run` 으로 모든 글에 ※ 를 붙여 돌린다. 실패가 글 대조뿐이어야 한다.
- 개발 서버에는 해보기용 게임이 없다(글은 원래대로 보임). 보려면 `npm run build && npm run preview`.
- 못 고치는 글: 그림에 그려진 글, 게임이 비교·저장·검색에 쓰는 글, 오류·기록·테스트 화면 글, 끝까지 못 따라간 글.

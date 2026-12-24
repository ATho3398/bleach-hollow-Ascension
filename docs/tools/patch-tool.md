# 패치 툴 (도구형) — 1단계 C.976, 2단계(도구 합치기) 인계
- 용도: 사용자가 AI 세션 없이 수치·가격·문구를 고쳐 게임에 올린다. 기획서 17-5.
- 링크: https://atho3398.github.io/bleach-hollow-Ascension/tools/patch/ · 허브 `/tools/`.
- 빌드: `vite build --mode tools` → `dist/tools/`(게임 덩어리·서비스 워커 미리 캐시에 안 섞임). 개발 서버에서는 `/tools/patch/index.html`.

## 파일
| 무엇 | 어디 |
| --- | --- |
| 패치 파일(툴이 고치는 유일한 파일) | `src/config/patch/patch.json` |
| 읽기·얹기·합치기·표지(순수 함수) | `src/config/patch/core.ts` |
| 게임 값에 얹는 곳 · 어떤 패치를 쓰나(file/try/draft/off) | `src/config/patch/runtime.ts`(`patchTree`) |
| 해보기 탭 | `src/config/patch/tryout.ts` · 띠·끄기 `src/ui/testMode.ts` · 창 잠금 `src/tabLock.ts` |
| 짧은 점검(새 게임·전투·상점) | `src/config/patch/smoke.ts` (CI 와 툴이 같이 씀) |
| 데이터 JSON 감싸기 · 밸런스 주석 → 칸 이름 | `scripts/patch/vitePlugin.ts` · `balanceLabels.ts` |
| CI 검사 | `scripts/patch/check.ts` · `smoke.ts` (`npm run patch:check`) |
| 툴 껍데기 · 탭 약속 | `src/tools/main.ts`(`TABS`) · `src/tools/ctx.ts` |
| 수치·문구 탭 | `src/tools/values/` — `leaves`(고칠 수 있는 칸 규칙) · `labels`(낱말 사전) · `catalog`(분류·물건·칸) · `auto`(계산 결과) · `rules`(값 검사) · `draft`(편집본) · `view` |
| 게임에 반영 탭 | `src/tools/publish/view.ts` · 반영 전 점검 `precheck.ts` + `src/tools/check.ts` |
| 같이 쓰는 것 | `src/tools/shared/` — `key`(열쇠) · `repo`(파일 읽기·올리기·이력·실행 상태) · `live`(배포 지켜보기) · `root`(그림 주소) |
| 테스트 | `tests/c976-patch-tool.test.ts` |

## 새 탭 더하기 (2단계)
1. `ToolTab { id, name, mount(box, ctx) → { show(item?) } }` 를 만들고 `src/tools/main.ts` 의 `TABS` 에 한 줄. `mount` 는 처음 열 때 한 번, `show` 는 볼 때마다.
2. 편집본 저장: 값이 밸런스·데이터 JSON 이면 `ctx.draft.set(paths, value)` 만 부르면 저장·해보기·반영·이력이 다 따라온다. 그림 자리처럼 지금 목록에서 빼 둔 칸은 `leaves.ts` 의 `ART_BOX`·`ART_TREE` 에서 푼다. 새 칸이 생기는 편집(물건 추가 등)은 패치로 안 된다 — 있는 칸만 바꾼다. 그런 도구는 자기 파일을 따로 올린다.
3. 올리기: `new Repo(readKey()).put(경로, 메시지, (지금 글) => 새 글)`. 파일 표지를 같이 보내 먼저 올라온 것을 덮어쓰지 않는다. 그림 파일 여러 개를 한 커밋으로 올릴 때는 `src/studio/github.ts` 의 `commit`(열쇠 칸이 같다).
4. 배포 상태: `watchDeploy`. 완료 판정은 `version.json` 의 패치 표지라, 패치 파일이 아닌 것을 올리는 탭은 `live`·`hash` 를 자기 것으로 넘긴다(예: `build` 가 바뀌었나).
5. 화면은 `bha-pt-*` 클래스와 디자인 토큰만. `index.html` 의 보안 머리글(CSP) 때문에 바깥 스크립트·다른 주소 요청은 막힌다 — 풀지 않는다.

## 규칙
- 새 밸런스 파일은 맨 끝에 `patchTree('balance/<파일>', <상수>);` 를 단다. 데이터 JSON 은 저절로 들어간다.
- 테스트·`balance:check` 는 늘 패치 없이 돈다. 패치를 얹어 돌리려면 `BHA_PATCH=on`.
- 열쇠 글자는 저장소·기록·주소·오류 글에 남기지 않는다(`hideKey`).
- 새 칸이 '고급'에 숨으면 밸런스 파일 그 칸 **윗줄 주석**을 짧은 한국어 이름으로 시작하거나 `labels.ts` 낱말을 더한다.
- 이름을 물건 이름으로 알아보는 장비(이름 있는 영웅 장비)는 이름을 바꾸면 이미 가진 것은 옛 이름·기본 그림으로 남는다.

## 아직 못 고치는 글
코드 안에 직접 적힌 화면 글(버튼·안내·알림)은 툴에 없다. 분량과 방법은 dev-log C.976.



## C.827 — 재료 블록 카드 = 스크롤 없이 전부 (3칸 같은 폭 격자) (GDD 9-2 v6.545, S-23)

마스터AW 검수(C.823 캡처 01-after-4a): "5번째 재료 카드가 오른쪽 끝에서 반쯤 잘려 있어. 사용자가 원한 건 '쭉 보이는 목록'이야. 가로 스크롤로 숨기지 말고, 재료가 몇 개든 스크롤 없이 전부 … 카드 폭은 모두 같게, 수량 자릿수가 바뀌어도 폭이 바뀌면 안 돼."

- **카드 줄 → 격자** `.bha-costcards` = 3칸 같은 폭(`repeat(3, minmax(0, 1fr))`), 넘치면 다음 줄 — 가로 스크롤·끌기 삭제. 재료가 가장 많은 창 = 대장장이 전설 제작(재료 4 + 설계도 + 골드 = 6장 → 2줄, 데이터 전체 확인: 전설 제작 재료 최대 4 · 설계도 제작 2 · 전설 변환/세공/강화 4 + 골드).
- **카드 한 단계 작게**: 위 그림 → 왼쪽 그림(20px) · 오른쪽 이름(2줄까지)/수량. 수량 = 숫자 고정 폭(tabular) · 1만 이상 'n.n만'(가진 골드 100050 → 10.0만) · 칸이 좁으면 '/' 뒤에서만 줄바꿈 — 글자도 칸 밖으로 안 나간다.
- **측정** (`node scripts/c827-proof.cjs`, 1배, 수량 0/5 · 12/5 · 999/5 · 3/5 · 1/1 · 10.0만/1000 섞음): 가로·세로 × 전설 제작(6장)·[변환] 확인(5장) — 카드 폭 한 가지(89px / 133px), 잘린 카드 0, 글자 넘침 0, 본문 스크롤 넘침 0.
- **기획서** v6.545: 9-2 재료 카드 줄 고침 + 20절 한 줄. **테스트** c823 갱신(격자·가로 스크롤 없음).
- **캡처** `docs/captures/c827/`: land/port × smith-legend(6장) · legend-convert(5장).

## C.828 — 그림 바꾸기 도구(art-studio) · 그림 배치값(배율·각도·위치) (GDD 17-5 → v6.546, S-23)

사용자 2026-12-10 "소모품 이미지 바꿀 수 있는 설정 사이트 하나 만들어라 걍. 거기에 넣으면 자동으로 게임에 반영되게. 도트 찍을때마다 너한테 보내고 크레딧쓰고 존나 아깝다" · "배율이랑 각도, 위치 조절하는 기능은 당연히 넣었지?"(마스터AW 전달).

- **페이지** `art-studio/index.html` → 배포 `…/art-studio/` (게임에서 링크 없음). 따로 빌드 `vite build --mode studio`(`npm run build` 에 이어 붙임) — 게임 덩어리·CSS 순서·미리 캐시 그대로. 서비스 워커는 `/art-studio/` 요청을 건드리지 않는다(`scripts/sw-template.js`).
- **목록** `src/studio/catalog.ts` = 게임 데이터에서 자동(손으로 적은 목록 없음): 음식 18·약 12·전투 소모품 1·출정품 3·각인 6(효과별)·기타 13·입장권 4·장비 25(전설·이름 있는 영웅·방어구 5종(퀸시 제복 gear-armor-spr 포함)·종류 기본)·재료 22. 이름·id 검색.
- **올리기** PNG 만, 16~256px, 512KB 이하, 불투명이면 경고만 — 받은 그대로 커밋(다시 도트화·크기 바꾸기 없음).
- **배치값** `src/data/art/artPlace.json`(그림 파일 이름 → scale·rot·x·y·snap, 지금은 비어 있음) + `src/ui/bha/artPlace.ts`: 배율 = 자동 맞춤(pixelFit 정수 배율) × scale(정수 맞춤 기본 켬), 각도 1°, 위치 = 칸 비율, 넘치면 칸이 자름. 기본값 = 자동 맞춤과 같은 자리. 적용 = pixelFit·fitArt(가방·상세 창·상점·보상·장비 그림) · 방 줄 img(CSS 변수) · SVG 그림 아이콘(transform). 도구 편집기 `src/studio/placeEditor.ts`: 슬라이더+숫자 칸·0/90/180/270·정수 맞춤 켜고 끄기·[초기화]·끌기(위치)·휠/핀치(배율) — 가방 카드 132×96 · 상세 창 208×216(게임 844×390 에서 잰 값) · 작은 칸 56×56 × 호로·사신 테마를 지금/바꾼 뒤로 동시에.
- **반영** `src/studio/github.ts`: git data API 로 main 에 한 커밋(그림 + 장비 iconImages 항목 + artPlace + 원본 보관 `docs/design/user-art/studio/<파일>-<날짜>.png`, 처음엔 옛 그림 `-orig`) · main 이 그 사이 움직이면 다시 짜서 최대 3번 · Actions 대기→진행→성공/실패(이유 링크). 여러 개 담아 한 커밋. 그림 없이 배치만도 된다(`artPlace.json` 만 커밋).
- **되돌리기** 보관 폴더 기록(최신 먼저, 썸네일) → 그 blob 을 다시 가리키는 커밋. 도구 전 그림이 없던 물건은 [그림 지우기].
- **토큰** fine-grained(이 저장소만, Contents 읽기·쓰기, Actions 읽기) — 페이지에 만드는 법 6단계, 이 브라우저 localStorage 에만, [토큰 지우기].
- **게임 그림 칸 보강**: 출정품·기타(노력치 물건·설계도·제련석·각인석)·재료·입장권 카드도 `public/art/item-<id>.png` 가 있으면 그림(`itemArtOr`). 각인석 = `item-engrave-<효과>`, 설계도 = `item-blueprint` 한 장.
- **테스트 데이터 기반으로**: c710(먹이 그림 수 고정 삭제)·c729(그림 없는 전설·옵션 = 그림 있으면 제 그림)·c741·c762(크기 34×32 고정 → 16~256) — 도구로 그림이 생겨도 CI 가 안 깨진다. 새 `tests/c828-studio.test.ts`(목록·PNG 검사·커밋 계획·배치 셈·가짜 GitHub 끝까지 흐름 — 실제 커밋 없음).
- **캡처** `docs/captures/c828/`(1배, `node scripts/c828-studio-proof.cjs`, GitHub 는 page.route 가짜, 오류 0): 01 목록 · 02 미리보기 · 03 반영 상태 · 04 되돌리기 · 05 토큰 안내 · 06 폰 세로 · 07 배치 조절(슬라이더·끌기·여러 칸) · 08 배치만 반영.
- 보류: 해방 블록 그림(blockArt.json place + bake) 배치 = 다음 패치. 게임 규칙·밸런스·세이브 변화 없음.

## C.829 — API 키 대비 자동화 워크플로 (휴면) (GDD 17-5 v6.547, S-23)

사용자 지시(마스터AW 경유): "구독 사용량이 다 차면, 지금 개발 방식(마스터 세션 + 코딩 세션)을 API 키 과금으로 똑같이 이어 가려고 해. 지금 미리 깔아 두되, 키가 없으면 아무것도 돌지 않아야 해."

- **`.github/workflows/claude-master.yml`** — 라벨 `master` 이슈에 저장소 주인이 댓글 → `anthropics/claude-code-action@v1`(`claude-opus-5-5`, `--max-turns 40`, 20분). 규칙 = `docs/automation-api.md` '마스터 규칙' 구역을 `--append-system-prompt` 로. 코드 안 고침(contents: read), 작업 이슈(`task`) 만들고 `gh workflow run claude-task.yml` 로 시작.
- **`.github/workflows/claude-task.yml`** — 시작 = workflow_dispatch(마스터) · 주인이 `task` 라벨 · 주인이 task 이슈 댓글. 수정 → typecheck → test → balance:check → build → main 푸시(fetch → rebase → 재시도 3회, 번호는 푸시 직전 dev-log 끝 +1) → 같은 이슈에 보고. `--max-turns 120`, 60분, Playwright 크로미움 설치. 끝에서 ① main 이 `docs/` 밖으로 바뀌었으면 `gh workflow run pages.yml`(기본 토큰 푸시는 pages.yml 을 안 깨움) ② 본문 '마스터 이슈: #n' 의 마스터를 dispatch 로 깨움.
- **휴면**: gate 작업이 `secrets.ANTHROPIC_API_KEY != ''` 만 보고 끝 → 본 작업 '건너뜀'(실패 표시 없음, API 비용 0).
- **작성자 제한**: 댓글·라벨 이벤트는 `comment.user.login`/`sender.login` == `github.repository_owner` 일 때만(남의 댓글은 러너도 안 켜짐). 봇이 만든 작업은 이슈 이벤트가 아니라 workflow_dispatch(쓰기 권한 필요)로 시작 → 봇 라벨·봇 댓글엔 반응 안 함(중복·무한 반복 없음).
- **동시 실행**: 작업 = 같은 이슈는 job concurrency(`cancel-in-progress: false`), 저장소 전체 2개는 gate 가 앞선 실행 수를 세며 대기(먼저 온 순서, 60분 상한). concurrency 를 job 에 둬서 걸러진 남의 이벤트가 대기 중 실행을 밀어내지 못한다.
- **pages.yml 안 고침**(원래 있던 workflow_dispatch 사용, push 트리거 그대로). 게임 코드 변경 없음.
- **검증**: YAML 파싱·run 블록 `bash -n` 통과, 규칙 구역 금지 문자(따옴표·달러·백틱·역슬래시) 0. actionlint 는 이 환경에서 실행 불가(내려받은 바이너리 실행 차단)라 못 돌림. 실제 실행은 안 함(키 없음).
- **문서**: `docs/automation-api.md` 새로(전환 5단계·쓰는 법·되돌리기·비용·규칙), `docs/automation.md` 1장 한 줄, 기획서 v6.547 17-5 한 줄 + 20절.

## C.830 — 문서 구조: 기획서 주제별 분할 · 보관본 격리 (토큰 절약, GDD v6.548, S-23)

마스터AW 지시(사용자 지시): "큰 파일을 통째로 읽는 데 토큰이 가장 많이 들고 있어." — 문서만 바꾸는 패치(게임 코드 변경 없음).

- **보관본 격리** `git mv` → `docs/archive/`: `dev-log-archive.md`(2.5MB)·`GDD-archive-v5.md`(1.9MB)·`GDD-history.md`(289KB). 경로 글자 고침: CLAUDE.md·`docs/automation-history.md`·기획서 본문·`scripts/gdd-v6-check.py`(경로 문자열만). `.claude/settings.json` 에 `permissions.deny = Read(./docs/archive/**)`(model 그대로).
- **기획서 분할** `docs/gdd/` 21개 = 1~20절 + 부록 A(`##` 제목 단위, 글자 그대로). `docs/GDD.md`(772KB → 4KB) = 목차: 첫 줄 버전 · 파일·절·한 줄 설명 표 · 버전 올리는 법(버전 = GDD.md 첫 줄, 규칙 = 주제 파일 그 자리, 이력 = `docs/gdd/20-changelog.md`).
- **글자 수 확인**: 원본 390,724자 − 머리(차례 등) 932자 = 389,792자 = 주제 파일 21개 합 389,792자 — 이어 붙인 결과가 원본 본문과 바이트까지 같음(파이썬 비교).
- **CLAUDE.md** 맨 위 '파일 읽기 규칙' 절(archive 안 읽기·목차 → 주제 파일·큰 .ts 는 grep + 부분 읽기·dev-log 최근만·보고 짧게). 기존 규칙은 경로만 고침. `docs/automation.md` 5장 경로 + 1장 알림 한 줄(옛 GDD.md 를 고친 채 멈춘 세션은 리베이스 때 주제 파일에 다시 적용).
- **테스트 경로**: 기획서 문구를 읽는 테스트 14개(c543·c547·c551·c552·c554·c555·c557·c559·c561·c562·c563·c564·c565·c566)를 해당 주제 파일로(c561 은 8·14절 두 파일). 14개 127건 통과, typecheck·build 통과.
- 남김: `scripts/gdd-v6-check.py`(CI 밖 옛 v6 압축 검증)는 여전히 `docs/GDD.md` 를 본문으로 읽는다 — 다시 쓸 일이 생기면 `docs/gdd/*.md` 합본으로 고칠 것.

## C.831 — API 워크플로: dispatch 실행 주체 허용 (allowed_bots) (S-23)

마스터AW 실제 실행 확인: `gh workflow run` 으로 부른 실행은 actor = `github-actions[bot]` → claude-code-action 이 "Workflow initiated by non-human actor: github-actions (type: Bot). Add bot to allowed_bots list" 로 실패(run 48703470575·48703619730).

- `claude-master.yml`·`claude-task.yml` 의 claude-code-action 에 `allowed_bots: 'github-actions'` — 액션(`src/github/validation/actor.ts`)이 양쪽에서 `[bot]` 꼬리를 떼고 소문자로 비교하므로 이 값이 `github-actions[bot]` 와 맞는다. `'*'` 안 씀. 안전성은 그대로(gate 가 workflow_dispatch·저장소 주인 이벤트만 통과). YAML 파싱 확인, 게임 코드 변경 없음.

## C.832 — 펫 위치 재조정: 방·전투 발 높이 · 요루이치 방향 · 방 겹침 한도 · 공중 펫 높이 (GDD 9-4 v6.549, S-23)

사용자 "발 높이가 캐릭터랑 맞아야지 하. 그리고 요루이치는 걷는 방향이 왜 반대냐 아 진짜" · "나비 위치 이상함. 펫 위치 조정 다시" (작업 이슈 #3).

- **원인**: 방·전투 펫 높이 = 펫별 고정 dy(place.json) — 전투 칸은 방과 바닥 자리가 달라 땅 펫 발이 캐릭터보다 15~18px 아래, 챠피·미역대사는 25~46px 떠 있고 공중 펫 높이는 제각각. 요루이치는 facing(right)·flip 없음 → 방·전투에서 오른쪽을 보는데 전투 몸통박치기는 왼쪽(적 쪽)으로 튐.
- **높이** (`src/ui/bha/pet.ts` petLiftY): 몸 그림 픽셀(정지 모습)에서 자동 — 땅 펫 = 보이는 발바닥이 캐릭터 발바닥 줄(몸 기둥 열 맨 아래, 모험 걷기 C.806 과 같은 규칙), 공중 펫(air) = 몸 가운데가 머리(몸 기둥 맨 위) + 키 × airHeight(0.2, provisional) = 어깨~머리. 기본 그림 그대로인 펫은 첫 장의 실제 맨 아래 줄로(합집합 상자보다 1~2px 정확). 세로 축 hostAxisY(세로 폰 90° 회전 대응). 방·전투의 dy 는 이제 안 씀(모험 걷기 공중 펫만 dy).
- **방향**: facing 이 있는 펫은 방·전투에서도 캐릭터가 보는 쪽(charFacing) — petArt 가 처음부터 petWalkFlip 으로 반전(쿠카푸로는 원래 같은 결과, 요루이치만 바뀜). 방 펫 자리 셈도 실제 반전(data-flip)으로.
- **방 겹침 한도** (roomMaxOverlap 0.15, provisional): 펫 보이는 점 중 캐릭터 보이는 점과 겹친 몫이 넘으면 1px씩 오른쪽으로, 오른쪽 방 물건(붕옥 등, 펫 높이 띠에 걸친 것)을 가리기 직전에서 멈춤 — 종족 분기 없음. 방 물건 자리가 아직 안 잡혔으면 다음 맞춤에.
- 테스트 c832(데이터 provisional·방향·세로 축·분기 없음), c556·c819 문구 검사를 새 셈에 맞춤. 증명 `scripts/c832-proof.cjs` → `docs/captures/c832/` (펫 9종 × 전투·방 × 호로 0단계·사신 3단계 표 proof.json).
- 남김: 호로 방 쿠카푸로 겹침 25% — 붕옥 앞에서 멈춘 값(C.819 붕옥 안 가림 우선). 펫은 캐릭터 뒤 레이어라 몸에 가려지는 몫.

## C.833 — 붕옥 강화 팝업: 왼쪽 그림 키우기 · 중복 '세공' 라벨 제거 (GDD 12-3 v6.550, S-23)

마스터 검수(작업 이슈 #5, C.824 후속): "왼쪽 붕옥 그림이 너무 작다 → 칸의 60~70%" · "'세공'이 두 번 나온다 → 위 제목만".

- **그림 크기** 공용 `zoomIcon`(`src/ui/bha/enhancePopup.ts`): 그림 칸이 붙은 뒤 짧은 변 × `ZOOM_ICON_FILL`(0.68)을 넘지 않는 16(v2 도트 아이콘 viewBox)의 정수배 — 1배 844×390 에서 96px(37%) → 176px(67%), 픽셀 선명. 붕옥 팝업(`hogyokuView.ts`)이 씀.
- **라벨** 붕옥 팝업 그림 칸의 트랙 이름(`bha-wpzoom__t`) 삭제 — 트랙 이름은 오른쪽 제목(`bha-wpinfo__name`) 하나. 무기 팝업은 그대로(지시 범위 밖).
- **버튼 자리** [강화][일괄 강화] 전후·강화 뒤 모두 x 437/558 · y 299 · 폭 115 · 높이 44 (호로·사신, 무기 팝업과도 같음).
- **캡처** `docs/captures/c833/`(1배, `node scripts/c833-proof.cjs after`): hogyoku-hollow · hogyoku-shinigami · weapon-hollow-blade(비교) + before.json/after.json 수치. 게임 규칙·밸런스·세이브 변화 없음.

## C.834 — API 워크플로: 실패 때 오류 문구 알리기 (S-23)

마스터AW: API 마스터 run 48722486496·48723200524 가 1턴·$0·`is_error:true` 로 끝났는데 로그에 오류 문구가 없어 원인(크레딧·401 등)을 못 가림.

- `claude-master.yml`(액션에 `id: claude` 붙임)·`claude-task.yml` 에 `if: failure()` 단계 'API 오류 문구 알리기': 실행 기록(`steps.claude.outputs.execution_file`, 비었으면 기본 `$RUNNER_TEMP/claude-execution-output.json`)에서 마지막 result·마지막 assistant 텍스트만 각 앞 500자 → `::error::`, 그 이슈(마스터 = 마스터 이슈, 작업 = 작업 이슈)에 "API 오류: <앞 300자>" 댓글(`--body-file`). 대화 전체·파일 내용은 안 찍음(공개 로그), `show_full_output` 안 씀.
- 확인: YAML 파싱 + run 블록 `bash -n`. 게임 코드 변경 없음.
## C.835 — 복귀 보정: 그만두기로 사망 없음 · 튜토리얼 전투 귀환 = 튜토리얼 완료 아님 (GDD 7절·6절 v6.551, S-23)

마스터AW(C.826 캡처·표 통과 뒤, 사용자 규칙 '게임에 지장 생기면 안 돼'): "그만두기로 사망 금지" · "튜토리얼 귀환이 튜토리얼을 날리면 안 돼" · 버튼 이름은 그대로([귀환]/[그만두기]).

- **① 사망 없음**: `recordRankBattle`·`recordAscension` 에 `quit` 인자 — [그만두기] 길(`onRankEnd(s, true)`·`onAscensionEnd(s, true)`)은 `dieIfDyingLost` 를 하지 않는다 → 빈사여도 죽지 않고 홈 체력 그대로(이 둘은 원래 체력을 건드리지 않음). 패배 기록·도전 소모는 그대로. 진짜 패배는 지금 규칙 그대로(빈사 패배 = 사망). 모험 [귀환]은 결과가 '귀환'(패배 아님)이라 `applyExpeditionEnd` 사망 길을 타지 않음 — 테스트로 확인.
- **② 튜토리얼 귀환**: `recordExpedition` — 튜토리얼 원정 + endReason 'abort' 면 'first-run' 완료·튜토리얼 보상 기록·튜토리얼 빈사 복귀/회복 안내를 하지 않는다. `firstRunPending` = 'first-run' 대기 && 런 기록이 모두 '튜토리얼 도중 귀환'(`isTutorialAbort`)뿐 → 다음 [모험]이 다시 첫 모험 튜토리얼(첫 흡수 보상 포함). 런 로그(원정 기록)는 그대로 남김 (provisional).
- **목록** `battleModes.ts` 규칙 글 3줄 갱신. 버튼 이름 그대로.
- **기획서** v6.551: 7절 일시정지 줄('복귀로는 절대 죽지 않는다') · 6절 중간 귀환 줄(튜토리얼 귀환 = 완료 아님) · 20절 한 줄.
- **테스트** `tests/c835.test.ts`(빈사 + 그만두기 → 생존·체력 그대로 / 빈사 + 진짜 패배 → 사망 · 아란칼화 · 모험 귀환 사망 없음 · 튜토리얼 귀환 뒤 firstRunPending 그대로·보상 없음·회복 안내 없음 · 끝까지 하면 완료) · c826 단언 갱신.
- 화면 모양 변화 없음(캡처 없음 — C.826 캡처 그대로). 밸런스·세이브 형식 변화 없음.

## C.836 — 목표 버튼 줄 공용 부품 `bulkPick` — 무기·붕옥 일괄 강화 창과 펫 강화 창이 같은 부품 (S-23)

마스터AW 지시(2026-12-11): C.820 펫 강화 창도 공용 일괄 강화 창과 같은 부품으로 맞춘다(붕옥 강화를 장비 강화 흐름으로 바꾼 C.824 의 이어짐).

- `src/ui/bha/bulkEnhance.ts`: 목표 버튼 줄 [<<][<10][<] +n [>][10>][>>](한도 쪽 3개 흐림)을 `bulkPick({ value, min, max, fmt?, label?, aria?, onChange })` 하나로 뺌. `bulkEnhanceDialog`(무기 부위·붕옥 트랙)도 이것을 씀.
- `src/ui/petView.ts` `openPetBulk`: 축(펫 공격력·공격 속도·고유 특성)마다 직접 만들던 버튼 줄 → `bulkPick`(aria 앞말 = 축 이름, 최소 = 지금 단계). 창 틀(itemDialog '펫 강화' · [취소][강화] · 합계 골드 줄)은 C.820 그대로 — 펫은 한 창에 축 3개를 함께 올리는 창이라 무기·붕옥의 '칸 → 팝업' 단계는 없음(사용자 C.820 "펫 강화 버튼 만들어서, 누르면 그냥 일괄로 강화되게").
- 화면·규칙·밸런스·세이브 변화 없음. 테스트: c785(흐림 조건 줄 위치) · c820(펫 = bulkPick) 갱신 · c824 에 공용 확인 1개.
- **캡처** `docs/captures/c836/`(1배, 오류 0): 펫 강화 창 사신·호로 × 가로·세로(`{s,h}-{land,port}-2-pet-bulk`, `node scripts/c820-proof.cjs` — 10> · > 결과 C.820 과 같음) · 붕옥 일괄 강화 창 호로·사신(`hogyoku-*-4-bulk-max`, `node scripts/c824-proof.cjs after` — >> = 30강, C.824 와 같음).

## C.837 — 스토리 모험 짧게 · 보스방 앞 휴식 고정 삭제 · 휴식 칸 절반 (GDD 6-17 v6.552, S-23)

사용자 2026-12-14: "모험 너무 긺. … 1-1모험부터 20걸음 넘게 가잖아. 평균 한 15~20걸음정도로 잡고, 1챕터는 특히 더 짧게 해. 1-1은 바퀴도 2바퀴로 잡고, 한 7~8걸음 내로 끝내" · "보스방 전방은 체력회복인 무조건 나오진 않아도 될듯. 지금 체력회복 너무 많이 나옴".

- **걸음 = 한 바퀴 기준**(화면 'n/N바퀴 · m걸음'과 같은 단위 — 모험 전체 7~8걸음이면 바퀴당 3~4칸이라 강적·휴식 '출발 4걸음부터' 규칙이 깨짐). balance `adventure.stageMap.lapSteps`: 1-1 7 · 1-2 8 · 1-3 10 · 1-4 12 · 2-1 15 → 8-12 20(스테이지 순서대로 고르게, 옛 14~50·평균 31.4 → 평균 17.5). chapters.json 1-1·1-2 바퀴 1 → 2.
- `lapFights` = 옛 값 × 새 걸음 ÷ 옛 걸음(걸음당 전투 밀도 유지, 최소 2) — 전체 전투 칸 1998 → 1137.
- **휴식**: `bossRestAhead`(보스방 2~3칸 앞 휴식 고정) 삭제 · 외길 맵 휴식 가중치 `restWeight` 10(미로 14 대신) · 바퀴마다 최소 칸 `minPerLap` = 강적 1만(옛 휴식 ≥ 1 삭제). 굳힌 맵 휴식 칸: 걸음당 5.4% → 2.9% · 바퀴당 1.71 → 0.50 · 스테이지당 6.3 → 1.9 · 보스 앞 3칸 안 휴식 56/56 → 5/56. 무한 모험·사냥터 미로는 그대로.
- 맵 다시 굳힘(`scripts/build-story-maps.ts --rebuild`, 시드 소금 `line` → `line2`). 옛 맵 위 진행 중 판 = 시드가 달라 `reseatStoryBranch` 가 걸은 걸음만큼(끝방 앞까지) 새 맵에 옮겨 앉힘 — 1-1(옛 1바퀴 22걸음)·2-3·8-12 저장 → 복원 → 끝까지 클리어 확인. 세이브 형식 그대로.
- 측정 `scripts/c736-story-chain.ts --n=20 --upto=11`(갓 1단계 새 몸이 1-1 부터): 클리어 모험 분 1-1 3.9 → 2.2 · 1-2 3.3 → 2.2 · 2-1 4.1 → 2.0 · 2-3 4.1 → 2.5 · 2-7 3.4 → 2.9. **전투 수가 줄어 성장이 늦어짐** — 2-5 첫 시도 클리어 100 → 45%(출발 단계 4.0 → 3.4), 2-6 45%(평균 3.05번). 진화·보상 속도 보정은 마스터 판단 대기.
- 테스트 c746(걸음·휴식 규칙)·c736·c733(1-1 2바퀴) 맞춤. BALANCE_VERSION 268. 캡처 `docs/captures/c837/`(1배, `node scripts/c837-proof.cjs`): 1-1 1바퀴 · 1-4 2바퀴(보스방) · 2-1 1바퀴 전체 맵.

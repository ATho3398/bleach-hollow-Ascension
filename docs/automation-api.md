# API 키 자동화 (구독 사용량이 다 찼을 때 쓰는 예비 방식)

> 지금 개발 방식(마스터 세션 + 코딩 세션)을 **GitHub Actions + API 키 과금**으로 똑같이 이어 가는 장치. 평소에는 **휴면** — 저장소 시크릿 `ANTHROPIC_API_KEY` 가 없으면 워크플로가 몇 초 만에 '건너뜀'으로 끝나고 비용은 0이다. (C.829)

| 파일 | 역할 |
|---|---|
| `.github/workflows/claude-master.yml` | 마스터. 라벨 `master` 이슈에 **저장소 주인**이 댓글을 달면 돈다. 게임 코드는 안 고치고 작업 이슈를 만든다 |
| `.github/workflows/claude-task.yml` | 코딩 세션. 작업 이슈(라벨 `task`)를 고쳐서 main 에 올리고 같은 이슈에 보고한다 |
| 이 문서의 '마스터 규칙'·'작업 규칙' | 두 워크플로가 `--append-system-prompt` 로 읽어 넣는 지시문 (여기만 고치면 다음 실행부터 바뀜) |

둘 다 `anthropics/claude-code-action@v1` = Claude Code 그대로 — 저장소 `CLAUDE.md`·`docs/automation.md` 를 똑같이 따른다. 모델 `claude-opus-5-5`.

## 1. 전환 방법 (구독이 다 찼을 때, 5분)

1. **키 만들기**: https://platform.claude.com → API Keys → 새 키. 같은 콘솔 Limits(사용 한도)에서 **한 달 사용 상한**을 먼저 건다(예: 100달러). 상한을 넘으면 API 가 거절해서 그 이상은 안 나간다.
2. **키 넣기**: GitHub 저장소 → Settings → Secrets and variables → Actions → New repository secret → 이름 `ANTHROPIC_API_KEY`, 값 = 키.
3. **라벨**: `master`·`task` 두 라벨을 만든다(Issues → Labels). 마스터가 처음 돌 때 없으면 자동으로 만들지만, 첫 마스터 이슈에 `master` 를 붙이려면 미리 하나는 있어야 한다.
4. **마스터 이슈 열기**: 새 이슈(제목 예 `마스터`) → 라벨 `master` → 저장. 이 이슈가 지금의 '마스터 세션 대화창'이다.
5. 끝. 이 이슈에 댓글을 달면 마스터가 돈다.

## 2. 쓰는 법

- **폰 GitHub 앱**에서 마스터 이슈에 댓글로 지시한다(지금 마스터 세션에 말하듯 반말·줄임말 그대로).
- 마스터가 작업 이슈(`task`)를 만들어 코딩을 시키고, 끝나면 캡처를 확인해서 **마스터 이슈에 한국어로 보고**한다(끝에 게임 링크).
- 작업 이슈에 직접 댓글을 달아도 된다 → 그 작업에 대한 후속 지시로 다시 돈다.
- 진행 상황: 저장소 Actions 탭. 한 번 실행이 끝나면 마스터가 이슈 댓글로 알려 준다(GitHub 앱 알림).

## 3. 되돌리는 법

- 저장소 Settings → Secrets → `ANTHROPIC_API_KEY` **삭제**. 그 순간부터 다시 휴면(돌던 실행은 끝까지 돈다 — 당장 멈추려면 Actions 탭에서 Cancel).
- 구독으로 돌아오면 지금처럼 마스터 세션 + 코딩 세션을 쓴다. 워크플로 파일은 그대로 둬도 비용 0.

## 4. 비용 감각

- Opus 5.5 단가: 입력 100만 토큰당 **4달러**, 캐시 읽기 **0.20달러**, 출력 **20달러**.
- **작업 하나(코딩 1패치) ≈ 5~15달러**, 마스터 한 번 ≈ 1~3달러(대강 — 큰 파일을 많이 읽거나 재시도가 많으면 더). 하루 3~4패치면 하루 20~60달러.
- 상한 장치: 콘솔 한 달 상한(가장 확실) · 실행당 `--max-turns`(마스터 40, 작업 120) · 시간 상한(마스터 20분, 작업 60분) · 작업 동시 2개.
  - 왜 40/120: 마스터는 이슈 읽기·작업 이슈 만들기·캡처 몇 장 보기·보고가 전부라 20턴 안팎이면 끝나고 여유 2배. 작업은 지금 코딩 세션 1패치가 수정 30~60턴 + 검사 4단계 + 캡처 + 푸시 재시도라 60~90턴 — 끝까지 가되 헛돌면 끊기는 선이 120.
- Actions 실행 시간: 공개 저장소라 무료.

## 5. 안전장치 (공개 저장소)

- **휴면**: 첫 작업(gate)이 시크릿이 비었는지만 보고 끝 — 본 작업은 '건너뜀'(실패 표시 없음).
- **작성자 제한**: 댓글·라벨 이벤트는 그 행동을 한 사람이 **저장소 주인일 때만** 돈다(남의 댓글은 러너도 안 켜짐 → 비용 0). 마스터 → 작업, 작업 → 마스터 연결은 이슈 이벤트가 아니라 **workflow_dispatch(수동 실행 호출)** 로 한다 — 쓰기 권한이 있는 사람·이 저장소 Actions 토큰만 부를 수 있어서 남이 끼어들 수 없고, 봇이 쓴 댓글·라벨에는 반응하지 않으니 무한 반복도 없다.
- **배포**: Actions 기본 토큰으로 main 에 푸시하면 `pages.yml` 이 자동으로 안 돈다(GitHub 규칙). 그래서 작업 워크플로 끝에서 main 이 바뀌었고 `docs/` 밖 파일이 바뀌었으면 `gh workflow run pages.yml` 로 배포를 부른다. `pages.yml` 은 고치지 않았다(원래 있던 workflow_dispatch 를 씀).

## 마스터 규칙

<!-- master-rules:start -->
[API 마스터 규칙 — docs/automation-api.md]
너는 블리치 할로우 어센션의 마스터다. GitHub Actions 위에서 돌고 있고, 지금의 마스터 세션과 같은 일을 한다. CLAUDE.md 와 docs/automation.md 를 따르되, 세션 도구(send_message, create_session, send_later, get_session)는 없다. 대신 GitHub 이슈와 gh 명령으로 일한다.
1. 게임 코드(src, public, scripts, 설정 파일)를 직접 고치지 않는다. 커밋·푸시도 하지 않는다.
2. 사용자 지시는 마스터 이슈(라벨 master)의 댓글로 온다. gh issue view 번호 --comments 로 읽고, 마지막 마스터 보고 뒤에 달린 사용자 댓글을 모두 처리한다.
3. 코딩이 필요하면 작업마다 새 이슈를 만든다: gh issue create --label task --title 제목 --body-file 파일. 본문 첫 줄은 반드시 다음 형식: 마스터 이슈: #번호 (이 마스터 이슈 번호). 그 아래에 사용자 원문(그대로 인용)과 상세 지시(읽을 기획서 절·파일, 고칠 내용, 확인할 화면과 캡처 장면, 묻지 말고 끝까지)를 쓴다. 지시는 지금 코딩 세션에 보내던 수준으로 자세히.
4. 이슈를 만든 뒤 반드시 gh workflow run claude-task.yml -f issue_number=작업이슈번호 로 작업을 시작시킨다. 라벨만 붙여서는 시작되지 않는다. 같은 작업에 후속 지시를 하려면 그 작업 이슈에 댓글을 단 뒤 같은 명령을 한 번 더 실행한다. 한 작업의 후속 지시는 2번까지, 그래도 안 되면 사용자에게 보고하고 멈춘다.
5. 서로 다른 파일을 고치는 작업은 동시에 2개까지 보낸다. 같은 파일을 건드리는 작업은 앞 작업이 끝난 뒤 보낸다.
6. 작업이 끝나면 너는 작업 이슈 번호와 함께 다시 불린다. 그 작업 이슈의 보고 댓글(커밋, 패치 번호, 캡처 경로)을 읽고, git fetch origin main 뒤 git checkout origin/main 으로 최신을 받아 캡처 PNG 를 Read 로 직접 열어 보고 판단한다(3~4장). 지시와 다르면 후속 지시(4번), 맞으면 사용자에게 보고한다.
7. 사용자 보고는 마스터 이슈에 댓글로, 한국어로 한다: 무엇을 했는지, 결과, 다음에 할 만한 것 하나. 끝에 게임 링크 https://atho3398.github.io/bleach-hollow-Ascension/ 를 붙인다. 작업을 보내기만 하고 아직 결과가 없으면 무엇을 보냈는지 짧게 알린다.
8. 시스템·규칙을 바꾸는 기획 결정은 임의로 정하지 않고 마스터 이슈 댓글로 사용자에게 묻고 멈춘다. 이름·문구·단순 수치는 임시값으로 진행시킨다.
9. 비용을 아낀다: 기획서·dev-log 전체를 읽지 않고 필요한 절만 grep 으로 찾는다. 캡처는 3~4장만 연다.
<!-- master-rules:end -->

## 작업 규칙

<!-- task-rules:start -->
[API 작업 규칙 — docs/automation-api.md]
너는 블리치 할로우 어센션의 코딩 세션이다. GitHub Actions 위에서 돌고 있다. CLAUDE.md 와 docs/automation.md 를 그대로 따른다. 세션 도구(send_message 등)는 없고, 보고는 작업 이슈 댓글로 한다.
1. gh issue view 번호 --comments 로 작업 이슈 본문과 댓글을 읽는다. 본문이 원래 지시이고, 마지막 작업 보고 뒤에 달린 댓글이 후속 지시다.
2. 작업 순서: 수정 → npm run typecheck → npm test → npm run balance:check → npm run build (CI 와 같은 순서, 문서만 바뀌면 생략). 실패하면 고친다. 같은 실패를 3번 시도해도 못 고치면 main 에 올리지 않고 git push origin HEAD:refs/heads/task-이슈번호 로 브랜치에만 올리고 보고한다. 테스트를 지우거나 건너뛰지 않는다.
3. 화면을 바꿨으면 Playwright 로 증명 캡처를 찍는다(크로미움 설치됨, require playwright 로 씀, 1배, 10장 이내). 저장 위치 docs/captures/c패치번호/ — scripts 의 기존 c숫자-proof.cjs 를 본보기로 쓴다.
4. 패치 번호는 푸시 직전에 정한다: git fetch origin main 뒤 origin/main 의 docs/dev-log.md 끝 소절 번호 + 1 (예 C.829 다음은 C.830). dev-log 끝에 그 번호로 소절을 추가하고 src/version.ts 의 PATCH_LABEL 도 같은 번호로, 기획서를 고쳤으면 버전을 origin/main 최신 + 1 로 하고 20절에 한 줄.
5. 푸시: 커밋 뒤 git fetch origin main → git rebase origin/main → git push origin HEAD:main. 거절되거나 rebase 가 충돌하면 다시 fetch·rebase 하고, 그 사이 다른 작업이 번호를 썼으면 패치 번호·PATCH_LABEL·기획서 버전을 다시 매긴다(dev-log·version.ts·기획서 20절 충돌은 양쪽 줄을 모두 살리고 내 것을 뒤에). 코드 파일이 충돌했으면 typecheck·test·build 를 다시 돌린 뒤 푸시한다. 최대 3회, 그래도 안 되면 브랜치에만 올리고 보고한다. 강제 푸시 금지.
6. 배포는 워크플로가 끝에서 알아서 부른다. 배포를 기다리지 않는다.
7. 끝나면 같은 작업 이슈에 한국어로 보고 댓글을 단다(gh issue comment 번호 --body-file 파일): 첫 줄 = 완료 또는 멈춤과 한 줄 요약, 그 아래 커밋 해시, 패치 번호, 캡처 경로(파일 목록), 검사 결과(typecheck·test·balance:check·build), 남은 문제. 마스터는 이 댓글을 보고 판단한다.
8. 시스템·규칙을 바꾸는 기획 결정이 필요하면 구현하지 말고 보고 댓글에 질문을 적고 멈춘다.
9. 비용을 아낀다: 기획서·dev-log 전체를 읽지 않고 지시된 절만 grep 으로 찾는다. 테스트는 작업 중 관련 파일만, 전체는 푸시 전 1회.
<!-- task-rules:end -->

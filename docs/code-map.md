# 코드 지도 — 무엇을 고치려면 어느 파일

먼저 이 표에서 파일을 고르고 그 파일만 읽는다. 새 코드는 진입점이 아니라 아래 폴더의 맞는 파일에 넣는다(한 파일 600줄 이하).

## 화면 (`src/ui/`)

진입점(`app.ts`·`battleView.ts`·`attackFx.ts`·`expeditionView.ts`·`lcdScreens.ts`)은 얇다: 다른 파일은 계속 진입점에서 import 하고, 내용은 폴더 안에 있다.

### 화면 흐름 — `src/ui/app/` (진입점 `app.ts`)

| 고칠 것 | 파일 |
|---|---|
| 처음 화면·세이브 슬롯·종족·이름·설정 열기 | `title.ts` |
| 방·온천·시장·월드맵 | `home.ts` |
| 붕옥·융합·수련·환생·출발 전 확인 | `growth.ts` |
| 챕터 맵·모험 배치·무한 모험 | `adventure.ts` |
| 탑·요일던전·보스전·레이드 | `special.ts` |
| 첫 모험·이어 하기·모험 중 전투 열기 | `battle.ts` |
| 모험 걷기 열기·진화 연출·결산 | `expedition.ts` |
| 승급전·각성전 | `rank.ts` |
| 테스트 모드·수련장 훈련 인형 | `testArena.ts` |
| 홈 도입·해금 안내·도움말 | `guides.ts` |
| 튜토리얼 회복 안내 / 건너뛰기 버튼 | `recover.ts` / `tutorialSkip.ts` |
| 저장·모험 중단 알림 / 클라우드·한 기기만 | `save.ts` / `cloud.ts` |
| 뒤로 버튼·화면 돌림 | `back.ts` |
| 화면 열기·재화 칩 / 놀던 시간·대기 보상 | `shell.ts` / `life.ts` |
| 저장소·화면 스택 / 켜는 순서 끝 | `core.ts` / `boot.ts` |
| 짧은 표기 | `labels.ts` |

### 전투 화면 — `src/ui/battle/` (진입점 `battleView.ts`)

| 고칠 것 | 파일 |
|---|---|
| 무대: 이름·상태 칩·체력 줄·몸 그림·펫 만들기 | `field.ts` |
| 아래 판·위 줄: 해방·막기·소모품·시간 만들기 | `panel.ts` |
| 체력·게이지·칩 값 그리기 | `hud.ts` |
| 블록 칸 그리기 | `tray.ts` |
| 누르기·끌기·단축키 | `input.ts` |
| 전투 사건 → 소리·숫자·연출 | `react.ts` |
| 숫자 띄우기·번쩍임 | `floats.ts` |
| 전투 튜토리얼 각본·안내 카드 | `script.ts` |
| 일시정지·앱 이탈 | `pause.ts` |
| 진행 고리·승패 창·조우 띠 | `loop.ts` |
| 블록 이름·기록 줄 글 / 옵션 타입 | `text.ts` / `options.ts` |

### 공격 연출 — `src/ui/attack/` (진입점 `attackFx.ts`)

| 고칠 것 | 파일 |
|---|---|
| 어떤 사건에 어떤 이펙트 | `cue.ts` |
| 타격 시각·동작 길이 | `timing.ts` |
| 돌진·맞음 계획 / 공격 줄 세우기 | `plan.ts` / `queue.ts` |
| 이펙트 하나 띄우기 / 공격 한 번 재생 | `spawn.ts` / `run.ts` |
| 전투 화면이 부르는 조작 / 타입·도형 | `driver.ts` / `types.ts` |

### 모험 걷기 — `src/ui/expedition/` (진입점 `expeditionView.ts`)

| 고칠 것 | 파일 |
|---|---|
| 걷기 시계·멈춤·전투로 넘어감 | `clock.ts` |
| 한 칸 걷기·도착한 칸 처리 | `steps.ts` |
| 위 상태 줄·걷는 그림 / 상태 칩 | `hud.ts` / `statChip.ts` |
| 숫자·막대 다시 그리기·미로 지도 | `paint.ts` |
| 갈림길·바퀴 끝 창 / 보물 상자·사건 창 | `sheets.ts` / `chest.ts` |
| 일시정지 창·모험 중단·가방 버튼 | `pause.ts` |
| 뒤로·첫 그리기 / 옵션·빠르기 | `start.ts` / `options.ts` |

### 상태·가방 — `src/ui/lcd/` (진입점 `lcdScreens.ts`)

| 고칠 것 | 파일 |
|---|---|
| 상태 화면(능력치·둥지·초월자 판) | `care.ts` |
| 가방 탭·장비 칸 | `chest.ts` |
| 소모품·재료·입장권 목록 / 갈래·카드 설명 | `items.ts` / `bagGroups.ts` |
| 물건 창·쓰기 연출 | `openItem.ts` |
| 특성 칸·펫 스킨 카드 | `traitLines.ts` |

### 나눈 화면 코드의 규칙

- `ctx.ts` = 그 화면이 함께 쓰는 값·함수의 타입. 여러 파일이 쓰는 `let` 은 `ctx.이름` 으로 읽고 쓴다. 한 파일만 쓰면 그 파일 안에 둔다.
- `install*`(app) · `setup*`(그 밖) 을 부르는 순서는 진입점에 있다. 타이머·이벤트가 걸리는 순서이므로 바꾸지 않는다.
- `setup*` 본문이 도는 동안에는 뒤 파일이 채우는 `ctx` 값을 읽지 않는다(누른 뒤 도는 함수 안에서는 괜찮다).
- 소스 글자를 보는 테스트는 `tests/helpers/uiSource.ts` 의 `uiSource('app')`(전체 글)·`uiFiles('app')`(파일 목록)를 쓴다. 폴더에 새 파일을 만들면 저절로 들어간다.

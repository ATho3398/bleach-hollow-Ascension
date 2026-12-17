## 2. 종족·설정 파일 원칙·구현 구조

### 2-1 원칙
- 호로·사신은 엔진을 그대로 같이 쓰고, 이름·외형·문구·일부 규칙만 종족 설정 파일 `src/data/factions/<종족>.json` 에서 달라진다 (v5 0·10장)
- 무엇을 만들든 '엔진인가, 종족 설정인가'를 먼저 가른다. 코드에 종족 id 분기를 쓰지 않는다(`if (faction === 'hollow')` 금지). 보스 id·진화체 id·속성으로 가르는 분기도 두지 않고 데이터의 필드로 판별한다 (v5 10·25·39·101장)
- 3번째 종족(예: 퀸시)은 json 파일 하나로 추가된다. 종족 설정은 폴더에서 자동 수집(파일 이름 순)하고, id 중복·필수 필드 누락이면 파일 이름과 함께 멈춘다 (v5 10·88장)
- 화면 글자에 종족 이름(둥지·먹이 등)을 직접 적지 않는다. 종족 설정에서 읽고 조사(이/가·을/를)는 자동 처리한다. 종족 설정이 없는 공용 글은 중립 낱말('음식' 등)을 쓴다 (v5 157·176장)
- 값이 두 종족 같아도 종족마다 달라질 수 있는 것은 설정 칸으로 둔다(시장·온천·특수던전·탑 이름, 장비 칸 이름 등) (v5 36·130·241장)
- 이름·수치는 모두 데이터·설정에 둔다. 진화체·계통 수가 바뀌어도 엔진은 그대로 돌아야 한다 (v5 4장)

### 2-2 종족 설정에 두는 것
- 기본: id·이름·테마(`theme` → 루트 클래스 `bha-<테마>`)·로고(`logo`)·상징(`emblem`)·탄생 연출(`birthFx`)·종족 고르기 문구(`tagline`·`pickNote` — 지금 화면에는 안 그림, 14절) (v5 15·50·74·96·241장)
- 단계·등급: `tierNames` 4칸(호로·길리안·아쥬커스·바스트로데 / 혼백·영술원 학생·평대원·수석 대원), `rankNames`·`unrankedName`(무번호/무석)·`rankBattleName`(번호 쟁탈전/진급 시험)·결과 문구, 등급 방식(11절) (v5 21·126·142장)
- 전투·블록: 블록·역할·체인 표시 이름, 계열 `families`(id 는 종족 중립 family-a/b/c — 표시 이름·분류·단계 기술 이름·몸동작 `motion`·고정 동작 `rigMotion`·효과 `fx`·도트 연출 `pixelFx`, 몸마다 `byBody`), 난이도 문구 `difficulty` (v5 17·19·20·32·118·181·230장)
- 육성: 흡수 이름 `absorbActionName`·갈래 이름 `absorbModeNames`, 슬롯 위치(호로 본체 body / 사신 참백도 zanpakuto), 외형 변화(호로 있음 / 사신 없음), 리스크 이름 `riskGaugeName`·`frenzyName`, 패배 상태 이름, 해방 `liberation`·아란칼화/만해 구상화 `ascension`·환생·수련 `training` (v5 4·10·22·102·134·158·198장)
- 외형: 시작 외형 `startLooks`, 단계·진화체 외형 표 `tierLooks`·`formLooks`, 특별 모습 `specialLooks`, 성별 갈림 단계 `genderLookFromTier`(호로는 아란칼부터 / 사신은 1단계부터), 속성 색 꼬리 `elementSuffix`, 걷기 동작 `walkAnim` (v5 17·51·53·54·114·240·241장)
- 장소·방: 둥지/대원실 이름, 방 `room`(바닥·물건 배치·물건 이름·말풍선 문구), 월드맵 `worldmap`, 시장 `market`, 사냥터 `huntingGrounds`(이름·배경), 등급전·보스전 무대 `arenaBg`, 탑 이름 (v5 16·24·34·36·95·175장)
- 돌봄·물건: 돌보기 이름 `nestActionsShort`(두 종족 '식사'), 먹이 묶음 이름 `foodGroupName`(두 종족 '식량')·먹이 이름은 공통 `foods/names.json`(종족 `foodNames` 는 선택 덮어쓰기, v6.438), 장비 칸 이름 `gearSlotNames`·`gearScreen`, 펫 이름 `petNames`, 꾸밈 이름·말풍선 팩 `cosmetics` (v5 25·90·108·176·235·243장)
- 종족 공용 데이터(종족 설정 밖): 적·보스·속성·진화체 특성·물공 블록·해방 이름표(`releases.json`)·초월자·먹이 공통 이름. 종족별 이름이 필요하면 그 데이터 안에 종족 키로 둔다. 스토리 대사만 종족별 파일(`src/data/story/<종족>/`) (v5 20·22·25·39·49·198·235장)
- 종족 전용 장비·칭호는 데이터의 `factions` 필드로 가른다(장비는 지금 모두 공용, 구조만 있음) (v5 49·241장)

### 2-3 폴더 구조
- `src/engine/` 종족 무관 공통 로직 — 루프·모험(expedition/)·전투(combat/, 고정 틱)·흡수(absorb/)·리스크·진화(evolution/)·등급(rank/)·칭호(titles/)·수련(training/)·런 로그(`runLog.ts`)·탑·초월·테스트 모드 (v5 10·22·36·38장)
- `src/data/` 데이터 — factions/(종족 설정)·enemies/(두 종족 공유 적 테이블)·bosses/·traits/(표현 글만 종족별)·tiles/(종족별 스킨)·titles/(등급·히든 등급·특별 태그 + 조건 칸)·elements/·evolution/·transcendents/·story/·foods/·gear/·pets/·skins/·help/(설명 문구 공용 파일) 등 (v5 10·20·25·39·111장)
- `src/ui/` 화면(외부 라이브러리 없이 DOM/CSS), `src/ui/bha/` 디자인 시스템(토큰·테마·컴포넌트 CSS·아이콘·글꼴)과 공용 DOM 헬퍼(`dom.ts`). 화면 전용 헬퍼는 `src/ui/bha/<영역>.ts`. 테스트 모드 화면은 `src/ui/testMode*.ts` 한곳에 (v5 15·38장)
- `src/config/balance.ts` 밸런스 수치 전부 · `src/game.ts` 게임 상태·세이브 구조(런 로그 포함, 16절) · `src/version.ts` 패치·단계 표시(`PATCH_LABEL`·`STAGE_LABEL`) · `src/cloudSave.ts` 등 로그인·클라우드 저장(16절) (v5 10·196장)
- `docs/` — `GDD.md`(유일한 기획서)·`dev-log.md`(패치 기록, 옛 것은 `archive/dev-log-archive.md`)·`automation.md`(세션 운영)·`text-style.md`(문구 규칙)·`design/bha-design/`(디자인 원본, 수정 금지)·`reference/`(원작 이름 제외 목록)·`drafts/`(사용자 확인용 초안). `public/art/`·`public/fx/` 그림·이펙트, `scripts/` 개발 도구(17절), `tests/` 테스트 (v5 10·12·185장)

### 2-4 수치·임시값·운영
- 밸런스 수치는 모두 `src/config/balance.ts` 에 두고, 수치를 바꾸면 `BALANCE_VERSION` 을 올린다 (v5 10장)
- 적 체력·공격력은 절대값이 아니라 `hpInAttacks`·`attackInAttacks`(그 난이도 권장 단계 플레이어의 기본 공격 N회 분량)로 적는다. 내 능력치는 절대값이라 진화하면 실제로 강해진다(7절) (v5 25·32장)
- 임시값은 balance.ts 의 `provisional` 구역과 `provisional` 표시가 붙은 데이터에만 두고 확정이라고 쓰지 않는다. 사신 임시 이름·가칭 이름은 종족 설정 값만 바꾸면 되게 둔다. '임시'·'(가칭)'·'미정'·기획 장 번호 같은 개발용 표시는 화면에 띄우지 않는다 — 테스트 모드 포함(18절, v6.496·v6.500) (v5 14·15·100·241장)
- 밸런스 숫자는 마스터·코딩 세션이 정하고 사용자에게는 기획·아이디어만 묻는다. 스킬을 다 짤 때까지 밸런스 보정은 하지 않고, 점검 기준이 깨지면 기준만 갱신해 전후를 기록한다 (v5 59·101·210장)
- 기획이 바뀌면 코드와 기획서를 같이 고친다. 사용자가 직접 지시한 수정은 큰 묶음에 가두지 않고 먼저 적용한다. 화면 배치·진입 경로를 바꾸기 전에 기획서에서 그 화면 이름을 찾아 사용자 결정을 확인한다 (v5 136·223장)
- 세션 운영·모델 선택·보고 절차는 `docs/automation.md` 를 따른다(이 문서에는 적지 않음) (v5 13장)


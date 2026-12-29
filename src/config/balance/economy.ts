// 돈·상점 — 팔기·영옥·뽑기·특성 상점·떠돌이 상인·먹이·노력치 책·출정품 (GDD 5절)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

import { patchTree } from '../patch/runtime';

export const ECONOMY = {
  /** 판매 (GDD 5-7, 사용자 확정 2026-12-24 "판매금액은 구매금액의 1/5"): 살 수 있는 모든 물건 = 가장 싼 정가(상점·우라하라·모험 상인, 묶음은 1개 값) × shopRate(내림, 최소 1) — 계산은 engine/sellPrice.ts.
   *  예외 비율은 두지 않는다. prices·engrave = 어디서도 안 파는 물건만(provisional), 파는 곳이 없는 전설 장비 = gear.sellLegendary.
   *  음식 순서 = 보급 < 일반 < 특식, 진상품(relic) 최고 (tests/sell-fifth.test.ts).
   *  jadeToGold: 영옥으로 산 물건을 팔 때 영옥 1 = 골드 n (지금 영옥 물건은 전부 영구 해금이라 팔 수 없음 — 표만). confirmAt: 한 번에 이 골드 이상이면 확인 창 */
  sell: {
    shopRate: 0.2,
    prices: { 'food-tutorial': 1, 'food-orihime': 1200 } as Record<string, number>,
    engrave: { normal: 5000 } as Record<string, number>, // 노말 각인석은 뽑기로만 나온다 (강화해도 등급 값 그대로)
    jadeToGold: 10,
    confirmAt: 1001, // 1000 → 1001: 노말 장비 1개(1,000)는 바로 팔린다 (C.977, provisional)
  },
  // ── 먹이 = 전리품 (GDD 23-1, 수치 provisional): 먹이 5종 개수제, 슬롯 공유 자원 ──
  food: {
    // 종류별 보관 상한(옛 cap 9)·넘침 골드(옛 overflowGoldRate 0.2)는 GDD v6.005 에서 삭제 — 먹이는 무제한 보관
    /** 새 게임 시작 지급 (기존 세이브 마이그레이션도 이 값) */
    start: {} as Record<string, number>, // 새 게임 먹이 없음: 싸구려 간식 5(옛 시작 지급 → GDD v6.005 빈사 치료 뒤 cureFood)는 C.613 에 삭제(GDD v6.329 사용자 "그거 왜 빈사치료 보상으로 줌? 주지 마"), 일반 먹이는 첫 끼니 뒤 tutorialRecover.rewardEach (GDD 245장 2)
    /** 일반 적을 이기면 이 확률로 1개 (종류 가중치) */
    normalDropChance: 0.5,
    normalTable: { basic: 10, hearty: 10, sushi: 10, fizz: 10, mushroom: 10, roast: 10 } as Record<string, number>, // C.387 (GDD 235장): 일반 6종 같은 비율 (옛 간식 50·고기 35·사냥감 15)
    /** 강적을 이기면 확정 1개 + 이 확률로 1개 더 */
    eliteExtraChance: 0.3,
    eliteTable: { basic: 10, hearty: 10, sushi: 10, fizz: 10, mushroom: 10, roast: 10, tonic: 5, elixir: 5, relic: 5, flesh: 5, purify: 5 } as Record<string, number>, // C.391: 특식 6종. C.387 (GDD 235장 1): 특식은 강적부터 약 25% (옛 사냥감 40·보양 40·잔치 20)
    /** 휴식 타일을 지나면 간식 +이 값 */
    restSnack: 1,
    /** 막힘 방지: 원정에서 돌아왔을 때 먹이가 하나도 없으면 간식 이만큼 */
    fallbackSnack: 2,
  },
  /** 특수던전 요일던전·보스전 (GDD 6-16 v6.017 → v6.246 구색 개편, C.427·C.564 — 마스터 추천안, 전부 provisional). 주 초기화 = 매주 resetWeekday(1 = 월요일) resetHourKst 시(KST), 날 바뀜 = 매일 resetHourKst 시(KST).
   *  요일던전(C.564, 옛 주간던전) = 던전 7개, 던전마다 하루 daily.entries 회(옛 주 3회 대체), 한 입장 = battles 순서 전투(체력 이어감).
   *   붕옥 재료 던전 3개(세공·정제·주입 = 트랙 id)는 hogyokuDays 요일(0 = 일요일)에만 + allOpenDay(일요일)는 셋 다 — 보상 = 그 재료 material[★−1] + 골드 goldPerStar × ★.
   *   골드 던전 = 골드 gold.goldPerStar × ★ · 장비 던전 = gear.kinds 중 1개(등급표 gear.grades = provisional.gear.dropGrades 의 키) · 장신구 던전 = 장신구 1개(accessory.grades) · 장비 재료 던전 = 재료 22종 중 gearMat.count[★−1] 개(쓰임은 GDD 5절 U-21 [미정]).
   *  보스전 = 보스마다 주 boss.entries 회, 보상 = 재료 세 종 각 materialEach[★−1] + 골드. 입장 때 횟수 차감(실패도 차감).
   *  적 세기 = 탑처럼 ★ 배율(difficultyEnemyScale) × enemyScale — 기준 = 그 ★ 권장 단계(hpInAttacks 규칙) */
  /** 노력치 초기화권·노력치 책 (GDD 8-1 v6.266, C.582 — 사용자 2026-11-30, 전부 provisional): 둥지(가방)에서만 쓴다.
   *  resets = 초기화권 품목 id → 상점 기타 탭 값(골드)·한 장이 깎는 노력치(고른 능력치 하나, 0 아래로 안 감, 상한 밖 몫·계승분은 안 깎음).
   *  bookEv = 책 한 권이 올리는 그 능력치 노력치(상한을 넘겨서는 안 오름). drops = 승리 보상에 책 1권이 붙을 확률(능력치는 무작위): bossRush 보스전 · raid 토벌전 */
  evItems: {
    resets: { 'ev-reset-1': { price: 5000, step: 1 }, 'ev-reset-10': { price: 40000, step: 10 } } as Record<string, { price: number; step: number }>,
    /** 노력치 전체 초기화권 (코딩393, GDD 8-1 v6.413 — 사용자 2026-12-07 "특성이랑 노력치 관련 초기화권 만들어"): 한 장 = 모든 능력치의 노력치 0(상한 밖 노력치·계승분은 그대로). 골드 상점 값 없음(영옥 상점·대장장이) */
    resetAll: 'ev-reset-all',
    /** 특성 초기화권 (코딩393, GDD 8-6 v6.413 U-22 해제): 한 장 = 고른 특성 칸 1개 비우기(v6.416 확정 — 옛 '다시 뽑기' 취소) */
    traitReset: 'trait-reset',
    bookEv: 10,
    drops: { bossRush: 0.12, raid: 0.2 },
  },
  /** 영옥 상점 소모품 탭 (코딩393, GDD 5-3 v6.413 — 사용자 2026-12-07 "영옥으로 스킨이랑 초기화권같은 소모템 구매하게 하자", 기획D level-design-1205 ⑥장 — 값 전부 provisional):
   *  품목 id → 영옥 값 price · 한 번에 받는 수 amount (가방 물건 = shared.items · 입장권 = 지금 트랙 입장권 · 수련권 = 지금 트랙 수련권). 노력치 −1·책·장비·붕옥 재료는 안 판다(5-1 '팔지 않는 것').
   *  값 근거 = 스테이지 영옥 56~112: 스킨 하나(30) ≈ 챕터 3~4개, 초기화권 하나 ≈ 스테이지 3개 — 꾸밈과 편의를 다 사기엔 모자라게 */
  jadeShop: {
    'ev-reset-10': { price: 3, amount: 1 },
    'ev-reset-all': { price: 15, amount: 1 },
    'trait-reset': { price: 10, amount: 1 },
    'ticket-daily': { price: 2, amount: 1 },
    'ticket-boss': { price: 4, amount: 1 },
    'ticket-raid': { price: 6, amount: 1 },
    'training-ticket': { price: 3, amount: 3 },
  } as Record<string, { price: number; amount: number }>,
  /** 특성 상점 탈착 특성 (GDD 150장 3·4, C.227, provisional — 사용자 초안 오면 교체): 골드 가격 · 효과(dealt 주는 피해 +, taken 받는 피해 −, maxHp 최대 체력 +, blockCrit 블록 치명 +%p).
   *  한 번 사면 계속 보유(중복 구매 없음), 진화 특성과 같은 특성 칸의 빈 칸에 끼운다 */
    /** 뽑기 상점 (C.662, 사용자 2026-12-05 "특성 상점을 가챠 상점으로 바꾸고 특성도 뽑기로", provisional): 특성 뽑기 한 번 골드 — 아직 없는 탈착 특성 중 고르게 무작위 1개 */
  gacha: {
    traitDrawPrice: 100000,
    /** 10회 뽑기 확정 (GDD 5-3, 사용자 2026-12-22 "레어 이상 1개 확정 드랍", provisional): count 회 이상 뽑으면 tier 이상 1개. 모든 뽑기 공통 (engine/gachaTier.ts) */
    sure: { count: 10, tier: 2 },
    /** 특성 뽑기 티어 확률(%) 1~4 (GDD 5-6, 사용자 2026-12-22, provisional). 중복으로 나온다 — 티어 안에서는 같은 확률 */
    traitTiers: { 1: 60, 2: 27, 3: 11, 4: 2 } as Record<number, number>,
    /** 각인석 뽑기 (C.931, GDD 5-3 v6.649 — 사용자 2026-12-22 "각인석 뽑기 추가", provisional): 1회 값 · 등급 확률(%). 효과 6종은 같은 확률 */
      engraveDraw: { price: 100000, grades: { normal: 70, rare: 22, epic: 7, legendary: 1 } as Record<string, number> },
    /** 펫 공통 특성 뽑기 (GDD 5-3 — 사용자 2026-12-22 "펫 공통특성도 가챠상점에 추가해. 1뽑 1만원으로"): 1회 값 · 티어 확률(%, 티어 안에서는 같은 확률, provisional — 티어별 종류는 pets.common.tierOf). 같은 특성은 개수로 쌓인다 */
    petTraitDraw: { price: 10000, grades: { normal: 60, rare: 27, epic: 11, legendary: 2 } as Record<string, number> },
    /** 뽑기 종류(품목 kind) → 내는 재화. 'gold' = 골드 · 'jade' = 영옥 — 여기만 바꾸면 값·부족 문구·차감·기록이 따라간다 (C.931) */
    currency: { tileDraw: 'gold', traitDraw: 'gold', engraveDraw: 'gold', petTraitDraw: 'gold' } as Record<string, 'gold' | 'jade'>,
  },
  /** 특성 강화·판매 (GDD 5-6, 사용자 2026-12-22 "+1 강화할 때 재료가 같은 특성 이랑 골드", provisional): 같은 특성 1개 + 골드 gold[티어] × 다음 단계 → +1, 최대 maxPlus, 실패 없음.
   *  단계마다 기본 수치의 rate 만큼 +(고정 능력치는 단계마다 적어도 +1). brinkHeal = 벼랑 끝은 조건·횟수 대신 단계마다 발동 때 체력 회복. sell = 티어별 판매가(뽑아서 팔면 손해) */
  traitEnhance: { maxPlus: 5, rate: 0.1, brinkHeal: 0.02, gold: { 1: 10000, 2: 20000, 3: 50000, 4: 100000 } as Record<number, number>, sell: { 1: 3000, 2: 15000, 3: 40000, 4: 150000 } as Record<number, number> },
  /** 탈착 특성 23개 수치 (GDD 5-6, 사용자 2026-12-22 티어 4개 — 구성 확정·수치 provisional). 뽑기 값 = gacha.traitDrawPrice.
   *  조건부 효과 모양 = src/engine/combat/detachFx.ts DetachCombat. 측정 = scripts/detach-sim.ts */
  traitShop: {
    // 1티어 = 버리는 결과: 능력치 고정값
    might: { stat: { id: 'atk', add: 5 } },
    mind: { stat: { id: 'int', add: 5 } },
    guard: { stat: { id: 'def', add: 5 } },
    spirit: { stat: { id: 'spr', add: 5 } },
    life: { stat: { id: 'hp', add: 5 } },
    swift: { stat: { id: 'aspd', add: 5 } },
    rhythm: { stat: { id: 'bspd', add: 5 } },
    // 2티어 (옛 4종)
    sharpen: { dealt: 0.05 },
    shell: { taken: 0.07 },
    tough: { maxHp: 0.07 },
    focus: { blockCrit: 0.15 },
    quickhand: { aspd: 0.15 },
    quickflow: { bspd: 0.13 }, // 생성 간격이 0.1초 단위라 10~12% 는 결과가 같다
    biggame: { strong: 0.07 },
    opener: { opener: { seconds: 8, dealt: 0.17 } },
    // 3티어
    chainup: { chain3: 0.3 },
    vital: { critDmg: 0.5 },
    sidestep: { evade: 0.15 },
    holdout: { lowTaken: { below: 0.4, cut: 0.22 } },
    // 4티어
    endless: { flow: { every: 3 } },
    firststrike: { first: { mult: 1.5 } },
    perfect: { dealt: 0.07, taken: 0.07 },
    brink: { brink: { below: 0.6 } },
  } as Readonly<Record<string, import('../../engine/traitShop').DetachNums>>,
  /** 새 세이브 가방 시작 소모품 (GDD 134장 1, C.211): 빈사 구급상자 3개. 튜토리얼 회복 안내 구급상자는 따로 1개(recoverTutorial) — 안내가 끝나면 이 수만큼 남는다. 진행 중 세이브엔 소급 안 함 */
  // C.223 (GDD 145장 3): + 체력 회복 물건 반창고 3·붕대 2·회복약 1 (원정·전투 중에 쓴다)
  // C.406 (GDD 241-C 5): 상태이상 치료제 각 3개 — 구급상자 3(그대로) + 링거 3 · 에너지 드링크 3
  // GDD 245장 9: 상태이상 치료제 3종(구급상자·링거·에너지 드링크 각 3)은 시작 지급 삭제 → 튜토리얼 빈사 치료 뒤 tutorialRecover.cureReward
  // GDD v6.005: 반창고·붕대·회복약도 시작 지급 삭제 → tutorialRecover.cureReward (새 게임 가방은 빈 채로 시작)
  startItems: {} as Record<string, number>,
  /** 원정 전투 승리 골드 (GDD 25-5 의 골드 보상 배율이 기대는 바탕값, C.57 정한 것 — 23-4 얻는 곳 중 '원정' 자리). 강적 = 소굴·조합으로 나온 강적 */
  gold: { normal: 6, elite: 20 }, // C.917 (사용자 2026-12-17 "드랍 골드는 롤백시켜"): C.915 ×25 취소 — 옛 값
  /** 우라하라 (GDD 5-5, C.549 provisional — 사용자 2026-11-27 "모험하다가 한 스테이지당 1%? 확률로 우라하라 만나게 하고 … 모험 3바퀴째부턴 스테이지당 우라하라 만날 확률 높이고", 3% 값은 마스터 정함).
   *  자유 모험에서 길 한 칸에 들어설 때마다 meetChance(3바퀴째부터 meetChanceFromLap3)로 마주친다(펫 seekWanderer 배율을 곱함, 최대 1). 이미 와 있는 동안·튜토리얼·스토리는 안 굴린다.
   *  마주친 순간(실제 시각)부터 stayMinutes 분 동안 시장에 와 있고 그 뒤 떠난다(옛 C.140 '바퀴마다 perLap × k · 다음 원정 귀환 때 떠남'은 폐기).
   *  마주침 확인 창은 없다(C.558 — 걷기 화면 배경에서 인사 연출만, 옛 confirmSeconds 삭제).
   *  티어(화면에 안 보임) = tierWeights 로 뽑고, 품목 stockSize 개를 그 티어의 등급표(gradeWeights)로 뽑는다(같은 품목 중복 없음) */
  wanderer: {
    meetChance: 0.01,
    meetChanceFromLap3: 0.03,
    /** meetChanceFromLap3 를 쓰기 시작하는 바퀴 */
    meetFromLap: 3,
    stayMinutes: 15,
    stockSize: 7, // C.681 (사용자 2026-12-07 "한 7개정도 파는데, 같은 템 2개 나올수도 있음. 그냥 각 슬롯마다 계산 새로") — 옛 4
    tierWeights: [55, 30, 12, 3] as number[],
    /** 진행도 비례 티어 (C.681, 사용자 2026-12-07 "높은 던전 갈수록 더 높은 티어 나올 확률 높아지게", provisional): 만난 콘텐츠의 단계(지금 = 모험 ★ 1~5, 나중에 R 로 바꾸는 곳은 wandererTierWeights 한 함수)
     *  → 그 줄의 티어 1~4 % . ★2 = 옛 tierWeights 그대로, 근거 = ★ 하나마다 티어 3·4 몫을 대략 1.5~2배 */
    tierWeightsByLevel: [[70, 22, 7, 1], [55, 30, 12, 3], [40, 35, 18, 7], [28, 35, 25, 12], [18, 32, 30, 20]] as number[][],
    /** 티어별 품목 확률표 (C.681, GDD 5-5 — 사용자 2026-12-07 "티어 4개 … 품목에 각각 %를 메겨서" · "니맘대로 정해", provisional):
     *  묶음(items)마다 티어 1~4 의 % (pct) — 묶음 % 를 품목 수로 똑같이 나눈다. 네 티어 각각 합 100. 진열 stockSize 칸은 칸마다 이 표로 따로 굴린다(같은 품목 두 칸 가능).
     *  근거: 티어가 오를수록 약·작은 먹이·초기화권 −1 같은 소모품 몫을 줄이고 노력치 책·제련석 10개·설계도·영웅/전설 각인석·영웅 장비·영혼 정수·펫 알 몫을 올린다(옛 등급표 gradeWeights 의 흐름 그대로) */
    tierTable: [
      { items: ['w-med-cure', 'w-med-iv', 'w-med-energy', 'w-calm', 'w-wake', 'w-heal-patch', 'w-battle-potion', 'w-heal-salve'], pct: [29.2, 17.5, 6.3, 1.5] },
      { items: ['w-hp-potion'], pct: [2.4, 3.5, 3.6, 2.4] },
      { items: ['w-calm-deep', 'w-wake-deep'], pct: [4.8, 5.8, 4.7, 2.4] },
      { items: ['w-soul-elixir'], pct: [0, 0.6, 2.4, 3.6] },
      { items: ['w-snack-crate'], pct: [8.4, 7.0, 6.0, 4.8] }, // C.919: 옛 큰 식량 상자 몫(1.2·2.3·3.6·3.6)을 더함 — 티어 합 100 유지 (provisional)
      { items: ['w-hg-soul', 'w-hg-shard', 'w-hg-essence'], pct: [10.8, 9.4, 8.3, 6] },
      { items: ['w-ev-reset-1'], pct: [4.8, 3.5, 2.4, 1.2] },
      { items: ['w-ev-reset-10'], pct: [1.2, 2.3, 3.6, 3.6] },
      { items: ['w-ticket-daily', 'w-ticket-boss', 'w-ticket-raid'], pct: [10.8, 9.4, 6.5, 4.2] }, // C.685 코딩393: 티어 3·4 몫 0.6·1.2 → 특성 초기화권 줄
      { items: ['w-trait-reset'], pct: [0, 0, 0.6, 1.2] }, // C.685 코딩393 특성 초기화권 (GDD 5-5 v6.413 — 전설, 낮은 확률)
      { items: ['w-training-ticket'], pct: [4.8, 3.5, 2.4, 1.8] },
      { items: ['w-refine-5'], pct: [4.8, 4.7, 3.6, 2.4] },
      { items: ['w-refine-10'], pct: [0.6, 1.8, 3.6, 4.8] },
      { items: ['w-ev-book-hp', 'w-ev-book-atk', 'w-ev-book-int', 'w-ev-book-def', 'w-ev-book-spr', 'w-ev-book-aspd', 'w-ev-book-bspd'], pct: [2.5, 4.9, 8.3, 11] },
      { items: ['w-bp-armor-def', 'w-bp-armor-spr', 'w-bp-armor-both', 'w-bp-armor-hp', 'w-bp-armor-dodge', 'w-bp-acc-hp', 'w-bp-acc-atk', 'w-bp-acc-int', 'w-bp-acc-def', 'w-bp-acc-spr', 'w-bp-acc-allStat', 'w-bp-acc-el-normal', 'w-bp-acc-el-water', 'w-bp-acc-el-fire', 'w-bp-acc-el-earth', 'w-bp-acc-el-thunder', 'w-bp-acc-el-blood', 'w-bp-acc-el-poison', 'w-bp-acc-el-kyo', 'w-bp-acc-allElem', 'w-bp-acc-block', 'w-bp-acc-crit', 'w-bp-acc-motion'], pct: [1.3, 2.6, 5.2, 10.6] },
      { items: ['w-rare-tile-hunter-den', 'w-rare-tile-echo'], pct: [2.4, 3.5, 3.6, 2.4] },
      { items: ['w-pet-gold', 'w-pet-butterfly'], pct: [0, 0.6, 1.8, 3.6] },
      { items: ['w-gear-rare-armor-def', 'w-gear-rare-armor-spr', 'w-gear-rare-armor-both', 'w-gear-rare-armor-hp', 'w-gear-rare-armor-dodge', 'w-gear-rare-acc-hp', 'w-gear-rare-acc-atk', 'w-gear-rare-acc-int', 'w-gear-rare-acc-def', 'w-gear-rare-acc-spr', 'w-gear-rare-acc-allStat', 'w-gear-rare-acc-el-normal', 'w-gear-rare-acc-el-water', 'w-gear-rare-acc-el-fire', 'w-gear-rare-acc-el-earth', 'w-gear-rare-acc-el-thunder', 'w-gear-rare-acc-el-blood', 'w-gear-rare-acc-el-poison', 'w-gear-rare-acc-el-kyo', 'w-gear-rare-acc-allElem', 'w-gear-rare-acc-block', 'w-gear-rare-acc-crit', 'w-gear-rare-acc-motion'], pct: [4, 4.2, 3.1, 1.9] },
      { items: ['w-gear-epic-armor-def', 'w-gear-epic-armor-spr', 'w-gear-epic-armor-both', 'w-gear-epic-armor-hp', 'w-gear-epic-armor-dodge', 'w-gear-epic-acc-hp', 'w-gear-epic-acc-atk', 'w-gear-epic-acc-int', 'w-gear-epic-acc-def', 'w-gear-epic-acc-spr', 'w-gear-epic-acc-allStat', 'w-gear-epic-acc-el-normal', 'w-gear-epic-acc-el-water', 'w-gear-epic-acc-el-fire', 'w-gear-epic-acc-el-earth', 'w-gear-epic-acc-el-thunder', 'w-gear-epic-acc-el-blood', 'w-gear-epic-acc-el-poison', 'w-gear-epic-acc-el-kyo', 'w-gear-epic-acc-allElem', 'w-gear-epic-acc-block', 'w-gear-epic-acc-crit', 'w-gear-epic-acc-motion'], pct: [0, 2.3, 4.7, 6] },
      { items: ['w-engrave-aspd-rare', 'w-engrave-bspd-rare', 'w-engrave-atk-rare', 'w-engrave-int-rare', 'w-engrave-element-rare', 'w-engrave-blockShare-rare', 'w-engrave-startBlock-rare', 'w-engrave-opener-rare', 'w-engrave-hitHeal-rare', 'w-engrave-critNext-rare', 'w-engrave-alternate-rare', 'w-engrave-chainShield-rare', 'w-engrave-hurtBlock-rare', 'w-engrave-lowTaken-rare', 'w-engrave-voidGauge-rare', 'w-engrave-releaseHeal-rare', 'w-engrave-winCondition-rare', 'w-engrave-goldGain-rare'], pct: [7.2, 8.2, 7.1, 1.2] },
      { items: ['w-engrave-aspd-epic', 'w-engrave-bspd-epic', 'w-engrave-atk-epic', 'w-engrave-int-epic', 'w-engrave-element-epic', 'w-engrave-blockShare-epic', 'w-engrave-startBlock-epic', 'w-engrave-opener-epic', 'w-engrave-hitHeal-epic', 'w-engrave-critNext-epic', 'w-engrave-alternate-epic', 'w-engrave-chainShield-epic', 'w-engrave-hurtBlock-epic', 'w-engrave-lowTaken-epic', 'w-engrave-voidGauge-epic', 'w-engrave-releaseHeal-epic', 'w-engrave-winCondition-epic', 'w-engrave-goldGain-epic'], pct: [0, 4.7, 8.3, 11.7] },
      { items: ['w-engrave-aspd-legend', 'w-engrave-bspd-legend', 'w-engrave-atk-legend', 'w-engrave-int-legend', 'w-engrave-element-legend', 'w-engrave-blockShare-legend', 'w-engrave-startBlock-legend', 'w-engrave-opener-legend', 'w-engrave-hitHeal-legend', 'w-engrave-critNext-legend', 'w-engrave-alternate-legend', 'w-engrave-chainShield-legend', 'w-engrave-hurtBlock-legend', 'w-engrave-lowTaken-legend', 'w-engrave-voidGauge-legend', 'w-engrave-releaseHeal-legend', 'w-engrave-winCondition-legend', 'w-engrave-goldGain-legend'], pct: [0, 0, 2.4, 7.2] },
      { items: ['w-bp-lg-ouken', 'w-bp-lg-captain-haori', 'w-bp-lg-reiatsu-cloak', 'w-bp-lg-espada-robe', 'w-bp-lg-vandenreich-cloak', 'w-bp-lg-onmitsu-gaiters', 'w-bp-lg-sonido-claws', 'w-bp-lg-kenseikan', 'w-bp-lg-ginpaku', 'w-bp-lg-gikongan', 'w-bp-lg-medallion', 'w-bp-lg-substitute-badge', 'w-bp-lg-hair-bells', 'w-bp-lg-soul-king-body', 'w-bp-lg-chinei-yaku', 'w-bp-lg-super-armband', 'w-bp-lg-odd-dogi'], pct: [0, 0, 1.5, 4.5] }, // 전설 설계도 = 티어 3·4 에서만 (사용자 2026-12-07)
    ] as { items: string[]; pct: number[] }[],
    /** 티어(1~4)별 품목 등급 확률(%): normal · rare · epic · legendary */
    gradeWeights: [
      { normal: 70, rare: 30, epic: 0, legendary: 0 },
      { normal: 40, rare: 45, epic: 15, legendary: 0 },
      { normal: 15, rare: 40, epic: 37, legendary: 8 },
      { normal: 0, rare: 25, epic: 45, legendary: 30 },
    ] as Record<string, number>[],
    /** 첫 방문 (GDD 5-5 v6.333 '첫 마주침 → 우라하라 안내 + 첫 품목 고정·반값', C.618 — 사용자 "일단 임의로 고정시키고, 템값 반값"): 처음 마주친 방문의 품목 4칸은 무작위 대신 이 목록(등급마다 하나 —
     *  해금과 상관없이 바로 쓰는 것만: 작은 먹이 상자·깊은 정화제·큰 먹이 상자·영혼 정수), 값 = 정가 × priceRate 내림(최소 1). 두 번째 방문부터 무작위·정가 */
    firstVisit: { items: ['w-snack-crate', 'w-calm-deep', 'w-hp-potion', 'w-soul-elixir'] as string[], priceRate: 0.5 },
    /** 특별 품목 (상인 전용, 목록·이름·등급은 src/data/shop/wanderer.json): 골드 가격 · 효과량. 값 = C.972 (GDD 5-5 v6.686, 사용자 2026-12-24 "우라하라 상점에서 파는거 금액을 늘려야지", provisional) — 아래 옛 근거 줄보다 이 표가 기준 */
    items: {
        'w-snack-crate': { price: 1500, amount: 3 }, // C.972: 낱개 500 × 3 과 같음
      'w-calm-deep': { price: 7000, amount: 60 },
      'w-wake-deep': { price: 5500, amount: 60 },
      'w-training-ticket': { price: 5000, amount: 1 }, // C.681: 묶음 없이 1장 (옛 수련권 묶음 2장 160)
      'w-refine-5': { price: 15000, amount: 5 }, // C.681 제련석 1개 ≈ 60골드 (요일던전 ★1 장비 재료 던전 제련석 2개 ≈ 골드 던전 150골드 → 1개 75, 조금 낮게)
      'w-refine-10': { price: 28000, amount: 10 },
      'w-bp': { price: 100000, amount: 1 },
      'w-bp-legend': { price: 500000, amount: 1 }, // C.681 전설 설계도 15종 공통 값 (옛 우라하라 전설 장비 1500 그대로 — 사용자 "전설 설계도는 3티어이상에서만") // C.681 영웅 설계도 22종 공통 값 (옛 떠돌이 영웅 장비 700 보다 낮게 — 제작에 재료·골드가 더 든다)
      'w-rare-tile': { price: 150000, amount: 1 },
      'w-soul-elixir': { price: 50000, amount: 100 },
      'w-pet-egg': { price: 100000, amount: 1 },
      // 장비 (GDD 91장 2번, C.150): 품목 등급 = 장비 등급, 안 가진 종류 우선 없이 종류 무작위 1개 → 보관함 장비 탭
      // 체력 포션 (GDD 123장 4, C.198): 영웅 등급 = 드물게. 홈에서 먹으면 체력 가득 (전투 회복 물건과 별개)
      'w-hp-potion': { price: 15000, amount: 1 },
      'w-gear-rare': { price: 60000, amount: 1 },
      'w-gear-epic': { price: 150000, amount: 1 },
      // 각인석 (C.583, GDD 9-1 v6.269 — provisional): 품목 등급 = 각인석 등급, 효과 무작위 1개 → 가방(무기 각인 칸에 박는다)
        'w-engrave-rare': { price: 150000, amount: 1 },
        'w-engrave-epic': { price: 600000, amount: 1 },
        'w-engrave-legend': { price: 3000000, amount: 1 }, // C.939: 전설 300만 = 사용자 2026-12-22, 레어·영웅 = provisional(뽑기로 그 등급 하나를 얻는 평균 비용의 약 1/3)
      // 붕옥 재료 묶음 (GDD 12-3 v6.015, C.425): 사냥 밖 유일한 공급 — 몇 개씩 골드로
      'w-hg-soul': { price: 10000, amount: 20 },
      'w-hg-shard': { price: 10000, amount: 20 },
      'w-hg-essence': { price: 10000, amount: 20 },
      // 옛 소모품 상점 기타 탭 품목 → 우라하라 전용 (C.662, 사용자 2026-12-05 "기타에서 파는 애들도 소모품에선 아예 안팔게 하고. 우라하라에서만"): 값 = 옛 상점 값
      // 옛 소모품 상점 '약' 탭 물건 → 우라하라 전용 (C.664, 사용자 2026-12-05 "회복물건 탭 자체를 뺴"): 값 = 옛 상점 값 그대로, 한 칸 1개(보통 등급)
      'w-med-cure': { price: 100, amount: 1 }, // C.929: 소모품 상점 구급상자와 같게 1750 → 100(×25 예외, provisional). C.909·C.910: 소모품 상점 구급상자 값(nest.medicinePrices)과 같게 210 → 120 → 70
      'w-med-iv': { price: 5000, amount: 1 },
      'w-med-energy': { price: 5000, amount: 1 },
      'w-calm': { price: 4000, amount: 1 },
      'w-wake': { price: 3000, amount: 1 },
      'w-heal-patch': { price: 1500, amount: 1 },
      'w-battle-potion': { price: 3000, amount: 1 },
      'w-heal-salve': { price: 6000, amount: 1 },
      'w-ev-reset-1': { price: 5000, amount: 1 },
      'w-ev-reset-10': { price: 40000, amount: 1 },
      'w-ticket-daily': { price: 10000, amount: 1 },
      'w-ticket-boss': { price: 30000, amount: 1 },
      'w-ticket-raid': { price: 50000, amount: 1 },
      'w-trait-reset': { price: 200000, amount: 1 }, // 코딩393 특성 초기화권 (GDD 5-5 v6.413 — 전설 칸, 낮은 확률)
      'w-ev-book': { price: 100000, amount: 1 }, // C.582 노력치 책 무작위 1권 (GDD 8-1 v6.266 '우라하라 상점(비쌈)')
    } as Record<string, { price: number; amount: number }>,
  },
  /** 출정품 (GDD 241-D 5, C.400 provisional — 이름·수치 마스터 위임): 칸 slots 개(3단계 해금, 241-0). 모험 출발 때 끼운 것마다 1개 소모 → 그 원정 동안 효과.
   *  power = 내 공격 피해 + value · guard = 받는 피해 − value · drop = 먹이·장비·출정품 드롭 확률 × (1 + value). price = 상점 골드(판매가는 그 1/5, GDD 5-7).
   *  drop: 이긴 전투마다 dropChance[상대 등급] → 3종 고르게 1개 (가방 가득이면 없음) */
  sortie: {
    slots: 2,
    items: {
      'sortie-courage': { effect: 'power', value: 0.1, price: 2250 },
      'sortie-ironskin': { effect: 'guard', value: 0.1, price: 2250 },
      'sortie-luck': { effect: 'drop', value: 0.15, price: 3000 },
    } as Record<string, { effect: 'power' | 'guard' | 'drop'; value: number; price: number }>,
    dropChance: { normal: 0.02, elite: 0.08, boss: 0.25 } as Record<'normal' | 'elite' | 'boss', number>,
  },
} as const;

patchTree('balance/economy', ECONOMY); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)

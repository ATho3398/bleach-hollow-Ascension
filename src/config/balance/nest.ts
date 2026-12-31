// 둥지·돌봄·대기 보상·수련·튜토리얼·해금·테스트 모드 (GDD 3·13절)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

import { patchTree } from '../patch/runtime';

export const NEST = {
  // ── 수련 (GDD 8-9, 수치 provisional): 수련장 → 맡겨 두는 수련(session). 미니게임 4종목(games 부터)은 테스트 화면에서만 ──
  training: {
    /** 수련 완료에 필요한 수련치 */
    pointsToComplete: 60,
    /** 맡겨 두는 수련 (GDD 8-9 v6.725, 사용자 2026-12-31 — 전부 provisional) */
    session: {
      /** 능력치에 나눠 넣는 수련 점수 */
      allotPoints: 6,
      /** 수련 레벨별 한 회 시간(분) — 0레벨부터, 마지막 칸 = 최대 레벨 */
      minutesByLevel: [60, 50, 40, 30, 20, 10],
      /** 수련 레벨별 한 회 노력치 합계 (단계 배율 전). 4단계 흡수 1번 평균 5.0(evLastTierFill.refEvPerAbsorb)의 2 · 3.6 · 5.2 · 6.8 · 8.4 · 10번분 */
      evTotalByLevel: [10, 18, 26, 34, 42, 50],
      /** 한 회 수련치 */
      trainPoints: 4,
      /** 한 번에 이어 맡기는 최대 회 수 */
      maxRounds: 5,
      /** 한 회가 끝날 때 줄어드는 배부름 */
      fullnessCost: 20,
      /** 한 회가 끝날 때 줄어드는 컨디션 */
      conditionCost: 20,
      /** 수련 강화 한 번에 드는 수련권 */
      upgradeTickets: 3,
      /** 수련 강화 골드 (0→1 부터). 4단계 몸 스토리 모험 1시간 골드 약 11,000(scripts/c1011-gold-hour.ts)의 약 15분치 ~ 1시간 30분치 */
      upgradeGold: [3000, 6000, 9000, 13000, 17000],
    },
    /** 패배해도 얻는 수련치 */
    lossPoints: 1,
    /** 수련권 (GDD 216장 1·2, C.354 provisional): 귀환 지급·최대 개수 삭제 → 원정·탑에서 강적/보스를 잡으면 이 확률로 1장 (시드 굴림). 훈련 인형·테스트·등급전은 없음 */
    ticketDrop: { elite: 0.2, boss: 0.5 } as Record<'elite' | 'boss', number>,
    /** 이 컨디션 미만이면 수련 불가, 리스크가 이 값 이상이면 경고 */
    minCondition: 30,
    riskWarn: 80,
    /** 종목별 누적 승리가 이 값 이상이면 그 단계 (index 0 = 1단계) */
    levelWins: [0, 3, 6, 10],
    /** 종목별 승리 보상·비용 (22-4 표). 비용은 이기든 지든. ev = 노력치(상한까지만) */
    games: {
      duel: { points: 5, ev: { spr: 4 }, condition: -10, hunger: 0, risk: 5 },
      dodge: { points: 3, ev: { aspd: 5 }, condition: -15, hunger: 0, risk: 0 },
      clash: { points: 4, ev: { atk: 5 }, condition: -5, hunger: 15, risk: 0 },
      chain: { points: 3, ev: { hp: 5 }, condition: 0, hunger: 0, risk: 10, winHunger: -20 },
    } as Record<string, { points: number; ev: Record<string, number>; condition: number; hunger: number; risk: number; winHunger?: number }>,
    /** 본능 대결: 상대 게이지 hits 번 깎으면 승, misses 번 놓치면 패. 예고 간격(초), 받아치는 창(초, 단계별), 3단계부터 페이크 확률, 4단계 연속 공격 확률 */
    duel: { hits: 8, misses: 4, gapSeconds: [0.8, 2.0], windowSeconds: [1.0, 0.85, 0.72, 0.6], telegraphSeconds: [0.9, 0.75, 0.6, 0.5], fakeChance: [0, 0, 0.3, 0.35], doubleChance: [0, 0, 0, 0.35],
      /** 연속 공격 두 번째 예고까지 간격(초), 페이크가 바뀌는 시점(예고 시간 대비 비율) — C.139 엔진에서 옮김(값 그대로) */
      doubleGapSeconds: 0.35, fakeAtShare: 0.55 },
    /** 탄막 피하기: 버틸 시간(초), 맞으면 패배하는 횟수, 탄 간격(초, 단계별), 탄이 화면을 건너는 시간(초, 단계별) */
    dodge: { seconds: 30, hitsToLose: 3, spawnSeconds: [1.1, 0.95, 0.8, 0.65], travelSeconds: [2.2, 1.9, 1.6, 1.35],
      /** 탄 간격 흔들림: 간격 × (base + 난수 × range) — C.139 엔진에서 옮김(값 그대로) */
      spawnJitter: { base: 0.8, range: 0.4 } },
    /** 칼날 맞대기: 판 수, 이길 성공 수, 표시 왕복 시간(초, 단계별 범위 — 매번 다름), 가운데 성공 구간 폭(막대 비율) */
    clash: { rounds: 5, toWin: 4, sweepSeconds: [[1.4, 2.0], [1.1, 1.7], [0.9, 1.4], [0.7, 1.2]], zoneWidth: [0.24, 0.2, 0.17, 0.14] },
    /** 먹이사슬: 제한 시간(초), 목표 점수, 칸 수, 먹잇감 +1 / 포식자 −3, 나타나 있는 시간(초, 단계별), 새로 나타나는 간격(초, 단계별), 포식자 비율 */
    chain: { seconds: 30, target: 12, cells: 9, preyScore: 1, predatorScore: -3, showSeconds: [1.3, 1.1, 0.95, 0.8], spawnSeconds: [1.0, 0.9, 0.8, 0.7], predatorShare: [0.3, 0.33, 0.36, 0.4],
      /** 첫 등장 시각(초), 등장 간격 흔들림 간격 × (base + 난수 × range) — C.139 엔진에서 옮김(값 그대로) */
      firstSpawnSeconds: 0.5, spawnJitter: { base: 0.8, range: 0.4 } },
  },
  /** 테스트 모드 전체 해금 때 장착 특성이 비어 있으면 채우는 역할 순서 (GDD 42장 2번). 그 몸 속성(없으면 노멀)의 보스 아닌 skill 특성. 칸이 더 있으면 공격으로 채운다 */
  testMode: {
    defaultTraitRoles: ['attack'] as string[], // C.136 (GDD 84장 7번): 막기·회복 속성 특성 삭제 — 공격만 (막기·회복은 기본 블록)
    fallbackElement: 'normal',
  },
  /** 첫 원정 튜토리얼 (GDD 67장, C.120, provisional): 고정 길 cell 번 칸에서 약한 적 1마리(체력·공격 배율), 첫 흡수 대신 모든 능력치 노력치 +statEv (1단계 상한 합 24·능력치당 12 안) */
  tutorialRun: { cell: 3, enemyHpMult: 0.6, enemyAttackMult: 0.5, statEv: 3 },
  /** 첫 원정 첫 전투 각본 (GDD 123장 5, C.199, provisional): 자동 공격 autoHits 대 → 강공격(막기) → autoHits2 대 → 못 막는 강공격(체력 leaveHpFraction 남김) → hurtHoldSeconds 동안 맞은 모습을 보여 준 뒤 설명 → 블록 1개 → afterSkillSeconds(누름·공격·적 피해 흐름) 뒤 같은 블록 chainLength 개(spawnGapSeconds 간격) → 쌓인 모습 stackHoldSeconds 뒤 → 체인으로 처치 → killSlowSeconds 슬로우·적 사라짐 뒤 흡수 화면(GDD 129장 3). 강공격 예고 castSeconds 초. 마무리 체인 피해는 동작·스킬 연출이 닿는 순간 들어가고, 화면이 알리지 않으면(헤드리스·연출 끔) chainHitMaxSeconds 뒤(GDD 146장 — 가장 긴 동작의 마지막 타격보다 길게) */
  tutorialScript: { autoHits: 3, autoHits2: 2, castSeconds: 1.5, leaveHpFraction: 0.12, afterSkillSeconds: 2, spawnGapSeconds: 0.35, chainLength: 3, hurtHoldSeconds: 1, stackHoldSeconds: 1, killSlowSeconds: 1.6, chainHitMaxSeconds: 1.6, libReadySeconds: 0.8, libHoldSeconds: 1.2 },
  // C.562 (GDD 13절 v6.243): 튜토리얼 각본 블록 계열은 종족 설정 tutorial.blockFamily(호로 탄·사신 참) — 옛 C.559 공통 키 blockFamily 'family-c' 삭제
  /** 튜토리얼 원정 뒤 회복 안내 (GDD 123장 5 수정 v5.280, C.199, provisional): 빈사로 복귀 → 구급상자 → (체력 포션 단계·potionTo 는 C.223 삭제, GDD 144장 4) → 온천에서 spaTo 까지(그만큼 온천 시간을 바로 흘림, 배부름 줄어듦) → 먹이 food 1개 = 배부름·체력 가득 */
  tutorialRecover: { spaTo: 1, food: 'tutorial' as const, rewardEach: 3, cureReward: { 'med-cure': 3, 'med-iv': 3, 'med-energy': 3, 'heal-patch': 3, 'battle-potion': 2, 'heal-salve': 1 } as Record<string, number> }, // GDD v6.005: 시작 가방 물건 전부(소모품·싸구려 간식) = 빈사 치료 뒤 // GDD 241-B 5: 안내 먹이 = 전용 '첫 끼니'(배부름 가득), 먹인 뒤 보상 = 일반 먹이 6종 각 rewardEach 개 (GDD 245장 2: 1 → 3 — 새 게임 시작 일반 먹이 지급을 이리로 옮김). 온천 spaTo = 체력 가득까지(245장 7 — 옛 0.8)
  /** 해금 흐름 (GDD 241-0 사용자 수정 v5.570, C.399, provisional): 진화마다 하나씩 열린다. tierIndex = 어느 트랙이든 그 단계에 닿은 적이 있으면(0 = 1단계), ascended = 해방 클리어(아란칼화/만해 구상화), rebirths = 환생 수. 한 번 열리면 영구(슬롯 공유).
   *  tiles = 지형 타일(2단계 — 옛 '첫 진화' 그대로) · gear = 장비(방어구 — 신발 삭제 C.657)·장비 상점 · battleItem = 전투 소모품 칸(2단계 — C.518 사용자 2026-11-22 "전투소모품은 2단겨 ㄱㄱ", 옛 3단계)
   *  · instinct = 본능 수련(4단계 — 이번 생에 할 수 있나는 liberation.minTierIndex 가 따로 본다, 같은 값으로 맞춘다) · rankBattle = 번호 쟁탈전(해방 클리어, C.1007 — 이번 생에 할 수 있나는 engine/rank rankUnlocked) · accessory = 장신구 3칸(해방 클리어) · pet = 펫·sortie = 출정품 칸(첫 환생) */
  unlocks: {
    tiles: { tierIndex: 1 }, gear: { tierIndex: 2 }, battleItem: { tierIndex: 1 }, instinct: { tierIndex: 3 }, rankBattle: { ascended: true }, accessory: { ascended: true }, smith: { ascended: true }, pet: { rebirths: 1 }, sortie: { rebirths: 1 },
    weapon: { tierIndex: 3 }, // C.595 (GDD 9-1 v6.298 사용자 2026-12-01 "무기는 바스트로데부터 열고"): 가방 무기 탭·무기 효과 = 4단계부터
  } as Record<'tiles' | 'gear' | 'battleItem' | 'instinct' | 'rankBattle' | 'accessory' | 'smith' | 'pet' | 'sortie' | 'weapon', { tierIndex: number } | { ascended: true } | { rebirths: number }>,
  /** 둥지 최소 버전(P2): 허기·컨디션 두 수치만 (GDD 7장) */
  nest: {
    startHunger: 20,
    startCondition: 80,
    /** 시간 흐름 허기 (GDD 24-1 → 102-1, provisional): 시간당 상승(켜 있든 꺼 있든), 복귀 말풍선을 띄우는 최소 상승량.
     *  원정 중간 저장이 있으면 멈춘다. C.175: 한 번 비운 사이 +60 상한(idleHungerMaxGain) 삭제 — 약 13시간이면 배부름 0 */
    /*  C.181 (GDD 109장 6): 7.5 → 5 — 먹이가 약 0.09배(고기 +3·사냥감 +5)라 한 번 와서 3개(+9~15) = 약 1.8~3시간, 하루 약 −120.
     *  100 → 쇠약(20 이하) 16시간, 밤 8시간 비우면 −40 이라 배부름 61 이상이면 아침에 쇠약 없음(7.5 면 −60 → 81 이상 필요) */
    idleHungerPerHour: 5,
    idleHungerNotice: 5,
    /** 돌봄 패널티 (GDD 102장, C.175 마스터 결정 provisional). 배부름 = 100 − 허기.
     *  conditionPerHour: 배부름 conditionBelowFullness 이하일 때만 컨디션 시간당 감소, 배부름 0 이면 ×2 (켜 있든 꺼 있든).
     *  (영압 안정도 시간당 감소 stabilityPerHour 2·stabilityDoubleBelow 30 은 C.391 GDD 239장 4 에서 삭제)
     *  weakAfterHours: 마지막으로 먹인 뒤 이 시간이 지나면 쇠약 (GDD 241-C 6) / tiredCondition: 그 값 이하가 되는 순간 피곤 — 먹인 뒤·수치를 넘긴 뒤 원정을 한 번 끝내거나 약으로만 풀린다.
     *  weakMaxHpCut: 쇠약 원정 전투 최대 체력 −20% (대기 보상 ×idle.weakenedRate). tiredSpawnSlow: 피곤 블록 생성 간격 +15%.
     *  collapseHours: 이만큼 미접속이면 빈사(옛 쓰러짐). 빈사가 된 순간부터 실제 시간 dyingBaseHours + 교감 × dyingHoursPerBond(교감 100 = 24시간) 안에 구급상자를 안 쓰면 사망 (GDD 102장 수정 v5.228).
     *  dying: 빈사 모험 — 최대 체력 × hpFraction(그 위로 회복 안 됨), 공격 속도·블록 생성 속도 × speedMult, 보상(골드·먹이·노력치) × rewardMult, 빈사에서 지면 사망.
     *  reviveEvLoss: 부활 노력치 손실 비율 — 교감 문턱별(높은 것부터) 줄어듦 */
    care: {
      conditionBelowFullness: 30,
      conditionPerHour: 4,
      /** C.406 (GDD 241-C 6): 쇠약 = 마지막으로 먹이를 먹인 뒤 이 시간이 지나면 (옛 '배부름 weakFullness 20 이하가 되는 순간' 대체 — 꺼 두기만 해도 걸리던 것). 먹인 뒤 모험 1번·링거로 풀린다 */
      weakAfterHours: 24,
      tiredCondition: 30,
      weakMaxHpCut: 0.2,
      tiredSpawnSlow: 0.15,
      collapseHours: 48,
      dyingBaseHours: 6,
      dyingHoursPerBond: 0.18,
      dying: { hpFraction: 0.1, speedMult: 0.5, rewardMult: 0.5 },
      /** 출발 체력 경고 (GDD 193장 2, provisional): 원정 준비 [출발] 때 체력이 이 비율 아래면 확인 창 */
      departWarnHp: 0.5,
      reviveEvLoss: [[80, 0.3], [50, 0.4], [0, 0.5]] as [number, number][],
    },
    /** 교감 (GDD 102-6, C.175 마스터 추천안 provisional): 0~max, 새로 시작 0. 약으로는 안 오른다.
     *  gain: 먹이 / 재우기·쓰다듬기(돌봄 요청에 응답했을 때만), 하루(기기 0시 기준) 최대 dailyMax. 꺼 둔 동안 decayHours 마다 −1,
     *  쓰러지면 −collapseLoss, 사망·부활이면 절반. 대기 보상 효율 = idle.rateMin~rateMax 를 교감/max 로 직선(C.777). 방 대사 단계 문턱 stages(친함·단짝) */
    bond: {
      max: 100,
      gain: { feed: 1, sleep: 1, pet: 2 },
      dailyMax: 6,
      decayHours: 12,
      collapseLoss: 5,
      stages: [30, 70] as [number, number],
      /** 터치로 말 걸기 (GDD 241-C 7, C.406, provisional): 캐릭터를 누른 횟수 — likeCount 번째까지 교감 +gain, 그다음 dislikeCount 번은 싫어하는 티(변화 없음), 그 뒤로는 누를 때마다 교감 −loss.
       *  마지막 터치 뒤 resetHours 가 지나면 횟수를 처음부터. 하루 최대(dailyMax)와 따로 센다(자기 주기가 있다) */
      touch: { likeCount: 4, dislikeCount: 2, gain: 1, loss: 1, resetHours: 3 },
    },
    /** 약 3종 값 (GDD 102-4, provisional): 보통 먹이(옛 상점 값 35 — C.591 부터 상점에서 안 팜) 기준 구급상자 약 6배, 링거·에너지 드링크 약 3배 */
    medicinePrices: { 'med-cure': 100, 'med-iv': 5000, 'med-energy': 5000 } as Record<string, number>, // C.929 (검수504 1번, 마스터BC — provisional): 구급상자만 ×25 예외 1750 → 100 = 1챕터 판당 골드 약 40 의 2~3판(다른 약은 ×25 그대로). 옛: C.910: 120 → 70 — 보스방 골드를 옛 값으로 되돌려 1챕터 한 판 골드 = 클리어 1-1 39 · 1-2 48 · 패배 약 30~50(scripts/c909-ch1-boss.ts) → 1~2판 분량. C.909 (검수490 1번, 마스터BA): 210 → 120, 소모품 상점 상시 판매
    /** 소모품 상점 '약' 탭에서 파는 약 (C.909 검수490 1번, 마스터BA 2026-12-17 — provisional): 빈사를 푸는 구급상자만. 그 밖 약·회복 물건은 그대로 우라하라 전용(C.664) */
    consumableShopMedicine: ['med-cure'] as readonly string[],
    feedHunger: 8, // C.391 (GDD 239장 1): 일반 먹이 배부름과 같게 12 → 8. C.387 (GDD 235장 2): 5 → 12. 옛 C.272 (GDD 180장 3): 3 → 5
    /** 먹이 3유형 (GDD 235장, C.387 provisional — 유형 이름은 개발용, 화면에 안 씀). 유형이 배부름·체력 회복(최대 체력 비율)·교감을 정한다.
     *  옛 5종 수치(18-2·109장 6·180장 3: 간식 2·고기 5·사냥감 8·보양 3·잔치 11, 컨디션 ±)는 이 개편으로 대체 — 234장 2(×2)도 대체 */
    foodTypes: {
      /** 특식: 얻기 힘듦(강적·보스 드롭·보물·우라하라), 배부름 크게 + 종류마다 추가 효과 하나(foods) */
      special: { hunger: 40, heal: 0.08, bond: 1 }, // 배부름은 특식마다 foods[id].hunger (C.391, GDD 239장 3)
      /** 일반: 6종 수치 같음, 진화체 선호·비선호(foodPref) */
      normal: { hunger: 8, heal: 0.03, bond: 1 }, // C.391 (GDD 239장 1): 12 → 8
      /** 싸구려: 상점 판매, 맛없어 억지로 — 먹을 때마다 교감 −1 */
      cheap: { hunger: 4, heal: 0.01, bond: -1 }, // C.391 (GDD 239장 1): 6 → 4
    },
    /** 먹이 12종 = 유형 + (특식만) 추가 효과: risk = 리스크 게이지 +, condition = 컨디션 +, hpFull = 체력 가득, 팔 때 값은 engine/sellPrice.ts (GDD 5-7).
     *  옛 id 그대로 새 유형으로 (GDD 235장 4): 간식(snack) → 싸구려, 고기(basic)·사냥감(hearty) → 일반, 보양(tonic)·잔치(feast) → 특식 */
    foods: {
      snack: { type: 'cheap' },
      scrap: { type: 'cheap' },
      instant: { type: 'cheap' }, // C.711 간편식 (GDD 4절 v6.441): 효과는 사용자가 나중에 정함 — 지금은 보급 유형 값 그대로
      driedfish: { type: 'cheap' }, // C.718 말린 생선 (GDD 4절 v6.448): 보급 유형 값 그대로(효과 따로 없음)
      orihime: { type: 'special' }, // C.718 오리히메 특제 요리: 특식 유형 값만 — 추가 효과·얻는 곳은 사용자가 정한 뒤
      basic: { type: 'normal' },
      hearty: { type: 'normal' },
      sushi: { type: 'normal' },
      fizz: { type: 'normal' },
      mushroom: { type: 'normal' },
      roast: { type: 'normal' },
      // 특식 = 득실이 있는 6종 (C.391, GDD 239장 3 — 좋은 것만 있는 특식 없음): 대식 · 응축 · 살점 · 재생 · 정화 · 진상품. 옛 4종 id 그대로 이어받음
      tonic: { type: 'special', hunger: 8, condition: 25 }, // 응축: 컨디션 +25, 배부름 적음
      flesh: { type: 'special', hunger: 20, risk: 20 }, // 살점: 배부름 꽤, 리스크 게이지 +20
      elixir: { type: 'special', hunger: 10, hpFull: true, condition: -10 }, // 재생: 체력 가득, 컨디션 −10
      purify: { type: 'special', hunger: 5, risk: -15, bond: -1 }, // 정화: 리스크 게이지 −15, 교감 −1(쓴맛)
      relic: { type: 'special', hunger: 10 }, // 진상품: 음식 중 판매가 최고, 먹으면 아까움
      tutorial: { type: 'special', hunger: 100 }, // 첫 끼니 (GDD 241-B 5, provisional): 튜토리얼 회복 안내 전용 — 먹이면 배부름 가득. 상점·드롭·보물 표에 없음
    } as Record<string, { type: 'special' | 'normal' | 'cheap'; hunger?: number; risk?: number; condition?: number; hpFull?: boolean; bond?: number }>,
    /** 일반 먹이 선호·비선호 (GDD 235장 2, provisional): 진화체마다 선호 1·비선호 1(src/data/foodPrefs.json — 없으면 진화체 id 로 임시 배정).
     *  선호 = 배부름·교감 ×likeMult. 비선호 = 배부름 ×dislikeHunger, 교감 0, 비선호를 연달아 먹으면 2번째부터 교감 −dislikeRunLoss */
    foodPref: { likeMult: 2, dislikeHunger: 0.5, dislikeRunLoss: 1 },
    /** 과식 (GDD 3-5 v6.631, C.915 — 사용자 2026-12-17 "먹이 한도 없애자. 대신 배부름 꽉차고 3회 이상 먹이면 패널티받게", 수치 provisional): 옛 feedLimit(10분 3개·같은 먹이 2개 — 뱉음·거절) 삭제.
     *  배부름이 가득한 채로 먹이면 freeTimes 번까지는 그냥 먹고, 그다음부터 먹일 때마다 교감 −bondLoss + 다음 모험 한 번 최대 체력 −maxHpCut(쇠약 weakMaxHpCut 과 같은 자리, 겹치면 곱) */
    overfeed: { freeTimes: 2, bondLoss: 1, maxHpCut: 0.1 },
    /** 홈 체력 회복 (GDD 123장 4, C.198 마스터 결정 provisional). 체력은 최대 체력 대비 비율.
     *  idlePerMinute: 방(원정 밖)에 있는 동안 1분에 +2% — 앱을 꺼도 시간 따라, 빈사 중엔 없음.
     *  spa: 온천에 있는 동안 1초에 체력 +hpPerSecond·컨디션 +conditionPerSecond·배부름 −fullnessPerSecond (대기 회복 대신, GDD 139장 2 · 180장 2 — 체력 5% → 가득 20초), 체력·컨디션 둘 다 가득 또는 배부름 0 이면 저절로 방으로.
     *  먹이 체력 회복 = 유형별 nest.foodTypes[유형].heal (GDD 235장 5 — 옛 종류별 foodHeal 대체). 체력 포션(상인 w-hp-potion) = 가득. 빈사 중엔 모두 care.dying.hpFraction 상한 */
    homeHp: {
      idlePerMinute: 0.02,
      // C.241 (GDD 164장 1): 평소 온천 = 0 → 가득 약 20초(1초 체력 +5%·컨디션 +5·배부름 −0.5 — 가득까지 쓰는 배부름 총량 10 은 그대로). 옛 C.223(145장 1) 약 5분(1/300·1/3·1/30). 튜토리얼 온천은 tutorialSpa(10초) 그대로
      spa: { hpPerSecond: 1 / 20, fullnessPerSecond: 0.5, conditionPerSecond: 5 },
      tutorialSpa: { hpPerSecond: 0.1, fullnessPerSecond: 1, conditionPerSecond: 10 }, // 옛 C.214 추가 (GDD 139장 2): 10초에 체력 0 → 가득·컨디션 0 → 100·배부름 −10. 체력·컨디션 둘 다 가득이면 저절로 방으로 (135장 2)
      /** GDD 241-B 4: 들어간 뒤 이 초 동안(걸어 들어가 탕에 다 앉을 때까지 — spaView SPA_PATH 걷기 1.2초 + 계단 4단 × 0.3초)은 체력·컨디션·배부름이 바뀌지 않는다. 온천 시간으로는 센다(대기 회복 없음) */
      spaEnterSeconds: 2.4,
    },
    sleepCondition: 30,
    petCondition: 8,
    /** 돌보기(재우기·쓰다듬기 — 종족 이름은 faction nestActions) 응답 한 번마다 배부름 감소 (GDD 170장 1, C.251 마스터 결정 provisional): 먹이 기본 +3·간식 +1 기준, 돌보기 세 번 = 먹이 한 번. 0 아래로는 안 내려감 */
    careFullnessCost: 1,
    /** 돌봄 요청제 (GDD 82장, C.133 provisional): 쓰다듬기·재우기는 캐릭터가 청했을 때만 효과. 요청 간격(분, 실제 시간 무작위 범위)·유지 시간(분)·첫 요청까지(분, 새 시작)·
     *  재우기는 피곤이거나 컨디션이 sleepBelowCondition 미만일 때만(방 기분 '피곤' 기준 40 과 같음 — GDD 243장 7, C.411: 옛 무작위 재우기 sleepWeight 0.4 삭제) */
    careRequest: { intervalMinutes: [20, 40], holdMinutes: 10, firstDelayMinutes: 3, sleepBelowCondition: 40 },
    /** 패배(C.175 부터 쓰러짐, GDD 102-3) 후 컨디션과 허기 가산 */
    defeatCondition: 15,
    defeatHunger: 10,
  },
  /** 대기 모드 = 방치 자동 모험 (GDD 85장 6번, C.140 provisional — 사용자 "24시간 내내 모험 돌릴 때 뜨는 템과 xp 스텟 등등의 n%만큼만", n·기준량은 코드 판단).
   *  접속하지 않은 실제 시간(저장된 마지막 접속 시각 기준, 최대 maxHours)을 '자동 모험'으로 셈. 지급 = fullHour(1시간 내내 직접 원정했을 때의 기준량) × 시간 × share.
   *  fullHour 근거: 바퀴 약 90초(걷기 15초 + 전투) → 40바퀴/시, 걸음 12/바퀴, 골드 ≈ 22/바퀴(4바퀴 원정 골드 133~166, C.120 측정),
   *  노력치 ≈ 흡수 0.4회/바퀴 × 1, 타일 ≈ 0.04장/바퀴, 먹이 ≈ 0.05개/바퀴. 효율 rateMin~rateMax(C.777) → 24시간 = 직접 14.4~24시간분.
   *  82장: 꺼 둔 동안 허기가 오르는 그 시간에만 돈다(허기가 100 에 닿으면 멈춤), 쇠약이면 weakenedRate 배. minMinutes 보다 짧으면 셈하지 않는다 */
  idle: {
    /** 기기 시계가 앞섰다 돌아왔을 때 대기 보상·시간 흐름이 막히는 최대 시간 (GDD 3-3 v6.668) */
    clockAheadHours: 24,
    maxHours: 24,
    minMinutes: 10,
    /** 보상 없이 '비운 동안 줄어든 것'만 있는 복귀 창의 문턱(분) (GDD 243장 8, C.411 마스터 provisional): 10분만 비워도 '배부름 −1' 창이 떠 매번 [확인]을 눌러야 했다 → 1시간 이상 비웠을 때만. 보상 창 안의 줄어든 것 줄은 minMinutes 그대로 */
    lossOnlyMinMinutes: 60,
    /** 효율 = 교감에 따라 rateMin(교감 0) → rateMax(교감 최대 bond.max) 직선 (C.777, GDD 3-8 v6.505 — 사용자 2026-12-09 "교감 보너스 다채웠을 떄 100으로 맞추자. 0일 떈 60%정도. 넘치는 장비 가방 비워야 받을 수 있게"). 옛 share 1 × 교감 배율(최대 ×1.2) 대체. 쇠약 weakenedRate 는 따로 곱 */
    rateMin: 0.6,
    rateMax: 1,
    weakenedRate: 0.5,
    /** gear (C.193, GDD 119장 5): 1시간 직접 원정 장비 수 ≈ 40바퀴 × (일반 약 2.8판 × 3% + 강적 약 0.6판 × 25%) ≈ 9개. 대기 지급 = 정수 부분 + 남은 확률 굴림, 등급 = gear.dropGrades.normal, ★ = 지금 단계 권장 */
    // C.840 (GDD 3-8 v6.555, 사용자 2026-12-14 "대기보상 너무 많이 주는데??? 비율 조정 잘 해봐바." — provisional): 직접 모험 1시간 측정(scripts/c840-idle-ratio.ts, 새 세이브 봇 1-1·1-3·1-5·2-1 노멀,
    //   C.837 걸음 단축 뒤 — 바퀴 29.6 · 걸음 441 · 골드 1747 · 노력치 416 · 먹이 21 · 장비 14.7 /시간)의 25% = 교감 최대(rateMax). 교감 0(rateMin 0.6) = 15%, 교감 절반 = 20%.
    //   노력치·먹이는 이미 25% 아래라 그대로(올리지 않는다). 타일 = 바퀴당 0.04장 × 29.6바퀴 × 25%. 바퀴 = 재화가 아니라 '받을 수 있나(1바퀴 이상)'·펫 친밀도 단위 —
//   교감 0 에서도 minMinutes 10분이면 1바퀴가 되도록 10(직접의 20~34%, 펫 친밀도만 영향). 옛 값 { laps 40·steps 480·gold 880·ev 16·tiles 1.6·food 2·gear 9 }
    // C.915 (GDD 3-8 v6.631, 사용자 2026-12-17 "노력치도 골라서 키워야되니까 대기보상에서 없애고. 걸음 빼." · "그 대기보상은 지금까지 열어 놓은 스토리 스테이지까지 기준으로 보상 주자" — provisional):
    //   steps 110·ev 16 삭제. 기준 = 깬 가장 높은 일반 스토리 스테이지 → ★(starForR) — 골드 × 그 ★ 골드 배율(1 + (★−1) × goldPerStar), 장비 ★ = 그 ★, 장신구는 장신구가 열렸을 때만(못 끼는 장신구가 들어오던 것).
    //   gold 435/시 그대로 = 교감 최대 하루 10,440(사용자 앵커 '하루 대기 ≈ 만원')
    fullHour: { laps: 10, gold: 435, tiles: 0.3, food: 0.125, gear: 3.6 }, // C.931 (사용자 2026-12-22 "하루만 잠수타도 음식 몇십개가 쌓이던데"): food 2 → 0.125 = 24시간·교감 최대 3개 (C.932: 정수 + 남은 소수 확률 굴림)
    /** 먹이 지급 종류 (보관 상한까지) */
    foodId: 'basic',
  },
} as const;

patchTree('balance/nest', NEST); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)

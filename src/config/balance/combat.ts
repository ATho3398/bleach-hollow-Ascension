// 전투 — 전투 수치·블록 생성·속성·처형·해방·보스·적 성향·소모품 효과 (GDD 7절)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

import { patchTree } from '../patch/runtime';
import type { FoeLeaning } from './types';

export const COMBAT = {
  /** 특수 속성(혈·독·허) 적 등장 숨김 (GDD 75장, C.127, provisional — 옛 49-7 ① 특성 숨김 absorb.specialTraits 를 옮김): 원정 출현 풀에서 혈·독·허 적의 가중치 × 이 값(여럿이면 가장 큰 값).
   *  강적 elite / 바퀴 변이 효과 specialEnemyChance(공허의 밤) / 원정 난이도 ★minDifficulty 이상 difficulty. 그 밖(★1~2 일반 적 칸·먹잇감 둥지 등)은 0 = 안 나오고 다른 속성 적으로.
   *  보스는 보스 데이터의 고정 적이라 늘 그대로(옛 boss 1). 나온 혈·독·허 적을 잡으면 그 속성 특성이 늘 후보(70장) */
  /* C.531 (GDD 6-7 v6.161, 사용자 2026-11-23 등장 제한 완화): 그 밖(★1~2 일반 칸·먹잇감 둥지 등) base 0.1 (옛 0 = 안 나옴) */
  specialEnemies: { base: 0.1, elite: 0.5, minDifficulty: 3, difficulty: 0.3 },
  /** 허무 적의 처형 (GDD 8-8 v6.160 ④, C.531 provisional — 사용자 2026-11-23 "허무 적도 나를 처형 가능. 일반적은 내 피 3% 이하, 강적은 5%, 보스는 7%이하면 나 처형하게 만들어 … 타이밍 맞춰서 그거 누르면 처형 막기 … 처형 막으면 적 1초간 스턴(스턴동안 받는 데미지 1.2배)"):
   *  속성 데이터 foeExecute 적 — 내 체력이 hpLine[적 등급] 이하인 동안 everySeconds 마다 처형 시도(처음 닿으면 바로 1번). 시도 = 원 테두리가 ringSeconds 동안 줄어 표식 테두리에 닿는 순간 ± windowSeconds 안에 누르면 막기.
   *  막으면 피해 = 그 적 일반 공격 1번 × blockedDamage(체력 1 하한) · 적 stunSeconds 스턴 · 스턴 중 적이 받는 피해 × stunTakenMult. 못 맞추면(판정 밖에서 누름·안 누름) 처형 = 패배 귀환(사망 없음) */
  foeExecute: {
    hpLine: { normal: 0.03, elite: 0.05, boss: 0.07 },
    everySeconds: 6,
    ringSeconds: 1.2,
    windowSeconds: 0.15,
    blockedDamage: 0.3,
    stunSeconds: 1,
    stunTakenMult: 1.2,
  },
  // ── 해방 (GDD 22-2·22-5 v5.13, 수치 provisional): 전투 중 변신. 이름은 종족 설정 liberation ──
  liberation: {
    /** C.134(GDD 83장): 저장형 필살기(14-6)를 없애고 그 게이지를 해방 게이지로. 5단계 전 = 영력 해방, 이 단계(tierIndex, 4 = 5단계 아란칼/수석 대원)부터 = 레스렉시온/만해(고유 효과).
     *  수련 진입 단계(GDD 22-4)도 이 값. 22-2 의 해금 조건(수련 완료·등급 이력)은 폐기 — 1단계부터 쓸 수 있다.
     *  C.220 (GDD 126장 3): 레스렉시온/만해는 단계가 아니라 아란칼화 / 만해 구상화(ascension)를 깨야 열린다. 이 값(3 = 4단계)은 이제 수련·아란칼화 도전이 열리는 단계 */
    minTierIndex: 3,
    /** 게이지: 블록 1개 사용당 +gaugePerBlock(C.154: 12 → 8, C.166: 8 → 2 — 게이지는 주로 받은 피해로: 블록을 안 써도 해방하고 블록 플레이가 해방을 너무 자주 쓰지 않게), 체인 2·3 이면 사용 한 번에 보너스 +4 / +10, 정화 +40(블록 데이터). 100 이면 [해방]. 해방 중에는 차지 않는다 */
    gaugeMax: 100,
    gaugePerBlock: 2,
    chainBonus: [0, 4, 10],
    /** C.154 (GDD 95장 B2): 피해로도 찬다 — 적 최대 체력만큼 주면 +gaugePerDealt, 내 최대 체력만큼 받으면 +gaugePerTaken (평타·블록·반격 모두). 블록을 안 쓰는 평타형·자동전투도 강적전에 해방할 수 있게 */
    gaugePerDealt: 15,
    gaugePerTaken: 90,
    /** 전투 시작 게이지 (C.391 GDD 239장 4: 고정값) — 옛 '안정 수치 비례 0~startGaugeMax 50' 을 기본 시작 안정 수치 50/100 으로 계산한 값 25 로 묶어 밸런스 그대로 */
    startGauge: 25,
    /** 지속(초, 기획 "약 10초"). 끝나면 게이지 0 부터 다시 — 한 전투에 여러 번. C.134 조정: 10 → 8 (해방 한 번이 1칸 몸 강적 승률 +8%p 안팎이라 — 회귀 가드, 흡수 타이머 4.6 과 같이). C.166: 8 → 4 (순간 2개·생성 ×1.8 로 해방 한 번이 세져 — 1~4단계 강적·보스·탑 가드). C.168: 4 → 6 (마스터 "4초는 너무 짧다" — 순간 블록 2 → 1 로 맞춤) */
    seconds: 6,
    /** 해방 중 블록 생성 속도 배율: 생성 타이머(흡수·기본·물공)가 이 배로 빨리 돌고, 나오는 블록은 전부 장착 블록(장착이 없으면 기본 블록, 98장 B — 해방 칸은 C.167 에 폐지).
     *  C.134 조정: 처음엔 고정 간격 0.9초(타이머 멈춤) → 1칸 몸 강적 98%(목표 ≤85) → 1.5·1.8·2.0초로 늦춰도 90% → 빌드에 비례하게 배율 방식 ×1.3 (+ 흡수 타이머 4.0 → 4.6초). C.166(95장 B2 후속, 마스터 결정 "체감되게"): ×1.3 → ×1.8 (1초에 약 1개) */
    spawnSpeed: 1.8,
    /** C.166 (GDD 95장 B2 후속, 마스터 결정): 해방 순간 해방 블록을 이만큼 바로 지급 (바가 차 있으면 오른쪽 끝 옛 블록 — 기본 막기·회복부터 — 을 밀어냄) */
    instantBlocks: 1,
    /** 옛 해방 블록(22-5, kind 'liberation') 위력 = 일반 블록 × 이 배수. C.134 부터 해방 중에는 장착 블록(C.167 전에는 해방 슬롯 블록)이 나와 이 블록은 생기지 않는다(옛 상태 호환) */
    blockPowerMultiplier: 3,
    /** 레스렉시온/만해 고유 효과 (minTierIndex 부터): 공격 속도 ×, 해방 블록 생성(체인 속도) ×, 전 능력치 × (수련 완료면 trainedStatMultiplier — 22-4 수련은 고유 효과 강화로 남김) */
    uniqueAttackSpeed: 1.3,
    uniqueChainSpeed: 1.3,
    uniqueStatMultiplier: 1.1,
    trainedStatMultiplier: 1.2,
    /** 해방이 끝날 때마다(전투가 먼저 끝나도) 리스크 게이지 상승 — 소폭. C.134 조정: 5 → 1 → 0.5 → 0.3 → 0.2 → 0.1 (전투마다 1번 안팎 쓰여 원정 4바퀴에 +5 → 4바퀴 섞음 끝 리스크 77.6(목표 40~60)·흡수 플레이 돌파 가드 — 옛 22-5 는 전투당 1회 +15) */
    riskOnEnd: 0.1,
  },
  // ── 속성 특수 효과 (GDD 20-2, 수치 provisional) ──
  elements: {
    /** 혈: 준 피해의 이 비율만큼 체력 회복 (내 블록·기본 공격, 적의 공격 모두) */
    drainFraction: 0.03,
    /** 혈 흡혈 상한 (C.53 15%, C.54 GDD 22-5 v5.13 마스터 결정 8% — 혈 강적 68% 이하): 한 전투에서 흡혈로 되찾는 체력 합계 ≤ 최대 체력 × 이 값. 내 쪽·적 쪽 따로 센다 */
    drainCapFraction: 0.08,
    /** 독: 맞힌 피해의 이 비율을 poisonSeconds 동안 나눠 더 준다 (겹치면 남은 양에 더하고 시간은 새로) */
    poisonFraction: 0.2,
    poisonSeconds: 4,
  },
  /** 주요 콘텐츠 적의 숨은 피해 성향 (GDD 8-1 v6.265·v6.266, C.576 — 사용자 2026-11-30 "1번 변형으로 가자. … 방어력 최소 n 이상은 되야 무난하게 깨던가. … 근데 이건 써놓는거 아니다." ·
   *  "문턱은 막 너무 높게는 하지마" — 표·수치 전부 provisional, 화면·도감·도움말 어디에도 적지 않는다).
   *  kind = physical(물리 깡딜 → 방어) · special(특수 깡딜 → 정신력) · endurance(장기전 → 최대 체력). 받는 피해 식(적 공격 능력치 ÷ 내 방어 능력치)은 그대로 —
   *  physical·special 은 공격 분류를 그 하나로 고정하고 적 공격(기본·강공격·반격) × attack, endurance 는 적 체력 × hp · 공격 × attack(길게 맞는 판).
   *  investShare = 밸런스 봇 '문턱 위' 몸: 그 능력치 노력치 + 능력치 하나 상한 × 이 비율(맥스의 절반 안쪽). 목표 = 권장 ★·같은 화력에서 문턱 아래 약 30% · 위 70% 이상 (npm run balance -- --only=leanings) */
  foeLeaning: {
    investShare: 0.2,
    /** 보스전 보스 (data/bossRush id) */
    bossRush: {
      // 'br-grand-fisher' 없음 — 입문 보스는 성향 해제(GDD 8-1 v6.272, 사용자 2026-11-30 "그랜드피셔는 그렇게 해", C.582): 옛 승률대로
      'br-byakuya': { kind: 'physical', attack: 1.3 },
      'br-ulquiorra': { kind: 'special', attack: 1 },
      'br-aizen': { kind: 'special', attack: 1 },
      'br-ginjo': { kind: 'physical', attack: 1 },
      'br-yhwach': { kind: 'endurance', hp: 1, attack: 0.6 },
    } as Record<string, FoeLeaning>,
    /** 토벌전 작전 끝 보스 (끝 보스 id → 성향. 모든 작전 장기전 — 사용자 예시 '토벌전 = 장기전·혼합') */
    raid: {
      'br-byakuya': { kind: 'endurance', hp: 1, attack: 1.2 },
      'br-ulquiorra': { kind: 'endurance', hp: 1, attack: 1 },
      'br-ginjo': { kind: 'endurance', hp: 1, attack: 1 },
      'br-aizen': { kind: 'endurance', hp: 1, attack: 1 },
      'br-yhwach': { kind: 'endurance', hp: 1, attack: 0.6 },
    } as Record<string, FoeLeaning>,
    /** 탑 보스 층 (층 번호 → 성향) */
    towerBoss: { 10: { kind: 'physical' }, 20: { kind: 'special' }, 30: { kind: 'endurance' }, 40: { kind: 'physical' }, 50: { kind: 'special' } } as Record<number, FoeLeaning>,
    /** 지금 스펙으로는 못 잡는 보스 (GDD 6-16 v6.268 — 사용자 2026-11-30 "일단 지금으로선 유하바하 못잡게 기획해. 나중에 능력이나 기능 추가해서 상한 늘리면 그 때 가능하게
     *  바꿀거니까. … 핑크빈 사태 … 그런 느낌", provisional): 보스전·토벌전 끝 보스 id → 체력·공격 배율(성향 뒤에 곱함). '무적'이 아니라 '너무 강함' — 맞으면 체력이 줄고
     *  공격이 아프다. 밸런스 봇 최고 스펙(4단계 노력치 3200 최적 배분 + 전설 +5 6칸 + 해방 가득 시작)으로 승률 0% (npm run balance -- --only=leanings). 풀 때 = 이 줄을 지우거나 1 로.
     *  화면에 '못 잡는다' 안내는 없다 */
    wall: { 'br-yhwach': { hp: 60, attack: 20 } } as Record<string, { hp: number; attack: number }>,
  },
  // ── C.103 (GDD 49장·49-1): 5단계 물리(조·권) 단일 속성 진화체의 물공 특수 블록(기본 공격 블록 3계열 전부) + 특성 1칸. 효과 종류·이름은 src/data/evolution/physBlocks.json, 수치는 여기(provisional) ──
  // C.105 (GDD 49-11): 물공 블록은 기본 블록 몫(44-3)에서 빠져 자기 타이머 하나(spawnSeconds)로 나오는 보장된 생성원. 발동형 수치는 49-2 '3판 표'로 되돌린 뒤 49-9 목표(흙 버티기·혈 속도)에 맞춰 조정
  physBlocks: {
    /** 물공 블록 생성원 타이머 간격(초): 흡수 칸처럼 타이머 하나, 바가 가득 차거나 봉인 중이면 멈춘다. 블록 가속 배율은 나눈다. 기본 블록 타이머는 막기·회복만 내고 그 몫은 그대로(간격을 공격 가중만큼 늘림) */
    spawnSeconds: 3.5, // C.118: 6 ÷ 1.7 (blockPool.basicSpawnSeconds 주석)
    /** 속성별 생성원 간격(초, 없는 속성은 spawnSeconds) — C.105b: 혈만 짧게(49-9 "혈은 속도") — 첫 블록 시점도 이 간격을 따른다 */
    spawnSecondsByElement: { blood: 1.8 } as Record<string, number>, // C.118: 3 ÷ 1.7
    /** 블록 피해 배율 (일반 기본 공격 블록 ×1 대비) — 표: 흙·혈·불·물 0.7, 뇌 0.6, 노멀 0.8 */
    power: { earth: 0.7, blood: 0.7, fire: 0.7, water: 0.7, thunder: 0.6, normal: 0.8 } as Record<string, number>,
    /** 평타형 대가 (GDD 84장 3번, C.142 provisional — 사용자 "블록 캐는 평타캐보다(블록 다 쓴다고 할 시), 좀 더 쎄고 클률 살짝 더 높게"): 물공 몸이 주는 피해(평타·블록) 배율. 속성별 값이 없으면 damage.
     *  블록 보정(combat.blockPlayDamage·blockPlayCrit = 치명 +4%p)은 물공 몸에 안 붙는다(C.136). 물리 분류 몸 자체가 빨라(물공 블록을 떼도 블록형보다 빠름) 보정만으로는 못 맞춰 물공 몸 피해를 깎는다 */
    damage: 0.8, // C.908: 0.76 → 0.8 (후반 밸런스 — 속성별 상향 뒤 노멀 물리 몸(백련 −14)이 타입 중앙값에서 밀려서) // C.147: 0.78 → 0.76 (94장 B 로 블록형이 속성 보너스를 잃어 84장 3번 가드 ×0.98 — 블록형이 조금 빠르게)
    damageByElement: { fire: 0.81, earth: 0.95, blood: 1.1, thunder: 0.98, water: 0.98 } as Record<string, number>, // C.961(6~8챕터 같은 몸 비교): 불 0.72 → 0.81 · 뇌 0.95 → 0.98 · 물 0.88 → 0.98 (혈이 가장 빠름·1 미만 규칙 안) // C.908 (후반 밸런스 — 몸 탓 칸): 뇌 0.76 → 0.88(물공 6속성 뇌 ★4 강적 57% vs 5속성 평균 76% · 콜리브리 −17·섬뢰각 −28) · 물 0.76 → 0.84(라나 −21)
    // // C.757 (마스터AW 결정 B — 고유 블록 하나만 바뀜): 혈 0.85 → 1.1 (+29%, 49-9 혈 가장 빠름). 불·흙·뇌 상향은 되돌림(측정 몸 고친 것만으로)
    /** 흙 블록 '바위 자세': 사용 후 seconds 동안 받는 피해 −takenReduction, 그동안 맞을 때마다 다음 평타 피해 +perHit(최대 +max, 평타 한 번에 다 씀) */
    stoneStance: { seconds: 12, takenReduction: 0.55, perHit: 0.1, max: 0.5 },
    /** 흙 특성 '굳은 주먹': 되갚기(39장)가 터지면 다음 평타 hits 회 피해 +bonus */
    hardFist: { hits: 3, bonus: 0.4 },
    /** 혈 블록 '피 튀기기': 사용 후 다음 평타 hits 회 피해 +bonus + 넉백(적이 seconds 동안 공격·행동 못 함) */
    knockback: { hits: 40, bonus: 1.95, seconds: 0.5 }, // C.757: bonus 1.5 → 1.95 (+30%, 혈 가장 빠름)
    /** 혈 특성 '피 냄새': 넉백 중인 적에게 평타 흡혈 ×drainMultiplier */
    bloodScent: { drainMultiplier: 2 },
    /** 불 특성 '불씨 모으기': 블록 바에 쌓인 불 공격 블록 1개당 평타 최종 피해 +per (최대 +max = 8개) */
    emberStack: { per: 0.35, max: 2.8 },
    /** 물 블록 '물결 가르기': 사용 후 seconds 동안 평타 간격 −haste */
    wave: { seconds: 9, haste: 0.4 },
    /** 물 특성 '물살': 평타가 연속으로 맞을 때마다 평타 피해 +per (최대 +max), 내가 맞으면 0 */
    current: { per: 0.03, max: 0.3 },
    /** 뇌 블록 '전광 발톱': 사용 후 다음 평타 hits 회는 두 번 때림(각 each) */
    flash: { hits: 4, each: 0.6 },
    /** 뇌 특성 '충전': 평타 every 회마다 블록 1개가 바로 생긴다 (기본 풀 추첨) */
    charge: { every: 10 },
    /** 노멀 특성 '단련': 블록(스킬 블록) 1개를 쓸 때마다 이번 전투 평타 피해 +per (최대 +max) */
    tempering: { per: 0.08, max: 0.8 },
  },
  /** 전투 시간 초과 = 모험 실패 (GDD 6-18·7-15, C.767 — 사용자 2026-12-09 "그리고 전투 시간제한하자. 모험 말고 전투 한번에 2분 미만. 일단 모험이라 무한모드만. 만약 넘어가면 그냥 모험 실패.(빈사는 아니고 그 피대로 끝) 보상 하나도 못받고."):
   *  modes = 켜는 모험 종류(스테이지 모험 mode — 지금 무한 모험 'endless' 만, 나중에 넓히면 여기만) · seconds = 전투 한 번(일반·강적·보스) 제한(전투 시간 — 일시정지 제외, 사용자 확정 2분) ·
   *  warnSeconds = 남은 시간이 이 값 이하면 전투 화면 타이머 경고 색(마스터AW 임시값 — provisional) */
  battleTimeFail: { modes: ['endless'] as readonly ('stage' | 'endless')[], seconds: 120, warnSeconds: 30 },
  /** 보스전 (GDD 25-3·25-7, S-14 C.58): 보스 데이터(src/data/bosses)의 페이즈·기믹은 종류만 고르고 수치는 여기. 시간 제한(초)·기믹 seal(간격·봉인 시간·칸 수)·
   *  보상(골드·희귀 먹이·첫 처치 영옥). 보스 체력·공격은 보스 데이터의 hpInAttacks·attackInAttacks (CLAUDE.md 규칙 3) */
  boss: {
    timeLimitSeconds: 180,
    seal: { everySeconds: 10, seconds: 4, cells: 1 },
    /** 기믹 summon (GDD 35장, C.84): everySeconds 마다 졸개 1마리(한 번에 1마리). 졸개 체력 = 기본 공격 hpInAttacks 회분(내 피해를 먼저 받는 방패), attackSeconds 마다 기본 공격 attackInAttacks 회분 */
    summon: { everySeconds: 20, hpInAttacks: 6, attackSeconds: 3, attackInAttacks: 0.1 },
    /** firstJade = 보스 첫 처치 영옥 (C.734: 옛 스토리 보스 첫 처치 → 스토리 모험 끝방 보스 첫 처치 — 보스 도감 처치 0 → 1) */
    reward: { gold: 100, food: 'tonic', firstJade: 0 }, // C.840: firstJade 10 → 0 (모험에서 영옥 없음 — 스테이지 클리어 1개만)
    /** 옛 자유 원정 등장 (GDD 37장, C.86 — 자유 모험이 없어져 쓰지 않음, 옛 바퀴 원정 코드만): freeFromLap 바퀴째부터 바퀴 시작마다 freeChance (원정당 최대 1번).
     *  보상 골드 = reward.gold × 원정 골드 배율(★·연속), 먹이 = reward.food. 첫 처치 영옥·칭호 없음 */
    freeChance: 0.1,
    freeFromLap: 4,
  },
  // ── 블록 풀 (GDD 44장 → 44-1 B안 → 44-2 재조정 C.98, provisional): 흡수 특성 블록은 특성마다 타이머(combat.blockSpawnSeconds), 기본 블록 5종은 별도 타이머 하나에서 가중 추첨 ──
  // 기본 블록 몫(초당 생성 기대치 비율) = basicShareBySlots[장착 칸]: 0칸 100% · 1칸 45% · 2칸 25% · 3칸 15% (GDD 80장 v5.166, C.133 — 옛 44-2 표 60·45·35% × 0.75^칸)
  blockPool: {
    /** 기본 블록 타이머 간격(초, 흡수 0칸). 블록 가속 배율은 나눈다. 바가 가득 차거나 봉인 중이면 멈춘다 (C.98 2.8 → 3.2: 빈 몸 강적 88% 를 낮춰 2칸 빌드와 차를 줄임) */
    /*  C.118 (GDD 62장): 전투가 절반으로 짧아져 블록 타이머를 모두 ÷1.7 (3.2 → 1.9, 흡수 6.5 → 3.8, 물공 6 → 3.5·혈 3 → 1.8) — 체력만 반으로 줄이면 짧은 판에 블록·체인이 적어 강적 승률이 60~70% → 15~30% 로 무너진다 (dev-log 표) */
    basicSpawnSeconds: 3.24, // C.136: 2.7 → 3.24 (막기·회복이 고정 몫 16.6% 로 기본 공격 위에 따로 붙어(84장 7번) 빈 몸 블록 총량을 0.37/초 그대로 — 2.7 ÷ (1 − 0.166)). C.134: 2.1 → 2.7 (흡수 타이머 4.0 → 4.7 로 1칸 몸 총량이 0.39/초가 되어 C.97 을 지키려고 빈 몸은 0.37/초로). C.133: 1.9 → 2.1 (GDD 80장 v5.166 로 1칸 몸 블록 총량이 0.45/초가 되어 빈 몸 0.53/초보다 적어 "특성을 끼우면 일반 적을 더 빨리 잡는다"(C.97, humanbot 시험)가 깨짐 → 빈 몸만 0.48/초로)
    /** 장착 칸 수별 기본 블록 몫 (GDD 80장 v5.166, 사용자 "슬롯 하나 채울 때 마다 … 25%씩 줄여. 총 60%겠지?", C.133): 옛 몫 60·45·35% × 0.75^칸 = 45·25·15%.
     *  C.132 의 0.75^칸(75·56·42%)은 옛 몫보다 올라 "줄여"와 반대였다. 칸이 표보다 많으면 마지막 값. 기본 타이머 간격 = 흡수 블록 총 간격 × (1 − 몫) / 몫 (C.98 공식 그대로)
     *  나중에 추가할 거리(80장): 남은 기본 몫을 아이템·육성으로 더 줄이기 */
    basicShareBySlots: [1, 0.45, 0.25, 0.15],
    /** 기본 몫 하한 (C.649, GDD 7-6 v6.380 장착 블록 몫 보정 — provisional): 보정(무기 코등이 등)으로 기본 몫이 줄어도 이 밑으로는 안 간다.
     *  0.05 근거: 3칸 이상 15% 에서 코등이 +10(−10%p)이 딱 닿는 값 — 기본 블록이 아예 안 나오는 몸(노멀 강화가 헛것)은 막는다 */
    basicShareFloor: 0.05,
    /** 장착 흡수 칸이 2칸부터 1칸 늘 때마다 흡수 특성 타이머 간격 +비율: 간격 = combat.blockSpawnSeconds × (1 + 이 값 × (칸 − 1)). 칸이 많은 몸의 블록 총량을 누르는 지렛대 (C.98: 0.4 는 2~4칸 몸의 블록을 반으로 줄여 탑 30층 보스 2%·★1 원정 패배 20% 로 무너짐 → 0.1) */
    absorbedSlowdownPerSlot: 0.12, // C.174 (GDD 105장): 0.1 → 0.12 (막기 블록 몫이 공격 블록으로 돌아와 다른 계열 2칸 강적 86~88%).  C.136: 0 → 0.1 (막기·회복 속성 특성이 없어져 칸이 모두 공격 특성이 된 2칸 몸이 강해짐 — 2칸부터 흡수 몫 조금 느리게). C.132: 0.1 → 0 → C.133: 0 그대로 (기본 몫이 45·25·15% 로 줄어 흡수 블록 몫이 커짐 — blockSpawnSeconds 4.0 으로만 조정, dev-log C.133 표)
    /** 기본 블록 가중: 공격은 종족 계열 표의 계열 각각(3종), 막기 1, 회복 1 (합 36) */
    /*  C.118 (GDD 66장 3번): 막기·회복 7 → 3 — 방어+회복 몫 14/44 = 32% → 6/36 = 17%(약 절반), 그만큼 공격 쪽으로 */
    basicWeights: { attack: 10, guard: 3, heal: 3 },
    /** 막기·회복을 블록에서 뺀 몫 (GDD 105장 2번, C.174 provisional): 옛 출현표의 막기·회복 고정 몫(C.136 막기 0.08 + 회복 0.06)을 공격 블록에 돌려준다 — 공격 블록 생성 속도 × 1 / (1 − 이 값).
     *  옛 roleShare(C.173 막기 0.45)는 폐기 */
    freedRoleShare: 0.07, // 0.14(옛 몫 그대로)면 다른 계열 2칸 강적 88%·같은 계열 2칸과 차 30%p
    /** 막기·회복 기본 블록 세기 = 같은 역할 흡수 특성 블록 기본값(basicRoleBlocks) × 이 비율 (피해·막기 지속·회복량 모두) */
    basicGuardRatio: 0.7,
    basicHealRatio: 0.7,
    /** 막기·회복 블록 기본값 (옛 traits.json 의 *-guard·*-heal 값. C.136 GDD 84장 7번: 속성 막기·회복 특성은 삭제 — 막기·회복은 이 기본 블록뿐, 세기는 absorb.enhance 로) */
    basicRoleBlocks: {
      guard: { powerInAttacks: 1.5, chainBonus: { kind: 'reflect', value: 1 } },
      heal: { powerInAttacks: 1, chainBonus: { kind: 'cleanse', value: 40 } }, // cleanse value = 저장 게이지 (C.118: 옛 SP +40 → 저장 게이지 +40, 100 = 충전 1개라 비율 같음)
    },
    /** 성향 특성(GDD 39장 ①) 보정: 기본 블록 가중 배율 (attack = 기본 공격 3종), absorbedSpawn = 흡수 특성 타이머 속도 배율(속도 성향 — 44장 '흡수 몫 +10%p' 의 B안 판). 종족 무관 엔진 수치 */
    temperament: {
      atk: { attack: 1.4 },
      int: { attack: 1.4 },
      def: { guard: 1.8 },
      hp: { heal: 1.8 },
      spr: { guard: 1.4, heal: 1.4 },
      aspd: { absorbedSpawn: 1.1 },
      bspd: { attack: 1.4 }, // C.446: 블록속도 1위 = 지능 1위와 같은 모양 (마스터 추천안)
    } as Record<string, { attack?: number; guard?: number; heal?: number; absorbedSpawn?: number }>,
  },
  // ── 전투 v2(P4, C.6) 임시값: 실시간 자동 전투 + 스킬 블록 체인 (GDD 3-5). 시간은 초, 엔진은 틱으로 환산한다 ──
  // 모든 "양"은 플레이어 기본 공격 1회 피해(playerAttackDamage) = 1 단위 기준 (CLAUDE.md 규칙 3)
  combat: {
    /** 고정 틱 길이(초). 같은 시드 + 같은 입력 = 같은 결과 (GDD 3-5 임시 0.1초) */
    tickSeconds: 0.1,
    /** 굴리는 공격 분류 (GDD v6 7-10, provisional): 공격 분류 데이터가 mixed 인데 적 physicalShare 가 없을 때 물리로 나갈 비율(나머지 특수) */
    mixedPhysicalShare: 0.5,
    /** 자동 기본 공격 간격(초): 내 캐릭터 1.0, 적 1.5 (GDD 3-5) */
    playerAttackSeconds: 1.0,
    /** 속도 상한 (GDD v6.055 7절, 사용자 2026-11-13): 일반 공격 간격 ≥ 이 초 — 능력치·특성·장비·해방·가속을 다 합친 평타 타이머 간격에 적용.
     *  능력으로 생기는 추가 평타(연타·포효 등, 타이머 밖)는 무관 */
    attackSecondsMin: 0.3,
    /** 능력치만의 속도 끝 (GDD 7절 v6.373, 사용자 2026-12-05 "노력치로는 완전 다 찍어도 최고 속도 0.5초 … 0.3이 완전 한계"): 몸 능력치(종족값·노력치·계승·붕옥 보너스) 곡선 배율을 먼저 이 초 ÷ playerAttackSeconds 에서 자르고,
     *  그 뒤 노력치 밖 몫(장비 능력치·특성·진화체 능력·해방·가속·옵션)을 곱·빼서 attackSecondsMin 에서 다시 자른다. 넘친 몫은 버림 */
    attackSecondsStatMin: 0.5,
    /** 블록 생성 타이머 간격 ≥ 이 초 — 블록속도·특성·장비·해방·영창 스택·가속 소모품을 다 합친 결과에 적용. 능력으로 바로 생기는 블록(해방 순간 지급·충전·콤보 등)은 무관 */
    spawnSecondsMin: 1.0,
    /** 블록도 같은 두 단계 (GDD 7절 v6.373, provisional — 한계 1.0초 × 평타 비율 0.5/0.3 ≈ 1.7초): 기준 몸(흡수 0칸, 출현표 간격 basicSpawnSeconds × (1 − freedRoleShare) = 3.01초)이 능력치(블록속도)만으로 닿는 끝.
     *  엔진은 능력치 배율을 1.7 ÷ 3.01 ≈ 0.56 에서 자른다 — 특성·물공 몸처럼 출현표가 빠른 몸은 그 비율만큼 더 빠르다(노력치 밖). 끝은 spawnSecondsMin */
    spawnSecondsStatMin: 1.7,
    /** 속도 곡선 (GDD v6.055 8절, 사용자 2026-11-13 — 공격·블록 같은 모양): 간격 = 기본 간격 × (세계 기준 50 ÷ 능력치)^이 값 ÷ 배율, 0.01초 반올림.
     *  노력치를 다 채워도 상한에 못 닿게(평타 50 → 1.0·100 → 0.79·430 → 0.47초 / 블록 3.24 → 2.54 → 1.53초) */
    speedExponent: 0.35,
    enemyAttackSeconds: 1.5,
    /** 플레이어 기본 공격 1회 피해. 적 체력·공격력은 이 값의 N회 분량이라 기준 단위일 뿐이다 */
    playerAttackDamage: 10,
    /** "기본 공격 N회 분량" 보정: 적 체력 = hpInAttacks × 이 값 × 기본 공격 피해.
     *  블록·필살이 시간을 줄이므로, 봇(빈 슬롯 = 기본 블록만) 기준 일반 약 45초·강적 약 90초가 되게 맞춘다 (npm run balance, C.6 조정 1.5→2.8, C.8 일자 8칸 바에서 봇이 더 잘 붙여 일반 36초로 짧아져 2.8→3.4,
     *  C.63 내 치명타 평균 피해 +2.5%(5%·×1.5)만큼 3.4→3.48 — 치명타 전후 처치 시간이 같게) */
    hpAttackScale: 3.48,
    /** 전투 시간 배율 (GDD 62장, C.118 — 사용자 "한 전투 시간 자체를 반정도로 줄이고 속도는 고정"): 적·내·졸개 최대 체력에 곱한다. 0.5 = 처치 시간 약 절반.
     *  내 공격·적 공격·지속 피해·회복(최대 체력 비율)·보호막(최대 체력 비율)이 모두 체력 대비 2배가 되는 것과 같아 승률 구조는 유지된다. 화면 틱 속도(1배)는 그대로 */
    hpScale: 0.35, // C.306 (GDD 193장 1·62장): 0.5 → 0.35 — 1단계 새 몸 ★1 일반(사람형 봇) 21.8초·손 안 대면 51초 → 약 16초·36초 (적 체력 = hpInAttacks × 3.48 × 0.35 ≈ 1.2 회분)
    /** 적 등급별 체력 배율 (GDD 7-15 전투 시간 목표, 전투 시작 블록 3개 보정 — provisional): 적 체력 × hpScale × 이 값(등급 = 적 데이터 class, 보스는 elite). '권장 단계 N회 분량' 정의는 그대로 */
    hpClassScale: { normal: 1.27, elite: 1 } as Record<string, number>,
    /** 적 기본 공격 피해 배율 (C.306, GDD 193장 1, provisional): 전투가 짧아진 만큼(체력 ×0.7) 적 기본 공격 한 대에 적 등급별로 곱한다(보스·등급전·탑 적은 elite). 강공격·반격·졸개는 그대로(105장 수정 5 약 20% 유지).
     *  일반 1.2 = 새 몸 ★1 일반 한 판 피해가 전의 약 0.85 배(사용자 '체력 절반' 완화, 1단계 ★1 2바퀴 완주 25~70% 가드 안), 강적 1.5 = 짧아진 판에서도(1.4·1.45 는 다른 계열 2칸 강적 85.x%) 강적 60~85%·보스 ★2 50~70%·탑 강적 층 가드 유지(사람형 봇은 강공격을 다 막아 평타 피해만 먹힌다) */
    attackScale: { normal: 1.2, elite: 1.5 } as Record<string, number>,
    /** 내 최대 체력 배율 (C.118): 적과 같은 0.5 로 하면 강공격 한 방이 체력 대비 2배가 되어(피해 기대치는 같아도 한 방 변동이 커져) 강적·원정 패배가 2~4배로 뛴다(dev-log 표 A·B).
     *  0.7 이면 권장 ★ 강적 승률·원정 패배가 C.115 와 ±5%p(3단계 패배 +7%p), 새 몸 ★1 패배 11%, 보스전 ★2 76%(목표 50~70 보다 +6, D 0.6 은 48%·★1 패배 24% 로 가드 실패) */
    playerHpScale: 0.7,
    /** 적 데이터 hpInAttacks 기준값 (GDD 3-5 임시: 일반 약 30회, 강적 약 70회 분량). 밸런스 점검이 데이터가 이 근처인지 본다 */
    enemyHpInAttacks: { normal: 30, elite: 70 },
    /** 패턴 종류별 hpInAttacks 기준값 (C.15, GDD 14-5 임시): 속공은 약간 적게, 단단은 많게. 밸런스 점검이 데이터가 ±15% 안인지 본다 */
    enemyHpByKind: { basic: 30, swift: 28, sturdy: 40, 'heavy-seal': 80, 'heavy-chain': 80, stance: 70 },
    /** 육성이 올리는 값: 공격 배율 (GDD 3-2). 적 체력도 같이 올라 비율 유지. 육성 없음 = 1 */
    growthMultiplier: 1,
    /** 플레이어 체력 (= 기본 공격 15회 분량). 한 조우마다 새로 시작. 강적(약 90초)을 기본 블록만으로도 버틸 여지가 있게 100→150 (C.6 봇 점검) */
    /*  C.63: 적 치명타(3%·×1.5)로 늘어난 패배를 치명타 전 수준으로 150→154 (밸런스 조정 4회차, 마스터 결정, dev-log C.63) */
    playerMaxHp: 154,
    /** 조우당 시간 제한(초). 넘기면 패배 (GDD 3-5) */
    timeLimitSeconds: 150,
    /** 적 공격 피해 흔들림 ±비율 (같은 시드면 같다). 봇 승률이 0/100% 로만 갈리지 않게 */
    enemyDamageVariance: 0.25,
    /** 블록 바 일자 8칸 (GDD 3-5 v0.8, 크퀘식). 6칸 트레이(C.6) → 8칸: 한 줄에 같은 블록을 붙여 놓을 여유를 준다 */
    trayCapacity: 8,
    /** 전투 시작 블록 (GDD 7절 v6.295, 사용자 2026-12-01 "전투 첫 시작하면, 블록 계산식 맞춰서 3개 주고 시작하고", C.603 — provisional): 출현표 평소 뽑기로 n개(칸 수 상한), 생성 타이머는 0부터 */
    startBlocks: 3,
    /** 시작 블록 보이는 간격 (GDD 7절 v6.320 사용자 2026-12-02 "전투 시작하면 띵띵띵하고 블록이 생겨야지", C.610 — provisional, 화면만): 엔진은 시작에 3개를 받고, 블록 바가 이 간격(초, 전투 시간)으로 하나씩 평소 등장 연출(is-popin)로 보인다 */
    startBlockGapSeconds: 0.25,
    /** 연속 사용 줄 세우기 (GDD 7절 v6.295 '연속 사용은 순서대로 하나씩', C.603): 블록 시간줄 중에 누른 블록은 바에 남아 줄 순서를 받고, 앞 블록 후딜레이가 끝나면 쓰인다. false = 옛 동작(누르면 바로 — 수치만 보는 옛 엔진 시험용) */
    useQueue: true,
    /** 흡수 skill 특성 하나당 블록 생성 간격(초, 특성마다 타이머 — GDD 44-1 B안, 2칸부터 blockPool.absorbedSlowdownPerSlot 만큼 늘어남). 기본 블록은 blockPool 의 별도 타이머. 바가 가득 차거나 봉인 중이면 멈춘다 (C.98 4 → 6.5: 기본 블록이 같이 나오게) */
    blockSpawnSeconds: 4.6, // C.134: 4.0 → 4.6 (GDD 83장 해방이 해방 슬롯 특성 블록을 몰아서 주므로 평소 흡수 블록을 조금 덜 — 1칸 몸 강적 가드 ≤85%, familySpawnSlowdown 과 같이). C.118: 6.5 ÷ 1.7 = 3.8 → C.132: 5.4 → C.133: 4.0 (GDD 80장 v5.166 기본 몫 45·25·15% — 흡수 블록이 몫의 대부분이 되고 기본 블록보다 세서, 총량(초당)은 C.132 보다 적게: 1칸 0.45 · 2칸 0.67 · 3칸 0.88. 조정 4회(3회 + balance:check 관문): 2.4·칸당 0.27 → 1칸 강적 98% · 3.2·0.12 → 93% · 3.8·0.03 → 87% · 4.0·0)
    /** 같은 계열 공격 특성이 슬롯에 둘 이상이면 서로 체인이 쉬워지므로(GDD 17-3), 그 계열 블록의 생성 간격을 (같은 계열 특성 수 − 1)당 이 비율만큼 늘린다 (C.34). 계열이 하나뿐이면 영향 없음 */
    familySpawnSlowdown: 0.15, // C.174 (GDD 105장): 0.5 → 0.15 (다른 계열 2칸과 같은 계열 2칸 강적 승률 차가 26~30%p 라 가드 60~85 안에 둘 다 못 들어감).  C.136 A안: 0.7 → 0.5 (강적 공격 ×1.42 로 같은 계열 2칸 강적이 65% 근처 — 가드 하한 60 여유). C.136: 0.2 → 0.7 (GDD 84장 6번 확률표: 같은 블록이 연달아 나와 같은 계열 2칸 몸 강적이 77 → 94% — 이 몫을 줄임). C.134: 1 → 0.2 (저장 필살기가 빠지고 해방 슬롯 1칸이 한 특성만 내서 같은 계열 2칸 몸 강적이 48% 로 — 가드 60~85%)
    /** 체인 배율: 체인1 ×1.0, 체인2 ×2.2, 체인3 ×3.6 (GDD 3-5) */
    chainMultipliers: [1, 2.2, 4.0], // C.705: 3단계 3.6 → 4.0 (체인3 적 행동 지연 삭제 보정, provisional — 종족 설정 families 3단계 multiplier 와 같이)
    /** 특성별 추가 효과가 붙는 최소 체인 (GDD 3-5 "체인3 … + 추가 효과") */
    chainBonusFromChain: 3,
    // SP 게이지·필살 블록(spPerBlock·spMax·specialPowerInAttacks)은 C.118 에 삭제 (GDD 66장: 필살기는 저장형 필살기만)
    /** 기본 공격 블록 (GDD 44장: 기본 블록 5종 중 공격 3종 — 종족 계열 표의 계열마다 하나): 기본 공격 N회 분량 */
    basicBlockPowerInAttacks: 3,
    /** 기본·공격 블록 체인 추가 효과: 없음 (C.705, GDD 7 v6.433 사용자 2026-12-08 "없애" — 옛 { stagger 1.5 } 적 행동 1.5초 지연). 3단계 = 위력 배율만 */
    basicBlockChainBonus: null as { kind: 'reflect' | 'cleanse'; value: number } | null,
    /** 적 체력 구간 강화 (GDD 8-8 v6.162 진화 전 허무 블록, C.531 provisional — 사용자 2026-11-23 "상대 피 20% 단위로 나눠서 점점 쎄지게 해. 대신 40%보다 높을 땐 다른 블록보다 약하게"):
     *  특성 데이터 foeHpBands 블록의 위력 배율 = 적 체력 비율이 above 초과인 첫 구간의 mult (위에서부터). 처형 없음 */
    foeHpBands: [{ above: 0.8, mult: 0.6 }, { above: 0.6, mult: 0.75 }, { above: 0.4, mult: 0.9 }, { above: 0.2, mult: 1.2 }, { above: 0, mult: 1.6 }],
    /** 막기 (GDD 105장 수정 v5.233, C.177 provisional — 옛 체인별 지속·경감·충전 3칸 대체): 게이지가 guardGaugeSeconds 에 걸쳐 0 → 100% (성향 def·강화 = 속도),
     *  다 차야 누르고, 누르면 guardSeconds 동안 강공격 완전 막기(일반 공격 경감 없음, 막기 동안 공격 멈춤) */
    guardGaugeSeconds: 8, // C.177: 105장 추천 약 6초 → 8 (강공격 간격 8~11초 + 예고 2초 — 6·14초 모두 강적 승률 차이 1~2%p 라 추천에 가깝게)
    guardSeconds: 0.5,
    /** 전투 [장비] 발동 (GDD 105장 수정 4): 쿨다운(초), 전투 시작 때 쿨다운 × gearStartCooldown */
    gearCooldownSeconds: 20,
    gearStartCooldown: 0.5,
    /** 강공격 배율 (101장 추가 결정 5번): 적 데이터 heavyInAttacks(기본 공격 N회 분량) × 이 값. 3 = heavy-seal(1.6회분) 한 방이 권장 단계 몸 최대 체력의 약 45% (C.173 측정: ×1 에서 약 15%, 5.7 이면 약 85%) */
    heavyHitMultiplier: 1.33, // C.177 (GDD 105장 수정 5: 권장 단계 최대 체력 약 20%): 3 → 1.33 (×1 ≈ 15%). C.174 (101장 추가 결정 3: 약 45%, 밸런스 봇은 막기 블록 있으면 강공격 다 막음). C.173 A안(마스터 ×3 약 45%) → 탑·사냥터 가드로 2.5(약 37%)
    /** 연속 강공격(heavy-chain) 한 타 배율: 예고 한 번 = 강공격 한 방이라 여러 타의 합이 heavy-seal 한 방과 비슷하게 (× 1.6 ÷ (0.7 × 3) ≈ × 0.755) */
    heavyChainHitMultiplier: 1, // C.177: 1.33 × 0.755 ≈ 1 (세 타 합 = 한 방 약 20%). C.174: 3 × 0.755 ≈ 2.25. C.173: 2.5 × 0.755 ≈ 1.9 → 1.4
    /** 일반 적 강공격 (GDD 7-10 v6.614, C.901 provisional — 사용자 2026-12-17 "방어가 너무 비중이 적다. 일반 적도 강공격 쓰게 하자"): 일반 적(class normal, 특수 행동 패턴 없음)의 패턴 종류별 강공격.
     *  엔진 강공격(예고·막기 게이지·heavyHitMultiplier) 그대로 — 강적보다 약하게: 간격 길게(강적 8초) · 예고 길게(강적 2초) · 한 방 = 그 적 일반 공격 × heavyPerAttack(≈ 기본 공격 1회분, 강적 1.6회분 → 권장 단계 최대 체력 약 12%).
     *  일반 전투 약 16~18초 · 막기 게이지 8초라 한 판에 보통 1번(9초 → 예고 2.5초 → 11.5초 착탄). 레퍼런스: 세키로 일반 잡병 위험 공격(예고 약 0.5~1초, 몇 번 칼질에 한 번) · 엘든 링 일반 몹 강공격(준비 모션 약 1초) · 하데스 일반 적 돌진(예고 약 1초, 4~6초마다) — 자동 전투·버튼 하나라 예고는 더 길게.
     *  예고 중에도 일반 공격 타이머는 흐른다(keepAttackTimer — 원정 일반 적은 판당 일반 공격 약 2번이라, 예고가 일반 공격 한 대를 지우면 늘 막는 봇의 받는 피해 −26% → 바퀴 곡선 가드 깨짐. 1차 시도 attackScale.normal 1.2 → 1.38 은 ★1 쉬움·★2 어려움이 같이 나와 되돌림) */
    normalHeavy: {
      basic: { everySeconds: 9, castSeconds: 2.5, heavyPerAttack: 4.2 },
      swift: { everySeconds: 9, castSeconds: 2.5, heavyPerAttack: 7.7 },
      sturdy: { everySeconds: 10, castSeconds: 2.5, heavyPerAttack: 3.5 },
    } as Record<string, { everySeconds: number; castSeconds: number; heavyPerAttack: number }>,
    /** 블록 플레이 보정 (GDD 84장 3번, C.136 provisional — 사용자 "블록 캐는 평타캐보다(블록 다 쓴다고 할 시), 좀 더 쎄고 클률 살짝 더 높게"): 블록 공격 피해 배율·치명 확률 가산
     *  C.136 A안(마스터): ×1.1·+3%p → ×1.15·+4%p (상한). 올린 만큼 강적 attackInAttacks ×1.42 로 상쇄 (dev-log C.136) */
    blockPlayDamage: 1.2, // C.174 (GDD 105장): 1.15 → 1.2 (막기 블록 피해가 없어져 불 블록형 일반 처치가 평타형(물공)보다 빠르지 않음 ×1.01 — 84장 3번 가드)
    blockPlayCrit: 0.04,
    /** 추가 데미지 기본값 (GDD 7-3 v6.399, C.672): 내 일반 공격·블록 1타가 닿을 때 그 타 최종 피해(치명 포함) × 값을 같은 순간 별도 피해로 한 번 더. 원천(장신구·각인 등)은 [사용자 지정 대기] — 지금은 테스트 입력만 */
    extraDamage: { basic: 0, block: 0 },
    /** 공허 블록 (GDD 101장, C.173 provisional): 따로 도는 공허 타이머 없음 — 블록이 하나 생길 때마다(기본·특성 블록 모두) 그 자리가 이 확률로 공허 블록으로 바뀐다.
     *  확률 = voidChance(기본 몫) + 리스크 게이지(C.513, 옛 컨디션)·환경·5바퀴 이후·폭주(호로화) 가산(voidChanceBonus), 상한 voidChanceMax. 사용 피해 = 기본 공격 N회 분량,
     *  히든 진화체(진화체 데이터 hidden) 몸이면 voidPowerHiddenInAttacks */
    voidChance: 0.02, // C.174: 3% → 2% (강공격 45%·연속 ×2.25 에서 canyon·탑 25층 가드; 공허 0% 면 canyon 31%로 가장 큰 몫). C.173: 옛 0.15/3초 별도 시계 → 출현표 안 몫 (101장 1번 기본 10% → balance 가드로 3%: 끝 광기·강적 승률·canyon 패배)
    voidChanceMax: 0.5, // C.173: 0.8 → 0.5 (101장 1번 상한)
    voidPowerInAttacks: 1, // C.173: 8 → 1 (101장 2번, 진짜 패널티)
    voidPowerHiddenInAttacks: 8, // C.173: 히든 진화체는 옛 값 그대로 (101장 3번)
    /** 폭주(리스크 돌파) 중 공허 블록 위력 상한 (C.643, GDD 7-8 — 마스터AU 12-03 너프 ①: 히든 몸만 돌파가 이득이던 것. 4단계 히든 몸만 8 → 4 — 일반 몸 1·3단계 히든 통로 8 은 그대로(통로까지 걸면 canyon 3단계 원정 패배 55 → 71%).
     *  측정(사람형 봇 ★4 강적): 히든 불뇌 융합 돌파 처치 시간 −19% → −8%(승률 97 → 81%) · 일반 몸은 돌파가 손해 그대로(+13~17%·승률 44%). 비교안 '히든은 돌파 공허 가산 +20%p 빼기'는 −20%(효과 없음 — 이득 대부분이 폭주 피해 ×1.3·경직 없음) */
    voidPowerFrenzyMax: 4,
    /** 공허 블록 경직 (101장 추가 결정 2번): 쓰면 이 시간(초) 동안 기본 공격·블록 생성 멈춤(막기 상태와 같은 멈춤). 히든 진화체는 0 */
    voidStunSeconds: 2,
    /** 치명타 (C.63, GDD 28장 5번, 마스터 추천 provisional): 물리·마법 합친 하나. 내 기본 확률 5%, 치명 피해 ×1.5,
     *  기본 공격·스킬 블록·체인·필살·콤보·해방·저장형 필살 모두 대상(공허 블록·반사·독 지속 피해 제외). 적도 같은 규칙(기본 확률 3%).
     *  특성 critChance 가 확률을 더하고(합), 상한 critChanceMax */
    critChance: 0.05,
    critMultiplier: 1.5,
    enemyCritChance: 0.03,
    /** 치명 상한 70% (사용자 확정 2026-11-23, GDD 7-4 v6.182 — C.529, 옛 50%). 돌파 = 물 치명 특성(상한 + 그 특성 값)·지정 진화체 능력(evoAbilityCaps.critBreakMax)만 */
    critChanceMax: 0.7,
    /** 치명 두 값 (GDD 126-1 확정 ②, C.220): 위 critChance·critChanceMax = 평타 치명, 아래 = 블록 치명(블록·체인·콤보·공허 제외·해방 블록). 각 기본 5%·상한 70%(C.529).
     *  블록형 몸의 블록 보정 +4%p(blockPlayCrit)는 블록 치명에 더해진다(물공 몸 제외 — 지금과 같은 값). 특성·장비 치명 가산은 두 값에 함께 (진화체별 나눔은 2차) */
    blockCritChance: 0.05,
    blockCritChanceMax: 0.7,
    /** 타격 지연(초, GDD 214장, C.357): 공격 주기(평타 타이머·블록 발동 시각)는 그대로, 피해만 그 공격 모션이 닿는 순간만큼 뒤 틱에 들어간다(초당 피해 동일).
     *  여기 값은 화면이 없을 때(봇·시뮬)의 기본값 = 사람형 종이인형 공격 동작 타격 시각(motions.json attack.hit 300ms). 화면은 실제 동작 데이터(hit 프레임 시각)로 바꿔 넣는다(attackFx hitDelaysOf). 0 = 바로 */
    // GDD 245장 3: heavy 는 피해를 미루지 않는다 — 강공격은 예고가 끝나는 틱에 바로 판정, 화면이 빔 모션을 이만큼 앞서 시작(heavy-windup)해 그 틱에 빔이 닿는다
    hitDelay: { basic: 0.3, block: 0.3, enemy: 0.3, heavy: 0.3, counter: 0.3 } as { basic: number; block: number; blockBy?: Record<string, number>; enemy: number; heavy: number; counter: number },
    /** 몸동작 길이(1배 초, GDD 7-2 '빠른 간격의 모션'·'모션 중엔 평타 없음'·'블록 연속 사용 = 절충안', C.448): 몸동작만(이펙트 제외), hit = 첫 타격(앞 자르기 한도).
     *  fastMax 1.5 = 최대 빨리 감기(사용자 2026-11-13). basic·block 은 화면이 없을 때(봇·시뮬)의 기본값 = 사람형 종이인형 attack 600/300ms · skill 1400/800ms(motions.json).
     *  화면은 실제 동작 데이터로 바꿔 넣는다(attackFx motionsOf). 블록 모션이 재생 중이거나 줄을 서 있으면 평타 타이머가 멈춘다 */
    /** blockLength (GDD 7절 v6.226 '같은 진화 단계 = 블록 모션 길이 통일', 사용자 2026-11-27 "모션은 체인상관없이 1.2초 고정시켜 일단. 아쥬커스 달면 1초 바스트로데 0.9 아란칼 0.8초로" — provisional, C.552):
     *  블록 몸동작 총 길이(1배 초), 체인 무관(줄에 값 하나). 1·2단계 = default 1.2 · 3단계(tierIndex 2) 1.0 · 4단계(tierIndex 3) 0.9 · 아란칼화/만해 구상화 뒤 ascended 0.8. 두 종족 공통.
     *  옛 C.476: default [0.8, 1.0, 1.2](1/2/3체인) · byTier {}.
     *  그림은 그대로 재생 배율만 바꾸고(실제 동작 길이 ÷ 기준 길이), 타격 시각도 같은 배율 — 엔진(평타 멈춤·타격 틱)과 화면(동작·이펙트 재생)이 같은 값. 몸 그림이 없는 몸·noMotion 블록은 0 그대로 */
    motion: { fastMax: 1.5, basic: { total: 0.6, hit: 0.3 }, block: { total: 1.4, hit: 0.8 }, blockLength: { default: [1.2], byTier: { '2': [1.0], '3': [0.9] }, ascended: [0.8] }, windupStretchMax: 2 } as { /** 짧은 블록 동작의 준비 동작(타격 앞)을 최대 이 배까지 늘인다 — 남는 시간은 타격 자세 멈춤 (GDD 7절 v6.320 '바라처럼 준비 → 타격 → 돌아옴', C.610 provisional) */ windupStretchMax?: number; fastMax: number; basic: { total: number; hit: number }; block: { total: number; hit: number }; blockBy?: Record<string, { total: number; hit: number }>; blockLength?: { default: readonly number[]; byTier?: Record<string, readonly number[]>; ascended?: readonly number[] }; tier?: number },
  },
  /** 전투용 소모품 (GDD 105장 수정 3·108장 3번, C.177 provisional): 장비 화면 소모품 칸에 넣으면 전투 [소모품]이 전투당 1번 쓴다. 값 = 골드 */
  battleItems: {
    // 체력 회복 물건 4종 (GDD 144장 1·145장 4, C.223 provisional): 모험 걷기·전투 중 + 방(마을)에서도 쓴다(GDD 5절 v6.491, C.760). daily = 상점 하루 판매 수(기기 날짜)
    // 소형 회복약 10%(id heal-patch) · 중형 회복약 25%(id battle-potion) · 대형 회복약 50%(id heal-salve) · 치료제 100%(옛 우라하라 체력 포션 id — 상인도 그대로 판다)
    'heal-patch': { effect: 'heal', fraction: 0.1, price: 1500, daily: 5 },
    'battle-potion': { effect: 'heal', fraction: 0.25, price: 3000, daily: 3 },
    'heal-salve': { effect: 'heal', fraction: 0.5, price: 6000, daily: 2 },
    'w-hp-potion': { effect: 'heal', fraction: 1, price: 15000, daily: 1 },
    'battle-haste': { effect: 'haste', seconds: 5, spawnMult: 2, price: 1750 },
  } as Record<string, { effect: 'heal'; fraction: number; price: number; daily: number } | { effect: 'haste'; seconds: number; spawnMult: number; price: number }>,
  // 보관함 소모품 보유 상한(옛 inventory.consumableCap 9)은 삭제 (C.651, 사용자 2026-12-05 "소모품 보유갯수 제한 없애고")
} as const;

patchTree('balance/combat', COMBAT); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)

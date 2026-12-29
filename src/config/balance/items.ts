// 펫·장비·대장간·무기·설계도 (GDD 9·10절)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

import { patchTree } from '../patch/runtime';

export const ITEMS = {
  /** 펫 (GDD 90장, C.144 마스터 초안 provisional — 이름·수치 모두 가칭). 1마리만 데리고 다닌다.
   *  효과 = 1단계 값 × (1 + affinityStep × (친밀도 − 1)) → 5단계 2배. 친밀도 = 데리고 다닌 원정 바퀴(대기 모드 바퀴 포함) 누계가 affinityLaps 에 닿을 때마다 +1.
   *  gold = 원정 전투·보스 골드 +8% · belly = 원정 허기 오름 −15% · guard = 전투 시작 보호막(최대 체력 4%) · seekWanderer = 우라하라 마주칠 확률 +25%(칸마다 확률 × 1.25) · seekTile = 바퀴 끝 타일 보상 +1장 확률 10%.
   *  얻기: 원정 바퀴 끝 lapDropChance(2%, 이미 가진 펫이면 dupGold 골드) · 우라하라 전설 품목(w-pet-egg) · 첫 진화 때 무작위 1마리 선물 */
  pets: {
    // effects { gold 0.08 · seekWanderer 0.25 · seekTile 0.1 } → C.650 unique 표로 옮김 (pet-gold value · pet-seek value·value2)
    affinityLaps: [10, 30, 60, 100] as number[],
    affinityStep: 0.25,
    lapDropChance: 0.02,
    dupGold: 40, // C.917 (사용자 2026-12-17 "드랍 골드는 롤백시켜"): C.915 ×25 취소 — 옛 값
    /** 펫 공격 (GDD 9-4 v6.377 펫 몸통박치기, C.650 provisional — 옛 C.397 3초·0.2): seconds 간격으로 기본 공격 × fraction × 공격력 강화 × 친밀도 배율 피해.
     *  공격 속도 강화로 간격 ÷ (1 + spd 단계 × step), minSeconds 아래로는 안 간다. 목표 = 펫이 전체 처리량의 약 8~12% (봇 측정, dev-log C.650) */
    attack: { seconds: 2, fraction: 0.4, minSeconds: 1 },
    /** 펫 강화 (GDD 9-4 v6.377, 사용자 2026-12-05 — 펫마다, provisional): 축마다 0~max 단계, 비용 = 골드 costBase + costStep × 지금 단계 (실패 없음).
     *  atk = 펫 공격 피해 × (1 + step × 단계) · spd = 펫 공격 간격 ÷ (1 + step × 단계) · uval = 고유 특성 수치 × (1 + step × 단계) ·
     *  uspd = 고유 특성 속도(펫마다 speed: duration = 유지 시간 × (1 + step × 단계) / period = 주기 ÷ (1 + step × 단계) / value2 = 둘째 수치 × (1 + step × 단계)) */
    // C.820 (GDD 9-4 v6.538, 사용자 2026-12-10 "강화하면 두 수치가 같이 조정돼야지 저걸 따로 하면 어떡하냐"): 옛 uval·uspd 두 축 → 고유 특성 한 축 uniq —
    //  한 단계 = 수치 × (1 + step) · 속도 × (1 + speedStep) 같이, 최대 = 옛 두 축을 끝까지 올린 효과, 한 단계 비용 = 그 펫에 있는 옛 축 수만큼 (costBase + costStep × 단계) (provisional)
    upgrade: {
      atk: { max: 20, step: 0.02 },
      spd: { max: 10, step: 0.02 },
      uniq: { max: 10, step: 0.08, speedStep: 0.06 },
      costBase: 3000,
      costStep: 1500,
    } as Record<'atk' | 'spd', { max: number; step: number }> & { uniq: { max: number; step: number; speedStep: number }; costBase: number; costStep: number },
    /** 펫 고유 특성 (GDD 9-4 v6.386, C.659 — 사용자 2026-12-05 최종 지시, 수치 provisional). 펫 id → 수치. 수치 × 친밀도 배율.
     *  버프(aspd·atk·int·allelem) = firstSeconds 뒤 처음, every(n)초마다 duration(m)초 동안 value. 한 번(spawn·shield·echo·heal) = every 초마다 —
     *  spawn 블록 1개 · shield 공격 무시 방어막(적 일반 공격 1번 무효, 강공격 못 막음, 1개까지) · echo 따라 쓰기 횟수 +1(cap 까지 쌓임, 내 블록 피해 × value 추가) · heal 최대 체력 × value.
     *  상시(reward 모험 보상 +·seek) = 원정 내내 value. speed: both = ④ 강화가 n 짧게·m 길게 · period = n 만 · value2 = 둘째 수치 · none = ④ 없음. noValue = ③ 수치 강화 없음 */
    unique: {
      'pet-soul': { value: 0.12, every: 14, duration: 5, speed: 'both' },
      'pet-solita': { value: 0.15, every: 14, duration: 5, speed: 'both' },
      'pet-chappy': { value: 0.15, every: 14, duration: 5, speed: 'both' },
      'pet-kukkapuro': { value: 0.2, every: 14, duration: 5, speed: 'both' },
      'pet-yoruichi': { value: 0, every: 8, speed: 'period', noValue: true },
      'pet-gold': { value: 0, every: 20, speed: 'period', noValue: true },
      'pet-wakame': { value: 0.3, every: 10, speed: 'period', cap: 5 },
      'pet-butterfly': { value: 0.04, every: 30, speed: 'period' },
      'pet-kon': { value: 0.1, speed: 'none' },
      'pet-seek': { value: 0.25, value2: 0.1, speed: 'value2' },
    } as Record<string, { value: number; value2?: number; every?: number; duration?: number; cap?: number; noValue?: boolean; speed: 'both' | 'period' | 'value2' | 'none' }>,
    /** 버프 펫의 첫 발동 (전투 시작 뒤 초) */
    uniqueFirstSeconds: 3,
    /** 펫 공통 특성 (GDD 9-4 v6.377 탈착식, 사용자 2026-12-05 — 모든 펫이 공유하는 풀, provisional): 펫마다 slots 칸, 강화 0~maxPlus.
     *  수치 = base + step × 강화. elem = 그 속성 내 공격 피해 +% (속성마다 1종) · stat = 그 능력치 +% (체력·힘·지능·방어·정신력, 속도 2종 제외) ·
     *  heal = 회복력 +%(전투 소모품·펫 회복·걷기 회복 물건) + healItemEvery 강화마다 회복 소모품 1개 더 쓸 수 있음(전투당·바퀴당·미로 횟수) ·
     *  taken = 받는 피해 −% · revive = 전투마다 1회 쓰러질 때 최대 체력 × % 로 일어남(한 펫에 1개만).
     *  얻기 = 뽑기 상점 펫 특성 뽑기(gacha.petTraitDraw) · 강화 = 같은 특성 enhanceSame 개 + 골드 enhanceBase + enhanceStep × 지금 강화(= 5,000 × 다음 단계, 실패 없음) · flat = 그 능력치 +고정값(노말) · tierOf = 무리 → 티어 · sell = 티어별 판매 골드(뽑기 값보다 싸다). 공통 특성은 첫 번째 칸 펫 것만 듣는다 */
    common: {
      slots: 3,
      maxPlus: 10,
      enhanceBase: 5000,
      enhanceStep: 5000,
      enhanceSame: 1,
      healItemEvery: 5,
      kinds: {
        elem: { base: 0.05, step: 0.015 },
        stat: { base: 0.04, step: 0.01 },
        heal: { base: 0.1, step: 0.03 },
        taken: { base: 0.03, step: 0.007 },
        revive: { base: 0.15, step: 0.025 },
        flat: { base: 3, step: 1 },
      } as Record<'elem' | 'stat' | 'heal' | 'taken' | 'revive' | 'flat', { base: number; step: number }>,
      tierOf: { flat: 'normal', stat: 'rare', elem: 'rare', heal: 'epic', taken: 'epic', revive: 'legendary' } as Record<'elem' | 'stat' | 'heal' | 'taken' | 'revive' | 'flat', 'normal' | 'rare' | 'epic' | 'legendary'>,
      sell: { normal: 300, rare: 1500, epic: 4000, legendary: 15000 } as Record<string, number>,
    },
  },
  /** 장비 (GDD 9-1 v6.384 장비 개편 1차, C.657 provisional). 칸 = 방어구·장신구 1·2·3 (무기 = 고유 무기 provisional.weapon, 신발 삭제).
   *  드롭: 이긴 전투마다 dropChance(일반·강적·보스) → 등급 dropGrades(%) — 전설 없음. 기본 상점 = 노말 shopPrice(★ = 지금 단계 권장). 보관 상한 cap — 넘치면 판매가 골드.
   *  balance:check 기준 봇은 장비 없음(가드 그대로). 참고 줄 '그 단계 평균 장비' = refLoadout */
  gear: {
    // C.657 장비 개편 1차 (GDD 9-1 v6.384, 사용자 2026-12-05 — 수치 전부 provisional, 기획 초안 gear-plan-1205 v2.2 2·3·4장):
    //  능력치 줄 = 내 능력치(종족값 + 노력치)의 비율(0.12 = 12%, 사용자 2026-12-22 확정 범위표 — 옛 '★ 기준 능력치 R × 비율' 고정값 폐지). 얻을 때 [최소, 최대] 안에서 줄마다 굴림(0.1% 단위).
    //  장비끼리 더해 한 번만 곱한다. 회피·치명·속성 피해·블록 확률·받는 피해 − 는 그 비율 그대로 더함.
    //  표에 없는 줄(양방 방어구, 덤 체력 줄, 올스탯, 올속성, 블록 확률) = 옛 비율을 가운데로 ±15%.
    armorLines: {
      normal: { def: { def: [0.1, 0.14] }, spr: { spr: [0.1, 0.14] }, both: { def: [0.043, 0.057], spr: [0.043, 0.057] }, hp: { hp: [0.1, 0.14] }, dodge: { dodge: [0.02, 0.02] } },
      rare: { def: { def: [0.15, 0.19], hp: [0.051, 0.069] }, spr: { spr: [0.15, 0.19], hp: [0.051, 0.069] }, both: { def: [0.06, 0.08], spr: [0.06, 0.08], hp: [0.051, 0.069] }, hp: { hp: [0.2, 0.25] }, dodge: { dodge: [0.03, 0.03], hp: [0.051, 0.069] } },
      epic: { def: { def: [0.2, 0.25], hp: [0.068, 0.092] }, spr: { spr: [0.2, 0.25], hp: [0.068, 0.092] }, both: { def: [0.077, 0.103], spr: [0.077, 0.103], hp: [0.068, 0.092] }, hp: { hp: [0.27, 0.33] }, dodge: { dodge: [0.04, 0.04], hp: [0.068, 0.092] } },
    } as Record<string, Record<string, Record<string, readonly [number, number]>>>,
    //  장신구 = 일반·영웅·전설 (레어 없음 — 사용자 2026-12-05 "아니, 일반, 영웅, 전설로 가자. 일반은 진짜 일반, 영웅은 우라하라 상점이나 특수한 방식으로만, 전설은 제작만 가능하게").
    //  옵션 1줄(accLines[옵션][일반·영웅] = [최소, 최대]): stat = 능력치 하나(체력·힘·지능·방어·정신력) · allStat = 다섯 능력치 각각 · elem = 그 속성 피해 ·
    //  allElem = 모든 속성 피해 · block = 메인 블록 확률 +%p(무기 코등이와 같은 칸 mainBlockShareBonus — 상한 blockPool.mainShareMax) · crit = 치명 확률 · motion = 블록 몸동작 길이 −. 옵션은 고르게 무작위(능력치 5 + 올스탯 + 속성 8 + 올속성 + 블록 + 치명 + 모션)
    accLines: {
      stat: [[0.07, 0.09], [0.12, 0.16]], allStat: [[0.021, 0.029], [0.038, 0.052]], elem: [[0.04, 0.06], [0.08, 0.1]], allElem: [[0.017, 0.023], [0.034, 0.046]],
      block: [[0.017, 0.023], [0.034, 0.046]], crit: [[0.01, 0.02], [0.025, 0.035]],
      motion: [[0.02, 0.03], [0.05, 0.07]], // 블록 모션 시간 − (C.977, 사용자 2026-12-24 "장신구중에 모션 시간 감소 옵션도 추가하자")
    } as Record<string, readonly (readonly [number, number])[]>,
    /** 전설 공통 효과 3줄 (GDD 9-1 v6.425, 사용자 2026-12-07 "고유 효과는 그대로 갖고있고, 나머지 공통 효과를 3개 해서 그거 각각 변환, 세공, 강화할 수 잇게"):
     *  줄 = 효과 종류(방어구 풀 체력·방어·정신력·회피·받는 피해 − / 장신구 풀 = 장신구 옵션 전부) + 기본 수치. 기본 수치 = [최소, 최대] 안의 세공 굴림 q(0~1) 자리 (범위 = 사용자 2026-12-22 확정표, 올스탯·올속성·블록·받는 피해는 옛 범위 그대로).
     *  색(노멀·레어·영웅·전설) = q 가 cuts 아래 몇 번째 구간인지 — 하위 40% · 30% · 20% · 10%. 줄 강화 0~maxUp, 단계마다 × (1 + upStep) 곱(복리 — 세공 값이 클수록 이득) */
    legendOpts: {
      count: 3,
      armor: { hp: [0.09, 0.21], def: [0.06, 0.14], spr: [0.06, 0.14], dodge: [0.02, 0.04], taken: [0.018, 0.042] } as Record<string, readonly [number, number]>,
      accessory: { stat: [0.08, 0.2], allStat: [0.027, 0.063], elem: [0.05, 0.13], allElem: [0.024, 0.056], block: [0.024, 0.056], crit: [0.02, 0.04], motion: [0.04, 0.1] } as Record<string, readonly [number, number]>,
      cuts: [0.4, 0.7, 0.9] as readonly number[],
      maxUp: 10,
      upStep: 0.05,
    },
    /** 장비 '모션 시간 −' 합 상한 (C.977, provisional) */
    motionCap: 0.3,
    /** 장비 회피 합 상한 (+10%p — 초월자 기본 회피 10% 보다 크지 않게) */
    dodgeCap: 0.1,
    /** 강화 = 전설만 (GDD 9-1 "강화는 전설등급만") — 가방 상세 창, +1~+maxPlus(C.663 +10), 비용 = 골드 enhanceCost × 다음 단계 + 그 장비 재료 종류마다 smith.enhanceMats[다음 단계 − 1]개. 단계마다 모든 옵션 × (1 + plusStep × 단계) */
    maxPlus: 10,
    plusStep: 0.1,
    enhanceCost: { legendary: 6000 } as Record<string, number>,
    /** 옛 세이브 노말~영웅 강화 환급 (형식 112 → 113): 쓴 골드 = 이 값 × (1 + … + 단계) — 옛 enhanceCost 그대로 */
    oldEnhanceCost: { normal: 30, rare: 60, epic: 120, legendary: 240 } as Record<string, number>,
    dropChance: { normal: 0.03, elite: 0.25, boss: 0.6 },
    // 전설 = 제작으로만 (GDD 9-1 v6.384 "전설등급은 무조건 제작밖에 안되고") — 옛 전설 칸은 영웅으로 (elite 11+2 → 13 · boss 27+8 → 35)
    dropGrades: {
      normal: { normal: 80, rare: 17, epic: 3, legendary: 0 },
      elite: { normal: 55, rare: 32, epic: 13, legendary: 0 },
      boss: { normal: 25, rare: 40, epic: 35, legendary: 0 },
    } as Record<string, Record<string, number>>,
    shopPrice: 5000, // 30000 → 5000 (사용자 확정 2026-12-24 "상점 노말장비 5천원")
    /** 전설 판매가 (파는 곳이 없어 표로, provisional) = (전설 설계도 500,000 + 제작 25,000) × 1/5. 나머지 등급 = 파는 곳의 값 × 1/5 (engine/sellPrice.ts gearSellPrice) */
    sellLegendary: 105000,
    cap: 1000, // 40 → 1000 (사용자 2026-12-22 "가방 칸 한 1000개로 늘려")
    /** balance:check '그 단계 평균 장비' 참고 줄 (C.657): 레어 양방 방어구 + 일반 장신구 정신력·치명·방어 (강화 없음 — 장신구는 드롭·상점에서 일반만) */
    refLoadout: { grade: 'rare', accGrade: 'normal', armor: 'both', acc: ['spr', 'crit', 'def'] as readonly string[] },
  },
  /** 대장장이 (C.663, GDD 9-2 v6.390 — 사용자 2026-12-05 "대장장이는 그냥 장비 제작만 하는거로 하자" · "대장장이는 해방하면 열리게 해." · "각종 초기화권은 대장장이 제작에 소모품 제작 추가해서 거기서 제작도 가능하게"
   *  — 수치 전부 provisional, 기획 초안 gear-plan-1205 4장): 해금 = unlocks.smith(해방 클리어).
   *  craft = 전설 제작: 그 장비 재료(legends materials) 종류마다 matEach 개 + 골드 gold, ★ = 지금 단계 권장(상점과 같음), 기본 옵션 + 랜덤 1줄(특화 옵션 미구현).
   *  convert·refine = 전설 공통 효과 줄 변환·세공(GDD 9-1 v6.425 — 옛 reroll '랜덤 옵션 다시 굴리기' 대체).
   *  enhanceMats = 전설 강화 +n 에 드는 그 장비 재료 종류마다 개수(+1~+10: 1·1·2·2·3·3·4·4·5·5 — 초안 추천안), 골드는 gear.enhanceCost.legendary × n.
   *  items = 소모품 제작(초기화권): 재료 + 골드 → 그 품목 1개. 값 근거 = 상점가(evItems.resets 50·400)의 대략 절반 골드 + 가공 재료 몇 개.
   *  matDrop = 이긴 강적·보스 전투에서 재료 22종 중 무작위 count[0]~count[1] 개 (원정 끝 정산, 지고 와도 받음) — 재료 던전만으로는 전설 하나에 37판 넘게 걸려서(초안 4-2) */
  /** 영웅 장비 설계도 (C.681, GDD 9-2 — 마스터 추천안, 사용자 2026-12-07 "니맘대로 정해", provisional): 대장장이에서 설계도 1장 + 재료(종류마다 matEach) + 골드 gold → 그 영웅 장비 1개.
   *  재료 = 방어구는 종류별 2종(가죽·금속 계열), 장신구는 공통 2종(가면 조각·반짝이는 보석) — 전설 제작(재료 5·골드 1000)의 절반 몫 */
  blueprint: {
    matEach: 3,
    gold: 12500,
    armorMats: { def: ['mat-leather-thick', 'mat-steel'], spr: ['mat-leather-supple', 'mat-obsidian'], both: ['mat-leather-tough', 'mat-metal-supple'], hp: ['mat-leather-thick', 'mat-leather-tough'], dodge: ['mat-leather-light', 'mat-metal-light'] } as Record<string, string[]>,
    accessoryMats: ['mat-mask-shard', 'mat-gem-shiny'] as string[],
  },
  smith: {
    craft: { matEach: 5, gold: 25000 },
    /** 전설 공통 효과 줄 (GDD 9-1 v6.425): 변환 = 다른 효과로(그 줄 강화 0, 재료 반환 없음) · 세공 = 기본 수치 다시 굴림 — 둘 다 옛 '랜덤 옵션 다시 굴리기' 값 그대로(재료 2·골드 300).
     *  줄 강화 +n = 재료 enhanceMats[n − 1] 개씩 + 골드 gear.enhanceCost.legendary × n (옛 장비 하나 강화 표 그대로 — 줄마다 따로라 세 줄 다 올리면 3배) */
    convert: { matEach: 2, gold: 7500 },
    refine: { matEach: 2, gold: 7500 },
    enhanceMats: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5] as readonly number[],
    items: {
      'ev-reset-1': { mats: { 'mat-dye': 1, 'mat-abrasive': 1 } as Record<string, number>, gold: 625 },
      'ev-reset-10': { mats: { 'mat-dye': 4, 'mat-abrasive': 4, 'mat-gem-shiny': 2 } as Record<string, number>, gold: 5000 },
      // 코딩393 (GDD 9-2 v6.413, 기획D level-design-1205 ⑦장 표 — provisional): 노력치 전체 = −10 재료의 3배 + 1500 골드 · 특성 초기화권 = 보스 재료(전용 보스 재료가 아직 없어 '온전한 가면'·'반짝이는 보석' 임시) + 2000 골드
      'ev-reset-all': { mats: { 'mat-dye': 12, 'mat-abrasive': 12, 'mat-gem-shiny': 6 } as Record<string, number>, gold: 37500 },
      'trait-reset': { mats: { 'mat-mask-whole': 3, 'mat-gem-shiny': 3 } as Record<string, number>, gold: 50000 },
    } as Record<string, { mats: Record<string, number>; gold: number }>,
    matDrop: { chance: { normal: 0, elite: 0.1, boss: 0.3 } as Record<'normal' | 'elite' | 'boss', number>, count: [1, 2] as readonly [number, number] },
  },
  /** 고유 무기 (C.583, GDD 9-1 v6.269 사용자 2026-11-30 "무기는 각 고유 무기 들고있는거고 … 붕옥처럼 무기만 따로 강화" — 수치 전부 provisional):
   *  무기 칸 = 아이템이 아니라 그 트랙 캐릭터의 고유 무기. 강화 단계 0~maxLevel(실패 없음), 비용 = 골드 goldPer × 다음 단계 + 제련석 stonesPer × 다음 단계.
   *  단계마다 무기 능력치 줄(옛 무기 힘/지능 줄 자리) = round(그 단계 기준 능력치 × statPerLevel × 단계) — 진화체 타입 물리 = 힘, 특수 = 지능, 혼합(타입 없음 포함) = 반씩.
   *  refLevel = balance:check '그 단계 평균 장비' 참고 줄의 무기 몫(옛 무기 레어 +2 = 0.09 × 1.2 = 0.108 ≈ 0.018 × 6).
   *  각인 칸 = slotLevels 의 단계에 닿을 때마다 1칸(최대 slotLevels.length). 각인석 = 등급 4단계 × 효과(옛 장비 특수 효과 계열 — 계열 블록 피해·강적·보스 피해·치명 피해·시작 보호막),
   *  값 = engrave[효과][등급 순서]. 박기·빼기 자유(뺀 각인석은 가방으로). 드롭 = 이긴 강적·보스 전투 engraveDrop[상대] 확률, 등급 = gear.dropGrades[상대] */
  // C.595 (GDD 9-1 v6.297 부위 4개, 사용자 2026-12-01 — provisional): 부위마다 따로 0~maxLevel(트랙 4개, 비용식 = 옛 무기 강화 그대로 부위마다).
  //  statPerLevel = 칼날(옛 무기 능력치 줄 그대로) · critPerLevel = 손잡이 치명 확률(+6 = 1.5% = 옛 레어 장신구 치명 줄·옛 무기 +6 참고 줄과 같은 크기) ·
  //  guardPerLevel = 코등이 방어·정신력 각각(둘 합 +6 = 0.108 = 옛 무기 +6 줄과 같은 크기) · slotLevels = 각인 부위 단계.
  //  refLevel = 참고 줄 '그 단계 평균 장비'의 부위마다 단계(옛 무기 +6 = 재화 1+…+6 = 21 몫 → 네 부위 +3 = 6 × 4 = 24 몫, 옛 refLevel 6)
  // C.748 (GDD 9-1 v6.478 — 사용자 2026-12-09 "무기 강화 한 100강으로 하자. 수치는 지금꺼 100에 맞춰서 쪼개"): maxLevel 10 → 100. 옛 +n 효과 = 새 +10n 효과
  //  (단계마다 효과 ÷10: speedPerLevel 0.006 → 0.0006 · blockSharePerLevel 0.01 → 0.001 · damagePerLevel 0.01 → 0.001, 사이 단계는 선형 — 반올림은 같은 식) · 각인 칸 +1·+5·+10 → +10·+50·+100 ·
  //  refLevel 3 → 30(같은 참고 줄) · 비용 = 0→100 총비용이 옛 0→10 총비용(골드 80 × 55 = 4400 · 제련석 1 × 55 = 55)과 같게, 곡선 모양(다음 단계에 비례) 유지 —
  //  다음 단계 n 비용 = round(총비용 × n(n+1)/2 ÷ 5050) − round(총비용 × (n−1)n/2 ÷ 5050) (누적을 반올림해 차이를 쓰니 총합이 정확히 맞고, 앞 단계 제련석은 0 인 칸이 있다). 세이브 = 부위 단계 ×10(형식 127)
  weapon: {
    maxLevel: 100,
    // C.649 (GDD 9-1 v6.376 부위 효과 교체, 사용자 2026-12-05 "무기 강화는 손잡이=공속, 블속, 코등이 물마크확, 칼날=물마뎀 강화로 ㄱㄱ" — provisional, 기준 +10 = 장비 한 칸 이하):
    //  speedPerLevel = 손잡이 공격속도·블록속도 각각 round(기준 능력치 97.5 × 0.006 × 단계) → +10 = 6·6(합 12 = 전설 신발 공격속도 줄 12 한 줄) — 노력치 밖 몫(0.3초·1초 끝, GDD 7절)
    //  blockSharePerLevel = 코등이 메인 블록 확률(다른 칸 몫 → 메인 블록 몫, %p — 사용자 2026-12-05 "장착한 블록 확률 증가 … 코등이도 효과 이거로") → +10 = 10%p
    //   (옛 규칙의 측정: 장착 블록 몫 85% → 95% ≈ 블록 수 +12% — 장신구 한 칸 수준) · damagePerLevel = 칼날 내 피해(물리·특수) → +10 = +10% = 출정품 '용기' 한 칸(power 0.1)
    speedPerLevel: 0.0006,
    blockSharePerLevel: 0.001,
    damagePerLevel: 0.001,
    refLevel: 30,
    /** 0 → maxLevel 총비용 (옛 0→10: 골드 goldPer 80 × 55 · 제련석 stonesPer 1 × 55) — 단계 비용은 engine/weapon.ts weaponEnhanceCost */
    costTotal: { gold: 110000, stones: 55 },
    /** 각인 칸 수 (C.796, GDD 9-1 — 사용자 2026-12-10 "각인칸 3개 띄우는거로 가자 … 각인 슬롯 자체는 강화 없애. 아예 시스템상 없애."): 각인 부위 강화(옛 slotLevels +10·+50·+100) 삭제 — 처음부터 3칸 */
    engraveSlots: 3,
    /** 각인석 강화 (C.796 — 사용자 2026-12-10 "각인석 강화는 단순히 수치 증가고 +3강까지 가능(대신 각인은 좀 후반 콘텐츠로 할거라 강화에 재화 존나많이 들게)", 수치 provisional):
     *  +n 마다 효과 = 기본 값 × (1 + rate × n)(정수 효과는 반올림·강화마다 적어도 +1) · 실패 없음 · 비용 = cost[다음 단계 −1] × gradeMult[등급 노말·레어·영웅·전설].
     *  근거: 무기 부위 0→100 총비용(골드 4400 · 제련석 55)이 한 단위 — 노말 +1 한 번이 부위 하나 다 올리는 값쯤, 전설 0→+3 = 골드 93,000 · 제련석 570(부위 21개·10개 몫) */
    engravePlus: { max: 3, rate: 0.15, cost: { gold: [75000, 200000, 500000] as readonly number[], stones: [20, 50, 120] as readonly number[] }, gradeMult: [1, 1.5, 2, 3] as readonly number[] },
    /** 각인석 합성 (C.796 — 사용자 2026-12-10 "아래등급 각인석 3개 합성하면 확률로 윗등급 각인석 뜸", 수치 provisional): 같은 등급 count 개(강화 0) + 골드 → chance[재료 등급 노말·레어·영웅] 로 윗등급 1개,
     *  실패 = 재료 중 1개만 돌아옴. 근거: 우라하라 각인석 값(레어 400 · 영웅 900 · 전설 1800)의 절반쯤을 골드로, 확률은 윗등급일수록 낮게 */
    engraveFuse: { count: 3, chance: [0.6, 0.4, 0.2] as readonly number[], gold: [5000, 11250, 22500] as readonly number[] },
    /** 각인석 효과 × 등급 [노말·레어·영웅·전설] (C.661, GDD 9-1 v6.388 사용자 2026-12-05 "무기 각인도 만들자. 일단 공속, 블속, 깡 힘, 깡 지능, 깡 속성, 내 블록 확률 증가 만들어." — provisional,
     *  옛 계열 블록 피해·강적·보스·치명 피해·시작 보호막 대체). 근거: 공속·블속 = 같은 등급 ★4 신발 공속 줄(5·7·9·12) · 힘·지능 = 같은 등급 ★4 장신구 힘 줄(4·5·7·9) ·
     *  속성 = 지금 진화체 속성의 속성 피해 %(옛 계열 블록 피해 각인 3·5·8·12% 그대로) · 블록 = 장착 블록 몫 %p(1·2·3·5, 코등이 +1~+5 몫 — 기본 몫 하한 5% = 3칸 15% 의 1/3) */
    engrave: { aspd: [5, 7, 9, 12], bspd: [5, 7, 9, 12], atk: [4, 5, 7, 9], int: [4, 5, 7, 9], element: [3, 5, 8, 12], blockShare: [0.01, 0.02, 0.03, 0.05],
      /** 발동형 12종 (C.995, GDD 9-1 — provisional): 확률·피해·회복은 %, 폭주 게이지·승리 컨디션은 점수 */
      startBlock: [25, 45, 70, 100], opener: [3, 5, 7, 10], hitHeal: [3, 5, 7, 10], critNext: [8, 12, 16, 24], alternate: [4, 6, 8, 12], chainShield: [2, 3, 4, 6],
      hurtBlock: [6, 9, 13, 18], lowTaken: [5, 8, 11, 15], voidGauge: [4, 6, 8, 12], releaseHeal: [3, 5, 7, 10], winCondition: [1, 2, 3, 4], goldGain: [3, 5, 7, 10] } as Record<string, readonly number[]>,
    /** 발동형 각인석의 고정 값 (등급과 상관없음, provisional): 초반 피해 시간(초) · 타격 회복량(최대 체력 %) · 체인 보호막 체인 수 · 보호막 시간(초) · 위기 방어 체력(% 이하) */
    engraveFx: { openerSeconds: 8, hitHealPct: 1, shieldChain: 3, shieldSeconds: 3, lowTakenAt: 30 },
    engraveDrop: { normal: 0, elite: 0.08, boss: 0.25 } as Record<'normal' | 'elite' | 'boss', number>,
  },
} as const;

patchTree('balance/items', ITEMS); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)

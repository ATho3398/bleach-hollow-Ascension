// 투트랙·붕옥·합체·초월자·환생 (GDD 12절)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

import { patchTree } from '../patch/runtime';
import type { TybwModeNumbers } from './types';

export const TRANSCEND = {
  // ── 투트랙·붕옥·합체 (GDD 22-3·22-9, 수치 provisional) ──
  twoTrack: {
    /** 슬롯 하나의 캐릭터 트랙 수 */
    maxTracks: 2,
    // 다른 종족 트랙·붕옥 탭은 스토리 모험 3챕터 보스 첫 처치(adventure.unlockChapter.track) 순간 열린다 (C.734 — 옛 '스토리 전부 클리어', C.412 옛 openTierIndex 폐기)
  },
  hogyoku: {
    /** 붕옥 개발 = 재료마다 따로 강화하는 트랙 3개 (GDD 12-3 v6.014~v6.016, C.425·C.426 provisional — 사용자 "재료마다 따로 강화임 … 각 강화탭마다 50까지").
     *  트랙 id = 재료 id (soul 세공·고순도 윤활제 · shard 정제·혼백 여과기 · essence 주입·영압 결정 — 이름은 data/hogyoku).
     *  비용(C.426, GDD v6.016 사용자 확정) = n강에 그 트랙 재료 n × costPerLevel 개 (1강 1개 ~ 50강 50개, 세 트랙 같음 — 트랙 하나 합 1275).
     *  개발 %(종합 해방도) = 세 트랙 강 수 평균 ÷ trackMax. 1~trackHalf강 = 반각성부터, 그 위 = 공명부터(트랙마다) */
    trackIds: ['soul', 'shard', 'essence'] as const,
    costPerLevel: 1,
    /** 트랙 하나 최대 강 (100% = 세 트랙 모두 이 강 = 합체 조건) */
    trackMax: 50,
    /** 반각성으로 갈 수 있는 마지막 강(그다음은 공명 필요) (12-3) */
    trackHalf: 25,
    /** 합체 뒤 트랙마다 돌아가는 강 (GDD 12-4 v6.017 사용자 "붕옥 60%으로 돌리자" — 31~50강 진행만 0, 30강 = 개발 60%). 이 값 하나로 바꾼다 */
    afterFusionLevel: 30,
    /** 붕옥 데미지 (GDD 12-3 v6.406, C.679 — 사용자 지정 수치 2026-12-07 "걍 붕옥데미지로 넣어. 그리고 이건 그냥 내 뎀 증가 효과인데 … 붕옥 부위 강화별 1%씩 올려서 총 150%붙여줘"):
     *  세 트랙(세공·정제·주입) 강 1마다 붕옥 데미지 +1%, 세 트랙 50강 = +150%. 계산 = 기본 피해 기준 덧셈(마스터AV (나), 사용자 "다름거 적용 안된 기본 뎀에서 … 붕옥뎀 증가된 만큼만"):
     *  내 1타 최종 피해 + 1차 피해(위력 × 공격 ÷ 방어 — 상성·속성·치명·증가 데미지·버프 전) × 비율. 옛 perStepBonus(강마다 전 능력치 +0.1%)는 삭제 */
    damagePerStep: 0.01,
    /** 초월자 보유 1종마다 전 능력치 배율 + (C.679: 능력치 999 위로도 얹힌다) */
    perTranscendentBonus: 0.02,
    /** 첫 초월자 획득 영옥 (25-1 일회성 달성 보상) */
    firstTranscendentJade: 10,
  },
  // ── 붕옥 재료 드롭 (GDD 12-3 v6.015, C.425 provisional — 사용자 "사냥 및 우라하라에서 구할 수 있고"): 슬롯 공유, 붕옥 등장 전에도 쌓인다(표시는 등장 뒤).
  //    모험에서 이긴 전투마다 귀환(정산) 때 굴린다: 일반 = normalChance 확률로 1개, 강적 = eliteCount 개 확정, 보스 = bossCount 개 확정. 재료마다 weights 비율로 고른다.
  //    공급 목표(GDD v6.016): 원정 한 번에 재료 합 약 10개 — npm run balance '붕옥 재료 공급'(완전 개방까지 원정 n회). 우라하라 판매는 wanderer.items 'w-hg-*' ──
  hogyokuDrops: {
    // C.426 (GDD v6.016 공급 목표 = 원정 한 번에 재료 합 약 10개, 봇 평균): 일반 승리 7.3 × 1 + 강적 0.8 × 3 ≈ 9.8개.
    // 비용이 세 트랙 같아져(n강 = n개) 비율도 같게 — 옛 4:1.5:1 은 26~50강 비용이 트랙마다 달랐을 때 값
    normalChance: 1,
    eliteCount: 3,
    bossCount: 8,
    /** 키 = 강화 트랙 id(hogyoku.trackIds) — soul 고순도 윤활제 · shard 혼백 여과기 · essence 영압 결정 */
    weights: { soul: 1, shard: 1, essence: 1 },
  },
  // ── 초월자 전용 블록 수치 (GDD 12-4 v6.048 '아이젠', C.441 — 전부 provisional, 마스터 추천안). 키 = 초월자 id → 블록 id(초월자 데이터 kit.blocks).
  //    이름·장치 종류(반격 창·영창 스택·해방 치환·되살아나기)는 src/data/transcendents/transcendents.json 의 kit — 엔진은 장치만 보고 id 분기 없음 ──
  transcendentKits: {
    aizen: {
      /** 기본 회피율 (적 공격 한 번을 통째로 피함 — 폭주 회피와 같은 장치, 큰 쪽) */
      evadeChance: 0.1,
      /** '깨져라, 경화수월': 전투당 1회 되살아나는 체력 비율 */
      revive: { hpFraction: 0.3 },
      /** 붕옥 감응도 · 붕옥 융합 (GDD 12-4 v6.054, C.444 — 사용자 2026-11-13): 감응도 = 아이젠 트랙의 리스크 게이지 그 자체(전투는 원정 리스크로 시작, 끝나면 원정에 반영 — 옛 C.443 전투 전용 start 20 삭제).
       *  최솟값 floor(원정·둥지·전투 어떤 감소도 이 밑으로 안 감 — 데이터 kit.riskFloor), minRisk 이상이면 언제든 융합(지속 시간 없음), 융합 중 minRisk 밑으로 떨어지면 풀림. 최대 = risk.limit(100) */
      riskRelease: { floor: 20, minRisk: 30 },
      /** 회피 성공 뒤 치명 버프 (GDD 12-4 v6.066, 사용자 2026-11-14): 회피하면 seconds 3초 동안 치명 확률 +critChance 20%p(평타·블록, 상한 그대로)·치명 피해 배율 +critDamage 0.3.
       *  다시 회피하면 3초를 새로 셈. 융합 중엔 회피가 없어 안 붙음. critDamage 0.3 = 마스터 추천안 provisional */
      evadeBuff: { seconds: 3, critChance: 0.2, critDamage: 0.3 },
      blocks: {
        /** 경화수월: 등장 = 고정 기본 몫 base 0.12 + 폭주 블록 공식(voidChanceOf) × voidScale 1 (C.489 GDD v6.121 사용자 2026-11-18 "경화수월 안나옴" — 12%는 마스터 추천안 provisional, 옛 공식만 = 기본 2%)
         *  — 블록마다 따로 굴림, 붕옥(order 0) 다음(order 1), 둘 다 안 걸리면 귀도 (v6.066 사용자 2026-11-14, 옛 고정 몫 weight 0.1 삭제)
         *  · 레일 최대 2 · 기본 공격 ×1.6 · 반격 창 0.8초(C.476 v6.106 사용자 "ㅇㅇ 해" — 마스터 추천안 provisional, 옛 0.5초)(피해 ×1.5 · 치명 +30%p · 그 공격 손실 체력 50% 회복 — 즉시 재생성은 v6.050 삭제) */
        kyoka: { weight: 0, voidSlot: { base: 0.12, voidScale: 1, order: 1 }, maxOnRail: 2, power: 1.6, tiers: [1], counter: { windowSeconds: 0.8, damageMult: 1.5, critBonus: 0.3, healLostFraction: 0.5 } },
        /** 귀도: 1체인 ×1.2 · 2체인 ×2.0 · 3체인 ×3.2. 3체인마다 영창 +1, 스택당 생성 주기 −0.2초(최대 −1.0초), 5스택 → 다음 3체인 흑관 ×4.5 + 적 3초 공격 불능 */
        kido: { weight: 0.9, power: 1, tiers: [1.2, 2.0, 3.2], stack: { cutPerStack: 0.2, maxCut: 1.0, full: 5 }, finisher: { power: 4.5, enemyStunSeconds: 3 } },
        /** 프라고르(붕옥 융합 중 붕옥 블록 자리, v6.052): 1체인 ×2.4 · 2체인 ×3.6 · 3체인 울트라 프라고르 ×5.0. 융합 중 몫 0.6(귀도 0.9 와 나눔 — C.476 v6.106 사용자 "ㅇㅇ 해" 마스터 추천안 provisional, 옛 0.35 — 울트라 프라고르가 실제로 나오게). 쓰면 1블록마다 감응도 −riskCost 3(C.445, 옛 5) */
        fragor: { weight: 0.6, power: 1, tiers: [2.4, 3.6, 5.0], riskCost: 3 }, // C.445 사용자: 5 → 3 (3체인 −9) · C.476: 몫 0.35 → 0.6
        /** 붕옥 블록(폭주 블록 자리, v6.052): 등장 = 고정 기본 몫 base 0.15 + 폭주 블록 공식(voidChanceOf) × voidScale 1 (C.489 GDD v6.121 사용자 2026-11-18 "붕옥 존나 안나옴" — 15%는 마스터 추천안 provisional, 옛 v6.066 공식만), 먼저 굴림(order 0),
         *  감응도 100 이면 안 나옴(riskGain 이 있는 블록). 쓰면 패널티 없이 감응도 +riskGain 10. 피해 = 허 블록과 같은 기본 공격 1회분(power 1, 경직 없음 — 추천안). 융합 중엔 프라고르로 바뀐다 */
        hogyoku: { weight: 0, power: 1, tiers: [1], voidSlot: { base: 0.15, voidScale: 1, riskGain: 10, order: 0 } },
      },
    },
    // 이치고 기본 모드 (GDD 12-4 v6.069, C.454 — 사용자 2026-11-14 설계, 수치 전부 마스터 추천안 provisional). 천년혈전 모드 [미정] — 수치 없음
    ichigo: {
      /** 호로화 = 리스크 게이지 그 자체(데이터 kit.riskDrain): 모험 출발·보스전 시작 때 risk.limit(100)으로, 깎이기만 한다(패널티 없음).
       *  각호고(만해) 중엔 블록이 안 깎고 월아천충 평타마다 −shotCost 5(v6.072, 옛 20) + tickSeconds 1초마다 −tickCost 4(v6.070), 0 이면 각호고가 풀린다 — 유지 약 4초 목표 */
      riskDrain: {
        shotCost: 5,
        tickSeconds: 1,
        tickCost: 4,
        /** 무월수련: 호로화 0 이면 평타 +perBasic 2 · 블록 1개당 +perBlock 4, full 100 이면 가득 → [무월]. 그동안 주는 피해 × damageMult 1.5 (v6.074) */
        mastery: { perBasic: 2, perBlock: 4, full: 100, damageMult: 1.5 },
        /** 최후의 월아천충: 무월 중 평타 1대마다 스택 +1, stacks 10 이면 다음 평타 = 기본 공격 × power 30 + 바의 월아천충 블록 1개당 × perBlock 4(소모, v6.070 — 옛 8·1.0) → 무월 풀림·호로화 100·무월수련 0 */
        final: { stacks: 10, power: 30, perBlock: 4 },
        /** 평타 bonusBlockEvery 5대마다 월아천충 블록 1개 추가 생성 (v6.070, 생성 주기와 무관 — 바가 가득이면 없음) */
        bonusBlockEvery: 5,
      },
      blocks: {
        /** 월아천충 블록(참월 — 이 블록만 나옴): 피해 없이 다음 평타 = 월아천충(기본 공격 × chargeShot 2.0)을 체인 수만큼 충전.
         *  쓸 때 체인 1·2·3 = 호로화 −chainRiskCost 5/8/10 · 만해 게이지 +chainGauge 6/9/11 (v6.074 — 참월 → 각호고 약 20초, 옛 10/15/19·12/18/23; 블록당 효율이 떨어져 1블록 연타 유도).
         *  몸동작 없음(v6.073 — 평타가 안 멈춘다) */
        getsuga: { weight: 1, power: 0, tiers: [1, 1, 1], chargeShot: 2.0, chainRiskCost: [5, 8, 10], chainGauge: [6, 9, 11] },
      },
      /** 천년혈전 모드 (GDD 12-4 v6.075~v6.088, C.460 — 수치 전부 provisional): 자세 소도/대도, 스택으로 만해(혈쇄참월·천쇄참월). 데이터 kit.modes[천년혈전] 의 자세 장치마다 */
      modes: {
        tybw: {
          /** 자세: [자세] 재사용 대기 switchSeconds 1초 · 스택 지속 stackSeconds 5초(그 자세로 때릴 때마다 갱신) · 상한 stackMax 30 · 만해 가능 releaseAt 20 */
          stance: { switchSeconds: 1, stackSeconds: 5, stackMax: 30, releaseAt: 20 },
          /** 스택 효과 (v6.086 '임의로'): 소도 1스택 공격속도 +speedPerStack 1% · 대도 1스택 평타 피해 +powerPerStack 1% */
          speedPerStack: 0.01,
          powerPerStack: 0.01,
          /** 혈쇄참월 분신: 바의 소도 블록 perChain 3개(3체인)마다 1명, 최대 max 2명 — 평타마다 같은 피해로 한 대씩 (블록 소모 없음) */
          clones: { perChain: 3, max: 2 },
          /** 대도 평타 간격 고정 attackSeconds 1초 · 천쇄참월 중 releaseAttackSeconds 0.8초 — 더 빠른 공속 몫은 (고정 간격 ÷ 원래 간격) 배 추가 피해 */
          fixed: { attackSeconds: 1, releaseAttackSeconds: 0.8 },
          /** 대도 유지 보너스: 대도 자세 유지 1초마다 물리 공격력 +perSecond 2%, 최대 +max 30% — 자세를 바꾸면 0 */
          hold: { perSecond: 0.02, max: 0.3 },
          /** 발도 충전: 대도 블록을 누르고 있다 평타 전에 떼면 다음 평타 × (1 + (maxPower 2.5 − 1) × 누른 시간 ÷ fullSeconds 0.9초) · stackEverySeconds 0.3초마다 대도 스택 +stacks 3.
           *  평타 시각을 넘기면 자세 무너짐 = 그 평타 취소 + breakSeconds 3초 동안 받는 피해 +breakTaken 30% */
          draw: { maxPower: 2.5, fullSeconds: 0.9, stackEverySeconds: 0.3, stacks: 3, breakSeconds: 3, breakTaken: 0.3 },
          /** 패링 (대도 자세의 막기 버튼): 판정 창 windowSeconds 0.35초 — 강공격이 이 창에 닿으면 성공: 피해 0 · 대도 스택 +stacks 5 · 적 자세 무너짐 stunSeconds 1초(적 행동 정지) ·
           *  방어 무시 피해 = 기본 공격 × power 2 (적 방어 ignoreDefense 50% 무시 — 100% 면 나눗셈이 0) · 막기 게이지 다시 가득 */
          parry: { windowSeconds: 0.35, stacks: 5, power: 2, ignoreDefense: 0.5, stunSeconds: 1 },
          /** 천쇄참월: 평타 강화 기본 × basicPower 2.5(발도 최대와 같음) · 블록 = 회색(못 씀), 누르면 불 켜기 최대 max 5 ·
           *  패링 성공 때 켠 블록 1개당 대도 스택 +perStacks 1 · 방무 피해 +perPower 20% · 적 자세 무너짐 +perStun 0.3초 / 강공격 피격 때 1개당 받는 피해 +perTaken 15% · 패링·피격 뒤 모두 꺼짐 */
          lanterns: { basicPower: 2.5, max: 5, perStacks: 1, perPower: 0.2, perStun: 0.3, perTaken: 0.15 },
          /** 블록: 소도 = 보통 물리 블록(체인 ×1.2/2.0/3.2, 혈쇄참월 분신 수를 정함) · 대도 = 발도 충전(피해 없음, 체인 안 됨) */
          blocks: {
            kodachi: { weight: 1, power: 1, tiers: [1.2, 2.0, 3.2] },
            odachi: { weight: 1, power: 0, tiers: [1] },
          },
        },
      },
    },
  } as Record<string, { evadeChance?: number; evadeBuff?: { seconds: number; critChance: number; critDamage: number }; revive?: { hpFraction: number }; riskRelease?: { floor: number; minRisk: number };
    riskDrain?: { shotCost: number; tickSeconds: number; tickCost: number; mastery: { perBasic: number; perBlock: number; full: number; damageMult: number }; final: { stacks: number; power: number; perBlock: number }; bonusBlockEvery?: number };
    blocks: Record<string, {
    weight: number; maxOnRail?: number; power: number; tiers: readonly number[]; riskCost?: number; voidSlot?: { base?: number; voidScale: number; riskGain?: number; order: number };
    chargeShot?: number; chainRiskCost?: readonly number[]; chainGauge?: readonly number[];
    counter?: { windowSeconds: number; damageMult: number; critBonus: number; healLostFraction: number };
    stack?: { cutPerStack: number; maxCut: number; full: number };
    finisher?: { power: number; enemyStunSeconds: number };
  }>;
    modes?: Record<string, TybwModeNumbers> }>,
  /** 초월자 성장 (GDD 12-4 v6.048, C.441 provisional): 초월자 트랙은 이긴 전투마다 '초월 조각'(슬롯 공유) — 일반 1·강적 3·보스 8. 전용 블록 강화 1~maxLevel 강, 강마다 그 블록 피해·회복 +perLevel, n강 비용 = costPerLevel × n 조각 */
  transcendentGrowth: { drops: { normal: 1, elite: 3, boss: 8 }, maxLevel: 10, perLevel: 0.08, costPerLevel: 10 },
  // ── 환생 (GDD 22-1·22-7, 수치 provisional) ──
  rebirth: {
    /** 들어갈 수 있는 단계 (tierIndex, C.220: 3 = 4단계 바스트로데/수석 대원) */
    minTierIndex: 3,
    /** 환생 직전 노력치(계승분 포함)의 이 비율을 누적 계승에 더한다. 누적 상한 없음 */
    evCarryRate: 0.1,
    /** 첫 환생에만 주는 영옥 (25-1 일회성 달성 보상) */
    firstJade: 10,
    /** 이름 옆 ★ 표시: 이 횟수 미만은 ★ 를 횟수만큼, 이상이면 ★ + 숫자 */
    starsUpTo: 5,
    /** 환생 노력치 상한 (GDD 8-1·11-4 v6.584, C.870 provisional — 사용자 2026-12-14 "내가 쌓은 노력치 비례해서 상한도 늘어나는 시스템임"):
     *  환생 1번에 4단계 노력치 총 상한이 최대 evCapPerRebirth 오른다 — 능력치마다 최대 몫(evCapPerRebirth 를 4단계 능력치 하나 상한(999 − 종족값) 비율로 나눈 정수) ×
     *  (이번 생 그 능력치 노력치(계승분 포함) ÷ 그 능력치 몫 상한(총 상한 × 같은 비율)), 내림. 다 찍으면 +340, 덜 찍으면 덜 오름. 환생 evCapRebirthMax 회까지(6회째부터 안 오름) */
    evCapPerRebirth: 340,
    evCapRebirthMax: 5,
  },
} as const;

patchTree('balance/transcend', TRANSCEND); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)

// 성장·진화 — 능력치·흡수·리스크·진화·특성·패시브·노력치 (GDD 8절)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

import { patchTree } from '../patch/runtime';

export const EVOLUTION = {
  /** 기본 호로 색 숨은 조건 (GDD 15절 '색 고르기', C.850 → C.876 provisional): 그 속성 블록을 이 수만큼 흡수하면(누적 — 진화해도 이어짐, 환생하면 새 몸부터) 다음에 홈에 왔을 때 그 색이 열린다.
   *  C.876 사용자 2026-12-15 "속성 15번 흡수 너무 빡세 한 5번으로 ㄱㄱ" — 15 → 5. 조건은 화면에 안 보인다 */
  skinUnlock: { elementAbsorbs: 5 },
  // ── 흡수·리스크(P3) 임시값. 기획서 4-1: 11-3(계통·특성 풀), 11-4(리스크 수치)가 미정 ──
  absorb: {
    /* 흡수 가능 조건(weakChain3ForAbsorb 우위 체인3 횟수·우위 마무리·첫 흡수 보장)은 C.125 에 삭제 (GDD 71장: 이기면 언제나 흡수) */
    /** 특성 후보 수: 일반 적은 1~2개 중 무작위, 강적은 항상 2개 (GDD 4장 "후보 1~2개") */
    candidatesElite: 2,
    candidatesNormalMax: 2,
    /** 공격 계열 섞임 (GDD 18-8 ③, C.41, 임시): 장착한 공격 특성이 이 수보다 적은 계열이면, 흡수 후보에 아직 없는 계열의 공격 특성을 1개 끼워 넣는다(그 계통에 있을 때). 첫 흡수(장착 skill 없음)는 서로 다른 계열 공격 후보 2개 */
    attackFamilyGuarantee: 2,
    /* 슬롯 안 같은 속성 3개 → 속성 보너스(elementBonusCount·elementSkillBonus, C.47)는 C.150 에 삭제 (GDD 94장 B 후속 v5.194: 가진 속성은 강화만이라 닿을 수 없다 — 강화 곡선이 대신함) */
    /* 흡수 후보 섞기(otherElementCandidate, C.47)는 C.125 에 삭제 (GDD 70장: 후보는 그 적 속성 특성에서만) */
    /* 흡수 허기 리셋(hungerAfterAbsorb 0)은 C.244 에 삭제 (GDD 163장 5: 흡수해도 배부름 그대로) */
    /** 흡수 시 보상 타일 (GDD 2-1 "흡수 시 1"). 바퀴 합계는 tilesPerLap.max 안, 바퀴 완주 보상 1장은 남겨 둔다 */
    bonusTiles: 1,
    /** 흡수 갈래 (GDD 52, C.108, provisional): 둘 다 = 특성·속성 카운트 + 노력치 ×1 · 속성만 = 특성·속성 카운트만, 리스크 ×0.7 · 스탯만 = 노력치 ×2, 리스크 ×0.5 (특성·속성 카운트 없음).
     *  흡수 안 함 = 놓아주기(releaseEffect) 그대로. 세 갈래 모두 보상 타일(허기 리셋은 C.244 삭제) */
    modes: {
      both: { ev: 1, risk: 1 },
      trait: { ev: 0, risk: 0.7 },
      stat: { ev: 2, risk: 0.5 },
    },
    /** 속성 강화 (GDD 84장 8번, C.136 provisional — 사용자 "이미 흙-교를 먹어도 흙 잡으면 계속 먹을 수 있게 … 각 속성별로 100번까지 강화"): 특성·속성 카운트가 있는 갈래(둘 다·속성만)로 흡수할 때마다
     *  그 적 속성의 강화 횟수 +1 (빌드에 저장, 상한 없이 센다). 효과 단계 = min(횟수, max). 그 속성 공격 특성 블록 위력 + attackPerLevel × 단계 (100 = +40%).
     *  막기·회복은 속성이 없어(84장 7번) 기본 막기·회복 블록 위력 + guardHealPerLevel × (모든 속성 단계 합), 최대 +guardHealMax (코드 판단: 막기·회복을 세지게 할 '강화'의 출처) */
    /*  C.147 (GDD 94장 B — 가진 속성 흡수 = 강화만, 노멀 = 기본 블록): 같은 속성 특성 3개(속성 보너스 +50%)를 더는 모을 수 없어 강화가 주된 성장 →
     *  앞 earlyLevels 단계는 earlyPerLevel(단계당 +5%, 10단계 +50% = 옛 속성 보너스만큼), 그 뒤는 attackPerLevel(+0.4%) — 100 = +86%. 노멀 강화도 노멀 블록에 같은 식 */
    enhance: { max: 100, earlyLevels: 10, earlyPerLevel: 0.05, attackPerLevel: 0.004, guardHealPerLevel: 0.0005, guardHealMax: 0.3 },
  },
  risk: {
    /** 한계값: 이상이 되면 돌파 (GDD 4-1) */
    limit: 100,
    /** 공허 블록 1개 사용 → 리스크 게이지 상승량 (GDD 3-5). 옛 "공허 매칭 1회 5 × 0.25 = 1.25" 보다 크게: 블록은 매칭보다 드물고 피해가 크다 */
    perVoidBlock: 4.0, // C.603 (GDD 7절 v6.295 전투 시작 블록 3개 — 출현표 그대로라 폭주 블록 몫이 같이 늘어 4바퀴 끝 리스크 62.8·흡수 돌파 38/60): 4.5 → 4.0. C.306: 3.8 → 4.5 (전투가 짧아져 공허 블록이 덜 나와 4바퀴 섞음 끝 리스크 45.8 → 36.8 < 가드 40). // C.177 (GDD 105장 수정·107장: 4바퀴 섞음 끝 리스크 37 — 가드 하한 40, 4.2 면 타일 변수 폭주가 늘어 패배 +%p 가드 넘음): 3.5 → 3.8. C.174: 2.5 → 3.5 (GDD 105장 경직 중 블록 사용 금지로 공허 사용이 줄어 4바퀴 섞음 끝 리스크 34 — 가드 하한 40)
    /** 강한 적 흡수 시 리스크 상승 = 적 hpInAttacks(바퀴 강화 포함) × 이 값. 옛 0.55/매칭 회분 × (6회분 → 30회분 환산) ≈ 0.11. 강적(70)이 일반(30)의 약 2.3배 */
    /* C.7: 0.12→0.22 (첫 흡수 보장·새 조건으로 흡수 횟수가 줄어 6바퀴 돌파 가드 유지) */
    absorbPerHpAttack: 0.095, // C.136: 0.12 → 0.095 (광기 감소를 줄여(84장 10번) 4바퀴 흡수 봇 돌파가 34~39/60 > 50% — 오르는 쪽을 조금 낮춤, 6바퀴 흡수 돌파 ≥50% 는 유지). C.125: 흡수 조건 삭제(GDD 71장)로 흡수가 약 1.8배(4바퀴 섞음 4.2→7.4회, 흡수 봇 8.3→14.7회) → 0.26→0.16→0.14→0.12 (조정 3회, 놓아주기 5→2 와 함께: 섞음 끝 43.8·돌파 0/60, 흡수 봇 돌파 26/60). C.98: 기본 블록 몫 재조정으로 4바퀴 흡수 봇 흡수 3.9→6.0회·돌파 31/60(>50%) → 0.28→0.26 (돌파 27/60, 섞음 끝 리스크 47.5). C.97: 기본 블록이 섞여 흡수 조건(우위 마무리·체인3)이 덜 채워져 4바퀴 섞음 흡수 5회대→3.9회, 허 리스크 삭제(45장 5번)까지 겹쳐 끝 리스크 34 → 0.2→0.28 (약 44). C.47: 약점 없는 적(노멀·특수)은 아무 기술로 마무리해도 흡수돼 흡수가 잦아진 만큼(4바퀴 5.3→6.7회) 0.3→0.25→0.2 (조정 2회)
    /** 놓아주면 하락. C.52: 8 → 6 (GDD 23-2 목표 — 흡수·놓아주기 섞은 4바퀴 원정 끝 40~60, 조정 1회). C.69(B-1): 4바퀴 섞음 300판 끝 39.4 로 목표 바로 아래 → 6 → 5 (41.3, 조정 1회) */
    releaseRelief: 1, // C.136 (GDD 84장 10번 "광기 수치 너무 잘 줄어드는듯"): 2 → 1. C.125: 놓아주기도 약 1.9배(4바퀴 섞음 3.6→6.8회)라 5 → 3 → 2 (섞음 끝 리스크가 40 밑으로 빠지지 않게, absorbPerHpAttack 과 같이 조정)
    // 휴식 타일(rest-a) 리스크 하락 restRelief 는 C.355 (GDD 210장 1) 에서 삭제 — 휴식 칸은 리스크를 내리지 않는다. 샘(rest-spring)은 tiles.spring.riskRelief 절대값. 역사: C.136 15 → 10
    /** 5바퀴째부터 칸을 지날 때마다 상승: (바퀴 − 5 + 1) × 이 값 (GDD 5장 "5바퀴 이후") */
    lateLapPerTile: 0.5,
    /** 돌파 페널티: 그 원정 남은 동안 공허 생성률 가산 (둥지 복귀 시 안정 수치 하락 breakthroughStabilityLoss 25 는 C.391 GDD 239장 4 에서 안정도와 함께 삭제) */
    breakthroughSpawnBonus: 0.2,
    /** 폭주(호로화) = 폭주 (GDD 23-2): 그 원정 남은 동안 주는 피해·받는 피해 배율, 둥지로 돌아오면 컨디션 하락 */
    frenzyDamageDealt: 1.3,
    frenzyDamageTaken: 1.6, // C.173 (GDD 101장 4번): 1.3 → 1.6, 대신 회피 frenzyEvadeChance
    /** 폭주 중 회피 확률 (GDD 101장 4번, C.173 provisional): 적 공격 한 번(평타·강공격·반격·졸개)을 통째로 피한다 */
    frenzyEvadeChance: 0.1, // 101장 추가 결정 1번: 20% → 10%
    frenzyConditionLoss: 30,
    /** 돌파한 원정에서 귀환하면 게이지가 이 값으로 가라앉는다(바로 또 돌파하지 않게) */
    riskAfterBreakthrough: 60,
    // 안정 수치(영압 안정도) stabilityStart 50·stabilityMax 100·releaseStability 6 은 C.391 (GDD 239장 4) 에서 삭제
    /** 둥지 행동의 리스크 하락 (안정 수치 상승은 C.391 에서 삭제) (GDD 5장 "둥지 쓰다듬기" 등). C.52: 재우기·쓰다듬기 −10 → −20 (GDD 23-2 "한 번에 크게") */
    /*  C.136 (GDD 84장 10번 "광기 수치 너무 잘 줄어드는듯"): 먹이 −5 → −3 · 재우기·쓰다듬기 −20 → −10 */
    nestActions: {
      // C.351 (GDD 211장): 먹이 −3·+2 → 0·0 — 카드에 안 적힌 숨은 효과였고 기획서 5장 하락원에 먹이가 없다. 먹이 효과는 nest.foods·homeHp.foodHeal·bond.gain.feed 만
      feed: { risk: 0 },
      sleep: { risk: -10 },
      pet: { risk: -10 },
    },
  },
  // ── 능력치·성장 (GDD 20-3·20-4, 수치 provisional) ──
  stats: {
    /** 단계별 종족값 합계 (index 0 = 1단계). 기준 능력치 = 합계 ÷ 6.
     *  C.75 (GDD 32-1): 내 능력치는 절대값(세계 기준 = 1단계 기준 능력치 = tierTotals[0] ÷ 6 하나로 환산)이고, 적은 원정 난이도 ★n 의 기준 능력치(= n단계 기준)로 만든다.
     *  단계 간격을 +10% 에서 +25% 로 벌려 한 단계 위·아래가 체감되게 (옛 300/330/360/390/420; C.75 1차 +20% 300/360/430/520/620 은 한 단계 위 일반 처치 시간이 권장의 0.77배라 0.70배가 되는 +25% 로) */
    tierTotals: [350, 437.5, (470 * 7) / 6, 682.5], // C.446 (GDD v6.055 8절): 능력치 7종 — 옛 6종 합계 [300, 375, 470, 585] × 7/6, 기준 능력치(합계 ÷ 7)는 그대로 50·62.5·78.3·97.5. 옛 주석: C.220 (GDD 126장 11 종족값 표 4칸): 마지막 칸(730) 삭제 — ★1~4 적 기준·1~3단계 몸은 그대로, 4단계(옛 5단계 모양)는 585
    /** 노력치 단계 상한: 합계(index = 단계)와 능력치 하나의 상한(합계 상한 × 비율). 진화해도 유지되고 상한만 오른다 */
    evCapTotal: [96, 204, 324, 3200], // C.575 (GDD 8-1 v6.263 → v6.266 '노력치 총력 = 4단계 3200', 사용자 2026-11-30 "3200으로 낮추고"(옛 5800) — provisional): 4단계 472 → 3200(7종 전부 999 는 약 6,300 — 능력치 3개쯤만 끝까지, 어디에 몰지가 빌드). 1~3단계 그대로. 옛 주석: C.342 (GDD 207장, provisional): 각 단계에서 상한이 차기까지 '둘 다' 약 30번·'스탯만' 약 16번 — 1단계 = 튜토리얼 18 + 78(★1 '둘 다' 평균 2.5 → 31.2번·'스탯만' 5.0 → 15.6번), 2단계 +108(★2 3.57 → 30.2·6.43 → 16.8), 3단계 +120(★3 3.93 → 30.5·7.5 → 16.0), 4단계 +148(★4 5.0 → 29.6·8.93 → 16.6). 평균 = 실제 적 ev(enemies.json)·absorbEvOf·scaleEv, 일반 75%(basic 3·swift 2·sturdy 2)/강적 25%(heavy-seal 3·stance 2·heavy-chain 2), 연속 0. 단계 합계 대비 32/54/69/81%. C.334 (GDD 202장): [56, 108, 168, 240] = '둘 다' 약 15번·'스탯만' 약 8번(단계 합계 대비 19/29/36/41%). 옛 [36, 44, 70, 88] = C.280 (GDD 182장 3): 1·2단계 24·32 → 36·44 (약 12%) — 튜토리얼 18 뒤 '둘 다' 5~9번. C.220: 4칸(마지막 110 삭제). C.108 (GDD 52): 약 15% → C.115 (GDD 59): 1·2단계 약 8% (dev-log C.115)
    evCapPerStatRatio: 0.7, // C.342 (GDD 207장, provisional): 0.6 → 0.7 — 한 능력치만 노리는 '스탯만' 흡수(★1 일반 4)도 1단계에서 약 16번(67 − 튜토리얼 3 = 64 ÷ 4)까지 능력치 하나 상한에 먼저 막히지 않게(0.6 이면 57 → 13.5번). 섞어 먹으면(가장 큰 체력 몫 약 20%) 비율은 닿지 않는다. C.334 (GDD 202장): 0.5 → 0.6(1단계 33 → 7.5번)
    /** C.575 (GDD 8-1 v6.263, provisional): 이 단계(index)부터 능력치 하나의 노력치 상한 = statMax − 그 능력치 종족값(비율 evCapPerStatRatio 대신 — 노력치만으로 999 까지),
     *  노력치 + 환생 계승분 합이 총 상한·능력치 하나 상한을 넘지 않게 자른다(그 아래 단계는 옛처럼 계승분을 따로 센다) */
    evCapPerStatFullFromTier: 3,
    /** C.575 (GDD 8-1 v6.263 — 사용자 "400번이면 적당히 좋은데?? ㄱㅊ", provisional): 노력치 획득 배율(흡수·수련·대기 모드·표식 타일 — addEv 전부).
     *  1~3단계 = evGainByTier, 마지막 단계(4단계) = 계산: (evCapTotal 마지막 − 그 앞) ÷ (evLastTierFill.absorbs × evLastTierFill.refEvPerAbsorb) — 총 상한 숫자 하나만 바꾸면 따라온다
     *  (마스터AT 2026-11-30). refEvPerAbsorb = ★4 '둘 다' 평균 노력치 5.0(207장 계산: ★ 권장·연속 0·일반 75%/강적 25% 실제 적 ev — tests/gdd202-evcap 가 확인).
     *  3200 이면 (3200 − 324) ÷ (400 × 5.0) = ×1.438 → '둘 다' 400번 · '스탯만' 약 222번 */
    evGainByTier: [1, 1, 1],
    evLastTierFill: { absorbs: 400, refEvPerAbsorb: 5.0 },
    /** 능력치 절대 상한 (GDD 22-1 v4.7): 종족값 + 노력치 + 환생 계승이 이 값에서 멈춘다 (6개 모두) */
    statMax: 999,
  },
  /** 전투력 (GDD 8-1·6-8 v6.495, C.764 — 사용자 2026-12-09 "체력이랑 공격쪽 옵션, 속도쪽 옵션 중요도 고려해서 그냥 한눈에 볼 수 있는 스텟", provisional):
   *  최종 능력치·배율을 1단계 기준 몸(난이도 ★1 기준 능력치·기본 전투 수치) 대비 비율로 만든 뒤 가중 기하평균(아래 중요도 = 지수) × scale. 1단계 기준 몸 = scale(1000).
   *  모든 비율이 k 배면 전투력도 k 배(고른 성장은 선형 가중합과 같다) · 한쪽만 몰빵하면 덜 오른다(선형 합은 공격 몰빵이 고른 몸의 1.7배라 바꿈).
   *  공격 = 지능^int × 힘^atk × 치명 기대값 × 피해 증가 × 추가 데미지 × 속성 피해(가장 큰 칸 × elementWeight) × 장착 블록 등장 · 붕옥 데미지
   *  체력 = 최대 체력^hp × 방어(받는 피해 배율·회피 반영)^def × 정신력^spr · 속도 = 공격 간격 비^aspd × 블록 간격 비^bspd. 모의 전투 없음 — 표시·참고용 */
  combatPower: {
    scale: 1000,
    // C.968: 비중 전부 봇 측정에 맞춤 (scripts/power-truth.ts — 이어 깨기 봇 48명 × 2~8챕터 12스테이지 × 3판, 효과 하나씩 켜고 끈 승률·남은 체력 차). 능력치 7종 +5% = 전투력 +3.9% 를 자로 삼음
    weights: { attack: 0.33, health: 0.49, speed: 0.18 },
    /** int = 블록 피해, atk = 일반 공격 피해 (합 1) · elementWeight = 가장 큰 속성 피해 칸 · blockShareWeight = 메인 블록 몫이 1 늘 때(메인 블록 확률) 주는 피해 + (C.980 측정: +10%p = 세기 +0.011 → 전투력 약 +1.6%) ·
     *  motionWeight = 블록 모션 시간이 1 줄 때 주는 피해 + (C.977 측정: −30% = 승률 +2.2%p·세기 +0.039 → 전투력 약 +1.8%) */
    attack: { int: 0.65, atk: 0.35, elementWeight: 0.7, blockShareWeight: 0.55, motionWeight: 0.19 },
    health: { hp: 0.45, def: 0.17, spr: 0.38 },
    speed: { aspd: 0.33, bspd: 0.67 },
    /** 고유 효과(전설·칭호)를 늘 도는 몫으로 어림 (GDD 8-1, provisional): 종족 효과 = 그 종족을 만나는 몫(스토리 2~8챕터는 호로뿐), 나머지 = 봇이 실제로 얻은 이득.
     *  riskLow = 지금 리스크와 상관없는 정해진 몫 · voidMult 는 빼는 몫(폭주 블록 2배 = 봇 승률 −4%p) · critSpawn = 4초 간격 기준(C.971, 2초일 때 0.04) */
    unique: { raceShare: { hollow: 0.8, shinigami: 0.07, quincy: 0.07, human: 0.06 } as Record<string, number>, lowHp: 0.29, hurt: 0.42, chainNext: 0.02, evadePower: 0.05, repeat: 0.54, critSpawn: 0.03, matchup: 0.04, releaseSecond: 0.0035, voidMult: 0.13, heavy: 0.11, survive: 0.06, riskLow: 0.67,
      /** 각인석 (C.995, 어림 — 측정 전): opener·critNext·alternate = 피해 % 중 실제로 도는 몫 · startBlock·hurtBlock = 확률 1 당 피해 몫 · hitHeal·chainShield·releaseHeal·lowTaken = 받는 피해로 바꾼 몫 · voidGauge = 게이지 1 당 피해 몫 */
      opener: 0.35, critNext: 0.15, alternate: 0.5, startBlock: 0.02, hurtBlock: 0.1, hitHeal: 15, chainShield: 0.3, releaseHeal: 0.2, lowTaken: 0.25, voidGauge: 0.0004,
      /** 패치 툴 옵션 (C.1003, 어림 — 측정 전): 초당 회복 비율 1 · 승리 회복 비율 1 을 받는 피해로 바꾼 몫 */
      tickHeal: 10, winHeal: 0.1 },
    /** 권장 전투력 비교 색 (GDD 14절): 내 전투력 ÷ 권장 ≥ 1 초록 · ≥ warnAt 노랑 · 그 아래 빨강 */
    warnAt: 0.8,
    /** 전투력이 바뀌면 +/− 숫자가 떠 있는 시간(ms) */
    deltaMs: 1600,
  },
  /** 특성 칸 (GDD 126-1 수정 2 → 151장 2): 기본 1 + 4단계 진화 때 +1(처음 한 번, 영구 — 아란칼화 대신) + 환생 1회당 +1, 최대 4 */
  abilitySlots: { base: 1, perTier4: 1, perRebirth: 1, max: 4 },
  /** 특성 받는 때 (GDD 148장 → 149장, C.226): 진화체 단계 3·4 진화 때만 대표 특성 1개, 4단계 진화 때 3단계 특성은 4단계 특성으로 바뀐다 (provisional) */
  abilityGain: { tiers: [3, 4] as readonly number[] },
  /** 4단계 특성 풀 (GDD 8-6, 코딩381 — 최종본 docs/drafts/trait-final-1204.md · 봇 검수 trait-sim-1204, provisional): 4단계 진화 때 그 진화체 칸 풀에서 1개 무작위(진화 판정 시드).
   *  hiddenChance = 일반 칸에서 히든 특성이 뜰 확률 · hiddenCellChance = 히든 칸(혈·독·히든 진화체)에서 히든이 뜰 확률(나머지 = 기본).
   *  fx[특성 id] = 효과 목록(엔진 효과 종류 kind + 수치 — src/engine/combat/trait4.ts · 육성 효과는 src/engine/evolution/traitPool.ts). 이름·설명·칸 = src/data/evolution/traitPool4.json */
  trait4: {
    hiddenChance: 0.1,
    hiddenCellChance: 0.15,
    /** 조건부 문턱: 교감 70↑ · 컨디션 80↑ · 배부름 70↑ (리스크 60·체력 80%·해방 중은 효과 수치에) */
    conds: { bond: 70, condition: 80, full: 70 },
    fx: {
      // 노멀 물리
      wanryeok: [{ kind: 'stat', stat: 'atk', pct: 0.12 }],
      jilgin: [{ kind: 'hurtHalve', chance: 0.18 }],
      gihap: [{ kind: 'firstBasics', n: 4, bonus: 1.5 }], // 봇 C.647: 1.0 → 1.5 (같은 칸 일반 ±5)
      danjjak: [{ kind: 'basicByFoeHp', max: 0.3, need: 'bond' }], // 봇 C.647: 0.4 → 0.3
      kangta: [{ kind: 'nthBasic', every: 5, bonus: 1.1 }], // 봇 C.647: 0.85 → 1.1 (히든 > 일반)
      // 노멀 특수
      yeongap: [{ kind: 'stat', stat: 'int', pct: 0.07 }],
      yeonsok: [{ kind: 'blockQuickFollow', window: 2.5, bonus: 0.22 }],
      jipjung: [{ kind: 'stat', stat: 'int', pct: 0.1, need: 'condition' }], // 봇 C.647: 0.15 → 0.1
      eungjip: [{ kind: 'chain3NextBlocks', n: 2, bonus: 0.85 }], // 봇 C.647: 0.63 → 0.85
      // 육성 (★ 칸)
      seongjang: [{ kind: 'growEv', pct: 0.08 }],
      naengjeong: [{ kind: 'growRisk', pct: 0.15 }],
      suseup: [{ kind: 'growWinHeal', pct: 0.08 }],
      daeseongjang: [{ kind: 'growEvChance', chance: 0.1 }],
      dallyeon: [{ kind: 'growEvHpDef', pct: 0.2 }],
      jeolsik: [{ kind: 'growHunger', pct: 0.2 }],
      daeji: [{ kind: 'growAbsorbHpDef', pct: 0.3 }],
      hoebok: [{ kind: 'growEndHealPerBlock', pct: 0.03 }],
      // 물 물리
      'geupso-norigi': [{ kind: 'critUp', basic: 0.25 }], // 봇 C.647: 0.3 → 0.25
      mulgil: [{ kind: 'critHaste', secs: 0.3 }], // 봇 C.647: 0.15 → 0.3초
      yeongnyu: [{ kind: 'hurtCritBuff', crit: 0.3, secs: 2 }],
      manjeon: [{ kind: 'critDmgHpAbove', above: 0.8, bonus: 0.55 }],
      geupso: [{ kind: 'critDmgPerCrit', per: 1.3 }],
      // 물 특수
      milmul: [{ kind: 'blockCritPerTray', per: 0.08, max: 5 }],
      soyongdori: [{ kind: 'blockCritNextBlock', bonus: 0.32 }],
      janmulgyeol: [{ kind: 'critDmg', block: 0.4 }],
      pamun: [{ kind: 'blockCritDmgPerChain', per: 0.25 }],
      // 물 혼합
      ilgyeok: [{ kind: 'critDmg', basic: 0.28, block: 0.28 }],
      muljulgi: [{ kind: 'basicThenBlockCrit', window: 1, crit: 0.21 }],
      sinroe: [{ kind: 'critChainBuff', secs: 1, crit: 0.3, need: 'bond' }],
      ssangmulgyeol: [{ kind: 'crossCrit', bonus: 0.22 }],
      // 불 (쌓은 기세 = 세 칸 공유)
      gise: [{ kind: 'stackDealt', per: 0.04, max: 0.12 }],
      jagyeol: [{ kind: 'trueExtra', basic: 0.1 }],
      gyeogang: [{ kind: 'hurtNextBasic', bonus: 0.23 }],
      tuji: [{ kind: 'basicStackStat', per: 0.02, max: 10, cond: 'risk60' }],
      pongnyeol: [{ kind: 'nthBasic', every: 9, bonus: 2.5 }], // 봇 C.647: 1.5 → 2.5 (쌓은 기세보다 위)
      yeolpa: [{ kind: 'nthBlock', every: 4, bonus: 0.5 }],
      'bulkkot-haebang': [{ kind: 'trueExtra', block: 0.15, cond: 'liberation' }],
      yeonhwan: [{ kind: 'blockRamp', per: 0.18, max: 0.9, decay: 3 }],
      yeolgi: [{ kind: 'timeRamp', per: 0.015, every: 2, max: 0.15 }],
      dalaoreum: [{ kind: 'trueExtra', basic: 0.1, block: 0.1, need: 'condition' }],
      yangnal: [{ kind: 'alternate', bonus: 0.2 }],
      // 흙
      ganggol: [{ kind: 'stat', stat: 'def', pct: 0.09 }], // 봇 C.647: 12% → 9%
      cheolgwon: [{ kind: 'hurtToBasic', ratio: 1.5, cd: 2, cap: 1.0 }], // 봇 C.647: 받은 피해 50% → 150%·4초 → 2초
      deundeunham: [{ kind: 'lowHpHeal', below: 0.3, heal: 0.25, need: 'full' }],
      gapju: [{ kind: 'capBigHit', above: 0.04, cut: 0.7 }], // 봇 C.647: 최대 체력 10% 넘는 몫 절반 → 4% 넘는 몫 70% 막음
      'gudeun-ttang': [{ kind: 'foeSlow', pct: 0.1 }],
      heukbyeok: [{ kind: 'blockShield', perChain: 0.005, secs: 3 }],
      suho: [{ kind: 'hurtNextBlock', bonus: 0.35, need: 'bond' }],
      gudgeonham: [{ kind: 'hurtAccumNullify', at: 0.07 }], // 봇 C.647: 10% → 7%
      // 뇌
      sokgong: [{ kind: 'intervalPct', pct: 0.12 }],
      noemyeong: [{ kind: 'speedToPower', per: 0.07, step: 0.1 }],
      jilpung: [{ kind: 'intervalCut', secs: 0.1, cond: 'liberation' }],
      jeongwang: [{ kind: 'nthBasicHaste', every: 8, secs: 3 }],
      gyeokta: [{ kind: 'blockNextBasics', n: 2, bonus: 0.5 }], // 봇 C.647: 0.25 → 0.5
      giseup: [{ kind: 'startBlocks', n: 2, slowNext: 2, slow: 0.5 }], // 봇 C.647: 시작 블록 3 → 2
      goyang: [{ kind: 'timeRamp', per: 0.01, every: 2, max: 0.08 }], // C.714 (마스터AW): 옛 해방 연장 libExtend 0.6초·12초(봇 +2.4, 일반 아래) → 후보 3개 실측(누적 가속 +8.1·해방 연장+해방 중 간격 +2.7·n번째 평타 가속 +7.6) → 누적 2초마다 +1%·최대 8% = +4.1 (일반 중앙값 +4.2)
      // 히든 칸
      'piui-gumjurim': [{ kind: 'basicDrain', pct: 0.015 }],
      'ireun-mankeum': [{ kind: 'basicByLostHp', per: 0.015, max: 0.48 }],
      soeyak: [{ kind: 'foeWeaken', per: 0.01, max: 0.12 }],
      jamsik: [{ kind: 'foeMaxHpCut', pct: 0.15, elite: 0.07 }],
      sureong: [{ kind: 'foeSlowStack', per: 0.015, max: 10 }],
      'gudeun-kkeopjil': [{ kind: 'startShieldDmg', shield: 0.05, pct: 0.04 }],
      gyunyeol: [{ kind: 'chain3TrueBlock', pct: 0.12, secs: 3 }],
      gwabuha: [{ kind: 'overload', every: 10, pct: 0.3 }],
      chungman: [{ kind: 'fullTrayBlock', bonus: 0.22 }],
      gongmyeong: [{ kind: 'resonance', secs: 5 }],
      'dasi-ireonam': [{ kind: 'revive', hp: 0.2, secs: 3, bonus: 0.4 }],
      kkaedareum: [{ kind: 'basicStackPower', per: 0.015, max: 0.25 }],
      'pi-naemsae': [{ kind: 'basicFoeLow', below: 0.5, bonus: 0.45 }],
      majeulsurok: [{ kind: 'hurtStackBasic', per: 0.12, max: 3, secs: 4 }],
      eungchuk: [{ kind: 'chain3NextBlocks', n: 1, bonus: 0.85 }],
      suksung: [{ kind: 'blockAge', per: 0.08, max: 0.4 }],
      goyo: [{ kind: 'calm', per: 0.02, max: 8 }],
      'goyohan-nujeok': [{ kind: 'pctHpEvery', every: 10, pct: 0.045, elite: 0.5 }], // 봇 C.647: 3.5% → 4.5%
      chugyeok: [{ kind: 'petSignal', bonus: 0.3, noPetSecs: 6 }], // 봇 C.647: 0.4 → 0.3
      molabutigi: [{ kind: 'hpGateStun', gates: [0.5, 0.25], secs: 1.2, bonus: 0.45 }], // 봇 C.647: 0.3 → 0.45
      'gipeun-somyeol': [{ kind: 'execLine', add: 0.04, fallbackBelow: 0.15, fallback: 0.12 }],
      'beonjineun-heomu': [{ kind: 'execLineRamp', every: 10, add: 0.02, max: 0.08, fallbackBelow: 0.15, fallbackPer: 0.03, fallbackMax: 0.12 }],
    } as Record<string, readonly Record<string, unknown>[]>,
  },
  /** 아란칼화 / 만해 구상화 (GDD 8-5, C.1008 — 옛 임시 보스전 대체): 적 기준 ★ 와 '12개 중 진짜 찾기' 규칙. 흐름·12개·5번·10%·3번은 사용자 2026-12-31, 상대 세기는 전부 provisional */
  ascension: {
    difficulty: 4,
    trial: {
      /** 필드에 놓이는 대상 수 */
      spots: 12,
      /** 이만큼 싸우고도 못 찾았으면 진짜·가짜가 구별된다 */
      hintAfter: 5,
      /** 가짜를 이겼을 때 회복 (최대 체력 비율) */
      healFraction: 0.1,
      /** 소모품 — 도전 전체 합계 */
      items: 3,
      /** 자리 흩기 (칸 폭 비율 — 이웃 간격은 최소 1 − jitter 칸) */
      jitter: 0.4,
      /** 잰 값(C.1008, 4단계에 처음 닿은 봇 48명 × 5판, 소모품·펫 없음): 완주 호로 56%·사신 56%, 첫 판에 진짜 98%·96%, 가짜 17초·진짜 48초 */
      /** 상대 (두 종족 공용): 체력·기본 공격·강공격 = 기본 공격 n회 분량 */
      fake: { hpInAttacks: 120, attackInAttacks: 1, heavyInAttacks: 4 },
      real: { hpInAttacks: 380, attackInAttacks: 1.2, heavyInAttacks: 5 },
    },
  },
  /** 진화체 고유 특성 7종 (GDD 20-3·v4.0, C.446 능력치 7종): 진화 순간 노력치가 가장 높은 능력치 방향. 이름은 src/data/evolution/abilities.json */
  abilities: {
    hp: { maxHp: 1.12 },
    atk: { physicalPower: 1.12 },
    int: { blockDamage: 1.12 }, // C.446 (GDD v6.055 8절, provisional): 블록 피해 ×1.12 (힘과 대칭). 옛 블록 생성 ×1.2 는 bspd 로
    def: { physicalTaken: 0.85 },
    spr: { specialTaken: 0.85 },
    // C.447 (GDD v6.055 8절 사용자 '옵션 = 간격 −n초', 마스터 추천안): 옛 공속 ×1.18 → 평타 간격 −0.15초(1.0초 기준 같은 크기), 블록 생성 ×1.2 → −0.54초(기본 3.24초 기준)
    aspd: { attackSecondsCut: 0.15 },
    bspd: { spawnSecondsCut: 0.54 },
    // ── C.89 (GDD 39장): 속성 특성 8종 (4단계 = 1배). 세기(scale)는 main 값에만 곱한다 — 효과 종류는 abilities.json ──
    element: {
      normal: { blockPower: 0.06 },
      water: { critChance: 0.1 }, // C.603 (GDD 7절 v6.295 줄 세우기로 깎인 물·불·뇌 몰아치기 몫을 되돌림 — 흙 C.590 보스 시간당 클리어 ±10%): 0.08 → 0.1
      fire: { ignoreDefense: 0.1 }, // C.603: 0.08 → 0.1 (물·뇌와 같이) // C.97 (GDD 45장 3번): 화상 → '작열' 방어·정신력 8% 무시 (블록·평타)
      earth: { thornsReturn: 1.9, thornsThreshold: 0.035, thornsThresholdTier3: 0.01, thornsReturnTier3: 1.2 }, // C.983: 1.25 → 1.12 (★3 강적 체력 1.15 뒤 흙 시간당 클리어 +11.9%) // C.705: thornsReturnTier3 2.08 → 1.8 (체인3 적 행동 지연 삭제 뒤 3단계 강적 흙 시간당 클리어 +14.5% → +10.2%, 가드 ±11%) · // C.636 PRD(GDD 7-4 v6.360) 뒤 3단계 일반 시간당 클리어 −9.8% → −10.7% — 3단계만 되갚기 1.9 → 2.08·문턱 0.015 → 0.01 (2.1 이면 강적 +10.1%) · // C.615 3단계 문턱 0.035 → 0.015 (3단계 일반 시간당 클리어 −10.2% → 범위 안 — 짧은 일반 판 끝에 남아 버려지던 몫. 4단계는 0.035 그대로) · 되갚기: C.603(GDD 7절 v6.295 시작 블록·줄 — 3단계 일반 처치 +14.5%·4단계 물리 강적 +16.4% → 범위 안) 1.2 → 1.9 · 문턱 0.08 → 0.035 · C.584 되돌림 0.6 → 0.85 · C.590(v6.284·v6.285, 3단계 강적 처치 +15.4% · 일반 시간당 클리어 −10%↓ → 범위 안) 0.85 → 1.2 · 문턱 최대 체력 20% → 8%(짧은 판에서도 터지게)
      thunder: { doubleHitChance: 0.06, doubleHitBasicPct: 0.08 }, // 코딩381 (GDD 8-6 사용자 12-04 '연격은 3단계 뇌 연타 하나만'): 연격 15% → 연격 6% + 평타 피해 +8% (봇 trait-sim-1204 세기 같음). 옛 C.603: 0.12 → 0.15
      blood: { bloodlustMax: 0.2, bloodlustFullAt: 0.3 },
      poison: { corrodePer: 0.02, corrodeEverySeconds: 10, corrodeMax: 0.1 },
      kyo: { chainHastePerChain: 0.15 },
    } as Record<string, Record<string, number>>,
    /** 전용 특성 5종 (39장 4번, 세기 배율 없음) */
    unique: {
      complete: {},
      frenzy: { desperateBelow: 0.5, desperateBonus: 0.25 },
      restraint: { rampPer: 0.05, rampEverySeconds: 10, rampMax: 0.3 },
      hunter: { eliteBonus: 0.2 },
      awakened: { lastStandHp: 0.3 },
      // ── C.226 (GDD 149장 2~4, provisional): 히든 통로 '변이의 기운'·망한 진화체 '허우적'·실패형 '마구잡이' ──
      passage: { dealtBonus: 0.05, takenReduction: 0.05 },
      fail: { evGainMult: 0.25 }, // 151장 1: 진화해도 남는다(각성형이면 각성 특성으로). 149장 4 실패형 '마구잡이' 폐기
    } as Record<string, Record<string, number>>,
    /** 세기: 단계별(3단계 1, 4단계 ×1.5 — C.220 단계 개편으로 옛 4·5단계 값을 3·4단계로), 융합·허무형 = 속성마다 ×0.5, 안정형 = ×1.5 (39장 2·3번) */
    scale: { tier: { 3: 1, 4: 1.5 } as Record<number, number>, fusion: 0.5, boosted: 1.5 },
  },
  // ── C.523 (GDD 8-7 '진화체 밸런스 표기 = 성장 곡선 × 전투 성향', 마스터AR 2026-11-23 provisional): 진화체 모양 측정 틀(scripts/lib/evoProfile.ts) — 게임 수치 아님.
  //    투자 4칸 × 콘텐츠 3(★ 일반·강적·보스)의 칸 값 = 승률 ÷ 처치 초, 같은 단계 중앙값 대비 비. 목표(src/data/evolution/balanceProfiles.json)가 있는 몸만 guard 로 판정
  evoProfile: {
    /** 투자: 노력치만 = 그 단계 노력치 상한 합계를 타입별 비율로(능력치 하나 상한·STAT_MAX 안), 블록만 = 그 속성 공격 특성 2개 + 그 속성 강화 enhance 단계 */
    invest: {
      enhance: 10,
      /** C.525 (마스터AS 결정): 무투자·노력치만 칸에도 그 진화체 속성 공격 블록 n개(강화 0·특성 없음) — 블록으로 켜지는 능력이 켜지게 */
      baseSkills: 1,
      /** C.625 (GDD 8-5 v6.329 'AI 재량' — 마스터AT 12-02 '실제로 그 진화체를 고른 사람이 하는 투자'): 노력치만 칸의 그 속성 공격 블록 수 = 표준 빌드(진화체 고유 능력 가드 EVO_BAL_STANDARD_INVEST — 그 속성 공격 특성 2개, 강화 0).
       *  옛 = baseSkills(1) — 블록 체인으로 켜지는 능력(토르멘타·비보라·석양홍·게파르도 등)이 노력치만 칸에서 거의 안 켜져 노력치 이득이 능력 몫을 못 셌다 */
      evSkills: 2,
      evSplit: {
        physical: { atk: 0.35, aspd: 0.35, hp: 0.1, def: 0.1, spr: 0.1 },
        special: { int: 0.35, bspd: 0.35, hp: 0.1, def: 0.1, spr: 0.1 },
        mixed: { atk: 0.175, int: 0.175, aspd: 0.175, bspd: 0.175, hp: 0.1, def: 0.1, spr: 0.1 },
      } as Record<string, Partial<Record<'hp' | 'atk' | 'int' | 'def' | 'spr' | 'aspd' | 'bspd', number>>>,
    },
    /** 판 수: 일반 적 종류마다 n · 강적 종류마다 e · 그 ★ 보스마다 b (투자 4칸 × 해방 전/레스렉시온·만해 몸 2) */
    seeds: { n: 4, e: 8, b: 16 },
    /** 성장 곡선 자동 추정 = 방향이 가장 가까운 원형(코사인 유사도, 특징 = 같은 단계·같은 타입 중앙값 대비 log 비: 저점·고점·노력치 이득·블록 이득·같이 키움 상승). d = 원형 한 칸 크기 */
    curve: {
      d: 0.15,
      prototypes: {
        flat: { lo: 1, hi: -1, ev: -1, blk: -1, syn: 0 },
        effort: { lo: -1, hi: 1, ev: 2, blk: 0, syn: 0 },
        block: { lo: -1, hi: 1, ev: 0, blk: 2, syn: 0 },
        joint: { lo: -1, hi: 1, ev: 0, blk: 0, syn: 2 },
        trait: { lo: -1, hi: -1, ev: 0, blk: 0, syn: 0 },
      } as Record<string, { lo: number; hi: number; ev: number; blk: number; syn: number }>,
      /** 확신도: 가장 가까운 원형과의 코사인 유사도 · 중앙에서 떨어진 정도(특징 길이 ÷ d) 둘 다 넘어야 */
      confHigh: { cos: 0.8, norm: 1.5 },
      confMid: { cos: 0.6, norm: 0.75 },
    },
    /** 전투 성향 자동 추정 = 점수(특징 ÷ 문턱)가 가장 큰 성향, 1 미만이면 성향 없음. 특징 = 같은 단계·같은 타입 중앙값 대비 log 비 (몸 타입 차는 가치 총량이 본다) */
    lean: {
      thresholds: { burst: 0.25, elite: 0.15, mob: 0.15, opener: 0.15, survive: 0.4, release: 0.2 } as Record<string, number>, // GDD v6.173: 성향 6(지구전·체인 뺌)
      confHigh: 2,
      confMid: 1.4,
    },
    /** 넓이(총점, GDD v6.173 8-7 ①) = Σ 칸 무게(투자 가중 × 콘텐츠 가중) × 12칸 점수(칸 값 ÷ 같은 단계 그 칸 중앙값 × 100). 같은 단계 중앙값 ±band 밖이면 ◆, 특성 곡선은 traitLow 까지 */
    value: {
      invest: { none: 0.2, ev: 0.25, blk: 0.25, both: 0.3 } as Record<string, number>,
      content: { n: 0.5, e: 0.3, b: 0.2 } as Record<string, number>,
      band: 0.1,
      traitLow: -0.2,
    },
    /** 바닥(GDD v6.173 8-7 ③): 12칸 어느 칸이든 승률이 이 값 아래면 미달 (콘텐츠별) · 천장: 같은 단계에서 1등인 칸이 maxTopCells 를 넘으면(= 12칸 전부 1등) 실패 */
    floor: { n: 0.9, e: 0.5, b: 0.25 } as Record<string, number>,
    ceiling: { maxTopCells: 11 },
    /** 목표 비교 가드 (balanceProfile 이 있는 몸만): 곡선별 조건(특징 log 비) · 성향 점수 ≥ 1 · 넓이 ±value.band(특성 traitLow) · 바닥 · 천장 */
    guard: {
      flat: { loMin: 0.05, bothGainMax: 0 },
      effort: { evMin: 0.15, overBlk: 0, timedHiMin: 0.1 }, // C.525 timedHiMin: 시간 제한 능력(GDD v6.178 '고점 높게') = 둘 다 칸(고점) ≥ 같은 타입 중앙값 +10%
      block: { blkMin: 0.15, overEv: 0 },
      joint: { synMin: 0.1, bothGainMin: 0.1 },
      trait: { loMax: -0.05, hiMax: -0.05 },
    },
    /** 칸별 기준 갱신 (C.603 — 마스터AT 12-01 '진화체 모양(effort 곡선) 기준은 새 전투 모델로 다시 잡아도 됨'): 전투 시작 블록 3개·블록 연속 사용 줄(GDD 7절 v6.295)로
     *  물리 4단계 몸의 투자 이득 비가 줄었다(시작 블록 = 투자와 무관한 고정 몫 · 줄 = 블록 몰아치기 상한). 옛 기준 → 새 기준, 측정값(전 = C.598 main, 후 = C.603) dev-log C.603 */
    guardByKey: {
      't4:earth:physical/hollow': { evMin: 0.05, timedHiMin: 0.01 }, // 옛 evMin 0.15 · timedHiMin 0.1 → 노력치 이득 6.4~12.5% · 고점 2.9~4.9% · C.643 0.02 → 0.01: 실패형·호로 히든 물리 칸(둔도 −48 → +2·프레네시 −19 → +5·아라포 −23 → +1%)이 올라 물리 중앙값이 올라 고점 1.1~1.7%(능력 수치 그대로 — 기준만 갱신)
      't4:normal:physical/hollow': { evMin: 0.09 }, // C.636 PRD(GDD 7-4 v6.360) 뒤 9.9% → 0.1 → 0.09 · 옛 0.15 → 10.7~13.1%
      't4:thunder:physical/hollow': { evMin: 0.005 }, // 옛 0.15 → 1.0~3.8% (블록 이득 −4~−7% 보다는 큼 — overBlk 그대로)
      't4:water:physical/shinigami': { timedHiMin: 0.07 }, // 옛 0.1 → 8.4~9.1%
    } as Record<string, { evMin?: number; timedHiMin?: number }>,
  },
  // ── C.524 (GDD 8-7 '모양 손잡이', 마스터AS provisional): 진화체 능력 규칙 값이 투자에 비례하는 출처 2개 — 엔진 공용(src/engine/combat/evoUnique.ts), 종족 분기 없음.
  //    effort = 그 몸 타입의 주 노력치 합 ÷ floor(그 단계 노력치 상한 합계 × mainShare) (0~1, 측정 '노력치만' = evoProfile.invest.evSplit 의 35%·17.5% 칸과 같은 능력치) ·
  //    blockLv = traitWeight × min(1, 그 진화체 속성 공격 블록 생성원 수 ÷ traits) + (1 − traitWeight) × min(1, 그 블록 강화 이득 ÷ (enhanceLevels × absorb.enhance.earlyPerLevel)) (0~1, 측정 '블록만' = 특성 2개 + 강화 10 = 1)
  // ── C.527 (GDD 8-7 '진화체 능력 상한', 마스터AS provisional): 진화체 고유 능력 합산 상한 — 엔진 공용(combat.ts), 종족 분기 없음.
  //    intervalFloor = 진화체 능력(간격 −%·공속 +·간격 −초)으로 줄어든 일반 공격 간격 ≥ 줄기 전 간격 × 이 값(최대 −60%, 옛 ×0.05)
  //    critBreakMax = 치명 상한 돌파 표시(uniques.json ability.critBreak, GDD 7-4 v6.183 — 물 속성 6종) 진화체의 능력 치명 확률 최대(100%). 표시 없는 능력 치명 +는 combat.critChanceMax(70%) 안 (C.529 — 옛 critMax: 능력 치명 + 합계 ≤ 100%p 를 상한 위에 얹던 C.527 규칙 삭제)
  evoAbilityCaps: { intervalFloor: 0.4, critBreakMax: 1 },
  /** C.655 (GDD 7-2·8-7 v6.382 능력치 환산, 사용자 2026-12-05 "공속 고정이거나, 블록 써야 공격하는 애들 … 걔네 전용 계산식" — provisional):
   *  진화체 능력 데이터 statConvert.attackSpeed = 'blockSpeed' 인 몸(일반 공격 없음)의 공속 이득 r = 몸 기본 간격(노력치·장비 0) ÷ 지금 효과 간격(모든 원천 합산, 0.5·0.3초 상한 뒤) →
   *  블록 생성 간격 ÷ (1 + blockSpeedShare × (r − 1)) → 블록 1.0초 상한(넘친 몫 버림). 몫 = 일반 몸의 같은 공속 투자 이득(평타가 전체 피해의 일부)에 맞춘 값 — scripts/c655-convert.ts */
  statConvert: { blockSpeedShare: 0.4 },
  evoInvest: {
    mainStats: {
      physical: ['atk', 'aspd'],
      special: ['int', 'bspd'],
      mixed: ['atk', 'int', 'aspd', 'bspd'],
    } as Record<string, ('hp' | 'atk' | 'int' | 'def' | 'spr' | 'aspd' | 'bspd')[]>,
    mainShare: 0.7,
    /** C.575 (GDD 8-1 v6.266 노력치 총력 3200, provisional): 4단계 진화체 능력 effort 분모의 총 상한 = 옛 4단계 상한 472 그대로(× mainShare) — 상한이 3200 으로 커져도 고유 능력 수치가 갑자기 1/12 이 되지 않게 */
    effortCapTotal: 472,
    traits: 2,
    traitWeight: 0.5,
    enhanceLevels: 10,
    /** C.530 (GDD 8-7 v6.186 '공속 진화체 = 일반 공격 간격 0.6초가 다 키움', 사용자 "공속애들은 템도 있으니까 0.6까지만 올리면 맥스라고 생각하고 짜" — provisional):
     *  능력 데이터 effortBasis = 'attackInterval' 인 몸의 effort = 몸 기본 공속 간격 → 지금 공속 간격이 이 초까지 줄어든 비율(0~1, 더 빠른 몫은 장비 덤) */
    intervalFull: 0.6,
  },
  // ── 진화 (GDD 20-5 v3.7~v4.2): 트리·타이밍·히든. 수치 provisional ──
  evolution: {
    /** 진화 타이밍 = 그 단계에서 원정으로 이동한 칸 수 (숨김, v4.1): index 0 = 1→2 … index 3 = 4→5 */
    /** 첫 진화 관문 (GDD 8-1 v6.563, C.848 — 사용자 2026-12-14 "적어도 1챕은 다 밀어야 진화하게 하자. 지금 너무빨리 진화함", provisional):
     *  1단계(tierIndex 0) 몸은 스토리 모험 이 챕터 보스 스테이지를 (그 종족 트랙이) 깨기 전에는 걸음을 채워도 진화하지 않는다. 이미 진화한 몸·환생 뒤 몸(챕터 이미 깸)은 그대로 */
    firstGateChapter: 1,
    stepsNeeded: [40, 65, 85], // C.220 (GDD 126장 11 '진화 걸음 50·80·110' = 옛 4칸에서 마지막 삭제 — C.212 의 0.8배 값 그대로 40·65·85). 이전: // C.212 (GDD 134장 5): 50/80/110/150 → 약 0.8배 — 바퀴 곡선이 가팔라져 원정 1회 걸음이 41 → 약 22칸으로 줄어, 단계별 원정 수(1.5/2.5/3/4.5 목표)를 지킨다
    /** 임박 알림: 남은 걸음이 기준의 이 비율 이하가 되는 순간 한 번씩 */
    alertsAt: [0.2, 0.1],
    /** 진화 연출 터치 취소 (GDD 8-5 v6.254, C.568 — 사용자 2026-11-28, provisional): 연출 중 화면을 taps 번 연달아(터치 간격 tapGapMs 안) 누르면 취소 확인 창.
     *  취소하면 그 순간 후보 진화체를 배제 — 마지막 취소 뒤 원정 forceAfterRuns 번 귀환(패배 포함, 튜토리얼·특수던전 제외)에도 진화 못 하면 배제를 풀고 강제 진화(터치 취소 없음) */
    cancel: { taps: 3, tapGapMs: 600, forceAfterRuns: 7 },
    /** 혈·독 일반 진화 길 (GDD 8-5 v6.164·v6.165, C.532 — 사용자 2026-11-23 "혈·독으로 가는 진화는 장착 최다가 아니라 그 속성 블록 10개 흡수 + 추가 조건", provisional):
     *  그 단계(3단계) 합계로 element 속성 블록을 absorbs 개 이상 흡수(블록 갈래 = 둘 다·속성만, 진화 상태 elementAbsorbs) + 추가 조건을 채우면 그 속성 4단계 일반 진화체로 간다(일반 < 혈·독 < 히든).
     *  collapsedReturns = 빈사로 귀환한 원정 수(진화 상태 collapsedReturns) · dotKills = 그 속성 지속 피해로 적을 쓰러뜨린 수(진화 상태 dotKills[element]). 없는 칸은 조건 아님.
     *  못 채우면 3단계 속성을 잇는다(그 속성으로 가는 길만 막힘). 둘 다 채우면 그 속성 흡수 수가 많은 쪽, 같으면 이 표의 앞쪽 */
    specialPaths: [
      { element: 'blood', absorbs: 10, collapsedReturns: 1 },
      { element: 'poison', absorbs: 10, dotKills: 3 },
    ] as readonly { element: string; absorbs: number; collapsedReturns?: number; dotKills?: number }[],
    /** 히든 조건 (GDD 126장 7·협의 답, C.220 provisional): 비율은 그 단계 흡수의 속성 분포, 횟수는 그 단계 기록 */
    hidden: {
      /** 물+흙 / 불+뇌: 두 속성 각각 이 비율 이상 */
      fusionShare: 0.4,
      /** 4속성형: 원소 4종 각각 이 비율 이상 */
      completeShare: 0.15,
      /** 망한 진화체(3단계)·실패형(4단계, 흩어지게 먹음): 그 단계 흡수 minAbsorbs 이상인데 최다 속성 비율이 이 값 미만 */
      failTopShare: 0.3,
      /** 돌봄 실패(강제): 장착 특성 없음, 또는 허기 failHunger 이상 / 컨디션 failCondition 이하 */
      failHunger: 85,
      failCondition: 25,
      /** 폭주형: 그 단계 폭주(호로화) 횟수 이상 + 진화 순간 리스크 게이지 frenzyRiskAtLeast 이상 (배부름 무관). C.391 (GDD 239장 4, provisional): 옛 '안정 수치 10 미만' → 리스크 게이지 90 이상(폭주 직전) */
      breakthroughs: 3,
      frenzyRiskAtLeast: 90,
      /** 절제형: 놓아준 수 ≥ 흡수 수 × restraintReleaseRatio (흡수 0 이면 놓아준 1 이상) + 진화 순간 배부름(100 − 허기) restraintFullnessMax 이하.
       *  C.701 (GDD 8-8 v6.429, 사용자 2026-12-08 "흡수한 적보다 놔준 적이 2배 이상일 때 진화하게 해." — 확정, 옛 '놓아준 수 > 흡수 수') */
      restraintReleaseRatio: 2,
      restraintFullnessMax: 50,
      /** 안정형: 교감 이 값 이상 + 3단계 동안 빈사 0 · 폭주 0 · 24시간 넘는 미접속 0 */
      stableBond: 100,
      longAbsenceHours: 24,
      /** 사냥꾼: 원정 hunterLap 바퀴째(이상)에 강적 hunterElites 마리 이상 처치한 원정이 hunterRuns 번 */
      hunterLap: 5,
      hunterElites: 2,
      hunterRuns: 3,
      /** 허무형 (GDD 8-8 v6.166 [초안], C.531 — 사용자 2026-11-23 "그냥 허무 흡수10번에 미루기 3번하면 허무 ㄱㄱ"): 그 단계(3단계)에서 element 속성 블록을 absorbs 개 이상 흡수(블록 갈래 흡수 = 둘 다·속성만, 진화 상태 elementAbsorbs)
       *  + 진화 취소 cancels 회 이상(v6.254 — 옛 '진화 미루기'가 폐지돼 취소로 읽는다, C.568 · v6.259 사용자 2026-11-30 "아니 취소가 미루기야" · "그럼 취소 2번으로 해." → 2회, C.571 provisional). 리스크·빈사·환생 무관. 옛 C.497 '미루기 0회(voidMaxDeferrals) + 빈사 귀환' 폐기 */
      void: { element: 'kyo', absorbs: 10, cancels: 2 },
      /** 각성형: 실패형을 거친 계보 + 환생 1회↑ + 이번 생 훈련(훈련 인형) 누적 이상 + 노력치 고르게(최저 ≥ 최고 × 비율) + 능력치 합계 ≥ 4단계 종족값 합계 */
      awakenedRebirths: 1,
      awakenedPractices: 20,
      awakenedEvBalance: 0.7,
      /** 그 단계에 흡수가 이만큼은 있어야 속성 분포 조건(융합·4속성·망함)을 본다 */
      minAbsorbs: 5,
      /** 3단계 히든 통로 문턱 (협의 답 — 2단계 동안 4단계 조건의 약 60%, 구현 뒤 빈도 측정해 조정) */
      passage: { fusionShare: 0.25, completeShare: 0.09, breakthroughs: 2, restraintRatio: 1.2, /* C.701: 절제형 2배의 약 60% (provisional, 옛 0.6) */ stableBond: 60, hunterRuns: 2 },
    },
    /** 후보 가중 랜덤 (v4.2): 일반 1, 히든 = 1 + (max − 1) × min(1, 초과량 ÷ fullExcess). 초과량 = 조건 값 ÷ 기준 − 1 */
    weight: { normal: 1, max: 9, fullExcess: 0.5 },
    /** 진화체 데이터 자동 생성 (src/data/evolution/generate.ts): 종족값 분배 = 기준 능력치 × (1 + 성향). 성향 합은 0(합계 유지) */
    template: {
      base: { 2: { hp: 0.1, atk: 0.05, def: 0, spr: -0.05, int: 0, aspd: -0.1 }, 3: { hp: 0, atk: 0, def: -0.05, spr: 0, int: 0.05, aspd: 0 } } as Record<number, Record<string, number>>,
      element: {
        normal: {},
        water: { spr: 0.15, hp: 0.1, atk: -0.1, aspd: -0.15 },
        fire: { atk: 0.15, aspd: 0.1, def: -0.1, spr: -0.15 },
        earth: { def: 0.2, hp: 0.1, aspd: -0.2, int: -0.1 },
        thunder: { aspd: 0.2, int: 0.1, hp: -0.15, def: -0.15 },
        blood: { hp: 0.15, atk: 0.1, spr: -0.1, int: -0.15 },
        poison: { int: 0.15, spr: 0.1, atk: -0.1, hp: -0.15 },
        kyo: { int: 0.15, atk: 0.1, def: -0.1, spr: -0.15 },
      } as Record<string, Record<string, number>>,
      // C.219: 블록 피해는 전부 지능이라 물리는 지능을 깎지 않고 방어·정신력에서 뺀다 (평타형 = 힘)
      category: { physical: { atk: 0.2, int: 0, def: -0.1, spr: -0.1 }, special: { int: 0.2, atk: -0.2 }, mixed: {} } as Record<string, Record<string, number>>,
      hidden: {
        complete: {},
        fail: {},
        passage: {},
        // C.220 (GDD 126장): 옛 5단계 행동 히든을 4단계로 — limit → frenzy(폭주형), reborn → awakened(각성형). 안정형·허무형은 새로(성향 없음)
        frenzy: { atk: 0.2, int: 0.2, def: -0.2, spr: -0.2 },
        restraint: { def: 0.2, spr: 0.2, hp: 0.1, atk: -0.25, int: -0.25 },
        hunter: { hp: 0.15, atk: 0.1, aspd: 0.1, def: -0.1, spr: -0.1, int: -0.15 },
        awakened: { hp: 0.05, spr: 0.05, aspd: 0.05, def: -0.05, atk: -0.05, int: -0.05 },
        stable: {},
        void: {},
      } as Record<string, Record<string, number>>,
      /** 융합은 두 속성 성향을 더한 것 × 이 값 */
      fusionScale: 0.75,
      /** 종족값 합계 배율: 4속성형·각성형 높게 (나머지는 단계 합계 그대로) */
      totalScale: { complete: 1.08, awakened: 1.05 } as Record<string, number>,
      /** 안정형 자기 속성 보정 (옛 노멀 순수형 값, C.220 provisional) */
      pureStab: 1.3,
    },
    /** 실패형 줄기 (GDD 49-8 1번, C.106, provisional): 실패형(label.kind fail)으로 간 뒤의 모든 단계.
     *  gainRatio = 진화 때 종족값 합계 오름분을 일반 단계 오름분(tierTotals 차이)의 이 비율로 (옛 totalScale.fail 0.8 대체),
     *  blockDamage = 블록 관련 피해(블록·체인·필살·저장·해방) 배율 */
    failLine: { gainRatio: 0.3, blockDamage: 0.5 },
    /** 점검 도구(analysis.ts, npm run balance)의 무작위 분포 샘플 */
    analysis: { samples: 6000, seed: 20261020 }, // C.136: 4000 → 6000 (막기·회복 속성 특성 삭제로 무작위 장착 표본이 바뀌어 드문 h4:fusion:fire+thunder 가 4000 표본에 안 뽑힘 — 점검 도구 표본 수)
  },
} as const;

patchTree('balance/evolution', EVOLUTION); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)

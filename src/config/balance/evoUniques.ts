// 4단계 진화체 고유 능력 수치 — 진화체 × 종족 (GDD 8-7)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

import { patchTree } from '../patch/runtime';

/** 불 공통 화상 스택 (C.638, GDD 8-7 v6.365 '불 속성 공통 옵션 = 화상 스택' 사용자 2026-12-03 — provisional, 옛 C.517 SHARED_BURN '8초·받는 피해 +8%' 대체):
 *  불 블록 → 적 화상 +burnAdd(최대 burnMax, 시간으로 안 사라짐) · 일반 공격·블록이 맞을 때마다 1 소모 → 그 공격 피해 × 화상 수 × burnPct(× (1 + burnGrow × 노력치)) 방어 무시 불 피해.
 *  불 진화체 수치 칸에 펼쳐 넣고 진화체가 덮어쓴다 (uniques.json elementCommon.fire) */
const FIRE_BURN = { burnAdd: 1, burnPct: 0.02, burnMax: 10, burnGrow: 0 } as const;

/** 흙 공통 '지각 파열' (C.584, GDD 8-7 v6.273 흙 속성 강화 — 사용자 2026-11-30 "흙이 좀 간지가 안나잖아 … 좀만 더쎄게 해봐", provisional):
 *  흙 진화체 방어막이 깨지거나(그 방어막이 막은 합) 시간 보호막이 끝나면(남은 양) 그 양 × quakeMult 흙 피해 1번 + 적 경직 quakeStun 초.
 *  규칙 = uniques.json elementCommon.earth, 수치는 흙 진화체 수치 칸마다 펼쳐 넣는다(해방 값 없음 = 평소·해방 같음) */
const EARTH_QUAKE = { quakeMult: 2, quakeStun: 0.2 } as const; // C.590(GDD 8-7 v6.284·v6.285 처치 시간 +0~15% · 시간당 클리어 ±10%): 경직 0.4 → 0.2초 · 배율은 진화체 칸에서 덮어씀(물리 반석 ×0.1·에스카라바호 ×0.3 · 혼합 ×1 · 특수 ×2)

export const EVO_UNIQUES = {
  // ── C.499 (GDD 8-7 1차 구현, docs/drafts/evo-impl-1119.md — 마스터 추천안 provisional): 4단계 진화체 고유 능력·특수 블록·해방 변형·4단계 한 줄 특성.
  //    장치·규칙은 src/data/evolution/uniques.json(진화체 id × 종족), 수치는 여기. forms[진화체 id][종족] = { 수치 키: 값, release: { 키: 레스렉시온/만해 중 값 } } ──
  evoUniques: {
    /** 4단계 한 줄 특성: 받으면 영구(환생해도), 해방해도 그대로 (GDD 8-6). obliteration '소멸선' = 허무형 대표 특성(그 밖 진화체가 가지면 weak 값) */
    traits: {
      aspd10: { value: 0.1 },
      crit6: { value: 0.06 },
      blockCrit6: { value: 0.06 },
      chain3Power: { value: 0.1 },
      offenseMax: {},
      obliteration: { line: 0.08, eliteMult: 1.5, weakLine: 0.05, weakEliteMult: 1.3 },
      // C.514 (docs/drafts/evo-impl-1121.md 1절 — 마스터 추천안 provisional): 현음 블록 피해 +6% · 석양홍 불 피해 +8% · 만리장 흙 피해 +8%
      blockPower6: { value: 0.06 },
      fireDmg8: { value: 0.08 },
      earthDmg8: { value: 0.08 },
      // C.515 (2차 호로, evo-impl-1121 2절 '특성' 칸): 바라쿠다 치명 피해 +10% · 부오 블록 위력 +8% · 토르멘타 블록 생성 간격 −6% · 게파르도 공속 +6% · 추파카브라 흡혈 +3% · 비보라 독 지속 피해 +12%
      critDmg10: { value: 0.1 },
      blockPower8: { value: 0.08 },
      spawnCut6: { value: 0.06 },
      aspd6: { value: 0.06 },
      drain3: { value: 0.03 },
      poisonDot12: { value: 0.12 },
    } as Record<string, Record<string, number>>,
    /** C.527 해방 값 기울기 정리(마스터AS 11-23, provisional): 해방(레스렉시온/만해) = 평소 값의 강화판 — 다 키운 해방 값 ≤ 다 키운 평소 값의 약 1.5~2배.
     *  release 에 grow 키(…Grow·…SecondsGrow)를 따로 두어 해방 쪽 기울기만 낮춘다(해방 기본값 그대로). 'a / b - 1' = 다 키운 해방 값 a ÷ 해방 기본값 b. 표 = dev-log C.527 */
    forms: {
      /** 사신 백련: 평타 every 대마다 블록 1개(허 제외), 바의 블록 1개당 공속·평타 +perBlock. 만해 = every 1.
       *  C.520 (사용자 2026-11-23 "진화체는 지금 구현한 애들 밸런스 맞춰놓고", 마스터AR 기준 — 강적 처치 시간 단축 중앙값 ±10%p·강적 승률 ±15%p): 옛 4대·+3%·만해 2대 = 기여 −46.5%·강적 64% → 2대·+6%·만해 1대 = +2.1%·83% */
      't4:normal:physical': {
        shinigami: { every: 2, perBlock: 0.012, perBlockGrow: 4, startBlocks: 2, release: { every: 1 } }, // C.961(6~8챕터 같은 몸 비교): perBlock 0.028 → 0.012 // C.615 전투 시작 블록 2개(저절로 안 생기는 몸이라 C.603 시작 블록 3개를 못 받아 기여 −18% — 3개면 모양 넓이 +11%로 넘쳐 2개, 기여 −7%) // C.530 perBlockGrow 2.5 → 4 (간격 0.6초 기준 — 고점 유지)
        /** 호로 마르티요 (C.503): 평타 every 대마다 적 찢김 +1(최대 max), 1당 평타 피해 +perStack. 블록 → 체인 수만큼 소모, 1당 그 블록 + 평타 flatPer 회분. 레스렉시온 = 2대마다·최대 8 */
        hollow: { every: 3, max: 5, perStack: 0.012, flatPer: 0.45, perStackGrow: 88, release: { every: 2, max: 8 } }, // C.961(6~8챕터 같은 몸 비교): perStack 0.018 → 0.012 // C.530 perStackGrow 80 → 88 (간격 0.6초 기준)
      },
      /** 사신 노도: 수 블록마다 seconds 초 평타 치명 +perStack(최대 max, 스택마다 따로), 평타 every 회마다 특수 블록 '노도 연격'(평타 hits 회 즉시, 각 +bonus). 만해 = 8초·+6%p·스택당 치명 피해 +5% */
      't4:water:physical': {
        shinigami: { perStack: 0.02, seconds: 5, max: 5, every: 6, hits: 2, bonus: 0.2, critDmgPerStack: 0.25, perStackGrow: 3.2, hitsGrow: 2, release: { seconds: 8, perStack: 0.06, critDmgPerStack: 0.18, perStackGrow: 0.14 / 0.06 - 1 } }, // C.961(6~8챕터 같은 몸 비교): bonus 0.3 → 0.2 // C.528 perStackGrow 2.5 → 4·hitsGrow 1.5 → 2.5 (요구 스탯 공속 몰기 측정 — 노력 곡선·고점) · C.530 → 3.2·2 (간격 0.6초 기준 — 넓이 +14% → +8%)
        /** 호로 라나 (C.503): 블록 1번 = 물 스택 1(seconds 초, 스택마다 따로), 스택당 평타 치명 +perStack(최대 max). 레스렉시온 = 8초·최대 8 */
        hollow: { perStack: 0.04, seconds: 8, max: 6, perStackGrow: 20, release: { seconds: 12, max: 8 } }, // C.961(6~8챕터 같은 몸 비교): perStack 0.02 → 0.04 · 5 → 8초(해방 8 → 12초)
      },
      /** 사신 봉수대: 평타 every 대마다 봉화 1(봉화당 평타 추가 피해 +perBeacon), 봉화 need 개 → 다음 평타 '봉수 폭렬' = 적 방어 pierce 무시(막기 반격과 같은 50% — 100% 면 나눗셈이 0) + 바의 불 블록 1개당 +perFire, 그 뒤 봉화 0. 만해 = 필요 4·봉화당 +7.5% */
      't4:fire:physical': {
        shinigami: { every: 3, perBeacon: 0.016, need: 5, pierce: 0.5, perFire: 0.5, fireGrow: 5, ...FIRE_BURN, release: { need: 4, perBeacon: 0.02 } }, // C.961(6~8챕터 같은 몸 비교): perFire 0.06 → 0.5 // C.638 + 불 공통 화상 스택
        /** 호로 소로 (C.503 → C.536 재설계, GDD 8-7 v6.196 사용자 "여우불일 때 블록쓰면 화상 … 여우불 1개당 효과 … 5개이상+화상이면 더 더 쎄지는거로" — provisional):
         *  평타마다 여우불 1(seconds 초, 하나씩 따로). 여우불 1개 이상일 때 불 블록 → 적 화상(burnSeconds 초, 걸린 적이 받는 피해 +여우불 개수 × burn, 다시 걸면 시간 새로·% 큰 쪽).
         *  여우불 need 개 이상 + 적이 이미 화상 → 센 화상(여우불 개수 × burnBoost = burn × 강화 배율). 레스렉시온 = 여우불 3초 · 1개당 값 위 */
        hollow: { seconds: 2.5, need: 5, ...FIRE_BURN, foxBurn: 1, foxBoost: 2, burnPct: 0.04, burnGrow: 2, release: { seconds: 3, burnPct: 0.06 } }, // C.961(6~8챕터 같은 몸 비교): burnPct 0.01 → 0.04(해방 0.015 → 0.06) · burnGrow 3 → 2 // C.638 화상 = 불 공통 스택(여우불 1개당 화상 foxBurn, 센 화상 foxBoost, 1스택당 burnPct × (1 + burnGrow × 노력치)) — 옛 6초 버프 '받는 피해 +여우불 개수 × 0.5%(×(1+10×노력치))' 대체 // C.625 화상 기울기 18 → 10 (새 측정 넓이 +19% → +15%) // 여우불 2.5초 = C.507 사용자 "2.5초에 5스텍" · 5개 = 사용자 11-23 "여우불은 5개로 하라고 건들지말고"(강화 문턱) · C.536: 옛 burnGrow 48(노력치 기울기)·문턱 5개 → 여우불 개수 비례(공속이 빠를수록 많이 쌓임)
      },
      /** 사신 반석: 평타 간격 ×slow(slowCut = 1 − slow, 둘이 같아야), 흙 블록 생길 때 방어막 +perSpawn(상한 cap), 방어막 1%당 평타 +perShield, 흙 블록 → 방어막 체인 수×cutPerChain 삭제. 만해 = 막은 피해 × storedMult 를 끝날 때 */
      't4:earth:physical': {
        shinigami: { slow: 1.15, slowCut: -0.15, perSpawn: 0.035, cap: 0.3, perShield: 0.08, cutPerChain: 0.05, storedMult: 1.4, perShieldGrow: 0.275, ...EARTH_QUAKE, quakeMult: 0.1 }, // C.961(6~8챕터 같은 몸 비교): 흙 블록 방어막 3 → 3.5% · 방어막 1%당 평타 +0.6 → +8%(기울기 16 → 0.275, 다 키운 값 0.102 그대로) — 불·물 물리를 올린 뒤에도 흙 처치 시간 +15% 안 // C.584 perShield 0.015 → 0.021·storedMult 1 → 1.4 + 지각 파열 · C.590(v6.284·v6.285): perShield 0.021 → 0.006·perShieldGrow 6 → 16(다 키운 값 0.102 그대로) · perSpawn 0.04 → 0.03 · 지각 파열 ×0.1 (모양 넓이 −12% = 목표 미달 경고, scripts/lib/evoProfile EVO_PROFILE_KNOWN)
        /** 호로 에스카라바호 (C.503, evo-picks 그대로): 전투 시작 보호막 최대 체력 shield, 있는 동안 평타 +basicBonus, 깨지면 regrow 초 뒤 다시(평타마다 cut 초 당김). 레스렉시온 = 보호막 20%(시작 때 남아 있으면 20% 로 채움)·깨질 때 깨진 양만큼 적에게 */
        hollow: { shield: 0.04, basicBonus: 0.12, regrow: 12, cut: 0.5, bonusGrow: 7, breakMult: 1.4, ...EARTH_QUAKE, quakeMult: 0.3, release: { shield: 0.056 } }, // C.961(6~8챕터 같은 몸 비교): 갑각 20% → 4%(해방 28 → 5.6%) — 다시 생기기 12초·평타당 0.5초 = 사용자 확정값 그대로 · 갑각 평타 +6 → +12%(기울기 15 → 7, 다 키운 값 0.96 그대로) // C.528 bonusGrow 5.5 → 9 · C.530 → 6.5 · C.584 basicBonus 0.15 → 0.2·bonusGrow 4.5·레스렉시온 갑각 반격 ×1.4(breakMult) + 지각 파열 · C.590(v6.284·v6.285): basicBonus 0.2 → 0.06 · bonusGrow 4.5 → 15(다 키운 값 0.96 — 노력 곡선 유지) · 지각 파열 ×0.3
      },
      /** 사신 섬뢰각: 뇌 블록 → 다음 평타 체인 수×perChain 대 분신(같은 피해). 만해 = ×5 */
      't4:thunder:physical': {
        shinigami: { perChain: 4, release: { perChain: 8 } }, // C.961(6~8챕터 같은 몸 비교): perChain 1 → 4(만해 5 → 8)
        /** 호로 콜리브리 (C.503): 평타마다 날갯짓 +1, 1당 평타 간격 −perStack(최대 −maxCut, 스택 상한 maxStacks), 블록 쓰면 절반. 레스렉시온 = 안 줄어듦·최대 −45% */
        hollow: { perStack: 0.015, maxStacks: 15, maxCut: 0.6, perStackGrow: 36, release: { maxStacks: 23, maxCut: 0.6 } }, // C.530 perStackGrow 28 → 36 (간격 0.6초 기준 — 노력치 이득 15% 문턱)
      },
      /** 사신 천평환: 특성 offenseMax(평타·블록 = 공격력·지능 중 높은 쪽) + 블록은 평균(blockAverage 2 = 평균). 만해 = 기본 해방 강화만 */
      't4:normal:mixed': {
        shinigami: { blockAverage: 2 },
        /** 호로 에스칼레라 (C.503, v6.133 블록 피해 증가 없음): 블록 → seconds 초 평타 피해 +체인 수×perChain(큰 쪽 갱신). 레스렉시온 = 6초·×12% */
        // C.961(6~8챕터 같은 몸 비교): perChain 0.05 → 0.04 · 레스렉시온 0.1 → 0.08(다 키운 값 2.1 → 1.68 = 평소의 2배, C.527 원칙)
        hollow: { seconds: 3, perChain: 0.04, stepGrow: 20, stepSecondsGrow: 3, release: { seconds: 6, perChain: 0.08, stepGrow: 20, stepSecondsGrow: 16 / 6 - 1 } },
      },
      /** 사신 연우: 2체인 streak 번 연달아 → 물·귀 블록 made 개 + 장마 +1(최대 max), 장마 ≥1 이면 3체인 치명 +crit·치명 피해 +critDmg, 3체인 → 장마 −1. 체인 배율 c1/c2/c3. 만해 = 3체인이 안 줄임·최대 5 */
      't4:water:special': {
        shinigami: { streak: 2, made: 3, max: 3, crit: 0.2, critDmg: 0.4, c1: 0.9, c2: 2, c3: 3.5, critGrow: 0.5, critDmgGrow: 1, release: { max: 5 } }, // C.961(6~8챕터 같은 몸 비교): 체인 배율 0.8·1.8·3.2 → 0.9·2·3.5 // C.621 3체인 ×4.4 → ×3.2 · 치명 기울기 1 → 0.5 · 치명 피해 2 → 1 (모양 넓이 +24% → +19%)
        /** 호로 니에블라 '물안개 잔상' (C.503): 체인 2 블록 치명 +crit2·체인 3 +crit3, 치명 블록 → 잔상(1체인) 바 끝. 레스렉시온 = 보너스 2배 */
        hollow: { crit2: 0.02, crit3: 0.04, critGrow: 2, release: { crit2: 0.03, crit3: 0.09, critGrow: 1.5 } }, // C.625 치명 기울기 5 → 3 (새 측정 넓이 +19% → +15%) · 해방 기울기 2 → 1.5 (다 키운 해방 ≤ 다 키운 평소 ×2, C.527)
      },
      /** 호로 루시에르나가 '루스 에란테' (C.503): 1체인 → 불빛 +1(최대 max, 영구), 3체인 → 불빛 전부 소모, 1개당 위력 +perGlow·화상 burnPerGlow 초(+burn). 레스렉시온 = 최대 5·2체인도 소모 */
      't4:fire:special': {
        hollow: { max: 3, perGlow: 0.06, ...FIRE_BURN, burnPerGlow: 1, glowGrow: 2, release: { max: 5, perGlow: 0.2, glowGrow: 0.36 / 0.2 - 1 } }, // C.638 불빛 1개당 화상 스택 burnPerGlow(옛 화상 3초·+12%) // C.625 불빛 기울기 3 → 2 (새 측정 넓이 +16% → +15%) · 다 키운 해방 0.96 → 0.7 (≤ 다 키운 평소 0.36 ×2, C.527)
        /** 사신 석양홍 (C.514, 2차): 화상 걸린 적에게 귀 블록 → 다음 평타 1회 「석양」(지능 기준 ×shotMult, 불), 충전 최대 shotMax. 만해 = 체인 수만큼·최대 3·×2.5.
         *  화상 = 불 블록이 건다(burnSeconds 초, 걸린 적을 때리면 +burnPct) — 표에 화상 거는 쪽이 없어 사신 천일야장도 만해 화상(8초 +8%) 값을 빌림(provisional, 마스터 확인) */
        shinigami: { shotMult: 0.5, shotMax: 1, ...FIRE_BURN, burnPerChain: 1, shotGrow: 6, release: { shotMult: 1.5, shotMax: 3, shotGrow: 7 / 1.5 - 1 } }, // C.638 화상 = 불 공통 스택(불 블록 체인당 +burnPerChain, 공통 +1 위에) — 옛 SHARED_BURN 8초·+8%
      },
      /** 사신 현음 (C.514, 2차): 체인 상한 chainMax(4), 4체인 = 3체인 기술 ×x4 + 블록 made 개 바로. 만해 = 상한 5 · 5체인 ×x5 · 4체인 이상 블록 2개 */
      't4:normal:special': { shinigami: { chainMax: 4, x4: 1.4, x5: 1.8, made: 1, release: { chainMax: 5, made: 2 } } },
      /** 사신 만리장 (C.514, 2차): 흙 3체인 묶음이 hardSeconds 초면 굳음 → 쓰면 피해 +hardBonus(×1.4) + 방어막 최대 체력 hardShield(합 상한도 같은 값). 만해 = 1초·×1.7·18% */
      't4:earth:special': {
        shinigami: { hardSeconds: 2, hardBonus: 0.6, hardShield: 0.12, ...EARTH_QUAKE, release: { hardSeconds: 1, hardBonus: 1.05, hardShield: 0.18 } }, // C.584 흙 강화: 굳음 ×1.4 → ×1.6 · 만해 ×1.7 → ×2.05 (+50%) + 지각 파열
        /** 호로 무랄라 (C.515): 블록 → 방어막 1·2·3체인 s1/s2/s3(shieldSeconds 초), 끝까지 남은 방어막 × endMult 피해 1번. 레스렉시온 = 3초·×3 */
        hollow: { s1: 0.008, s2: 0.016, s3: 0.028, shieldSeconds: 2, endMult: 2.4, shieldGrow: 0.5, shieldCap: 1, ...EARTH_QUAKE, release: { shieldSeconds: 3, endMult: 9 } }, // C.961(6~8챕터 같은 몸 비교): 방어막 2·4·7% → 0.8·1.6·2.8% · shieldGrow 3 → 0.5 // C.625 기울기 6 → 3 (새 측정 넓이 +27% → +15%, 노력 곡선 유지) · C.621 기울기 21.5 → 6 (모양 넓이 +42% → +16% — 다 키운 방어막이 넘침) · C.528 shieldGrow 6 → 14 · C.584 남은 방어막 ×4 → ×6·레스렉시온 ×6 → ×9 + 지각 파열 · C.590(v6.284) ×6 → ×4.5
      },
      /** 사신 공화(히든 허무형): 허무 블록이 생길 차례에 낙화무흔(바에 최대 1개, fixed 는 C.757 에 폐지된 고정 칸 수라 안 쓴다), 3체인 within 초 안 streak 번 → 허무 +1(C.517 표시 이름 공허 → 허무)(원정 유지, 최대 stackMax), 2개당 블록 처형선 +perTwo(최대 lineMax). 만해 = 기본 해방 강화만 */
      /** 실패형 (C.643, 사용자 12-03 "둔도는 … 블록이나 평타가 n%확률로 실수!하면서 빗나가는거 … 아라포는 체력이 존나 약한 컨셉. 평타 n대, 혹은 블록 당 지치는거지 … 클리어 평균값 맞춰서" — provisional):
       *  사신 둔도 = 평타 basicMiss 빗나감 · 블록 blockMiss 체인 −1(1체인 빗나감) · 평타 +power · 블록 +bpower / 호로 아라포 = 최대 체력 hpCut · 평타 1·블록 perBlock 지침, tiredMax 면 restSeconds 초 쉼 · 평타 +power · 블록 +bpower.
       *  목표 = 클리어 평균(넓이)을 일반 4단계(같은 단계·같은 타입 중앙값) ±5% */
      'h4:fail': { hollow: { hpCut: -0.4, hpLow: 0.4, perBlock: 2, tiredMax: 12, restSeconds: 3, power: 1.15, bpower: 0.95 }, shinigami: { basicMiss: 0.15, blockMiss: 0.12, power: 1.1, bpower: 1.1 } },
      'h4:void': {
        shinigami: { fixed: 2, streak: 2, within: 1, stackMax: 60, perTwo: 0.01, lineMax: 0.3 },
        /** 호로 나다 (C.503, 히든 허무형 — 해방 = 기본 강화만): 블록 → seconds 초 평타 피해 +체인 수×perChain(갱신). 바 bar 칸 가득인 동안 every 초마다 평타 처형선 +perLine(전투 동안, 최대 maxLine) */
        /* C.531 (GDD 8-8 v6.160 ③): 오리지널 블록 '실렌시오' — 쓰면 silenceSeconds 초 동안 평타 처형선 +silenceLine (피해 없음) */
        hollow: { seconds: 2, perChain: 0.04, hollowGrow: 10, hollowSecondsGrow: 2, bar: 8, every: 3, perLine: 0.01, maxLine: 0.25, maxStacks: 25, silenceSeconds: 8, silenceLine: 0.03 },
      },
      // ── C.506 사신 13종 (evo-impl-1119 1절 표 수치 그대로, 마스터 추천안 provisional) ──
      /** 사신 주홍장: 잃은 체력 1%당 평타 +perLostPower·간격 −perLostInterval, 혈 블록 → 다음 평타 피해의 체인 수×healPerChain 회복. 만해 = 지속 releaseSeconds 초·체력 하한 hpFloor·만해 중 혈 블록 1개당 치명 +critPerBlood·치명 피해 +critDmgPerBlood */
      't4:blood:physical': {
        shinigami: { perLostPower: 0.006, perLostInterval: 0.003, healPerChain: 0.1, releaseSeconds: 2, hpFloor: 1, critPerBlood: 0.05, critDmgPerBlood: 0.1 },
        /** 호로 추파카브라 (C.515): 바 첫 칸 고정 혈 블록 fixed 개, 받은 피해 × store 저장(최대 = 최대 체력 × storeMax), 쓰면 저장 × useMult 피해 + 그만큼 회복, 저장 × keep 남김. 레스렉시온 = 절반 남김·최대 80% */
        hollow: { fixed: 1, store: 1, storeMax: 0.5, useMult: 1, keep: 0, useMin: 0.3, release: { keep: 0.5, storeMax: 0.8 } },
      },
      /** 사신 백랑파: 블록 치명 → 다음 평타 hits 회 치명 확정. 만해 = 4회 */
      't4:water:mixed': {
        shinigami: { hits: 2, release: { hits: 4 } },
        /** 호로 바라쿠다 (C.515, 11-19 사용자 수정): 블록 → 다음 평타 1·2·3체인 hits1/hits2/hits3 회 치명 +crit(평타만), 남은 횟수에 더함(최대 max). 레스렉시온 = +35%p·최대 15 */
        hollow: { hits1: 1, hits2: 3, hits3: 5, crit: 0.3, max: 10, critGrow: 1, release: { crit: 0.45, max: 15, critGrow: 1 } }, // C.961(6~8챕터 같은 몸 비교): 치명 0.2 → 0.3 · 기울기 2 → 1(다 키운 값 0.6·해방 0.9 그대로), 해방 0.35 → 0.45
      },
      /** 사신 천일야장도: 불 블록 → 다음 평타 체인 수×perChain 대 불칼(블록 1단계 피해 × bladePower 불), 최대 maxBlades. 만해 = 불칼 평타 화상(burnSeconds 초, 받는 피해 +burnPct)·최대 20 */
      't4:fire:mixed': {
        shinigami: { perChain: 2, bladePower: 0.11, maxBlades: 12, ...FIRE_BURN, bladeBurn: 1, release: { maxBlades: 20, bladeBurn: 2 } }, // C.961(6~8챕터 같은 몸 비교): bladePower 0.09 → 0.11 // C.638 만해 불칼 평타 → 화상 스택 +bladeBurn(옛 8초·+8%) · 불칼 0.1 → 0.09 (불 공통 화상 +1 몫 — 모양 넓이 +10.1% → 안)
        /** 호로 브라사 (C.515): 화상 1번마다 seconds 초 열기 1(스택마다 따로, 최대 max) — 1당 자기 블록(불·교) 생성 확률 +spawnPer p·주는 피해 +dealtPer. 해방 = 기본 강화만.
         *  화상 = 불 블록을 쓰면 공용 화상(SHARED_BURN — 석양홍과 같은 8초·+8%, C.517 마스터 11-21. 옛 C.515 = 소로 값 6초·+10%) (provisional) */
        hollow: { ...FIRE_BURN, burnPerChain: 1, seconds: 3, max: 5, spawnPer: 0.1, dealtPer: 0.012, dealtGrow: 13 }, // C.961(6~8챕터 같은 몸 비교): dealtPer 0.008 → 0.012 · 기울기 20 → 13(다 키운 값 0.168 그대로) // C.638 화상 = 불 공통 스택(체인당 +burnPerChain) — 옛 SHARED_BURN // C.625 열기 피해 기울기 30 → 20 (새 측정 넓이 +12% → +11%)
      },
      /** 사신 태산압정: 블록 → 방어막 +체인 수×perChain(상한 cap), 방어막 있는 동안 평타에 흙 추가 피해 +extra. 만해 = 체인당 6%·+30% */
      't4:earth:mixed': {
        shinigami: { perChain: 0.007, cap: 0.045, extra: 0.2, ...EARTH_QUAKE, quakeMult: 0.3, release: { perChain: 0.014, extra: 0.45 } }, // C.961(6~8챕터 같은 몸 비교): 방어막 체인당 2.5% → 0.7%(만해 6 → 1.4%) · 상한 15 → 4.5% · 지각 파열 ×1 → ×0.3 // C.584 흙 추가 피해 +20% → +30%·만해 +30% → +45% + 지각 파열 · C.590(v6.284·v6.285) 평소 +30% → +20% · 방어막 체인당 4% → 3% · 지각 파열 ×1 (혼합 보스 시간당 클리어 +32% → 범위 안)
        /** 호로 토르투가 (C.515): 블록 → 방어막 체인 수×perChain(shieldSeconds 초, 상한 shieldCap = 최대 체력), 방어막이 막은 피해 × reflect 반사(강공격 제외). 레스렉시온 = 반사 100% */
        hollow: { perChain: 0.006, shieldSeconds: 3, reflect: 0.81, reflectGrow: 4.95 / 0.81 - 1, shieldCap: 1, ...EARTH_QUAKE, quakeMult: 0.3, release: { reflect: 3, reflectGrow: 9.9 / 3 - 1 } }, // C.961(6~8챕터 같은 몸 비교): 방어막 체인당 2.5% → 0.6% · 지각 파열 ×1 → ×0.3 // C.584 반사 0.4 → 0.6·레스렉시온 2 → 3 + 지각 파열 · C.590(v6.284·v6.285) 반사 0.6 → 0.45 · 방어막 체인당 7% → 4.5% · 지각 파열 ×1 · 해방 기울기 = 다 키운 해방 = 다 키운 평소(4.95) ×2 (C.527 원칙)
      },
      /** 사신 비전: 블록(원래 피해 그대로) → seconds 초 평타 간격 −cut 초(갱신). 만해 = 5초·−0.15초 */
      't4:thunder:mixed': {
        shinigami: { seconds: 1.5, cut: 0.1, hasteGrow: 4, hasteSecondsGrow: 2, release: { seconds: 5, cut: 0.15, hasteSecondsGrow: 9 / 5 - 1 } },
        /** 호로 게파르도 (C.515): 2체인 streak 번 연달아 → 특수 블록 '낙뢰'(최대 maxOnBar) = 뇌 1체인 피해 + seconds 초 평타 간격 −cut(다시 쓰면 시간 새로). 레스렉시온 = 9초·−40% */
        hollow: { streak: 2, maxOnBar: 1, seconds: 4, cut: 0.15, cutGrow: 2, boltSecondsGrow: 1, release: { seconds: 9, cut: 0.4, cutGrow: 0.6 / 0.4 - 1, boltSecondsGrow: 16 / 9 - 1 } },
      },
      /** 호로 부오 (C.515): 고유 능력 없음 — 특성 블록 위력 +8% 만 (수치는 traits.blockPower8) */
      /** 호로 토르멘타 (C.515 → C.517 사용자 11-21 "필드 한 5초로 할까" / "아니 강화지 강화필드,,", provisional): 2체인 바로 뒤 3체인 → 자기장 필드 fieldSeconds 초(1개, 다시 채우면 시간만 새로) — dotEvery 초마다 적 최대 체력 × fieldDot · 적 공속 −slow.
       *  2체인 streak 번 연달아(사이 다른 블록 없음) → 강화 stormSeconds 초(보통 필드를 대신, 다시 채우면 시간만 새로 — × stormDot · 마법방어 −magicCut · 공속 −slow). 레스렉시온 = 보통·강화 7초·마법방어 −25%.
       *  옛 C.515 = 필드 2초(스택마다 따로)·필드 3개 동시 → 강화 3초(stormAt 3), 레스렉시온 3초·5초 */
      't4:thunder:special': {
        // C.961(6~8챕터 같은 몸 비교): 자기장 0.28 → 0.34% · 폭풍 0.55 → 0.66%
        hollow: { fieldSeconds: 5, fieldDot: 0.0034, slow: 0.1, streak: 2, stormSeconds: 5, stormDot: 0.0066, magicCut: 0.1, dotEvery: 1, dotGrow: 15, release: { fieldSeconds: 7, stormSeconds: 7, magicCut: 0.25 } },
        /** 사신 운중뢰 (C.641, GDD 8-7 v6.368 — 사용자 12-03 "1체인 쓰고 1초 내로 2체인 쓸 때, 2체인 쓰고 1.7초내로 3체인", provisional): 1체인 → gap1 초 안(앞 블록 모션 끝부터) 2체인 → gap2 초 안 3체인 = 「벽력 낙뢰」 그 3체인 피해 × boltMult(× (1 + boltGrow × 노력치)) 뇌. 만해 = 창 1.5·2.5초·×1.6 */
        shinigami: { gap1: 1.0, gap2: 1.7, boltMult: 1.2, boltGrow: 0.5, release: { gap1: 1.5, gap2: 2.5, boltMult: 1.6 } },
      },
      /** 호로 비보라 (C.515): 3체인 → 다음 블록 1개 독. 블록 → 체인 수만큼 독 스택, need 에 닿으면 적에게 독 venomSeconds 초(dotEvery 초마다 적 최대 체력 × venomDot, 다시 걸리면 시간 새로) 후 0. 레스렉시온 = 4스택·15초 */
      't4:poison:special': {
        // C.961(6~8챕터 같은 몸 비교): venomDot 0.005 → 0.002
        hollow: { need: 6, venomSeconds: 10, venomDot: 0.002, venomGrow: 10, dotEvery: 1, release: { need: 4, venomSeconds: 15 } },
        /** 사신 칠보단혼사 (C.641, 기획A 12-03 provisional): 독 블록 → 칠보 +체인 수(최대 chilboMax), 칠보 need 이상 → need 소모·특수 블록 「단혼」(바에 1개). 단혼 = 블록 1단계 × danPower 독 + hondokSeconds 초 혼독(적 독 지속 피해 +hondok × (1 + hondokGrow × 노력치)). 만해 = 혼독 5초·+100% */
        shinigami: { need: 7, chilboMax: 14, danPower: 1, hondok: 0.8, hondokSeconds: 3, hondokGrow: 0.5, release: { hondokSeconds: 5, hondok: 1 } },
      },
      /** 사신 이소 (C.641 히든 융합 물흙, 사용자 12-03 "흙블록 쓰면 방어막+흙 스택, 물블록 쓰면 체인당 흙 스택 1이 진흙스택 1로 … 진흙 달리면 적 공격속도 느려지고 내 남은 방어막 비례만큼 평타 추가뎀" — 방어막 = 사용자 직접 안(설계 규칙 ③ 예외), provisional):
       *  흙 블록 → 방어막 s1/s2/s3(shieldSeconds 초, 합 상한 shieldCap) + 흙 스택 +체인 수 · 물 블록 → 체인 수만큼 흙 → 진흙 · 진흙 1당 적 공격 속도 −mudSlow · 진흙 있으면 평타마다 남은 방어막 × mudHit 흙 피해 + 흙 공통 방어막 파열(혼합 ×1) */
      /** 호로 판타노 (C.643 히든 융합 물흙 → 교·하이브리드, 사용자 12-03 "흙블록 쓰면 수비자세, 물블록 쓰면 반격자세 … 하이브리드로 가자" — 방어막 = 사용자 직접 안(설계 규칙 ③ 예외), provisional):
       *  흙 블록 = 수비 자세 · 물 블록 = 반격 자세(처음 수비). 수비: 평타마다 그 피해 × guardShield 방어막(상한 최대 체력 guardCap) · 방어막이 막은 피해 × store 를 다음 평타에 흙 피해로.
       *  반격: 맞으면 잃은 체력 1%당 치명 +critPer·치명 피해 +critDmgPer(counterSeconds 초, 최대 critMax·critDmgMax) + 흙 공통 방어막 파열(혼합 ×1) */
      'h4:fusion:water+earth': { hollow: { guardShield: 0.3, guardGrow: 0, guardCap: 0.25, store: 0.4, storeMax: 1, critPer: 0.02, critDmgPer: 0.04, critMax: 0.2, critDmgMax: 0.4, counterSeconds: 5, ...EARTH_QUAKE, quakeMult: 1 },
        shinigami: { s1: 0.03, s2: 0.06, s3: 0.1, shieldSeconds: 8, shieldCap: 0.3, earthMax: 10, mudMax: 10, mudSlow: 0.03, mudHit: 0.05, mudGrow: 1, ...EARTH_QUAKE, quakeMult: 1 } },
      /** 사신 벽력화륜 (C.641 히든 융합 불뇌, 사용자 12-03 "불3=남은 화상 다 털고 강화데미지 / 불2뇌1=화상 n 스택 / 불1뇌2=알아서 / 뇌3=평타에 강화로 지능 비례 추가뎀" — 마스터AU 결정 ③ 방어 무시 = 화상 스택 식, provisional):
       *  불·뇌 섞인 체인(chainMix — 섞인 체인 피해 mixCut: 섞이면 3체인이 흔해져 그 몫만 +30%p, 측정 C.641) · 불3 = 화상 전부 소모, 1당 그 블록 +perBurn · 불2뇌1 = 화상 +burnPlus · 불1뇌2 = 화상 +holdBurn(그 블록이 1 을 바로 써 순증 +1)·다음 평타 holdHits 번 화상 유지 · 뇌3 = 다음 평타 boltHits 번 블록 1단계 × boltPower 뇌 */
      /** 호로 센테야 (C.643 히든 융합 불뇌, 사용자 12-03 "불이나 뇌 3체인쓰면 다른 1속성 블록 2개 … 처음 쓰는 뇌블록을 3체인으로 쓰면 추뎀" — provisional):
       *  불/뇌 3체인 → 반대 속성 블록 gift 개(바 끝 빈 칸, 받은 블록이 낀 3체인은 다시 안 줌 — 마스터AU 12-03 너프 6) · 그 뒤 처음 반대 속성이 3체인 = 위력 +bonus × (1 + bonusGrow × 블록 투자) + 불 공통 화상 */
      'h4:fusion:fire+thunder': { hollow: { ...FIRE_BURN, gift: 2, bonus: 0.25, bonusGrow: 0, baseCut: -0.1 },
        shinigami: { ...FIRE_BURN, mixCut: -0.3, mixSpawn: -0.3, perBurn: 0.1, burnPlus: 3, holdBurn: 2, holdHits: 3, boltHits: 3, boltPower: 0.4 } },
      /** 사신 한매 (C.641 히든 절제형, 사용자 12-03 "전용 스택" → 매화 · 평타 없음 — 마스터AU 결정 ④ 평타 몫 = 블록 생성 속도 +spawn·블록 피해 +power, provisional):
       *  1·2체인 피해 weakNeg·매화 +체인 수(최대 plumMax) · 3체인 = 매화 전부 소모, 1당 +perPlum × (1 + plumGrow × 블록 투자) */
      /** 호로 아유노 (C.643 히든 절제형, 사용자 12-03 "블록에 데미지 주고, 체인 스킬 쓰면 평타강화되고, 강화된 평타가 존나 쎈거로" — provisional): 블록 → 다음 평타 체인 수×perChain 번 강화(최대 moonMax), 강화 평타 +moonPower × (1 + moonGrow × 투자 큰 쪽) */
      'h4:restraint': { hollow: { perChain: 2, moonMax: 12, moonPower: 1, moonGrow: 0 },
        shinigami: { spawn: 0.25, power: 0.15, weakNeg: -0.3, plumMax: 12, perPlum: 0.12, plumGrow: 0.5 } },
      /** 사신 환혼 (C.641 히든 각성형, 사용자 12-03 "특이 효과 없이 뎀 존나 쎄게" · "각성형 두 캐릭터가 존나 쎄야댐. 다른 히든형보다" — provisional):
       *  일반 공격·블록 피해 +power × (1 + powerGrow × 노력치·블록 투자율 중 큰 쪽) — 평타 쪽으로 키우면 노력, 블록 쪽이면 블록(GDD 8-7 노멀 히든) */
      /** 호로 아르바 (C.643 히든 각성형 — 평타캐, 사용자 12-03 "평타 4번 치면 특수 공격 … 블록 쓰면 오히려 손해" · "각성형 두 캐릭터가 존나 쎄야댐" — provisional): 평타 every 번째 = 피해 +shot × (1 + shotGrow × 투자 큰 쪽) · 방어 pierce 무시 */
      'h4:awakened': { hollow: { every: 4, shot: 3, shotGrow: 2, pierce: 0.3 },
        shinigami: { power: 0.25, powerGrow: 0.8 } },
      /** 사신 정심 (C.641 히든 안정형, 사용자 12-03 "해방 없고, 3체인 연달아쓰면 n초간 해방효과 부여 (해방은 아님)" — provisional):
       *  3체인 두 번마다(기획A 임시 '1초 안에 연달아'는 4단계 블록 모션 1.2초보다 짧고 사이 블록이 끊어 거의 안 켜져 — 마스터 provisional) = calmSeconds 초 '명경'(× (1 + calmGrow × 노력치)) — 해방(레스렉시온/만해) 고유 효과 값 복사: 공속 +calmAspd(= liberation.uniqueAttackSpeed 1.3 − 1)·
       *  블록 생성 +calmSpawn(= spawnSpeed 1.8 × uniqueChainSpeed 1.3 − 1)·주는 피해 +calmDealt(= uniqueStatMultiplier 1.1 − 1, 전 능력치 ×1.1 의 피해 몫) — tests/c639 가 liberation 값과 같은지 본다 */
      /** 호로 칼마 (C.643 히든 안정형 — 평타캐, 사용자 12-03 "블록 안나옴. 대신 평타 n대마다 블록 나옴. 블록 쓰면 데미지는 없고 리스크 1씩 까임. 리스크 0일 때 블록 쓰면 … 다음 평타 강화 … 해방하면 블록 나오는 평타 횟수 -1" — provisional):
       *  블록 저절로 없음 · 평타 every 번마다 블록 1(레스렉시온 every − 1) · 블록 = 피해 없음·리스크 riskNeg · 리스크 0 에서 블록 → 다음 평타 체인 수 번 +calmPower · 블록 몫을 평타로 옮긴 평타 피해 +power(마스터 — 블록 피해가 없는 몸) */
      'h4:stable': { hollow: { every: 5, riskCut: 1, riskNeg: -1, calmPower: 0.4, calmMax: 9, power: 3.3, powerGrow: 1, release: { every: 4 } },
        shinigami: { calmEvery: 1, calmSeconds: 8, calmGrow: 0.5, calmAspd: 0.3, calmSpawn: 1.34, calmDealt: 0.1 } },
      /** 사신 만화경 (C.641 히든 4속성형, 사용자 12-03 "1번으로 가자 … 평타n회당 추가블록 … 기본 블록 데미지가 좀 낮아야겠지" — provisional):
       *  물·불·흙·뇌 블록 → 그 빛깔 켜짐(안 꺼짐), 1개당 주는 피해 +perLight · 4개 다 켜진 뒤 첫 블록 위력 +fullBonus(×2) 뒤 모두 꺼짐 · 평타 every 번마다 블록 1 · 블록 피해 baseCut */
      /** 호로 아르코이리스 (C.643 히든 4속성형, 사용자 12-03 "2체인쓰면 내 주속성 변하는거임. 불-흙-물-뇌 순으로. 현재 주속성이 가장 높은 속성값만큼 올라가고 … 2배정도 … 블록 8개 이상 쓰면 강제로 다음 속성" — 마스터AU 결정 ② 초안 해석, provisional):
       *  주속성 불 → 흙 → 물 → 뇌 · 2체인 = 다음 · 2체인 말고 블록 switchAt 개 = 다음 · 주속성 속성 피해 + 4속성 피해 중 최대값 + mainFlat · 주속성 블록 출현 ×(1 + mainWeight) */
      'h4:complete': { hollow: { switchAt: 8, mainFlat: 0.2, mainWeight: 1 },
        shinigami: { perLight: 0.08, fullBonus: 1, every: 6, baseCut: 0 } },
      /** 사신 흑귀(히든 폭주형): 호로화 게이지 1당 주는 피해 +perRisk. 만해 = 특수 블록 '흑귀'가 허 블록 흡수, 1개당 허 블록 피해 × perVoid */
      /** 호로 프레네시 (C.643 히든 폭주형 — 해방 있음 복귀, 사용자 12-03 "스킬쓰면 해방 수치 더 빠르게 오르고, 해방 상태로 블록쓰면 해방 n초 늘어나게"): 블록 해방 게이지 +gauge · 레스렉시온 중 블록 → +체인 수 × extend 초(한 번에 최대 extendMax) */
      'h4:frenzy': { hollow: { gauge: 0.5, extend: 0.5, extendMax: 6 },
        shinigami: { perRisk: 0.0027, perVoid: 1 } },
      /** 사신 추성(히든 사냥꾼): 펫 칸 +petSlots(그 칸 펫 피해 × pet2Power), 평타마다 표식 +1(최대 maxMarks, 다 차면 다음 공격에 0), 표식당 펫 공격력 +perMark. 만해 = 표식당 내 치명 피해 +critPerMark·최대 12 */
      /** 호로 카사도르 (C.643 히든 사냥꾼 — 펫 필수, 사용자 12-03 "펫이 n초마다 노멀블록 1개를 먹고 사냥꾼 고유블록으로 … 사냥꾼 블록밖에 없으면 강화 블록으로" — provisional):
       *  펫(데려온 전투만) petEvery 초마다 노멀 블록 → 사냥꾼 블록(그것끼리 체인), 바가 사냥꾼 블록뿐이면 1개 강화(강화 1개당 그 체인 +plusPer) · 사냥꾼 블록 → 펫이 그 피해 × petShare × (1 + petGrow × 투자 큰 쪽) */
      'h4:hunter': { hollow: { petEvery: 4, plusPer: 0.4, petShare: 0.4, petGrow: 0 },
        shinigami: { petSlots: 1, pet2Power: 0.7, maxMarks: 10, perMark: 0.045, critPerMark: 0, release: { maxMarks: 12, critPerMark: 0.04 } } },
    } as Record<string, Record<string, Record<string, unknown>>>,
  },
} as const;

patchTree('balance/evoUniques', EVO_UNIQUES); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)

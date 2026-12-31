// 확정 수치 — 기획서 2장 템포 (BALANCE 맨 위 칸: expedition·battle·absorb·elements·rank·shop)

import { patchTree } from '../patch/runtime';

export const CONFIRMED = {
  // ── 확정 수치: 기획서 2장 템포 ──
  expedition: {
    /** 루프 길이 (둥지 칸 1 포함) */
    loopTiles: 12,
    /** 전투 없는 칸 이동 시간(초). C.125 (GDD 72장 "한 칸 넘어갈 때 시간 1/2"): 5 → 2.5. C.136 (GDD 84장 1번 "던전 한 칸 돌 때 드는 시간 1/2"): 2.5 → 1.25. 걸음 수·조우 판정·전투 시간과 무관 */
    secondsPerTile: 1.25,
    /** 휴식 타일 시간 단위(초): 휴식 = restTimeTiles × 이 값. C.176 (GDD 106장 2): 10초 → 1/3(약 3.3초), 회복량은 그대로 */
    restSecondsPerTile: 5 / 3,
    /** 화면에 보이는 권장 바퀴 (결과 화면 '도달 바퀴 n / 권장 m'·둥지 칸 '권장 m바퀴를 넘겼다' 경고). C.212 (GDD 134장 5 후속): 4 → 2 — 권장 ★ 에서 2바퀴가 고비. 봇·가드의 4바퀴 기준과는 따로 */
    defaultLaps: 2,
    maxLaps: 6,
    /** 바퀴별 전투 횟수: 1바퀴 2회, 2바퀴 3회, 3바퀴 이후 4회 (플레이어 타일 배치에 따라 변동) */
    battlesPerLap: { first: 2, second: 3, later: 4 },
    /** 바퀴당 타일 획득 2~3장 */
    tilesPerLap: { min: 2, max: 3 },
  },
  battle: {
    /** 강적은 바퀴당 최대 1마리 (GDD 2-1) */
    maxElitesPerLap: 1,
  },
  /** 서브 블록 칸 수 = 노멀 블록 자리 수, 모든 단계에서 같다 (GDD 8-3, 사용자 2026-12-25). 가운데 메인 칸은 진화체 고유 블록이 있을 때 따로 하나 */
  absorb: { slotCount: 3 },
  /** 속성 상성 (GDD 20-2·v3.5 확정): 강 ×1.2 / 약 ×0.85, 자기 속성(내 속성과 같은 속성 블록) ×1.1. 노멀·특수 속성은 상성 없음(×1) */
  elements: { strong: 1.2, weak: 0.85, stab: 1.1 },
  /** 등급전 (GDD 21장 v4.3·v4.4 확정): 4단계 + 이번 생 아란칼화/만해 구상화 성공 뒤 해금(C.1007, engine/rank rankUnlocked). 번호 10개, 바로 위 1칸 도전, 진 상대 재도전은 다음 원정 1회 후 */
  rank: { unlockTierIndex: 3, rematchAfterRuns: 1, recordJade: 1 /* 가장 높은 번호를 새로 쓸 때마다 영옥 (GDD 5-1·11-2, 개수 provisional) */ }, // C.220 (GDD 126장 2): 단계 몫 = 4단계(바스트로데/수석 대원)
  /** 상점 (GDD 25-9, S-16 C.60 → v5.70 사용자 확정 2026-10-20 "상점 가격도 일단 확정", C.84 에서 값 그대로 확정 구역으로): 가격·상한·효과량. 품목 목록(id·분류·이름·효과 종류)은 src/data/shop. 골드 = 소모품·편의, 영옥 = 꾸밈 */
  shop: {
    /** 골드 품목 가격 (품목 id → 골드). 덱 칸은 deckSlotPrices */
    goldPrices: {
      'food-snack': 500, // C.591 (GDD 5-3 v6.293, 사용자 2026-12-01 "상점은 이제 그 건빵? 싸구려 그거만 남겨놔."): 상점 먹이 = 눅눅한 건빵만 — 식은 죽 12·주먹밥 35·군고구마 60 판매 삭제(팔기 값은 sell.prices 에 옛 산 값 절반). C.510: 특식(응축 tonic·대식 feast)은 상점에서 안 판다 (사용자 2026-11-20)
      'food-scrap': 500, 'food-instant': 500, 'food-driedfish': 500, // C.711 (GDD 5-3 v6.441, 사용자 2026-12-08 "보급먹이는 전부 다 상점에서 팔게 해."): 식은 죽 12 = C.591 전 값 · 간편식 20 = 건빵과 같은 값(임시)
      calm: 4000, wake: 3000, 'training-ticket': 5000, 'rare-tile': 150000,
    } as Record<string, number>,
    /** 타일 덱 칸 +1 의 n번째 가격 (최대 +2: 덱 8 → 9 → 10, 영구·슬롯 공유) */
    deckSlotPrices: [10000, 20000],
    /** 정화제: 리스크 −30 (0 아래로 안 감) · 각성제: 컨디션 +30 (최대값 위로 안 감) */
    calmRisk: 30,
    wakeCondition: 30,
    /** 다시 뽑기권 삭제 (C.648, GDD 5-3 v6.375 — 사용자 2026-12-05 "다시뽑기권 아예 없애."): 옛 세이브의 남은 장수 × 이 값 골드를 돌려준다(옛 상점가 120 — 세이브 형식 111 마이그레이션) */
    rerollRefundGold: 120,
    /** 영옥 꾸밈 가격: 스킨(앞으로 들어오는 스킨도 기본값), 분류별 (GDD 25-9 영옥 탭) */
    skinPrice: 30,
    // num 6 (C.639, 숫자 표시 꾸밈 — 사용자 가격 지정 없음, 같은 전투 연출 꾸밈 fx·cut 과 같은 값으로 임시)
    cosmeticPrices: { aura: 8, tint: 6, trail: 5, fx: 6, num: 6, bar: 5, shell: 6, plate: 3, enter: 6, evo: 8, absorb: 5, cut: 6, win: 4, talk: 4, room: 10, frame: 3, keyring: 5, device: 20 } as Record<string, number>,
    /** 튜토리얼 목표(23-3) 하나마다 더 주는 영옥 (기존 보상은 그대로, 트랙마다 1회) */
    tutorialJade: 1,
    /** balance:check 가드: 4바퀴 원정 1판 평균 골드로 살 수 있는 상점 먹이(눅눅한 건빵 20골드) 수 — C.591: 옛 '보통 먹이(35골드) 2~5개'와 같은 골드 구간(70~175)을 건빵 수로 (× 35/20) */
    snackFoodPerRunGuard: [0.14, 0.35], // C.917: 드랍 골드 유지·건빵 20 → 500(×25) — 옛 [3.5, 8.75] ÷ 25 (옛 측정 8.31개 → 0.33개)
  },
} as const;

patchTree('balance/confirmed', CONFIRMED); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)

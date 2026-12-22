// 밸런스 설정 (CLAUDE.md, docs/GDD.md 2장)
// 모든 수치는 이 파일에 둔다. 이 파일만 고치면 게임에 반영된다.
// 세이브 필드 구조를 바꾸는 변경은 src/game.ts 의 SAVE_FORMAT_VERSION 을 올린다.

/** 숨은 피해 성향 한 칸 (GDD 8-1 v6.265, C.576 provisional) — kind 가 막는 능력치를 정하고, attack·hp 는 그 적의 공격·체력 배율(없으면 1) */
export interface FoeLeaning {
  kind: 'physical' | 'special' | 'endurance';
  attack?: number;
  hp?: number;
}

/** 자세 모드 수치 (GDD 12-4 천년혈전, C.460 provisional) — 아래 transcendentKits.<초월자>.modes.<모드> */
export interface TybwModeNumbers {
  stance: { switchSeconds: number; stackSeconds: number; stackMax: number; releaseAt: number };
  speedPerStack: number;
  powerPerStack: number;
  clones: { perChain: number; max: number };
  fixed: { attackSeconds: number; releaseAttackSeconds: number };
  hold: { perSecond: number; max: number };
  draw: { maxPower: number; fullSeconds: number; stackEverySeconds: number; stacks: number; breakSeconds: number; breakTaken: number };
  parry: { windowSeconds: number; stacks: number; power: number; ignoreDefense: number; stunSeconds: number };
  lanterns: { basicPower: number; max: number; perStacks: number; perPower: number; perStun: number; perTaken: number };
  blocks: Record<string, { weight: number; power: number; tiers: readonly number[] }>;
}

/** 수치를 바꾸면 올린다. 새 게임 시작 시 세이브에 기록된다. */
export const BALANCE_VERSION = 295; // C.945 (GDD 5-3·9-1·9-4 v6.660, 사용자 2026-12-22 "펫 공통특성도 가챠상점에 추가해. 1뽑 1만원으로" · "가방 칸 한 1000개로 늘려"): gacha.petTraitDraw.price 10000 신설 · pets.common.getGold(골드 400 구매) 삭제 · gear.cap 40 → 1000. 전투 수치 그대로
// 이전: BALANCE_VERSION = 294; // C.941 (GDD 9-1·9-2 v6.658, 사용자 2026-12-22 "전설템 고유효과는 … 특성처럼 아예 고유의 효과가 있어야댐" — 수치 provisional): gear 능력치 줄 = 내 능력치의 % 범위표 · combatPower.unique 신설 · 전설 고유 효과 수치(gear.json)
// 이전: BALANCE_VERSION = 293; // C.939 (GDD 5-3·5-5·9-1 v6.657, 사용자 2026-12-22 "각인석 뽑기는 가격 한 10만원 … 우라하라가 파는건 제일 좋은거 기준 한 300만원" · 건빵 묶음 값): gacha.engraveDraw.price 20000 → 100000 · wanderer w-engrave-rare/epic/legend 10000/22500/45000 → 150000/600000/3000000(레어·영웅 provisional) · w-snack-crate 2250 → 1200. 전투 수치 그대로
// 이전: BALANCE_VERSION = 292; // C.935 (GDD 11-2 v6.653, 사용자 2026-12-22 번호 쟁탈전 '번호마다 다른 규칙' — provisional): adventure.content.rank 에 rankHp·rankAttack 신설(번호별 체력·공격 배율, 상대 규칙을 켠 승률 10번 79% → 1번 26%). 규칙 수치 = data/ranks/rules.json. 다른 전투 수치 그대로
// 이전: BALANCE_VERSION = 291; // C.932 (GDD 3-8 v6.650, 사용자 2026-12-22 음식 후속): 대기 음식 = 정수 + 남은 소수 확률 굴림(장비 gearChance 와 같은 방식, 수치 idle.fullHour.food 0.125 그대로)
// 이전: BALANCE_VERSION = 290; // C.931 (GDD 3-8·4-5·5-3 v6.649, 사용자 2026-12-22 "음식 너무많이나와 여전히. 하루만 잠수타도 음식 몇십개가 쌓이던데" · "각인석 뽑기 추가" — provisional): idle.fullHour.food 2 → 0.125(24시간·교감 최대 48개 → 3개) · expedition.foodRate 0.07 → 0.035 · gacha.engraveDraw 신설(1회 20000, 노말 70·레어 22·영웅 7·전설 1) · gacha.currency 신설(뽑기 통화 — 지금 전부 골드)
// 이전: BALANCE_VERSION = 289; // C.930 (GDD 6-8 v6.648 검수504 결정 C, 마스터BC — provisional): adventure.gearHintFromChapter 6 신설(스테이지 창 '해방·장비 권장' 안내 시작 챕터). 전투 수치 그대로
// 이전: BALANCE_VERSION = 288; // C.929 (GDD 5절·6-8 v6.646 검수504 1·3·4번, 마스터BC — provisional): 구급상자 nest.medicinePrices·w-med-cure 1750 → 100(×25 예외) · adventure.stages R 2-2 75→74 · 2-3 77→75 · 2-4 80→79 · 2-5 105→108 · 2-6 109→118 · 2-7 112→122 · 3-1 128→126 · 3-6 156→160 · 3-7 162→166 · 3-8 166→170 · 3-9 170→173 · 3-10 174→176 · 4-5 223→230 · 4-6 236→240 (스토리 계단 c903 — 진화 직후 70~85%·보스 50~70%·첫 벽 ≥ 50% 목표, 일부 목표 미달)
// 이전: BALANCE_VERSION = 287; // C.919 (GDD 4·5절 v6.635, 사용자 2026-12-17 "먹이 통째로 삭제"): 특식 잔칫상(feast) 삭제 — foods·팔기 값·강적 드롭 5·떠돌이 상인 값·보물 먹이 17·보스 보상 먹이 feast → tonic(provisional)·떠돌이 상인 큰 식량 상자 삭제(값 삭제·진열 몫은 작은 식량 상자 줄에 더함·첫 방문 영웅 자리 = w-hp-potion 치료제, provisional). 그 밖 수치 그대로
// 이전: BALANCE_VERSION = 286; // C.917 (GDD 5-1·5-7 v6.633, 사용자 2026-12-17 "아니 이미 골드 존나 떠서 상점 가격 늘린건데 드랍을 왜 또 늘려 아 / 나중에 다른 던전으로 벌면 되니까 드랍 골드는 롤백시켜"): 모험 드랍 골드 C.915 ×25 취소(전투 150·500 → 6·20 · 보스 2500 → 100 · 갈림길 625 → 25 · 보물 500~1000 → 20~40 · 중복 펫 1000 → 40) · 판매가 옛 값(sell.prices·wandererGrade ÷25 · 장비 sellGold 75~1250 → 15~250 · shopRate 0.5 → 0.02 · confirmAt 2500 → 100). 사는 값·대기 보상·과식·먹이 확률·탑·요일던전 골드는 C.915 그대로
// 이전: BALANCE_VERSION = 285; // C.915 (GDD 3-5·3-8·4-5·5절 v6.631, 사용자 2026-12-17 경제·먹이·대기 보상 — provisional): expedition.foodRate 0.15 → 0.07(1챕터 바퀴당 먹이 나올 확률 47% → 24%) · nest.feedLimit 삭제 → nest.overfeed { freeTimes 2·bondLoss 1·maxHpCut 0.1 } · idle.fullHour steps·ev 삭제(골드 × 깬 가장 높은 스테이지 ★ 배율) · 골드 경제: 수입(전투 6·20 → 150·500, 보스 100 → 2500, 갈림길·보물·탑·요일던전·펫 중복 ×25) · 값(상점·약·소모품·우라하라·상인·초기화권·입장권·대장장이·무기·펫 강화 ×25, 팔기 ×25, 장비 팔기 ×5) · 특성 뽑기 850 → 100000 · 타일 뽑기 300 → 100000 · 희귀 타일 꾸러미 60 → 150000 · 장비 상점 120 → 30000. 전투 수치 그대로
// 이전: BALANCE_VERSION = 284; // C.910 (GDD 6-7 v6.625, 마스터BA — provisional): adventure.stageMap.bossRoomScale 에 gold 신설(1-1 0.05 · 1-2·1-3 0.06 — 보스방 강적 클리어 골드 = 옛 보스방 골드 약 3) · 구급상자 nest.medicinePrices·wanderer w-med-cure 120 → 70(한 판 골드 39~48 기준 1~2판). 전투 수치 그대로
// 이전: BALANCE_VERSION = 283; // C.909 (GDD 5절·6-7 v6.624 검수490, 마스터BA — provisional): nest.medicinePrices med-cure 210 → 120 · wanderer w-med-cure 210 → 120 · nest.consumableShopMedicine [med-cure] 신설(소모품 상점 약 탭) · adventure.stageMap.bossRoomScale 신설(1-1 체력 ×2 · 1-2 ×1.25 · 1-3 ×1.5 — 1챕터 보스방 강적, maps/ch1.json boss). 전투 수치 그대로
// 이전: BALANCE_VERSION = 282; // C.908 (GDD 6-8·6-16·7-16·8-7 v6.623 후반 밸런스 일괄 + LATE_HOLD 해제, 마스터BA — 전부 provisional): difficulty.bossEase 신설 ★4 체력 ×0.9·공격 ×0.55 · adventure.chapterBossScaleBy 3챕터 0.6 → 0.58 · eliteAttackByChapter 4챕터 1.8 → 1.95 · 6챕터 2.2 → 2.5 · 7챕터 2.1 → 2.8 · stages A 8-6 28 → 29 · 8-8 32 → 35 · 8-9 32 → 35 · 8-10 35 → 36.5 · 8-12 44 → 47(hardStages = ×1.2) · content.rank.topA 2.0 → 2.6 · tower.eliteScaleByFloor 신설 25층 1.5 · bossScaleByFloor 50층 0.52 → 0.54 · 물공 몸 피해 damage 0.76 → 0.8 · damageByElement 불 0.65 → 0.72 · 흙 0.85 → 0.95 · 뇌 0.76 → 0.95 · 물 0.76 → 0.88 · ladder.known 'L4:elite'
// 이전: BALANCE_VERSION = 281; // C.907 (GDD 8-7 v6.621 진화체 밸런스 1회차, 마스터BA — provisional, 수치만): evoUniques — 호로 노멀·물리(마르티요) perStack 0.01→0.018·flatPer 0.3→0.45 · 호로 노멀·혼합(에스칼레라) 2초·2%→3초·5%·해방 7%→10%(다 키운 ×2 유지) · 호로 물·특수(니에블라) crit2/3 0.05·0.1→0.02·0.04·기울기 3→2·해방 0.1·0.3→0.03·0.09 · 호로 불·특수(루시에르나가) perGlow 0.12→0.06·burnPerGlow 2→1·해방 0.4→0.2 · 사신 불·특수(석양홍) shotMult 1→0.5·만해 3→1.5 · 호로 뇌·물리(콜리브리) perStack 0.004→0.015 · 호로 뇌·특수(토르멘타) fieldDot 0.004→0.0028·stormDot 0.008→0.0055·slow 0.2→0.1·magicCut 0.15→0.1 · 호로 히든 4속성형(아르코이리스) mainFlat 0.1→0.2 · 사신 히든 4속성형(만화경) perLight 0.05→0.08·baseCut −0.15→0 · 실패형 아라포 power 1→1.15·bpower 0.8→0.95 · 둔도 1.3→1.1 · 사신 히든 사냥꾼(추성) perMark 0.05→0.045 (전후 표 dev-log C.907)
// 이전: BALANCE_VERSION = 280; // C.906 (GDD 6-8 v6.620, 마스터BA 보정 — provisional): adventure.stages 2챕터 R 2-1 77→73 · 2-2 80→75 · 2-3 83→77 · 2-4 92→80 · 2-5 112→105 · 2-6 121→109 · 2-7 126→112(이어 깨기 첫 시도 ≥ 약 50%, 직전 화 + 흡수 3~5개)
// 이전: BALANCE_VERSION = 279; // C.903 (GDD 6-8·6-16 v6.616, 마스터BA 보정 — provisional): adventure.stages 1-2 54 → 50 · 1-3 59 → 56 · 1-4 62 → 58(화마다 '직전 화 + 흡수 2~3개' 계단) · adventure.content.refR 신설(탑·요일던전·보스전·토벌전·무한 모험 바닥 = C.900 전 1~3챕터 R 고정) · content.daily 1단계 1-2 → 1-3 되돌림
// 이전: BALANCE_VERSION = 278; // C.901 (GDD 7-10 v6.614): 일반 적 강공격 provisional.combat.normalHeavy(종류별 간격 9~10초·예고 2.5초·한 방 = 일반 공격 × heavyPerAttack ≈ 기본 공격 1회분), provisional
// 이전: BALANCE_VERSION = 277; // C.900 (GDD 6-8·6-17 v6.613, 사용자 2026-12-17 "스토리 모험 바퀴 삭제 … 전체가 1바퀴" · "챕터3까진 4마리 넘지마" · "적 전부 지정해서 고정" · "모험 초반이 너무 쉬워. 좀 더 잘게 쪼개야 … 흡수 2~3개를 해도 1스테이지씩" — provisional): adventure.stageMap 옛 맵 만들기 값·evScaleShare 삭제 → evScale(흡수 노력치 배율) 신설·evoStepScale·fightRewardScale 1~3챕터 다시 · adventure.stages 1~3챕터 R 다시(1-1 40 · 1-2 54 · 1-3 59 · 1-4 62 · 2-1 77 → 2-7 126 · 3-1 128 → 3-10 174, 4챕터부터 그대로)
// 이전: BALANCE_VERSION = 276; // C.878 (GDD 6-11 v6.591): 모험 [포기] 컨디션 패널티 provisional.expedition.giveUpCondition 15 (튜토리얼 제외), provisional
// 이전: BALANCE_VERSION = 275; // C.876 (GDD 15절 v6.589): provisional.skinUnlock.elementAbsorbs 15 → 5 (사용자 "속성 15번 흡수 너무 빡세 한 5번으로 ㄱㄱ") — provisional
// 이전: BALANCE_VERSION = 274; // C.870 (GDD 8-1·11-4 v6.584): 환생 노력치 상한 = 능력치별·이번 생 노력치 비례(1회 최대 합 rebirth.evCapPerRebirth 340, 5회까지) — 옛 '환생마다 무조건 +340' 폐기, provisional
// 이전: BALANCE_VERSION = 273; // C.854 (GDD 13-6 v6.568): 타일 안내 합성 따라 하기용 같은 타일 지급 tileVariants.guideSynthGrant = 3 (같은 바탕 타일 3장이 없을 때만 1번) — provisional
// 이전: BALANCE_VERSION = 272; // C.850 (GDD 15절 '속성 스킨' v6.565): provisional.skinUnlock.elementAbsorbs 15(속성 스킨 숨은 조건 — 그 속성 누적 흡수 수, 1~2챕터 첫 클리어 ≈ 81전투 · 사냥터 속성 하나 ≈ 10~13 흡수 → 주력 1개) — provisional
// 이전: BALANCE_VERSION = 271; // C.848 (GDD 6-17·8-1 v6.563): 1챕터 강적 1-1·1-2 0 · 1-3·1-4 1(바퀴마다 강적 끔) · 첫 진화 = 1챕터 보스 클리어 뒤(evolution.firstGateChapter) — provisional
// 이전: BALANCE_VERSION = 270; // C.843 (GDD 6-17 v6.558): 걸음 = 모험 전체(마스터AW 해석) — 1-1 2×4 = 8 · 1챕터 8~12 · 2-1 16 → 8-12 20 · 바퀴 절반 전투 · 외길 강적·휴식 2걸음부터 · 성장 보정 evoStepScale·fightRewardScale(스테이지 한 판 성장 ≈ 옛) — provisional
// 이전: BALANCE_VERSION = 269; // C.840 (GDD 3-8·6-1·5-1·10-2 v6.555, 사용자 2026-12-14 "영옥은 모험으로 안나오고, 그냥 스테이지 클리어할 때만 무조건 1개" · "대기보상 너무 많이 주는데" — provisional): adventure.jade { normalFirst 1·hardFirst 1 } → { perClear 1 }(클리어마다) · chapterBossJade 5·5·15 → {} · boss.reward.firstJade 10 → 0 · idle.fullHour { laps 40·steps 480·gold 880·tiles 1.6·gear 9 } → { 10·110·435·0.3·3.6 }(직접 1시간 측정의 25% = 교감 최대, scripts/c840-idle-ratio.ts — ev 16·food 2 는 이미 25% 아래라 그대로)
// 이전: BALANCE_VERSION = 268; // C.837 (GDD 6-17 v6.552): 스토리 모험 한 바퀴 걸음 = 1챕터 7·8·10·12 · 2-1 15 → 8-12 20(옛 평균 31.4) · 1-1·1-2 2바퀴 · 전투 수 = 걸음당 밀도 유지 · 보스방 앞 휴식 고정 삭제 · 휴식 칸 가중치 restWeight 10·바퀴마다 휴식 ≥ 1 삭제(걸음당 휴식 5.4 → 2.9%) — provisional 맵 값, 전투 수치 그대로
// 이전: BALANCE_VERSION = 267; // C.820 (GDD 9-4 v6.538): 펫 고유 특성 강화 = 한 축 uniq(수치·속도 같이, 최대 효과 = 옛 두 축 끝, 한 단계 비용 = 있는 옛 축 수 × 옛 비용) — provisional
// 이전: BALANCE_VERSION = 266; // C.808 (GDD 8-7 v6.531): 히든 완성형(속성 없음+혼합) 전용 고유 블록 t-prism(위력 4.2회분·강화 = 물·불·흙·뇌 평균, provisional)
// 이전: BALANCE_VERSION = 265; // C.798 (GDD 8-3·8-5·8-7 v6.522): 진화 판정 = 가진 블록 전부 · 노멀 진화체 1번 칸 노멀 블록 출현표 몫 (수치는 그대로, 판정·출현 규칙 변경)
// 이전: BALANCE_VERSION = 264; // C.796 (GDD 9-1 v6.520 각인 개편, 사용자 2026-12-10): provisional.weapon slotLevels 삭제 → engraveSlots 3(각인 부위 강화 삭제) · engravePlus(각인석 강화 +3 — 효과 +15%/강, 비용 골드 3000·8000·20000·제련석 20·50·120 × 등급 배율 1·1.5·2·3) · engraveFuse(합성 3개 → 60·40·20%, 골드 200·450·900) 신설 — 전부 provisional, 전투 수치 그대로
// 이전: BALANCE_VERSION = 263; // C.784 (GDD 9-1 v6.508): 전설 방어구 '어딘가 이상한 도복'(lg-odd-dogi) 추가 — 기본 옵션·재료 3종·설계도(떠돌이 전설 설계도 묶음 16 → 17종, 묶음 확률 그대로) 임시(provisional), 고유 효과 [미정]. 다른 수치 그대로.
// 이전: BALANCE_VERSION = 262; // C.777 (GDD 3-8 v6.505, 사용자 2026-12-09 "교감 보너스 다채웠을 떄 100으로 맞추자. 0일 떈 60%정도. 넘치는 장비 가방 비워야 받을 수 있게"): provisional.idle.share 1 → rateMin 0.6·rateMax 1(교감 0 → 최대 직선), nest.bond.idleBonusPerPoint·idleBonusMax 삭제. 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 261; // C.773 (GDD 3-8 v6.503, 사용자 2026-12-09 "잠수보상은 그냥 100%로 주자. 어차피 24시간 한도 있으니까"): provisional.idle.share 0.1 → 1 (24시간 최대 = 직접 모험 24시간분, 교감 배율·쇠약 ×0.5·24시간 한도 그대로). 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 260; // C.767 (GDD 6-18·7-15 v6.498, 사용자 2026-12-09 "전투 한번에 2분 미만 … 넘어가면 그냥 모험 실패"): provisional.battleTimeFail 신설 — modes ['endless'] · seconds 120(사용자 확정) · warnSeconds 30(마스터AW 임시). 다른 수치 그대로.
// 이전: BALANCE_VERSION = 259; // C.764 (GDD 8-1·6-8 v6.495 전투력, 사용자 2026-12-09 "모든게 종합된 전투력을 표기해줘"): provisional.combatPower 신설 — 표시·참고용(전투 수치 그대로)
// 이전: BALANCE_VERSION = 258; // 진화체 고유 블록 (GDD 8-7 v6.487, C.757 — 마스터AW 결정 B, 물공 기술이 고유 블록 하나에만): physBlocks.damageByElement 혈 0.85 → 1.1 · knockback.bonus 1.5 → 1.95 (혈 가장 빠름, ±30% 안, provisional)
// 이전: BALANCE_VERSION = 257; // C.751 (GDD 6-18 v6.481, 사용자 2026-12-09 "내 현재스펙 계산해서 추천하는 난이도에 추천난이도 표기하고"): provisional.endless.recommend.anchors 신설(추천 난이도 기준점 [몸 점수, 난이도] 7개 — 1단계 → 1 · 해방 → 7 · 등급 상 → 12 · 환생 5회 → 19 · 풀강 초월체 → 20, scripts/endless-calibrate.ts 측정 맞춤). 다른 수치 그대로.
// 이전: BALANCE_VERSION = 256; // C.748 (GDD 9-1 v6.478 무기 100강, 사용자 2026-12-09 "무기 강화 한 100강으로 하자. 수치는 지금꺼 100에 맞춰서 쪼개"): provisional.weapon maxLevel 10 → 100 · 단계 효과 ÷10(speed 0.0006·blockShare 0.001·damage 0.001) · refLevel 30 · slotLevels [10,50,100] · goldPer·stonesPer → costTotal { gold 4400, stones 55 }(옛 0→10 총비용과 같음). 다른 수치 그대로.
// 이전: BALANCE_VERSION = 255; // C.746 (GDD 6-17·6-18 v6.476, 사용자 2026-12-09 "스토리모험은 맵 그냥 정해두랬지. 선택지가 왜나와 … 최소한 2칸 이상 지나야 선택지 나오게 해"): adventure.stageMap = 외길 맵 값(lapSteps·lapFights·aspect — 옛 minutes·stepsPerMinute·stepTolerance·gridPerStep·minHeight·forkMore·branchesPerLap 삭제) · maze.forkGap 2 신설. 전투 수치 그대로.
// 이전: BALANCE_VERSION = 254; // C.738 (GDD 6-18 무한 모험, 마스터AW 2026-12-09): provisional.endless 신설 — minRebirths 1(사용자 확정)·levels 20(사용자 확정)·chapterByLevel(마스터 결정)·top R 540·A 8(d20, 측정 맞춤)·lapGrowth 0.3(지시 0.08 → 측정 맞춤)·lapReward 0.1·mazeSize 9×6·clearLaps 3·jadePerLevel 1·maxJade 20 (임시값 provisional). 다른 수치 그대로.
// 이전: BALANCE_VERSION = 253; // C.736 (GDD 6-17 v6.466 스토리 모험 바퀴 수·바퀴별 고정 맵, 마스터AW 2026-12-09 마스터안 A·B): provisional.adventure.stageLaps(임시 바퀴 공식) 삭제 — 바퀴 수 = chapters.json laps 확정값 · adventure.stageMap 신설(맵 만들기 도구 값: 챕터 목표 분·분당 걸음·갈림길 늘림·보스 앞 휴식 — 굳힌 맵은 maps/ch<N>.json). 전투 수치 그대로.
// 이전: BALANCE_VERSION = 252; // C.735 (GDD 6-2 v6.465, 마스터AW 결정 2026-12-09): provisional.adventure.chapterBossJade { 1: 5, 2: 5, 3: 15 } 신설 — 옛 스토리 장 첫 완주 영옥을 스토리 모험 챕터 보스 첫 처치로. 전투 수치 그대로.
// 이전: BALANCE_VERSION = 251; // C.734 (GDD 6-1 v6.464 옛 스토리 삭제 → 스토리 모험, 사용자 2026-12-09): provisional.story(화 골드·먹이·화 첫 클리어 영옥·장 영옥) 삭제 · adventure.unlockChapter { special 1, track 3 } 추가 · boss.reward.firstJade 를 스토리 모험 끝방 보스 첫 처치로 옮김. 전투 수치 그대로.
// 이전: BALANCE_VERSION = 250; // C.733 (GDD 6-17 v6.463 한 모험 = 여러 바퀴, 마스터AW 2026-12-08~09): provisional.adventure.stageLaps 신설(스테이지 바퀴 수 챕터별 임시 — 1:1~2 · 2·3:2~3 · 4·5:3~4 · 6·7:4~5 · 8:5) · adventure.bossChanceByRun 값 그대로(무한 모드 전용, 기준 = 이번 모험의 바퀴). 다른 수치 그대로.
// 이전: BALANCE_VERSION = 249; // C.732 (GDD 6-17 v6.462, 마스터AW — 사용자 2026-12-08 "휴식만나니까 자동 적용 안됨" · "1회 환생해야 자동전투 가능"): provisional.autoRun 신설 — returnHpBelow 0.3(자동 진행 휴식 칸·체크포인트 창: 체력 30% 미만 귀환, 이상 계속 — 임시) · minRebirths 1(자동 진행 = 환생 1회부터, 사용자 확정 규칙). 다른 수치 그대로.
// 이전: BALANCE_VERSION = 248; // C.729 (GDD 9-1 v6.459): 전설 장신구 '슈퍼 부대장 완장'(lg-super-armband) 추가 — 기본 옵션 힘·재료 3종·설계도(떠돌이 전설 설계도 묶음 15 → 16종, 묶음 확률 그대로) 임시(provisional), 고유 효과 [미정]. 다른 수치 그대로.
// 이전: BALANCE_VERSION = 247; // C.727 (GDD 6-17 v6.457, 사용자 2026-12-08 "최소한 2칸 넘어 갔을 때만 갈림길"): provisional.maze.forkFrom 1 → 3 (출발 0·1·2번째 칸 외길). 전투 수치 그대로.
// 이전: BALANCE_VERSION = 246; // C.718 (GDD 4·5-3 v6.448): 보급 먹이 말린 생선(driedfish, 상점 20 임시)·특식 오리히메 특제 요리(orihime, 특식 유형 값만 — 드롭·상점 없음) 신설. 전투 수치 그대로.
// 이전: BALANCE_VERSION = 245; // C.716 (GDD 6-16·7-16 v6.446, 마스터AW — provisional): 탑 층 = 곡선 R 에 가장 가까운 스테이지 R·A 그대로(adventure.content.tower aFrom·aTop 삭제) · tower.bossScaleByFloor 50: 0.52
// 이전: BALANCE_VERSION = 244; // C.715 (GDD 6-16·11-2·7-16·6-8 v6.445 레벨 디자인 v3 코딩 F, 마스터AW — 전부 provisional): adventure.content(탑 층 R·A · 요일던전 8단계 · 보스전/토벌전 쉬움·노멀·어려움 · 번호 쟁탈전 R200→575·A2.0 holderScale 0.55 · 그랜드 피셔 ×0.6) · tower 옛 ★ 구간 배율 삭제 → eliteScale 1.3 · bossScaleByFloor{20:0.7} · reward.accessoryFloors · specialDungeon.daily 8단계 표·levelScale · adventure.chapterBossScaleBy·eliteAttackByChapter·ladder(사다리 가드) · 8챕터 A 3.5~44(어려움 × 1.2) · difficulty.peak.elite.hp 1.1 → 1.0
// 이전: BALANCE_VERSION = 243; // C.714 (GDD 8-6·12-3 v6.444, 마스터AW 결정): trait4.fx goyang 해방 연장 libExtend 0.6초·12초 → timeRamp 2초마다 +1%·최대 8%(봇 +2.4 → +4.1, 일반 중앙값 +4.2) · 합체 뒤 붕옥 데미지 = 합체 직전 +150% 유지(수치 아님, 규칙)
// 이전: BALANCE_VERSION = 242; // C.712 (GDD 6-7·9-2 v6.442 챕터 적 풀·챕터 보스 어려움 첫 클리어 장신구, 마스터AW 2026-12-08 — provisional): adventure.chapterPools(4~8챕터 패턴 가중·강적 몸 배율·혈독허무 0.5(8)·먹이 1→1.3) · adventure.hardBossFirstGear(장신구·영웅·옵션 1줄) 신설
// 이전: BALANCE_VERSION = 241; // C.711 (GDD 4·5-3 v6.441): 보급 먹이 간편식(instant, 보급 유형 값 그대로) 신설 · 상점 먹이 = 보급 3종(건빵 20 · 식은 죽 12 · 간편식 20 임시). 전투 수치 그대로.
// 이전: BALANCE_VERSION = 240; // C.706 (GDD v6.434, 마스터AV 지시 — provisional): 방어 자세·반격(stance) 강적 8종 attackInAttacks 0.412 → 0.38(enemies.json) — 체인3 적 행동 지연 삭제(C.705) 뒤 그 적만 사람형 봇 승률 빈 슬롯 46% → 7% 로 떨어져 보정(→ 18%·skill 1개 15 → 19%·2개 27 → 41%)
// 이전: BALANCE_VERSION = 239; // C.705 (GDD 7-2 v6.433, 사용자 2026-12-08 "없애" — 마스터AV 결정 (A), 모두 provisional): 체인3 적 행동 지연(stagger) 삭제(combat.basicBlockChainBonus { stagger 1.5 } → null · 종족 설정 단계 기술 3단계 bonus 삭제) + 보정: combat.chainMultipliers 3단계 3.6 → 4.0(종족 설정 families tiers 3단계 multiplier 도) · abilities.element.earth.thornsReturnTier3 2.08 → 1.8 · 사냥터 canyon elementWeight 2 → 1.5 · 흙 3단계 시간당 클리어 가드만 ±10% → ±11%
// 이전: BALANCE_VERSION = 238; // C.702 (GDD 6-17 v6.430 모험 끝방 보스 회차·갈래마다 강적, 사용자 2026-12-08 — provisional): adventure.bossChanceByRun [0,0,.15,.3,.65,.8,.9,1](사용자 지정) 신설 · maze.eliteBranchMinLen 5 신설(3 → 미로 가드 2단계 패배 92% · 1단계 골드 1.88배 → 5) · maze.weights 강적 8 → 4·보물 4 → 2·전투 62 → 68 · maze.bossGoldScale 0.05 → 0.03 (조정 4회 — 1단계 분당 골드 1.88 → 1.78 → 1.76 → 통과) · 스테이지 kind 'elite'(◆ 2-4·3-5·4-4·8-6) → 'normal' · adventure.eliteStageExtra 삭제
// 이전: BALANCE_VERSION = 237; // C.701 (GDD 8-8 v6.429 히든 절제형, 사용자 2026-12-08 "흡수한 적보다 놔준 적이 2배 이상일 때 진화하게 해."): hidden.restraintReleaseRatio 2 신설(놓아준 수 ≥ 흡수 수 × 2, 흡수 0 이면 놓아준 1↑ — 옛 '놓아준 수 > 흡수 수') · 히든 통로 passage.restraintRatio 0.6 → 1.2(provisional, 조건의 약 60%)
// 이전: BALANCE_VERSION = 236; // C.697 (GDD 9-1 v6.425 전설 공통 효과 3줄, 사용자 2026-12-07 — provisional): gear.legendOpts 신설(3줄·세공 범위 0.6~1.4·색 구간 40/30/20/10%·줄 강화 +10·단계마다 ×1.05 곱·방어구 기준값 armorRef) · smith.reroll → convert·refine(재료 2·골드 300) · 줄 강화 = enhanceMats + 골드 240 × n · 장비 하나 강화 삭제
// 이전: BALANCE_VERSION = 235; // C.695 (GDD 6-8·6-9 v6.423 일반·어려움 모험, 사용자 2026-12-08 — provisional): adventure.diff(쉬움·노멀·어려움) 삭제 → hardStages 56줄(1-1 R97.5 → 8-12 R720, A × 1.2)·modes(일반 1/1/1/1 · 어려움 보상 1.5·드롭 1.5·배고픔 1.3·리스크 1.3)
// 이전: BALANCE_VERSION = 234; // C.685 코딩393 (GDD 5-1·5-3·5-5·5-8·8-1·8-6·9-2 v6.413 영옥 상점·초기화권, 사용자 2026-12-07 — provisional): provisional.jadeShop 신설(소모품 탭 영옥 값 — 노력치 −10 3·전체 15·특성 초기화권 10·요일 2·보스 4·토벌 6·수련권 3장 3) · evItems.resetAll·traitReset 신설 · wanderer.items w-trait-reset 1500 · tierTable 특성 초기화권 줄(티어 3·4 0.6·1.2, 입장권 줄에서 뺌) · smith.items ev-reset-all·trait-reset 레시피. 전투 수치 그대로
// 이전: BALANCE_VERSION = 233; // C.684 (GDD 5-5 v6.412 우라하라 정해진 품목, 사용자 2026-12-07 "우라하라 남은 랜덤 품목은 추천대로 해"): tierTable 의 w-gear-rare·w-gear-epic·w-rare-tile·w-pet-egg 묶음 → 정해진 품목 목록(묶음 % 그대로, 품목 수로 나눔). 값은 묶음 키 그대로
// 이전: BALANCE_VERSION = 232; // C.681 (GDD 5-5·9-2 v6.409 우라하라 개편, 사용자 2026-12-07 "니맘대로 정해" — provisional): wanderer.stockSize 4 → 7 · tierTable(티어별 품목 %) · tierWeightsByLevel(모험 ★ 1~5 → 티어 %) · items w-training-pair 삭제 → w-training-ticket 90·w-refine-5 300·w-refine-10 550·w-bp 500·w-bp-legend 1500 · blueprint(설계도 제작 재료 3·골드 500) 신설. 전투 수치 그대로
// 이전: BALANCE_VERSION = 231; // C.679 (GDD 8-1·11-4·12-3 v6.406, 사용자 2026-12-07 "환생 한5~6회까진 노력치 상한 올리고 … 붕옥데미지로 넣어 … 총 150%" — 환생 몫 provisional): rebirth.evCapPerRebirth 340·evCapRebirthMax 5 신설(4단계 노력치 총 상한 3200 → 환생 5회 4900), hogyoku.perStepBonus 0.001(강마다 전 능력치 +0.1%) 삭제 → damagePerStep 0.01(붕옥 데미지 = 기본 피해 기준 +1%/강 덧셈, 세 트랙 150강 +150% — 사용자 지정 "강화별 1%씩 … 총 150%"), 초월자 보유 보너스는 능력치 999 위로도
// 이전: BALANCE_VERSION = 230; // C.678 (GDD 6-8 v6.405 연속 난이도 R·A, 레벨 디자인 v3 코딩 A — provisional): adventure.stages 56줄(id·R·A·kind)·diff 쉬움 0.85/0.7·노멀 1/1·어려움 1.2/1.5·chapterBossScale 0.8·eliteStageExtra 2 신설 — 아직 아무 데서도 안 씀(★1~★5 는 stageEnemyScale 별칭, 전투 수치 그대로)
// 이전: BALANCE_VERSION = 229; // C.672 (GDD 7-3 v6.399 추가 데미지, 사용자 2026-12-07 "던파 보면 데미지 증가랑, 추가 데미지가 달라"): combat.extraDamage { basic 0 · block 0 } 신설 — 기본 0 이라 전투 수치 그대로(원천 없음, 테스트 입력만)
// 이전: BALANCE_VERSION = 228; // C.668 (GDD 7-5·9-2 v6.395, 사용자 2026-12-07 "혈독허랑 요일던전은 추천대로해"): 수치 표 그대로 — 속성 피해 칸 5종 → 8종(혈·독·허무, 기본 0 이라 장비 없는 전투는 그대로), 장신구 속성 피해 옵션 8종·올속성 8종, 각인석 '속성' 혈·독·허무 몸 = 자기 칸
// 이전: BALANCE_VERSION = 227; // C.664 (GDD 5절 v6.391 소모품 상점 '약' 탭 삭제, 사용자 2026-12-05 "회복물건 탭 자체를 뺴"): wanderer.items 에 w-med-cure 210·w-med-iv 105·w-med-energy 105·w-calm 80·w-wake 60·w-heal-patch 20·w-battle-potion 50·w-heal-salve 110 신설(옛 상점 값 그대로, 한 칸 1개). 전투 수치 그대로
// 이전: BALANCE_VERSION = 226; // C.663 (GDD 9-2·5-3·10-2 v6.390 대장장이, 사용자 2026-12-05 "대장장이는 해방하면 열리게 해." — provisional): smith 신설(craft 재료 5·골드 1000 · reroll 재료 2·골드 300 · enhanceMats 1·1·2·2·3·3·4·4·5·5 · items 초기화권 2종 · matDrop 강적 10%·보스 30% 재료 1~2개), gear.maxPlus 5 → 10, unlocks.smith 해방 클리어, specialDungeon gearMat.materials 2·3·5·7 → 4·6·9·12
// 이전: BALANCE_VERSION = 225; // C.663 (GDD 5절 v6.390 상점 개편 1차, 사용자 2026-12-05): provisional.gacha.traitDrawPrice 850 신설(가챠 상점 특성 뽑기) · wanderer.items 에 w-ev-reset-1 50·w-ev-reset-10 400·w-ticket-daily 100·w-ticket-boss 300·w-ticket-raid 500 신설(옛 소모품 상점 기타 탭 값 그대로 — 소모품 상점 판매 삭제). 전투 수치 그대로
// 이전: export const BALANCE_VERSION = 224; // C.661 (GDD 9-1 v6.388 각인석 6종, 사용자 2026-12-05 "무기 각인도 만들자. 일단 공속, 블속, 깡 힘, 깡 지능, 깡 속성, 내 블록 확률 증가 만들어." — provisional): weapon.engrave 표 교체(family·elite·critDamage·shield → aspd·bspd·atk·int·element·blockShare)
// 이전: BALANCE_VERSION = 223; // C.661 (GDD 9-4 v6.388 펫 고유 특성 정정, 사용자 2026-12-05 최종 — provisional): pets.unique 9종 다시(영혼 펫 모든 속성·솔리타 힘·챠피 지능·쿠카푸로 공속 = 14초마다 5초 · 요루이치 8초마다 블록 1개 · 까마귀 10초마다 방어막 · 미역대사 10초마다 따라 쓰기 +1(최대 5, ×30%) · 지옥나비 10초마다 체력 4% · 콘 모험 보상 +10%) · speed both/period · noValue · 옛 받는 피해·블록 속도·방어정신·힘지능·리스크·골드 효과 삭제
// 이전: BALANCE_VERSION = 222; // C.657 (GDD 9-1·9-2 v6.384 장비 개편 1차, 사용자 2026-12-05): provisional.gear lineFrac·kinds·critLine·special·activeShieldSeconds 삭제 → armorLines(방어구 5종 × 노말·레어·영웅)·accLines(장신구 옵션 1줄)·legendBase·legendRandom·dodgeCap 0.1 신설(장착 블록 몫은 C.653 의 equippedBlockShareBonus·basicShareFloor 를 같이 씀), enhanceCost 전설만(oldEnhanceCost = 옛 환급용), dropGrades 전설 칸 → 영웅, refLoadout 새 구성, specialDungeon gear kinds ['armor'], wanderer w-gear-legend 삭제
// 이전: BALANCE_VERSION = 221; // C.655 (GDD 7-2·8-7 v6.382 능력치 환산, 사용자 2026-12-05 "공속 고정이거나, 블록 써야 공격하는 애들 … 걔네 전용 계산식 만들어놔" — provisional): statConvert.blockSpeedShare 0.4 신설(일반 공격 없는 몸 = 효과 공속 이득 r → 블록 간격 ÷ (1 + 0.4 × (r − 1)), 블록 1.0초 끝). 적 수치 그대로
// 이전: BALANCE_VERSION = 220; // C.653 (GDD 7-6·9-1 v6.380 코등이 = 장착 블록 등장 확률, 사용자 2026-12-05 "장착한 블록 확률 증가 … 칼 강화 코등이도 효과 이거로 바꾸고" — provisional): weapon.critPerLevel 0.003 삭제 → blockSharePerLevel 0.01 · blockPool.basicShareFloor 0.05(기본 몫 하한) 신설
// 이전: BALANCE_VERSION = 219; // C.651 (GDD 5절 v6.378 소모품 보유 상한 삭제, 사용자 2026-12-05): provisional.inventory.consumableCap 9 삭제 — 소모품(약·정화제·각성제·전투 소모품·출정품·상인 소모품) 구매·획득·드롭이 상한 없이 쌓인다. 다른 수치 그대로
// 이전: BALANCE_VERSION = 218; // C.650 (GDD 9-4 v6.377 펫 개편, 사용자 2026-12-05 — 전부 provisional): pets.attack 3초·0.2 → 2초·0.4·minSeconds 1 · pets.upgrade(공격력·공격 속도·고유 수치·고유 속도, 골드) · pets.unique(펫 9종 고유 특성, 옛 effects 대체) · pets.common(공통 특성 3칸·+10·골드)
// 이전: BALANCE_VERSION = 217; // C.649 (GDD 9-1 v6.376 무기 부위 효과 교체, 사용자 2026-12-05 "무기 강화는 손잡이=공속, 블속, 코등이 물마크확, 칼날=물마뎀 강화로 ㄱㄱ" — provisional): weapon.statPerLevel 0.018·guardPerLevel 0.009 삭제, speedPerLevel 0.006(손잡이 공속·블속) · critPerLevel 0.0025 → 0.003(코등이로) · damagePerLevel 0.01(칼날 내 피해 %)
// 이전: BALANCE_VERSION = 216; // C.648 (GDD 5-3·5-5 v6.375 다시 뽑기권 삭제, 사용자 2026-12-05 "다시뽑기권 아예 없애."): shop.goldPrices reroll·shop.rerollMax·wanderer.items w-reroll-pair 삭제, shop.rerollRefundGold 120(옛 남은 장수 환급, 세이브 형식 111)
// 이전: BALANCE_VERSION = 215; // C.648 (GDD 8-6 v6.375 4단계 특성 풀, 사용자 2026-12-05 "특성은 구현 시키자 게임에 이제"): provisional.trait4 신설(히든 10%·히든 칸 15%·조건 문턱·특성 70여 개 효과 수치 — 최종본 trait-final-1204 + 봇 trait-sim-1204) · 3단계 뇌 연타 doubleHitChance 0.15 → 0.06 + doubleHitBasicPct 0.08. 허무형 소멸선·천평환 offenseMax = 고유 능력(innateTrait, 수치 그대로)
// 이전: BALANCE_VERSION = 214; // C.646 (GDD 7절 v6.373 속도 두 단계, 사용자 2026-12-05 "노력치로는 완전 다 찍어도 최고 속도 0.5초 … 0.3이 완전 한계. 블록 등장 속도도 그렇게"): combat.attackSecondsStatMin 0.5·spawnSecondsStatMin 1.7(provisional) 신설 — 몸 능력치 곡선을 먼저 그 초에서 자르고, 노력치 밖 몫(장비 능력치·특성·진화체 능력·해방·가속·옵션)을 곱한 뒤 attackSecondsMin 0.3·spawnSecondsMin 1.0 에서 자름(넘친 몫 버림). 적 수치 그대로
// 이전: BALANCE_VERSION = 213; // C.644 (GDD 6-17 v6.371 첫 갈림길 = 출발 뒤 1칸 이상, 사용자 2026-12-04 "무조건 1칸 걸은 후로 나오게 해"): provisional.maze.forkFrom 1 신설(출발 칸은 갈림길이 아니다 — 곁길 시작 칸에서 뺌 · 미로 검사). 같은 시드도 미로 모양이 바뀐다. 전투 수치 그대로
// 이전: BALANCE_VERSION = 212; // C.643 (GDD 8-7·7-8 v6.370 진화체 능력 3차 ③ 호로 8종·실패형 2종 + 센 몸 너프, provisional): evoUniques forms 에 호로 아르코이리스·아르바·아유노·칼마·카사도르·프레네시·판타노·센테야·실패형 둔도(사신)·아라포(호로) 수치 · combat.voidPowerFrenzyMax 4(폭주 중 공허 블록 위력 상한 — 히든 8 → 4) · 무랄라 endMult 4.5 → 2.4 · 정심 calmEvery 2 → 1·calmSeconds 12 → 8 · evoProfile 에스카라바호 timedHiMin 0.02 → 0.01(물리 중앙값 상승 — 기준만). 그 밖 수치 그대로
// 이전: BALANCE_VERSION = 211; // C.642 (GDD 6-8 v6.369 ★5 '다 키운 몸' 기준 = 노력치 실제 상한 3200 + 블록 강화 최대, 마스터AU — provisional): peakRefStat 164.9 → 554.6(evCaps 총 상한) · difficulty.peak 일반 체력 ×1.45 → ×1.05·공격 ×0.8 → ×0.2 · 강적 ×1.45 → ×1.1·×0.85 → ×0.2
// 이전: BALANCE_VERSION = 210; // C.641 (GDD 8-7 v6.368 진화체 능력 3차 ② 사신 8종, provisional): evoUniques forms 에 사신 운중뢰(t4:thunder:special)·칠보단혼사(t4:poison:special)·이소(h4:fusion:water+earth)·벽력화륜(h4:fusion:fire+thunder, 섞인 체인 −30%·블록 생성 −30%)·한매(h4:restraint)·환혼(h4:awakened)·정심(h4:stable, 명경 = 해방 고유 효과 값)·만화경(h4:complete) 수치. 그 밖 수치 그대로
// 이전: BALANCE_VERSION = 209; // C.640 (GDD 6-8 v6.367 일반 모험 맨 위 ★5 '다 키운 몸', 사용자 2026-12-03 "다키운거 기준으로도 이제 평소 전투만큼 걸리는 맵 구현해." — provisional): difficulty.peak 신설(일반·보스 체력 ×1.45·공격 ×0.8 · 강적 ×1.45·×0.85 · 가드 처치 초 비 0.75~1.25·승률 하한 90/60/50%) · hpCarry.enemyAttackMult ★5 1.65(옛 5단계 시절 값) → 1.55(★4 와 같음)
// 이전: BALANCE_VERSION = 208; // C.639 (GDD 7-12·25-9 v6.366 숫자 표시 꾸밈, 사용자 2026-12-03 "나머지 3개는 스킨 상점에 넣어. 영옥으로 살 수 있게"): 영옥 꾸밈 가격 cosmeticPrices.num 6 신설(가격 지정 없음 — fx·cut 과 같은 값, 임시)
// 이전: BALANCE_VERSION = 207; // C.638 (GDD 8-7 v6.365 진화체 능력 3차 ① 공통, 사용자 2026-12-03 — provisional): 불 공통 화상 스택 FIRE_BURN { burnAdd 1 · burnPct 0.02 · burnMax 10 · burnGrow 0 } 신설·SHARED_BURN 삭제 — 소로 foxBurn 1·foxBoost 2·burnPct 0.01·burnGrow 3(해방 0.015) · 루시에르나가 burnPerGlow 2(옛 3초) · 석양홍·브라사 burnPerChain 1 · 천일야장도 bladeBurn 1(만해 2)·bladePower 0.1 → 0.09, 옛 burn·burnSeconds·burnPct 버프 값 삭제
// 이전: BALANCE_VERSION = 206; // C.636 (GDD 7-4 v6.360 치명·회피 판정 = PRD — 평균 같음, provisional): PRD 분포로 3단계 흙 일반 시간당 클리어 −10.7% → 3단계만 되갚기 1.9 → 2.08(thornsReturnTier3)·문턱 1.5% → 1% · 진화체 모양 마르티요 노력치 이득 기준 10% → 9%
// 이전: BALANCE_VERSION = 205; // C.625 (GDD 8-5 v6.329 'AI 재량' 3차, 마스터AT 12-02 '측정 정의 = 실제로 그 진화체를 고른 사람이 하는 투자' — provisional): 진화체 모양 측정 — 노력치만 칸 블록 = 표준 빌드 2개(evoProfile.invest.evSkills) · 몰기 스탯 = 능력 데이터(공속 간격 능력만 공속) · 수치: 무랄라 방어막 기울기 6 → 3 · 니에블라 치명 5 → 3(해방 2 → 1.5) · 루시에르나가 불빛 3 → 2(다 키운 해방 0.96 → 0.7) · 소로 화상 18 → 10 · 브라사 열기 30 → 20
// 이전: BALANCE_VERSION = 204; // C.621 (GDD 8-5 v6.329 '진화체 밸런스 = AI 재량' 2차, provisional): '진화체 모양' 넓이 — 호로 무랄라 방어막 기울기 21.5 → 6 (+42% → +16%) · 사신 연우 3체인 ×4.4 → ×3.2·치명/치명 피해 기울기 반 (+24% → +19%)
// 이전: BALANCE_VERSION = 203; // C.618 (GDD 5-5 v6.333 우라하라 첫 방문 — provisional): provisional.wanderer.firstVisit { items: 작은 먹이 상자·깊은 정화제·큰 먹이 상자·영혼 정수, priceRate 0.5 } 신설. 다른 수치 그대로.
// 이전: BALANCE_VERSION = 202; // C.615 (GDD 8-7 v6.329 '진화체 밸런스 = AI 재량', 사용자 2026-12-02 — provisional): 흙 시간당 클리어 3칸 범위 안(토르투가 체인당 방어막 4.5% → 2.5%·3초·반사 45% → 81% · 태산압정 체인당 3% → 2.5%·상한 30% → 15% · 무랄라 방어막 3/6/10% → 2/4/7% · 3단계 되갚기 문턱 최대 체력 3.5% → 1.5%(thornsThresholdTier3)) · 사신 백련 전투 시작 블록 2개
// 이전: BALANCE_VERSION = 201; // C.613 (GDD 4·13절 v6.329 사용자 "그거 왜 빈사치료 보상으로 줌? 주지 마"): tutorialRecover.cureFood { snack: 5 } 삭제 — 빈사 치료 보상 = 치료제·회복 물건만(cureReward 그대로). 첫 끼니 뒤 일반 먹이 rewardEach 3 그대로
// 이전: BALANCE_VERSION = 200; // C.611 (GDD 6-17 v6.314 타일 소모품·특수 방 · 5-8 v6.317 튜토리얼 먹이 — provisional): maze.rooms 신설(특수 방 표 base · 가져간 타일 종류별 chance·grade) · maze.bossGoldScale 0.1 → 0.05(특수 방 보물·상인 몫이 늘어 분당 골드) · 튜토리얼 목표 '첫 튜토리얼 끝내기'·'첫 모험에서 돌아오기'·'첫 3체인' 보상 먹이 → 골드 51·34·34(data/tutorials/goals.json)
// 이전: BALANCE_VERSION = 199; // C.610 (GDD 7절 v6.320 정정 '바라처럼 준비 → 타격 → 돌아옴' · 시작 블록 띵·띵·띵, 사용자 2026-12-02 — provisional): combat.motion.windupStretchMax 2(짧은 블록 동작의 준비 동작 최대 늘임 — 남는 시간은 타격 자세 멈춤, 엔진 타격 = 늘인 준비 동작 끝) · combat.startBlockGapSeconds 0.25(화면만 — 시작 블록이 하나씩 보이는 간격). 봇 전투·밸런스 수치 그대로(balance:check 회귀 가드 통과)
// 이전: BALANCE_VERSION = 198; // C.609 (GDD 6-17 사각 미로 2단계 — 원정 연결·화면, 봇 측정 provisional): provisional.branchMap 삭제 → maze 로(picksMax 5·itemCharges 3·bossScale 0.6 그대로 · restHeal 0.35 → 0.5) · maze.size 9×6 → 16×10 · contentChance 0.3 → 0.35 · weights 전투 50→62·이벤트 18→12·강적 10→8·휴식 10→14·보물 12→4 · minPerPathFromCells 12 · bossGoldScale 0.1·bossFoodChance 0.3 신설(미로 목적지 보스 보상 — 판마다 늘 있음)
// 이전: BALANCE_VERSION = 197; // C.604 (GDD 6-17 v6.311~v6.313 사각 미로 1단계 — 생성 엔진, 마스터안 provisional): provisional.maze 신설(기본 9×6 · 내용 칸 30% · 확률 전투 50·이벤트 18·강적 10·휴식 10·보물 12 · 강적/휴식 4걸음부터 · 곁길 칸 수 × 0.12·최대 7칸 · 큰 길 쏠림 0.2 · 어느 길이든 강적·휴식 ≥ 1 · 재시도 300). 게임 수치 그대로(아직 모험에 안 붙음)
// 이전: BALANCE_VERSION = 196; // C.603 (GDD 7절 v6.295 전투 시작 블록 3개 · 블록 시간줄 · 연속 사용 줄, 사용자 2026-12-01 — provisional): combat.startBlocks 3 · combat.useQueue true 신설. 블록 몸동작 배율 하한 1배(v6.167) 폐기 — 수치 그대로, 전투 시간·승률은 dev-log C.595 전후 비교 · C.603 밸런스: combat.hpClassScale { normal 1.27, elite 1 } 신설(전투 시간 GDD 7-15) · 물·불·뇌 속성 특성 +25%(물 치명 0.08 → 0.1 · 불 작열 0.08 → 0.1 · 뇌 연타 0.12 → 0.15) · 흙 되갚기 1.2 → 1.9·문턱 0.08 → 0.035 · risk.perVoidBlock 4.5 → 4.0 · evoProfile.guardByKey 신설(dev-log C.603 전후 표)
// 이전: BALANCE_VERSION = 195; // C.597 (GDD 6-17 갈래 지도 3단계 — 화면 연결 + 봇 측정, provisional): provisional.branchMap.bossScale 0.6(지도 보스 = 장 보스 체력·공격 ×0.6 — 그대로면 권장 ★ 갓 닿은 몸 보스 승률 0%) · restHeal 0.35(휴식 칸 체력 추가 회복 — 바퀴 사이 둥지 몫). 바퀴 원정 수치 그대로
// 이전: BALANCE_VERSION = 194; // C.595 (GDD 9-1 v6.297 무기 부위 4개 — provisional): provisional.unlocks.weapon { tierIndex: 3 }(GDD 9-1 v6.298 무기 탭 해금 4단계) · provisional.weapon critPerLevel 0.0025(손잡이)·guardPerLevel 0.009(코등이 방어·정신력 각각) 신설 · refLevel 6 → 3(참고 줄 = 네 부위 +3) · 강화 비용식·각인 칸 단계는 부위마다 그대로
// 이전: BALANCE_VERSION = 193; // C.593 (GDD 6-17 갈래 지도 2단계 — 모험 연결, 마스터 추천안 provisional): provisional.branchMap.stepsPerNode 3(칸 하나 = 걸음 3) · picksMax 5(출발 전 타일) · itemCharges 3(소모품 한 판 3번, 휴식 칸 +1). 지금 게임 모험은 그대로(화면 연결 전)
// 이전: BALANCE_VERSION = 192; // C.592 (GDD 6-17 v6.294 갈래 지도 1단계 — 생성 엔진, 마스터 추천안 provisional): provisional.branchMap 신설(10층·7줄·길 6·층당 2~4·확률 전투 45·이벤트 22·강적 12·휴식 12·보물 9·강적/휴식 4층부터·고정 층 1 전투·5 보물·마지막 휴식·길마다 전투 2~7·시드 재시도 500). 게임 수치 그대로(아직 모험에 안 붙음)
// 이전: BALANCE_VERSION = 191; // C.591 (GDD 5-3 v6.293 상점 먹이 = 눅눅한 건빵만, 사용자 2026-12-01): shop.goldPrices 에서 food-scrap 12·food-basic 35·food-hearty 60 삭제(건빵 20 그대로) · sell.prices 에 식은 죽 6·주먹밥 17·군고구마 30(옛 산 값 절반, 팔기 값 그대로) · 가드 basicFoodPerRunGuard [2, 5] → snackFoodPerRunGuard [3.5, 8.75](같은 골드 구간을 건빵 수로)
// 이전: BALANCE_VERSION = 190; // C.590 (GDD 8-7 v6.284·v6.285 흙 = 느리지만 안 지는 — 사용자 2026-12-01 "평균 1분이면, 한 1분 10초정도여야지 …" · "좀 못깨도 더 빨리깨는 다른속성할 지, 좀 오래걸려도 클리어는 더 잘되는 흙을 할 지 선택이 되게", provisional): 처치 시간 같은 타입 물·불·뇌 대비 +0~15%(평균·p90) · 시간당 클리어 ±10% — 되갚기 0.85 → 1.2·문턱 20% → 8% · 반석 perShield 0.021 → 0.006(기울기 6 → 16)·perSpawn 0.04 → 0.03 · 에스카라바호 basicBonus 0.2 → 0.06(기울기 4.5 → 15) · 무랄라 endMult 6 → 4.5 · 태산압정 extra 0.3 → 0.2·체인당 방어막 4% → 3% · 토르투가 reflect 0.6 → 0.45·체인당 방어막 7% → 4.5%(해방 기울기 → 9.9/3−1) · 지각 파열 경직 0.4 → 0.2초·배율 물리 반석 ×0.1·에스카라바호 ×0.3·혼합 ×1(특수 ×2 그대로)
// 이전: BALANCE_VERSION = 189; // C.589 (GDD 6-16 v6.289 — provisional): specialDungeon.daily.gearMat.materials 신설(장비 재료 던전 = 제련석 + 재료 22종 무작위 2·3·5·7개)
// 이전: BALANCE_VERSION = 188; // C.584 (GDD 8-7 v6.273 흙 속성 강화, 사용자 2026-11-30 "흙이 좀 간지가 안나잖아 보호막도 좀 짜치고. 그만큼 좀만 더쎄게 해봐" — provisional): 흙 진화체 '쌓은 걸 공격으로' 상향 — 3단계 되갚기 thornsReturn 0.6 → 0.85 · 사신 반석 perShield 0.015 → 0.021·storedMult 1 → 1.4 · 호로 에스카라바호 basicBonus 0.15 → 0.2(bonusGrow 6.5 → 4.5 다 키운 값 그대로)·레스렉시온 갑각 반격 ×1 → ×1.4(breakMult) · 사신 태산압정 extra 0.2 → 0.3·만해 0.3 → 0.45 · 호로 토르투가 reflect 0.4 → 0.6·레스렉시온 2 → 3 · 사신 만리장 hardBonus 0.4 → 0.6·만해 0.7 → 1.05 · 호로 무랄라 endMult 4 → 6·레스렉시온 6 → 9 + 흙 공통 지각 파열 EARTH_QUAKE { quakeMult 2 · quakeStun 0.4 }
// 이전: BALANCE_VERSION = 187; // C.583 (GDD 9-1 v6.269 고유 무기 — provisional): provisional.weapon 신설(강화 0~10·제련석·각인 칸 3·각인석 값·드롭) · specialDungeon.daily.gear.kinds 에서 무기 뺌 · boss.refineEach(제련석) · wanderer 각인석 값
// 이전: BALANCE_VERSION = 186; // C.582 후속 (GDD 8-1 v6.272, 사용자 2026-11-30 "그랜드피셔는 그렇게 해" — provisional): foeLeaning.bossRush 에서 그랜드 피셔(장기전 체력 ×1.2·공격 ×1.6) 삭제 — 보스전 입문 보스는 숨은 피해 성향 없음(옛 승률대로)
// 이전: BALANCE_VERSION = 185; // C.582 (GDD 8-1 v6.266 노력치 초기화권·노력치 책, 사용자 2026-11-30 — 전부 provisional): provisional.evItems 신설(초기화권 −1 50골드·−10 400골드 · 책 한 권 +10 · 보스전 승리 책 12%·토벌전 승리 책 20%) + wanderer.items 'w-ev-book'(영웅, 1200골드 — 무작위 책 1권). 전투 수치 그대로
// 이전: BALANCE_VERSION = 184; // C.576 (GDD 8-1 v6.265·v6.266 숨은 피해 성향, 사용자 2026-11-30 — provisional): provisional.foeLeaning 신설(보스전 6명·토벌전 끝 보스·탑 보스 층 성향과 공격·체력 배율, investShare 0.2) + foeLeaning.wall 유하바하 체력 ×60·공격 ×20(GDD 6-16 v6.268 지금 스펙으로 못 잡는 보스 — 최고 스펙 봇 0%)
// 이전: BALANCE_VERSION = 183; // C.575 (GDD 8-1·11·7 v6.263 노력치 총력, 사용자 2026-11-30 "올맥스 말고 노력치 총력에 맞춰서 … 최대 한 5800정도" — provisional): stats.evCapTotal 4단계 472 → 3200(v6.266, 사용자 "3200으로 낮추고" — 처음 안 5800) · evCapPerStatFullFromTier 3(4단계 능력치 하나 = statMax − 종족값) · 4단계 흡수·수련 노력치 배율 = (총 상한 − 324) ÷ (400 × ★4 평균 5.0) 계산(3200 → ×1.438, '둘 다' 400번) · evoInvest.effortCapTotal 472(4단계 진화체 능력 effort 분모는 옛 상한 그대로)
// 이전: BALANCE_VERSION = 182; // C.571 (GDD 8-8 v6.259, 사용자 2026-11-30 "그럼 취소 2번으로 해." — provisional): 허무형 hidden.void.cancels 3 → 2
// 이전: BALANCE_VERSION = 181; // C.569 (GDD 9-4 v6.256 모델 없는 펫 삭제, 사용자 2026-11-28): provisional.pets.effects 의 belly(허기 −15%)·guard(시작 보호막 4%) 삭제 — 그 펫(pet-belly·pet-guard)과 같이
// 이전: BALANCE_VERSION = 180; // C.568 (GDD 8-5 v6.254 진화 연출 = 묻지 않고 바로 진화 + 3번 터치 취소, 사용자 2026-11-28 — provisional): provisional.evolution.cancel { taps 3 · tapGapMs 600 · forceAfterRuns 7 } 신설, 허무형 hidden.void.deferrals → cancels(진화 취소 3회↑, 임시)
// 이전: BALANCE_VERSION = 179; // C.566 (GDD 6-16 v6.246 토벌전, 사용자 2026-11-27 — provisional): provisional.specialDungeon.raid { rewardMult 1.5 · gearGrades 'boss' } 신설. 작전 길·끝 보스 = src/data/raids/raids.json
// 이전: BALANCE_VERSION = 178; // C.565 (GDD 6-16 v6.246 보스전 = 블리치 캐릭터 6명, 사용자 2026-11-27 — provisional): provisional.specialDungeon.boss.ownerBoss·ownerScale 삭제(탑의 주인 다시 싸우기·스토리 보스는 보스전 목록에서 빠짐). 새 보스 6명 수치 = src/data/bossRush/bossRush.json(권장 ★ 1·2·3·4·4·4, 유하바하 scale 1.3). 보상 표 그대로
// 이전: BALANCE_VERSION = 177; // C.564 (GDD 6-16 v6.246·v6.248 요일던전·입장권, 사용자 2026-11-27 — 전부 provisional): provisional.specialDungeon.weekly(주 3회)·boss.entries(주 1회) → tickets(입장권 3종 요일 2장/매일 · 보스 3장/주 · 토벌 2장/주 채움, 상점 100·300·500골드, GDD 6-16 v6.248) + daily(요일표 days — 일요일 전부, 월~토 3개씩 · 골드 던전 150 × ★ · 장비 던전 강적 등급표 무기·방어구·신발 1개 · 장신구 던전 강적 등급표 1개 · 장비 재료 던전 재료 2·3·5·7개). 재료·골드 수치(3·5·8·12 + 30 × ★) 그대로
// 이전: BALANCE_VERSION = 176; // C.562 (GDD 13절 v6.243 튜토리얼 블록 = 호로 탄 / 사신 참, 사용자 2026-11-27 "사신은 참으로 해"): provisional.tutorialScript.blockFamily 삭제 → 종족 설정 tutorial.blockFamily. 수치 그대로
// 이전: BALANCE_VERSION = 175; // C.559 (GDD 13절 v6.240 튜토리얼 각본 전투의 블록 = 탄 계열, 사용자 2026-11-27): provisional.tutorialScript.blockFamily 'family-c' 신설(호로 탄·사신 귀). 수치 그대로
// 이전: BALANCE_VERSION = 174; // C.558 (GDD 5-5 v6.239 우라하라 마주침 연출, 사용자 2026-11-27 "우라하라 알림창 없애고 …"): 마주침 확인 창 폐기 → provisional.wanderer.confirmSeconds 5 삭제. 다른 수치 그대로
// 이전: BALANCE_VERSION = 173; // C.555 (GDD 4-5 v6.232 모험 먹이 = 확률로 바퀴당 평균 약 0.5개, 사용자 2026-11-27 정정 — provisional): C.550 expedition.foodPerLap 0.5(바퀴당 1개 상한) 삭제 → expedition.foodRate 0.15(출처별 먹이 확률 전체 배율 — 일반 적·강적 확정+30%·보물 먹이 몫·휴식 간식). 보스 확정 먹이 밖. 전투 수치 그대로
// 이전: BALANCE_VERSION = 172; // C.552 (GDD 7절 v6.226 블록 모션 길이 = 진화 단계별, 사용자 2026-11-27 — provisional): combat.motion.blockLength default [0.8, 1.0, 1.2](체인별) → [1.2](체인 무관, 1·2단계) · byTier {'2': [1.0], '3': [0.9]} · ascended [0.8](아란칼화/만해 구상화 뒤) 신설. 그 밖 수치 그대로
// 이전: BALANCE_VERSION = 171; // C.550 (GDD 4-5 v6.225 모험 먹이 = 바퀴당 0~1개, 사용자 2026-11-27 — provisional): provisional.expedition.foodPerLap 0.5 신설 — 한 바퀴의 모험 출처(전투·보물·휴식 타일·보스) 먹이 최대 1개, 바퀴 굴림 1회(원정 시드·바퀴) < 0.5 × 배율. food.normalDropChance·eliteExtraChance 는 원정에서 안 씀(사냥터 표 검사용으로 남김). 전투 수치 그대로
// 이전: BALANCE_VERSION = 170; // C.549 (GDD 5-5 v6.224 우라하라 = 모험 중 마주침, 사용자 2026-11-27 — provisional): provisional.wanderer.perLap 0.001 삭제 → meetChance 0.01(칸마다)·meetChanceFromLap3 0.03·meetFromLap 3·stayMinutes 15·confirmSeconds 5. 전투 수치 그대로
// 이전: BALANCE_VERSION = 169; // C.536 (GDD 8-7 v6.196 소로 여우불 재설계, 사용자 2026-11-24 — provisional): evoUniques t4:fire:physical hollow — 화상 문턱(여우불 5개 이상) 폐기 → 여우불 1개 이상 + 불 블록 = 화상(여우불 개수 × burn 0.03 → 0.005, 노력치 기울기 burnGrow 48 → 18), 5개 이상 + 이미 화상 = 센 화상 burnBoost(= burn × 2) 신설, 레스렉시온 burn 0.12 → 0.0075·burnBoost 0.015(옛 해방 burnGrow 덮어쓰기 삭제 — 평소 기울기 그대로, 다 키운 해방 = 다 키운 평소 ×1.5 C.527 원칙)
// 이전: BALANCE_VERSION = 168; // C.533 (GDD 8-2 v6.161 혈·독 블록 = 계열 없는 1종 — 수치 표는 그대로, 특성 데이터만): 혈·독 조·탄·교(계열 단계 기술) → 혈 블록·독 블록 1종(같은 블록끼리 체인, 단계 배율 = 공용 체인 배율, 위력 4.2회분 그대로)
// 이전: BALANCE_VERSION = 167; // C.532 (GDD 8-5 v6.164·v6.165 혈·독 일반 진화 조건, 사용자 2026-11-23 — provisional): evolution.specialPaths 신설(혈 = 그 단계 혈 블록 10개 흡수 + 빈사로 귀환 1회 / 독 = 그 단계 독 블록 10개 흡수 + 독 지속 피해로 적 처치 3회). 옛 '혈·독 장착 최다(동률 포함)면 혈·독 진화체' 규칙은 없어짐 — 조건을 못 채우면 3단계 속성을 잇는다
// 이전: BALANCE_VERSION = 166; // C.531 (GDD 8-8 v6.160~v6.166 허무 재설계, 사용자 2026-11-24 "재설계는 지금 해." — 전부 provisional): combat.foeHpBands 신설(허무 블록 적 체력 구간 배율 100~80% ×0.6 · 80~60 ×0.75 · 60~40 ×0.9 · 40~20 ×1.2 · 20~0 ×1.6) · foeExecute 신설(허무 적 처형: 내 체력 일반 3%·강적 5%·보스 7% 이하, 6초마다, 원 1.2초·판정 ±0.15초, 막으면 그 적 일반 공격 30% 피해(체력 1 하한)·적 1초 스턴·스턴 중 받는 피해 ×1.2) · specialEnemies.base 0.1 신설(★1~2 일반 칸 0 → 0.1) · evolution.hidden voidMaxDeferrals 삭제 → void { element kyo · absorbs 10 · deferrals 3 } · evoUniques h4:void hollow silenceSeconds 8·silenceLine 0.03(적막 블록). 적 체력·공격 수치 그대로.
// 이전: BALANCE_VERSION = 165; // C.530 (GDD 8-7 v6.186 '공속 진화체 = 일반 공격 간격 0.6초가 다 키움', 마스터AS — 전부 provisional): evoInvest.intervalFull 0.6 신설(능력 데이터 effortBasis 'attackInterval' 몸의 effort = 몸 기본 공속 간격 → 0.6초 비율) · evoUniques 노력치 기울기 — 사신 노도 perStackGrow 4 → 3.2·hitsGrow 2.5 → 2 · 사신 백련 perBlockGrow 2.5 → 4 · 호로 마르티요 perStackGrow 80 → 88 · 호로 에스카라바호 bonusGrow 9 → 6.5 · 호로 콜리브리 perStackGrow 28 → 36 (소로 burnGrow 48 그대로)
// 이전: BALANCE_VERSION = 164; // C.529 (GDD 7-4 v6.182 사용자 '치확 상한 70%, 특정 진화체·특성만 돌파'): combat.critChanceMax·blockCritChanceMax 0.5 → 0.7 · evoAbilityCaps.critMax(능력 치명 + ≤ 100%p 를 상한 위에) 삭제 → critBreakMax 1(uniques.json ability.critBreak 표시 능력만 — 물 속성 6종 라나·니에블라·바라쿠다/노도·연우·백랑파, GDD 7-4 v6.183. 조건부 돌파 틀만, 폭주형·사냥꾼 조건 [미정]) · 탈착·초월 특성 블록 치명은 상한을 올리지 않음.
// 이전: export const BALANCE_VERSION = 163; // C.528 (GDD 8-7 v6.181 '측정 노력치 칸 = 요구 스탯 몰기', 마스터AS — 전부 provisional): evoUniques 노력치 기울기 — 사신 노도 perStackGrow 2.5 → 4·hitsGrow 1.5 → 2.5 · 호로 소로 burnGrow 20 → 48(해방 1.26 → 2.2 = 다 키운 평소 ×1.5, 여우불 2.5초·5개 그대로) · 호로 에스카라바호 bonusGrow 5.5 → 9 · 호로 무랄라 shieldGrow 6 → 14. 측정(evoProfile.ts)만 바뀐 것 = 노력치 칸 investFocus.
// 이전: BALANCE_VERSION = 162; // C.527 (마스터AS 11-23, provisional): provisional.evoAbilityCaps 신설(진화체 능력 간격 하한 ×0.4·치명 +100%p 상한) · evoUniques 해방 값 기울기(release 에 grow 키 — 다 키운 해방 ≤ 다 키운 평소 ×2: 노도·소로·에스칼레라·니에블라·루시에르나가·석양홍·바라쿠다·토르투가·게파르도·비전) · 콜리브리 maxCut 0.8 → 0.6(하한과 맞춤).
// 이전: BALANCE_VERSION = 161; // C.525 (GDD 8-7 v6.178 '시간 제한 능력 = 노력 곡선·고점 높게' · '블록 기본 피해 유지', 마스터AS — 전부 provisional): 측정 무투자·노력치만 칸에 속성 공격 블록 1개(evoProfile.invest.baseSkills) · guard.effort.timedHiMin · evoUniques 시간 제한 15칸 노력치 비례(grow per effort)·그 밖 미달 칸 수치(표 dev-log C.525)
// 이전: BALANCE_VERSION = 160; // C.524 (GDD 8-7 1차 배정 마스터AS 11-23 '알아서 해라 ㅇㅇ', 전부 provisional): provisional.evoInvest 신설(모양 손잡이 출처 effort·blockLv) · evoUniques 진화체 능력 수치(투자 비례 grow·강적/선공 조건 — 표 dev-log C.524) · 추파카브라 혈 블록 사용 문턱 useMin 0.3(최대 체력 30%, 마스터 확정).
// 이전: BALANCE_VERSION = 159; // C.523 (GDD 8-7 v6.171 '진화체 밸런스 표기 = 성장 곡선 × 전투 성향', 마스터AR provisional): provisional.evoProfile 신설 — 진화체 모양 측정 틀(투자 4칸 · 판 수 · 곡선 원형 · 성향 문턱 · 가치 총량 가중 · 목표 비교 가드). 게임 수치 그대로(측정 도구만).
// 이전: BALANCE_VERSION = 158; // C.521 (마스터AR 11-23, evo-impl-1121 29행 해석): 호로 추파카브라 고유 능력 출현 제외(uniques.json spawnExclude blood)를 없앰 — '더 생기지 않음' = 고정 저장 블록만, 혈 블록은 평소대로. 수치 그대로(저장 100%·×1.0 사용자 확정, storeMax·keep 시도 3회는 결과 못 맞춰 그대로).
// 이전: BALANCE_VERSION = 157; // C.520 (사용자 2026-11-23 "진화체는 지금 구현한 애들 밸런스 맞춰놓고, 다음 짤 애들은 이 밸런스에 맞춰서 진행하자", 마스터AR provisional 기준): provisional.evoUniques 사신 백련 every 4 → 2 · perBlock 0.03 → 0.06 · 만해 every 2 → 1 (고유 능력 기여가 4단계 중앙값보다 47%p 낮고 강적 승률 64% — 중앙값 ±10%p·±15%p 안으로). 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 156; // C.518 (사용자 2026-11-22 "전투소모품은 2단겨 ㄱㄱ", GDD v6.158 10-2): provisional.unlocks.battleItem tierIndex 2 → 1(전투 소모품 칸 해금 3단계 → 2단계). 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 155; // C.517 (마스터 11-21 evo-impl-1121 수정, provisional): 호로 브라사 화상 = 공용 화상 값(SHARED_BURN 8초·받는 피해 +8%, 석양홍과 같은 값 — 옛 소로 값 6초·+10%). 토르멘타(사용자 11-21) 보통 필드 = 2→3체인 5초(1개, 시간만 새로) · 강화 = 2체인 2번 연달아 5초(streak 2, stormAt 삭제) · 레스렉시온 보통·강화 7초(옛 2초·3초 / 3초·5초). 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 154; // C.515 (GDD 8-7 2차 호로 9종, 사용자 2026-11-21 "일단 추가고 정해놓은거 구현 ㄱㄱ", docs/drafts/evo-impl-1121.md 2절 — 마스터 추천안 provisional): provisional.evoUniques 에 4단계 특성 6개(critDmg10·blockPower8·spawnCut6·aspd6·drain3·poisonDot12) + 호로 바라쿠다·브라사·무랄라·토르투가·토르멘타·게파르도·추파카브라·비보라 수치(표 그대로, 브라사 화상은 소로 값 빌림). 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 153; // C.514 (GDD 8-7 2차, docs/drafts/evo-impl-1121.md 1절 — 마스터 추천안 provisional): provisional.evoUniques 에 사신 현음(체인 상한 4·4체인 ×1.4·블록 1, 만해 5·×1.8·블록 2)·석양홍(석양 ×2.0 충전 1, 만해 ×2.5 최대 3, 화상 8초 +8%)·만리장(굳음 2초·+40%·방어막 12%, 만해 1초·+70%·18%) 수치 + 특성 blockPower6 0.06·fireDmg8 0.08·earthDmg8 0.08. 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 152; // C.513 (사용자 2026-11-20 "폭주블록은 광기에 나오는거고, 컨디션은 다른거잖아", GDD v6.151): provisional.expedition.conditionRiskBonusMax 0.15(컨디션 0 이면 폭주 블록 +15%p) 삭제 → riskGaugeVoidBonusMax 0.15(리스크 게이지 비율 × 15%p, 가득이면 +15%p). 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 151; // C.510 (사용자 2026-11-20 "특식은 상점에서 안팔고 드랍으로", GDD 4-5 v6.147): shop.goldPrices 에서 food-tonic(100)·food-feast(140) 삭제(특식은 상점에서 안 판다 — 드롭 표는 이미 특식 6종 전부 포함), 팔기 값은 그대로 두려고 sell.prices 에 food-tonic 50·food-feast 70(옛 산 값 절반) 추가. 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 150; // C.507 (사용자 2026-11-19 "2.5초에 5스텍 ㄱㄱ"): 호로 소로 여우불 지속 2초 → 2.5초(필요 5개 그대로). 그 밖 수치 그대로.
// 이전: BALANCE_VERSION = 149; // C.506 (GDD 8-7 1차, docs/drafts/evo-impl-1119.md 1절 — 마스터 추천안 provisional): provisional.evoUniques.forms 에 사신 13종(봉수대·반석·주홍장·섬뢰각·천평환·연우·백랑파·천일야장도·태산압정·비전·흑귀·추성·공화) 수치 추가. 그 밖 진화체·적 수치 그대로.
// 이전: BALANCE_VERSION = 148; // C.503 (GDD v6.137 8-7 1차 호로 10종, docs/drafts/evo-impl-1119.md 2·3절 — 마스터 추천안 provisional): provisional.evoUniques.forms 에 호로 마르티요·라나·소로·에스카라바호·콜리브리·에스칼레라·니에블라·루시에르나가·나다 수치(표 그대로). 그 밖 진화체·적 수치 그대로.
// 이전: BALANCE_VERSION = 147; // C.499 (GDD v6.132 8-7 1차, docs/drafts/evo-impl-1119.md — 마스터 추천안 provisional): provisional.evoUniques 신설 — 4단계 한 줄 특성(aspd10 0.1·crit6 0.06·blockCrit6 0.06·chain3Power 0.1·offenseMax·obliteration 8%·×1.5 / 그 밖 5%·×1.3) + 견본 사신 백련(평타 4대 → 블록 1, 블록당 +3%, 만해 2대)·노도(수 블록 5초 치명 +4%p ×5, 평타 6회 → 노도 연격 평타 3회 +30%, 만해 8초·+6%p·치명 피해 +5%). 그 밖 진화체·적 수치 그대로.
// 이전: BALANCE_VERSION 146; // C.497 (GDD v6.129 8-8 허무형 조건 교체, 사용자 2026-11-18 "미루기 1번도 안한 상태로, 빈사상태로 진화로 ㄱㄱ"): evolution.hidden voidShare·voidRebirths 삭제 → voidMaxDeferrals 0(+ 진화 순간 빈사). 전투·적 수치 그대로.
// 이전: BALANCE_VERSION = 145; // C.489 (GDD v6.121 12-4, 사용자 2026-11-18 "붕옥 존나 안나옴, 경화수월 안나옴" — 마스터 추천안 provisional): 아이젠 voidSlot 에 고정 기본 몫 base 신설 — hogyoku base 0.15 · kyoka base 0.12 (확률 = base + 폭주 블록 공식 × voidScale). 적 수치 그대로.
// 이전: BALANCE_VERSION 144; // C.476 (GDD v6.106 7절·12-4, 사용자 2026-11-17 "ㅇㅇ 해" — 마스터 추천안 provisional): 블록 모션 기준 길이 combat.motion.blockLength { default [0.8, 1.0, 1.2]초(1/2/3체인), byTier {} } 신설 — 모든 몸의 블록 몸동작을 이 길이로(타격 시각 같은 배율), 아이젠 fragor.weight 0.35 → 0.6 · kyoka.counter.windowSeconds 0.5 → 0.8. 적 수치 그대로.
// 이전: BALANCE_VERSION 143; // C.460 (GDD v6.088 12-4, 사용자 2026-11-15 '일단 구현'): 이치고 천년혈전 transcendentKits.ichigo.modes.tybw 신설(전부 provisional) — 자세 대기 1초·스택 5초·상한 30·만해 20, 소도 1스택 공속 +1%·대도 1스택 평타 +1%, 분신 3체인당 1명 최대 2, 대도 1초·천쇄 0.8초 고정, 유지 1초 +2% 최대 30%, 발도 최대 ×2.5·0.9초·0.3초당 스택 3, 무너짐 3초 +30%, 패링 0.35초·스택 5·×2 방무 50%·적 1초, 천쇄 ×2.5·불 5개·1개당 스택 1·+20%·+0.3초·피격 +15%, 블록 소도 ×1.2/2.0/3.2·대도 0. 기존 수치 그대로.
// 이전: BALANCE_VERSION 142; // C.454 (GDD v6.069 12-4, 사용자 2026-11-14 설계·수치 마스터 추천안 provisional): 이치고 기본 모드 transcendentKits.ichigo 신설(GDD v6.070~v6.074 수치) — riskDrain(각호고 월아천충 평타마다 −5·1초마다 −4, 무월수련 평타 +2·블록 +4·100·주는 피해 ×1.5, 최후의 월아천충 10스택·×30·남은 블록당 ×4, 평타 5대마다 블록 +1), getsuga(충전 평타 ×2.0, 1·2·3체인 호로화 −5/8/10·만해 게이지 +6/9/11).
// 이전: BALANCE_VERSION 141; // C.452 (GDD v6.066 12-4, 사용자 2026-11-14): 아이젠 hogyoku.voidSlot.voidScale 0.5 → 1(order 0), kyoka weight 0.1 삭제 → voidSlot { voidScale 1, order 1 }(허 공식으로 따로 굴림), evadeBuff { seconds 3 · critChance 0.2 · critDamage 0.3 provisional } 신설. 그 전 140 — C.448 (GDD v6.062 7절, 사용자): combat.motion 신설 — fastMax 1.5 · basic 0.6/0.3초 · block 1.4/0.8초(화면 없을 때 기본값). 블록 모션 중 평타 타이머 멈춤(처치 시간 늘어남, 재조정 안 함). 그 전 139 — C.447 (GDD v6.061 8절, 사용자 '옵션 = 간격 −n초'): abilities.aspd { attackSpeed 1.18 } → { attackSecondsCut 0.15 }, bspd { blockSpawn 1.2 } → { spawnSecondsCut 0.54 } (흡수 패시브 속도 값은 traits.json secondsCut).
// 이전: BALANCE_VERSION 138; // C.446 (GDD v6.055·v6.057 7·8절, provisional): 능력치 7종 — 속도 → 공격속도(aspd)·블록속도(bspd). tierTotals ×7/6(기준 능력치 그대로 50·62.5·78.3·97.5), 진화체 종족값 bspd = 단계 기준(성향 없음), 속도 곡선(사용자) = 기본 간격 × (50 ÷ 능력치)^combat.speedExponent 0.35 ÷ 배율 → 0.01초 반올림 → 상한 combat.attackSecondsMin 0.3·spawnSecondsMin 1.0, 고유 특성 int → 블록 피해 ×1.12·bspd → 블록 생성 ×1.2, 성향 bspd = int 와 같은 몫, 장비 신발 풀 aspd·bspd, 적 ev 특수 → bspd·혼합 반씩.
// 이전: BALANCE_VERSION 137; // C.446 (GDD v6.057 12-4): 아이젠 프라고르 fragor.riskCost 5 → 3(1블록마다 감응도 −3, 3체인 −9 — 사용자). 이전 136: // C.444 (GDD v6.054 12-4): 아이젠 붕옥 감응도 = 트랙 리스크 게이지 그 자체 — transcendentKits.aizen.riskRelease.start(전투 전용 시작 20) 삭제, floor 20 은 원정·둥지에도. 이전 135: // C.443 (GDD v6.052 12-4): 아이젠 붕옥 감응도·붕옥 융합 — transcendentKits.aizen.riskRelease(start 20·floor 20·minRisk 30, 옛 minRisk 50·costPerUse 8 삭제), fragor.riskCost 5(1블록마다), 붕옥 블록 hogyoku(허 공식 ×0.5·감응도 +10·power 1) 신설. 이전 134: // C.442 (GDD v6.051 12-4): 아이젠 붕옥 해방 = 호로화 소모형 모드 transcendentKits.aizen.riskRelease(minRisk 50·costPerUse 8) 신설, 경화수월 반격 즉시 재생성 삭제. 133: C.441 (GDD v6.049 12-4): 초월자 전용 블록 provisional.transcendentKits(아이젠 경화수월·귀도·프라고르·회피 10%·되살아나기 30%)·transcendentGrowth(초월 조각 일반 1·강적 3·보스 8, 강화 10강·강마다 +8%·n강 10×n) 신설 — 캐릭터 전투 수치 그대로. 132: C.427 (GDD v6.017·v6.026 6-16): 특수던전 주간던전·보스전 provisional.specialDungeon(주 3회·주 1회·재료·골드) 신설. 131: C.426 (GDD v6.016·v6.017): 붕옥 강당 비용 n강 = n개(trackIds·costPerLevel 1 — 옛 trackCost 2/4·3/1·1/1 삭제)·합체 뒤 afterFusionLevel 30·드롭 normalChance 1·eliteCount 3·bossCount 8·비율 1:1:1·상인 묶음 20개 150골드. 130: C.425 (GDD v6.015 12-3): 붕옥 재료 = 사냥 드롭 hogyokuDrops(일반 0.3·강적 2·보스 5·비율 4:1.5:1)·우라하라 w-hg-* — 옛 soulCrystals·hogyokuShards·resonanceEssence 지급 삭제. 129 (GDD v6.014 12-3): 붕옥 개발 10단계 → 재료별 강화 트랙 3개(각 50강, trackCost·trackMax·trackHalf·perStepBonus — 옛 develop·perLevelBonus·halfLevel·maxLevel 삭제).
// 이전: BALANCE_VERSION 128; // C.418 (GDD v6.005): 먹이 보관 상한 food.cap 9·넘침 골드 food.overflowGoldRate 0.2 삭제, 새 게임 시작 지급 startItems·food.start 비움 → tutorialRecover.cureReward(+반창고 3·붕대 2·회복약 1)·cureFood(간식 5) = 빈사 치료 뒤. 전투 수치 그대로. 그 전 127 — C.417 (GDD 245장): 새 게임 시작 지급에서 일반 먹이(food.start basic 3·startNormalFoods 3)·치료제 3종(startItems med-cure·med-iv·med-energy 각 3) 삭제 → 튜토리얼 첫 끼니 뒤 tutorialRecover.rewardEach 1 → 3 · 빈사 치료 뒤 tutorialRecover.cureReward 각 3, 튜토리얼 온천 tutorialRecover.spaTo 0.8 → 1(가득), 적 공격 분류 = 공격마다 데이터(적 attackCategory·pattern.heavyCategories, mixed 는 combat.mixedPhysicalShare 0.5 굴림 — provisional, 옛 두 능력치 평균 삭제), 강공격 판정 = 예고 끝 틱(hitDelay.heavy 는 빔 모션 앞당김 시간으로 뜻이 바뀜). 그 전 126 — C.414 (GDD 244장 2~6): 붕옥 개발 hogyoku.develop(10단계 재료 3종 표)·perLevelBonus 0.01·halfLevel 5·maxLevel 10, 재료 hogyokuShards(화 첫 클리어 5·장 보스 20·탑 10층마다 5)·resonanceEssence(진화 3·공명 30) 신설 — 옛 liberateCost 100·liberatedBonus 0.05·fusionCost 300 삭제(5단계 = +5%). 전투 수치 그대로. 그 전 125 — C.412 (GDD 243장 1): twoTrack.openTierIndex(4단계 도착 = 다른 종족 트랙) 삭제 — 두 번째 트랙·붕옥 탭은 스토리 전부 클리어 때. 전투 수치 그대로. 그 전 124 — C.411 (GDD 243장 7·8): 돌봄 요청 무작위 재우기 sleepWeight 삭제 · 줄어든 것만 있는 복귀 창 문턱 idle.lossOnlyMinMinutes 60(provisional). 옛 123 = C.406 (GDD 241-C 4~7): 쇠약 = 마지막으로 먹인 뒤 nest.care.weakAfterHours 24시간(옛 배부름 weakFullness 20 이하 삭제) · 눌러서 말 걸기 nest.bond.touch(4번째까지 +1 · 7번째부터 −1 · 3시간 주기) · 새 게임 시작 지급 startItems 링거 3·에너지 드링크 3 추가 + startNormalFoods 3(일반 먹이 종류마다) · 숨은 모습 보너스(종족 설정 specialLooks: 외눈형 모든 능력치 +5). 전투 수치 그대로. 그 전 122 — C.404 (GDD 241-B): tutorialScript.libReadySeconds 0.8·libHoldSeconds 1.2(각본 해방 안내), nest.homeHp.spaEnterSeconds 2.4(온천 다 앉은 뒤부터), 먹이 tutorial(첫 끼니 배부름 100)·sell food-tutorial 1, tutorialRecover.food 'basic' → 'tutorial'·rewardEach 1. 그 전 121 — C.403 (GDD 241-0 사용자 수정): 해금 표 provisional.unlocks 신설(타일 2단계 · 장비·전투 소모품 3단계 · 본능 수련·번호 쟁탈전 4단계 · 장신구 해방 클리어 · 펫·출정품 첫 환생) — 펫 첫 지급이 첫 진화 → 첫 환생, 해금 전 장비·펫 드롭 없음. 전투 수치 그대로. 그 전 120 — C.400 (GDD 241-D 5): 출정품 provisional.sortie(칸 2 · 공격 피해 +10% · 받는 피해 −10% · 드롭 +15% · 값 90·90·120 · 드롭 2%·8%·25%). 그 전 119 — C.397 (GDD 241-D 4): 펫 공격 pets.attack(3초·기본 공격 × 0.2 × 친밀도 배율, provisional), 장비 참고 줄 6칸. 그 전 118 — C.391 (GDD 239장): 일반 먹이 12 → 8·싸구려 6 → 4, 특식 득실 6종(대식·응축·살점·재생·정화·진상품), 영압 안정도 전면 삭제(risk.stabilityStart·stabilityMax·releaseStability·breakthroughStabilityLoss·nestActions.stability·care.stabilityPerHour·stabilityDoubleBelow), 해방 시작 게이지 = 고정 liberation.startGauge 25(옛 시작값 50/100 × 50 과 같음), 히든 폭주형 = 진화 순간 리스크 게이지 ≥ hidden.frenzyRiskAtLeast 90. 그 전 117 — C.388 (GDD 236장): 팔기 판매가 provisional.sell(상점 품목 = 산 값 × shopRate 0.5 내림·최소 1, 그 밖 = prices·떠돌이 등급·특성 절반·장비 gear.sellGold), 특식 relic 판매가를 foods 에서 sell.prices 로 옮김(값 600 그대로). 그 전 116 — C.387 (GDD 235장 · 234장 3): 먹이 3유형 개편 — 특식 4종(배부름 40 + 추가 효과)·일반 6종(배부름 12·교감 +1, 진화체 선호 ×2·비선호 ×0.5)·싸구려 2종(배부름 6·교감 −1), nest.foodTypes·foods·foodPref, homeHp.foodHeal 유형별, 드롭·보물·상인 표 새 먹이, 같은 먹이 10분 2개(feedLimit.sameMax). 234장 2(×2)는 이 개편으로 대체. 그 전 C.357 — C.357 (GDD 214장): 타격 지연 combat.hitDelay 신설(기본 0.3초 — 피해 적용만 모션 타격 순간으로 미룸, 주기·수치 그대로). 그 밖 수치 변경 없음. 114: // C.355 (GDD 210장, provisional): 휴식 칸(rest-a) 리스크 내림 restRelief 10 삭제, 회복 = 최대치 × expedition.restRecover(base 0.15·perLapDecay 0.8·min 0.03)^(바퀴−1) — 배부름·컨디션·체력 모두(옛 restHunger 25·restCondition 20·hpCarry.restHeal 0.35 삭제). 샘은 tiles.spring.riskRelief 20 절대값(옛 휴식 ×2 와 같은 값, 회복 없음 그대로). 바퀴 끝 임시 타일 tileVariants.draft: cards 3 → 1·chance 0.7 신설(고르기 없이 무작위 1장, 30% 없음). 다른 수치 그대로.
// 113: // C.354 (GDD 216장, provisional): 수련권 = 원정·탑 강적 20%·보스 50% 무작위 1장(training.ticketDrop), 귀환 지급(ticketsPerReturn 1)·최대(ticketsMax 3) 삭제. 다른 수치 그대로. 옛 112: C.351 (GDD 211장): 먹이의 숨은 광기·안정 효과 삭제 — risk.nestActions.feed { risk −3, stability +2 } → { 0, 0 } (먹이 = 배부름·컨디션·체력·교감, 설명에 적힌 것만). 옛 111:  C.342 (GDD 207장, provisional): 노력치 상한 2차 — evCapTotal [56, 108, 168, 240] → [96, 204, 324, 472]·능력치 하나 비율 evCapPerStatRatio 0.6 → 0.7 — 각 단계에서 상한이 차기까지 '둘 다' 약 30번·'스탯만' 약 16번(202장과 같은 계산: ★ 권장·연속 0·일반 75%/강적 25% 섞인 실제 적 ev, 1단계는 튜토리얼 18 뺀 나머지). 가드 보정: 원정 ★3 강적 difficulty.eliteEase[3] 1.15 신설(바퀴 곡선 3단계 ★3 3바퀴 46 → 32%), 탑 tower.eliteScaleByBand[3] 1.3 → 1.15(겹침 되돌림). 다른 수치 그대로.
// 110: // C.334 (GDD 202장, provisional): 노력치 상한 evCapTotal [36, 44, 70, 88] → [56, 108, 168, 240]·능력치 하나 비율 evCapPerStatRatio 0.5 → 0.6 — 각 단계에서 상한이 차기까지 '둘 다' 약 15번·'스탯만' 약 8번(★ 권장·연속 0·일반 75%/강적 25% 섞인 실제 적 ev 로 계산, 1단계는 튜토리얼 18 뺀 나머지). 다른 수치 그대로.
// 109: // C.311 (GDD 192장 1, provisional): 원정 이어 하기 시한 expedition.resumeWindowMinutes 30 신설 — 나간 뒤 30분 넘게·새 패치면 모험 실패 정산.
// 108: // C.307 (GDD 193장 2, provisional): 출발 체력 경고 문턱 nest.care.departWarnHp 0.5 추가(UI 확인 창만, 다른 수치 그대로). 이전: C.306 (GDD 193장 1·62장 다시 측정, provisional): 적 체력 combat.hpScale 0.5 → 0.35(1단계 새 몸 ★1 일반 사람형 봇 21.8 → 16.1초·손 안 대면 51 → 36초), 적 공격 등급별 attackScale 일반 1.2·강적 1.5 신설(짧아진 판의 피해 보정 — 일반은 전의 약 0.85배, 강적·보스·탑은 가드 유지), 공허 리스크 perVoidBlock 3.8 → 4.5. 다른 수치 그대로. 이전: C.280 (GDD 182장 3, provisional): 1·2단계 노력치 상한 evCapTotal 24·32 → 36·44(능력치 하나 12·16 → 18·22) — 튜토리얼 +3×6 = 18 뒤에도 흡수로 노력치가 쌓이게. 다른 수치 그대로. 이전: C.272 (GDD 180장 3, provisional): 먹이 배부름 약 ×1.6 — snack 1→2·basic 3→5·hearty 5→8·tonic 2→3·feast 7→11, feedHunger 3→5. 다른 수치 그대로. 이전: C.251 (GDD 170장 1): 재우기·쓰다듬기(종족 이름 손질·교감) 응답 한 번마다 배부름 −1(careFullnessCost, provisional). 다른 수치 그대로. 이전: C.244 (GDD 163장 5): 흡수 허기 리셋 hungerAfterAbsorb 삭제 — 흡수해도 배부름 그대로. 다른 수치 그대로. 이전: C.241 (GDD 164장, provisional): 평소 온천 homeHp.spa = 0 → 가득 약 20초(hpPerSecond 1/20·conditionPerSecond 5·fullnessPerSecond 0.5 — 가득까지 배부름 총량 10 그대로). tutorialSpa·다른 수치 그대로. 이전: C.227 (GDD 150장 4, provisional): 특성 상점 탈착 특성 traitShop — 날 세우기(주는 피해 +5%·800골드)·굳은 피부(받는 피해 −5%·800)·질긴 몸(최대 체력 +8%·900)·집중(블록 치명 +5%p·900). 다른 수치 그대로. 이전: C.226 (GDD 149장, provisional): abilityGain.enhance(×1.5 '+') 삭제 — 4단계 진화 때 3단계 특성 → 4단계 특성. 특성 unique 에 passage '변이의 기운'(dealtBonus 0.05·takenReduction 0.05)·fail '허우적'(evGainMult 0.25, 151장: 진화해도 남음 — 실패형 '마구잡이' 폐기) 추가. 특성 칸 abilitySlots.perAscension → perTier4(151장 2: 4단계 진화 때 +1, 아란칼화는 칸 안 줌). 다른 수치·가드 기준 그대로. 99(C.225) 위. 이전 C.225: C.225 (GDD 148장, provisional): 특성 받는 때 abilityGain — 진화체 단계 3·4 진화 때만 대표 특성 1개, 같은 루트 강화 ×1.5. 다른 수치·가드 기준 그대로. 98(C.220) 위. 이전 C.220: C.220 (GDD 142장 = 126장 뼈대, provisional — 진화체 밸런스는 2차): 진화 4단계 — tierTotals·evCapTotal 마지막 칸(730·110) 삭제, stepsNeeded 40/65/85(옛 120 삭제), 등급전·투트랙·환생·수련 해금 tierIndex 4 → 3, 레스렉시온/만해 = 아란칼화(ascension, 보스전 임시 forest-lord ★4), 특성 칸 abilitySlots(1 + 아란칼화 1 + 환생당 1, 최대 4), 4단계 히든 조건 evolution.hidden 새 표(126장 7·협의 답 수치 그대로), 블록 치명 blockCritChance 5%·상한 50%(블록 보정 +4%p 그대로), 속성 특성 세기 tier 3:1·4:1.5, 진화체 템플릿 hidden 키 이름(limit → frenzy·reborn → awakened, stable·void·passage 추가 성향 0). 원정 ★5 콘텐츠 → ★4(보스 forest-lord·등급전 보유자·스토리 3장). 가드 기준만 새 구조로(scripts/balance.ts). 97(C.223) 위. 이전 C.223: C.223 (GDD 144·145장, provisional): 체력 회복 물건 4종 battleItems — 반창고 heal-patch 10%·20골드·하루 5 · 붕대 battle-potion 25%·50·하루 3 · 회복약 heal-salve 50%·110·하루 2 · 치료제 w-hp-potion 100%·320·하루 1(우라하라도 그대로). 평소 온천 homeHp.spa 10초 → 약 5분(1초 체력 +1/3%·컨디션 +1/3·배부름 −1/30, 총량 같음), 튜토리얼 온천 tutorialSpa = 옛 10초. 시작 가방 startItems + 반창고 3·붕대 2·회복약 1. tutorialRecover.potionTo 삭제. (C.222 다음) C.222 (GDD 146장): 튜토리얼 마무리 체인 착탄 최대 대기 provisional.tutorialScript.chainHitMaxSeconds 1.6초 추가(연출이 닿는 순간 피해 — 화면이 알리지 않으면 이 시간 뒤). 다른 수치 그대로. (C.214 다음) C.214 추가 (GDD 139장 2): 온천 = 10초 안 — homeHp.spa 1분에 체력 +10%·컨디션 +1·배부름 −10 → 1초에 체력 +10%·컨디션 +10·배부름 −1(키 hpPerSecond·conditionPerSecond·fullnessPerSecond, 체력 1% → 가득 10초·배부름 −10). C.214 (GDD 135장 수정 v5.315): 홈 대기 배부름 70 이상 컨디션 회복(care.conditionRegenAtFullness·conditionRegenPerHour) 폐기 — 30 초과는 변화 없음. 온천 +1/분 그대로, 다른 수치 그대로. (C.219 다음) C.219 (GDD 141장 3): 블록 피해가 전부 특공 ÷ 정신력이 되어 물리 아란칼(조·권) 블록이 약해짐 → 진화체 템플릿 category.physical { 힘 +0.2, 지능 −0.2 } → { 힘 +0.2, 지능 0, 방어 −0.1, 정신력 −0.1 }(forms.json 재생성, 5단계 물리 8종) — ★5 물공 전 일반 처치 불 9.0 → 9.8 → 9.2초 등 원래 수준. C.212 (GDD 134장 5): 화면 권장 바퀴 defaultLaps 4 → 2(후속). 바퀴 곡선 — 원정 적 공격 hpCarry.enemyAttackMult ★1 0.425 → 1.05·그 밖 0.5 → 1.3·★4 0.55 → 1.55·★5 0.65 → 1.65 + 이어하기 공격만 바퀴당 continueScale.enemyAttack 0.3(체력은 0.12 그대로) → 1단계 ★1 1바퀴 100%(체력 0.65)·2바퀴 46%·3바퀴 0%, 권장 ★ 2바퀴 약 50%. 진화 걸음 50/80/110/150 → 40/65/85/120(원정이 짧아져 단계별 원정 수 유지)·탑 ★3 보스 층 0.72 → 0.65. C.199 129장 3: 각본 전투 보여 주는 시간 hurtHold·stackHold 1초·블록 뒤 1.2 → 2초·처치 슬로우 1.6초(provisional). C.199 B: 튜토리얼 회복 안내 provisional.tutorialRecover 추가(다른 수치 그대로). C.198 (GDD 123장 1·4): 원정 ★1 적 공격 0.35 → 0.425·★1 기본 공격 묶음 hitPacing ×4(한 대 약 3) — 1단계 새 몸 ★1 끝까지 4바퀴 패배 19% → 40%. 홈 체력 homeHp(대기 +2%/분·온천 +10%/분·배부름 −10/분·먹이 +2~8%)·상인 체력 포션 w-hp-potion 320골드(영웅). C.195 추가 이전 ↓ — C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). C.199 (87): C.199: 첫 원정 첫 전투 각본 수치 provisional.tutorialScript 추가(GDD 123장 5, 다른 수치 그대로). C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). (C.211 다음) C.211 (GDD 134장 1·135장): 새 세이브 시작 소모품 provisional.startItems 치료제 3개 · 배부름 70 이상 홈 대기 컨디션 시간당 +5(care.conditionRegen*) · 온천 컨디션 1분에 +1(homeHp.spa.conditionPerMinute, 체력·컨디션 둘 다 가득이면 나옴). 다른 수치 그대로. C.199 129장 3: 각본 전투 보여 주는 시간 hurtHold·stackHold 1초·블록 뒤 1.2 → 2초·처치 슬로우 1.6초(provisional). C.199 B: 튜토리얼 회복 안내 provisional.tutorialRecover 추가(다른 수치 그대로). C.198 (GDD 123장 1·4): 원정 ★1 적 공격 0.35 → 0.425·★1 기본 공격 묶음 hitPacing ×4(한 대 약 3) — 1단계 새 몸 ★1 끝까지 4바퀴 패배 19% → 40%. 홈 체력 homeHp(대기 +2%/분·온천 +10%/분·배부름 −10/분·먹이 +2~8%)·상인 체력 포션 w-hp-potion 320골드(영웅). C.195 추가 이전 ↓ — C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). C.199 (87): C.199: 첫 원정 첫 전투 각본 수치 provisional.tutorialScript 추가(GDD 123장 5, 다른 수치 그대로). C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). (C.214 다음) C.214 추가 (GDD 139장 2): 온천 = 10초 안 — homeHp.spa 1분에 체력 +10%·컨디션 +1·배부름 −10 → 1초에 체력 +10%·컨디션 +10·배부름 −1(키 hpPerSecond·conditionPerSecond·fullnessPerSecond, 체력 1% → 가득 10초·배부름 −10). C.214 (GDD 135장 수정 v5.315): 홈 대기 배부름 70 이상 컨디션 회복(care.conditionRegenAtFullness·conditionRegenPerHour) 폐기 — 30 초과는 변화 없음. 온천 +1/분 그대로, 다른 수치 그대로. (C.219 다음) C.219 (GDD 141장 3): 블록 피해가 전부 특공 ÷ 정신력이 되어 물리 아란칼(조·권) 블록이 약해짐 → 진화체 템플릿 category.physical { 힘 +0.2, 지능 −0.2 } → { 힘 +0.2, 지능 0, 방어 −0.1, 정신력 −0.1 }(forms.json 재생성, 5단계 물리 8종) — ★5 물공 전 일반 처치 불 9.0 → 9.8 → 9.2초 등 원래 수준. C.212 (GDD 134장 5): 화면 권장 바퀴 defaultLaps 4 → 2(후속). 바퀴 곡선 — 원정 적 공격 hpCarry.enemyAttackMult ★1 0.425 → 1.05·그 밖 0.5 → 1.3·★4 0.55 → 1.55·★5 0.65 → 1.65 + 이어하기 공격만 바퀴당 continueScale.enemyAttack 0.3(체력은 0.12 그대로) → 1단계 ★1 1바퀴 100%(체력 0.65)·2바퀴 46%·3바퀴 0%, 권장 ★ 2바퀴 약 50%. 진화 걸음 50/80/110/150 → 40/65/85/120(원정이 짧아져 단계별 원정 수 유지)·탑 ★3 보스 층 0.72 → 0.65. C.199 129장 3: 각본 전투 보여 주는 시간 hurtHold·stackHold 1초·블록 뒤 1.2 → 2초·처치 슬로우 1.6초(provisional). C.199 B: 튜토리얼 회복 안내 provisional.tutorialRecover 추가(다른 수치 그대로). C.198 (GDD 123장 1·4): 원정 ★1 적 공격 0.35 → 0.425·★1 기본 공격 묶음 hitPacing ×4(한 대 약 3) — 1단계 새 몸 ★1 끝까지 4바퀴 패배 19% → 40%. 홈 체력 homeHp(대기 +2%/분·온천 +10%/분·배부름 −10/분·먹이 +2~8%)·상인 체력 포션 w-hp-potion 320골드(영웅). C.195 추가 이전 ↓ — C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). C.199 (87): C.199: 첫 원정 첫 전투 각본 수치 provisional.tutorialScript 추가(GDD 123장 5, 다른 수치 그대로). C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). (C.211 다음) C.211 (GDD 134장 1·135장): 새 세이브 시작 소모품 provisional.startItems 치료제 3개 · 배부름 70 이상 홈 대기 컨디션 시간당 +5(care.conditionRegen*) · 온천 컨디션 1분에 +1(homeHp.spa.conditionPerMinute, 체력·컨디션 둘 다 가득이면 나옴). 다른 수치 그대로. C.199 129장 3: 각본 전투 보여 주는 시간 hurtHold·stackHold 1초·블록 뒤 1.2 → 2초·처치 슬로우 1.6초(provisional). C.199 B: 튜토리얼 회복 안내 provisional.tutorialRecover 추가(다른 수치 그대로). C.198 (GDD 123장 1·4): 원정 ★1 적 공격 0.35 → 0.425·★1 기본 공격 묶음 hitPacing ×4(한 대 약 3) — 1단계 새 몸 ★1 끝까지 4바퀴 패배 19% → 40%. 홈 체력 homeHp(대기 +2%/분·온천 +10%/분·배부름 −10/분·먹이 +2~8%)·상인 체력 포션 w-hp-potion 320골드(영웅). C.195 추가 이전 ↓ — C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). C.199 (87): C.199: 첫 원정 첫 전투 각본 수치 provisional.tutorialScript 추가(GDD 123장 5, 다른 수치 그대로). C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). · 그 전: C.214 추가 (GDD 139장 2): 온천 = 10초 안 — homeHp.spa 1분에 체력 +10%·컨디션 +1·배부름 −10 → 1초에 체력 +10%·컨디션 +10·배부름 −1(키 hpPerSecond·conditionPerSecond·fullnessPerSecond, 체력 1% → 가득 10초·배부름 −10). C.214 (GDD 135장 수정 v5.315): 홈 대기 배부름 70 이상 컨디션 회복(care.conditionRegenAtFullness·conditionRegenPerHour) 폐기 — 30 초과는 변화 없음. 온천 +1/분 그대로, 다른 수치 그대로. (C.219 다음) C.219 (GDD 141장 3): 블록 피해가 전부 특공 ÷ 정신력이 되어 물리 아란칼(조·권) 블록이 약해짐 → 진화체 템플릿 category.physical { 힘 +0.2, 지능 −0.2 } → { 힘 +0.2, 지능 0, 방어 −0.1, 정신력 −0.1 }(forms.json 재생성, 5단계 물리 8종) — ★5 물공 전 일반 처치 불 9.0 → 9.8 → 9.2초 등 원래 수준. C.212 (GDD 134장 5): 화면 권장 바퀴 defaultLaps 4 → 2(후속). 바퀴 곡선 — 원정 적 공격 hpCarry.enemyAttackMult ★1 0.425 → 1.05·그 밖 0.5 → 1.3·★4 0.55 → 1.55·★5 0.65 → 1.65 + 이어하기 공격만 바퀴당 continueScale.enemyAttack 0.3(체력은 0.12 그대로) → 1단계 ★1 1바퀴 100%(체력 0.65)·2바퀴 46%·3바퀴 0%, 권장 ★ 2바퀴 약 50%. 진화 걸음 50/80/110/150 → 40/65/85/120(원정이 짧아져 단계별 원정 수 유지)·탑 ★3 보스 층 0.72 → 0.65. C.199 129장 3: 각본 전투 보여 주는 시간 hurtHold·stackHold 1초·블록 뒤 1.2 → 2초·처치 슬로우 1.6초(provisional). C.199 B: 튜토리얼 회복 안내 provisional.tutorialRecover 추가(다른 수치 그대로). C.198 (GDD 123장 1·4): 원정 ★1 적 공격 0.35 → 0.425·★1 기본 공격 묶음 hitPacing ×4(한 대 약 3) — 1단계 새 몸 ★1 끝까지 4바퀴 패배 19% → 40%. 홈 체력 homeHp(대기 +2%/분·온천 +10%/분·배부름 −10/분·먹이 +2~8%)·상인 체력 포션 w-hp-potion 320골드(영웅). C.195 추가 이전 ↓ — C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). C.199 (87): C.199: 첫 원정 첫 전투 각본 수치 provisional.tutorialScript 추가(GDD 123장 5, 다른 수치 그대로). C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). (C.211 다음) C.211 (GDD 134장 1·135장): 새 세이브 시작 소모품 provisional.startItems 치료제 3개 · 배부름 70 이상 홈 대기 컨디션 시간당 +5(care.conditionRegen*) · 온천 컨디션 1분에 +1(homeHp.spa.conditionPerMinute, 체력·컨디션 둘 다 가득이면 나옴). 다른 수치 그대로. C.199 129장 3: 각본 전투 보여 주는 시간 hurtHold·stackHold 1초·블록 뒤 1.2 → 2초·처치 슬로우 1.6초(provisional). C.199 B: 튜토리얼 회복 안내 provisional.tutorialRecover 추가(다른 수치 그대로). C.198 (GDD 123장 1·4): 원정 ★1 적 공격 0.35 → 0.425·★1 기본 공격 묶음 hitPacing ×4(한 대 약 3) — 1단계 새 몸 ★1 끝까지 4바퀴 패배 19% → 40%. 홈 체력 homeHp(대기 +2%/분·온천 +10%/분·배부름 −10/분·먹이 +2~8%)·상인 체력 포션 w-hp-potion 320골드(영웅). C.195 추가 이전 ↓ — C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B). C.199 (87): C.199: 첫 원정 첫 전투 각본 수치 provisional.tutorialScript 추가(GDD 123장 5, 다른 수치 그대로). C.195 추가: 원정 보스는 원정 적 공격 배율(hpCarry.enemyAttackMult) 제외 — 자유 원정 sand-maw ★1 보스에게 짐 46/210 → 140/210(C.193 이전 148/216), canyon-king 32/94·forest-lord 37/95 (가드 +8%p 이하). C.195 (GDD 121장 4~8·11): 이어하기 배율 continueScale(보상 +25%/바퀴·적 +12%/바퀴, 옛 lapHpScale 0.12·lapAttackScale 0.08 대체)·사냥 힐 winHealByLap 10·6·3·0%·영구 타일 permTile 40%(+4%/바퀴, 최대 60%)·원정 적 공격 ★4 0.55·★5 0.65·탑 ★2 강적 층 1.02 → 1.2 (첫 강공격 막기 게이지 뒤). C.193: 원정 체력 이어 가기 회복값 기획값으로(승리 +40% → +10%·웅덩이 +50% → +35%, GDD 107장 3·119장 1) + 원정 적 공격 배율 hpCarry.enemyAttackMult ★1 0.35·그 밖 0.5(원정 안 보스 포함·튜토리얼 제외, 새 몸 ★1 패배 0%·권장 ★2~5 18·30·17·8%·타일 변수 +4.2%p). C.184: 노멀 skill 특성 = 기본 블록(칸에 안 듦) → 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 +25%(absorb.enhance.basicPerEmptySlot, 노멀 몸 일반 처치 30.2 → 23.7초) (GDD 111장 3). C.177: 막기 = 게이지 8초·0.5초 강공격 완전 막기(옛 체인 경감·충전 3칸·회복 삭제)·[소모품] 회복약 25%/전투 각성제 5초 ×2·[장비] 쿨다운 20초(시작 절반)·발동 장비 방패 −40%/폭발 5회분·강공격 ×3 → ×1.33(약 20%)·연속 ×2.25 → ×1·attackGrowth 0.5 → 0.8·원정 체력 이어 가기 승리 +35%·휴식 +50%·eliteEase ★1 0.78 → 0.7·★2 1 → 0.9·탑 강적 ×1.4 → ×1.55(★2 1.02·★3 1·★4 1.08)·perVoidBlock 3.5 → 3.8·보스 공격 ×1.2(sand-maw 0.38·canyon-king 0.56·forest-lord 0.66)·방어 자세 반격 0.42 → 0.3 (GDD 105장 수정 v5.233·106장 4·107장). C.181: 먹이 배부름 약 0.09배(고기 35 → 3·사냥감 55 → 5, 다른 먹이 같은 비율)·10분에 3개(넘으면 뱉음)·배부름 시간당 −7.5 → −5 (GDD 109장 6). C.176: 휴식 칸 시간 10 → 약 3.3초(restSecondsPerTile 5 → 5/3, 회복량 그대로)·같은 속성 포식 후보 다시 뜸(가진 블록 = 강화만)·탑 ★3 보스 층 ×0.65 → 0.72 (GDD 106장 1·2). C.175: 돌봄 패널티 provisional.nest.care·bond·medicinePrices, 꺼 둔 허기 +60 상한 삭제 (GDD 102장). C.174: 강공격 ×2.5 → ×3(최대 체력 약 45%)·연속 강공격 한 타 ×1.4 → ×2.25·사람형 봇 강공격 다 막음 → 적 공격 배율 0.55 → 0.45·공허 몫 3 → 2% (GDD 101장 추가 결정 3). C.173: 공허 블록 = 출현표 안 몫 10%(상한 50%, 별도 시계 삭제)·피해 8 → 1(히든 진화체 8)·폭주 받는 피해 1.3 → 1.6 + 회피 20% (GDD 101장). C.168: 해방 순간 블록 2 → 1·지속 4 → 6초 (GDD 95장 B2 후속, 마스터 결정). C.167: C.167: 해방 칸 폐지(slotsByTier 삭제)·고유 능력치 ×1.05 → ×1.1·수련 ×1.1 → ×1.2 (GDD 98장 B). C.166: 해방 순간 블록 2개·생성 ×1.3 → ×1.8·지속 8 → 4초·게이지 블록 8 → 2·준 피해 40 → 15·받은 피해 70 → 90·고유 능력치 ×1.1 → ×1.05(수련 ×1.2 → ×1.1) (GDD 95장 B2 후속). C.154: C.154: 해방 게이지 블록당 12 → 8 + 준 피해 40·받은 피해 70(적·내 최대 체력 1개분당) (GDD 95장 B2). C.150: 장비 provisional.gear·같은 속성 3개 보너스 삭제 (GDD 91장·94장 B 후속). C.147: 속성 강화 앞 10단계 +4%·노멀 강화 = 기본 공격 블록 (GDD 94장 B).

/** 불 공통 화상 스택 (C.638, GDD 8-7 v6.365 '불 속성 공통 옵션 = 화상 스택' 사용자 2026-12-03 — provisional, 옛 C.517 SHARED_BURN '8초·받는 피해 +8%' 대체):
 *  불 블록 → 적 화상 +burnAdd(최대 burnMax, 시간으로 안 사라짐) · 일반 공격·블록이 맞을 때마다 1 소모 → 그 공격 피해 × 화상 수 × burnPct(× (1 + burnGrow × 노력치)) 방어 무시 불 피해.
 *  불 진화체 수치 칸에 펼쳐 넣고 진화체가 덮어쓴다 (uniques.json elementCommon.fire) */
const FIRE_BURN = { burnAdd: 1, burnPct: 0.02, burnMax: 10, burnGrow: 0 } as const;

/** 흙 공통 '지각 파열' (C.584, GDD 8-7 v6.273 흙 속성 강화 — 사용자 2026-11-30 "흙이 좀 간지가 안나잖아 … 좀만 더쎄게 해봐", provisional):
 *  흙 진화체 방어막이 깨지거나(그 방어막이 막은 합) 시간 보호막이 끝나면(남은 양) 그 양 × quakeMult 흙 피해 1번 + 적 경직 quakeStun 초.
 *  규칙 = uniques.json elementCommon.earth, 수치는 흙 진화체 수치 칸마다 펼쳐 넣는다(해방 값 없음 = 평소·해방 같음) */
const EARTH_QUAKE = { quakeMult: 2, quakeStun: 0.2 } as const; // C.590(GDD 8-7 v6.284·v6.285 처치 시간 +0~15% · 시간당 클리어 ±10%): 경직 0.4 → 0.2초 · 배율은 진화체 칸에서 덮어씀(물리 반석 ×0.1·에스카라바호 ×0.3 · 혼합 ×1 · 특수 ×2)

export const BALANCE = {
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
  /** 흡수 슬롯: 초기 3칸, 진화마다 +1 (GDD 4장 확정. 진화는 provisional.evolution) */
  absorb: { slotCount: 3 },
  /** 속성 상성 (GDD 20-2·v3.5 확정): 강 ×1.2 / 약 ×0.85, 자기 속성(내 속성과 같은 속성 블록) ×1.1. 노멀·특수 속성은 상성 없음(×1) */
  elements: { strong: 1.2, weak: 0.85, stab: 1.1 },
  /** 등급전 (GDD 21장 v4.3·v4.4 확정): 아란칼(5단계, tierIndex 4) 도달 후 해금. 번호 10개, 바로 위 1칸 도전, 진 상대 재도전은 다음 원정 1회 후 */
  rank: { unlockTierIndex: 3, rematchAfterRuns: 1 }, // C.220 (GDD 126장 2): 4단계(바스트로데/수석 대원)부터
  /** 상점 (GDD 25-9, S-16 C.60 → v5.70 사용자 확정 2026-10-20 "상점 가격도 일단 확정", C.84 에서 값 그대로 확정 구역으로): 가격·상한·효과량. 품목 목록(id·분류·이름·효과 종류)은 src/data/shop. 골드 = 소모품·편의, 영옥 = 꾸밈 */
  shop: {
    /** 골드 품목 가격 (품목 id → 골드). 덱 칸은 deckSlotPrices */
    goldPrices: {
      'food-snack': 500, // C.591 (GDD 5-3 v6.293, 사용자 2026-12-01 "상점은 이제 그 건빵? 싸구려 그거만 남겨놔."): 상점 먹이 = 눅눅한 건빵만 — 식은 죽 12·주먹밥 35·군고구마 60 판매 삭제(팔기 값은 sell.prices 에 옛 산 값 절반). C.510: 특식(응축 tonic·대식 feast)은 상점에서 안 판다 (사용자 2026-11-20)
      'food-scrap': 300, 'food-instant': 500, 'food-driedfish': 500, // C.711 (GDD 5-3 v6.441, 사용자 2026-12-08 "보급먹이는 전부 다 상점에서 팔게 해."): 식은 죽 12 = C.591 전 값 · 간편식 20 = 건빵과 같은 값(임시)
      calm: 2000, wake: 1500, 'training-ticket': 2250, 'rare-tile': 150000,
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

  // ── 임시값(provisional): 기획서 미정 항목을 프로토타입용으로 채우는 구역 (GDD 12장) ──
  // 여기 값은 확정이 아니다. 확정되면 기획서에 반영하고 이 구역에서 옮긴다.
  provisional: {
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
       *  앞 earlyLevels 단계는 earlyPerLevel(단계당 +5%, 10단계 +50% = 옛 속성 보너스만큼), 그 뒤는 attackPerLevel(+0.4%) — 100 = +86%. 노멀 강화는 기본 공격 블록에 (물공 블록 제외) */
      enhance: { max: 100, earlyLevels: 10, earlyPerLevel: 0.05, attackPerLevel: 0.004, guardHealPerLevel: 0.0005, guardHealMax: 0.3,
        /** C.184 (GDD 111장 3): 노멀 skill 특성(노멀 조·탄·교)은 기본 블록이 그 역할이라 칸에 들지 않는다 — 노멀 강화 1↑이면 빈 본체 칸마다 기본 공격 블록 위력 +이 값(옛 '빈 칸에 노멀 블록'을 대신) */
        basicPerEmptySlot: 0.25 },
    },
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
    // ── 수련 (GDD 22-4·22-5 v5.13, 수치 provisional): 둥지 제단 → 4종목 미니게임 ──
    training: {
      /** 수련 완료에 필요한 수련치 */
      pointsToComplete: 60,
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
    /** 팔기 (GDD 236장, C.388 provisional): 어느 상점에서든 [팔기] 탭, 받는 돈 = 골드.
     *  shopRate: 상점에서 파는 물건 = 산 값 × 이 비율(내림, 최소 1). prices: 상점에서 안 파는 물건(먹이 food-<id> · 소모품 id) 골드 — 특식 높게, '거금' 특식(relic) 최고.
     *  wandererGrade: 우라하라 전용 소모품(값이 방문마다 달라 등급으로). 탈착 특성 = 산 값 × shopRate. 장비 = gear.sellGold(등급, 가방 일괄 판매와 같은 함수).
     *  jadeToGold: 영옥으로 산 물건을 팔 때 영옥 1 = 골드 n (지금 영옥 물건은 전부 영구 해금이라 팔 수 없음 — 표만). confirmAt: 한 번에 이 골드 이상이면 확인 창 */
    sell: {
      shopRate: 0.02, // C.917: 0.5 → 0.02 — 산 값이 C.915 에 ×25 가 됐으니 판매가는 옛 값(옛 산 값 × 0.5)과 같게 (사용자 "판매로 골드 불어나지 않게", 마스터BB)
      prices: { 'food-sushi': 15, 'food-roast': 15, 'food-fizz': 15, 'food-mushroom': 15, 'food-elixir': 200, 'food-relic': 600, 'food-tutorial': 1, 'food-flesh': 80, 'food-purify': 80, 'food-tonic': 50, 'food-scrap': 6, 'food-basic': 17, 'food-hearty': 30 } as Record<string, number>, // C.591: 상점에서 빠진 식은 죽·주먹밥·군고구마 = 옛 산 값 절반 그대로
      wandererGrade: { normal: 20, rare: 60, epic: 150, legendary: 300 } as Record<string, number>,
      jadeToGold: 10,
      confirmAt: 100,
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
    /** 테스트 모드 전체 해금 때 장착 특성이 비어 있으면 채우는 역할 순서 (GDD 42장 2번). 그 몸 속성(없으면 노멀)의 보스 아닌 skill 특성. 칸이 더 있으면 공격으로 채운다 */
    testMode: {
      defaultTraitRoles: ['attack'] as string[], // C.136 (GDD 84장 7번): 막기·회복 속성 특성 삭제 — 공격만 (막기·회복은 기본 블록)
      fallbackElement: 'normal',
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
     *  공격 = 힘·지능 중 큰 쪽^hiWeight × 작은 쪽^(1 − hiWeight) × 치명 기대값 × 피해 증가 × 추가 데미지 × 속성 피해(가장 큰 칸 × elementWeight) · 붕옥 데미지
     *  체력 = 최대 체력^hp × 방어(받는 피해 배율 반영)^def × 정신력^spr · 속도 = 공격 간격 비^aspd × 블록 간격 비^bspd. 모의 전투 없음 — 표시·참고용 */
    combatPower: {
      scale: 1000,
      weights: { attack: 0.45, health: 0.35, speed: 0.2 },
      attack: { hiWeight: 0.7, elementWeight: 0.5 },
      health: { hp: 0.5, def: 0.25, spr: 0.25 },
      speed: { aspd: 0.5, bspd: 0.5 },
      /** 고유 효과(전설·칭호)를 늘 도는 몫으로 어림 (GDD 8-1, provisional): 종족 효과 = 그 종족을 만나는 몫, 나머지 = 켜져 있는 시간·효과가 되는 몫 */
      unique: { raceShare: { hollow: 0.55, shinigami: 0.15, quincy: 0.15, human: 0.15 } as Record<string, number>, lowHp: 0.4, hurt: 0.7, chainNext: 0.3, evadeNext: 0.1, repeat: 0.7, ownShare: 0.2, critSpawn: 0.06, matchup: 0.25, releaseSecond: 0.01, voidMult: 0.05, heavy: 0.35, survive: 0.12 },
      /** 권장 전투력 비교 색 (GDD 14절): 내 전투력 ÷ 권장 ≥ 1 초록 · ≥ warnAt 노랑 · 그 아래 빨강 */
      warnAt: 0.8,
      /** 전투력이 바뀌면 +/− 숫자가 떠 있는 시간(ms) */
      deltaMs: 1600,
    },
    /** 원정 난이도 ★ (GDD 32-1, C.75, provisional): 적 능력치 = ★n 의 기준 능력치(tierTotals[n-1] ÷ 6) × 성향.
     *  k = ★n 기준 능력치 ÷ 세계 기준(★1). 적 체력·공격의 "기본 공격 N회분"은 그 난이도의 권장 단계 플레이어 기준이므로 ★이 오르면 체력·공격도 k 배 가까이 오른다
     *  (hpGrowth·attackGrowth = 1 이면 정확히 k 배, 1 보다 작으면 그만큼 덜). 보상은 ★당 rewardPerStar 만큼 는다. 리스크는 그대로 */
    difficulty: {
      /** ★ 개수 = 단계 수 (tierTotals.length). ★n 은 n단계에 처음 닿으면 열린다(영구) */
      /** 적 체력 배율 = 1 + (k − 1) × hpGrowth, 공격 배율 = 1 + (k − 1) × attackGrowth */
      /** C.75 측정: 블록·필살·콤보 피해는 단계와 무관하게 커지지 않아(블록 생성 속도는 단계와 무관, 20-3 v3.6) 체력을 k 배로 하면 권장 단계 전투가 길어지고 강적 승률이 무너진다
       *  (5단계 몸 ★5: 체력 ×2.43 → 강적 1%, ×1.86(0.6) → 40%, ×1.5 → 74%; 1단계 ★1 = 61%). 조정 2회: 0.6 → 0.45 — 권장 단계 일반 처치 시간·강적 승률이 ★1 과 같아지는 값 */
      hpGrowth: 0.45,
      attackGrowth: 0.8, // C.177 (GDD 105장 수정 5: 1 쪽으로 되돌림, 강공격 약 20%·막기 게이지): 0.5 → 0.8. C.174 2차(GDD 105장 막기·회복 버튼): 0.45 → 0.5. C.174 (101장 추가 결정 3: 강공격 약 45%·연속 강공격 합 같은 비율): 0.55 → 0.45 (0.55·공허 3% canyon 패배 49~52%, 0.7 은 탑 25층 35%). C.173 (GDD 101장 공허 경직·막기 짧아짐·폭주 회복 없음으로 ★2~ 원정 패배 3단계 canyon 20 → 56%): 적 공격 배율 1 → 0.55 (조정: 0.85 54% · 0.7 48% · 0.55 42%)
      /** 보상 배율 (GDD 32-1 5·11번, 재화별): 먹이 굴림·흡수 노력치 = 1 + (★−1) × rewardPerStar + 연속 × streak.foodPerClear,
       *  골드 = 1 + (★−1) × goldPerStar + min(연속 × streak.goldPerClear, streak.goldMaxBonus). 영옥은 배율 없음. 목표: ★5·10연속 골드 수입 ≤ ★1 의 2배 */
      rewardPerStar: 0.25,
      /** 기획 +15% → C.75 측정 ★5·10연속 골드 187 = ★1(새 몸) 86 의 2.18배 > 목표 2배 → +10% (조정 1회) */
      goldPerStar: 0.1,
      /** ★1 입문 보정 (C.76, GDD 32-3): 새 몸(특성 없음)이 ★1 에서 강적 소굴 2칸을 놓고 4바퀴 돌면 패배 37~46% 라(패배는 전부 강적) ★1 강적만 체력·공격을 이 배율로. ★2 부터는 1 */
      /** C.123: ★2 도 강적 입문 보정 ×0.9 — C.118(전투 절반) 뒤 2단계 몸 ★2 4바퀴 원정 패배 17~21%(전 10%, 패배는 강적)를 되돌림. 조정 3회: 0.9 → 8% · 공격만 0.85 → 14% · 0.93 → 3%(표본 잡음) → 0.9 확정
       *  C.127: ★1~2 길에서 혈·독·허 적이 빠져(GDD 75장) 2단계 몸 ★2 원정 패배 8 → 2% → ×0.95 6% · ×1 9% (조정 2회) → 1(★2 보정 사실상 끔). 탑 ★2 강적 층 상쇄도 1 */
      // C.177 (GDD 107장 원정 체력 이어 가기): ★1 0.78 → 0.7 · ★2 1 → 0.9 — 원정 패배는 대부분 강적, 이어 온 체력으로 타일 변수(전투 수 ↑) 패배 +10%p(가드 +5%p)·★2 권장 원정 패배 53%
      // C.342 (GDD 207장 4 = 202장 4, provisional): ★3 강적 ×1.15 신설 — 노력치 상한 2차 상향으로 3단계에 갓 닿은 봇 몸(노력치 ≤ 204, 옛 108)이 세져 바퀴 곡선 3단계 권장 ★3 3바퀴 완주 33 → 46~48%(가드 ≤ 35%) → 32%. 바퀴 배율(continueScale.enemyAttack 0.36)은 1단계 ★1 2바퀴 57%·3단계 2바퀴 77%(가드 밖)라 안 씀
      // C.908 (후반 밸런스): ★4 0.88 을 넣어 봤다가 되돌림 — ★3~★4 사이 로그 보간이라 1~3단계 콘텐츠(탑 15층 강적 61 → 94%)가 같이 움직이고, 4단계 ★4 1바퀴 패배는 29 → 27% 그대로(지는 판은 일반 적)
      eliteEase: { 1: { hp: 0.7, attack: 0.7 }, 2: { hp: 0.9, attack: 0.9 }, 3: { hp: 1.15, attack: 1.15 } } as Record<number, { hp: number; attack: number }>,
      /** ★별 보스 보정 (C.908, 후반 밸런스 — provisional): ★ 로 바로 싸우는 보스(자유 원정 보스·아란칼화/구상화 시험·보스전 가드)의 체력·공격 배율. 없으면 1.
       *  ★4 보스(canyon-king·forest-lord)가 갓 4단계 몸 28%·25%(가드 35~85%, 목표 50~70%)·4단계 기준 몸 무투자 0% 근처 — ★2 sand-maw 는 61% 라 ★4 만 */
      bossEase: { 4: { hp: 0.9, attack: 0.55 } } as Record<number, { hp: number; attack: number }>,
      /** 연속 클리어 (GDD 32-1 10번): 같은 ★ 자유 원정을 귀환(클리어)할 때마다 다음 원정 적 체력·공격 +enemyPerClear(최대 maxClears 연속), 지거나 ★를 바꾸면 0 */
      streak: { enemyPerClear: 0.05, maxClears: 10, foodPerClear: 0.05, goldPerClear: 0.02, goldMaxBonus: 0.2 },
      /** '다 키운 몸' ★ (GDD 6-8 v6.367 → v6.369, C.640 → C.642 — 사용자 2026-12-03 "다키운거 기준으로도 이제 평소 전투만큼 걸리는 맵 구현해.", provisional): 일반 모험 전용 맨 위 ★(★ 단계 수 + 1).
       *  기준 플레이어(C.642, 마스터AU) = 게임에서 끝까지 키운 4단계: 노력치 실제 총 상한 3200(공격·공속·지능 능력치 상한 + 남은 몫 체력 — 분석 세션 실측 35몸 최선) + 블록 강화 최대 = 측정 '최대치' 칸.
       *  기준 능력치 = 마지막 단계 기준 능력치 + 노력치 실제 총 상한 ÷ 능력치 수(peakRefStat 554.6) — 체력·공격은 그 위에 hpGrowth·attackGrowth 식 그대로.
       *  normal(일반·보스)·elite = 그 위에 곱하는 보정. 공격이 작은 것은 기준 능력치를 적 공격·방어에 고르게 싣기 때문(최대치 몸은 방어·정신에 노력치가 없어 ×1 이면 강적 강공격 한 방에 진다)
       *  C.640 (472 '둘 다' 기준, 옛): 일반 ×1.45·×0.8, 강적 ×1.45·×0.85 */
      /*  C.642 조정 3회(npm run balance -- --only=peak, 최대치 몸 타입별 중앙값 처치 초 ÷ ★4 무투자 처치 초): 보정 ×1 = 승률 ~50%(해방 전 몸이 강적·보스에 거의 다 짐)·11~13초
       *  → ① 체력 일반 ×1.5·강적 ×1.6, 공격 ×0.15 → 처치 비 1.14~1.45 → ② 체력 ×1.15·×1.2 → 0.99~1.24(보스 승률 100%) → ③ 체력 ×1.05·×1.1, 공격 ×0.2 = 0.92~1.15·승률 92~100% (확정)
       *  guard: 가드(balance:check 'peak', 4단계라 후반 보류 경고) — 처치 초 비 timeRatio 안 · 승률 하한 winMin(GDD 7-16 목표 하한) */
      // C.715 (코딩 F 사다리 가드 — 코딩380 이 남긴 ★5 강적 재조정): elite hp 1.1 → 1.0 — ★5 ÷ 권장 평소 강적 처치 비 ×1.22~1.24(가드 0.75~1.25 상한 가까움) → ×1.12~1.14, 승률 76~81 → 84~87%
      peak: { normal: { hp: 1.05, attack: 0.2 }, elite: { hp: 1.0, attack: 0.2 }, guard: { timeRatio: [0.75, 1.25] as [number, number], winMin: { n: 0.9, e: 0.6, b: 0.5 } as Record<string, number> } },
    },
    /** 일반 모험 챕터·스테이지 (GDD 6-8 v6.405, C.678 — 레벨 디자인 v3 ③장, 사용자 2026-12-07 "8x8정도로 나눠줘", provisional — 사다리 가드(코딩 F)가 다시 잰다).
     *  스테이지 = 적 기준 능력치 R(★1 50 · ★2 62.5 · ★3 78.3 · ★4 97.5 · ★5 554.6 과 같은 축) · 공격 지수 A(8챕터 주 축) · 종류(normal 일반 · elite 강적 스테이지 · boss 챕터 보스).
     *  체력·공격 배율 = stageEnemyScale(R × 난이도, A × 난이도(8챕터처럼 A > 1 일 때도 같은 배율), 적 분류). 챕터 4·7·10·7·6·5·5·12 = 56 */
    /* 8챕터 A (코딩 F 사다리 가드, GDD 7-16 v6.445 — '그 칸 몸 노멀 강적 승률 70~85%', 조정 3회 스윕 A 2~6 · 8~32 · 세밀): 옛 1.4 → 3.0(모양만) →
     *  8-1 3.5 · 8-2 4.5 · 8-3 5.5(노력치 최대 76%) · 8-4 9.5 · 8-5 16 · 8-6 28(환생 5회 = 노력치 4900, 방어·정신력까지 999 → A 16 에도 94%, 28 = 78%) · 8-7 29 · 8-8 32(붕옥 75강 82% — C.712 챕터 적 풀 뒤 30 → 32) · 8-9 32 · 8-10 35(붕옥 150강 81%) · 8-11 39 · 8-12 44(초월자 6 82%).
     *  A 가 큰 까닭 = 환생 1~5 노력치 상한(4900)이 방어·정신력까지 채워 적 공격이 거의 안 들어감 — 8챕터 뒤쪽은 '환생해야 버티는 벽'(4~5 사이 로그 보간) */
    adventure: {
      /** 스토리 모험 챕터 보스 첫 처치로 여는 것 (C.734, GDD 6-1·6-16·12절 — 옛 스토리 조건을 옮김, 마스터 결정 2026-12-09): 일반 갈래 그 챕터 마지막 스테이지 클리어.
       *  special = 특수던전(탑·요일던전·보스전) · track = 붕옥 등장·두 번째 종족 트랙(그 종족) · 공명(모든 종족 트랙) */
      unlockChapter: { special: 1, track: 3 },
      /** 스토리 모험 성장 보정 (GDD 6-17 v6.558 → v6.613, C.843 → C.900, provisional): 스토리 스테이지 한 판이 짧은 만큼 성장량을 맞추는 배수 — 스토리 스테이지 모드만(무한·사냥터·던전 1).
       *  맵·나오는 적 = 데이터 src/data/adventure/maps/ch<N>.json (한 스테이지 = 출발 → 보스방 외길 한 번, 바퀴 없음 · 적 고정 — 사용자 2026-12-17 "스토리 모험 바퀴 삭제하라니까 … 전체가 1바퀴라니까." ·
       *  "챕터3까진 1바퀴 기준 4마리 넘지마." · "스토리 모험에 나오는 적 전부 지정해서 고정시켜."). 옛 맵 만들기 값(lapSteps·lapFights·contentChance·aspect·eliteRestFrom·restWeight·elitePerStage·minPerLap)·evScaleShare 삭제.
       *  evoStepScale = 한 칸 = 진화 걸음 n — 1챕터 한 번씩 깨면 첫 진화 걸음(40)이 차고(4·5·5·6걸음 × 2·2·2·3 = 46), 2챕터 2·2·2·2·3·3·3(2-4 쯤 3단계 — 2단계 노력치 상한 204 가 차는 때), 3챕터 2(3-2 쯤 4단계 — 3단계 상한 324 가 차는 때): 노력치 상한에 막혀 걸음만 채우는 벽이 없게 ·
       *  fightRewardScale = 전투 먹이·골드 배율(보스 골드 제외) — 1챕터 3·2.5·2.5·2.5 · 2·3챕터 옛 값 × 2(전투 칸이 절반 아래로 줄어서, 최대 6) · 4챕터부터 옛 값 그대로(칸 수 그대로) ·
       *  evScale = 흡수 노력치 배율 — 1~3챕터는 '흡수 2~3개 = 한 스테이지' 계단이 되게 작게(옛 1-1 ×3.25 는 흡수 4개로 1챕터가 다 풀렸다), 3-7~3-10 = 4(4단계가 된 뒤 4챕터 첫 스테이지(전투 9칸)에 닿을 몸을 옛 3챕터 끝 노력치 약 1,460 가까이로 — 측정 1,240), 4챕터부터 옛 식(max(1, fightRewardScale × 0.4)) 값 그대로 */
      stageMap: {
        /** 보스방 강적 세기 (C.909 검수490 10번, provisional): 스토리 맵 데이터 boss(챕터 보스 대신 보스방에 나오는 강적 — maps/ch<N>.json)의 체력·공격 배율.
         *  1챕터 1~3화 보스방 = 그림 있는 강적(화마다 다름), 1-4 = 챕터 보스 그대로. 체력 = 보스방 전투를 7-15 강적 목표(약 33초) 쪽으로, 승률은 옛 보스방(아레나 보라스 × maze.bossScale)과 비슷하게.
         *  gold = 그 강적 승리 골드 배율 (C.910, 마스터BA — 옛 보스방 골드와 같게): 옛 보스 = boss.reward.gold 100 × maze.bossGoldScale 0.03 = 3, 강적 = 20 × 스테이지 전투 보상(fightRewardScale 1-1 3 · 1-2·1-3 2.5) → 3 ÷ 60 = 0.05 · 3 ÷ 50 = 0.06 */
        bossRoomScale: {
          '1-1': { hp: 2, attack: 1, gold: 0.05 }, '1-2': { hp: 1.25, attack: 1, gold: 0.06 }, '1-3': { hp: 1.5, attack: 1, gold: 0.06 },
        } as Readonly<Record<string, { hp: number; attack: number; gold?: number }>>,
        evoStepScale: {
          '1-1': 2, '1-2': 2, '1-3': 2, '1-4': 3,
          '2-1': 2, '2-2': 2, '2-3': 2, '2-4': 2, '2-5': 3, '2-6': 3, '2-7': 3,
          '3-1': 2, '3-2': 2, '3-3': 2, '3-4': 2, '3-5': 2, '3-6': 2, '3-7': 2, '3-8': 2, '3-9': 2, '3-10': 2,
          '4-1': 7, '4-2': 7, '4-3': 8, '4-4': 7, '4-5': 7, '4-6': 8, '4-7': 8,
          '5-1': 7, '5-2': 7, '5-3': 7, '5-4': 8, '5-5': 8, '5-6': 6,
          '6-1': 10, '6-2': 7, '6-3': 8, '6-4': 8, '6-5': 7,
          '7-1': 7, '7-2': 8, '7-3': 8, '7-4': 8, '7-5': 8,
          '8-1': 8, '8-2': 7, '8-3': 8, '8-4': 8, '8-5': 8, '8-6': 8, '8-7': 8, '8-8': 8, '8-9': 8, '8-10': 8, '8-11': 7, '8-12': 8,
        } as Readonly<Record<string, number>>,
        fightRewardScale: {
          '1-1': 3, '1-2': 2.5, '1-3': 2.5, '1-4': 2.5,
          '2-1': 3.5, '2-2': 4.5, '2-3': 4, '2-4': 4.66, '2-5': 4, '2-6': 4.66, '2-7': 3.34,
          '3-1': 6, '3-2': 6, '3-3': 6, '3-4': 6, '3-5': 6, '3-6': 6, '3-7': 6, '3-8': 4.66, '3-9': 6, '3-10': 6,
          '4-1': 4, '4-2': 4.33, '4-3': 4, '4-4': 3.67, '4-5': 4, '4-6': 5, '4-7': 4,
          '5-1': 4.67, '5-2': 4.5, '5-3': 5, '5-4': 5, '5-5': 4, '5-6': 3.5,
          '6-1': 4.5, '6-2': 4.33, '6-3': 4, '6-4': 5, '6-5': 5,
          '7-1': 3.67, '7-2': 3.67, '7-3': 4.5, '7-4': 4.5, '7-5': 5,
          '8-1': 4.33, '8-2': 3.33, '8-3': 4.5, '8-4': 4, '8-5': 4, '8-6': 5, '8-7': 6, '8-8': 6, '8-9': 4, '8-10': 5.5, '8-11': 4.5, '8-12': 5,
        } as Readonly<Record<string, number>>,
        evScale: {
          '1-1': 1.3, '1-2': 1.3, '1-3': 1.3, '1-4': 1.3,
          '2-1': 1.3, '2-2': 1.3, '2-3': 1.3, '2-4': 1.3, '2-5': 1.3, '2-6': 1.3, '2-7': 1.3,
          '3-1': 1.2, '3-2': 1.2, '3-3': 1.2, '3-4': 1.2, '3-5': 1.2, '3-6': 1.2, '3-7': 4, '3-8': 4, '3-9': 4, '3-10': 4,
          '4-1': 1.6, '4-2': 1.73, '4-3': 1.6, '4-4': 1.47, '4-5': 1.6, '4-6': 2, '4-7': 1.6,
          '5-1': 1.87, '5-2': 1.8, '5-3': 2, '5-4': 2, '5-5': 1.6, '5-6': 1.4,
          '6-1': 1.8, '6-2': 1.73, '6-3': 1.6, '6-4': 2, '6-5': 2,
          '7-1': 1.47, '7-2': 1.47, '7-3': 1.8, '7-4': 1.8, '7-5': 2,
          '8-1': 1.73, '8-2': 1.33, '8-3': 1.8, '8-4': 1.6, '8-5': 1.6, '8-6': 2, '8-7': 2.4, '8-8': 2.4, '8-9': 1.6, '8-10': 2.2, '8-11': 1.8, '8-12': 2,
        } as Readonly<Record<string, number>>,
      },
      stages: [
        { id: '1-1', R: 40, A: 1, kind: 'normal' }, { id: '1-2', R: 50, A: 1, kind: 'normal' }, { id: '1-3', R: 56, A: 1, kind: 'normal' }, { id: '1-4', R: 58, A: 1, kind: 'boss' },
        { id: '2-1', R: 73, A: 1, kind: 'normal' }, { id: '2-2', R: 74, A: 1, kind: 'normal' }, { id: '2-3', R: 75, A: 1, kind: 'normal' }, { id: '2-4', R: 79, A: 1, kind: 'normal' }, { id: '2-5', R: 108, A: 1, kind: 'normal' }, { id: '2-6', R: 118, A: 1, kind: 'normal' }, { id: '2-7', R: 122, A: 1, kind: 'boss' },
        { id: '3-1', R: 126, A: 1, kind: 'normal' }, { id: '3-2', R: 131, A: 1, kind: 'normal' }, { id: '3-3', R: 134, A: 1, kind: 'normal' }, { id: '3-4', R: 140, A: 1, kind: 'normal' }, { id: '3-5', R: 148, A: 1, kind: 'normal' }, { id: '3-6', R: 160, A: 1, kind: 'normal' }, { id: '3-7', R: 166, A: 1, kind: 'normal' }, { id: '3-8', R: 170, A: 1, kind: 'normal' }, { id: '3-9', R: 173, A: 1, kind: 'normal' }, { id: '3-10', R: 176, A: 1, kind: 'boss' },
        { id: '4-1', R: 178, A: 1, kind: 'normal' }, { id: '4-2', R: 188, A: 1, kind: 'normal' }, { id: '4-3', R: 199, A: 1, kind: 'normal' }, { id: '4-4', R: 211, A: 1, kind: 'normal' }, { id: '4-5', R: 230, A: 1, kind: 'normal' }, { id: '4-6', R: 240, A: 1, kind: 'normal' }, { id: '4-7', R: 250, A: 1, kind: 'boss' },
        { id: '5-1', R: 262, A: 1, kind: 'normal' }, { id: '5-2', R: 275, A: 1, kind: 'normal' }, { id: '5-3', R: 289, A: 1, kind: 'normal' }, { id: '5-4', R: 304, A: 1, kind: 'normal' }, { id: '5-5', R: 319, A: 1, kind: 'normal' }, { id: '5-6', R: 335, A: 1, kind: 'boss' },
        { id: '6-1', R: 350, A: 1, kind: 'normal' }, { id: '6-2', R: 364, A: 1, kind: 'normal' }, { id: '6-3', R: 379, A: 1, kind: 'normal' }, { id: '6-4', R: 394, A: 1, kind: 'normal' }, { id: '6-5', R: 410, A: 1, kind: 'boss' },
        { id: '7-1', R: 425, A: 1, kind: 'normal' }, { id: '7-2', R: 438, A: 1.1, kind: 'normal' }, { id: '7-3', R: 452, A: 1.1, kind: 'normal' }, { id: '7-4', R: 466, A: 1.2, kind: 'normal' }, { id: '7-5', R: 480, A: 1.3, kind: 'boss' },
        { id: '8-1', R: 490, A: 3.5, kind: 'normal' }, { id: '8-2', R: 499, A: 4.5, kind: 'normal' }, { id: '8-3', R: 508, A: 5.5, kind: 'normal' }, { id: '8-4', R: 518, A: 9.5, kind: 'normal' }, { id: '8-5', R: 527, A: 16, kind: 'normal' }, { id: '8-6', R: 537, A: 29, kind: 'normal' }, { id: '8-7', R: 547, A: 29, kind: 'normal' }, { id: '8-8', R: 557, A: 35, kind: 'normal' }, { id: '8-9', R: 568, A: 35, kind: 'normal' }, { id: '8-10', R: 578, A: 36.5, kind: 'normal' }, { id: '8-11', R: 589, A: 39, kind: 'normal' }, { id: '8-12', R: 600, A: 47, kind: 'boss' },
      ] as { id: string; R: number; A: number; kind: 'normal' | 'elite' | 'boss' }[],
      /** 어려움 모험 (GDD 6-8 v6.423 — 사용자 2026-12-08 "아예 일반 모험, 어려움 모험 따로 있는거임 … 어려움 모험 1챕터는 일반 모험 4단계 난이도 정도로", provisional):
       *  같은 56스테이지·같은 종류(kind)에 R·A 만 따로 — 1-1 = ★4 기준(97.5) → 8-12 = 720(일반 8-12 R600 × 1.2, '다 키운 몸' 위 연장), 스테이지 순서대로 로그 등분. A = 일반 A × 1.2(A > 1 인 곳만 — 코딩 F 가 8챕터 일반 A 를 다시 재서 8-x 도 같이: 8-12 3.6 → 52.8) */
      hardStages: [
        { id: '1-1', R: 97.5, A: 1 }, { id: '1-2', R: 101, A: 1 }, { id: '1-3', R: 105, A: 1 }, { id: '1-4', R: 109, A: 1 },
        { id: '2-1', R: 113, A: 1 }, { id: '2-2', R: 117, A: 1 }, { id: '2-3', R: 121, A: 1 }, { id: '2-4', R: 126, A: 1 }, { id: '2-5', R: 130, A: 1 }, { id: '2-6', R: 135, A: 1 }, { id: '2-7', R: 140, A: 1 },
        { id: '3-1', R: 145, A: 1 }, { id: '3-2', R: 151, A: 1 }, { id: '3-3', R: 156, A: 1 }, { id: '3-4', R: 162, A: 1 }, { id: '3-5', R: 168, A: 1 }, { id: '3-6', R: 174, A: 1 }, { id: '3-7', R: 181, A: 1 }, { id: '3-8', R: 188, A: 1 }, { id: '3-9', R: 195, A: 1 }, { id: '3-10', R: 202, A: 1 },
        { id: '4-1', R: 209, A: 1 }, { id: '4-2', R: 217, A: 1 }, { id: '4-3', R: 225, A: 1 }, { id: '4-4', R: 233, A: 1 }, { id: '4-5', R: 242, A: 1 }, { id: '4-6', R: 251, A: 1 }, { id: '4-7', R: 260, A: 1 },
        { id: '5-1', R: 270, A: 1 }, { id: '5-2', R: 280, A: 1 }, { id: '5-3', R: 290, A: 1 }, { id: '5-4', R: 301, A: 1 }, { id: '5-5', R: 312, A: 1 }, { id: '5-6', R: 324, A: 1 },
        { id: '6-1', R: 336, A: 1 }, { id: '6-2', R: 348, A: 1 }, { id: '6-3', R: 361, A: 1 }, { id: '6-4', R: 374, A: 1 }, { id: '6-5', R: 388, A: 1 },
        { id: '7-1', R: 402, A: 1 }, { id: '7-2', R: 417, A: 1.32 }, { id: '7-3', R: 433, A: 1.32 }, { id: '7-4', R: 449, A: 1.44 }, { id: '7-5', R: 465, A: 1.56 },
        { id: '8-1', R: 483, A: 4.2 }, { id: '8-2', R: 501, A: 5.4 }, { id: '8-3', R: 519, A: 6.6 }, { id: '8-4', R: 538, A: 11.4 }, { id: '8-5', R: 558, A: 19.2 }, { id: '8-6', R: 579, A: 34.8 }, { id: '8-7', R: 600, A: 34.8 }, { id: '8-8', R: 623, A: 42 }, { id: '8-9', R: 646, A: 42 }, { id: '8-10', R: 670, A: 43.8 }, { id: '8-11', R: 694, A: 46.8 }, { id: '8-12', R: 720, A: 56.4 },
      ] as { id: string; R: number; A: number }[],
      /** 모험 갈래 (일반·어려움, v6.423 — 옛 쉬움·노멀·어려움 3단 대체): 보상(먹이·노력치·골드) 배율 · 장비·출정품 드롭 확률 배율 · 배고픔 차는 속도 배율 · 리스크 게이지(광기·호로화 등 종족 설정 게이지) 오르는 속도 배율 */
      modes: { normal: { reward: 1, drop: 1, hunger: 1, risk: 1 }, hard: { reward: 1.5, drop: 1.5, hunger: 1.3, risk: 1.3 } } as Record<'normal' | 'hard', { reward: number; drop: number; hunger: number; risk: number }>,
      /** 챕터 보스 스테이지 목적지 = 장 보스 × chapterBossScale (일반 스테이지 미로 보스 = 장 보스 × 0.6 그대로) (옛 ◆ 강적 스테이지·강적 칸 +2 는 v6.430 '갈래마다 강적' maze.eliteBranchMinLen 으로 대체) */
      chapterBossScale: 0.8,
      /** 챕터마다 덮어쓰기 (코딩 F 사다리 가드, GDD 7-16 v6.445 — 일반(노멀) 갈래만, 어려움은 위 값 그대로, provisional): 챕터 번호 → 챕터 보스 배율.
       *  그 칸 몸(권장 칸)의 챕터 보스 승률 55~70% 에 맞춤 — ×0.8 이면 1챕터 0% · 2챕터 0% · 3챕터 17% · 4챕터 31% · 5챕터 52% · 6챕터 70% · 7챕터 46% (조정 1회 스윕 6시드 × 몸 6~9) */
      chapterBossScaleBy: { 1: 0.69, 2: 0.62, 3: 0.58, 4: 0.68, 5: 0.77, 6: 0.82, 7: 0.76, 8: 0.55 } as Record<number, number>, // 8챕터 = A 44 에서 초월자 6 몸 ×0.8 15% · ×0.6 41% · ×0.5 85% → 0.55 // C.900: 2챕터 0.55 → 0.62 — 2-7 을 3단계 몸으로 만나게 돼(R126) 사다리 L3 챕터 보스 0.55 = 96% · 0.66 = 46% → 0.62
      /** 챕터마다 강적 공격 배율 (코딩 F 사다리 가드 — 일반(노멀) 갈래만, provisional): 그 칸 몸 강적 승률 70~85%. 체력을 올리면 강적 처치가 30초를 넘어(25~27초 → 32~37초) 공격만 올린다.
       *  ×1 이면 3챕터 91%(갓 4단계) · 4챕터 94% · 5챕터 98% · 6챕터 100% · 7챕터 97% (조정 1회 스윕, 조정 2·3회 = C.712 챕터 적 풀 뒤 4챕터 1.5 → 1.8 · 7챕터 2.0 → 2.1). 1챕터 = 공격을 ×1.8 해도 96%(입문 보정 ★1 eliteEase 0.7) — '목표 미달(쉬움)'로 둔다 */
      eliteAttackByChapter: { 3: 1.2, 4: 1.95, 5: 2.0, 6: 2.5, 7: 2.8 } as Record<number, number>,
      /** 사다리 가드 목표 (GDD 7-16 v6.445, 레벨 디자인 v3 ⑩장 코딩 F — npm run balance -- --only=ladder): 칸마다 대표 몸 × 그 칸 권장 스테이지 노멀 — 일반 처치 초 · 강적 승률 · 챕터 보스 승률,
       *  칸 사이 = 앞 칸 스테이지에서 다음 칸 몸 강적 처치 −step.time 또는 승률 +step.win. known = 조정 3회 뒤 '목표 미달'로 기록한 칸:목표 (경고 대신 한 줄) */
      ladder: {
        normalSecs: [12, 18] as [number, number],
        elite: [0.7, 0.85] as [number, number],
        boss: [0.55, 0.7] as [number, number],
        step: { time: 0.15, win: 0.15 },
        // C.900: 'L3:elite' 추가 — 3단계 대표 몸의 3-1 강적 89%(목표 70~85%): 1~3챕터는 이어 깨기 계단(scripts/c903-story-stairs.ts — 3-1 첫 시도 30%대)에 맞춰 강적 공격을 더 올리지 않음
        // C.903: 'L1:boss' 추가 — 1-4 R 62 → 58(마스터BA '직전 화 + 흡수 2~3개·이어 깨기 약 80%') 뒤 1단계 대표 몸의 1-4 챕터 보스 92%(목표 55~70%): 1챕터는 이어 깨기 계단 목표가 우선
        // C.906: 'L2:normal'·'L2:elite'·'L3:boss' 추가 — 2챕터 R 2-1 77 → 73 … 2-7 126 → 112(마스터BA '이어 깨기 첫 시도 ≥ 약 50%') 뒤 2단계 대표 몸 2-3 일반 11.6초(목표 12~18초)·강적 91% · 3단계 대표 몸 2-7 챕터 보스 96%(목표 55~70%): 2챕터도 이어 깨기 계단 목표가 우선
        // C.908: 'L4:elite' 추가 — 물리 몸 피해 배율 상향 뒤 갓 4단계 대표 몸 3-10 강적 85 → 88%(목표 70~85%): 3챕터 강적 공격(1.2)은 이어 깨기 계단(3-1 첫 시도 30%대) 때문에 더 올리지 않음
        known: ['L1:elite', 'L1:boss', 'L2:normal', 'L2:elite', 'L3:elite', 'L3:boss', 'L4:elite', 'L9:step', 'L11:step', 'L12:step', 'L13:step', 'L12:normal', 'L13:normal'] as readonly string[],
      },
      /** 다른 콘텐츠 재배치 (GDD 6-16·11-2 v6.445, 레벨 디자인 v3 코딩 F — 기획D ③장 '다른 콘텐츠', 전부 provisional): ★ 대신 스테이지와 같은 축 R(적 기준 능력치)·A(공격 지수).
       *  tower: 층 R = R1 × growth^((층−1)/(층 수−1)) — 10층 ≈ 2-4 · 20층 ≈ 3-5 · 30층 ≈ 4-4 · 40층 ≈ 6-1 · 50층 ≈ 8-12. A = aFrom 층까지 1, 그 위 aTop 까지 로그 보간.
       *  daily: 요일던전 8단계 = 그 스테이지(노멀) R·A. diffs: 보스전·토벌전 쉬움·노멀·어려움 = R 배율(A > 1 이면 A 도) · 보상 배율.
       *  bossRush·raid: 권장(노멀) = 그 스테이지 R·A — 그랜드 피셔 2챕터 · 뱌쿠야 3챕터 끝 · 우르키오라 4~5챕터 · 아이젠 6챕터 · 긴죠 7~8챕터(노력치 최대) · 유하바하 = 벽 유지(wall) /
       *  정령정 4챕터 · 웨코문도 5챕터 · 왕건 7챕터 · 카라쿠라 8챕터 앞 · 천년혈전 = 벽 유지.
       *  rank: 번호 쟁탈전 No.10 R bottomR → No.1 R topR (번호 사이 로그 보간), A = 1 → topA (로그 보간) */
      content: {
        tower: { R1: 45, growth: 13.3 }, // v6.446: 층 = 곡선 R 에 가장 가까운 스테이지의 R·A (옛 aFrom 40 · aTop 3.0 철회 — 8챕터 A 재측정 뒤 50층이 8-3 수준이 됐다)
        /** 다른 콘텐츠용 스테이지 R 고정표 (C.903, GDD 6-16 v6.616 — 마스터BA: 스토리 개편이 다른 콘텐츠를 바꾸지 않게): 탑 층·요일던전·보스전·토벌전·무한 모험 바닥·'세기 ≈ 스테이지' 표시는
         *  스토리 스테이지 R 대신 여기 값(C.900 전 1~3챕터 R)을 쓴다. 없는 스테이지(4챕터부터) = 스테이지 표 그대로. A 는 스테이지 표 */
        refR: {
          '1-1': 42, '1-2': 46, '1-3': 50, '1-4': 55,
          '2-1': 58, '2-2': 62, '2-3': 67, '2-4': 72, '2-5': 78, '2-6': 84, '2-7': 90,
          '3-1': 95, '3-2': 101, '3-3': 108, '3-4': 115, '3-5': 123, '3-6': 131, '3-7': 140, '3-8': 149, '3-9': 159, '3-10': 170,
        } as Readonly<Record<string, number>>,
        daily: ['1-3', '2-7', '3-7', '3-10', '4-6', '5-6', '6-4', '7-5'] as readonly string[],
        diffs: { easy: { R: 0.85, reward: 0.7 }, normal: { R: 1, reward: 1 }, hard: { R: 1.2, reward: 1.5 } } as Record<'easy' | 'normal' | 'hard', { R: number; reward: number }>,
        bossRush: { 'br-grand-fisher': '2-7', 'br-byakuya': '3-10', 'br-ulquiorra': '5-1', 'br-aizen': '6-5', 'br-ginjo': '8-3', 'br-yhwach': '8-12' } as Record<string, string>,
        raid: { 'raid-seireitei': '4-7', 'raid-hueco': '5-6', 'raid-oken': '7-5', 'raid-karakura': '8-1', 'raid-tybw': '8-12' } as Record<string, string>,
        /** holderScale = 번호 보유자 체력·공격 배율 (사다리 가드 — 보유자 데이터는 ★4 강적 설계라 statBias 1.35~1.48: ×1 이면 No.10 갓 4단계 11% · No.1 등급 상 0%, 조정 2회 스윕 ×0.4~0.8 → 0.57(No.10 56%) → 0.55) */
        rank: { bottomR: 200, topR: 575, topA: 2.6, holderScale: 0.55,
          /** 번호별 추가 배율 [1번 … 10번] (GDD 11-2 상대 규칙, provisional): 규칙마다 어려움이 달라 체력·공격으로 맞춘다 — 번호가 올라갈수록 승률이 내려가게 (scripts/rank-rules-check.ts) */
          rankHp: [2, 2, 1.6, 1.6, 1, 2.3, 1.3, 1, 1.6, 1] as readonly number[],
          rankAttack: [0.77, 0.43, 0.7, 1, 0.49, 0.4, 0.71, 0.89, 0.86, 1.02] as readonly number[] },
        /** 보스전 보스 추가 배율 (사다리 가드): 그랜드 피셔 = 성향 없는 입문 보스라 2단계 몸 노멀 ×1 0% → ×0.6 61% (나머지는 숨은 피해 성향 '문턱 아래 약 30%' 설계 그대로) */
        bossRushScale: { 'br-grand-fisher': 0.6 } as Record<string, number>,
      },
      /** 끝방 보스 확률 (GDD 6-17 v6.430, 사용자 2026-12-08 "보스방을 미리 정해놓는게 아니라, 모험3회차? 4회차부터는, 모험 끝방에서 보스 나올 확률이 n만큼 생기는거야. … 한 7회차 가면 90% 확률로 나오고" · 값 확정 "5바퀴 65% 6바퀴 80%으로 ㄱㄱ" — 사용자 지정, provisional 아님):
       *  [n] = 한 모험 안에서 n+1 번째 바퀴(미로 한 판 = 출발 → 끝방)의 끝방 보스 확률 (v6.463 무한 모드 전용 — 옛 '모험 사이 회차' 기준 철회). 표보다 뒤 바퀴는 마지막 값 */
      bossChanceByRun: [0, 0, 0.15, 0.3, 0.65, 0.8, 0.9, 1] as readonly number[],
      /** 챕터 적 풀 (GDD 6-7 v6.442, C.712 — 마스터AW 2026-12-08 결정, 사용자 "레벨 디자인은 너가 잡아라", provisional. 레퍼런스: 슬레이 더 스파이어 막마다 적 풀 교체·다키스트 던전 지역별 적 군).
       *  챕터 번호 → 패턴 가중치(일반 basic·swift·sturdy / 강적 heavy-chain 연속 강공격·stance 방어 자세+반격·heavy-seal 강공격↔봉인 — 풀 표 minLap 무시) ·
       *  강적 몸 배율(eliteBodies.json 몸 id → ×, 없으면 1 — 일반 적은 모두 덩치라 몸 배율 없음) · 혈·독·허무 가중(있으면 문턱 없이 이 배율로 나옴) · 먹이 굴림 배율(forest = 1 → 8챕터 1.3).
       *  없는 챕터(1~3) = 사냥터 풀 그대로 */
      chapterPools: {
        4: { patterns: { basic: 40, swift: 40, sturdy: 20, 'heavy-chain': 50, stance: 25, 'heavy-seal': 25 }, bodies: { beast: 3, wraith: 3, serpent: 3 }, food: 1 },
        5: { patterns: { basic: 30, swift: 20, sturdy: 50, 'heavy-chain': 25, stance: 50, 'heavy-seal': 25 }, bodies: { brute: 3, onearm: 3, beast: 3 }, food: 1.075 },
        6: { patterns: { basic: 25, swift: 50, sturdy: 25, 'heavy-chain': 25, stance: 25, 'heavy-seal': 50 }, bodies: { spiky: 3, speed: 3, spider: 3 }, food: 1.15 },
        7: { patterns: { basic: 30, swift: 30, sturdy: 40, 'heavy-chain': 1, stance: 1, 'heavy-seal': 1 }, bodies: {}, food: 1.225 },
        8: { patterns: { basic: 1, swift: 1, sturdy: 1, 'heavy-chain': 1, stance: 1, 'heavy-seal': 1 }, bodies: { wraith: 3, serpent: 3, spider: 3 }, special: 0.5, food: 1.3 },
      } as Record<number, { patterns: Record<string, number>; bodies: Record<string, number>; special?: number; food: number }>,
      /** 챕터 보스 스테이지(★) 어려움 첫 클리어 추가 보상 (v6.442, C.712 — 레퍼런스: 로스트아크 첫 클리어 보상): 장신구 등급·옵션 줄 수 */
      hardBossFirstGear: { kind: 'accessory', grade: 'epic', lines: 1 },
      /** 해방·장비 권장 안내 (GDD 6-8 v6.648, C.930 — 사용자 2026-12-21 "추천안대로 진행" 검수504 결정 C): 이 챕터부터 스토리 스테이지 창 권장 줄에 '해방·장비 권장' 한 줄 (provisional) */
      gearHintFromChapter: 6,
      /** 스테이지 영옥 (C.840, GDD 6-1 v6.555 — 사용자 2026-12-14 "영옥은 모험으로 안나오고, 그냥 스테이지 클리어할 때만 무조건 1개임. 보스까지 잡을 떄."):
       *  스테이지 클리어(목적지 보스 처치 후 귀환) 때마다 perClear 개 — 노멀·어려움 같고, 이미 깬 스테이지를 다시 깨도 준다(반복 지급 = provisional). 옛 '노멀·어려움 첫 클리어 각 1 한 번만' 대체 */
      jade: { perClear: 1 },
      /** 챕터 보스 첫 처치 영옥 (C.735, GDD 6-2 v6.465 — 마스터AW 결정 2026-12-09, 옛 스토리 장 첫 완주 영옥 5·5·(5+10) 을 옮김, provisional): 일반 갈래 그 챕터 마지막 스테이지 첫 클리어, 트랙마다 한 번. 4~8챕터 없음 */
      chapterBossJade: {} as Record<number, number>, // C.840: 비움 — 영옥은 스테이지 클리어 1개뿐 (옛 1·2·3챕터 5·5·15)
    },
    /** 도전의 탑 (GDD 36장 → 6-16 v6.445, C.85 · 레벨 디자인 v3 코딩 F): 한 층 = 전투 한 판. 층 세기 = 스테이지와 같은 축 R·A(adventure.content.tower — 층 R 45 × 13.3^((층−1)/49), 50층 A 3.0).
     *  보통 층 = 일반 적, eliteEvery 배수 = 강적(× eliteScale), bossEvery 배수 = 보스(bossFloors, 없는 보스 id 는 fallbackBoss, × bossScale).
     *  보상은 첫 클리어만: 골드 goldPerStar × ★(층 R 의 ★ 별칭), 강적 층(5의 배수) 먹이 1, 보스 층 영옥 bossJade + 칭호, accessoryFloors 층 영웅 장신구 1개(무작위 옵션 1줄), 마지막 층 영옥 finalJade 추가.
     *  옛 ★ 구간 배율(bandSize·perFloorInBand·perFloorByBand·bossScaleByBand·eliteScaleByBand·finalFloorBonus 0.9)은 코딩 F 에 삭제 — 층 R 곡선이 대신한다 */
    tower: {
      floors: 50,
      /** 강적 층 배율 (사다리 가드 'ladder' 탑 줄 — 15층 2단계 67% · 25층 갓 4단계 89% · 35층 해방 81% · 45층 등급 상 52%) */
      eliteScale: 1.3,
      /** 강적 층마다 덮어쓰기 (C.908 후반 밸런스 — bossScaleByFloor 와 같은 꼴, provisional): 25층(≈3-9, 갓 4단계 몸) ×1.3 = 100%(가드 40~97%) */
      eliteScaleByFloor: { 25: 1.5 } as Record<number, number>,
      /** 보스 층 배율 (bossScaleByFloor 에 그 층이 있으면 그것) */
      bossScale: 1,
      /** 20층 canyon-king(★4 설계 보스, 졸개 기믹) = 3단계 몸 ×1 6% → ×0.7 50% (조정 1회 스윕 0.55~0.7) · 50층 = 아래 */
      bossScaleByFloor: { 20: 0.7, 50: 0.54 } as Record<number, number>, // 50층(v6.446, 8-12 R·A = A 44) = 초월자 6 몸 ×1 11% · ×0.5 70% · ×0.52 59% · ×0.55 48% → 0.52 (목표 55~70%, 8-12 챕터 보스 ×0.55 와 같은 자리)
      eliteEvery: 5,
      bossEvery: 10,
      bossFloors: { 10: 'sand-maw', 20: 'canyon-king', 30: 'forest-lord', 40: 'sand-maw', 50: 'forest-lord' } as Record<number, string>,
      fallbackBoss: 'sand-maw',
      reward: { goldPerStar: 250, eliteFood: 'hearty', bossJade: 3, finalJade: 10, accessoryFloors: [10, 20, 30, 40, 50] as readonly number[] },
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
      resets: { 'ev-reset-1': { price: 1250, step: 1 }, 'ev-reset-10': { price: 10000, step: 10 } } as Record<string, { price: number; step: number }>,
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
    specialDungeon: {
      resetWeekday: 1,
      resetHourKst: 5,
      // 이전(C.427): weekly { entries 3(주), battles, enemyScale 1, material [3,5,8,12], goldPerStar 30 } — C.564 에 daily 로 바뀜. 던전·보스마다 세던 하루·주 횟수(daily.entries·boss.entries)는 입장권 tickets 로 대체(GDD 6-16 v6.248)
      /** 입장권 3종 (GDD 6-16 v6.248, 트랙마다): 요일던전권 = 매일 refill 장까지 채움 · 보스전권·토벌전권 = 매주 월요일 refill 장까지 채움(쌓이지 않음) + 상점 기타 탭 price 골드(산 것은 상한 없이 쌓임) */
      tickets: {
        daily: { refill: 2, price: 2500 },
        boss: { refill: 3, price: 7500 },
        raid: { refill: 2, price: 12500 },
      },
      daily: {
        battles: ['normal', 'normal', 'elite'] as readonly ('normal' | 'elite')[],
        enemyScale: 1,
        /** 단계마다 적 체력·공격 배율 (코딩 F 사다리 가드 — 그 단계 기준 스테이지 칸 몸 한 입장 승률 85% 목표, provisional): ×1 이면 1단계 83% · 2단계 19% · 3단계 26% · 4단계 46% · 5단계 86% · 6단계 90% · 7단계 100% · 8단계 92%
         *  (3판 연속·체력 이어감이라 스테이지 한 판보다 어렵다 — 2~4단계 강적이 끝 판). 조정 1회 스윕 ×0.6~1 */
        levelScale: [0.95, 0.72, 0.76, 0.82, 1, 1, 1.1, 1] as readonly number[],
        /** 요일표 (GDD 6-16 v6.248, 0 = 일요일): 일요일 = 전부, 월~토 3개씩 */
        days: {
          0: ['soul', 'shard', 'essence', 'gold', 'gear', 'accessory', 'gearMat'],
          1: ['soul', 'gold', 'gear'],
          2: ['shard', 'accessory', 'gearMat'],
          3: ['essence', 'gold', 'gear'],
          4: ['soul', 'accessory', 'gearMat'],
          5: ['shard', 'gold', 'gear'],
          6: ['essence', 'accessory', 'gearMat'],
        } as Readonly<Record<number, readonly string[]>>,
        material: [3, 5, 8, 12, 15, 18, 22, 26] as readonly number[], // 코딩 F (GDD 6-16 v6.445): ★1~4 → 8단계(1~4단계 = 옛 ★1~4 값, 5~8단계 +20% 안팎씩)
        goldPerStar: 750,
        gold: { goldPerStar: 3750 },
        gear: { kinds: ['armor'] as readonly 'armor'[], grades: 'elite' }, // C.657 (GDD 9-1 v6.384 신발 삭제) — 옛 ['armor', 'shoes'] · C.583 무기는 아이템이 아님
        accessory: { grades: 'elite' },
        gearMat: { count: [2, 3, 5, 7, 8, 10, 12, 14] as readonly number[], materials: [4, 6, 9, 12, 14, 16, 19, 22] as readonly number[] }, // 코딩 F: 8단계 // C.663: materials 2·3·5·7 → 4·6·9·12 (대장장이 재료 — 기획 초안 7장 제안, provisional) // C.583 (GDD 9-1 v6.269): count = 제련석 n개 · C.589 (GDD 6-16 v6.289 사용자 "제련석이랑 다른 장비 재화주면 되지"): materials = 재료 22종 중 무작위 n개(C.564 옛 개수 그대로, provisional)
      },
      /** 토벌전 (C.566, GDD 6-16 v6.246 — provisional): 보상 = 보스전 보상 × rewardMult + 장비 1개(등급표 = gear.dropGrades[gearGrades], ★ = 고른 ★) */
      raid: { rewardMult: 1.5, gearGrades: 'boss' },
      boss: {
        enemyScale: 1,
        // 이전(C.427): ownerBoss 'forest-lord' · ownerScale 1.2 (탑의 주인 다시 싸우기) — C.565 에 보스전 목록에서 빠짐. 보스마다 추가 배율은 data/bossRush scale
        materialEach: [2, 3, 5, 7] as readonly number[],
        goldPerStar: 1500,
        /** 제련석 (C.583, GDD 9-1 v6.269 — provisional): 보스전 ★ 별 개수. 토벌전 = × raid.rewardMult */
        refineEach: [1, 2, 3, 4] as readonly number[],
      },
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
    /** 특성 상점 탈착 특성 (GDD 150장 3·4, C.227, provisional — 사용자 초안 오면 교체): 골드 가격 · 효과(dealt 주는 피해 +, taken 받는 피해 −, maxHp 최대 체력 +, blockCrit 블록 치명 +%p).
     *  한 번 사면 계속 보유(중복 구매 없음), 진화 특성과 같은 특성 칸의 빈 칸에 끼운다 */
    /** 뽑기 상점 (C.662, 사용자 2026-12-05 "특성 상점을 가챠 상점으로 바꾸고 특성도 뽑기로", provisional): 특성 뽑기 한 번 골드 — 아직 없는 탈착 특성 중 고르게 무작위 1개 */
    gacha: {
      traitDrawPrice: 100000,
      /** 각인석 뽑기 (C.931, GDD 5-3 v6.649 — 사용자 2026-12-22 "각인석 뽑기 추가", provisional): 1회 값 · 등급 확률(%). 효과 6종은 같은 확률 */
      engraveDraw: { price: 100000, grades: { normal: 70, rare: 22, epic: 7, legendary: 1 } as Record<string, number> },
      /** 펫 공통 특성 뽑기 (GDD 5-3 — 사용자 2026-12-22 "펫 공통특성도 가챠상점에 추가해. 1뽑 1만원으로"): 1회 값. 종류는 같은 확률, 가진 종류 = 강화 +1, +10 인 종류는 빠짐(provisional) */
      petTraitDraw: { price: 10000 },
      /** 뽑기 종류(품목 kind) → 내는 재화. 'gold' = 골드 · 'jade' = 영옥 — 여기만 바꾸면 값·부족 문구·차감·기록이 따라간다 (C.931) */
      currency: { tileDraw: 'gold', traitDraw: 'gold', engraveDraw: 'gold', petTraitDraw: 'gold' } as Record<string, 'gold' | 'jade'>,
    },
    traitShop: {
      sharpen: { price: 20000, dealt: 0.05 },
      shell: { price: 20000, taken: 0.05 },
      tough: { price: 22500, maxHp: 0.08 },
      focus: { price: 22500, blockCrit: 0.05 },
    } as Readonly<Record<string, { price: number; dealt?: number; taken?: number; maxHp?: number; blockCrit?: number }>>,
    /** 아란칼화 / 만해 구상화 (GDD 126장 3, C.220): 미니게임이 정해질 때까지 보스전으로 임시 — 상대 보스·★ (provisional) */
    ascension: { bossId: 'forest-lord', difficulty: 4 },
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
        earth: { thornsReturn: 1.9, thornsThreshold: 0.035, thornsThresholdTier3: 0.01, thornsReturnTier3: 1.8 }, // C.705: thornsReturnTier3 2.08 → 1.8 (체인3 적 행동 지연 삭제 뒤 3단계 강적 흙 시간당 클리어 +14.5% → +10.2%, 가드 ±11%) · // C.636 PRD(GDD 7-4 v6.360) 뒤 3단계 일반 시간당 클리어 −9.8% → −10.7% — 3단계만 되갚기 1.9 → 2.08·문턱 0.015 → 0.01 (2.1 이면 강적 +10.1%) · // C.615 3단계 문턱 0.035 → 0.015 (3단계 일반 시간당 클리어 −10.2% → 범위 안 — 짧은 일반 판 끝에 남아 버려지던 몫. 4단계는 0.035 그대로) · 되갚기: C.603(GDD 7절 v6.295 시작 블록·줄 — 3단계 일반 처치 +14.5%·4단계 물리 강적 +16.4% → 범위 안) 1.2 → 1.9 · 문턱 0.08 → 0.035 · C.584 되돌림 0.6 → 0.85 · C.590(v6.284·v6.285, 3단계 강적 처치 +15.4% · 일반 시간당 클리어 −10%↓ → 범위 안) 0.85 → 1.2 · 문턱 최대 체력 20% → 8%(짧은 판에서도 터지게)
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
      damageByElement: { fire: 0.72, earth: 0.95, blood: 1.1, thunder: 0.95, water: 0.88 } as Record<string, number>, // C.908 (후반 밸런스 — 몸 탓 칸): 뇌 0.76 → 0.88(물공 6속성 뇌 ★4 강적 57% vs 5속성 평균 76% · 콜리브리 −17·섬뢰각 −28) · 물 0.76 → 0.84(라나 −21)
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
          shinigami: { every: 2, perBlock: 0.028, perBlockGrow: 4, startBlocks: 2, release: { every: 1 } }, // C.615 전투 시작 블록 2개(저절로 안 생기는 몸이라 C.603 시작 블록 3개를 못 받아 기여 −18% — 3개면 모양 넓이 +11%로 넘쳐 2개, 기여 −7%) // C.530 perBlockGrow 2.5 → 4 (간격 0.6초 기준 — 고점 유지)
          /** 호로 마르티요 (C.503): 평타 every 대마다 적 찢김 +1(최대 max), 1당 평타 피해 +perStack. 블록 → 체인 수만큼 소모, 1당 그 블록 + 평타 flatPer 회분. 레스렉시온 = 2대마다·최대 8 */
          hollow: { every: 3, max: 5, perStack: 0.018, flatPer: 0.45, perStackGrow: 88, release: { every: 2, max: 8 } }, // C.530 perStackGrow 80 → 88 (간격 0.6초 기준)
        },
        /** 사신 노도: 수 블록마다 seconds 초 평타 치명 +perStack(최대 max, 스택마다 따로), 평타 every 회마다 특수 블록 '노도 연격'(평타 hits 회 즉시, 각 +bonus). 만해 = 8초·+6%p·스택당 치명 피해 +5% */
        't4:water:physical': {
          shinigami: { perStack: 0.02, seconds: 5, max: 5, every: 6, hits: 2, bonus: 0.3, critDmgPerStack: 0.25, perStackGrow: 3.2, hitsGrow: 2, release: { seconds: 8, perStack: 0.06, critDmgPerStack: 0.18, perStackGrow: 0.14 / 0.06 - 1 } }, // C.528 perStackGrow 2.5 → 4·hitsGrow 1.5 → 2.5 (요구 스탯 공속 몰기 측정 — 노력 곡선·고점) · C.530 → 3.2·2 (간격 0.6초 기준 — 넓이 +14% → +8%)
          /** 호로 라나 (C.503): 블록 1번 = 물 스택 1(seconds 초, 스택마다 따로), 스택당 평타 치명 +perStack(최대 max). 레스렉시온 = 8초·최대 8 */
          hollow: { perStack: 0.02, seconds: 5, max: 6, perStackGrow: 20, release: { seconds: 8, max: 8 } },
        },
        /** 사신 봉수대: 평타 every 대마다 봉화 1(봉화당 평타 추가 피해 +perBeacon), 봉화 need 개 → 다음 평타 '봉수 폭렬' = 적 방어 pierce 무시(막기 반격과 같은 50% — 100% 면 나눗셈이 0) + 바의 불 블록 1개당 +perFire, 그 뒤 봉화 0. 만해 = 필요 4·봉화당 +7.5% */
        't4:fire:physical': {
          shinigami: { every: 3, perBeacon: 0.016, need: 5, pierce: 0.5, perFire: 0.06, fireGrow: 5, ...FIRE_BURN, release: { need: 4, perBeacon: 0.02 } }, // C.638 + 불 공통 화상 스택
          /** 호로 소로 (C.503 → C.536 재설계, GDD 8-7 v6.196 사용자 "여우불일 때 블록쓰면 화상 … 여우불 1개당 효과 … 5개이상+화상이면 더 더 쎄지는거로" — provisional):
           *  평타마다 여우불 1(seconds 초, 하나씩 따로). 여우불 1개 이상일 때 불 블록 → 적 화상(burnSeconds 초, 걸린 적이 받는 피해 +여우불 개수 × burn, 다시 걸면 시간 새로·% 큰 쪽).
           *  여우불 need 개 이상 + 적이 이미 화상 → 센 화상(여우불 개수 × burnBoost = burn × 강화 배율). 레스렉시온 = 여우불 3초 · 1개당 값 위 */
          hollow: { seconds: 2.5, need: 5, ...FIRE_BURN, foxBurn: 1, foxBoost: 2, burnPct: 0.01, burnGrow: 3, release: { seconds: 3, burnPct: 0.015 } }, // C.638 화상 = 불 공통 스택(여우불 1개당 화상 foxBurn, 센 화상 foxBoost, 1스택당 burnPct × (1 + burnGrow × 노력치)) — 옛 6초 버프 '받는 피해 +여우불 개수 × 0.5%(×(1+10×노력치))' 대체 // C.625 화상 기울기 18 → 10 (새 측정 넓이 +19% → +15%) // 여우불 2.5초 = C.507 사용자 "2.5초에 5스텍" · 5개 = 사용자 11-23 "여우불은 5개로 하라고 건들지말고"(강화 문턱) · C.536: 옛 burnGrow 48(노력치 기울기)·문턱 5개 → 여우불 개수 비례(공속이 빠를수록 많이 쌓임)
        },
        /** 사신 반석: 평타 간격 ×slow(slowCut = 1 − slow, 둘이 같아야), 흙 블록 생길 때 방어막 +perSpawn(상한 cap), 방어막 1%당 평타 +perShield, 흙 블록 → 방어막 체인 수×cutPerChain 삭제. 만해 = 막은 피해 × storedMult 를 끝날 때 */
        't4:earth:physical': {
          shinigami: { slow: 1.15, slowCut: -0.15, perSpawn: 0.03, cap: 0.3, perShield: 0.006, cutPerChain: 0.05, storedMult: 1.4, perShieldGrow: 16, ...EARTH_QUAKE, quakeMult: 0.1 }, // C.584 perShield 0.015 → 0.021·storedMult 1 → 1.4 + 지각 파열 · C.590(v6.284·v6.285): perShield 0.021 → 0.006·perShieldGrow 6 → 16(다 키운 값 0.102 그대로) · perSpawn 0.04 → 0.03 · 지각 파열 ×0.1 (모양 넓이 −12% = 목표 미달 경고, scripts/lib/evoProfile EVO_PROFILE_KNOWN)
          /** 호로 에스카라바호 (C.503, evo-picks 그대로): 전투 시작 보호막 최대 체력 shield, 있는 동안 평타 +basicBonus, 깨지면 regrow 초 뒤 다시(평타마다 cut 초 당김). 레스렉시온 = 보호막 20%(시작 때 남아 있으면 20% 로 채움)·깨질 때 깨진 양만큼 적에게 */
          hollow: { shield: 0.2, basicBonus: 0.06, regrow: 12, cut: 0.5, bonusGrow: 15, breakMult: 1.4, ...EARTH_QUAKE, quakeMult: 0.3, release: { shield: 0.28 } }, // C.528 bonusGrow 5.5 → 9 · C.530 → 6.5 · C.584 basicBonus 0.15 → 0.2·bonusGrow 4.5·레스렉시온 갑각 반격 ×1.4(breakMult) + 지각 파열 · C.590(v6.284·v6.285): basicBonus 0.2 → 0.06 · bonusGrow 4.5 → 15(다 키운 값 0.96 — 노력 곡선 유지) · 지각 파열 ×0.3
        },
        /** 사신 섬뢰각: 뇌 블록 → 다음 평타 체인 수×perChain 대 분신(같은 피해). 만해 = ×5 */
        't4:thunder:physical': {
          shinigami: { perChain: 1, release: { perChain: 5 } },
          /** 호로 콜리브리 (C.503): 평타마다 날갯짓 +1, 1당 평타 간격 −perStack(최대 −maxCut, 스택 상한 maxStacks), 블록 쓰면 절반. 레스렉시온 = 안 줄어듦·최대 −45% */
          hollow: { perStack: 0.015, maxStacks: 15, maxCut: 0.6, perStackGrow: 36, release: { maxStacks: 23, maxCut: 0.6 } }, // C.530 perStackGrow 28 → 36 (간격 0.6초 기준 — 노력치 이득 15% 문턱)
        },
        /** 사신 천평환: 특성 offenseMax(평타·블록 = 공격력·지능 중 높은 쪽) + 블록은 평균(blockAverage 2 = 평균). 만해 = 기본 해방 강화만 */
        't4:normal:mixed': {
          shinigami: { blockAverage: 2 },
          /** 호로 에스칼레라 (C.503, v6.133 블록 피해 증가 없음): 블록 → seconds 초 평타 피해 +체인 수×perChain(큰 쪽 갱신). 레스렉시온 = 6초·×12% */
          hollow: { seconds: 3, perChain: 0.05, stepGrow: 20, stepSecondsGrow: 3, release: { seconds: 6, perChain: 0.1, stepGrow: 2.1 / 0.1 - 1, stepSecondsGrow: 16 / 6 - 1 } },
        },
        /** 사신 연우: 2체인 streak 번 연달아 → 물·귀 블록 made 개 + 장마 +1(최대 max), 장마 ≥1 이면 3체인 치명 +crit·치명 피해 +critDmg, 3체인 → 장마 −1. 체인 배율 c1/c2/c3. 만해 = 3체인이 안 줄임·최대 5 */
        't4:water:special': {
          shinigami: { streak: 2, made: 3, max: 3, crit: 0.2, critDmg: 0.4, c1: 0.8, c2: 1.8, c3: 3.2, critGrow: 0.5, critDmgGrow: 1, release: { max: 5 } }, // C.621 3체인 ×4.4 → ×3.2 · 치명 기울기 1 → 0.5 · 치명 피해 2 → 1 (모양 넓이 +24% → +19%)
          /** 호로 니에블라 '물안개 잔상' (C.503): 체인 2 블록 치명 +crit2·체인 3 +crit3, 치명 블록 → 잔상(1체인) 바 끝. 레스렉시온 = 보너스 2배 */
          hollow: { crit2: 0.02, crit3: 0.04, critGrow: 2, release: { crit2: 0.03, crit3: 0.09, critGrow: 1.5 } }, // C.625 치명 기울기 5 → 3 (새 측정 넓이 +19% → +15%) · 해방 기울기 2 → 1.5 (다 키운 해방 ≤ 다 키운 평소 ×2, C.527)
        },
        /** 호로 루시에르나가 '꾀는 불빛' (C.503): 1체인 → 불빛 +1(최대 max, 영구), 3체인 → 불빛 전부 소모, 1개당 위력 +perGlow·화상 burnPerGlow 초(+burn). 레스렉시온 = 최대 5·2체인도 소모 */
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
          hollow: { s1: 0.02, s2: 0.04, s3: 0.07, shieldSeconds: 2, endMult: 2.4, shieldGrow: 3, shieldCap: 1, ...EARTH_QUAKE, release: { shieldSeconds: 3, endMult: 9 } }, // C.625 기울기 6 → 3 (새 측정 넓이 +27% → +15%, 노력 곡선 유지) · C.621 기울기 21.5 → 6 (모양 넓이 +42% → +16% — 다 키운 방어막이 넘침) · C.528 shieldGrow 6 → 14 · C.584 남은 방어막 ×4 → ×6·레스렉시온 ×6 → ×9 + 지각 파열 · C.590(v6.284) ×6 → ×4.5
        },
        /** 사신 공화(히든 허무형): 바 맨 앞 fixed 칸 허무 블록, 3체인 within 초 안 streak 번 → 허무 +1(C.517 표시 이름 공허 → 허무)(원정 유지, 최대 stackMax), 2개당 블록 처형선 +perTwo(최대 lineMax). 만해 = 기본 해방 강화만 */
        /** 실패형 (C.643, 사용자 12-03 "둔도는 … 블록이나 평타가 n%확률로 실수!하면서 빗나가는거 … 아라포는 체력이 존나 약한 컨셉. 평타 n대, 혹은 블록 당 지치는거지 … 클리어 평균값 맞춰서" — provisional):
         *  사신 둔도 = 평타 basicMiss 빗나감 · 블록 blockMiss 체인 −1(1체인 빗나감) · 평타 +power · 블록 +bpower / 호로 아라포 = 최대 체력 hpCut · 평타 1·블록 perBlock 지침, tiredMax 면 restSeconds 초 쉼 · 평타 +power · 블록 +bpower.
         *  목표 = 클리어 평균(넓이)을 일반 4단계(같은 단계·같은 타입 중앙값) ±5% */
        'h4:fail': { hollow: { hpCut: -0.4, hpLow: 0.4, perBlock: 2, tiredMax: 12, restSeconds: 3, power: 1.15, bpower: 0.95 }, shinigami: { basicMiss: 0.15, blockMiss: 0.12, power: 1.1, bpower: 1.1 } },
        'h4:void': {
          shinigami: { fixed: 2, streak: 2, within: 1, stackMax: 60, perTwo: 0.01, lineMax: 0.3 },
          /** 호로 나다 (C.503, 히든 허무형 — 해방 = 기본 강화만): 블록 → seconds 초 평타 피해 +체인 수×perChain(갱신). 바 bar 칸 가득인 동안 every 초마다 평타 처형선 +perLine(전투 동안, 최대 maxLine) */
          /* C.531 (GDD 8-8 v6.160 ③): 오리지널 블록 '적막 블록' — 쓰면 silenceSeconds 초 동안 평타 처형선 +silenceLine (피해 없음) */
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
          hollow: { hits1: 1, hits2: 3, hits3: 5, crit: 0.2, max: 10, critGrow: 2, release: { crit: 0.35, max: 15, critGrow: 0.9 / 0.35 - 1 } },
        },
        /** 사신 천일야장도: 불 블록 → 다음 평타 체인 수×perChain 대 불칼(블록 1단계 피해 × bladePower 불), 최대 maxBlades. 만해 = 불칼 평타 화상(burnSeconds 초, 받는 피해 +burnPct)·최대 20 */
        't4:fire:mixed': {
          shinigami: { perChain: 2, bladePower: 0.09, maxBlades: 12, ...FIRE_BURN, bladeBurn: 1, release: { maxBlades: 20, bladeBurn: 2 } }, // C.638 만해 불칼 평타 → 화상 스택 +bladeBurn(옛 8초·+8%) · 불칼 0.1 → 0.09 (불 공통 화상 +1 몫 — 모양 넓이 +10.1% → 안)
          /** 호로 브라사 (C.515): 화상 1번마다 seconds 초 열기 1(스택마다 따로, 최대 max) — 1당 자기 블록(불·교) 생성 확률 +spawnPer p·주는 피해 +dealtPer. 해방 = 기본 강화만.
           *  화상 = 불 블록을 쓰면 공용 화상(SHARED_BURN — 석양홍과 같은 8초·+8%, C.517 마스터 11-21. 옛 C.515 = 소로 값 6초·+10%) (provisional) */
          hollow: { ...FIRE_BURN, burnPerChain: 1, seconds: 3, max: 5, spawnPer: 0.1, dealtPer: 0.008, dealtGrow: 20 }, // C.638 화상 = 불 공통 스택(체인당 +burnPerChain) — 옛 SHARED_BURN // C.625 열기 피해 기울기 30 → 20 (새 측정 넓이 +12% → +11%)
        },
        /** 사신 태산압정: 블록 → 방어막 +체인 수×perChain(상한 cap), 방어막 있는 동안 평타에 흙 추가 피해 +extra. 만해 = 체인당 6%·+30% */
        't4:earth:mixed': {
          shinigami: { perChain: 0.025, cap: 0.15, extra: 0.2, ...EARTH_QUAKE, quakeMult: 1, release: { perChain: 0.06, extra: 0.45 } }, // C.584 흙 추가 피해 +20% → +30%·만해 +30% → +45% + 지각 파열 · C.590(v6.284·v6.285) 평소 +30% → +20% · 방어막 체인당 4% → 3% · 지각 파열 ×1 (혼합 보스 시간당 클리어 +32% → 범위 안)
          /** 호로 토르투가 (C.515): 블록 → 방어막 체인 수×perChain(shieldSeconds 초, 상한 shieldCap = 최대 체력), 방어막이 막은 피해 × reflect 반사(강공격 제외). 레스렉시온 = 반사 100% */
          hollow: { perChain: 0.025, shieldSeconds: 3, reflect: 0.81, reflectGrow: 4.95 / 0.81 - 1, shieldCap: 1, ...EARTH_QUAKE, quakeMult: 1, release: { reflect: 3, reflectGrow: 9.9 / 3 - 1 } }, // C.584 반사 0.4 → 0.6·레스렉시온 2 → 3 + 지각 파열 · C.590(v6.284·v6.285) 반사 0.6 → 0.45 · 방어막 체인당 7% → 4.5% · 지각 파열 ×1 · 해방 기울기 = 다 키운 해방 = 다 키운 평소(4.95) ×2 (C.527 원칙)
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
          hollow: { fieldSeconds: 5, fieldDot: 0.0028, slow: 0.1, streak: 2, stormSeconds: 5, stormDot: 0.0055, magicCut: 0.1, dotEvery: 1, dotGrow: 15, release: { fieldSeconds: 7, stormSeconds: 7, magicCut: 0.25 } },
          /** 사신 운중뢰 (C.641, GDD 8-7 v6.368 — 사용자 12-03 "1체인 쓰고 1초 내로 2체인 쓸 때, 2체인 쓰고 1.7초내로 3체인", provisional): 1체인 → gap1 초 안(앞 블록 모션 끝부터) 2체인 → gap2 초 안 3체인 = 「벽력 낙뢰」 그 3체인 피해 × boltMult(× (1 + boltGrow × 노력치)) 뇌. 만해 = 창 1.5·2.5초·×1.6 */
          shinigami: { gap1: 1.0, gap2: 1.7, boltMult: 1.2, boltGrow: 0.5, release: { gap1: 1.5, gap2: 2.5, boltMult: 1.6 } },
        },
        /** 호로 비보라 (C.515): 3체인 → 다음 블록 1개 독. 블록 → 체인 수만큼 독 스택, need 에 닿으면 적에게 독 venomSeconds 초(dotEvery 초마다 적 최대 체력 × venomDot, 다시 걸리면 시간 새로) 후 0. 레스렉시온 = 4스택·15초 */
        't4:poison:special': {
          hollow: { need: 6, venomSeconds: 10, venomDot: 0.005, venomGrow: 10, dotEvery: 1, release: { need: 4, venomSeconds: 15 } },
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
    // ── 진화 (GDD 20-5 v3.7~v4.2): 트리·타이밍·히든. 수치 provisional ──
    evolution: {
      /** 진화 타이밍 = 그 단계에서 원정으로 이동한 칸 수 (숨김, v4.1): index 0 = 1→2 … index 3 = 4→5 */
      /** 첫 진화 관문 (GDD 8-1 v6.563, C.848 — 사용자 2026-12-14 "적어도 1챕은 다 밀어야 진화하게 하자. 지금 너무빨리 진화함", provisional):
       *  1단계(tierIndex 0) 몸은 스토리 모험 이 챕터 보스 스테이지를 (그 종족 트랙이) 깨기 전에는 걸음을 채워도 진화하지 않는다. 이미 진화한 몸·환생 뒤 몸(챕터 이미 깸)은 그대로 */
      firstGateChapter: 1,
      stepsNeeded: [40, 65, 85], // C.220 (GDD 126장 11 '진화 걸음 50·80·110' = 옛 4칸에서 마지막 삭제 — C.212 의 0.8배 값 그대로 40·65·85). 이전: // C.212 (GDD 134장 5): 50/80/110/150 → 약 0.8배 — 바퀴 곡선이 가팔라져 원정 1회 걸음이 41 → 약 22칸으로 줄어, 단계별 원정 수(1.5/2.5/3/4.5 목표)를 지킨다
      /** 임박 알림: 남은 걸음이 기준의 이 비율 이하가 되는 순간 한 번씩 */
      alertsAt: [0.2, 0.1],
      /** 진화마다 슬롯 +1 (GDD 4장) */
      slotsPerEvolution: 1,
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
       *  blockDamage = 블록 관련 피해(블록·체인·필살·저장·콤보·해방) 배율 */
      failLine: { gainRatio: 0.3, blockDamage: 0.5 },
      /** 점검 도구(analysis.ts, npm run balance)의 무작위 분포 샘플 */
      analysis: { samples: 6000, seed: 20261020 }, // C.136: 4000 → 6000 (막기·회복 속성 특성 삭제로 무작위 장착 표본이 바뀌어 드문 h4:fusion:fire+thunder 가 4000 표본에 안 뽑힘 — 점검 도구 표본 수)
    },
    /** 자동 진행 (GDD 6-17 자동, C.732): minRebirths = 이 환생 수부터 모험 준비 [자동 진행]이 열린다(사용자 2026-12-08 확정 '1회 환생해야') ·
     *  returnHpBelow = 자동 진행 중 휴식 칸·체크포인트 '귀환할까?' 창에서 체력(보이는 비율)이 이 값 미만이면 [귀환], 이상이면 [계속] (마스터AW 임시값 — provisional) */
    autoRun: { minRebirths: 1, returnHpBelow: 0.3 },
    /** 무한 모험 (GDD 6-18, C.738 — 사용자 2026-12-09 "환생하면 모험 무한모드 열리는거지 … 난이도는 1부터 20까지 … 20이면 노력치 풀강, 붕옥 풀강에 효율 좋은 특성까지 작 끝난 초월체 정도가 3~4바퀴 도는 정도로"):
     *  minRebirths = 이 환생 수부터 챕터 맵 [무한 모험]이 열린다(사용자 확정 '환생하면') · levels = 난이도 수(사용자 확정 1~20) ·
     *  chapterByLevel[d−1] = 난이도 d 의 적 풀·사냥터·보스 챕터(마스터AW 결정) · R·A = 1-1 값 → top(d = 20) 지수 보간 · lapGrowth = 바퀴마다 적 R 누적 배율(+8%) ·
     *  lapReward = 일반·강적 보상 × (1 + lapReward × (바퀴 − 1)) · mazeSize = 바퀴마다 새 미로 크기(너비·높이, 마스터AW 결정 9×6) · clearLaps = '깸'(다음 난이도 열림) 바퀴 수(또는 보스 1회 처치) ·
     *  jadePerLevel = 난이도마다 첫 '깸' 영옥 d × 이 값 (최대 maxJade). top·lapGrowth·lapReward·jade = 마스터AW 임시값 — provisional (top 은 scripts/endless-calibrate.ts 측정으로 맞춤) */
    endless: {
      minRebirths: 1,
      levels: 20,
      chapterByLevel: [1, 2, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8] as readonly number[],
      top: { R: 540, A: 8 }, // 측정 (scripts/endless-calibrate.ts 60판): 노력치 4900·붕옥 150강·초월자 6 몸 평균 3.55바퀴 (600·44 → 1.25 · 550·10 → 3.1 · 525·7 → 3.88)
      lapGrowth: 0.3, // 측정: 0.08(지시 첫 값)이면 환생 직후 1단계 몸 d1 = 5바퀴·초월 몸 d1 = 48바퀴 → 0.3 에서 d1 1단계 2.93바퀴 (0.25 → 3.07 · 0.35 → 2.73)
      lapReward: 0.1,
      mazeSize: [9, 6] as readonly [number, number],
      clearLaps: 3,
      jadePerLevel: 1,
      maxJade: 20,
      /** 추천 난이도 (C.751, provisional): 몸 점수 S(능력치 평균 × (1 + 붕옥 데미지)) → 기준점 [점수, 난이도] 사이 로그 보간 → 반올림.
       *  기준점 = 사다리 대표 몸 × 자동 진행 봇 측정(scripts/endless-calibrate.ts, 12판씩) '약 3바퀴' 난이도: 1단계 S57 d1 2.6 · 3단계 S115 d4 2.5 · 해방 S212 d7 3.4 · 등급 상 S469 d12 3.1 ·
       *  노력치 최대 S555 d14 2.6 · 환생 5회 S779 d19 3.4 · 풀강 초월체(붕옥 150강) d20 3.7 */
      recommend: { anchors: [[57, 1], [115, 3], [212, 7], [469, 12], [555, 13], [779, 19], [1000, 20]] as readonly (readonly [number, number])[] },
    },
    /** 전투 시간 초과 = 모험 실패 (GDD 6-18·7-15, C.767 — 사용자 2026-12-09 "그리고 전투 시간제한하자. 모험 말고 전투 한번에 2분 미만. 일단 모험이라 무한모드만. 만약 넘어가면 그냥 모험 실패.(빈사는 아니고 그 피대로 끝) 보상 하나도 못받고."):
     *  modes = 켜는 모험 종류(스테이지 모험 mode — 지금 무한 모험 'endless' 만, 나중에 넓히면 여기만) · seconds = 전투 한 번(일반·강적·보스) 제한(전투 시간 — 일시정지 제외, 사용자 확정 2분) ·
     *  warnSeconds = 남은 시간이 이 값 이하면 전투 화면 타이머 경고 색(마스터AW 임시값 — provisional) */
    battleTimeFail: { modes: ['endless'] as readonly ('stage' | 'endless')[], seconds: 120, warnSeconds: 30 },
    /** 사각 미로 (GDD 6-17 v6.311·v6.312 갈래 지도 개편 — 옛 provisional.branchMap(C.592~C.597) 대체 — 마스터안 provisional, C.604): 기본 크기(너비·높이 — 사냥터·던전 데이터가 덮어씀, 크기 제한 없음) ·
     *  빈 길 칸이 내용 칸이 될 확률(3~4칸에 하나) · 내용 확률 · 강적·휴식은 출발에서 n걸음부터 · 곁길 시도(칸 수 × 비율)·곁길 최대 길이 · 큰 길 목적지 쏠림 ·
     *  어느 길이든 강적·휴식 ≥ 1 · 시드 재시도 상한 */
    maze: {
      size: [16, 10] as readonly [number, number],
      contentChance: 0.35,
      weights: { battle: 68, event: 12, elite: 4, rest: 14, treasure: 2 } as Readonly<Record<'battle' | 'elite' | 'event' | 'rest' | 'treasure', number>>,
      eliteRestFrom: 4,
      /** 첫 갈림길 = 출발에서 이 걸음 수 이상인 칸부터 (GDD 6-17 v6.457 — 사용자 2026-12-08 확정 "최소한 2칸 넘어 갔을 때만 갈림길 나오게 해": 출발 0 → 1 → 2 칸은 외길, 3걸음째 칸부터 갈림길. provisional 아님 · 옛 v6.371 = 1) */
      forkFrom: 3,
      /** 갈림길 사이 간격 (GDD 6-18 v6.476 — 사용자 2026-12-09 "선택지 나오는거, 2칸 연속 안나오게 해라. 최소한 2칸 이상 지나야 선택지 나오게 해", provisional 아님):
       *  어떤 길로 가든 한 갈림길을 지나 다음 갈림길까지 일반 칸 ≥ 이 값 (길을 따라 두 갈림길 사이 거리 ≥ 3). 무한 모험·사냥터·던전 미로 모두 */
      forkGap: 2,
      branchesPerCell: 0.12,
      branchMaxLen: 7,
      goalBias: 0.2,
      minPerPath: { elite: 1, rest: 1 } as Readonly<Partial<Record<'battle' | 'elite' | 'event' | 'rest' | 'treasure', number>>>,
      maxAttempts: 300,
      /** 갈래마다 강적 (GDD 6-17 v6.430, 사용자 2026-12-08 "어느 갈림길로 가도 강적 만나게 하라니까" — provisional): 갈림길의 갈래 구간이 이 칸 수 이상이면 강적 ≥ 1 (0 = 끔) */
      eliteBranchMinLen: 5,
      /** 이 칸 수(너비×높이)보다 작은 던전은 '어느 길이든 강적·휴식' 규칙을 뺀다 (1×2 일렬 같은 이벤트·스토리 던전) */
      minPerPathFromCells: 12,
      /** 모험 연결 (C.609 2단계 — 옛 branchMap 값 이어받음): 출발 전 고르는 타일 최대 · 소모품 한 판 횟수(휴식 칸 +1, 최대 같음) ·
       *  목적지 보스 = 장 보스 체력·공격 배율 · 휴식 칸 체력 추가 회복(바퀴 사이 둥지 몫) */
      picksMax: 5,
      itemCharges: 3,
      bossScale: 0.6,
      restHeal: 0.5,
      /** 목적지 보스 보상 (판마다 늘 있음 — 바퀴 원정 자유 보스는 드묾): 골드 × 이 값 · 희귀 먹이 확률 (분당 보상을 바퀴 원정과 비슷하게) */
      bossGoldScale: 0.03,
      bossFoodChance: 0.3,
      /** 특수 방 (GDD 6-17 v6.314 '모험 타일 = 소모품', C.611 — provisional): 이벤트 칸 = 기본 표(타일 id → 가중치, 타일이 없어도 나옴) ·
       *  가져간 타일은 종류마다 chance = 그 타일 바탕 id 가중치 +, grade = 그 종류 방이 나오면 상위("+") 방 (상위 타일이 있는 종류만). 표에 없는 종류(메아리 등)는 미로에 못 가져감 */
      rooms: {
        base: { 'prey-nest-a': 30, 'event-treasure': 8, 'env-fog': 10, 'env-training': 10, 'rest-a': 10, 'event-crossroads': 10, 'event-merchant': 8, 'event-altar': 8 } as Readonly<Record<string, number>>,
        boostByKind: {
          'prey-nest': { chance: 10, grade: true },
          'elite-den': { chance: 6, grade: true },
          environment: { chance: 10, grade: true },
          rest: { chance: 10, grade: true },
          event: { chance: 12, grade: false },
        } as Readonly<Record<string, { chance: number; grade: boolean }>>,
      },
    },
    // ── 원정 루프(P2) 임시값. 기획서 2-1·6·7장에 수치가 없는 것 ──
    expedition: {
      /** 이어 하기 시한 (GDD 192장 1, C.311 provisional): 원정 중 게임을 나간 뒤(마지막 중간 저장·백그라운드 진입 시각) 이만큼(분) 넘게 지나 돌아오면 이어 하지 않고
       *  모험 실패(패배)로 정산한다(readActiveExpedition). 그 사이 밸런스 버전이 바뀐 것(새 패치)·손상도 같은 정산. 시한 안 + 같은 버전이면 그대로 이어 한다 */
      resumeWindowMinutes: 30,
      /** 모험 먹이 확률 배율 (GDD 4-5 v6.232 '바퀴당 평균 약 0.5개가 되게 확률로', 사용자 2026-11-27 "상한이 아니라, 확률을 그정도로 맞추란거엿어" — C.555 provisional):
       *  출처별 먹이 확률(일반 적 normalDropChance · 강적 확정 1 + eliteExtraChance · 보물 foodChance · 휴식 간식 restSnack) 전체에 곱한다. 바퀴당 개수 상한 없음.
       *  권장 ★·2바퀴 기준 바퀴당 평균 약 0.5개로 맞춘 값. 보스 확정 희귀 먹이·원정 상인·우라하라·상점·대기 보상·막힘 방지 간식은 밖. 옛 C.550 foodPerLap 0.5(바퀴당 1개 상한) 대체 */
      // C.931 (사용자 2026-12-22 "음식 너무많이나와 여전히"): 0.07 → 0.035
      foodRate: 0.035,
      /** 허기 100이면 탈진 → 패배 처리(마지막 바퀴 획득물 상실). 강제 귀환 유도 (GDD 2-1) */
      hungerMax: 100,
      hungerPerTile: 0.4,
      hungerPerBattle: 1,
      /** 이 바퀴부터 허기가 급상승 (GDD 2-1 "6바퀴째부터") */
      hungerSpikeLap: 6,
      hungerPerTileSpike: 4,
      conditionMax: 100,
      conditionPerBattle: 2,
      /** 컨디션 감소 하한 (GDD 42장 3번, provisional): 원정 한 번에 출발 컨디션에서 바퀴당 최대 이만큼만 깎인다(전투·폭주 합). 패배 급락(nest.defeatCondition)은 따로 */
      conditionLossPerLapMax: 25,
      /** 모험 [포기] 컨디션 패널티 (GDD 6-11 v6.591, C.878 provisional — 사용자 2026-12-15 "포기하면 컨디션 -n 패널티 ㄱㄱ"): 포기로 끝내면 돌아온 컨디션에서 이만큼 뺀다(0 아래 없음).
       *  척도 0~100 의 15% — 패배(빈사 + 컨디션 nest.defeatCondition 15 까지 급락)보다 가볍고 그냥 귀환(패널티 없음)보다 무겁다. 걸리는 모험 종류 = modes.json giveUpPenalty(튜토리얼 없음) */
      giveUpCondition: 15,
      /** 이어하기 배율 (GDD 121장 5, C.195 provisional): 바퀴 n 마다 보상(골드·노력치·먹이·장비 드롭률) × (1 + reward × (n − 1)), 적 체력·공격 × (1 + enemy × (n − 1)).
       *  옛 바퀴 강화(lapHpScale 0.12·lapAttackScale 0.08)를 이 식 하나로 합쳤다(이중 적용 없음) */
      continueScale: { reward: 0.25, enemy: 0.12, enemyAttack: 0.3 }, // C.212 (GDD 134장 5): enemyAttack = 적 공격만 바퀴당 +30%(옛 체력·공격 같이 0.12) — 처치 시간(62장)은 그대로, 뒤 바퀴 피해만 가파르게
      /** 5바퀴째부터 공허 생성률 가산 (GDD 2-1 "공허 타일 생성률 ↑"): (바퀴-4)당 */
      lateLapStart: 5,
      lateLapRiskBonusPerLap: 0.04,
      /** 리스크 게이지(호로 '광기' / 사신 '호로화') 가득일 때 폭주 블록 몫 가산 — 게이지 비율(risk ÷ risk.limit)만큼 선형 (GDD v6.151 폭주 블록, provisional).
       *  C.513 (사용자 2026-11-20 "폭주블록은 광기에 나오는거고, 컨디션은 다른거잖아"): 옛 conditionRiskBonusMax 0.15(컨디션 0 일 때 가산)를 대체 — 컨디션은 폭주 블록과 상관없다 */
      riskGaugeVoidBonusMax: 0.15,
      /** 강적 소굴·조합으로 나온 강적을 이기면 추가 타일 1장 (바퀴 합계는 tilesPerLap.max 까지) */
      eliteBonusTiles: 1,
      /** 원정 체력 이어 가기 (GDD 107장·119장 1): 이기면 최대 체력 × winHeal(10%). 휴식 칸(웅덩이) 체력 회복은 C.355 (GDD 210장 1) 부터 restRecover(배부름·컨디션과 같은 비율, 옛 restHeal 35% 삭제).
       *  enemyAttackMult = 원정 적 공격 배율(★별, 없으면 default — provisional, C.193): 회복값을 C.177 의 +35%·+50% 에서 기획값으로 되돌린 만큼 원정 안 적 공격만 낮춘다(원정 안 보스는 C.195 부터 제외, 탑·등급전·연습·첫 원정 튜토리얼은 그대로).
       *  ★1 은 새 몸(타일 0장 = 웅덩이 없음, 4바퀴 빈 길 전투만)이 승리 회복 10% 로만 버텨야 해 더 낮다. 조정: 일률 0.6 → 새 몸 ★1 패배 52%·권장 ★2~5 31·44·34·16% / ★1 0.4·그 밖 0.55 → 0%·28·39·21·11%(타일 변수 패배 +8.6%p > 8%p) / 그 밖 0.5(권장 ★2~5 18·30·17·8%, 타일 변수 그대로 — ★1 봇 기준) / ★1 0.45 → 타일 변수 +14.1%p / ★1 0.35 → +4.2%p·새 몸 ★1 0% / 보스 자유 원정 +8.3%p > 8%p → 원정 안 보스에도 같은 배율(+0.8%p) */
      hpCarry: { winHeal: 0.1, enemyAttackMult: { default: 1.3, 1: 1.05, 4: 1.55, 5: 1.55 } as Record<string, number>, hitPacing: { 1: 4 } as Record<string, number> }, // C.212 (GDD 134장 5 바퀴 곡선): ★1 0.425 → 1.05·그 밖 0.5 → 1.3·★4 0.55 → 1.55·★5 0.65 → 1.65 — 1단계 ★1 1바퀴 완주(체력 약 0.65)·2바퀴 약 46%·3바퀴 0%, 권장 ★ 2바퀴 약 50%, 진화 한 단계 위 몸은 같은 ★ 에서 +1~3바퀴 // C.198 (GDD 123장 1): ★1 0.35 → 0.425 + 기본 공격 묶음 hitPacing ×4(간격 1.5 → 6초·한 대 약 0.8 → 3, 초당 피해 같음) — 1단계 새 몸 ★1 끝까지 4바퀴 패배 19% → 40%(약 60% 버팀) // C.195 (GDD 121장 8): ★4 0.5 → 0.55·★5 0.5 → 0.65 — 사냥 힐 바퀴별 축소·이어하기 적 +12%/바퀴에서 '한 단계 아래 ★ 강적 승률 ≤ 권장 − 10%p' 가드(3단계 ★4 84%·4단계 ★5 90% 로 걸림)
      /** 사냥 힐 (GDD 121장 6, C.195 provisional — 119장 1 의 승리 10% 고정을 대체): 승리 회복 = 바퀴 n 의 값(index n − 1), 표 끝을 넘으면 마지막 값(0) */
      winHealByLap: [0.1, 0.06, 0.03, 0],
      /** 영구 타일 (GDD 121장 4 ①, C.195 provisional): 원정을 귀환으로 끝낼 때(마친 바퀴 1 이상) chance + perExtraLap × (마친 바퀴 − 1) 확률(상한 max)로 1장 — 원정 2~3번에 1장 꼴.
       *  바퀴 중 얻는 타일(승리·강적·흡수·바퀴 완주·드래프트)은 임시 타일(이번 원정만, 가방에 안 들어감) */
      permTile: { chance: 0.4, perExtraLap: 0.04, max: 0.6 },
      /** 휴식 칸(영혼 웅덩이·전령신기 보급소) 회복 (GDD 210장 1, C.355 provisional): 배부름·컨디션·체력 모두 최대치의 같은 비율 — n바퀴째 = base × perLapDecay^(n−1)(1바퀴 15%·2바퀴 12%·3바퀴 9.6%·4바퀴 7.7% …), 최저 min.
       *  리스크 내림 없음. 상위 타일(휴식+ ×2)·시너지(오아시스 ×1.5) 배율은 그 위에 곱한다. 옛 restHunger 25·restCondition 20·hpCarry.restHeal 0.35 삭제 */
      restRecover: { base: 0.15, perLapDecay: 0.8, min: 0.03 },
      /** 휴식 타일 시간 소모(칸 수 환산) */
      restTimeTiles: 2,
      /** 원정에 가져가는 덱 크기와 새 세이브의 타일 보유량. C.120 (GDD 64장 v5.141): 새 세이브는 0장 — 첫 진화 때 starterTiles 3장, 그 뒤는 상점 타일 뽑기 */
      deckSize: 8,
      startingCollection: {} as Record<string, number>,
      /** 첫 진화(1→2단계) 때 주는 타일 (GDD 64장 1번, 덱에 자동): 먹잇감 둥지 A · 강적 소굴 A · 휴식 */
      starterTiles: ['prey-nest-a', 'elite-den-a', 'rest-a'] as string[],
      /** 점검 도구(scripts/balance.ts)·고정 덱 시험이 쓰는 기준 보유량 = C.119 까지의 시작 21장. 게임 세이브에는 쓰지 않는다 */
      referenceCollection: {
        'prey-nest-a': 4, 'prey-nest-b': 3, 'elite-den-a': 2, 'elite-den-b': 2,
        'env-fog': 2, 'env-wasteland': 2, 'env-barrier': 2, 'env-ruin': 2, 'rest-a': 2,
      } as Record<string, number>,
    },
    /** 상점 타일 뽑기 (GDD 64장 2번, C.120 — 사용자 "숫자 관련은 너가 맞추고", provisional). 1회 = 타일 1장 → 보관함(중복 = 장수 +1).
     *  묶음 확률(%): 기본 3종(둥지 A·소굴 A·휴식) · 환경(그 종족 스킨이 있는 것) · B형 2종(둥지 B·소굴 B). 그 종족이 못 쓰는 묶음은 빼고 나머지 비율로. 첫 뽑기는 firstGroup 확정 */
    tileDraw: {
      price: 100000, // C.120 측정: 4바퀴 원정 전투 골드 2단계 133·3단계 136·4단계 155·5단계 166 → 뽑기 1회 = 원정 2.3·2.2·1.9·1.8회 (먹이 넘침 골드 빼고, dev-log C.120). 마스터 추천 '약 30' 은 원정 0.2회분이라 목표(2~3회)에 못 맞춤
      // C.124 (GDD 65장): 영혼 샘 묶음 spring 6 · 드문 묶음 rare(포식자 둥지·메아리) 8 을 더하고 나머지를 줄임. 뼈 표식/수련 말뚝은 환경 묶음에 들어간다
      weights: { basic: 44, env: 30, b: 12, spring: 6, rare: 8 } as Record<string, number>,
      groups: { basic: ['prey-nest-a', 'elite-den-a', 'rest-a'], b: ['prey-nest-b', 'elite-den-b'], spring: ['rest-spring'], rare: ['hunter-den', 'echo'] } as Record<string, string[]>,
      firstGroup: 'env',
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
     *  · instinct = 본능 수련·rankBattle = 번호 쟁탈전(4단계 — 이번 생에 할 수 있나는 liberation.minTierIndex·rank.unlockTierIndex 가 따로 본다, 같은 값으로 맞춘다) · accessory = 장신구 3칸(해방 클리어) · pet = 펫·sortie = 출정품 칸(첫 환생) */
    unlocks: {
      tiles: { tierIndex: 1 }, gear: { tierIndex: 2 }, battleItem: { tierIndex: 1 }, instinct: { tierIndex: 3 }, rankBattle: { tierIndex: 3 }, accessory: { ascended: true }, smith: { ascended: true }, pet: { rebirths: 1 }, sortie: { rebirths: 1 },
      weapon: { tierIndex: 3 }, // C.595 (GDD 9-1 v6.298 사용자 2026-12-01 "무기는 바스트로데부터 열고"): 가방 무기 탭·무기 효과 = 4단계부터
    } as Record<'tiles' | 'gear' | 'battleItem' | 'instinct' | 'rankBattle' | 'accessory' | 'smith' | 'pet' | 'sortie' | 'weapon', { tierIndex: number } | { ascended: true } | { rebirths: number }>,
    /** 새 세이브 가방 시작 소모품 (GDD 134장 1, C.211): 빈사 구급상자 3개. 튜토리얼 회복 안내 구급상자는 따로 1개(recoverTutorial) — 안내가 끝나면 이 수만큼 남는다. 진행 중 세이브엔 소급 안 함 */
    // C.223 (GDD 145장 3): + 체력 회복 물건 반창고 3·붕대 2·회복약 1 (원정·전투 중에 쓴다)
    // C.406 (GDD 241-C 5): 상태이상 치료제 각 3개 — 구급상자 3(그대로) + 링거 3 · 에너지 드링크 3
    // GDD 245장 9: 상태이상 치료제 3종(구급상자·링거·에너지 드링크 각 3)은 시작 지급 삭제 → 튜토리얼 빈사 치료 뒤 tutorialRecover.cureReward
    // GDD v6.005: 반창고·붕대·회복약도 시작 지급 삭제 → tutorialRecover.cureReward (새 게임 가방은 빈 채로 시작)
    startItems: {} as Record<string, number>,
    // 새 게임 시작 일반 먹이 startNormalFoods(GDD 241-C 5, C.406)는 GDD 245장 2 에서 삭제 — 튜토리얼 '첫 끼니'를 먹인 뒤 tutorialRecover.rewardEach 개씩
    /** 환경 타일 프리셋: 전투 조건 변경. 이름은 종족 스킨, 효과 종류는 엔진 (GDD 6장) */
    tiles: {
      /** 안개(호로 스킨): 트레이 블록이 이 간격(초)마다 섞인다 */
      reshuffle: { trayShuffleSeconds: 6 },
      /** 황무지: 내 공격 위력(기본 공격·블록·필살·공허) ×1.3 */
      power: { playerPowerMultiplier: 1.3 },
      /** 결계(사신 스킨): 받는 피해 ×0.8 (GDD 6장 "실드↑" 를 새 전투에서 받는 피해 경감으로) */
      shield: { damageTakenMultiplier: 0.8 },
      /** 폐가: 공허 블록 생성 확률 +0.1 */
      void: { voidChanceBonus: 0.1 },
      /** 뼈 표식 / 수련 말뚝 (C.124, GDD 65장): 이 칸 전투에 이기면 노력치 +ev — 능력치는 그 적의 노력치(ev, 52장 스탯 가중치)가 가장 큰 것 하나, 단계 상한 안(넘으면 0). 상위 타일은 × envMult 반올림 */
      training: { ev: 1 },
      /** 포식자 둥지 / 사냥꾼 출몰지 (C.124, GDD 65장): 강적 풀의 적 × 체력·공격 배율. 강적이라 바퀴 상한(maxElitesPerLap)을 같이 쓴다(넘치면 일반 적 = 사냥꾼 아님). 이기면 흡수 후보 수 × absorbCandidateMult.
       *  기획서 '약 ×1.3' → 체력 1.3·공격 1.15: 둘 다 1.3 이면 덱에 한 장 넣은 봇의 4바퀴 원정 패배가 호로 7.3→18.3%·사신 3.0→15.7%, 공격 1.15 면 14.3%·12.3% (dev-log C.124) */
      hunter: { hpMult: 1.3, attackMult: 1.15, absorbCandidateMult: 2 },
      /** 영혼 샘 / 정화의 샘 (C.124, GDD 65장): 배부름·컨디션·체력 회복 0, 리스크를 riskRelief 만큼 내린다(× 휴식 회복 배율). C.355 (GDD 210장 1): 휴식 칸 리스크 내림이 없어져 옛 '휴식의 ×2' → 절대값 20(같은 값, 210장 대상 아님). 간식 +1 은 휴식과 같다 */
      spring: { riskRelief: 20 },
    },
    /** 원정 전투 승리 골드 (GDD 25-5 의 골드 보상 배율이 기대는 바탕값, C.57 정한 것 — 23-4 얻는 곳 중 '원정' 자리). 강적 = 소굴·조합으로 나온 강적 */
    gold: { normal: 6, elite: 20 }, // C.917 (사용자 2026-12-17 "드랍 골드는 롤백시켜"): C.915 ×25 취소 — 옛 값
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
    /** 타일 변수 5종 (GDD 25-5, S-13 C.57). 표의 이름·짝은 src/data/tiles/*.json, 여기는 수치만. 효과 키는 engine/expedition/variants.ts VariantMods */
    tileVariants: {
      /** ① 바퀴 끝 임시 타일 (GDD 210장 2, C.355 provisional — 옛 드래프트 '3장 중 1장 고르기' 폐지): 바퀴를 마치면 chance 확률로 고르기 없이 무작위 1장(나머지는 없음).
       *  후보 풀은 옛 드래프트 그대로 — cards 장을 뽑아 첫 장을 준다(cards − 1 장은 덱, 마지막 1장은 specialChance 로 덱 밖 타일/이벤트 타일(그중 이벤트 비율 eventShare)) */
      draft: { cards: 1, chance: 0.7, specialChance: 0.3, eventShare: 0.5 },
      /** ④ 바퀴 변이: fromLap 바퀴부터 바퀴 시작마다 chance 확률로 하나 */
      mutation: { fromLap: 2, chance: 0.3 },
      /** ② 인접 시너지 효과 (rewardMult = 그 칸 전투 먹이·골드 배율, extraBattle = 오른쪽 칸 전투 한 번 더, nextShield = 왼쪽 칸에 닿을 때 다음 전투 보호막(최대 체력 비율), riskOnce = 오른쪽 칸에 닿을 때 한 번) */
      synergies: {
        ambush: { enemyFirstStrike: true, rewardMult: 1.25 },
        oasis: { restMult: 1.5, foodChanceBonus: 0.1 },
        battlefield: { enemyAttackMult: 1.05, goldMult: 1.25 },
        rift: { voidBonus: 0.1, goldMult: 1.5 },
        sanctuary: { nextShield: 0.15 },
        hideout: { riskOnce: -5 },
        pack: { extraBattle: 1 },
        predator: { absorbBonus: 1 },
      } as Record<string, Record<string, number | boolean | string>>,
      /** ④ 바퀴 변이 효과 (voidMult = 공허 블록 기본 확률 배율, foodMult = 먹이 드롭 횟수 배율, elementBias = 그 속성 적 가중치를 사냥터 주 속성처럼) */
      mutations: {
        'void-night': { voidMult: 2, rewardMult: 1.25, specialEnemyChance: 0.5 }, // specialEnemyChance: GDD 75장 특수 속성(혈·독·허) 적 출현 가중치 배율 (C.127, provisional — 옛 49-7 ① specialTraitChance)
        famine: { hungerMult: 2, foodMult: 1.8 }, // C.125: 2 → 1.8 — 흡수 화면이 늘 열려 원정 난수 흐름이 바뀌며 타일 변수 먹이 가드(+25%)가 +25.5% 로 넘어 (전·후 모두 다른 시드 구간에선 26% 안팎의 경계값) 되돌림 → +24.8%
        'blood-moon': { elementBias: 'blood', absorbBonus: 1 },
        calm: { enemyHpMult: 0.85, goldMult: 0.7 },
        storm: { enemyAttackMult: 1.1, eliteSoulBonus: 1 },
      } as Record<string, Record<string, number | boolean | string>>,
      /** ⑤ 상위 타일("+") 강화: 바탕 타일 종류별 (envMult = 환경 효과 크기 배율) */
      upgrade: {
        'prey-nest': { rewardMult: 1.3 },
        'elite-den': { rewardMult: 1.5, eliteHpMult: 1.1 },
        environment: { envMult: 1.5 },
        rest: { restMult: 2 },
      } as Record<string, Record<string, number | boolean | string>>,
      /** ⑤ 합성: 같은 타일 이 수만큼 → 상위 1장 */
      synthCost: 3,
      /** 타일 안내 합성 따라 하기 (GDD 13-6 v6.565, C.850): 같은 바탕 타일이 synthCost 장 모인 게 없으면 시작 타일 첫 장과 같은 타일을 이만큼 1번만 준다 — provisional */
      guideSynthGrant: 3,
      /** ③ 이벤트 타일 */
      events: {
        /** 상인: 판매 줄 수(먹이 2 + 타일 1), 가격(골드) */
        merchant: { foodOffers: 2, prices: { snack: 375, scrap: 250, basic: 625, hearty: 625, sushi: 625, fizz: 625, mushroom: 625, roast: 625, tonic: 3000, flesh: 2500, elixir: 3000, purify: 2500, relic: 3750, tile: 50000 } as Record<string, number> },
        /** 제단: 리스크 +risk 대신 장착 특성 하나 위력 +traitPower (이번 원정 동안) */
        altar: { risk: 15, traitPower: 0.1 },
        /** 보물: foodChance 로 희귀 먹이 1(표), 아니면 골드 gold[0]~gold[1] */
        treasure: { foodChance: 0.5, foodTable: { tonic: 17, flesh: 16, elixir: 17, purify: 16, relic: 17 } as Record<string, number>, gold: [20, 40] as [number, number] },
        /** 함정: 다음 전투 시작 체력 비율, 이기면 보상 배율 */
        trap: { startHpFraction: 0.8, rewardMult: 1.25 },
        /** 갈림길: 다음 전투 보호막(최대 체력 비율) / 골드 */
        crossroads: { shield: 0.3, gold: 25 },
      },
    },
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
      medicinePrices: { 'med-cure': 100, 'med-iv': 2625, 'med-energy': 2625 } as Record<string, number>, // C.929 (검수504 1번, 마스터BC — provisional): 구급상자만 ×25 예외 1750 → 100 = 1챕터 판당 골드 약 40 의 2~3판(다른 약은 ×25 그대로). 옛: C.910: 120 → 70 — 보스방 골드를 옛 값으로 되돌려 1챕터 한 판 골드 = 클리어 1-1 39 · 1-2 48 · 패배 약 30~50(scripts/c909-ch1-boss.ts) → 1~2판 분량. C.909 (검수490 1번, 마스터BA): 210 → 120, 소모품 상점 상시 판매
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
      /** 먹이 12종 = 유형 + (특식만) 추가 효과: risk = 리스크 게이지 +, condition = 컨디션 +, hpFull = 체력 가득, 팔 때 값은 sell.prices (C.388).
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
        relic: { type: 'special', hunger: 10 }, // 진상품: 팔면 600(sell.prices['food-relic']), 먹으면 아까움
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
        { items: ['w-bp-armor-def', 'w-bp-armor-spr', 'w-bp-armor-both', 'w-bp-armor-hp', 'w-bp-armor-dodge', 'w-bp-acc-hp', 'w-bp-acc-atk', 'w-bp-acc-int', 'w-bp-acc-def', 'w-bp-acc-spr', 'w-bp-acc-allStat', 'w-bp-acc-el-normal', 'w-bp-acc-el-water', 'w-bp-acc-el-fire', 'w-bp-acc-el-earth', 'w-bp-acc-el-thunder', 'w-bp-acc-el-blood', 'w-bp-acc-el-poison', 'w-bp-acc-el-kyo', 'w-bp-acc-allElem', 'w-bp-acc-block', 'w-bp-acc-crit'], pct: [1.3, 2.6, 5.2, 10.6] },
        { items: ['w-rare-tile-hunter-den', 'w-rare-tile-echo'], pct: [2.4, 3.5, 3.6, 2.4] },
        { items: ['w-pet-gold', 'w-pet-butterfly'], pct: [0, 0.6, 1.8, 3.6] },
        { items: ['w-gear-rare-armor-def', 'w-gear-rare-armor-spr', 'w-gear-rare-armor-both', 'w-gear-rare-armor-hp', 'w-gear-rare-armor-dodge', 'w-gear-rare-acc-hp', 'w-gear-rare-acc-atk', 'w-gear-rare-acc-int', 'w-gear-rare-acc-def', 'w-gear-rare-acc-spr', 'w-gear-rare-acc-allStat', 'w-gear-rare-acc-el-normal', 'w-gear-rare-acc-el-water', 'w-gear-rare-acc-el-fire', 'w-gear-rare-acc-el-earth', 'w-gear-rare-acc-el-thunder', 'w-gear-rare-acc-el-blood', 'w-gear-rare-acc-el-poison', 'w-gear-rare-acc-el-kyo', 'w-gear-rare-acc-allElem', 'w-gear-rare-acc-block', 'w-gear-rare-acc-crit'], pct: [4, 4.2, 3.1, 1.9] },
        { items: ['w-gear-epic-armor-def', 'w-gear-epic-armor-spr', 'w-gear-epic-armor-both', 'w-gear-epic-armor-hp', 'w-gear-epic-armor-dodge', 'w-gear-epic-acc-hp', 'w-gear-epic-acc-atk', 'w-gear-epic-acc-int', 'w-gear-epic-acc-def', 'w-gear-epic-acc-spr', 'w-gear-epic-acc-allStat', 'w-gear-epic-acc-el-normal', 'w-gear-epic-acc-el-water', 'w-gear-epic-acc-el-fire', 'w-gear-epic-acc-el-earth', 'w-gear-epic-acc-el-thunder', 'w-gear-epic-acc-el-blood', 'w-gear-epic-acc-el-poison', 'w-gear-epic-acc-el-kyo', 'w-gear-epic-acc-allElem', 'w-gear-epic-acc-block', 'w-gear-epic-acc-crit'], pct: [0, 2.3, 4.7, 6] },
        { items: ['w-engrave-aspd-rare', 'w-engrave-bspd-rare', 'w-engrave-atk-rare', 'w-engrave-int-rare', 'w-engrave-element-rare', 'w-engrave-blockShare-rare'], pct: [7.2, 8.2, 7.1, 1.2] },
        { items: ['w-engrave-aspd-epic', 'w-engrave-bspd-epic', 'w-engrave-atk-epic', 'w-engrave-int-epic', 'w-engrave-element-epic', 'w-engrave-blockShare-epic'], pct: [0, 4.7, 8.3, 11.7] },
        { items: ['w-engrave-aspd-legend', 'w-engrave-bspd-legend', 'w-engrave-atk-legend', 'w-engrave-int-legend', 'w-engrave-element-legend', 'w-engrave-blockShare-legend'], pct: [0, 0, 2.4, 7.2] },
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
      /** 특별 품목 (상인 전용, 목록·이름·등급은 src/data/shop/wanderer.json): 골드 가격 · 효과량 */
      items: {
        'w-snack-crate': { price: 1200, amount: 3 }, // C.939: 2250 → 1200 (상점 낱개 500 × 3 보다 20% 쌈 — 묶음이 낱개보다 비쌌다)
        'w-calm-deep': { price: 3500, amount: 60 },
        'w-wake-deep': { price: 2750, amount: 60 },
        'w-training-ticket': { price: 2250, amount: 1 }, // C.681: 묶음 없이 1장 (옛 수련권 묶음 2장 160)
        'w-refine-5': { price: 7500, amount: 5 }, // C.681 제련석 1개 ≈ 60골드 (요일던전 ★1 장비 재료 던전 제련석 2개 ≈ 골드 던전 150골드 → 1개 75, 조금 낮게)
        'w-refine-10': { price: 13750, amount: 10 },
        'w-bp': { price: 12500, amount: 1 },
        'w-bp-legend': { price: 37500, amount: 1 }, // C.681 전설 설계도 15종 공통 값 (옛 우라하라 전설 장비 1500 그대로 — 사용자 "전설 설계도는 3티어이상에서만") // C.681 영웅 설계도 22종 공통 값 (옛 떠돌이 영웅 장비 700 보다 낮게 — 제작에 재료·골드가 더 든다)
        'w-rare-tile': { price: 150000, amount: 1 },
        'w-soul-elixir': { price: 17500, amount: 100 },
        'w-pet-egg': { price: 15000, amount: 1 },
        // 장비 (GDD 91장 2번, C.150): 품목 등급 = 장비 등급, 안 가진 종류 우선 없이 종류 무작위 1개 → 보관함 장비 탭
        // 체력 포션 (GDD 123장 4, C.198): 영웅 등급 = 드물게. 홈에서 먹으면 체력 가득 (전투 회복 물건과 별개)
        'w-hp-potion': { price: 8000, amount: 1 },
        'w-gear-rare': { price: 7500, amount: 1 },
        'w-gear-epic': { price: 17500, amount: 1 },
        // 각인석 (C.583, GDD 9-1 v6.269 — provisional): 품목 등급 = 각인석 등급, 효과 무작위 1개 → 가방(무기 각인 칸에 박는다)
        'w-engrave-rare': { price: 150000, amount: 1 },
        'w-engrave-epic': { price: 600000, amount: 1 },
        'w-engrave-legend': { price: 3000000, amount: 1 }, // C.939: 전설 300만 = 사용자 2026-12-22, 레어·영웅 = provisional(뽑기로 그 등급 하나를 얻는 평균 비용의 약 1/3)
        // 붕옥 재료 묶음 (GDD 12-3 v6.015, C.425): 사냥 밖 유일한 공급 — 몇 개씩 골드로
        'w-hg-soul': { price: 3750, amount: 20 },
        'w-hg-shard': { price: 3750, amount: 20 },
        'w-hg-essence': { price: 3750, amount: 20 },
        // 옛 소모품 상점 기타 탭 품목 → 우라하라 전용 (C.662, 사용자 2026-12-05 "기타에서 파는 애들도 소모품에선 아예 안팔게 하고. 우라하라에서만"): 값 = 옛 상점 값
        // 옛 소모품 상점 '약' 탭 물건 → 우라하라 전용 (C.664, 사용자 2026-12-05 "회복물건 탭 자체를 뺴"): 값 = 옛 상점 값 그대로, 한 칸 1개(보통 등급)
        'w-med-cure': { price: 100, amount: 1 }, // C.929: 소모품 상점 구급상자와 같게 1750 → 100(×25 예외, provisional). C.909·C.910: 소모품 상점 구급상자 값(nest.medicinePrices)과 같게 210 → 120 → 70
        'w-med-iv': { price: 2625, amount: 1 },
        'w-med-energy': { price: 2625, amount: 1 },
        'w-calm': { price: 2000, amount: 1 },
        'w-wake': { price: 1500, amount: 1 },
        'w-heal-patch': { price: 500, amount: 1 },
        'w-battle-potion': { price: 1250, amount: 1 },
        'w-heal-salve': { price: 2750, amount: 1 },
        'w-ev-reset-1': { price: 1250, amount: 1 },
        'w-ev-reset-10': { price: 10000, amount: 1 },
        'w-ticket-daily': { price: 2500, amount: 1 },
        'w-ticket-boss': { price: 7500, amount: 1 },
        'w-ticket-raid': { price: 12500, amount: 1 },
        'w-trait-reset': { price: 37500, amount: 1 }, // 코딩393 특성 초기화권 (GDD 5-5 v6.413 — 전설 칸, 낮은 확률)
        'w-ev-book': { price: 30000, amount: 1 }, // C.582 노력치 책 무작위 1권 (GDD 8-1 v6.266 '우라하라 상점(비쌈)')
      } as Record<string, { price: number; amount: number }>,
    },
    /** 대기 모드 = 방치 자동 모험 (GDD 85장 6번, C.140 provisional — 사용자 "24시간 내내 모험 돌릴 때 뜨는 템과 xp 스텟 등등의 n%만큼만", n·기준량은 코드 판단).
     *  접속하지 않은 실제 시간(저장된 마지막 접속 시각 기준, 최대 maxHours)을 '자동 모험'으로 셈. 지급 = fullHour(1시간 내내 직접 원정했을 때의 기준량) × 시간 × share.
     *  fullHour 근거: 바퀴 약 90초(걷기 15초 + 전투) → 40바퀴/시, 걸음 12/바퀴, 골드 ≈ 22/바퀴(4바퀴 원정 골드 133~166, C.120 측정),
     *  노력치 ≈ 흡수 0.4회/바퀴 × 1, 타일 ≈ 0.04장/바퀴, 먹이 ≈ 0.05개/바퀴. 효율 rateMin~rateMax(C.777) → 24시간 = 직접 14.4~24시간분.
     *  82장: 꺼 둔 동안 허기가 오르는 그 시간에만 돈다(허기가 100 에 닿으면 멈춤), 쇠약이면 weakenedRate 배. minMinutes 보다 짧으면 셈하지 않는다 */
    idle: {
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
    /** 타일 배치 프리셋 (GDD 85장 11번, C.140 provisional): 종족마다 저장 칸 수. 배치 칸 수 = expedition.deckSize(8) + 상점 배치 칸(shared.deckSlots) */
    tilePresets: { max: 5, nameMax: 12 },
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
        'pet-gold': { value: 0, every: 10, speed: 'period', noValue: true },
        'pet-wakame': { value: 0.3, every: 10, speed: 'period', cap: 5 },
        'pet-butterfly': { value: 0.04, every: 10, speed: 'period' },
        'pet-kon': { value: 0.1, speed: 'none' },
        'pet-seek': { value: 0.25, value2: 0.1, speed: 'value2' },
      } as Record<string, { value: number; value2?: number; every?: number; duration?: number; cap?: number; noValue?: boolean; speed: 'both' | 'period' | 'value2' | 'none' }>,
      /** 버프 펫의 첫 발동 (전투 시작 뒤 초) */
      uniqueFirstSeconds: 3,
      /** 펫 공통 특성 (GDD 9-4 v6.377 탈착식, 사용자 2026-12-05 — 모든 펫이 공유하는 풀, provisional): 펫마다 slots 칸, 강화 0~maxPlus.
       *  수치 = base + step × 강화. elem = 그 속성 내 공격 피해 +% (속성마다 1종) · stat = 그 능력치 +% (체력·힘·지능·방어·정신력, 속도 2종 제외) ·
       *  heal = 회복력 +%(전투 소모품·펫 회복·걷기 회복 물건) + healItemEvery 강화마다 회복 소모품 1개 더 쓸 수 있음(전투당·바퀴당·미로 횟수) ·
       *  taken = 받는 피해 −% · revive = 전투마다 1회 쓰러질 때 최대 체력 × % 로 일어남(한 펫에 1개만).
       *  얻기 = 뽑기 상점 펫 특성 뽑기(gacha.petTraitDraw) · 강화 비용 골드 enhanceBase + enhanceStep × 지금 강화. 공통 특성은 첫 번째 칸 펫 것만 듣는다 */
      common: {
        slots: 3,
        maxPlus: 10,
        enhanceBase: 2000,
        enhanceStep: 1000,
        healItemEvery: 5,
        kinds: {
          elem: { base: 0.05, step: 0.015 },
          stat: { base: 0.04, step: 0.01 },
          heal: { base: 0.1, step: 0.03 },
          taken: { base: 0.03, step: 0.007 },
          revive: { base: 0.15, step: 0.025 },
        } as Record<'elem' | 'stat' | 'heal' | 'taken' | 'revive', { base: number; step: number }>,
      },
    },
    /** 장비 (GDD 9-1 v6.384 장비 개편 1차, C.657 provisional). 칸 = 방어구·장신구 1·2·3 (무기 = 고유 무기 provisional.weapon, 신발 삭제).
     *  드롭: 이긴 전투마다 dropChance(일반·강적·보스) → 등급 dropGrades(%) — 전설 없음. 기본 상점 = 노말 shopPrice(★ = 지금 단계 권장). 보관 상한 cap — 넘치면 sellGold.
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
      //  allElem = 모든 속성 피해 · block = 장착한 블록 등장 확률 +%p(무기 코등이와 같은 칸 equippedBlockShareBonus — 하한 blockPool.basicShareFloor) · crit = 치명 확률. 옵션은 고르게 무작위(능력치 5 + 올스탯 + 속성 8 + 올속성 + 블록 + 치명)
      accLines: {
        stat: [[0.07, 0.09], [0.12, 0.16]], allStat: [[0.021, 0.029], [0.038, 0.052]], elem: [[0.04, 0.06], [0.08, 0.1]], allElem: [[0.017, 0.023], [0.034, 0.046]],
        block: [[0.017, 0.023], [0.034, 0.046]], crit: [[0.01, 0.02], [0.025, 0.035]],
      } as Record<string, readonly (readonly [number, number])[]>,
      /** 전설 공통 효과 3줄 (GDD 9-1 v6.425, 사용자 2026-12-07 "고유 효과는 그대로 갖고있고, 나머지 공통 효과를 3개 해서 그거 각각 변환, 세공, 강화할 수 잇게"):
       *  줄 = 효과 종류(방어구 풀 체력·방어·정신력·회피·받는 피해 − / 장신구 풀 = 장신구 옵션 전부) + 기본 수치. 기본 수치 = [최소, 최대] 안의 세공 굴림 q(0~1) 자리 (범위 = 사용자 2026-12-22 확정표, 올스탯·올속성·블록·받는 피해는 옛 범위 그대로).
       *  색(노멀·레어·영웅·전설) = q 가 cuts 아래 몇 번째 구간인지 — 하위 40% · 30% · 20% · 10%. 줄 강화 0~maxUp, 단계마다 × (1 + upStep) 곱(복리 — 세공 값이 클수록 이득) */
      legendOpts: {
        count: 3,
        armor: { hp: [0.09, 0.21], def: [0.06, 0.14], spr: [0.06, 0.14], dodge: [0.02, 0.04], taken: [0.018, 0.042] } as Record<string, readonly [number, number]>,
        accessory: { stat: [0.08, 0.2], allStat: [0.027, 0.063], elem: [0.05, 0.13], allElem: [0.024, 0.056], block: [0.024, 0.056], crit: [0.02, 0.04] } as Record<string, readonly [number, number]>,
        cuts: [0.4, 0.7, 0.9] as readonly number[],
        maxUp: 10,
        upStep: 0.05,
      },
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
      shopPrice: 30000,
      sellGold: { normal: 15, rare: 40, epic: 100, legendary: 250 } as Record<string, number>,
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
      //  blockSharePerLevel = 코등이 장착 블록 등장 확률(기본 공격 블록 몫 → 장착 블록 몫, %p — 사용자 2026-12-05 "장착한 블록 확률 증가 … 코등이도 효과 이거로") → +10 = 10%p
      //   (3칸 몸 기본 몫 15% → 5% = blockPool.basicShareFloor, 장착 블록 몫 85% → 95% ≈ 블록 수 +12% — 장신구 한 칸 수준) · damagePerLevel = 칼날 내 피해(물리·특수) → +10 = +10% = 출정품 '용기' 한 칸(power 0.1)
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
      /** 각인석 효과 6종 × 등급 [노말·레어·영웅·전설] (C.661, GDD 9-1 v6.388 사용자 2026-12-05 "무기 각인도 만들자. 일단 공속, 블속, 깡 힘, 깡 지능, 깡 속성, 내 블록 확률 증가 만들어." — provisional,
       *  옛 계열 블록 피해·강적·보스·치명 피해·시작 보호막 대체). 근거: 공속·블속 = 같은 등급 ★4 신발 공속 줄(5·7·9·12) · 힘·지능 = 같은 등급 ★4 장신구 힘 줄(4·5·7·9) ·
       *  속성 = 지금 진화체 속성의 속성 피해 %(옛 계열 블록 피해 각인 3·5·8·12% 그대로) · 블록 = 장착 블록 몫 %p(1·2·3·5, 코등이 +1~+5 몫 — 기본 몫 하한 5% = 3칸 15% 의 1/3) */
      engrave: { aspd: [5, 7, 9, 12], bspd: [5, 7, 9, 12], atk: [4, 5, 7, 9], int: [4, 5, 7, 9], element: [3, 5, 8, 12], blockShare: [0.01, 0.02, 0.03, 0.05] } as Record<string, readonly number[]>,
      engraveDrop: { normal: 0, elite: 0.08, boss: 0.25 } as Record<'normal' | 'elite' | 'boss', number>,
    },
    /** 출정품 (GDD 241-D 5, C.400 provisional — 이름·수치 마스터 위임): 칸 slots 개(3단계 해금, 241-0). 모험 출발 때 끼운 것마다 1개 소모 → 그 원정 동안 효과.
     *  power = 내 공격 피해 + value · guard = 받는 피해 − value · drop = 먹이·장비·출정품 드롭 확률 × (1 + value). price = 상점 골드(팔기는 그 절반, 236장).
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
    /** 전투용 소모품 (GDD 105장 수정 3·108장 3번, C.177 provisional): 장비 화면 소모품 칸에 넣으면 전투 [소모품]이 전투당 1번 쓴다. 값 = 골드 */
    battleItems: {
      // 체력 회복 물건 4종 (GDD 144장 1·145장 4, C.223 provisional): 모험 걷기·전투 중 + 방(마을)에서도 쓴다(GDD 5절 v6.491, C.760). daily = 상점 하루 판매 수(기기 날짜)
      // 소형 회복약 10%(id heal-patch) · 중형 회복약 25%(id battle-potion) · 대형 회복약 50%(id heal-salve) · 치료제 100%(옛 우라하라 체력 포션 id — 상인도 그대로 판다)
      'heal-patch': { effect: 'heal', fraction: 0.1, price: 500, daily: 5 },
      'battle-potion': { effect: 'heal', fraction: 0.25, price: 1250, daily: 3 },
      'heal-salve': { effect: 'heal', fraction: 0.5, price: 2750, daily: 2 },
      'w-hp-potion': { effect: 'heal', fraction: 1, price: 8000, daily: 1 },
      'battle-haste': { effect: 'haste', seconds: 5, spawnMult: 2, price: 1750 },
    } as Record<string, { effect: 'heal'; fraction: number; price: number; daily: number } | { effect: 'haste'; seconds: number; spawnMult: number; price: number }>,
    // 보관함 소모품 보유 상한(옛 inventory.consumableCap 9)은 삭제 (C.651, 사용자 2026-12-05 "소모품 보유갯수 제한 없애고")
  },
} as const;

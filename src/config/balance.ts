// 밸런스 설정 입구 (CLAUDE.md, docs/GDD.md 2장) — 수치는 전부 src/config/balance/ 에 영역별로 나눠 두었다. 다른 파일은 여기서 import 한다.
// 어느 키가 어느 파일인지는 아래 BALANCE 목록 그대로(COMBAT.x = balance/combat.ts 의 x). 수치를 바꾸면 이 파일의 BALANCE_VERSION 을 올린다.
// 세이브 필드 구조를 바꾸는 변경은 src/game/version.ts 의 SAVE_FORMAT_VERSION 을 올린다.

import { CONFIRMED } from './balance/confirmed';
import { COMBAT } from './balance/combat';
import { EVOLUTION } from './balance/evolution';
import { EVO_UNIQUES } from './balance/evoUniques';
import { TRANSCEND } from './balance/transcend';
import { ADVENTURE } from './balance/adventure';
import { ECONOMY } from './balance/economy';
import { ITEMS } from './balance/items';
import { MINIGAME } from './balance/minigame';
import { NEST } from './balance/nest';

export type { FoeLeaning, TybwModeNumbers } from './balance/types';

/** 수치를 바꾸면 올린다. 새 게임 시작 시 세이브에 기록된다. */
export const BALANCE_VERSION = 324; // C.1012 (GDD 17-4 v6.726, 사용자 2026-12-31 "그럼 공격 아끼겠지" — 전부 provisional): minigameDodge 게이지 1.2 → 1.5초·적 체력 14 → 11·오스큐라스 구간 간격/바라 배율 신설·단계별 빠르기와 바라 수. 다른 수치 그대로
// 이전: BALANCE_VERSION = 323; // C.1011 (GDD 8-9 v6.725, 사용자 2026-12-31 "수련은 그냥 수련권 있을 때 수련시켜놓으면 시간 지나면 알아서 스텟 오르는거로 하자." — provisional): training.session 신설(점수 6 · 레벨 0~5 시간·노력치 · 연속 5회 · 회마다 −20 · 강화 골드·수련권) · minigameDodge 5단계 추가. 전투 수치 그대로
// 이전: BALANCE_VERSION = 322; // C.1009 (GDD 17-4 v6.723 — 전부 provisional): minigameDodge 신설(미니게임 '피하기', 테스트 화면에서만). 다른 수치 그대로
// 이전: BALANCE_VERSION = 321; // C.1008 (GDD 8-5 v6.722, 사용자 2026-12-31 구상화·아란칼화 정식 내용 — 상대 세기 provisional): ascension.bossId 삭제 · ascension.trial(대상 12·구별 5번 뒤·가짜 승리 회복 10%·소모품 3번·가짜/진짜 세기) 신설
// 이전: BALANCE_VERSION = 320; // C.1007 (GDD 11-1 v6.721, 사용자 2026-12-31 "에스파다 도전은 아란칼, 만해 뒤로 넘겨."): unlocks.rankBattle 4단계 → 해방 클리어. 전투 수치 그대로
// 이전: BALANCE_VERSION = 319; // C.1004 (GDD 9-1·11-3 v6.718, 사용자 2026-12-31 '올스텟에 공속, 블속은 안들어간다. 별개임.'): 고유 효과 statAll(영왕의 신체·칭호 2개) 7종 → 5종. 5% 는 그대로
// 이전: BALANCE_VERSION = 318; // C.1003 (GDD 9-1·17-5 v6.717, 사용자 2026-12-31 "내가 옵션 추가 제거도 가능하게 해" — provisional): combatPower.unique.tickHeal 10 · winHeal 0.1 (새 회복 효과의 전투력 어림 몫). 기존 물건 수치 변화 없음
// 이전: BALANCE_VERSION = 317; // C.996 (GDD 7-6·8-3·6-8 v6.710, 사용자 2026-12-29 "노멀블록 3개는 기본으로 준거고 다른 블록이랑 교체식으로. 해제가 없는거지." — 수치 provisional): enhance.basicPerEmptySlot 삭제 · hpClassScale 강적 1.27·보스 1 분리 · difficulty.eliteEase(★2~ 되돌림)·normalEase(★1) 신설·bossEase ★2·peak 체력 · 챕터 보스 배율 3~8장 · 스토리 적 공격 A 112칸 다시 맞춤 · 탑 30·50층·요일던전 1단계·그랜드피셔·쟁탈전 8·9번 · refR 8-3·8-8 · 흙 3단계 되갚기
// 이전: BALANCE_VERSION = 316; // C.995 (GDD 6-4·9-1 v6.709, 사용자 2026-12-29 "타일이랑 각인석 종류 더 만들어" — 전부 provisional): weapon.engrave 새 12종·engraveFx · 특수 방 타일 10종 tileVariants.events·tiles.mirror·maze.rooms.boostByKind.feature·tileDraw.weights 다시 나눔(특수 방 16) · combatPower.unique 새 몫. 새 각인석·타일을 안 쓰면 전투 그대로
// 이전: BALANCE_VERSION = 315; // C.986 (GDD 9-1 v6.700, 사용자 2026-12-29 "은밀기동은 블록피해 말고, 1.5초간 힘+n퍼로 하자"): 은밀기동 각반 '회피하면 다음 블록 +35%' → '회피 시 1.5초간 힘 +40%'(40 은 provisional, gear.json) · combatPower.unique.evadeNext → evadePower 0.05(측정: 40% = 처치 시간 약 −2%)
// 이전: export const BALANCE_VERSION = 314; // C.985 (GDD 7절 v6.699, 사용자 2026-12-28 "아직 탄이랑 다른 블록이랑 모션속도 다르지않아?체크해봐" — provisional): combat.motion.blockHitRatio 1/3·cineMinSeconds 3 신설 = 블록 타격 시각이 모든 계열·체인·몸 같음. 블록 총 길이·피해량 그대로 · daily.levelAttack 1단계 0.6 → 0.63
// 이전: export const BALANCE_VERSION = 313; // C.983 (GDD 7-6·8-3 v6.697, 사용자 2026-12-28 "메인 40% 나머지 20%씩 할까?" · "상한은 100%임"): blockPool.mainShare 0.4·mainShareNormal 0.5 신설 · mainShareMax 0.6 → 1 · combatPower.unique.ownShare 삭제(견성겸은 실제 메인 몫으로 셈) · (provisional) 스토리 적 공격 A · recPower · 탑 20·35·45층·요일던전 3단계·보스전 뱌쿠야·토벌전 카라쿠라 공격 · eliteEase ★3 체력 1.05 → 1.15 · physBlocks.damageByElement 혈 1.1 → 1.17 · 3단계 흙 되갚기 1.25 → 1.12
// 이전: BALANCE_VERSION = 312; // C.982 (GDD 6-8·8-3 v6.696, 사용자 2026-12-25 "서브칸 3개뿐 아님?" — 수치 provisional): slotsPerEvolution 삭제(서브 칸 = 늘 3) · filledSpawnSeconds 4칸까지 · 스토리 적 공격 A · recPower · 탑 15·30·40층·요일던전 5~8단계·보스전 셋·토벌전 셋·쟁탈전 공격 · C.980 가드 수치 되돌림(★2 보스 공격 1.2 → 1.1 · 물리 고유 불 0.81·흙 0.95) · 뇌 0.98 → 0.97
// 이전: BALANCE_VERSION = 311; // C.980 (GDD 7-6·8-2·8-3·6-8 v6.694 — provisional): 옛 기본 블록 몫 표·하한 삭제 → filledSpawnSeconds·mainShareMax · enhance.basicPerEmptySlot 0.25 → 0.1 · combatPower.attack.blockShareWeight 1.2 → 0.55 · 스토리 적 공격 A(일반 35·어려움 36곳) · recPower · 가드 맞춤: 챕터 보스 배율 7장 0.78·8장 0.53 · 6장 강적 공격 2.7 · eliteEase ★3 1.05 · bossEase ★2 공격 1.2 · 흙 3단계 되갚기 1.25 · 물공 피해 불 0.79·흙 0.97
// 이전: BALANCE_VERSION = 310; // C.977 (GDD 7-2·9-1 v6.691, 사용자 2026-12-24 "장신구중에 모션 시간 감소 옵션도 추가하자" — provisional): gear.accLines.motion · legendOpts.accessory.motion · gear.motionCap · combatPower.attack.motionWeight 신설 · 우라하라 표에 모션 장신구·설계도 · sell.confirmAt 1000 → 1001(노말 장비 1개는 바로 팔림). 옵션을 안 낀 몸의 전투 수치 그대로
// 이전: BALANCE_VERSION = 309; // C.972 (GDD 5-4·5-5·5-7 v6.686, 사용자 2026-12-24 "상점 노말장비 5천원 … 보급 음식 500원 … 우라하라 상점에서 파는거 금액을 늘려야지"): gear.shopPrice 30000 → 5000 · food-scrap 300 → 500 · 우라하라 값 인상(wanderer.items 와 같은 물건 표, provisional) · 모험 상인 음식 값 · gear.sellLegendary 105000. 전투·골드 수입 그대로
// 이전: BALANCE_VERSION = 308; // C.971 (GDD 6-8·7-16·9-1 v6.685 — provisional): 측정 봇 = 게임 [자동 착용] — adventure.stages A 27곳 · hardStages A 24곳 · recPower · tower.attackByFloor 30~45층 · daily.levelAttack 6단계 · bossRushAttack·raidAttack · rank.rankAttack 10번 7.8 → 7.3 · combatPower.unique.critSpawn 0.04 → 0.03. 향전의 발톱 간격 2 → 4초(gear.json)
// 이전: BALANCE_VERSION = 307; // C.970 (GDD 5-7 v6.684, 사용자 확정 2026-12-24 "판매금액은 구매금액의 1/5"): sell.shopRate 0.02 → 0.2(가장 싼 정가 기준, engine/sellPrice.ts) · rateById·wandererGrade·gear.sellGold 삭제 · gear.sellLegendary 12500·sell.confirmAt 1000·오리히메 600(provisional). 전투 수치 그대로
// 이전: BALANCE_VERSION = 306; // C.969 (GDD 7-6 v6.683): 장착 블록 등장 % = 기본 블록이 준 몫을 장착 블록으로(블록 총 속도 그대로) — 전투 계산만, 수치 표 그대로
// 이전: BALANCE_VERSION = 305; // C.968 (GDD 8-1·6-8 v6.682 — provisional): combatPower 비중(공격·체력·속도·고유 효과 몫)·장착 블록 등장 항·recPower 표 — 표시·참고용 수치만, 전투·적·장비 수치 그대로
// 이전: BALANCE_VERSION = 304; // C.962 (GDD 9-4 v6.676, 사용자 2026-12-23 "45초는 너무 쎼고, 회복은 회복 량 말고 회복 주기를 늘려" — 주기 provisional): pets.unique every 까마귀 10 → 20 · 지옥나비 10 → 30(회복량 4% 그대로)
// 이전: BALANCE_VERSION = 303; // C.961 (GDD 8-7 v6.675 — provisional): physBlocks.damageByElement 불·물·천둥 · evoUniques 14칸 수치 · 측정 가드 ladder.lateSlack 신설·content.rank 아래쪽 0.15
// 이전: BALANCE_VERSION = 302; // C.960 (GDD 6-8·7-16 v6.674 — provisional): adventure.stages·hardStages R·A 전부 다시 잼 · storyTarget·storyGuard·recPower·star5From 신설 · content.refA·bossRushAttack·raidAttack 신설, bossRushScale·rankHp·rankAttack · tower 층 배율·attackByFloor · daily levelScale·levelAttack
// 이전: BALANCE_VERSION = 301; // C.959 (GDD 5-7·6 v6.673 — provisional): crossroads.goldByChapter · sell.rateById(구급상자 0.2) · sell.engrave 신설. 전투 수치 그대로
// 이전: BALANCE_VERSION = 300; // C.957 (GDD 5-1·11-2 v6.671): rank.recordJade 1 신설 — 등급 신기록 영옥(기획에 있었으나 지급이 빠져 있었다, 개수는 provisional). 전투 수치 그대로
// 이전: BALANCE_VERSION = 299; // C.954 (GDD 3-3 v6.668 — provisional): idle.clockAheadHours 24 신설(앞선 기기 시계 막힘 최대 시간)
// 이전: BALANCE_VERSION = 298; // C.953 (GDD 5-3·9-4 v6.667, 사용자 2026-12-22 "재료가 같은 특성 이랑 골드" — provisional): gacha.petTraitDraw.grades 신설 · pets.common 강화 골드 5,000 × 다음 단계·enhanceSame·kinds.flat·tierOf·sell 신설. 봇은 펫 특성을 안 쓴다
// 이전: BALANCE_VERSION = 297; // C.952 (GDD 5-3·5-6 v6.666, 사용자 2026-12-22 특성 강화·버리는 결과·10회 확정 — provisional): gacha.sure · traitEnhance 신설 · traitShop 16 → 23개(옛 1티어 4종은 2티어로: 피해 4 → 5% · 받는 피해 5 → 7% · 체력 5 → 7% · 치명 10 → 15%p), 특성별 price 삭제
// 이전: BALANCE_VERSION = 296; // C.948 (GDD 5-3·5-6 v6.662, 사용자 2026-12-22 특성 티어 4개 — 수치·확률 provisional): gacha.traitTiers 신설(60/27/11/2) · traitShop 4 → 16개(scripts/detach-sim.ts 로 티어끼리 맞춤 — 날 세우기 5 → 4% · 질긴 몸 8 → 5% · 집중 5 → 10%p)
// 이전: BALANCE_VERSION = 295; // C.945 (GDD 5-3·9-1·9-4 v6.660, 사용자 2026-12-22 "펫 공통특성도 가챠상점에 추가해. 1뽑 1만원으로" · "가방 칸 한 1000개로 늘려"): gacha.petTraitDraw.price 10000 신설 · pets.common.getGold(골드 400 구매) 삭제 · gear.cap 40 → 1000. 전투 수치 그대로
// 이전: BALANCE_VERSION = 294; // C.941 (GDD 9-1·9-2 v6.658, 사용자 2026-12-22 "전설템 고유효과는 … 특성처럼 아예 고유의 효과가 있어야댐" — 수치 provisional): gear 능력치 줄 = 내 능력치의 % 범위표 · combatPower.unique 신설 · 전설 고유 효과 수치(gear.json)
// 이전: BALANCE_VERSION = 293; // C.939 (GDD 5-3·5-5·9-1 v6.657, 사용자 2026-12-22 "각인석 뽑기는 가격 한 10만원 … 우라하라가 파는건 제일 좋은거 기준 한 300만원" · 건빵 묶음 값): gacha.engraveDraw.price 20000 → 100000 · wanderer w-engrave-rare/epic/legend 10000/22500/45000 → 150000/600000/3000000(레어·영웅 provisional) · w-snack-crate 2250 → 1200. 전투 수치 그대로
// 이전: BALANCE_VERSION = 292; // C.935 (GDD 11-2 v6.653, 사용자 2026-12-22 번호 쟁탈전 '번호마다 다른 규칙' — provisional): adventure.content.rank 에 rankHp·rankAttack 신설(번호별 체력·공격 배율, 상대 규칙을 켠 승률 10번 79% → 1번 26%). 규칙 수치 = data/ranks/rules.json. 다른 전투 수치 그대로
// 이전: BALANCE_VERSION = 291; // C.932 (GDD 3-8 v6.650, 사용자 2026-12-22 음식 후속): 대기 음식 = 정수 + 남은 소수 확률 굴림(장비 gearChance 와 같은 방식, 수치 idle.fullHour.food 0.125 그대로)
// 이전: BALANCE_VERSION = 290; // C.931 (GDD 3-8·4-5·5-3 v6.649, 사용자 2026-12-22 "음식 너무많이나와 여전히. 하루만 잠수타도 음식 몇십개가 쌓이던데" · "각인석 뽑기 추가" — provisional): idle.fullHour.food 2 → 0.125(24시간·교감 최대 48개 → 3개) · expedition.foodRate 0.07 → 0.035 · gacha.engraveDraw 신설(1회 20000, 노말 70·레어 22·영웅 7·전설 1) · gacha.currency 신설(뽑기 통화 — 지금 전부 골드)
// 이전: BALANCE_VERSION = 289; // C.930 (GDD 6-8 v6.648 검수504 결정 C, 마스터BC — provisional): adventure.gearHintFromChapter 6 신설(스테이지 창 '해방·장비 권장' 안내 시작 챕터). 전투 수치 그대로
// 이전: BALANCE_VERSION = 288; // C.929 (GDD 5절·6-8 v6.646 검수504 1·3·4번, 마스터BC — provisional): 구급상자 nest.medicinePrices·w-med-cure 1750 → 100(×25 예외) · adventure.stages R 2-2 75→74 · 2-3 77→75 · 2-4 80→79 · 2-5 105→108 · 2-6 109→118 · 2-7 112→122 · 3-1 128→126 · 3-6 156→160 · 3-7 162→166 · 3-8 166→170 · 3-9 170→173 · 3-10 174→176 · 4-5 223→230 · 4-6 236→240 (스토리 계단 c903 — 진화 직후 70~85%·보스 50~70%·첫 벽 ≥ 50% 목표, 일부 목표 미달)
// 이전: BALANCE_VERSION = 287; // C.919 (GDD 4·5절 v6.635, 사용자 2026-12-17 "먹이 통째로 삭제"): 특식 잔칫상(feast) 삭제 — foods·팔기 값·강적 드롭 5·떠돌이 상인 값·보물 먹이 17·보스 보상 먹이 feast → tonic(provisional)·떠돌이 상인 큰 식량 상자 삭제(값 삭제·진열 몫은 작은 식량 상자 줄에 더함·첫 방문 영웅 자리 = w-hp-potion 치료제, provisional). 그 밖 수치 그대로
// 이전: BALANCE_VERSION = 286; // C.917 (GDD 5-1·5-7 v6.633, 사용자 2026-12-17 "아니 이미 골드 존나 떠서 상점 가격 늘린건데 드랍을 왜 또 늘려 아 / 나중에 다른 던전으로 벌면 되니까 드랍 골드는 롤백시켜"): 모험 드랍 골드 C.915 ×25 취소(전투 150·500 → 6·20 · 보스 2500 → 100 · 갈림길 625 → 25 · 보물 500~1000 → 20~40 · 중복 펫 1000 → 40) · 판매가 옛 값(sell.prices·wandererGrade ÷25 · 장비 sellGold 75~1250 → 15~250 · shopRate 0.5 → 0.02 · confirmAt 2500 → 100). 사는 값·대기 보상·과식·먹이 확률·탑·요일던전 골드는 C.915 그대로
// 그 앞 이력 = docs/archive/balance-history.md

export const BALANCE = {
  expedition: CONFIRMED.expedition,
  battle: CONFIRMED.battle,
  absorb: CONFIRMED.absorb,
  elements: CONFIRMED.elements,
  rank: CONFIRMED.rank,
  shop: CONFIRMED.shop,

  // ── 임시값(provisional): 기획서 미정 항목을 프로토타입용으로 채우는 구역 (GDD 12장) ──
  // 여기 값은 확정이 아니다. 확정되면 기획서에 반영하고 이 구역에서 옮긴다.
  provisional: {
    skinUnlock: EVOLUTION.skinUnlock,
    absorb: EVOLUTION.absorb,
    specialEnemies: COMBAT.specialEnemies,
    foeExecute: COMBAT.foeExecute,
    risk: EVOLUTION.risk,
    twoTrack: TRANSCEND.twoTrack,
    hogyoku: TRANSCEND.hogyoku,
    hogyokuDrops: TRANSCEND.hogyokuDrops,
    transcendentKits: TRANSCEND.transcendentKits,
    transcendentGrowth: TRANSCEND.transcendentGrowth,
    rebirth: TRANSCEND.rebirth,
    liberation: COMBAT.liberation,
    training: NEST.training,
    minigameDodge: MINIGAME.dodge,
    sell: ECONOMY.sell,
    food: ECONOMY.food,
    testMode: NEST.testMode,
    elements: COMBAT.elements,
    stats: EVOLUTION.stats,
    combatPower: EVOLUTION.combatPower,
    difficulty: ADVENTURE.difficulty,
    adventure: ADVENTURE.adventure,
    tower: ADVENTURE.tower,
    evItems: ECONOMY.evItems,
    jadeShop: ECONOMY.jadeShop,
    foeLeaning: COMBAT.foeLeaning,
    specialDungeon: ADVENTURE.specialDungeon,
    abilitySlots: EVOLUTION.abilitySlots,
    abilityGain: EVOLUTION.abilityGain,
    trait4: EVOLUTION.trait4,
    gacha: ECONOMY.gacha,
    traitShop: ECONOMY.traitShop,
    traitEnhance: ECONOMY.traitEnhance,
    ascension: EVOLUTION.ascension,
    abilities: EVOLUTION.abilities,
    physBlocks: COMBAT.physBlocks,
    evoProfile: EVOLUTION.evoProfile,
    evoAbilityCaps: EVOLUTION.evoAbilityCaps,
    statConvert: EVOLUTION.statConvert,
    evoInvest: EVOLUTION.evoInvest,
    evoUniques: EVO_UNIQUES.evoUniques,
    evolution: EVOLUTION.evolution,
    autoRun: ADVENTURE.autoRun,
    endless: ADVENTURE.endless,
    battleTimeFail: COMBAT.battleTimeFail,
    maze: ADVENTURE.maze,
    expedition: ADVENTURE.expedition,
    tileDraw: ADVENTURE.tileDraw,
    tutorialRun: NEST.tutorialRun,
    tutorialScript: NEST.tutorialScript,
    tutorialRecover: NEST.tutorialRecover,
    unlocks: NEST.unlocks,
    startItems: ECONOMY.startItems,
    tiles: ADVENTURE.tiles,
    gold: ECONOMY.gold,
    boss: COMBAT.boss,
    tileVariants: ADVENTURE.tileVariants,
    nest: NEST.nest,
    blockPool: COMBAT.blockPool,
    combat: COMBAT.combat,
    wanderer: ECONOMY.wanderer,
    idle: NEST.idle,
    tilePresets: ADVENTURE.tilePresets,
    pets: ITEMS.pets,
    gear: ITEMS.gear,
    blueprint: ITEMS.blueprint,
    smith: ITEMS.smith,
    weapon: ITEMS.weapon,
    sortie: ECONOMY.sortie,
    battleItems: COMBAT.battleItems,
  },
} as const;

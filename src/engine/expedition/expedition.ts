// 원정 엔진 (GDD 1장, 2-1, 6장). 종족 무관 순수 로직. 화면은 상태만 읽고, 시간(칸당 5초·배속)은 화면이 돌린다.
// 상태는 평범한 객체(rng 포함)라 structuredClone 으로 복제할 수 있고, 같은 시드 = 같은 원정.

import { numText } from '../../numText';
import { getFaction } from '../../data/factions';
import { MATERIAL_IDS } from '../../data/materials';
import { BALANCE } from '../../config/balance';
import { getEnemy, scaleEnemy } from '../../data/enemies';
import { bossChanceOfRun } from '../adventure';
import { clampEndlessLevel, endlessLapRewardMult, endlessRA, endlessStageId } from '../endless';
import { recommendedPower } from '../combatPower';
import { stageEnemyScale, stageStar, starForR, stageRA, type StageDiff } from '../difficulty';
import { ADVENTURE_MODES, getStage, chapterOfStage, type AdventureKind } from '../../data/adventure';
import { applyDifficultyToParams, clampExpeditionDifficulty, clampStreak, difficultyEnemyScale, difficultyGoldMultiplier, difficultyRewardMultiplier, recommendedDifficulty, scaleEv, streakEnemyFactor } from '../difficulty';
import { DEFAULT_GROUND_ID, getGround, isGroundId } from '../../data/grounds';
import { chapterEnemyPool, enemyPool, gateSpecialEnemies, pickFromPool, specialEnemyGate } from '../enemyPool';
import { STAT_IDS, type EnemyDef, type EnvironmentPreset, type StatId } from '../../data/schema';
import { deckTilesFor, getTile, upgradeIdOf } from '../../data/tiles';
import { buildBattleRecord, createCombat, evoCarryOut, liberationStartGaugeOf, newCombatScript, type CombatParams, type CombatState } from '../combat';
import { createRng, nextFloat, nextInt, type Rng } from '../rng';
import { rollTrainingTicket } from '../training/training';
import { getTrait } from '../../data/traits';
import {
  absorbModeRule, absorbRisk, addEnhance, blocklessReason, breakthroughSpawnBonus, buildCombatParams, buildOffer, changeRisk, isSpecialTrait, cloneBuild, gainTrait, ownsTraitBlock, lateLapRisk,
  autoAbsorbChoice, isFull, tidySlots, newBuild, releaseEffect, type AutoAbsorbChoice, type AutoAbsorbOptions, type AutoAbsorbState, type AbsorbMode, type AbsorbOffer, type BuildState, type EngineEvent, type GainPlace, type RiskState,
} from '../absorb';
import {
  addEv, addEvFree, applyEvolutionToParams, kitActive, cloneEvolution, newEvolution, recordEvolutionAbsorb, recordEvolutionDotKill, recordEvolutionElite, recordEvolutionRelease, recordEvolutionStep,
  type EvolutionState,
} from '../evolution';
import type { AbsorbRecord, BattleRecord, RunRecord } from '../runLog';
import { foodRate, rollBattleFoodMult, rollCount, type FoodSettlement } from '../food';
import {
  applyTraitBoosts, combineMods, drawDraft, makeEvent, mutationMods, rollMutation, synergyAt, synergyMods, upgradeMods, type EventPending, type VariantMods,
} from './variants';
import type { FoodId } from '../faction';
import { getBoss, groundBossId, isBossId } from '../../data/bosses';
import { getBossRush } from '../../data/bossRush';
import { killsByEnemy } from '../enemyDex';
import { dirOf, generateMaze, mazeChoices, mazeRules, type Maze, type MazeDir } from './maze';
import { getMazeDungeon, groundMazeSpec } from '../../data/maze';
import { stageBossFoe, stageFoeAt, stageMaze, stageRoomFoe } from '../../data/adventure/maps';
import type { BossSetup } from '../combat';
import { SORTIE_IDS, sortieMods } from '../sortie';
import { applyPetsToParams, petBonus, petTraitSum, rollAnyPet, type PetCarry } from '../pet';
import { applyBossWall, applyFoeLeaning, raidLeaning } from '../foeLeaning'; // 토벌전 끝 보스 숨은 피해 성향 (C.576)
import { rollWandererMeet, wandererLeaveAt } from '../wanderer';
import { applyRoomFx, forgedCarry, isFeatureEvent, mirrorEnemy, resolveFeature, roomValue, takeShortcut, type RoomFx } from './featureRoom';
import { goldGainMultOf, winConditionOf } from '../../data/uniqueFx';
import { applyGearToParams, rollGear, rollGrade, type GearCarry, type GearRoll } from '../gear';
import { rollEngrave } from '../weapon';
import { kitRiskDrainOf, kitRiskFloorOf } from '../transcendKit';
import { trait4CondsOf, traitGrowthOf } from '../evolution/traitPool';

const EX = BALANCE.expedition;
const PX = BALANCE.provisional.expedition;
const AX = BALANCE.provisional.absorb;
const RX = BALANCE.provisional.risk;
const FX = BALANCE.provisional.food;
const GX = BALANCE.provisional.gold;
/** 전리품 난수 시드 = 원정 시드 xor 이 값 */
const LOOT_SEED_SALT = 0x5f3759df;
/** 타일 변수 난수 시드 = 원정 시드 xor 이 값 (드래프트·변이·이벤트 내용이 적·타일·흡수 난수를 바꾸지 않게) */
const VARIANT_SEED_SALT = 0x2545f491;
/** 자유 원정 보스 등장 굴림(GDD 37장) 전용 난수 소금: 바퀴마다 시드에서 새로 만든다 (적·타일·흡수 난수를 바꾸지 않는다) */
const FREE_BOSS_SEED_SALT = 0x1b873593;
/** 펫 굴림 (GDD 90장): 바퀴마다 (시드 ^ 이 값 ^ 바퀴) — 원정 난수(rng·lootRng·varRng)를 건드리지 않는다. 펫이 없으면 굴리지 않는다 */
const PET_SEED_SALT = 0x7f4a7c15;
/** 출정품 드롭 굴림 (GDD 241-D 5): gearDrops 일 때만(게임만). 이긴 전투마다 sortie.dropChance[상대 등급] × 출정품 드롭 배율 → 3종 고르게 1개 */
function rollSortieDrop(exp: ExpeditionState, from: 'normal' | 'elite' | 'boss'): void {
  if (!exp.gearDrops || exp.tutorial || SORTIE_IDS.length === 0) return;
  const rng = createRng((exp.seed ^ SORTIE_SEED_SALT ^ Math.imul(exp.battles.length, 2654435761)) >>> 0);
  const chance = BALANCE.provisional.sortie.dropChance[from] * (1 + sortieMods(exp.sortie).drop) * stageModeMult(exp, 'drop');
  if (nextFloat(rng) >= Math.min(1, chance)) return;
  const id = SORTIE_IDS[Math.min(SORTIE_IDS.length - 1, Math.floor(nextFloat(rng) * SORTIE_IDS.length))]!;
  (exp.sortieFinds ??= []).push({ id, lap: lapNoOf(exp), from });
}
const SORTIE_SEED_SALT = 0x5047a11e;
/** 장비 재료 드롭 굴림 (C.663, 대장장이 재료 — provisional smith.matDrop): gearDrops 일 때만. 이긴 강적·보스 전투마다 확률 → 재료 22종 중 무작위 count 개. 따로 만든 난수 */
export function rollMatDrop(exp: ExpeditionState, from: 'normal' | 'elite' | 'boss'): void {
  const D = BALANCE.provisional.smith.matDrop;
  if (!exp.gearDrops || exp.tutorial || MATERIAL_IDS.length === 0 || (D.chance[from] ?? 0) <= 0) return;
  const rng = createRng((exp.seed ^ MAT_SEED_SALT ^ Math.imul(exp.battles.length, 2654435761)) >>> 0);
  if (nextFloat(rng) >= D.chance[from]) return;
  const [lo, hi] = D.count;
  const n = lo + Math.min(hi - lo, Math.floor(nextFloat(rng) * (hi - lo + 1)));
  const mats: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const id = MATERIAL_IDS[Math.min(MATERIAL_IDS.length - 1, Math.floor(nextFloat(rng) * MATERIAL_IDS.length))]!;
    mats[id] = (mats[id] ?? 0) + 1;
  }
  (exp.matFinds ??= []).push({ mats, lap: lapNoOf(exp), from });
}
const MAT_SEED_SALT = 0x1d8e4e27;

/** 장비 드롭 굴림 (GDD 91장 2번): 이긴 전투마다 (시드 ^ 이 값 ^ 전투 번호) — 원정 난수를 건드리지 않는다. gearDrops 가 아니면 굴리지 않는다 */
const GEAR_SEED_SALT = 0x2f6b9d43;
/** 각인석 드롭 굴림 (C.583): 장비 드롭과 다른 난수 */
const ENGRAVE_SEED_SALT = 0x5a17c3e9;
/** 영구 타일 굴림 전용 난수 (GDD 121장 4 ①): 원정 끝에 한 번 */
const PERM_TILE_SEED_SALT = 0x3c6ef372;
/** 수련권 드롭 굴림 (GDD 216장 1): 이긴 전투마다 (시드 ^ 이 값 ^ 전투 번호) — 원정 난수를 건드리지 않는다 */
const TICKET_SEED_SALT = 0x4cf5ad43;
const TV = BALANCE.provisional.tileVariants;
const BX = BALANCE.provisional.boss;
const TUT = BALANCE.provisional.tutorialRun;
const TT = BALANCE.provisional.tiles;

export type ExpeditionPhase = 'moving' | 'battle' | 'absorb' | 'rest' | 'nest-choice' | 'event' | 'ended';
/** abort = 원정 도중 [귀환하기] (GDD 81장, C.132): 모은 것은 지키고 이번 바퀴 완주 보상·연속 클리어는 없다.
 *  abandoned = 이어 하지 못한 원정 (GDD 192장 1, C.311): 나간 뒤 시한을 넘겼거나(stale) 새 패치(version)면 패배 규칙 그대로 정산 — 이유는 ExpeditionState.abandoned·RunRecord.abandoned */
/** 토벌전 고정 길 (C.566): road[칸] = 일반·강적 (없는 칸 = 그냥 지나감), bossCell 에 보스(보스전 보스 id) */
export interface RaidRun {
  road: Readonly<Record<number, 'normal' | 'elite'>>;
  bossId: string;
  bossCell: number;
  /** 적 기준 능력치 R · 공격 지수 A (GDD 6-16 v6.445, 코딩 F — 작전 권장 스테이지 × 난이도). 없으면 옛 ★ 식(difficulty) */
  ra?: { R: number; A: number };
}

export type EndReason = 'returned' | 'forced-max-laps' | 'battle-lost' | 'exhausted' | 'tutorial-clear' | 'abort' | 'abandoned' | 'raid-clear' | 'map-clear' | 'time-over';
/** 이어 하지 못한 이유 (C.311): stale = 나간 뒤 시한 초과, version = 밸런스 버전 다름(새 패치), corrupt = 중간 저장 손상(상태 없이 기록만) */
export type AbandonReason = 'stale' | 'version' | 'corrupt';

/** 지금 치를 전투 (전투 엔진에 넘길 재료) */
export interface PendingBattle {
  enemy: EnemyDef;
  seed: number;
  params: Partial<CombatParams>;
  cell: number;
  lap: number;
  elite: boolean;
  /** 조합 효과로 강적이 된 전투 */
  combo: boolean;
  /** 이 전투를 일으킨 타일 id (야생 전투면 null) */
  tileId: string | null;
  /** 이긴 뒤 정산 배율 (GDD 25-5 시너지·변이·상위 타일·함정). 없으면 모두 기본값 */
  mods?: BattleMods;
  /** 이 칸이 속한 인접 시너지 id (없으면 null) */
  synergy?: string | null;
  /** 함정을 밟고 들어온 전투 (시작 체력 ↓, 이기면 보상 ↑) */
  trap?: boolean;
  /** 사냥 무리 2연전의 두 번째 전투 */
  second?: boolean;
  /** 보스전이면 보스 id (GDD 25-3 · GDD 37장 → 스토리 모험 끝방 보스) */
  boss?: string | null;
}

/** 전투 정산 배율 (GDD 25-5) */
export interface BattleMods {
  rewardMult: number;
  goldMult: number;
  foodMult: number;
  foodChanceBonus: number;
  absorbBonus: number;
  extraBattle: number;
  eliteSoulBonus: number;
  /** 흡수 후보 수 배율 (포식자 둥지, C.124 — 없으면 1) */
  absorbMult?: number;
  /** 이기면 오르는 노력치 (뼈 표식/수련 말뚝, C.124 — 없으면 0) */
  trainingEv?: number;
}

const NO_MODS: BattleMods = { rewardMult: 1, goldMult: 1, foodMult: 1, foodChanceBonus: 0, absorbBonus: 0, extraBattle: 0, eliteSoulBonus: 0 };

/** 원정에서 얻거나 쓴 골드 한 건 (GDD 25-5, C.57): 양수 = 얻음(패배하면 마지막 바퀴 것을 잃는다), 음수 = 상인에게 씀 */
export interface GoldEntry {
  amount: number;
  lap: number;
}

/** 바퀴 끝 드래프트 (GDD 25-5 ①): 카드 3장 중 1장(picked = 고른 칸, 아직이면 null) */
export interface DraftState {
  lap: number;
  options: string[];
  picked: number | null;
}

/** 타일 변수 기록 (런 로그 GDD 9장 → RunRecord): 시너지는 짝에 들어설 때마다, 이벤트는 고른 것 */
export interface VariantLog {
  synergies: { id: string; lap: number }[];
  mutations: { id: string; lap: number }[];
  events: { event: string; choice: string; lap: number }[];
  drafts: { tileId: string; lap: number }[];
}

export interface Acquired {
  tileId: string;
  lap: number;
}

/** 보스전 한 판의 결과 (런 로그 bossBattles 재료, GDD 25-3) */
export interface BossBattleResult {
  bossId: string;
  won: boolean;
  durationSeconds: number;
  /** 닿은 페이즈 (1부터) */
  phase: number;
  /** 기믹으로 봉인된 블록 수 */
  seals: number;
  lossReason: 'hp' | 'timeout' | 'executed' | null;
}

/** 모험 보스 등장 (GDD 37장, 원정 형식 8 → 스토리 모험 끝방 보스): 옛 자유 원정 이긴 보스 목록(지금은 늘 빈 목록), 등장(원정당 최대 1번), 싸운 결과 */
export interface FreeBossRun {
  /** 옛 자유 원정: 한 번 이긴 보스 id (C.734 부터 늘 빈 목록 — 자유 모험·옛 스토리 없음) */
  beaten: string[];
  /** 이번 원정에 나온 보스: 보스 id·바퀴·칸. 아직이면 null */
  appear: { bossId: string; lap: number; cell: number } | null;
  /** 싸운 결과 (런 로그 bossBattles 재료). 아직이면 null */
  result: BossBattleResult | null;
  /** 무한 모험: 지난 바퀴들의 보스전 결과 (순서) — 정산 때 result 와 함께 도감·런 로그에 남긴다. 없으면 없음 */
  past?: BossBattleResult[];
}

/** 원정에서 얻은 먹이 (GDD 23-1 전리품). 패배하면 마지막 바퀴 것을 잃는다 */
export interface AcquiredFood {
  food: FoodId;
  lap: number;
}

export interface AcquiredTrait {
  traitId: string;
  lap: number;
}

export interface ExpeditionState extends RiskState {
  /** 둥지 교감·환생 횟수 (GDD 8-6 4단계 특성 조건 입력, 코딩381). 옛 중간 저장엔 없음 = 0 */
  bond?: number;
  rebirths?: number;
  /** 붕옥·초월자 패시브 (GDD 22-3, C.59). 옛 원정 중간 저장에는 없다(= 0) */
  statBonus?: number;
  /** 붕옥 데미지 (GDD 12-3 v6.406, C.679): 내 피해 + 비율. 옛 원정 중간 저장에는 없다(= 0) */
  hogyokuDamage?: number;
  runId: number;
  factionId: string;
  /** 사냥터 id (GDD 24-2, 원정 형식 4): 출현 속성·먹이 표. 배치 단계에서 고른다 */
  groundId: string;
  /** 원정 난이도 ★ (GDD 32-1, C.75): 적 기준 능력치 = ★n 단계 기준·체력·공격 배율·보상 배율. 자유 원정은 배치 단계에서 고르고(기본 = 내 단계), 옛 스토리 화는 화 데이터의 ★ */
  difficulty: number;
  /** 연속 클리어 수 (GDD 32-1 10번, C.75): 출발 때 세이브에서 가져온 "같은 ★ 연속 클리어" 수 → 적 +5%/연속, 먹이·노력치 +5%/연속, 골드 +2%/연속(상한). 스토리 화는 0. 스테이지 모험은 늘 0(연속 클리어 폐지, C.678) */
  streak: number;
  /** 일반 모험 스테이지·난이도 (GDD 6-1·6-8 v6.405, C.678): 있으면 적 세기 = 스테이지 R·A × 난이도 배율, 사냥터 = 챕터 사냥터, difficulty(★) 는 R 에 맞는 ★ 별칭(바퀴 공격 배율·장비 ★·특수 적 문턱용). 옛 원정·스토리·탑 등은 없음 */
  stage?: StageRunState;
  seed: number;
  rng: Rng;
  maxLaps: number;
  phase: ExpeditionPhase;
  hunger: number;
  condition: number;
  /** 출발 때 컨디션 (GDD 42장 3번: 바퀴당 감소 하한의 기준). 옛 중간 저장에는 없다 → 하한 없음 */
  startCondition?: number;
  /** 보상으로 뽑힐 타일 id (중복 가능). C.140 (GDD 85장 11번, 덱 개념 삭제): 출발 때 = 가진 타일 전부, 배치 단계가 끝나면 놓은 타일(놓은 게 없으면 그대로) */
  deck: string[];
  /** 배치 단계 동안만: 길에 놓을 수 있는 최대 칸 수 (GDD 85장 11번 '8칸'). finishPlanning 이 지운다 */
  planLimit?: number;
  /** 원정 중 획득했지만 아직 놓지 않은 타일 */
  hand: string[];
  /** 임시 타일 (GDD 121장 4 ②, 세이브 형식 53): 손(hand) 안의 임시 타일 id(중복 가능, hand 의 부분 집합)·임시 타일이 놓인 칸. 원정이 끝나면 사라진다(가방·acquired 에 안 들어감) */
  tempHand?: string[];
  tempCells?: number[];
  /** 이번 원정에서 받은 임시 타일 기록 (런 로그 continueRun) */
  tempLog?: { tileId: string; lap: number; from: 'win' | 'elite' | 'absorb' | 'lap' | 'draft' }[];
  /** 원정 끝 영구 타일 굴림 결과 (GDD 121장 4 ①): 타일 id, 꽝이면 null, 굴림 대상이 아니면 없음 */
  permTile?: string | null;
  /** 길 칸 옆 슬롯: 칸 번호 → 놓은 타일 id (0번 둥지 칸은 슬롯 없음). 한 번 놓으면 원정 동안 유지 */
  slots: (string | null)[];
  acquired: Acquired[];
  /** 이번 바퀴에서 야생 전투가 일어날 칸 (놓은 타일이 없는 칸 중에서 뽑는다) */
  wildCells: number[];
  elitesThisLap: number;
  victoriesThisLap: number;
  tilesThisLap: number;
  /** 바퀴별 치른 전투 횟수 (index 0 = 1바퀴) */
  battlesByLap: number[];
  pending: PendingBattle | null;
  battles: BattleRecord[];
  /** 흡수 빌드(특성 보유·슬롯) 사본. 귀환하면 세이브에 합쳐진다 */
  build: BuildState;
  /** 이번 바퀴 시작 때의 슬롯. 패배하면 슬롯을 이것으로 되돌린다("마지막 바퀴에서 얻은 것만 잃는다") */
  lapStartSlots: (string | null)[];
  /** 그때 빈 블록이 낀 칸 (GDD 8-3 — 없으면 안 낌) */
  lapStartBlank?: number;
  /** 이 모험 정산에서 '빈 블록'을 얻었다 (결과 화면 줄 — GDD 8-3) */
  blankBlockGot?: true;
  /** 원정 중 새로 얻은 특성 (패배 시 마지막 바퀴 것을 잃는다) */
  acquiredTraits: AcquiredTrait[];
  /** 흡수 화면 대기 중인 제안 (phase 'absorb') */
  absorbOffer: AbsorbOffer | null;
  absorbRecords: AbsorbRecord[];
  /** 먹이 전리품 (GDD 23-1): 얻은 순서대로. 귀환하면 세이브 공유 자원에 들어간다 */
  foodLoot: AcquiredFood[];
  /** 전리품 전용 난수: 원정 난수(rng)와 따로 굴려 적·타일·흡수 결과를 바꾸지 않는다 */
  lootRng: Rng;
  /** 진화 상태 사본 (GDD 20-5): 걸음·흡수 속성·노력치·놓아줌·강적·돌파가 쌓이고, 귀환하면 세이브에 합쳐진다. 진화 자체는 둥지에 돌아와서 */
  evolution: EvolutionState;
  /** 지나온 시간(초, 배속 전 기준) */
  elapsedSeconds: number;
  lapsCompleted: number;
  outcome: 'returned' | 'defeated' | null;
  endReason: EndReason | null;
  /** C.311 (GDD 192장 1): endReason 'abandoned' 일 때 그 이유. 끝난 원정에만 있다 */
  abandoned?: Exclude<AbandonReason, 'corrupt'>;
  /** C.878 (GDD 6-11 v6.591): 도중 귀환이 없는 모험을 [포기]로 끝냈다(endReason 'abort'). 정산 때 컨디션 패널티(giveUpConditionLoss). 끝난 원정에만 있다 */
  gaveUp?: true;
  /** 귀환 처리 때(game.ts recordExpedition) 먹이를 보유에 넣은 결과. 결과 화면 표시용, 원정 중에는 없다 */
  foodSettled?: FoodSettlement;
  /** 귀환 처리 때 보스 첫 처치 영옥 (C.734 game.ts settleFreeBoss — 옛 스토리 보스 첫 처치 영옥을 옮김). 결과 화면 표시용 */
  bossFirstJade?: number;
  /** 귀환 처리 때 스테이지 클리어 정산 결과 (game.ts — C.678: 첫 클리어·영옥·새로 열린 스테이지). 결과 화면 표시용 */
  stageSettled?: import('../adventure').StageSettlement;
  /** 무한 모험 정산 (C.738 — recordExpedition 이 채운다, 결과 창: 최고 기록·영옥·열린 난이도) */
  endlessSettled?: import('../endless').EndlessSettlement;
  /** 해방 (GDD 83장): 이 원정 전투에서 해방 버튼을 쓸 수 있는가 (C.134 부터 늘 켬 — false 는 테스트용), 수련 완료(고유 효과 강화) */
  liberationEnabled?: boolean;
  liberationTrained?: boolean;
  // ── 타일 변수 (GDD 25-5, C.57, 원정 형식 5) ──
  /** 드래프트·인접 시너지·이벤트·바퀴 변이를 켠다 (게임은 켬, 옛 점검 봇·테스트는 끔). 상위 타일 효과와 골드는 늘 켜짐 */
  tileVariants: boolean;
  /** 타일 변수 전용 난수 */
  varRng: Rng;
  /** 이번 바퀴 변이 id (없으면 null) */
  mutation: string | null;
  draft: DraftState | null;
  /** 밟은 이벤트 타일 (phase 'event') */
  eventPending: EventPending | null;
  /** 출발 때 가진 골드 (세이브 공유 자원). 상인은 이것 + 원정에서 번 골드로 산다 */
  goldBank: number;
  goldLoot: GoldEntry[];
  /** 제단으로 올린 특성 위력 (특성 id → +비율, 이번 원정 동안) */
  traitBoosts: Record<string, number>;
  /** 다음 전투 시작 보호막 (최대 체력 비율) */
  nextShield: number;
  /** 이어 오는 체력 (GDD 107장, 원정 형식 — 세이브 형식 50): 최대 체력 대비 비율. 전투가 끝난 체력이 다음 전투 시작 체력, 바퀴를 이어 돌아도 그대로, 둥지로 귀환하면 새 원정 = 1 */
  hpFraction: number;
  /** 함정: 다음 전투 시작 체력 ↓·이기면 보상 ↑ */
  trapArmed: boolean;
  /** 사냥 무리 2연전: 다음 advance 에서 같은 칸에서 한 번 더 싸운다 */
  queuedBattle: { cell: number; synergy: string | null } | null;
  /** 지금 휴식의 회복 배율 (상위 타일·시너지, phase 'rest') */
  restMult: number;
  /** 지금 휴식이 영혼 샘/정화의 샘인가 (C.124, phase 'rest' — 회복 대신 리스크만 크게) */
  restSpring?: boolean;
  /** 바로 앞 칸에서 효과가 난 타일 (메아리, C.124): 이벤트 타일은 밟으면 사라지므로 밟은 순간의 id 를 둔다. 메아리 칸·보스 칸·빈 칸이면 null */
  lastTile?: { cell: number; tileId: string } | null;
  /** 바퀴 변이(폭풍)로 더 받는 붕옥 재료(고순도 윤활제, 옛 영혼 결정) */
  bonusSoul: number;
  /** 이 원정에서 얻은 초월 조각 (GDD 12-4 v6.048, C.441): 정산(recordExpedition) 때 채운다 — 결과 화면 표시용. 초월자 트랙만 */
  transcendShards?: number;
  variantLog: VariantLog;
  /** 모험 보스 등장 (GDD 37장 → 스토리 모험 끝방 보스, C.734). 튜토리얼·토벌전은 null */
  freeBoss: FreeBossRun | null;
  /** 갈래 지도 (GDD 6-17, C.593 — 일반 모험 B형). 있으면 바퀴 길 대신 지도 칸을 고르며 간다(지도는 seed 로 다시 만든다 — 저장은 시드·지나온 칸만) */
  branch?: BranchRun | null;
  /** 토벌전 고정 길 (C.566, GDD 6-16 v6.246 — 특수던전): 1바퀴, 타일·드래프트·흡수·바퀴 끝 창·전리품 없음, 정해진 칸에 일반·강적, 마지막 칸 = 보스.
   *  정산은 원정 기록(recordExpedition)이 아니라 특수던전(settleSpecialRun)이 한다 — 중간 저장도 하지 않는다 */
  raid?: RaidRun;
  /** 첫 원정 튜토리얼 (GDD 67장, C.120): 고정 짧은 길 → 약한 적 1마리 → 흡수 화면(시스템상 흡수 아님) → 끝. 없으면 일반 원정 */
  tutorial?: boolean;
  /** 타일 잠금 (GDD 64장, 첫 진화 전): 드래프트(이벤트 타일 포함)가 나오지 않는다. 덱은 비어 있다 */
  tilesLocked?: boolean;
  /** 튜토리얼 첫 흡수 보상 (GDD 67장 3번): 흡수 기록 대신 모든 능력치 노력치. 귀환 때 런 로그 tutorialRewards 로 */
  tutorialReward?: TutorialReward | null;
  /** 원정 시작 때 노력치 (결과 화면 '힘 +3' 칩 = 끝 − 시작, GDD 217장 3). 옛 중간 저장엔 없음 → 칩 없음 */
  evStart?: Record<StatId, number>;
  /** 이번 원정에서 상한에 막혀 못 오른 노력치 (결과 화면 '가득' 표시, GDD 217장 3) */
  evBlocked?: Partial<Record<StatId, number>>;
  /** 데리고 간 펫 (GDD 90장, C.144): 출발 때 친밀도까지 복사. 없으면 펫 효과 없음 */
  pet?: PetCarry | null;
  /** 2번째 칸 펫 (GDD 8-7 1차 추성 펫 칸 +1, C.506): 전투에서 같이 공격만(피해 × power), 바퀴는 친밀도로 센다. 다른 펫 효과(골드·배부름·보호막·찾기)는 1번째 칸만 */
  pet2?: PetCarry | null;
  /** 바퀴 끝 펫 굴림을 하나 (게임만 켬 — 점검 봇·테스트는 끔) */
  petDrops?: boolean;
  /** 이 원정 바퀴 끝 보상으로 나온 펫 (귀환 때 game.ts 가 보관함에 넣거나, 이미 가졌으면 골드로) */
  petFinds?: { petId: string; lap: number }[];
  /** 낀 장비 합계 (GDD 91장, C.150): 출발 때 복사. 없으면 장비 효과 없음 */
  gear?: GearCarry | null;
  /** 이긴 전투에서 장비가 나올 수 있나 (게임만 켬 — 점검 봇·테스트는 끔) */
  gearDrops?: boolean;
  /** 장비 드롭을 방어구로만 (C.915 — 장신구가 아직 안 열린 몸: 못 끼는 장신구가 나오지 않게). 없으면 방어구·장신구 무작위 */
  gearArmorOnly?: boolean;
  /** 이 원정에서 나온 장비 (귀환 때 game.ts 가 보관함에 — 가득이면 골드로) */
  gearFinds?: { roll: GearRoll; lap: number; from: 'normal' | 'elite' | 'boss' }[];
  /** 이긴 전투에서 무기 아이템(각인석)이 나올 수 있나 (C.840, GDD 10-2 — 무기 해금 전엔 없음, 장비와 따로 판정). 게임만 켬 */
  weaponDrops?: boolean;
  /** 이 원정에서 나온 각인석 (GDD 9-1 v6.269, C.583): 귀환 때 game.ts 가 가방(shared.engraves)에 — 지고 와도 받는다. 옛 원정 저장엔 없음 */
  engraveFinds?: { stone: string; lap: number; from: 'normal' | 'elite' | 'boss' }[];
  /** 이 원정에서 나온 수련권 (GDD 216장 1, C.354): 강적·보스를 이긴 전투마다 굴림. 귀환 때 game.ts 가 수련권에 더하고 런 로그 trainingTickets 에 남긴다. 옛 원정 저장엔 없음 */
  ticketFinds?: { lap: number; from: 'elite' | 'boss'; enemyId: string }[];
  /** 출발 때 돌봄 상태 (GDD 102-2): 쇠약 = 전투 시작 최대 체력 −weakMaxHpCut, 피곤 = 블록 생성 간격 +tiredSpawnSlow. 없으면 효과 없음 */
  care?: CareCarry;
  /** 모험 소모품 사용 기록 (GDD 212장 2·5, 세이브 형식 66): 소모품 칸에 끼운 것을 쓴 바퀴·품목·쓴 곳. 지금 바퀴 번호가 있으면 이번 바퀴는 '사용함'(걷기·전투 어디서든 바퀴당 1번).
   *  런 로그 원정 기록 lapItems 로 그대로 간다. 옛 중간 저장에는 없다(= 아직 안 씀) */
  lapItems?: LapItemUse[];
  /** 수련 게이지 (GDD 12-4 v6.069 이치고 무월수련, C.454): 게이지 소모형 kit 트랙에서 리스크(호로화)가 0 일 때 차는 값 — 전투가 끝나면 이어지고, 보스전 시작·최후의 월아천충 때 0. 옛 중간 저장엔 없음(= 0) */
  kitMastery?: number;
  /** 진화체 고유 능력의 원정 동안 잇는 스택 (GDD 8-7 1차, C.499 — 스택 정의 carry): 스택 이름 → 값. 전투가 끝나면 끝 값을 다음 전투 시작 값으로. 옛 중간 저장엔 없음(= 0) */
  evoCarry?: Record<string, number>;
  /** 특수 방이 남긴 효과 (GDD 6-4, C.995 — featureRoom.ts). 옛 중간 저장엔 없음 */
  roomFx?: RoomFx;
  /** 이번 원정에 쓴 출정품 (GDD 241-D 5, 세이브 형식 74): 출발 때 칸마다 1개 소모한 품목 id. 효과 = sortieMods (공격 피해·받는 피해·드롭). 런 로그 원정 기록 sortie 로 간다. 옛 중간 저장에는 없다(= 없음) */
  sortie?: string[];
  /** 이 원정에서 나온 출정품 (GDD 241-D 5): 귀환 때 game.ts 가 가방에 (가득이면 버림) */
  sortieFinds?: { id: string; lap: number; from: 'normal' | 'elite' | 'boss' }[];
  /** 이 원정에서 나온 장비 재료 (C.663, 형식 114): 귀환 때 game.ts 가 가방에(지고 와도 받음) */
  matFinds?: { mats: Record<string, number>; lap: number; from: 'normal' | 'elite' | 'boss' }[];
  /** 전투 들어가기 직전 소모품 (GDD 222장 6, 세이브 형식 69): 전투 중간 상태는 저장하지 않으므로, 전투 도중 다시 켜면 이 값으로 소모품 칸·보관 개수를 되돌리고
   *  그 전투를 처음부터(같은 시드 · 들어갈 때 체력 · 새 블록 바) 다시 한다. seed = 그 전투(pending.seed). 전투가 끝나거나 원정이 끝나면 지운다. 옛 중간 저장에는 없다 */
  battleEntry?: BattleEntry;
  /** 우라하라 마주침 (GDD 5-5, C.549): 이 원정에서 마주친 바퀴·칸·실제 시각. 런 로그 원정 기록 wandererMeets 로 간다. 옛 중간 저장엔 없음(= 없음) */
  wandererMeets?: WandererMeet[];
}

/** 우라하라 마주침 1건 (GDD 5-5) */
/** 우라하라 마주침 굴림 (GDD 5-5, C.549): 칸에 들어설 때마다 원정 시드로(재현 가능) — 바퀴 길(advance)·갈래 지도(enterBranchNode)가 같이 부른다 */
function rollWandererAt(exp: ExpeditionState, cell: number, meet: WandererMeetCtx | undefined): void {
  if (!wandererRollable(exp, meet) || !rollWandererMeet(exp.seed, lapNoOf(exp), cell, 1 + petBonus(exp.pet, 'seekWanderer'))) return;
  const m = { lap: lapNoOf(exp), cell, at: meet.at };
  (exp.wandererMeets ??= []).push(m);
  exp.events.push({ kind: 'wanderer-meet', ...m });
}

/** 미로 한 판 (GDD 6-17 v6.311~ 사각 미로, C.609 — 옛 갈래 지도 C.593 자리) */
/** 모험 규칙 (GDD 6-17 v6.463): stage = 스테이지 바퀴 수 고정·맵 고정·마지막 바퀴 끝방 보스 확정, 보스 처치 = 클리어·모험 끝 /
 *  endless = 무한 모드(바퀴마다 확률 bossChanceByRun 으로 끝방 보스, 보스를 잡아도 바퀴 끝 창 — 쓰러지거나 귀환할 때까지, 클리어 없음. 엔진만 — 화면·진입은 다음 작업) */
export type StageMode = 'stage' | 'endless';

/** 스테이지 모험 진행 (GDD 6-17 v6.463): 한 모험 = 여러 바퀴(미로 한 판 = 출발 → 끝방). run = 지금 바퀴(1부터) · boss = 이번 바퀴 끝방에서 보스가 나왔나(끝방 전 없음) ·
 *  choices = 바퀴 끝 창에서 고른 것(순서 — 런 로그) · mode 없음 = 'stage' · bossKills = 무한 모드에서 잡은 보스 수 */
export interface StageRunState {
  id: string;
  diff: StageDiff;
  run?: number;
  boss?: boolean;
  choices?: ('continue' | 'return')[];
  mode?: StageMode;
  bossKills?: number;
  /** 무한 모험 난이도 1~20 (GDD 6-18, C.738 — mode 'endless' 만): 적 R·A = endlessRA(난이도, 바퀴), id = 그 챕터 보스 스테이지(사냥터·적 풀·보스) */
  level?: number;
}

/** 지난 바퀴 미로 기록 (스테이지 모험 v6.463 — 런 로그): 시드·밟은 칸·고른 카드·특수 방 */
export interface MazeLapRecord {
  seed: number;
  visited: string[];
  cards: MazeDir[];
  rooms?: string[];
}

export interface BranchRun {
  /** 미로 시드 (generateMaze — 사냥터 모양 groundMazeSpec 또는 고정 던전 시드) */
  seed: number;
  /** 지금 칸 ('x,y' — 출발 칸에서 시작) */
  at: string;
  /** 밟은 칸 (출발 칸부터 순서, 런 로그) */
  visited: string[];
  /** 자동 모드 (갈림길 카드 무작위 — 시드 난수) */
  auto: boolean;
  /** 자동으로 고른 갈림길 수 (런 로그) */
  autoPicks: number;
  /** 자동 진행 전투의 자동 블록 (GDD 6-17 자동 ②, C.731): false = 끔. 없음 = 켜짐(기본) — 자동 진행일 때만 뜻이 있다 */
  autoBlocks?: boolean;
  /** 출발 전 고른 타일 (최대 picksMax) — 이벤트 칸을 밟으면 이 중 하나 */
  picked: string[];
  /** 소모품 남은 횟수 (한 판 itemCharges, 휴식 칸에서 +1, 최대 itemCharges) */
  itemCharges: number;
  /** 갈림길에서 고른 카드 방향 (순서, 자동 포함 — 런 로그) */
  cards: MazeDir[];
  /** 고정 던전 id (없으면 사냥터 무작위 미로) */
  dungeon: string | null;
  /** 고정 던전에서 전에 간 칸 (지도에 보임 — 세이브 mazeMemory 에서) */
  known: string[];
  /** 가져간 타일 중 확정으로 나온 하나 (모험 전체에서 1번 — 무한 모험은 첫 바퀴 안에). 없으면 아직 */
  sure?: string;
  /** 이벤트 칸에서 나온 특수 방(타일 id, 상위 방은 "-plus", 순서 — C.611 런 로그). 옛 중간 저장엔 없다 */
  rooms?: string[];
  /** 밟은 보급 칸 수 (튜토리얼 미로 — C.611). 옛 중간 저장엔 없다 */
  supplies?: number;
  /** 지난 바퀴들의 미로 (스테이지 모험 v6.463 — 바퀴마다 새 미로, 런 로그). 1바퀴째엔 없다 */
  prevLaps?: MazeLapRecord[];
}

export interface WandererMeet {
  lap: number;
  cell: number;
  at: number;
}

/** advance 에 넘기는 우라하라 굴림 재료 (GDD 5-5): at = 지금 실제 시각(ms), here = 우라하라가 이미 와 있나. 안 넘기면(점검 봇·테스트) 굴리지 않는다 */
export interface WandererMeetCtx {
  at: number;
  here: boolean;
}

/** 이 칸에서 우라하라를 굴리나 (GDD 5-5): 자유 모험만 — 튜토리얼은 안 굴린다. 이 원정에서 마주친 뒤 머무는 동안도 안 굴린다(화면이 here 를 늦게 알려도) */
export function wandererRollable(exp: Pick<ExpeditionState, 'tutorial' | 'wandererMeets'>, meet: WandererMeetCtx | undefined): meet is WandererMeetCtx {
  if (!meet || meet.here || exp.tutorial) return false;
  const last = exp.wandererMeets?.at(-1);
  return !last || meet.at >= wandererLeaveAt(last);
}

/** 전투 들어가기 직전 소모품 (GDD 222장 6): itemId = 그때 끼운 소모품(없으면 null), itemCount = 그 보관 개수 */
export interface BattleEntry {
  seed: number;
  itemId: string | null;
  itemCount: number;
  /** 그때까지 이 모험에서 쓴 소모품 줄 수 · 남은 사용 횟수 — 전투를 처음부터 다시 하면 같이 되돌린다 (옛 중간 저장에는 없다) */
  used?: number;
  charges?: number;
}

/** 모험 소모품 한 번 사용 (GDD 212장 5 — 런 로그) */
export interface LapItemUse {
  lap: number;
  itemId: string;
  where: 'walk' | 'battle';
}

/** 이번 바퀴에 끼운 소모품을 이미 썼나 (GDD 212장 2): 걷기·전투 어디서든 한 번 쓰면 그 바퀴 끝까지. 다음 바퀴(lap+1)는 새로 1번.
 *  갈래 지도(GDD 6-17, C.593)는 한 판 itemCharges 번 · 휴식 칸에서 1번 충전 — 남은 횟수가 0 이면 다 쓴 것 */
export function lapItemUsed(exp: LapItemState, heal = false): boolean {
  return lapItemUsesLeft(exp, heal) <= 0;
}

type LapItemState = Pick<ExpeditionState, 'lap' | 'lapItems'> & { stage?: StageRunState; branch?: BranchRun | null; pet?: PetCarry | null };

/** 회복력 공통 특성으로 더 쓸 수 있는 회복 소모품 수 (GDD 9-4 v6.377, C.650 — 1번째 칸 펫) */
export function petExtraHealItems(exp: { pet?: PetCarry | null }): number {
  return petTraitSum(exp.pet).healItems;
}

/** 이번 바퀴(미로면 이번 판)에 소모품을 더 쓸 수 있는 횟수: 바퀴마다 1번 + 회복 소모품이면 회복력 공통 특성 추가(C.650). 미로는 남은 횟수 */
export function lapItemUsesLeft(exp: LapItemState, heal = false): number {
  if (exp.branch) return Math.max(0, exp.branch.itemCharges);
  const used = (exp.lapItems ?? []).filter((u) => u.lap === exp.lap).length;
  return Math.max(0, 1 + (heal ? petExtraHealItems(exp) : 0) - used);
}

/** 이번 바퀴 사용을 남긴다 (GDD 212장 2·5). 이미 다 썼으면 false(아무것도 안 바뀜). 갈래 지도는 남은 횟수 −1 */
export function markLapItem(exp: LapItemState, itemId: string, where: LapItemUse['where'], heal = false): boolean {
  if (lapItemUsed(exp, heal)) return false;
  (exp.lapItems ??= []).push({ lap: lapNoOf(exp), itemId, where });
  if (exp.branch) exp.branch.itemCharges--;
  return true;
}

/** 출발 때 둥지에서 가져가는 상태 (GDD 102-2·102장 수정 v5.228 빈사) */
export interface CareCarry {
  weak: boolean;
  tired: boolean;
  /** 빈사 모험: 체력 10%·공격·블록 속도 절반·보상 절반 */
  dying?: boolean;
  /** 과식 (C.915, GDD 3-5 v6.631): 최대 체력 −nest.overfeed.maxHpCut (이번 모험 한 번) */
  overfed?: boolean;
}

/** 튜토리얼 첫 흡수 보상 (GDD 67장 3번): 흡수로 치지 않고 능력치 6종을 같은 양 올린다 */
export interface TutorialReward {
  enemyId: string;
  element: string;
  /** 실제로 오른 노력치 (단계 상한에 잘리면 그만큼만) */
  ev: Partial<Record<StatId, number>>;
}

export interface ExpeditionSetup {
  factionId: string;
  /** 사냥터 (없으면 기본 사냥터) */
  groundId?: string;
  /** 원정 난이도 ★ (없으면 내 단계 = 권장). 열렸는지(세이브 difficulty.unlocked)는 부르는 쪽이 본다 */
  difficulty?: number;
  /** 같은 ★ 연속 클리어 수 (없으면 0) */
  streak?: number;
  /** 일반 모험 스테이지 (C.678): 있으면 groundId·difficulty·streak 는 스테이지가 정한다. 튜토리얼·토벌전은 무시. 무한 모험 = mode 'endless' + level(난이도 1~20, C.738) */
  stage?: { id: string; diff: StageDiff; mode?: StageMode; level?: number };
  seed: number;
  runId?: number;
  /** 둥지에서 가져온 상태 */
  hunger: number;
  condition: number;
  /** 둥지 교감·환생 횟수 (4단계 특성 조건 — 없으면 0) */
  bond?: number;
  rebirths?: number;
  deck: string[];
  maxLaps?: number;
  /** 둥지에서 가져온 리스크 게이지·흡수 빌드 (없으면 0 / 빈 빌드). 안정 수치는 C.391 에서 삭제 */
  risk?: number;
  build?: BuildState;
  /** 둥지에서 가져온 진화 상태 (없으면 1단계 새 상태) */
  evolution?: EvolutionState;
  /** 해방 (GDD 83장): false 면 끈다(테스트용, 없으면 켬). liberationTrained = 수련 완료(22-4, 고유 효과 강화) */
  liberationEnabled?: boolean;
  liberationTrained?: boolean;
  /** 타일 변수(드래프트·시너지·이벤트·변이)를 켠다 (GDD 25-5). 없으면 false */
  tileVariants?: boolean;
  /** 가진 골드 (상인 구매용). 없으면 0 */
  gold?: number;
  /** 토벌전 고정 길 (C.566): 1바퀴·타일 없음·흡수 없음. 튜토리얼과 같이 쓰지 않는다. bossCell 없으면 마지막 칸 */
  raid?: { road: Readonly<Record<number, 'normal' | 'elite'>>; bossId: string; bossCell?: number; ra?: { R: number; A: number } };
  /** 초월자 보유 패시브 (GDD 12-4, 0.05 = 전 능력치 +5%). 없으면 0 */
  statBonus?: number;
  /** 붕옥 데미지 (GDD 12-3 v6.406, C.679). 없으면 0 */
  hogyokuDamage?: number;
  /** 옛 자유 원정 보스 등장 (GDD 37장): 이긴 보스 id — 그 사냥터 장 보스가 4바퀴째부터 나올 수 있다. 자유 모험·옛 스토리가 없어져(C.734) 게임은 넘기지 않는다 */
  bossesBeaten?: string[];
  /** 첫 원정 튜토리얼 (GDD 67장): 1바퀴·기본 사냥터·★1·타일 변수 끔·보스 없음, 정해진 칸에 약한 적 1마리.  */
  tutorial?: boolean;
  /** 첫 진화 전 타일 잠금 (GDD 64장): 드래프트·이벤트 타일 없음 */
  tilesLocked?: boolean;
  /** 데리고 가는 펫 (GDD 90장): 없으면 효과 없음 (balance:check 기준 봇은 펫 없음) */
  pet?: PetCarry | null;
  /** 2번째 칸 펫 (C.506 추성) */
  pet2?: PetCarry | null;
  /** 바퀴 끝 보상에서 펫이 나올 수 있나 (게임만 true) */
  petDrops?: boolean;
  /** 낀 장비 합계 (GDD 91장 7번): 없으면 효과 없음 (balance:check 기준 봇은 장비 없음) */
  gear?: GearCarry | null;
  /** 이긴 전투에서 장비가 나올 수 있나 (게임만 true) */
  gearDrops?: boolean;
  /** 장비 드롭 = 방어구만 (C.915, 장신구 해금 전) */
  gearArmorOnly?: boolean;
  /** 이긴 전투에서 무기 아이템(각인석)이 나올 수 있나 (C.840 — 무기 해금 뒤에만 true, 장비와 따로) */
  weaponDrops?: boolean;
  /** 출발 때 쇠약·피곤 (GDD 102-2): 없으면 효과 없음 (balance:check 기준 봇은 없음) */
  care?: CareCarry | null;
  /** 출발 체력 (GDD 123장 2, C.198): 홈 체력(최대 체력 대비, 빈사면 빈사 최대 체력 대비). 없으면 가득 (balance:check 봇) */
  hpFraction?: number;
  /** 갈래 지도 (GDD 6-17, C.593): 일반 모험을 바퀴 대신 지도로. 튜토리얼·토벌전(고정 길)에서는 무시. auto = 자동 모드(갈림길 무작위) */
  branch?: boolean | { auto?: boolean; dungeon?: string; known?: readonly string[]; resumeAt?: string };
}

export function createExpedition(setup: ExpeditionSetup): ExpeditionState {
  if (setup.tutorial) setup = { ...setup, groundId: DEFAULT_GROUND_ID, difficulty: 1, streak: 0, maxLaps: 1, tileVariants: false, bossesBeaten: [], tilesLocked: true };
  // 토벌전 (C.566): 1바퀴·연속 클리어 없음·타일 변수 없음·타일 잠금·자유 원정 보스 없음·드롭 없음
  if (setup.raid) setup = { ...setup, tutorial: false, streak: 0, maxLaps: 1, tileVariants: false, bossesBeaten: [], tilesLocked: true, deck: [], petDrops: false, gearDrops: false, weaponDrops: false };
  const rng = createRng(setup.seed);
  // 스테이지 모험 (C.678): 사냥터 = 챕터 사냥터 · ★ = R 별칭 · 연속 0
  // 무한 모험 (C.738): 난이도 → 바탕 스테이지(그 챕터 보스 스테이지)·일반 갈래, ★ 별칭 = 난이도 1바퀴 R
  const stage0 = setup.stage?.mode === 'endless' ? { id: endlessStageId(setup.stage.level ?? 1), diff: 'normal' as const, mode: 'endless' as const, level: clampEndlessLevel(setup.stage.level ?? 1) } : setup.stage;
  const stage = !setup.tutorial && !setup.raid && stage0 && getStage(stage0.id) ? stage0 : null;
  if (stage) setup = { ...setup, groundId: chapterOfStage(stage.id)!.groundId, difficulty: stage.mode === 'endless' ? starForR(endlessRA(stage.level ?? 1, 1).R) : stageStar(stage.id, stage.diff), streak: 0 };
  const exp: ExpeditionState = {
    runId: setup.runId ?? 0,
    factionId: setup.factionId,
    groundId: isGroundId(setup.groundId) ? setup.groundId : DEFAULT_GROUND_ID,
    difficulty: clampExpeditionDifficulty(setup.difficulty ?? recommendedDifficulty(setup.evolution?.tierIndex ?? 0)),
    streak: clampStreak(setup.streak ?? 0),
    ...(stage ? { stage: { id: stage.id, diff: stage.diff, run: 1, ...(stage.mode === 'endless' ? { mode: 'endless' as const, level: stage.level ?? 1 } : {}) } } : {}), // 바퀴 = 이번 모험 안에서 1부터 (v6.463)
    ...(stage && BALANCE.provisional.adventure.modes[stage.diff].risk !== 1 ? { riskGainMult: BALANCE.provisional.adventure.modes[stage.diff].risk } : {}),
    seed: setup.seed,
    rng,
    maxLaps: setup.maxLaps ?? EX.maxLaps,
    lap: 1,
    pos: 0,
    phase: 'moving',
    hunger: setup.hunger,
    condition: setup.condition,
    startCondition: setup.condition,
    ...(setup.bond !== undefined ? { bond: setup.bond } : {}),
    ...(setup.rebirths !== undefined ? { rebirths: setup.rebirths } : {}),
    deck: [...setup.deck],
    hand: [],
    tempHand: [],
    tempCells: [],
    tempLog: [],
    slots: Array.from({ length: EX.loopTiles }, () => null),
    acquired: [],
    wildCells: [],
    elitesThisLap: 0,
    victoriesThisLap: 0,
    tilesThisLap: 0,
    battlesByLap: [0],
    pending: null,
    battles: [],
    build: setup.build ? cloneBuild(setup.build) : newBuild(),
    lapStartSlots: [],
    acquiredTraits: [],
    absorbOffer: null,
    absorbRecords: [],
    foodLoot: [],
    lootRng: createRng((setup.seed ^ LOOT_SEED_SALT) >>> 0),
    evolution: setup.evolution ? cloneEvolution(setup.evolution) : newEvolution(),
    evStart: { ...(setup.evolution?.ev ?? newEvolution().ev) },
    // 리스크 최솟값 (GDD 12-4 v6.054 아이젠 붕옥 감응도 20) · 게이지 소모형은 모험 출발 때 가득 (GDD 12-4 v6.069 이치고 호로화 100)
    risk: kitRiskDrainOf(setup.evolution?.kit?.id) ? RX.limit : Math.max(kitRiskFloorOf(setup.evolution?.kit?.id), setup.risk ?? 0),
    riskPeak: kitRiskDrainOf(setup.evolution?.kit?.id) ? RX.limit : Math.max(kitRiskFloorOf(setup.evolution?.kit?.id), setup.risk ?? 0),
    breakthrough: null,
    events: [],
    elapsedSeconds: 0,
    lapsCompleted: 0,
    outcome: null,
    endReason: null,
    liberationEnabled: setup.liberationEnabled !== false,
    liberationTrained: setup.liberationTrained === true,
    statBonus: setup.statBonus ?? 0,
    ...(setup.hogyokuDamage && setup.hogyokuDamage > 0 ? { hogyokuDamage: setup.hogyokuDamage } : {}),
    tileVariants: setup.tileVariants === true,
    varRng: createRng((setup.seed ^ VARIANT_SEED_SALT) >>> 0),
    mutation: null,
    draft: null,
    eventPending: null,
    goldBank: Math.max(0, Math.floor(setup.gold ?? 0)),
    goldLoot: [],
    traitBoosts: {},
    nextShield: 0,
    hpFraction: Math.min(1, Math.max(0, Number.isFinite(setup.hpFraction) ? setup.hpFraction! : 1)),
    trapArmed: false,
    queuedBattle: null,
    restMult: 1,
    bonusSoul: 0,
    variantLog: { synergies: [], mutations: [], events: [], drafts: [] },
    freeBoss: setup.tutorial || setup.raid ? null : { beaten: [...(setup.bossesBeaten ?? [])], appear: null, result: null },
    ...(setup.raid ? { raid: { road: { ...setup.raid.road }, bossId: setup.raid.bossId, bossCell: setup.raid.bossCell ?? EX.loopTiles - 1, ...(setup.raid.ra ? { ra: { R: setup.raid.ra.R, A: setup.raid.ra.A } } : {}) } } : {}),
    ...(setup.tutorial ? { tutorial: true, tutorialReward: null } : {}),
    ...(setup.tilesLocked ? { tilesLocked: true } : {}),
    ...(setup.pet && !setup.tutorial ? { pet: { id: setup.pet.id, level: setup.pet.level, ...(setup.pet.up ? { up: { ...setup.pet.up } } : {}), ...(setup.pet.traits?.length ? { traits: setup.pet.traits.map((t) => ({ ...t })) } : {}), ...(setup.pet.skin ? { skin: setup.pet.skin } : {}) } } : {}),
    ...(setup.pet2 && !setup.tutorial ? { pet2: { id: setup.pet2.id, level: setup.pet2.level, power: setup.pet2.power ?? 1, ...(setup.pet2.up ? { up: { ...setup.pet2.up } } : {}) } } : {}),
    ...(setup.petDrops && !setup.tutorial ? { petDrops: true, petFinds: [] } : {}),
    ...(setup.gear ? { gear: structuredClone(setup.gear) } : {}),
    ...(setup.gearDrops && !setup.tutorial ? { gearDrops: true, gearFinds: [], ...(setup.gearArmorOnly ? { gearArmorOnly: true } : {}) } : {}),
    ...(setup.weaponDrops && !setup.tutorial ? { weaponDrops: true } : {}),
    ...(setup.care && (setup.care.weak || setup.care.tired || setup.care.dying || setup.care.overfed) ? { care: { weak: setup.care.weak, tired: setup.care.tired, ...(setup.care.dying ? { dying: true } : {}), ...(setup.care.overfed ? { overfed: true } : {}) } } : {}),
  };
  planLap(exp);
  // 갈래 지도 (GDD 6-17, C.593): 일반 모험만 — 바퀴 길(떠돌이 칸·자유 보스 굴림)을 쓰지 않는다
  // 튜토리얼 원정은 고정 던전(튜토리얼 미로, GDD 13-2 v6.313 — C.611)이 주어질 때만 미로
  if (setup.branch && !setup.raid && (!setup.tutorial || (typeof setup.branch === 'object' && !!setup.branch.dungeon))) {
    exp.maxLaps = 1;
    exp.wildCells = [];
    const o = typeof setup.branch === 'object' ? setup.branch : {};
    const dungeon = o.dungeon ? getMazeDungeon(o.dungeon) : null;
    if (o.dungeon && !dungeon) throw new Error(`없는 던전: ${o.dungeon}`);
    exp.branch = {
      seed: dungeon ? dungeon.seed : exp.stage ? stageLapSeedOf(exp, 1) : (setup.seed ^ BRANCH_SEED_SALT) >>> 0, at: '', visited: [], auto: !!o.auto, autoPicks: 0,
      picked: [], itemCharges: BALANCE.provisional.maze.itemCharges + petTraitSum(exp.pet).healItems /* 회복력 공통 특성 = 횟수 + (C.650) */, cards: [], dungeon: dungeon?.id ?? null, known: [...(o.known ?? [])],
    };
    const m = branchMapOf(exp)!;
    // 체크포인트 이어하기 (GDD 6-17 ⑪): 고정 던전의 체크포인트 칸에서 다시 시작
    const at = o.resumeAt && m.cells[o.resumeAt]?.kind === 'checkpoint' ? o.resumeAt : m.start;
    exp.branch.at = at;
    exp.branch.visited = [at];
  }
  return exp;
}

// ── 사각 미로 (GDD 6-17 v6.311~, C.609 — 옛 갈래 지도 C.593 자리: 함수 이름은 그대로 두고 지도 = 미로) ──

const BRANCH_SEED_SALT = 0x3c6ef372;
const BRANCH_AUTO_SALT = 0x6a09e667;
const BRANCH_EVENT_SALT = 0x510e527f;
const BRANCH_SURE_SALT = 0x1f83d9ab;
const STAGE_BOSS_SALT = 0x9b05688c;
const STAGE_LAP_SALT = 0x85ebca6b;

/** 무한 모드 n바퀴째 미로 시드 (v6.463): 원정 시드에서 바퀴 번호로 파생 — 이어하기해도 같음 */
export function stageLapSeed(seed: number, run: number): number {
  return (seed ^ BRANCH_SEED_SALT ^ Math.imul(Math.max(0, Math.floor(run) - 1), STAGE_LAP_SALT)) >>> 0;
}

/** 이 모험의 규칙 (없으면 스테이지) */
export function stageModeOf(exp: Pick<ExpeditionState, 'stage'>): StageMode | null {
  return exp.stage ? exp.stage.mode ?? 'stage' : null;
}

/** 모험 종류 (GDD 6-17 v6.569, C.856): 튜토리얼 · 토벌전 · 스토리(스테이지 모드) · 무한 · 그 밖(고정 던전·옛 바퀴 모험) */
export function adventureKindOf(exp: Pick<ExpeditionState, 'stage' | 'tutorial' | 'raid'>): AdventureKind {
  if (exp.tutorial) return 'tutorial';
  if (exp.raid) return 'raid';
  const m = stageModeOf(exp);
  return m === 'endless' ? 'endless' : m === 'stage' ? 'story' : 'free';
}

/** 도중에 스스로 끝낼 수 있는 모험인가 (모험 종류 데이터 modes.json midReturn — 스토리·튜토리얼 = 아니오: 끝 = 클리어 또는 패배뿐, 무한 = 예) */
export function canReturnMidway(exp: Pick<ExpeditionState, 'stage' | 'tutorial' | 'raid'>): boolean {
  return ADVENTURE_MODES[adventureKindOf(exp)].midReturn;
}

/** 도중 귀환이 없는 모험의 [포기] (모험 종류 데이터 modes.json canGiveUp — 스토리·튜토리얼, C.862): 걷기·전투 일시정지에서 끝낸다. 정산 = 옛 중간 귀환(abortExpedition)과 같음 */
export function canGiveUpMidway(exp: Pick<ExpeditionState, 'stage' | 'tutorial' | 'raid'>): boolean {
  return !canReturnMidway(exp) && ADVENTURE_MODES[adventureKindOf(exp)].canGiveUp;
}
/** [포기] 컨디션 패널티 (GDD 6-11 v6.591, C.878 provisional): 모험 종류 데이터 giveUpPenalty 면 PX.giveUpCondition, 아니면(튜토리얼 등) 0. 확인 창 미리 보기·정산·런 로그가 같은 값을 쓴다 */
export function giveUpConditionLoss(exp: Pick<ExpeditionState, 'stage' | 'tutorial' | 'raid'>): number {
  return ADVENTURE_MODES[adventureKindOf(exp)].giveUpPenalty ? PX.giveUpCondition : 0;
}

/** 이 모험에 바퀴 개념이 있는가 (GDD 6-17 v6.613, C.900 — 모험 종류 데이터 modes.json laps): 스토리·튜토리얼 = 없음(출발 → 보스방 한 번), 무한·토벌전·그 밖 = 있음 */
export function hasLaps(exp: Pick<ExpeditionState, 'stage' | 'tutorial' | 'raid'>): boolean {
  return ADVENTURE_MODES[adventureKindOf(exp)].laps;
}

/** 미로 시드: 스토리 스테이지 = 데이터 고정 맵 시드(바퀴 없음, v6.613) · 무한 = 원정 시드에서 바퀴 번호로 파생 */
export function stageLapSeedOf(exp: Pick<ExpeditionState, 'stage' | 'seed'>, run: number): number {
  const st = exp.stage ? getStage(exp.stage.id) : undefined;
  if (st && stageModeOf(exp) !== 'endless') return st.mapSeed;
  return stageLapSeed(exp.seed, run);
}

/** 끝방이 보스방인가: 스토리 스테이지 = 언제나(맵 끝 = 보스방, 위치 고정) · 무한 = 아니다(끝방에서 바퀴 확률) */
function stageBossLap(exp: Pick<ExpeditionState, 'stage'>): boolean {
  return stageModeOf(exp) === 'stage';
}

/** 무한 모험 바퀴 끝 창인가 (v6.463): 끝방에서 [계속](다음 바퀴)/[귀환]을 고르는 중 (스토리 스테이지는 바퀴가 없다 — v6.613) */
export function isStageLapEnd(exp: Pick<ExpeditionState, 'phase' | 'stage' | 'branch' | 'groundId'>): boolean {
  if (exp.phase !== 'nest-choice' || !exp.stage || !exp.branch || exp.branch.dungeon) return false;
  const m = branchMapOf(exp);
  return !!m && exp.branch.at === m.goal;
}

/** 지금 몇 바퀴째인가 (기록용): 무한 모험의 바퀴는 stage.run 이 세고 exp.lap 은 1 그대로다(미로 한 판).
 *  얻은 것·전투·소모품 기록의 바퀴 = 이 값 — '지면 마지막 바퀴 것만 잃는다'(6-11)·사냥꾼 조건(8-8)이 본다. 승리 회복(6-10)도 이 값. 적 배율·허기 같은 바퀴 규칙은 exp.lap 을 그대로 쓴다 */
export function lapNoOf(exp: Pick<ExpeditionState, 'lap'> & { stage?: StageRunState }): number {
  return exp.stage?.mode === 'endless' ? Math.max(exp.lap, exp.stage.run ?? 1) : exp.lap;
}

/** 마친 바퀴 수: 무한 모험 = 끝방에 닿았으면(바퀴 끝 창 또는 거기서 귀환) 지금 바퀴까지, 아니면 지난 바퀴까지 · 그 밖 = lapsCompleted */
function doneLapsOf(exp: ExpeditionState): number {
  if (exp.stage?.mode !== 'endless' || !exp.branch) return exp.lapsCompleted;
  return exp.branch.at === branchMapOf(exp)?.goal ? lapNoOf(exp) : lapNoOf(exp) - 1;
}

/** 펫 친밀도에 세는 바퀴 (GDD 9-4 v6.668): 스토리 = 이긴 판 1 · 무한 모험 = 마친 바퀴 수(져도 그 전 바퀴는 셈 — 끝방 보스에게 졌으면 그 바퀴는 빼고) · 토벌전 0 */
export function petLapsOf(exp: ExpeditionState): number {
  if (exp.raid || !exp.branch) return exp.raid ? 0 : exp.lapsCompleted;
  if (exp.stage?.mode === 'endless') return exp.outcome === 'returned' ? doneLapsOf(exp) : lapNoOf(exp) - 1;
  return exp.outcome === 'returned' && exp.endReason === 'map-clear' ? 1 : 0;
}

/** 스토리 스테이지·미로 클리어 = 모험 끝. 바퀴 끝 펫 굴림도 여기서 한 번 */
function clearMap(exp: ExpeditionState): StepEvent {
  lapPetRolls(exp);
  return endExpedition(exp, 'returned', 'map-clear');
}

/** 무한 모험 바퀴 끝 창 (바퀴마다 한 번): 펫 굴림 뒤 창 */
function endStageLap(exp: ExpeditionState, cell: number): StepEvent {
  exp.phase = 'nest-choice';
  return { kind: 'stage-lap-end', cell, run: exp.stage!.run ?? 1, ...lapPetRolls(exp) };
}

/** 다음 바퀴 (무한 모험 — v6.463, 스토리 스테이지는 바퀴 없음 v6.613): 새 미로(시드 = 원정 시드 + 바퀴 번호), 출발 칸부터. 체력·배고픔·빌드·얻은 것·소모품 횟수는 그대로 */
function startNextStageLap(exp: ExpeditionState): void {
  const b = exp.branch!;
  const st = exp.stage!;
  (st.choices ??= []).push('continue');
  (b.prevLaps ??= []).push({ seed: b.seed, visited: [...b.visited], cards: [...b.cards], ...(b.rooms?.length ? { rooms: [...b.rooms] } : {}) });
  st.run = (st.run ?? 1) + 1;
  delete st.boss;
  // 지난 바퀴 보스 결과는 past 로 옮기고 비운다 — 도감·런 로그 정산(settleFreeBoss)이 바퀴마다 모두 센다
  if (exp.freeBoss) {
    if (exp.freeBoss.result) (exp.freeBoss.past ??= []).push(exp.freeBoss.result);
    exp.freeBoss.appear = null;
    exp.freeBoss.result = null;
  }
  b.seed = stageLapSeedOf(exp, st.run);
  const m = branchMapOf(exp)!;
  b.at = m.start;
  b.visited = [m.start];
  b.cards = [];
  b.rooms = [];
  exp.pos = 0;
  exp.lapStartSlots = [...exp.build.slots];
  exp.lapStartBlank = exp.build.blank; // 지면 이번 바퀴 것만 잃는다 — 슬롯도 이 바퀴 시작 때로 (GDD 6-11)
  exp.phase = 'moving';
}

/** 도중 귀환이 없는 모험(스토리·튜토리얼 — C.856)이 귀환/계속 창(휴식 칸·체크포인트 — 옛 바퀴 끝 창 포함)에서 저장돼 있으면 걷기로 이어 간다.
 *  옛 세이브(C.855 까지)를 불러올 때(readActiveExpedition) 부른다. 바뀌었으면 true */
export function settleNoReturnChoice(exp: ExpeditionState): boolean {
  if (exp.phase !== 'nest-choice' || canReturnMidway(exp)) return false;
  discardDraft(exp);
  exp.phase = 'moving';
  return true;
}

/** 이 모험에서 걸은 칸 수 — 지난 바퀴 미로까지 합친다 */
function walkedStepsOf(b: BranchRun): number {
  return (b.prevLaps ?? []).reduce((a, l) => a + Math.max(0, l.visited.length - 1), 0) + Math.max(0, b.visited.length - 1);
}

const branchCache = new Map<string, Maze>();

/** 옛 스토리 맵 위 원정 옮겨 앉히기 (GDD 6-17 v6.476·v6.613): 스토리 스테이지인데 미로 시드가 지금 고정 맵과 다르면(옛 바퀴별 맵·고친 맵에서 이어 온 판)
 *  지금 맵으로 바꾸고, 지금까지 걸은 걸음 수만큼 외길을 걸은 칸(보스방 바로 앞까지)에 세운다. 바퀴는 없다(run 1). 바뀌었으면 true */
export function reseatStoryBranch(exp: ExpeditionState): boolean {
  const b = exp.branch;
  if (!b || !exp.stage || b.dungeon || stageModeOf(exp) === 'endless') return false;
  const fixed = stageMaze(exp.stage.id);
  if (!fixed || fixed.seed === b.seed >>> 0) return false;
  const line: string[] = [fixed.start];
  while (line[line.length - 1] !== fixed.goal) line.push(fixed.cells[line[line.length - 1]!]!.next[0]!);
  // 보스방에 서 있던 판(끝방 보스 전투 중·뒤)은 새 맵 보스방으로 — 그 밖은 걸은 걸음만큼(보스방 바로 앞까지)
  const atGoal = !!exp.stage.boss || !!exp.freeBoss?.appear || !!exp.freeBoss?.result;
  const walked = walkedStepsOf(b);
  const k = atGoal ? line.length - 1 : Math.min(walked, line.length - 2);
  b.seed = fixed.seed;
  b.at = line[k]!;
  b.visited = line.slice(0, k + 1);
  delete b.prevLaps;
  exp.stage.run = 1;
  return true;
}

/** 이 원정의 미로 (시드·모양으로 다시 만든다 — 같은 시드 = 같은 미로). 미로 모드가 아니면 null */
export function branchMapOf(exp: Pick<ExpeditionState, 'branch' | 'groundId'> & Partial<Pick<ExpeditionState, 'stage'>>): Maze | null {
  const b = exp.branch;
  if (!b) return null;
  const stageGoal: 'boss' | 'exit' | null = exp.stage && !b.dungeon ? (stageBossLap(exp) ? 'boss' : 'exit') : null;
  const endless = !!exp.stage && !b.dungeon && stageModeOf(exp) === 'endless';
  const key = `${b.dungeon ?? exp.groundId}:${b.seed}${stageGoal ? `:stage-${stageGoal}` : ''}${endless ? ':endless' : ''}`;
  let m = branchCache.get(key);
  if (!m) {
    const d = b.dungeon ? getMazeDungeon(b.dungeon) : null;
    // 스토리 모험 고정 맵 (GDD 6-17 v6.613): 스테이지 = 데이터 맵 그대로 (일반·어려움 같은 맵, 바퀴 없음). 시드가 다르면(옛 원정) 생성기로
    const fixed = exp.stage && !b.dungeon && stageModeOf(exp) !== 'endless' ? stageMaze(exp.stage.id) : null;
    if (fixed && fixed.seed === b.seed >>> 0) {
      branchCache.set(key, fixed);
      return fixed;
    }
    if (d?.layout) {
      // 손으로 짠 길 (튜토리얼 미로 — C.611)
      branchCache.set(key, d.layout);
      return d.layout;
    }
    // 스테이지 모험 (v6.463): 스테이지 모드 마지막 바퀴 = 보스방(지도에 보임, 위치 고정), 그 전 바퀴·무한 모드 = 끝방(출구 — 무한은 닿을 때 바퀴 확률로 보스)
    // 무한 모험 (C.738): 바퀴마다 새 미로 크기 고정(endless.mazeSize)
    const ES = BALANCE.provisional.endless.mazeSize;
    const spec = d ? d.spec : stageGoal ? { ...groundMazeSpec(exp.groundId), goalKind: stageGoal, ...(endless ? { width: ES[0], height: ES[1] } : {}) } : groundMazeSpec(exp.groundId);
    // 작은 던전(칸이 모자라 강적·휴식을 못 넣는 크기)은 '어느 길이든 강적·휴식' 규칙을 뺀다
    const MZ0 = BALANCE.provisional.maze;
    // 작은 던전은 '어느 길이든 강적·휴식'·'갈래마다 강적'(v6.430)을 뺀다
    const rules = spec.width * spec.height < MZ0.minPerPathFromCells ? mazeRules({ minPerPath: {}, eliteBranchMinLen: 0 }) : mazeRules();
    m = generateMaze(b.seed, spec, rules);
    if (branchCache.size > 32) branchCache.clear();
    branchCache.set(key, m);
  }
  return m;
}

/** 지금 갈림길에서 고를 수 있는 칸 (걷기 중·갈래 2개 이상일 때만 — 카드 수 = 갈래 수). 아니면 빈 목록 */
export function branchChoices(exp: ExpeditionState): string[] {
  const m = branchMapOf(exp);
  if (!m || exp.phase !== 'moving') return [];
  const ch = mazeChoices(m, exp.branch!.at);
  return ch.length >= 2 ? ch : [];
}

/** 출발 전 타일 고르기 (GDD 6-17 '출발 전 최대 5개'): 가진 타일(deck) 안에서, 첫 걸음 전까지만. 이벤트 칸 = 이 중 하나 */
export function pickBranchTiles(exp: ExpeditionState, ids: readonly string[]): PlaceResult {
  const b = exp.branch;
  if (!b) return { ok: false, reason: '미로 모험이 아닙니다' };
  if (b.visited.length > 1) return { ok: false, reason: '이미 출발했습니다' };
  const max = BALANCE.provisional.maze.picksMax;
  if (ids.length > max) return { ok: false, reason: `타일은 최대 ${max}개` };
  // 이벤트 칸이 없는 미로(스토리 1챕터 고정 맵 등 — 데이터)에는 타일을 가져가지 않는다: 쓸 곳이 없는데 출발하면 사라지는 소모품이라서 (C.900)
  const m0 = branchMapOf(exp);
  // 무한 모험은 바퀴마다 새 미로고 확정 타일이 빈 길에도 나오므로(sureRoom) 첫 미로에 이벤트 칸이 없어도 가져간다
  if (m0 && stageModeOf(exp) !== 'endless' && !Object.values(m0.cells).some((c) => c.kind === 'event')) {
    b.picked = [];
    return { ok: true };
  }
  const left = [...exp.deck];
  for (const id of ids) {
    const i = left.indexOf(id);
    if (i < 0) return { ok: false, reason: `가진 타일이 아니다: ${id}` };
    if (!BALANCE.provisional.maze.rooms.boostByKind[getTile(id).kind]) return { ok: false, reason: `미로에 가져갈 수 없는 타일: ${id}` };
    left.splice(i, 1);
  }
  b.picked = [...ids];
  return { ok: true };
}

/** 자동 모드 켜기/끄기 (지도 화면 [자동]) */
export function setBranchAuto(exp: ExpeditionState, on: boolean): void {
  if (exp.branch) exp.branch.auto = on;
}

/** 자동 진행 전투의 자동 블록 켜기/끄기 (GDD 6-17 자동 ②, C.731): 출발 때 트랙 설정(autoBlocks)을 이 원정에 싣는다. 켜짐 = 칸 없음(기본) */
export function setBranchAutoBlocks(exp: ExpeditionState, on: boolean): void {
  if (!exp.branch) return;
  if (on) delete exp.branch.autoBlocks;
  else exp.branch.autoBlocks = false;
}

/** 이 원정 전투가 자동 블록을 쓰나: 자동 진행 중이고 자동 블록이 켜져 있으면 */
export function branchAutoBlocksOn(exp: Pick<ExpeditionState, 'branch'>): boolean {
  return !!exp.branch?.auto && exp.branch.autoBlocks !== false;
}

/** 스토리 모험 보스 처치 = 바로 클리어 (GDD 6-17 v6.577, C.864 — 사용자 2026-12-14 "보스 잡으면 걸음 화면으로 넘어가지 말고 모험 1-1 클리어 이런식으로 띄우삼"):
 *  스토리(스테이지 모드) 끝방 보스를 이기고 흡수까지 끝나 걷기로 돌아오는 순간, 한 걸음 더 걷지 않고 그 자리에서 클리어 귀환(advanceBranch 의 끝방 규칙과 같은 끝).
 *  무한 모험·고정 던전은 그대로(끝방 바퀴 끝 창). 끝냈으면 끝 이벤트, 아니면 null */
export function settleStageClear(exp: ExpeditionState): StepEvent | null {
  if (exp.phase !== 'moving' || !exp.branch || !exp.stage || exp.branch.dungeon) return null;
  if (stageModeOf(exp) !== 'stage' || !stageGoalWon(exp)) return null;
  if (exp.branch.at !== branchMapOf(exp)?.goal) return null;
  return clearMap(exp);
}

/** 미로에서 한 걸음 (advance 가 부른다): 목적지(보스)를 이겼으면 클리어 귀환 · 갈림길이 아니면 그 길로 · 갈림길이면 자동은 무작위 카드, 수동은 카드를 기다린다(null) */
function advanceBranch(exp: ExpeditionState, meet?: WandererMeetCtx): StepEvent | null {
  const m = branchMapOf(exp)!;
  const b = exp.branch!;
  // 끝방: 스토리 스테이지(v6.613 — 바퀴 없음) = 보스방, 보스를 잡았으면 클리어 = 모험 끝 · 무한 모드(v6.463) = 보스를 잡아도·안 나와도 바퀴 끝 창(다음 바퀴/귀환)
  if (b.at === m.goal && exp.stage) {
    if (stageModeOf(exp) === 'stage') return stageGoalWon(exp) ? clearMap(exp) : null;
    return endStageLap(exp, exp.pos);
  }
  if (b.at === m.goal) return exp.freeBoss?.result?.won || m.goalKind === 'exit' ? clearMap(exp) : null;
  const ch = mazeChoices(m, b.at);
  if (ch.length === 1) return enterMazeCell(exp, ch[0]!, meet);
  if (ch.length === 0 || !b.auto) return null;
  // (C.737 의 '스토리 모험 자동 길 원정 시드 섞기'는 C.746 스토리 외길 맵(갈림길 없음)으로 쓸모가 없어 지웠다 — 무한 모험 미로는 시드가 원정 시드에서 나온다)
  const rng = createRng((b.seed ^ BRANCH_AUTO_SALT ^ Math.imul(b.visited.length + 1, 2654435761)) >>> 0);
  b.autoPicks++;
  const to = ch[nextInt(rng, ch.length)]!;
  b.cards.push(dirOf(m.cells[b.at]!, m.cells[to]!));
  return enterMazeCell(exp, to, meet);
}

/** 갈림길 카드 고르기 (플레이어 — 카드 = 방향 + 기척): 그 칸으로 한 걸음. 갈림길이 아니거나 갈 수 없는 칸이면 오류 */
export function enterBranchNode(exp: ExpeditionState, nodeId: string, meet?: WandererMeetCtx): StepEvent | null {
  const m = branchMapOf(exp);
  const b = exp.branch;
  if (!m || !b || exp.phase !== 'moving') return null;
  if (!mazeChoices(m, b.at).includes(nodeId)) throw new Error(`갈 수 없는 칸: ${nodeId}`);
  if (mazeChoices(m, b.at).length >= 2) b.cards.push(dirOf(m.cells[b.at]!, m.cells[nodeId]!));
  return enterMazeCell(exp, nodeId, meet);
}

/** 특수 방 고르기 (GDD 6-17 v6.314, C.611 — provisional maze.rooms): 기본 표 + 가져간 타일 가중치(+chance, 그 타일의 바탕 id) → 시드 난수로 하나.
 *  그 방 종류의 타일을 가져갔고 그 종류가 grade 면 상위 타일("+") 방. 미로에 쓸 수 없는 타일(메아리 등)은 무시 */
export function roomWeights(picked: readonly string[]): { weights: Map<string, number>; grade: Set<string> } {
  const R = BALANCE.provisional.maze.rooms;
  const weights = new Map<string, number>(Object.entries(R.base));
  const grade = new Set<string>();
  for (const id of picked) {
    const t = getTile(id);
    const boost = R.boostByKind[t.kind];
    if (!boost) continue;
    const base = boost.grade ? t.upgradeOf ?? id : id; // 상위 방을 저절로 주지 않는 종류(특수 방)는 가져간 그대로
    weights.set(base, (weights.get(base) ?? 0) + boost.chance);
    if (boost.grade) grade.add(t.kind);
  }
  return { weights, grade };
}

function drawRoom(exp: ExpeditionState, b: BranchRun): string {
  const { weights, grade } = roomWeights(b.picked);
  const rng = createRng((b.seed ^ BRANCH_EVENT_SALT ^ Math.imul(b.visited.length, 2654435761)) >>> 0);
  const list = [...weights].filter(([, w]) => w > 0);
  const total = list.reduce((a, [, w]) => a + w, 0);
  let r = nextFloat(rng) * total;
  let pick = list[list.length - 1]![0];
  for (const [id, w] of list) {
    r -= w;
    if (r < 0) {
      pick = id;
      break;
    }
  }
  return grade.has(getTile(pick).kind) ? (upgradeIdOf(pick) ?? pick) : pick;
}

/** 이 칸 뒤로 이벤트 칸도 빈 길도 없이 끝방에 닿는 길이 하나라도 있나 = 가져간 타일을 확정으로 내놓을 마지막 자리인가 */
function lastRoomSpot(m: Pick<Maze, 'cells' | 'goal'>, id: string): boolean {
  const seen = new Set<string>();
  const stack = [...m.cells[id]!.next];
  while (stack.length > 0) {
    const at = stack.pop()!;
    if (at === m.goal) return true;
    if (seen.has(at)) continue;
    seen.add(at);
    const c = m.cells[at]!;
    if (c.kind === 'event' || c.kind === 'path') continue; // 이 길로 가면 거기서 나온다
    stack.push(...c.next);
  }
  return false;
}

/** 아직 안 나온 확정 타일이 이 칸에서 나오나: 이벤트 칸이거나, 비켜 가는 길의 마지막 자리 */
export function sureSpot(m: Pick<Maze, 'cells' | 'goal'>, id: string): boolean {
  const kind = m.cells[id]!.kind;
  return kind === 'event' || ((kind === 'path' || kind === 'battle') && lastRoomSpot(m, id));
}

/** 가져간 타일 중 하나는 반드시 (GDD 6-17): 처음 밟는 이벤트 칸이 그 방이 된다. 이벤트 칸을 비켜 가는 길이면 그 길의 마지막 빈 길(빈 길이 하나도 없으면 일반 전투 칸)이 바뀐다.
 *  무엇이 나올지는 원정 시드 난수, 두 번째 이벤트 칸부터는 원래 확률(drawRoom) */
function sureRoom(exp: ExpeditionState, m: Maze, b: BranchRun, id: string): string | null {
  if (b.sure || b.picked.length === 0 || !sureSpot(m, id)) return null;
  const pick = b.picked[nextInt(createRng((exp.seed ^ b.seed ^ BRANCH_SURE_SALT) >>> 0), b.picked.length)]!;
  b.sure = pick;
  return BALANCE.provisional.maze.rooms.boostByKind[getTile(pick).kind]?.grade ? (upgradeIdOf(pick) ?? pick) : pick;
}

/** 미로 칸으로 한 걸음 (칸 = 걸음: 진화 걸음·배고픔·시간) → 칸 내용대로: 빈 길 = 이동 · 전투·강적 · 휴식 · 보물(보물 이벤트) · 이벤트(고른 타일 하나) ·
 *  체크포인트(귀환/계속 창) · 출구(클리어) · 보스 */
function enterMazeCell(exp: ExpeditionState, id: string, meet?: WandererMeetCtx): StepEvent | null {
  const m = branchMapOf(exp)!;
  const b = exp.branch!;
  const node = m.cells[id]!;
  exp.elapsedSeconds += EX.secondsPerTile;
  // 진화 걸음: 스토리 모험은 한 칸 = evoStepScale 걸음 (C.843 성장 보정 — 짧아진 모험이 옛 길이만큼 진화를 당김)
  for (let i = storyGrowthScale(exp, 'steps'); i > 0; i--) {
    const near = recordEvolutionStep(exp.evolution);
    if (near !== null) exp.events.push({ kind: 'evolution-near', level: near });
  }
  exp.hunger += PX.hungerPerTile * (mutationMods(exp.mutation).hungerMult ?? 1) * traitHungerMult(exp) * stageModeMult(exp, 'hunger');
  if (exp.hunger >= PX.hungerMax) {
    exp.hunger = PX.hungerMax;
    return endExpedition(exp, 'defeated', 'exhausted');
  }
  b.at = id;
  b.visited.push(id);
  // 칸 번호: 걸은 칸 수 (우라하라 굴림·전투 기록 — 바퀴 길 12칸 번호 대신, 화면 걷기 위치는 12칸 안으로)
  const step = b.visited.length - 1;
  const cell = Math.min(EX.loopTiles - 1, step);
  exp.pos = cell;
  rollWandererAt(exp, step, meet);
  const sure = sureRoom(exp, m, b, id);
  switch (sure ? 'event' : node.kind) {
    case 'battle': return takeShortcut(exp) ? { kind: 'move', cell, lap: exp.lap } : startBattleAt(exp, cell, 'normal', false, null, null, false); // 샛길 = 그냥 지나감
    case 'elite': return startBattleAt(exp, cell, 'elite', false, null, null, false);
    case 'rest':
      exp.restMult = 1;
      exp.restSpring = false;
      exp.phase = 'rest';
      return { kind: 'rest', cell };
    case 'treasure': {
      // 던전에 정해 둔 보물 내용(supply)이 있으면 그것 (튜토리얼 미로 갈림길 다음 칸 — GDD 13-2 v6.333, C.617): 구급상자·첫 끼니. 같은 보물 창 · 정산 때 가방으로
      const sup = b.dungeon ? getMazeDungeon(b.dungeon)?.supply : undefined;
      exp.eventPending = sup
        ? { tileId: 'event-treasure', cell, event: 'treasure', treasure: { supply: { items: { ...sup.items }, food: { ...sup.food } } } }
        : makeEvent(exp.varRng, 'event-treasure', cell, exp);
      exp.phase = 'event';
      return { kind: 'event', cell, event: 'treasure' };
    }
    case 'supply':
      // 보급 칸 (튜토리얼 미로 — GDD 13-2 v6.313, C.611): 던전 데이터 supply 를 줍는다 — 정산 때 가방으로(이미 가졌으면 안 줌, recordExpedition)
      b.supplies = (b.supplies ?? 0) + 1;
      return { kind: 'supply', cell };
    case 'checkpoint':
      // 체크포인트 (GDD 6-17 ⑪): 귀환/계속 창 — 귀환하면 고정 던전은 다음에 여기서 이어 간다(세이브 mazeMemory). 도중 귀환이 없는 모험은 창 없이 지나간다 (C.856)
      exp.phase = canReturnMidway(exp) ? 'nest-choice' : 'moving';
      return { kind: 'checkpoint', cell };
    case 'exit': {
      // 끝방 (v6.463): 무한 모드 = 이번 모험 바퀴 확률로 보스 (스토리 스테이지 맵에는 출구 칸이 없다 — 끝 = 보스방, v6.613) —
      // 시드(바퀴마다 다른 미로 시드)로 결정(이어하기해도 같음). 안 나오면 바퀴 끝 창
      if (exp.stage) {
        const roll = nextFloat(createRng((b.seed ^ STAGE_BOSS_SALT) >>> 0));
        exp.stage.boss = stageModeOf(exp) === 'endless' && roll < bossChanceOfRun(exp.stage.run ?? 1);
        const bossId = exp.stage.boss ? groundBossId(exp.factionId, exp.groundId) : null;
        if (!bossId) return endStageLap(exp, cell);
        if (exp.freeBoss) exp.freeBoss.appear = { bossId, lap: exp.lap, cell };
        return startBattleAt(exp, cell, 'elite', false, null, null, false, bossId);
      }
      return clearMap(exp);
    }
    case 'boss': {
      if (exp.stage) exp.stage.boss = true; // 스토리 스테이지 보스방 (맵 끝, v6.613)
      // 보스방 강적 (C.909 검수490 10번): 맵 데이터 boss 가 있으면 챕터 보스 대신 그 강적(고정 적 — pickEnemy 가 stageFoeAt 으로 집는다)
      const bossId = stageBossFoeOf(exp) ? null : groundBossId(exp.factionId, exp.groundId);
      if (!bossId) return startBattleAt(exp, cell, 'elite', false, null, null, false);
      if (exp.freeBoss) exp.freeBoss.appear = { bossId, lap: exp.lap, cell };
      return startBattleAt(exp, cell, 'elite', false, null, null, false, bossId);
    }
    case 'event': {
      // 이벤트 칸 = 특수 방 (GDD 6-17 v6.314 '모험 타일 = 소모품', C.611): 타일이 없어도 기본 특수 방 표(maze.rooms.base)에서 나온다.
      // 가져간 타일 = 그 종류 방이 더 잘 나오게(가중치 +chance) · 상위 타일이 있는 종류(사냥 무리·강적 소굴·환경·휴식)는 그 종류 방이 나오면 상위("+") 방으로(grade)
      const tid = sure ?? drawRoom(exp, b);
      b.rooms = [...(b.rooms ?? []), tid];
      const tile = getTile(tid);
      if (tile.effect.type === 'event') {
        exp.eventPending = makeEvent(exp.varRng, tid, cell, exp);
        exp.phase = 'event';
        return { kind: 'event', cell, event: tile.effect.event };
      }
      if (tile.effect.type === 'rest') {
        exp.restMult = upgradeMods(tid).restMult ?? 1;
        exp.restSpring = tile.effect.spring === true;
        exp.phase = 'rest';
        return { kind: 'rest', cell };
      }
      if (tile.effect.type === 'spawn') return startBattleAt(exp, cell, tile.effect.enemyClass, false, tid, null, false);
      // 환경 = 그 환경으로 일반 전투
      return startBattleAt(exp, cell, 'normal', false, tile.effect.type === 'environment' ? tid : null, null, false);
    }
  }
  return { kind: 'move', cell, lap: exp.lap };
}

/** 보스 데이터 + BALANCE → 전투 엔진의 보스 재료 */
export function bossSetupOf(bossId: string): BossSetup {
  return bossSetupFrom(getBoss(bossId));
}

/** 모험 보스(장 보스)·보스전 보스(br-…, C.565) 어느 쪽이든 전투 보스 재료 (토벌전 끝 보스 — C.566) */
export function anyBossSetup(bossId: string): BossSetup {
  const r = getBossRush(bossId);
  return r ? bossSetupFrom(r) : bossSetupOf(bossId);
}

/** 보스 적 정의: 보스전 보스는 보스 scale(유하바하 1.3)까지 입힌 것 (C.566), 장 보스는 보스 테이블 그대로 */
function bossEnemyOf(bossId: string): EnemyDef {
  const r = getBossRush(bossId);
  return r ? (r.scale !== 1 ? scaleEnemy(r.enemy, { hp: r.scale, attack: r.scale }) : r.enemy) : getBoss(bossId).enemy;
}

/** 보스 데이터(페이즈·기믹) → 전투 보스 재료. 장 보스·보스전 보스(C.565, data/bossRush) 공통 */
export function bossSetupFrom(b: { id: string; phases: readonly { belowHpFraction: number; attackSecondsMult: number }[]; gimmick: BossSetup['gimmick']; elementShifts?: readonly string[] }): BossSetup {
  return {
    id: b.id, phases: b.phases.map((x) => ({ ...x })), gimmick: b.gimmick,
    sealEverySeconds: BX.seal.everySeconds, sealSeconds: BX.seal.seconds, sealCells: BX.seal.cells, timeLimitSeconds: BX.timeLimitSeconds,
    ...(b.gimmick === 'summon' ? { summon: { ...BX.summon } } : {}),
    ...(b.elementShifts ? { elementShifts: [...b.elementShifts] } : {}),
  };
}

/** 바퀴별 기본 전투 횟수: 1바퀴 2회, 2바퀴 3회, 3바퀴 이후 4회 (GDD 2-1) */
export function plannedBattles(lap: number): number {
  const b = EX.battlesPerLap;
  return lap <= 1 ? b.first : lap === 2 ? b.second : b.later;
}

function randomSeed(rng: Rng): number {
  return Math.floor(nextFloat(rng) * 2 ** 32);
}

/** 전투를 일으키는 타일인가 (휴식·이벤트는 아님. 메아리는 앞 칸에 따라 다르므로 계획에서는 전투로 세지 않는다 — 앞 칸이 전투면 한 번 더) */
function causesBattle(id: string | null): boolean {
  if (id === null) return false;
  const t = getTile(id).effect.type;
  return t !== 'rest' && t !== 'event' && t !== 'echo';
}

/** 새 바퀴 시작: 야생 전투 칸을 뽑는다. 놓은 전투 타일이 기본 전투 횟수를 대신하고, 기본 횟수보다 많이 놓으면 그만큼 전투가 는다 */
function planLap(exp: ExpeditionState): void {
  exp.lapStartSlots = [...exp.build.slots];
  exp.lapStartBlank = exp.build.blank;
  const free: number[] = [];
  let tileBattles = 0;
  for (let c = 1; c < EX.loopTiles; c++) {
    if (exp.slots[c] === null) free.push(c);
    else if (causesBattle(exp.slots[c]!)) tileBattles++;
  }
  for (let i = free.length - 1; i > 0; i--) {
    const j = nextInt(exp.rng, i + 1);
    [free[i], free[j]] = [free[j]!, free[i]!];
  }
  exp.wildCells = exp.raid ? [] : free.slice(0, Math.max(0, plannedBattles(exp.lap) - tileBattles)); // 토벌전 = 정해진 칸만 (C.566)
  // 첫 원정 튜토리얼 (GDD 67장 1번): 정해진 칸 하나에서만 싸운다 (고정 길)
  if (exp.tutorial) exp.wildCells = [TUT.cell];
  exp.elitesThisLap = 0;
  exp.victoriesThisLap = 0;
  exp.tilesThisLap = 0;
  if (exp.battlesByLap.length < exp.lap) exp.battlesByLap.push(0);
  // 바퀴 변이 (GDD 25-5 ④): 2바퀴부터 바퀴 시작마다 확률로 하나
  if (exp.tileVariants) {
    exp.mutation = rollMutation(exp.varRng, exp.lap);
    if (exp.mutation) exp.variantLog.mutations.push({ id: exp.mutation, lap: exp.lap });
  }
  rollFreeBoss(exp);
}

/** 강적 소굴 타일인가 (강적을 부르는 spawn 타일, 상위 타일 포함) */
function isEliteDen(id: string | null): boolean {
  if (id === null) return false;
  const e = getTile(id).effect;
  return e.type === 'spawn' && e.enemyClass === 'elite';
}

/** 이 자유 원정에 나올 수 있는 보스: 사냥터 장 보스를 이긴 적이 있으면 그 id (GDD 37장 1번 — 옛 자유 원정, C.734 부터 이긴 목록을 넘기지 않아 늘 null) */
export function freeBossCandidate(exp: Pick<ExpeditionState, 'factionId' | 'groundId' | 'freeBoss'>): string | null {
  if (!exp.freeBoss) return null;
  const id = groundBossId(exp.factionId, exp.groundId);
  return id && exp.freeBoss.beaten.includes(id) ? id : null;
}

/** 자유 원정 보스 등장 굴림 (GDD 37장 2번): freeFromLap 바퀴째부터 바퀴 시작마다 freeChance, 원정당 최대 1번.
 *  그 바퀴 길의 강적 소굴 한 칸이 보스 칸(없으면 둥지 앞 칸 = 바퀴 마지막 칸). 굴림은 시드·바퀴로 만든 따로 난수 */
function rollFreeBoss(exp: ExpeditionState): void {
  const fb = exp.freeBoss;
  if (!fb || fb.appear || exp.lap < BX.freeFromLap) return;
  const bossId = freeBossCandidate(exp);
  if (!bossId) return;
  const rng = createRng((exp.seed ^ FREE_BOSS_SEED_SALT ^ Math.imul(exp.lap, 2654435761)) >>> 0);
  if (nextFloat(rng) >= BX.freeChance) return;
  const dens: number[] = [];
  for (let c = 1; c < EX.loopTiles; c++) if (isEliteDen(exp.slots[c] ?? null)) dens.push(c);
  const cell = dens.length > 0 ? dens[nextInt(rng, dens.length)]! : EX.loopTiles - 1;
  // 보스 칸은 그 칸의 원래 전투·타일 대신 보스 (야생 전투 칸이었으면 뺀다)
  const w = exp.wildCells.indexOf(cell);
  if (w >= 0) exp.wildCells.splice(w, 1);
  fb.appear = { bossId, lap: exp.lap, cell };
}

/** 이번 바퀴에 아직 싸우지 않은 자유 원정 보스 칸 (걷기 화면 배너 "보스 기척", GDD 37장 2번). 없으면 null */
export function pendingFreeBoss(exp: Pick<ExpeditionState, 'freeBoss' | 'lap' | 'pos'>): { bossId: string; cell: number } | null {
  const a = exp.freeBoss?.appear;
  if (!a || a.lap !== exp.lap || exp.freeBoss!.result || exp.pos > a.cell) return null;
  return { bossId: a.bossId, cell: a.cell };
}

/** 원정 체력 이어 가기 보정 (GDD 119장 1, provisional): ★별 원정 적 공격 배율 */
export function carryAttackMult(difficulty: number): number {
  const m = PX.hpCarry.enemyAttackMult;
  return m[String(clampExpeditionDifficulty(difficulty))] ?? m.default ?? 1;
}

/** 원정 적 기본 공격 묶음 (GDD 123장 1, provisional): ★별 — 기본 공격 간격·한 대 피해 × 값(초당 피해 같음). 표에 없으면 1 */
export function carryHitPacing(difficulty: number): number {
  return PX.hpCarry.hitPacing[String(clampExpeditionDifficulty(difficulty))] ?? 1;
}

/** 이어하기 적 배율 (GDD 121장 5): 바퀴 n 의 적 체력 × (1 + enemy × (n − 1)), 공격 × (1 + enemyAttack × (n − 1)) (GDD 134장 5 — 공격만 더 가파르게, 처치 시간은 그대로). 옛 바퀴 강화를 대신한다(이중 적용 없음) */
export function lapScale(lap: number): { hp: number; attack: number } {
  const n = Math.max(1, lap) - 1;
  return { hp: 1 + PX.continueScale.enemy * n, attack: 1 + PX.continueScale.enemyAttack * n };
}

/** 이어하기 보상 배율 (GDD 121장 5): 바퀴 n 의 골드·노력치·먹이·장비 드롭률 × (1 + reward × (n − 1)) */
export function lapRewardMult(lap: number): number {
  return 1 + PX.continueScale.reward * (Math.max(1, lap) - 1);
}

/** 사냥 힐 (GDD 121장 6): 바퀴 n 의 승리 회복(최대 체력 비율). 표 끝을 넘으면 마지막 값 */
export function winHealOf(lap: number): number {
  const t = PX.winHealByLap;
  return t[Math.min(t.length - 1, Math.max(1, lap) - 1)] ?? 0;
}

/** 폭주 블록 몫 가산 (GDD v6.151 폭주 블록): 리스크 게이지(광기/호로화 — 이름은 종족 설정) 비율 × riskGaugeVoidBonusMax + 5바퀴 이후 + 폭주 뒤.
 *  컨디션은 상관없다 (C.513 사용자 2026-11-20 "폭주블록은 광기에 나오는거고, 컨디션은 다른거잖아" — 옛 컨디션 가산 폐기) */
export function riskBonus(exp: ExpeditionState): number {
  const gauge = PX.riskGaugeVoidBonusMax * Math.min(1, Math.max(0, exp.risk / RX.limit));
  const late = Math.max(0, exp.lap - PX.lateLapStart + 1) * PX.lateLapRiskBonusPerLap;
  return gauge + late + breakthroughSpawnBonus(exp);
}

/** 바퀴 강화 × 사냥터 강도(24-2, C.75 부터 1.0) × 원정 난이도 ★ × 연속 클리어 (GDD 32-1 2·10번) */
export function enemyScale(lap: number, groundId: string, difficulty = 1, streak = 0, cls?: 'normal' | 'elite' | 'boss'): { hp: number; attack: number } {
  const l = lapScale(lap);
  const g = getGround(groundId).strength;
  const d = difficultyEnemyScale(difficulty, cls);
  const k = streakEnemyFactor(streak);
  return { hp: l.hp * g.hp * d.hp * k, attack: l.attack * g.attack * d.attack * k };
}

/** 이 원정의 적 배율: 스테이지 모험이면 바퀴 × 사냥터 × 스테이지(R·A·난이도), 아니면 enemyScale(★·연속) (C.678) */
export function expEnemyScale(exp: Pick<ExpeditionState, 'lap' | 'groundId' | 'difficulty' | 'streak' | 'stage'> & { raid?: Pick<RaidRun, 'ra'> }, cls?: 'normal' | 'elite' | 'boss'): { hp: number; attack: number } {
  if (exp.raid?.ra) { // 토벌전 R·A (코딩 F): 바퀴 × 사냥터 × R·A 배율
    const l = lapScale(exp.lap);
    const g = getGround(exp.groundId).strength;
    const d = stageEnemyScale(exp.raid.ra.R, exp.raid.ra.A, cls);
    return { hp: l.hp * g.hp * d.hp, attack: l.attack * g.attack * d.attack };
  }
  if (!exp.stage) return enemyScale(exp.lap, exp.groundId, exp.difficulty, exp.streak, cls);
  const l = lapScale(exp.lap);
  const g = getGround(exp.groundId).strength;
  const ra = stageRAOf(exp);
  const d = stageEnemyScale(ra.R, ra.A, cls);
  const ea = cls === 'elite' ? chapterEliteAttack(exp.stage.id, exp.stage.diff) : 1;
  return { hp: l.hp * g.hp * d.hp, attack: l.attack * g.attack * d.attack * ea };
}

/** 챕터 강적 공격 배율 (코딩 F 사다리 가드, GDD 7-16 v6.445): 일반(노멀) 갈래만 adventure.eliteAttackByChapter, 어려움 = 1 */
export function chapterEliteAttack(stageId: string, diff: StageDiff): number {
  if (diff !== 'normal') return 1;
  const no = chapterOfStage(stageId)?.no;
  return (no !== undefined ? BALANCE.provisional.adventure.eliteAttackByChapter[no] : undefined) ?? 1;
}

/** 챕터 보스 스테이지 배율 (장 보스에 곱함): 일반(노멀) 갈래 = 챕터마다 덮어쓰기(adventure.chapterBossScaleBy), 없거나 어려움 = chapterBossScale */
export function chapterBossScaleOf(stageId: string, diff: StageDiff): number {
  const ADV = BALANCE.provisional.adventure;
  const no = chapterOfStage(stageId)?.no;
  return (diff === 'normal' && no !== undefined ? ADV.chapterBossScaleBy[no] : undefined) ?? ADV.chapterBossScale;
}

/** 스토리 스테이지 권장 전투력 (GDD 6-8, C.960 — provisional): 표 adventure.recPower(측정한 '이 전투력이면 첫 시도 70% 이상' 값, 뒤 스테이지일수록 안 낮아짐 — scripts/story-rec.ts).
 *  표에 없는 스테이지는 R 로 (챕터 보스는 × 챕터 보스 배율 ÷ 일반 미로 보스 배율) */
export function stageRecommendedPower(stageId: string, diff: StageDiff = 'normal'): number {
  const v = BALANCE.provisional.adventure.recPower[diff][stageId];
  if (v !== undefined) return v;
  const { R } = stageRA(stageId, diff);
  return recommendedPower(getStage(stageId)?.kind === 'boss' ? R * (chapterBossScaleOf(stageId, diff) / BALANCE.provisional.maze.bossScale) : R);
}

/** 이 원정 사냥터의 자주 나오는 속성 (스테이지 챕터 덮어쓰기 — C.678) */
function groundOfExp(exp: Pick<ExpeditionState, 'groundId' | 'stage'>): ReturnType<typeof getGround> {
  const g = getGround(exp.groundId);
  const el = exp.stage ? chapterOfStage(exp.stage.id)?.elements : undefined;
  return el ? { ...g, elements: [...el] } : g;
}

/** 스토리 스테이지 끝방(보스방)을 이겼나: 챕터 보스 처치(freeBoss 결과) 또는 보스방 강적(맵 데이터 boss, C.909)을 마지막 전투로 이김 — 저장된 전투 기록으로 판정(세이브 칸 추가 없음) */
export function stageGoalWon(exp: Pick<ExpeditionState, 'stage' | 'branch' | 'freeBoss' | 'battles'>): boolean {
  if (exp.freeBoss?.result?.won) return true;
  const foe = exp.stage?.boss ? stageBossFoeOf(exp) : null;
  const last = exp.battles[exp.battles.length - 1];
  return !!foe && !!last && last.won && last.enemyId === foe && last.enemyClass !== 'boss';
}

/** 스토리 스테이지 보스방에 챕터 보스 대신 나오는 강적 id (맵 데이터 boss, C.909). 무한·던전·스테이지 아님 = null */
export function stageBossFoeOf(exp: Pick<ExpeditionState, 'stage' | 'branch'>): string | null {
  return exp.stage && exp.branch && !exp.branch.dungeon && stageModeOf(exp) === 'stage' ? stageBossFoe(exp.stage.id) : null;
}

/** 출처(야생/타일 종류/조합)와 바퀴·사냥터에 맞는 풀에서 적을 뽑고 바퀴 강화·사냥터 강도를 입힌다 (GDD 14-5·24-2) */
function pickEnemy(exp: ExpeditionState, cls: 'normal' | 'elite', source: string, elementBias?: string): EnemyDef {
  // 스토리 스테이지 고정 적 (GDD 6-7·6-17 v6.613, C.900 — 사용자 2026-12-17 "스토리 모험에 나오는 적 전부 지정해서 고정시켜."): 전투·강적 칸 = 그 칸의 적, 이벤트 칸 방 전투 = 방 적(데이터 maps/ch<N>.json).
  // 무작위로 뽑지 않아 같은 스테이지는 다시 돌아도 같은 적 (무한 모험·던전·튜토리얼은 아래 풀)
  const fixedId = exp.stage && exp.branch && !exp.branch.dungeon && stageModeOf(exp) === 'stage' ? (source === 'wild' ? stageFoeAt(exp.stage.id, exp.branch.at) : stageRoomFoe(exp.stage.id, cls)) : null;
  if (fixedId) return scaleEnemy(getEnemy(fixedId), expEnemyScale(exp, cls));
  const g = groundOfExp(exp);
  // 바퀴 변이(피의 달): 그 속성 적이 사냥터 주 속성처럼 자주 나온다
  const ground = elementBias && !g.elements.includes(elementBias) ? { ...g, elements: [...g.elements, elementBias] } : g;
  // 특수 속성(혈·독·허) 적 등장 숨김 (GDD 75장, C.127): 강적·공허의 밤·★3 이상에서만 가중치 × 배율, 그 밖은 풀에서 빠진다. 피의 달이 부르는 속성은 그대로
  // 챕터 적 풀 (C.712): 스테이지 모험이고 그 챕터 표가 있으면 챕터 패턴·몸 비율 (혈·독·허무 가중이 있으면 문턱 없이)
  const CP = exp.stage ? BALANCE.provisional.adventure.chapterPools[getStage(exp.stage.id)?.chapter ?? 0] : undefined;
  const pool = CP ? (CP.special !== undefined ? chapterEnemyPool(cls, CP, ground) : gateSpecialEnemies(chapterEnemyPool(cls, CP, ground), specialGateOf(exp, cls === 'elite').chance, elementBias))
    : gateSpecialEnemies(enemyPool(cls, exp.lap, source, ground), specialGateOf(exp, cls === 'elite').chance, elementBias);
  if (pool.length === 0) throw new Error(`적 출현 풀이 비었다: ${cls} ${exp.lap}바퀴 ${source}`);
  const base = pickFromPool(exp.rng, pool);
  return scaleEnemy(base, expEnemyScale(exp, cls));
}

/** 모험 갈래 보상 배율 (일반 ×1 · 어려움 ×1.5 — v6.423 — 먹이·노력치·골드, C.678). 스테이지 모험이 아니면 1 */
/** 스토리 모험 성장 보정 (GDD 6-17 v6.558, C.843 — 모험을 짧게 줄인 만큼 스테이지 한 판 성장량을 옛 길이와 비슷하게, provisional balance adventure.stageMap):
 *  스토리 스테이지 모드(무한 모드·던전 아님)만 — 'steps' = 한 칸 걸을 때 진화 걸음 수(evoStepScale), 'fight' = 전투 먹이·골드 배율(fightRewardScale), 'ev' = 흡수 노력치 배율(evScale — v6.613). 그 밖 1 */
export function storyGrowthScale(exp: Pick<ExpeditionState, 'stage'> & { branch?: { dungeon?: string | null } | null }, k: 'steps' | 'fight' | 'ev'): number {
  const st = exp.stage;
  if (!st || st.mode === 'endless' || exp.branch?.dungeon) return 1;
  const SM = BALANCE.provisional.adventure.stageMap;
  if (k === 'steps') return SM.evoStepScale[st.id] ?? 1;
  return k === 'fight' ? SM.fightRewardScale[st.id] ?? 1 : SM.evScale[st.id] ?? 1;
}

export function stageRewardMult(exp: Pick<ExpeditionState, 'stage'>): number {
  if (!exp.stage) return 1;
  const k = BALANCE.provisional.adventure.modes[exp.stage.diff]?.reward ?? 1;
  return exp.stage.mode === 'endless' ? k * endlessLapRewardMult(exp.stage.run ?? 1) : k; // 무한 모험 (C.738): × (1 + 0.1 × (바퀴 − 1))
}

/** 이 스테이지 모험의 적 기준 능력치 R · 공격 지수 A: 무한 모험 = 난이도·이번 바퀴(endlessRA), 아니면 스테이지 표 */
export function stageRAOf(exp: { stage?: Pick<StageRunState, 'id' | 'diff' | 'mode' | 'level' | 'run'> | null }): { R: number; A: number } {
  const st = exp.stage;
  if (!st) return stageRA('1-1', 'normal');
  return st.mode === 'endless' ? endlessRA(st.level ?? 1, st.run ?? 1) : stageRA(st.id, st.diff);
}

/** 챕터 먹이 굴림 배율 (C.712, balance adventure.chapterPools[n].food — forest = 1 → 8챕터 1.3). 표 없으면 1 */
export function chapterFoodMult(exp: Pick<ExpeditionState, 'stage'>): number {
  return exp.stage ? BALANCE.provisional.adventure.chapterPools[getStage(exp.stage.id)?.chapter ?? 0]?.food ?? 1 : 1;
}

/** 모험 갈래 보정 (어려움 모험 — 드롭·배고픔·리스크 배율, v6.423). 스테이지 모험이 아니면 1 */
export function stageModeMult(exp: Pick<ExpeditionState, 'stage'>, k: 'drop' | 'hunger' | 'risk'): number {
  return exp.stage ? BALANCE.provisional.adventure.modes[exp.stage.diff]?.[k] ?? 1 : 1;
}

function scaleEvBy(ev: Partial<Record<StatId, number>>, k: number): Partial<Record<StatId, number>> {
  if (k === 1) return ev;
  const out: Partial<Record<StatId, number>> = {};
  for (const [s, v] of Object.entries(ev)) if (typeof v === 'number' && v > 0) out[s as StatId] = Math.round(v * k);
  return out;
}

/** 이 칸이 조합(같은 comboGroup 3칸 인접)의 끝 칸인가 */
function isComboEnd(exp: ExpeditionState, cell: number): boolean {
  if (cell < 3) return false; // 1,2,3 이 첫 삼연속 → 끝 칸은 3 이상
  const groups = [cell - 2, cell - 1, cell].map((c) => {
    const id = exp.slots[c];
    return id ? getTile(id).comboGroup ?? null : null;
  });
  return groups[0] !== null && groups.every((g) => g === groups[0]);
}

export type StepEvent =
  | { kind: 'move'; cell: number; lap: number }
  | { kind: 'battle'; cell: number; battle: PendingBattle }
  | { kind: 'rest'; cell: number }
  | { kind: 'checkpoint'; cell: number }
  /** 스테이지 모험 바퀴 끝 (v6.463): 끝방에서 보스가 안 나옴 → [계속](다음 바퀴)/[귀환] 창. run = 끝난 바퀴 */
  | { kind: 'stage-lap-end'; cell: number; run: number; petTile?: string | null; petFound?: string | null }
  | { kind: 'supply'; cell: number }
  | { kind: 'event'; cell: number; event: string }
  | { kind: 'lap-complete'; lap: number; rewardTile: string | null; petTile?: string | null; petFound?: string | null }
  | { kind: 'ended'; outcome: 'returned' | 'defeated'; reason: EndReason };

/** 한 칸 이동. phase 가 moving 일 때만. meet = 우라하라 굴림 재료 (GDD 5-5 — 게임 화면만 넘긴다) */
export function advance(exp: ExpeditionState, meet?: WandererMeetCtx): StepEvent | null {
  if (exp.phase !== 'moving') return null;
  if (exp.branch) return advanceBranch(exp, meet);
  // 사냥 무리 2연전 (GDD 25-5 ②): 같은 칸에서 바로 한 번 더 (이동·시간 없음)
  if (exp.queuedBattle) {
    const q = exp.queuedBattle;
    exp.queuedBattle = null;
    const qid = exp.slots[q.cell] ?? null;
    return startBattleAt(exp, q.cell, 'normal', false, qid, q.synergy ? { id: q.synergy, role: 'right' } : null, true);
  }
  exp.pos = (exp.pos + 1) % EX.loopTiles;
  exp.elapsedSeconds += EX.secondsPerTile;
  // 메아리 (C.124): 바로 앞 칸에서 효과가 난 타일만 기억한다 (이번 칸 처리 전에 비운다)
  const prevTile = exp.lastTile ?? null;
  exp.lastTile = null;
  // 진화 타이밍 = 걸음 수 (GDD 20-5 v4.1). 남은 걸음 20%·10% 순간 임박 알림
  const near = recordEvolutionStep(exp.evolution);
  if (near !== null) exp.events.push({ kind: 'evolution-near', level: near });
  exp.hunger += (exp.lap >= PX.hungerSpikeLap ? PX.hungerPerTileSpike : PX.hungerPerTile) * (mutationMods(exp.mutation).hungerMult ?? 1) * traitHungerMult(exp) * stageModeMult(exp, 'hunger');
  const late = lateLapRisk(exp.lap, PX.lateLapStart);
  if (late > 0) changeRisk(exp, late, 'late-lap');
  if (exp.hunger >= PX.hungerMax) {
    exp.hunger = PX.hungerMax;
    if (!exp.raid) return endExpedition(exp, 'defeated', 'exhausted'); // 토벌전 = 특수던전: 배부름을 쓰지도 남기지도 않는다 — 탈진 없음 (GDD 6-16)
  }
  if (exp.pos === 0) {
    exp.lapsCompleted = exp.lap;
    const reward = rollLapTempTile(exp);
    const petLap = lapPetRolls(exp);
    if (exp.lap >= exp.maxLaps) return endExpedition(exp, 'returned', 'forced-max-laps');
    exp.phase = 'nest-choice';
    // 옛 드래프트(3장 중 1장 고르기)는 C.355 (GDD 210장 2) 에서 폐지 — 바퀴 끝 임시 타일은 rollLapTempTile 이 고르기 없이 준다. draft 는 이어하기 호환으로만 남는다(늘 null)
    return { kind: 'lap-complete', lap: exp.lap, rewardTile: reward, ...petLap };
  }
  const cell = exp.pos;
  // 우라하라 마주침 (GDD 5-5, C.549): 칸에 들어설 때마다 원정 시드로 굴린다(재현 가능). 마주치면 이벤트만 남기고 칸은 그대로 처리한다 — 화면이 확인 창 뒤에 이어 간다
  rollWandererAt(exp, cell, meet);
  // 토벌전 고정 길 (C.566): 보스 칸 = 보스, 정해진 칸 = 일반·강적(강적 바퀴 상한 밖), 그 밖은 지나감
  if (exp.raid) {
    if (cell === exp.raid.bossCell) {
      exp.elitesThisLap++;
      return startBattleAt(exp, cell, 'elite', false, null, null, false, exp.raid.bossId);
    }
    const rc = exp.raid.road[cell];
    if (!rc) return { kind: 'move', cell, lap: exp.lap };
    if (rc === 'elite') exp.elitesThisLap++;
    return startBattleAt(exp, cell, rc, false, null, null, false);
  }
  // 자유 원정 보스 (GDD 37장): 이번 바퀴 보스 칸이면 그 칸의 타일·전투 대신 보스
  const fa = exp.freeBoss?.appear;
  if (fa && fa.lap === exp.lap && fa.cell === cell && !exp.freeBoss!.result) {
    exp.elitesThisLap++;
    return startBattleAt(exp, cell, 'elite', false, null, null, false, fa.bossId);
  }
  let id = exp.slots[cell];
  let tile = id ? getTile(id) : null;
  // 메아리 (C.124, GDD 65장): 바로 앞 칸 타일의 효과를 이 칸에서 한 번 더. 앞 칸이 빈 칸·메아리·보스 칸이면 아무 일 없음
  if (tile?.effect.type === 'echo') {
    if (!prevTile || prevTile.cell !== cell - 1) return { kind: 'move', cell, lap: exp.lap };
    id = prevTile.tileId;
    tile = getTile(id);
  } else if (id && tile) exp.lastTile = { cell, tileId: id };
  // 인접 시너지 (GDD 25-5 ②): 왼쪽 칸에 들어설 때 기록·보호막, 오른쪽 칸에서 한 번 쓰는 리스크
  const syn = exp.tileVariants ? synergyAt(exp.slots, cell) : null;
  if (syn) {
    const m = synergyMods(syn.id);
    if (syn.role === 'left') {
      exp.variantLog.synergies.push({ id: syn.id, lap: lapNoOf(exp) });
      if (m.nextShield) exp.nextShield = Math.max(exp.nextShield, m.nextShield);
    } else if (m.riskOnce) changeRisk(exp, m.riskOnce, 'synergy');
  }
  // 이벤트 타일 (GDD 25-5 ③): 내용을 미리 굴려 두고 고르기를 기다린다
  if (tile?.effect.type === 'event') {
    exp.eventPending = makeEvent(exp.varRng, id!, cell, exp);
    exp.phase = 'event';
    return { kind: 'event', cell, event: tile.effect.event };
  }
  if (tile?.effect.type === 'rest') {
    exp.restMult = combineMods(upgradeMods(id), syn ? synergyMods(syn.id) : null).restMult ?? 1;
    exp.restSpring = tile.effect.spring === true;
    exp.phase = 'rest';
    return { kind: 'rest', cell };
  }
  let cls: 'normal' | 'elite' | null = null;
  let combo = false;
  const wild = exp.wildCells.indexOf(cell);
  if (wild >= 0) {
    exp.wildCells.splice(wild, 1);
    cls = 'normal';
  }
  if (tile?.effect.type === 'spawn') cls = tile.effect.enemyClass;
  else if (tile?.effect.type === 'environment') cls = 'normal';
  if (tile && isComboEnd(exp, cell)) {
    cls = 'elite';
    combo = true;
  }
  if (cls === null || (cls === 'normal' && !combo && tile === null && takeShortcut(exp))) return { kind: 'move', cell, lap: exp.lap };
  // 강적은 바퀴당 최대 1마리: 넘치면 일반 적으로 낮춘다 (GDD 2-1). 사냥꾼(포식자 둥지, C.124)도 강적이라 같은 상한 — 낮아지면 사냥꾼이 아니다
  if (cls === 'elite' && exp.elitesThisLap >= BALANCE.battle.maxElitesPerLap) {
    cls = 'normal';
    combo = false;
  }
  if (cls === 'elite') exp.elitesThisLap++;
  return startBattleAt(exp, cell, cls, combo, id ?? null, syn, false);
}

/** 전투 재료를 만든다: 장착 특성·진화·환경·폭주 + 타일 변수(시너지·변이·상위 타일·함정·보호막·제단). 타일 변수가 없으면 예전과 같은 난수·같은 값 */
function startBattleAt(
  exp: ExpeditionState, cell: number, cls: 'normal' | 'elite', combo: boolean, id: string | null, syn: { id: string; role: 'left' | 'right' } | null, second: boolean, bossId: string | null = null,
): StepEvent {
  const tile = id ? getTile(id) : null;
  const sm = syn ? synergyMods(syn.id) : null;
  const m: VariantMods = combineMods(sm, mutationMods(exp.mutation), upgradeMods(id));
  // 장착한 특성(skill → 스킬 블록, passive → 자동 배율)이 전투 파라미터가 된다. 환경 타일 효과는 그 위에 더하거나 곱한다
  const params: Partial<CombatParams> = { ...buildCombatParams(exp.build, exp.factionId), voidChanceBonus: riskBonus(exp), liberationStartGauge: liberationStartGaugeOf(), liberationEnabled: exp.liberationEnabled !== false };
  applyEvolutionToParams(params, exp.evolution, exp.factionId, exp.statBonus ?? 0, exp.liberationTrained === true, exp.hogyokuDamage ?? 0);
  // 진화체 고유 능력 (GDD 8-7 1차, C.499): 원정 동안 잇는 스택(carry) 시작 값 · 호로화(리스크) 게이지 비례 효과의 기준 = 지금 원정 리스크
  if (params.evo) {
    params.evo = { ...params.evo, carry: { ...(exp.evoCarry ?? {}) } };
    params.riskStart ??= exp.risk;
  }
  // 게이지 모드 해방 (GDD 12-4 v6.054 붕옥 감응도 = 리스크 그 자체): 전투는 지금 원정 리스크로 시작한다
  if (params.kit?.riskRelease) params.riskStart = exp.risk;
  // 게이지 소모형 (GDD 12-4 v6.069 이치고 호로화): 보스전 시작 때 호로화 가득 · 무월수련 0, 아니면 원정 값 그대로 이어서
  if (params.kit?.riskDrain) {
    if (bossId) {
      exp.risk = params.kit.riskDrain.limit;
      exp.kitMastery = 0;
    }
    params.riskStart = exp.risk;
    params.masteryStart = exp.kitMastery ?? 0;
  }
  // 적 기준 능력치 = 원정 난이도 ★ (GDD 32-1). 내 쪽은 위에서 세계 기준으로 실렸다
  if (exp.stage) params.refStat = stageRAOf(exp).R; // 스테이지·무한 모험 적 기준 능력치 R (applyStageToParams 와 같다 — 무한은 난이도·바퀴)
  else if (exp.raid?.ra) params.refStat = exp.raid.ra.R; // 토벌전 R (코딩 F)
  else applyDifficultyToParams(params, exp.difficulty);
  applyTraitBoosts(params, exp.build, exp.traitBoosts ?? {});
  if (tile?.effect.type === 'environment') applyEnvironment(params, tile.effect.preset, m.envMult ?? 1);
  if (exp.breakthrough) applyFrenzy(params);
  applyCareToParams(params, exp.care);
  // 4단계 특성 조건 입력 (GDD 8-6, 코딩381): 교감·컨디션·배부름(100 − 허기)·리스크·환생 — 전투 시작 순간 값
  if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOf({ bond: exp.bond ?? 0, condition: exp.condition, fullness: PX.hungerMax - exp.hunger, risk: exp.risk, rebirths: exp.rebirths ?? 0 }) };
  if (m.voidBonus) params.voidChanceBonus = (params.voidChanceBonus ?? 0) + m.voidBonus;
  if (m.voidMult && m.voidMult !== 1) params.voidChanceBonus = (params.voidChanceBonus ?? 0) + BALANCE.provisional.combat.voidChance * (m.voidMult - 1);
  if (m.enemyFirstStrike) params.enemyFirstStrike = true;
  // 보상 = 난이도 ★·연속 클리어 배율 (GDD 32-1 5·11번, 재화마다 다름): rewardMult 는 먹이 굴림 배율, 골드는 goldMult 에 (골드 ÷ 먹이) 비를 곱해 따로 간다. 리스크는 그대로
  const foodK = difficultyRewardMultiplier(exp.difficulty, exp.streak) * stageRewardMult(exp) * storyGrowthScale(exp, 'fight'); // 스토리 성장 보정 (C.843)
  const goldK = difficultyGoldMultiplier(exp.difficulty, exp.streak) * stageRewardMult(exp) * storyGrowthScale(exp, 'fight');
  let rewardMult = (m.rewardMult ?? 1) * foodK * dyingReward(exp) * lapRewardMult(exp.lap) * petRewardMult(exp); // 콘 = 모험 보상 + (먹이·골드, C.659) // 빈사면 보상 절반 (GDD 102장 수정), 이어하기 배율 (121장 5)
  const roomK = !bossId && exp.stage?.boss && stageBossFoeOf(exp) ? BALANCE.provisional.adventure.stageMap.bossRoomScale[exp.stage.id] : undefined;
  const mirror = tile?.effect.type === 'spawn' && tile.effect.mirror === true;
  const roomGold = applyRoomFx(params, exp) * (mirror ? roomValue(TT.mirror.goldMult, tile!.id) : 1); // 특수 방 (GDD 6-4, C.995)
  const goldMult = roomGold * (m.goldMult ?? 1) * (goldK / foodK) * (roomK?.gold ?? 1); // 보스방 강적 골드 = 옛 보스방 골드 (C.910)
  let trap = false;
  if (exp.trapArmed) {
    params.playerStartHpFraction = TV.events.trap.startHpFraction;
    rewardMult *= TV.events.trap.rewardMult;
    exp.trapArmed = false;
    trap = true;
  }
  if (exp.nextShield > 0) {
    params.startShieldFraction = exp.nextShield;
    exp.nextShield = 0;
  }
  // 펫 보호막(pet-guard)·허기 감소(pet-belly)는 그 펫과 같이 삭제 (GDD 9-4 v6.256, C.569)
  // 출정품 (GDD 241-D 5): 공격 피해 +·받는 피해 − (그 원정 동안)
  const so = sortieMods(exp.sortie);
  if (so.power > 0) params.playerPowerMultiplier = (params.playerPowerMultiplier ?? 1) * (1 + so.power);
  if (so.guard > 0) params.damageTakenMultiplier = (params.damageTakenMultiplier ?? 1) * Math.max(0, 1 - so.guard);
  // 장비 (GDD 91장 4번): 능력치·치명·계열 블록 피해·치명 피해·시작 보호막, 강적·보스면 강적 피해
  applyGearToParams(params, forgedCarry(exp.gear, exp.roomFx?.gear), cls === 'elite' || bossId !== null);
  if (params.unique) params.unique.risk = exp.risk; // 고유 효과가 읽는 게이지 = 지금 원정 값
  // 펫 (GDD 9-4 v6.377, C.650): 같이 공격(1·2번째 칸) · 고유 특성 버프 · 공통 특성 — 장비 뒤(능력치 % = 장비 더한 값). 튜토리얼 원정은 펫을 싣지 않는다
  applyPetsToParams(params, exp.pet, exp.pet2);
  // 보스는 보스 데이터의 적 (원정 ★·연속 클리어·사냥터 강도만 입힌다 — 바퀴 강화 없음, GDD 37장 3번), 아니면 출현 풀에서
  let enemy = bossId ? scaleEnemy(exp.raid ? applyBossWall(applyFoeLeaning(bossEnemyOf(bossId), raidLeaning(bossId)), bossId) : bossEnemyOf(bossId), expEnemyScale({ ...exp, lap: 1 }, 'boss')) : pickEnemy(exp, cls, combo ? 'combo' : tile ? tile.kind : 'wild', m.elementBias);
  if (mirror) enemy = mirrorEnemy(enemy, params.playerStats);
  // 갈래 지도 보스 (C.597): 장 보스 × branchMap.bossScale (체력·공격, provisional)
  // 스테이지 모험 챕터 보스 스테이지 (C.678): 장 보스 × adventure.chapterBossScale (일반 스테이지는 maze.bossScale 그대로)
  if (bossId && exp.branch && !exp.raid) { const k = getStage(exp.stage?.id)?.kind === 'boss' && exp.stage ? chapterBossScaleOf(exp.stage.id, exp.stage.diff) : BALANCE.provisional.maze.bossScale; enemy = scaleEnemy(enemy, { hp: k, attack: k }); }
  // 보스방 강적 (C.909): 스토리 맵 데이터 boss 로 나온 강적 = 스테이지 보스방 배율 (adventure.stageMap.bossRoomScale)
  if (roomK) enemy = scaleEnemy(enemy, { hp: roomK.hp, attack: roomK.attack });
  const hpK = (m.enemyHpMult ?? 1) * (cls === 'elite' ? m.eliteHpMult ?? 1 : 1) * (exp.tutorial ? TUT.enemyHpMult : 1);
  // 원정 체력 이어 가기 보정 (GDD 119장 1): 원정 안 적 공격 × ★별 배율. 첫 원정 튜토리얼은 자기 배율(tutorialRun)만, 보스는 보스 조정값 그대로(C.195 — 배율을 곱하면 자유 원정 보스가 너무 쉬워짐)
  const atkK = (m.enemyAttackMult ?? 1) * (exp.tutorial ? TUT.enemyAttackMult : bossId ? 1 : carryAttackMult(exp.difficulty));
  // 사냥꾼 (포식자 둥지, C.124): 강적 수치 × 배율, 이기면 흡수 후보 × 배율
  const hunter = !bossId && !combo && cls === 'elite' && tile?.effect.type === 'spawn' && tile.effect.hunter === true;
  const hpK2 = hpK * (hunter ? TT.hunter.hpMult : 1);
  const atkK2 = atkK * (hunter ? TT.hunter.attackMult : 1);
  if (hpK2 !== 1 || atkK2 !== 1) enemy = scaleEnemy(enemy, { hp: hpK2, attack: atkK2 });
  // 한 대가 '1'처럼 보이지 않게 기본 공격을 묶는다 (GDD 123장 1): 튜토리얼·보스는 그대로
  const pace = exp.tutorial || bossId ? 1 : carryHitPacing(exp.difficulty);
  if (pace !== 1) params.enemyHitPacing = pace;
  // 뼈 표식/수련 말뚝 (C.124): 이기면 노력치 (상위 타일은 envMult 배)
  const trainingEv = !bossId && tile?.effect.type === 'environment' && tile.effect.preset === 'training' ? Math.round(TT.training.ev * (m.envMult ?? 1) * lapRewardMult(exp.lap)) : 0;
  const pending: PendingBattle = {
    enemy,
    seed: randomSeed(exp.rng),
    params,
    cell,
    lap: lapNoOf(exp),
    elite: cls === 'elite',
    combo,
    tileId: id,
    mods: {
      rewardMult, goldMult, foodMult: m.foodMult ?? 1, foodChanceBonus: m.foodChanceBonus ?? 0, absorbBonus: m.absorbBonus ?? 0,
      extraBattle: !second && syn?.role === 'right' ? sm?.extraBattle ?? 0 : 0, eliteSoulBonus: m.eliteSoulBonus ?? 0,
      ...(hunter ? { absorbMult: TT.hunter.absorbCandidateMult } : {}), ...(trainingEv > 0 ? { trainingEv } : {}),
    },
    synergy: syn?.id ?? null,
    trap,
    second,
    boss: bossId,
  };
  exp.pending = pending;
  exp.phase = 'battle';
  return { kind: 'battle', cell, battle: pending };
}

/** 환경 타일 프리셋 → 전투 조건 (GDD 6장, 효과 종류는 엔진·이름은 종족 스킨): 안개 = 트레이 섞임, 황무지 = 공격 위력, 결계 = 받는 피해 경감, 폐가 = 공허 블록 증가 */
/** strength: 효과 크기 배율 (상위 타일 "+", GDD 25-5 ⑤) — 섞임 간격은 나누고, 배율은 1 에서 벗어난 만큼을 곱한다 */
export function applyEnvironment(params: Partial<CombatParams>, preset: EnvironmentPreset, strength = 1): void {
  const T = BALANCE.provisional.tiles;
  if (preset === 'reshuffle') params.trayShuffleSeconds = T.reshuffle.trayShuffleSeconds / strength;
  else if (preset === 'power') params.playerPowerMultiplier = (params.playerPowerMultiplier ?? 1) * (1 + (T.power.playerPowerMultiplier - 1) * strength);
  else if (preset === 'shield') params.damageTakenMultiplier = (params.damageTakenMultiplier ?? 1) * (1 - (1 - T.shield.damageTakenMultiplier) * strength);
  else params.voidChanceBonus = (params.voidChanceBonus ?? 0) + T.void.voidChanceBonus * strength;
}

/** 폭주 (GDD 23-2·101장 4번): 폭주(호로화)한 원정의 남은 전투는 주는 피해·받는 피해가 함께 오르고, 적 공격을 확률로 통째로 피한다 (공허 생성 증가는 riskBonus 가 따로 더한다) */
export function applyFrenzy(params: Partial<CombatParams>): void {
  params.playerPowerMultiplier = (params.playerPowerMultiplier ?? 1) * RX.frenzyDamageDealt;
  params.damageTakenMultiplier = (params.damageTakenMultiplier ?? 1) * RX.frenzyDamageTaken;
  params.evadeChance = Math.max(params.evadeChance ?? 0, RX.frenzyEvadeChance);
  // 폭주 중 공허 블록 위력 상한 (C.643 — 4단계 히든 몸 8 → 4, 일반 몸·3단계 히든 통로 그대로): 히든 몸만 돌파가 이득이던 것을 줄인다
  if (params.voidPowerInAttacks !== undefined && params.voidPowerFrenzyCap != null) params.voidPowerInAttacks = Math.min(params.voidPowerInAttacks, params.voidPowerFrenzyCap);
  // 폭주 중에는 회복 버튼이 잠긴다 (101장 추가 결정 2 2번 → 105장)
  params.noHealSpawn = true;
}

/** 쇠약·피곤·빈사 (GDD 102-2·102장 수정): 쇠약 = 내 최대 체력 −weakMaxHpCut, 피곤 = 블록 생성 간격 +tiredSpawnSlow (생성 속도 배율을 나눈다),
 *  빈사 = 최대 체력 × hpFraction(최대치 자체를 줄여 그 위로 회복 안 됨) · 공격 속도·블록 생성 속도 × speedMult. 원정·탑·쟁탈전·훈련 인형이 같이 쓴다 */
export function applyCareToParams(params: Partial<CombatParams>, care: Partial<CareCarry> | null | undefined): void {
  if (!care) return;
  const CP = BALANCE.provisional.nest.care;
  if (care.weak) params.playerHpScale = (params.playerHpScale ?? BALANCE.provisional.combat.playerHpScale) * (1 - CP.weakMaxHpCut);
  if (care.overfed) params.playerHpScale = (params.playerHpScale ?? BALANCE.provisional.combat.playerHpScale) * (1 - BALANCE.provisional.nest.overfeed.maxHpCut); // 과식 (C.915)
  if (care.tired) params.blockSpawnMultiplier = (params.blockSpawnMultiplier ?? 1) / (1 + CP.tiredSpawnSlow);
  if (care.dying) {
    params.playerHpScale = (params.playerHpScale ?? BALANCE.provisional.combat.playerHpScale) * CP.dying.hpFraction;
    params.playerHpShown = 1 / CP.dying.hpFraction; // 화면은 지금 / 원래 최대 (GDD 3절 v6.320, C.610) — 엔진 최대는 상한 그대로
    params.attackSpeedMultiplier = (params.attackSpeedMultiplier ?? 1) * CP.dying.speedMult;
    params.blockSpawnMultiplier = (params.blockSpawnMultiplier ?? 1) * CP.dying.speedMult;
  }
}

/** 허기 오르는 양 배율 (4단계 육성 특성 절식, GDD 8-6) */
function traitHungerMult(exp: Pick<ExpeditionState, 'evolution'>): number {
  return Math.max(0, 1 - traitGrowthOf(exp.evolution.abilities?.equipped).hunger);
}

/** 빈사 보상 배율 (골드·먹이·노력치) */
function dyingReward(exp: Pick<ExpeditionState, 'care'>): number {
  return exp.care?.dying ? BALANCE.provisional.nest.care.dying.rewardMult : 1;
}

/** 폭주 중인가: 이번 원정에서 폭주(호로화)가 일어났다 (원정당 1회) */
export function inFrenzy(exp: Pick<ExpeditionState, 'breakthrough'>): boolean {
  return exp.breakthrough !== null;
}

/** 컨디션 하한 (GDD 42장 3번): 원정 중 감소는 바퀴당 최대 PX.conditionLossPerLapMax — 출발 컨디션 − 그 값 × 지금 바퀴. 출발 값이 없으면(옛 중간 저장) 0.
 *  이미 하한보다 낮으면(출발이 낮았음) 지금 값 아래로만 막는다 */
export function conditionFloor(exp: Pick<ExpeditionState, 'startCondition' | 'lap' | 'condition'>): number {
  if (exp.startCondition === undefined) return 0;
  return Math.max(0, Math.min(exp.condition, exp.startCondition - PX.conditionLossPerLapMax * exp.lap));
}

/** 대기 중인 전투를 전투 엔진(v2)으로 만든다 */
export function startBattle(exp: ExpeditionState): CombatState {
  if (exp.phase !== 'battle' || !exp.pending) throw new Error('치를 전투가 없다');
  const boss = exp.pending.boss;
  // 이어 온 체력 (GDD 107장 1번): 함정의 시작 체력 감소는 이어 온 체력에 곱한다
  const params = { ...exp.pending.params, playerStartHpFraction: (exp.pending.params.playerStartHpFraction ?? 1) * hpFractionOf(exp) };
  // 첫 원정 튜토리얼의 전투 = 각본 전투 (GDD 123장 5, C.199)
  const c = createCombat(exp.pending.seed, { enemy: exp.pending.enemy, params, ...(boss ? { boss: anyBossSetup(boss) } : {}), ...(exp.tutorial ? { script: newCombatScript(getFaction(exp.factionId).tutorial?.blockFamily) } : {}) }); // 각본 블록 계열 = 종족 설정 (GDD 13절 v6.243, C.562)
  // 전투 시간 초과 = 모험 실패 (GDD 6-18·7-15, C.767): 켜진 모험이면 이 전투(일반·강적·보스)의 시간 제한 = 그 초 (보스 시간 제한도 덮는다 — 더 짧은 쪽)
  const tf = battleTimeFailOf(exp);
  if (tf) c.params.timeLimitSeconds = Math.min(c.params.timeLimitSeconds, tf.seconds);
  return c;
}

/** 전투 시간 초과 = 모험 실패 (GDD 6-18·7-15, C.767 — 사용자 2026-12-09 "전투 한번에 2분 미만. 일단 모험이라 무한모드만. 만약 넘어가면 그냥 모험 실패"):
 *  이 모험에 켜져 있으면 { seconds 제한, warnSeconds 경고 }, 아니면 null. 범위 = balance battleTimeFail.modes(스테이지 모험 종류 — 지금 'endless' 만). 종족 무관 */
export function battleTimeFailOf(exp: Pick<ExpeditionState, 'stage'>): { seconds: number; warnSeconds: number } | null {
  const TF = BALANCE.provisional.battleTimeFail;
  const mode = stageModeOf(exp);
  return mode && TF.modes.includes(mode) ? { seconds: TF.seconds, warnSeconds: TF.warnSeconds } : null;
}

/** 시간 초과로 실패한 모험인가 (C.767): 이 모험에서 받을 것 전부 없음 · 빈사 아님 · 체력 그대로 */
export function isTimeOver(exp: Pick<ExpeditionState, 'endReason'>): boolean {
  return exp.endReason === 'time-over';
}

/** 지금 이어 온 체력 비율 (GDD 107장): 옛 중간 저장에 없으면 1 */
export function hpFractionOf(exp: Pick<ExpeditionState, 'hpFraction'>): number {
  return Math.min(1, Math.max(0, exp.hpFraction ?? 1));
}

/** 화면 체력 (GDD 3절 v6.320 '빈사 중 체력 표시 = 지금 체력 / 원래 최대 체력', C.610): fraction = 원래 최대 대비 지금(빈사 원정은 hpFraction × 상한) ·
 *  cap = 차오를 수 있는 끝(빈사 = 상한 10%, 아니면 1). exp.hpFraction 은 그대로 빈사 최대 대비 */
export function hpShownOf(exp: Pick<ExpeditionState, 'hpFraction' | 'care'>): { fraction: number; cap: number } {
  const cap = exp.care?.dying ? BALANCE.provisional.nest.care.dying.hpFraction : 1;
  return { fraction: hpFractionOf(exp) * cap, cap };
}

/** 체력 비율 회복 (GDD 107장 3번): 최대 체력 대비 amount 만큼, 가득 위로 안 감 */
function healCarry(exp: ExpeditionState, amount: number): void {
  exp.hpFraction = Math.min(1, hpFractionOf(exp) + Math.max(0, amount));
}

/** 끝난 전투를 원정에 반영한다. 승리 → 이동 재개, 패배 → 원정 끝 */
export function finishBattle(exp: ExpeditionState, battle: CombatState): BattleRecord {
  const pending = exp.pending;
  if (exp.phase !== 'battle' || !pending || battle.status === 'playing') throw new Error('끝나지 않은 전투');
  const record = buildBattleRecord(battle, { factionId: exp.factionId, runId: exp.runId, lap: lapNoOf(exp), tierIndex: exp.evolution.tierIndex });
  if (pending.boss) {
    // 보스전 기록 (GDD 25-3): 강적 처치 수(영혼 결정·칭호)에 섞이지 않게 등급을 boss 로
    record.enemyClass = 'boss';
    const br: BossBattleResult = { bossId: pending.boss, won: battle.status === 'won', durationSeconds: record.durationSeconds, phase: battle.boss?.phase ?? 1, seals: battle.boss?.seals ?? 0, lossReason: battle.lossReason };
    if (exp.freeBoss) exp.freeBoss.result = br;
    // 무한 모험: 이긴 순간 센다 — 끝방에서 바로 귀환해도 빠지지 않게
    if (br.won && exp.stage?.mode === 'endless') exp.stage.bossKills = (exp.stage.bossKills ?? 0) + 1;
  }
  exp.battles.push(record);
  exp.battlesByLap[exp.lap - 1] = (exp.battlesByLap[exp.lap - 1] ?? 0) + 1;
  exp.pending = null;
  delete exp.battleEntry; // 222장 6: 끝난 전투는 되돌리지 않는다
  exp.hunger = Math.min(PX.hungerMax, exp.hunger + PX.hungerPerBattle * (mutationMods(exp.mutation).hungerMult ?? 1) * traitHungerMult(exp) * stageModeMult(exp, 'hunger'));
  exp.condition = Math.max(conditionFloor(exp), exp.condition - PX.conditionPerBattle);
  // 공허 블록 사용 → 리스크 게이지 상승 (GDD 3-5)
  if (battle.riskGained > 0) changeRisk(exp, battle.riskGained, 'void-block');
  // 진화체 고유 능력이 내린 리스크 (C.643 칼마 '블록 쓰면 리스크 −1'): 전투 동안 공허 블록 상승보다 많이 내렸으면 그만큼
  else if (battle.riskGained < 0) changeRisk(exp, battle.riskGained, 'evo-ability');
  // 해방이 끝나며 오른 리스크 (GDD 22-5)
  if (battle.liberation.risk > 0) changeRisk(exp, battle.liberation.risk, 'liberation');
  // 붕옥 감응도 = 원정 리스크 그 자체 (GDD 12-4 v6.054): 전투 중 변화(붕옥 블록 +10·프라고르 −5)를 끝 값으로 맞춘다
  if (battle.kit && battle.params.kit?.riskRelease && battle.kit.risk !== exp.risk) changeRisk(exp, battle.kit.risk - exp.risk, 'kit-release');
  // 호로화·무월수련 = 원정 값 (GDD 12-4 v6.069): 끝 값을 그대로 (최후의 월아천충으로 다시 가득이 된 것도 — changeRisk 는 소모형의 상승을 막으므로 직접)
  if (battle.kit && battle.params.kit?.riskDrain) {
    exp.risk = battle.kit.risk;
    exp.riskPeak = Math.max(exp.riskPeak, exp.risk);
    exp.kitMastery = battle.kit.mastery;
  }
  // 진화체 고유 능력 원정 스택 (GDD 8-7 1차, C.499): 끝 값을 다음 전투로
  const carry = evoCarryOut(battle);
  if (carry) exp.evoCarry = carry;
  if (battle.status === 'lost' && battle.lossReason === 'timeout' && battleTimeFailOf(exp)) {
    // 시간 초과 = 모험 실패 (C.767): 빈사 아님 — 그 순간 남은 체력 그대로 방으로, 보상은 정산(recordExpedition)에서 전부 없음
    exp.hpFraction = battle.player.maxHp > 0 ? Math.min(1, Math.max(0, battle.player.hp / battle.player.maxHp)) : hpFractionOf(exp);
    endExpedition(exp, 'defeated', 'time-over');
    return record;
  }
  if (battle.status === 'lost') {
    exp.hpFraction = 0;
    endExpedition(exp, 'defeated', 'battle-lost');
    return record;
  }
  // 이어 가는 체력 (GDD 107장 1·3번): 끝난 체력(해방이 풀린 뒤) 비율 + 승리 회복
  exp.hpFraction = battle.player.maxHp > 0 ? Math.min(1, battle.player.hp / battle.player.maxHp) : 1;
  // 토벌전 (C.566): 사냥 힐·드롭·전리품·흡수 없음 — 체력만 이어 간다. 보스를 이기면 바로 작전 끝
  if (exp.raid) {
    exp.victoriesThisLap++;
    if (pending.boss) endExpedition(exp, 'returned', 'raid-clear');
    else exp.phase = 'moving';
    return record;
  }
  const cheer = winConditionOf(exp.gear?.fx); // 각인석 '승리 컨디션' (GDD 9-1, C.995)
  if (cheer > 0) exp.condition = Math.min(PX.conditionMax, exp.condition + cheer);
  healCarry(exp, winHealOf(lapNoOf(exp))); // 사냥 힐 (GDD 121장 6): 바퀴가 갈수록 줄고 4바퀴부터 0
  // 4단계 육성 특성 (GDD 8-6, 코딩381): 수습 = 이기면 체력 n% · 회복 = 전투가 끝날 때 바에 남은 블록 1개당 n%
  const tg = traitGrowthOf(exp.evolution.abilities?.equipped);
  if (tg.winHeal > 0 || tg.endHealPerBlock > 0) healCarry(exp, tg.winHeal + tg.endHealPerBlock * battle.tray.length);
  // 장비 드롭 (GDD 91장 2번): 강적·보스 높게, 일반 낮게. 따로 만든 난수라 다른 굴림을 밀지 않는다
  rollGearDrop(exp, pending.boss ? 'boss' : pending.enemy.class === 'elite' ? 'elite' : 'normal');
  rollEngraveDrop(exp, pending.boss ? 'boss' : pending.enemy.class === 'elite' ? 'elite' : 'normal');
  rollSortieDrop(exp, pending.boss ? 'boss' : pending.enemy.class === 'elite' ? 'elite' : 'normal');
  rollMatDrop(exp, pending.boss ? 'boss' : pending.enemy.class === 'elite' ? 'elite' : 'normal'); // 장비 재료 (C.663)
  // 수련권 드롭 (GDD 216장 1): 강적 20%·보스 50%. 이 전투 번호(= 방금 넣은 기록 자리)로 굴려 화면이 미리 알 수 있다(ticketDropOf)
  if (ticketDropOf(exp, exp.battles.length - 1, pending)) (exp.ticketFinds ??= []).push({ lap: lapNoOf(exp), from: pending.boss ? 'boss' : 'elite', enemyId: pending.boss ?? pending.enemy.id });
  // 승리 보상: 바퀴 첫 승리 1장, 강적(소굴·조합)이면 추가 1장. 바퀴 합계는 tilesPerLap.max 까지 — 임시 타일 (GDD 121장 4 ②)
  if (exp.victoriesThisLap === 0) drawTile(exp, 0, 'win');
  if (pending.enemy.class === 'elite') recordEvolutionElite(exp.evolution);
  // 지속 피해로 처치 (GDD 8-5 v6.164 독 진화 조건, C.532): 그 단계 기록 dotKills[속성] +1
  if (record.dotKill) recordEvolutionDotKill(exp.evolution, record.dotKill);
  if (pending.elite) for (let i = 0; i < PX.eliteBonusTiles; i++) drawTile(exp, 0, 'elite');
  const mods = pending.mods ?? NO_MODS;
  const elite = pending.enemy.class === 'elite';
  if (pending.boss) {
    // 보스 보상 (GDD 25-3): 골드·희귀 먹이 (일반 전리품 대신), 흡수 화면은 늘 열리고 보스 특성이 확정 후보. 자유 원정은 골드 × 원정 골드 배율 (GDD 37장 4번)
    // 미로 목적지 보스 (C.609): 판마다 늘 있어 보상을 줄인다 — 골드 × maze.bossGoldScale, 희귀 먹이는 maze.bossFoodChance 확률 (분당 보상 = 바퀴 원정 비슷하게, provisional)
    const MZ = BALANCE.provisional.maze;
    const bossGold = Math.round(Math.round(BX.reward.gold * difficultyGoldMultiplier(exp.difficulty, exp.streak) * stageRewardMult(exp)) * petRewardMult(exp) * lapRewardMult(exp.lap) * (exp.branch ? MZ.bossGoldScale : 1) * goldGainMultOf(exp.gear?.fx));
    exp.goldLoot.push({ amount: bossGold, lap: lapNoOf(exp) });
    if (!exp.branch || nextFloat(exp.lootRng) < MZ.bossFoodChance) exp.foodLoot.push({ food: BX.reward.food as FoodId, lap: lapNoOf(exp) });
    exp.victoriesThisLap++;
    exp.absorbOffer = buildOffer(exp.rng, pending.enemy, exp.build, battle, mods.absorbBonus, getBoss(pending.boss).trait, 1, offerElementsOf(pending.boss, pending.enemy.element));
    markSpecialGates(exp, exp.absorbOffer, elite, true);
    limitKitAbsorb(exp, exp.absorbOffer);
    exp.phase = 'absorb';
    return record;
  }
  // 먹이 전리품 (GDD 23-1): 일반 50% 1개, 강적 확정 1개 + 30% 1개 더. 시너지·변이·상위 타일·함정 배율은 굴림 횟수로 (GDD 25-5)
  // 모험 먹이 배율 (GDD 4-5 v6.232, C.555 — provisional expedition.foodRate): 일반·강적 확률 모두에 곱한다(강적 '확정'도 확률로). 바퀴당 개수 상한 없음
  // 튜토리얼 원정은 먹이 드롭 없음 (GDD 5-8 v6.317, C.611 — 먹이 안내 때 가방 먹이 = 첫 끼니뿐)
  if (!exp.tutorial) for (const food of rollBattleFoodMult(exp.lootRng, elite, getGround(exp.groundId).food, mods.rewardMult * mods.foodMult * (1 + sortieMods(exp.sortie).drop) * chapterFoodMult(exp), mods.foodChanceBonus, foodRate())) exp.foodLoot.push({ food, lap: lapNoOf(exp) }); // 출정품 드롭 (241-D 5)
  // 골드 (C.57): 일반·강적 바탕값 × 보상·골드 배율
  const gold = Math.round((elite ? GX.elite : GX.normal) * mods.rewardMult * mods.goldMult * goldGainMultOf(exp.gear?.fx)); // 콘 모험 보상 + 는 rewardMult 에 (C.659)
  if (gold > 0) (exp.goldLoot ??= []).push({ amount: gold, lap: lapNoOf(exp) });
  if (elite && mods.eliteSoulBonus > 0) exp.bonusSoul = (exp.bonusSoul ?? 0) + mods.eliteSoulBonus;
  if ((mods.trainingEv ?? 0) > 0) trainingTileEv(exp, pending.enemy, mods.trainingEv!);
  exp.victoriesThisLap++;
  // 사냥 무리 2연전: 흡수 화면을 마친 뒤 다음 advance 에서
  if (mods.extraBattle > 0) exp.queuedBattle = { cell: pending.cell, synergy: pending.synergy ?? null };
  // 이기면 언제나 흡수 화면 (C.125, GDD 71장: 흡수 조건 삭제 — 흡수 / 놓아줌 네 갈래). 첫 원정 튜토리얼(67장)은 tutorialAbsorb 로 끝난다
  exp.absorbOffer = buildOffer(exp.rng, pending.enemy, exp.build, battle, mods.absorbBonus, null, mods.absorbMult ?? 1);
  markSpecialGates(exp, exp.absorbOffer, elite);
  limitKitAbsorb(exp, exp.absorbOffer);
  if (exp.tutorial) exp.absorbOffer.reasons = ['tutorial'];
  exp.phase = 'absorb';
  return record;
}

export type AbsorbResult = { ok: true } | { ok: false; reason: string };

/** 초월자 전용 블록 몸 (GDD 12-4 v6.048): 흡수 화면 = 노력치 흡수·놓아주기만 — 특성 후보 없음, statOnly 표시 */
function limitKitAbsorb(exp: ExpeditionState, offer: AbsorbOffer): void {
  if (!kitActive(exp.evolution)) return;
  offer.candidates = [];
  offer.statOnly = true;
}

/** 뼈 표식/수련 말뚝 (C.124, GDD 65장): 그 적의 노력치(ev)가 가장 큰 능력치 하나에 n (단계 상한 안 — 넘으면 0). 오른 양을 엔진 이벤트로 */
function trainingTileEv(exp: ExpeditionState, enemy: EnemyDef, n: number): void {
  const stat = trainingStatOf(enemy);
  if (!stat) return;
  const got = addEv(exp.evolution, { [stat]: n }, (exp.evBlocked ??= {}))[stat] ?? 0;
  exp.events.push({ kind: 'tile-ev', stat, amount: got });
}

/** 수련 타일이 올릴 능력치: 적 ev 가 가장 큰 것 (같으면 STAT_IDS 순서 앞). ev 가 없으면 null */
export function trainingStatOf(enemy: Pick<EnemyDef, 'ev'>): StatId | null {
  let best: StatId | null = null;
  for (const s of STAT_IDS) {
    const v = enemy.ev?.[s] ?? 0;
    if (v > 0 && (best === null || v > (enemy.ev?.[best] ?? 0))) best = s;
  }
  return best;
}

/** 특수 속성 특성 숨김이 풀릴 확률 (GDD 49-7 ①): 강적·보스 / 바퀴 변이 / 원정 난이도 */
/** 흡수 특성 후보를 뽑는 속성 (C.125, GDD 70장): 적 속성, 보스는 속성 바뀜 기믹(elementShifts)의 속성까지 — "적이 속성을 여러 개 가지면 그 속성들 안에서" */
export function offerElementsOf(bossId: string | null, element: string): string[] {
  const shifts = bossId ? getBoss(bossId).elementShifts ?? [] : [];
  return [...new Set([element, ...shifts])];
}

/** 특수 속성(혈·독·허) 적 등장 숨김의 출현 배율·까닭 (GDD 75장, C.127): 강적·보스 / 바퀴 변이(공허의 밤) / 원정 난이도 ★ */
function specialGateOf(exp: Pick<ExpeditionState, 'difficulty' | 'mutation' | 'tutorial'>, elite: boolean, boss = false): ReturnType<typeof specialEnemyGate> {
  return specialEnemyGate({ elite, boss, difficulty: exp.difficulty, mutationChance: mutationMods(exp.mutation).specialEnemyChance, noBase: !!exp.tutorial });
}

/** 특수 속성 적의 흡수 화면이면 그 적이 나온 까닭을 붙인다 (런 로그 specialGates, GDD 9장 — 히든 조건 대비) */
function markSpecialGates(exp: ExpeditionState, offer: AbsorbOffer, elite: boolean, boss = false): void {
  if (!isSpecialTrait({ element: offer.element })) return;
  const gates = specialGateOf(exp, elite, boss).gates;
  if (exp.mutation && mutationMods(exp.mutation).elementBias === offer.element && !gates.includes('mutation')) gates.push('mutation');
  offer.specialGates = gates;
}

function logAbsorb(exp: ExpeditionState, offer: AbsorbOffer, absorbed: boolean, traitId: string | null, mode?: AbsorbMode, enhance?: number): void {
  // 특수 속성 적 (GDD 75장, 9장): 그 적이 나온 까닭(등장 숨김이 풀린 까닭)과, 고른 특성이 특수 속성이었는지
  const hidden = offer.specialGates ? { specialGates: [...offer.specialGates], ...(absorbed && traitId && isSpecialTrait(getTrait(traitId)) ? { hiddenTrait: true } : {}) } : {};
  // 흡수 갈래 (GDD 52, 9장): 흡수했을 때만, 기본 갈래(둘 다)는 적지 않는다(없음 = both, absorbModeOf) — 저장 크기
  exp.absorbRecords.push({ runId: exp.runId, enemyId: offer.enemyId, element: offer.element, rare: false, absorbed, traitId, lap: lapNoOf(exp), ...hidden, ...(absorbed && mode && mode !== 'both' ? { mode } : {}), ...(enhance !== undefined ? { enhance } : {}) });
}

/** 놓아줌: 리스크 하락 (GDD 4장 "흡수 안 하면" — 안정 수치 상승은 C.391 에서 삭제) */
export function chooseRelease(exp: ExpeditionState): AbsorbResult {
  const offer = exp.absorbOffer;
  if (exp.phase !== 'absorb' || !offer) return { ok: false, reason: '흡수를 고를 수 없는 때' };
  if (exp.tutorial) return tutorialAbsorb(exp);
  logAbsorb(exp, offer, false, null);
  releaseEffect(exp);
  recordEvolutionRelease(exp.evolution);
  exp.absorbOffer = null;
  exp.phase = 'moving';
  return { ok: true };
}

/** 자동 흡수에 넘길 지금 상태 (GDD 6-17 v6.294 ③, C.600): 능력치마다 이번 흡수로 실제로 오를 몫(능력치만 갈래 미리보기 — 노력치 상한이면 0) · 리스크 · 보스 블록 */
export function autoAbsorbState(exp: ExpeditionState): AutoAbsorbState {
  const offer = exp.absorbOffer;
  const boss = offer && isBossId(offer.enemyId) ? offer.enemyId : null;
  return {
    build: exp.build,
    evRoom: offer && !exp.tutorial ? previewAbsorb(exp, 'stat').ev : {},
    risk: exp.risk,
    riskLimit: BALANCE.provisional.risk.limit,
    bossTrait: boss ? getBoss(boss).trait : null,
  };
}

/** 자동 흡수 실행 (GDD 6-17 ③, C.600): autoAbsorbChoice 로 갈래·블록을 고르고 그대로 흡수/놓아주기. 칸이 가득인데 새 블록이면 보유에만 넣는다.
 *  흡수 기록에 auto: true 와 그때 옵션을 남긴다(수동과 구분). 튜토리얼 흡수는 자동으로 하지 않는다 */
export function autoAbsorb(exp: ExpeditionState, options: AutoAbsorbOptions): AbsorbResult & { choice?: AutoAbsorbChoice } {
  const offer = exp.absorbOffer;
  if (exp.phase !== 'absorb' || !offer) return { ok: false, reason: '흡수를 고를 수 없는 때' };
  if (exp.tutorial) return { ok: false, reason: '튜토리얼 흡수는 자동으로 하지 않습니다' };
  const choice = autoAbsorbChoice(offer, options, autoAbsorbState(exp));
  const before = exp.absorbRecords.length;
  const place: GainPlace | undefined = choice.blockId && !ownsTraitBlock(exp.build, choice.blockId) && isFull(exp.build) ? 'owned' : undefined;
  const r = choice.mode === 'none' ? chooseRelease(exp) : chooseAbsorb(exp, choice.blockId ?? null, place, choice.mode);
  if (!r.ok) return r;
  const rec = exp.absorbRecords[before];
  if (rec) Object.assign(rec, { auto: true, autoOptions: { elements: [...options.elements], families: [...options.families], stats: [...options.stats] } });
  return { ok: true, choice };
}

/** 흡수 갈래의 노력치: 적 ev × 갈래 배율(둘 다 1·속성만 0·스탯만 2) × 난이도 보상 배율 (GDD 52·32-1 5번, 정수 반올림) */
export function absorbEvOf(offer: Pick<AbsorbOffer, 'ev'>, mode: AbsorbMode, difficulty: number, streak = 0): Partial<Record<StatId, number>> {
  const k = absorbModeRule(mode).ev;
  if (k <= 0) return {};
  const ev: Partial<Record<StatId, number>> = {};
  for (const [s, v] of Object.entries(offer.ev)) if (typeof v === 'number' && v > 0) ev[s as StatId] = v * k;
  return scaleEv(ev, difficulty, streak);
}

/** 흡수 (GDD 4장, 4-1 → 52장 갈래): 후보 중 traitId 를 슬롯에 장착(가득 차면 replaceSlot 과 교체 또는 'owned' = 보유 목록에만(193장 13), traitId null 이면 특성을 포기하고 효과만).
 *  mode = 'both'(특성·속성 카운트 + 노력치 ×1) / 'trait'(특성·속성 카운트만, 리스크 ×0.7) / 'stat'(노력치 ×2, 리스크 ×0.5, 특성·속성 카운트 없음 — traitId 는 null 이어야 한다).
 *  공통 효과: 리스크 상승(강할수록 많이), 보상 타일 +1 (배부름은 그대로 — GDD 163장 5). 실패하면 아무것도 바뀌지 않는다 */
export function chooseAbsorb(exp: ExpeditionState, traitId: string | null, replaceSlot?: GainPlace, mode: AbsorbMode = 'both'): AbsorbResult {
  const offer = exp.absorbOffer;
  if (exp.phase !== 'absorb' || !offer) return { ok: false, reason: '흡수를 고를 수 없는 때' };
  if (mode === 'stat' && traitId !== null) return { ok: false, reason: '스탯만 흡수할 때는 블록을 고를 수 없습니다' };
  if (offer.statOnly && mode !== 'stat') return { ok: false, reason: '초월자는 노력치 흡수·놓아주기만 할 수 있습니다' };
  // 허무 적 (GDD 8-3 v6.154, 사용자 2026-11-21): 능력치만·놓아주기만 — 둘 다·속성만 갈래와 블록 지정은 거절 (봇·시뮬 포함)
  if (offer.blockless && (mode !== 'stat' || traitId !== null)) return { ok: false, reason: blocklessReason(offer.element) };
  if (exp.tutorial) return tutorialAbsorb(exp);
  if (traitId !== null) {
    if (!offer.candidates.includes(traitId)) return { ok: false, reason: '후보에 없는 블록입니다' };
    // 106장 1·111장 1: 이미 가진 특성(블록, 노멀 skill 특성 = 기본 블록)이면 중복 블록 없이 아래 속성 강화 +1 만
    if (!ownsTraitBlock(exp.build, traitId)) {
      const r = gainTrait(exp.build, traitId, replaceSlot);
      if (!r.ok) return r;
      exp.acquiredTraits.push({ traitId, lap: lapNoOf(exp) });
    }
  }
  // 속성 강화 (GDD 84장 8번): 특성·속성 카운트가 있는 갈래면 그 적 속성 강화 +1 — 이미 가진 계열이어도, 100 뒤에도 센다(효과는 100 에서 멈춤)
  const enhance = mode !== 'stat' ? addEnhance(exp.build, offer.element) : undefined;
  logAbsorb(exp, offer, true, traitId, mode, enhance);
  const ev = scaleEvBy(absorbEvOf(offer, mode, exp.difficulty, exp.streak), stageRewardMult(exp) * storyGrowthScale(exp, 'ev')); // 스토리 성장 보정 (C.843)
  const evK = dyingReward(exp) * lapRewardMult(exp.lap); // 빈사면 노력치 절반 (GDD 102장 수정), 이어하기 배율 (121장 5)
  recordEvolutionAbsorb(exp.evolution, offer.element, evK === 1 ? ev : Object.fromEntries(Object.entries(ev).map(([k, v]) => [k, (v ?? 0) * evK])), mode !== 'stat', (exp.evBlocked ??= {}));
  for (let i = 0; i < AX.bonusTiles; i++) drawTile(exp, 1, 'absorb');
  changeRisk(exp, absorbRisk(offer.strength, mode), 'absorb');
  exp.absorbOffer = null;
  exp.phase = 'moving';
  return { ok: true };
}

/** 흡수 갈래를 실행하면 바뀌는 것 (GDD 163장 2: 흡수 화면 설명 칸). 화면 값이 실제와 같도록 상태 복제본에 그 갈래를 그대로 실행해 차이를 잰다 */
export interface AbsorbPreview {
  /** 실행할 수 있나 (안 되면 아래 값은 0) */
  ok: boolean;
  /** 실제로 오르는 노력치 (빈사·이어하기 배율·단계 상한까지 반영) */
  ev: Partial<Record<StatId, number>>;
  riskFrom: number;
  riskTo: number;
  /** 이번 실행으로 리스크 게이지가 한계에 닿아 폭주(호로화)가 일어난다 */
  frenzy: boolean;
  /** 받는 보상 타일 수 (흡수의 배부름 효과는 GDD 163장 5 에 삭제) */
  tiles: number;
}

export function previewAbsorb(exp: ExpeditionState, mode: AbsorbMode | 'none'): AbsorbPreview {
  const c = structuredClone(exp);
  const r = mode === 'none' ? chooseRelease(c) : chooseAbsorb(c, null, undefined, mode);
  const ev: Partial<Record<StatId, number>> = {};
  if (r.ok) for (const s of STAT_IDS) {
    const d = Math.round((c.evolution.ev[s] - exp.evolution.ev[s]) * 100) / 100;
    if (d > 0) ev[s] = d;
  }
  return {
    ok: r.ok,
    ev,
    riskFrom: exp.risk,
    riskTo: r.ok ? c.risk : exp.risk,
    frenzy: r.ok && exp.breakthrough === null && c.breakthrough !== null,
    tiles: r.ok ? Math.max(0, c.hand.length - exp.hand.length) : 0,
  };
}

/** 튜토리얼 첫 흡수 (GDD 67장 3번): 시스템상 흡수가 아니다 — 흡수 수·속성 카운트·특성·리스크·흡수 기록·보상 타일 없음.
 *  대신 능력치 6종 노력치를 같은 양(tutorialRun.statEv) 올리고(상한 밖 — GDD 217장 2), 원정을 끝낸다(귀환). 런 로그에는 귀환 때 '튜토리얼 보상'으로 따로 남는다 */
export function tutorialAbsorb(exp: ExpeditionState): AbsorbResult {
  const offer = exp.absorbOffer;
  if (exp.phase !== 'absorb' || !offer || !exp.tutorial) return { ok: false, reason: '튜토리얼 흡수를 고를 수 없는 때' };
  const want: Partial<Record<StatId, number>> = {};
  for (const s of STAT_IDS) want[s] = TUT.statEv;
  exp.tutorialReward = { enemyId: offer.enemyId, element: offer.element, ev: addEvFree(exp.evolution, want) }; // 상한 밖 (GDD 217장 2)
  exp.absorbOffer = null;
  exp.phase = 'moving';
  endExpedition(exp, 'returned', 'tutorial-clear');
  return { ok: true };
}

/** 쌓인 엔진 이벤트(폭주(호로화) 등)를 꺼낸다. 화면이 연출하고 비운다 */
export function drainEvents(exp: ExpeditionState): EngineEvent[] {
  return exp.events.splice(0, exp.events.length);
}

/** 휴식 칸 회복 비율 (GDD 210장 1, C.355): n바퀴째 = base × perLapDecay^(n−1), 최저 min — 배부름·컨디션·체력 모두 최대치의 이 비율(상위 타일·시너지 배율은 따로 곱한다) */
export function restRecoverFraction(lap: number): number {
  const R = PX.restRecover;
  return Math.max(R.min, R.base * Math.pow(R.perLapDecay, Math.max(1, lap) - 1));
}

/** 휴식 타일 효과: 배부름·컨디션·체력 회복(바퀴마다 줄어듦, 리스크는 그대로 — GDD 210장 1), 시간 소모. 샘은 회복 없이 리스크만 내린다 */
export function finishRest(exp: ExpeditionState): void {
  if (exp.phase !== 'rest') throw new Error('휴식 중이 아니다');
  // 회복 배율: 상위 타일(휴식+)·시너지(오아시스) (GDD 25-5)
  const k = exp.restMult ?? 1;
  if (exp.restSpring) {
    // 영혼 샘/정화의 샘 (C.124, 210장 대상 아님): 회복 대신 리스크만
    changeRisk(exp, -TT.spring.riskRelief * k, 'rest');
  } else {
    const frac = restRecoverFraction(exp.lap) * k;
    exp.hunger = Math.max(0, exp.hunger - PX.hungerMax * frac);
    exp.condition = Math.min(PX.conditionMax, exp.condition + PX.conditionMax * frac);
    // 웅덩이 체력 회복 (GDD 107장 3번 ② → 210장 1): 배부름·컨디션과 같은 비율
    healCarry(exp, frac);
    // 미로 (C.597 → C.609): 휴식 칸 = 바퀴 사이 둥지 몫 — 체력만 더 회복 (provisional maze.restHeal)
    if (exp.branch) healCarry(exp, BALANCE.provisional.maze.restHeal);
  }
  exp.restMult = 1;
  exp.restSpring = false;
  exp.elapsedSeconds += PX.restTimeTiles * EX.restSecondsPerTile;
  // 휴식 타일을 지나면 간식 +1 (GDD 23-1) — × 모험 먹이 배율(GDD 4-5 v6.232, C.555): 소수 부분은 그 확률로
  const snacks = rollCount(exp.lootRng, FX.restSnack * foodRate());
  for (let i = 0; i < snacks; i++) exp.foodLoot.push({ food: 'snack', lap: lapNoOf(exp) });
  // 갈래 지도 (GDD 6-17 정해 둔 값): 휴식 칸 = 소모품 1번 충전 + 귀환/계속 창(귀환은 휴식 칸에서만)
  if (exp.branch) {
    exp.branch.itemCharges = Math.min(BALANCE.provisional.maze.itemCharges + petTraitSum(exp.pet).healItems, exp.branch.itemCharges + 1);
    exp.phase = canReturnMidway(exp) ? 'nest-choice' : 'moving'; // 도중 귀환이 없는 모험(스토리·튜토리얼)은 창 없이 이어 간다 (C.856)
    return;
  }
  exp.phase = 'moving';
}

/** 둥지 칸에서: 귀환 */
export function chooseReturn(exp: ExpeditionState): void {
  if (exp.phase !== 'nest-choice' || !canReturnMidway(exp)) throw new Error('귀환을 고를 수 없는 때');
  discardDraft(exp);
  if (isStageLapEnd(exp)) (exp.stage!.choices ??= []).push('return');
  endExpedition(exp, 'returned', 'returned');
}

/** 원정 도중 귀환할 수 있나 (GDD 81장): 걷기·휴식 중만(전투·이벤트·둥지 칸 선택 중은 아님), 첫 원정 튜토리얼은 숨김 */
export function canAbort(exp: Pick<ExpeditionState, 'phase' | 'tutorial' | 'stage' | 'raid'> & { branch?: BranchRun | null }): boolean {
  // 스토리·튜토리얼(모험 종류 데이터 midReturn 아님)은 귀환 대신 [포기] — 걷기·휴식 중 (C.862, canGiveUp). 정산은 귀환과 같은 abortExpedition
  if (!canReturnMidway(exp)) return canGiveUpMidway(exp) && (exp.phase === 'moving' || exp.phase === 'rest');
  // 미로 모험(스토리·무한·고정 던전)도 걷기·휴식 중 귀환 (C.744 — 옛 C.593 '갈래 지도 귀환 = 휴식 칸에서만' 삭제, 사용자 2026-12-09 "왜 모험중에 일시정지 후 마을로 돌아가기 없냐")
  return !exp.tutorial && (exp.phase === 'moving' || exp.phase === 'rest');
}

/** 원정 전투 일시정지 [귀환] (GDD 100장 v5.220, C.172): 그 전투는 패배로 치지 않고 끝내고 걷기 중간 귀환과 같은 처리(abortExpedition). 첫 원정 튜토리얼은 안 됨 */
export function canAbortBattle(exp: Pick<ExpeditionState, 'phase' | 'tutorial' | 'stage' | 'raid'> & { branch?: BranchRun | null }): boolean {
  if (!canReturnMidway(exp) && !canGiveUpMidway(exp)) return false; // 스토리·튜토리얼 전투 = [귀환] 대신 [포기] (C.862, canGiveUp)
  return exp.phase === 'battle'; // 미로 모험 전투도 (C.744) · 첫 모험 튜토리얼 전투도 (GDD 7절 v6.544 '모든 전투에 복귀' — 옛 '튜토리얼은 귀환 없음' 삭제)
}

/** 원정 도중 [귀환하기] (GDD 81장, C.132): 지금까지 모은 것은 바퀴 끝 귀환처럼 지킨다. 바퀴 완주 보상(둥지 칸 타일)은 둥지 칸에 닿지 않았으니 없다.
 *  쉬던 중이면 휴식 효과도 없다. 연속 클리어는 settleStreak 가 끊는다 */
export function abortExpedition(exp: ExpeditionState, opts?: { migration?: boolean }): void {
  // migration = 옛 세이브 마이그레이션 정산(settleOldBranchExpedition)만 — 도중 귀환이 없는 모험도 걷기 중 귀환처럼 정산한다
  if (!opts?.migration && !canAbort(exp) && !canAbortBattle(exp)) throw new Error('지금은 귀환할 수 없다');
  if (!opts?.migration && canGiveUpMidway(exp)) exp.gaveUp = true; // [포기] (C.878): 정산 때 컨디션 패널티 · 런 로그 giveUp
  exp.restMult = 1;
  exp.restSpring = false;
  endExpedition(exp, 'returned', 'abort');
}

/** 이어 하지 못한 원정을 실패로 끝낸다 (GDD 192장 1, C.311): 나간 뒤 시한 초과(stale)·새 패치(version). 패배 규칙 그대로(마지막 바퀴 획득물·특성 상실, 쓰러짐은 recordExpedition 의 패배 처리).
 *  전투·흡수·둥지 칸 등 어느 단계에서든 끝낼 수 있다(저장된 상태는 전투 직전·흡수 대기 등) */
export function failExpedition(exp: ExpeditionState, why: Exclude<AbandonReason, 'corrupt'>): void {
  if (exp.phase === 'ended') throw new Error('이미 끝난 모험이다');
  exp.abandoned = why;
  exp.restMult = 1;
  exp.restSpring = false;
  endExpedition(exp, 'defeated', 'abandoned');
}

/** 둥지 칸에서: 한 바퀴 더 */
export function chooseContinue(exp: ExpeditionState): void {
  if (exp.phase !== 'nest-choice') throw new Error('계속을 고를 수 없는 때');
  discardDraft(exp);
  // 스테이지 모험 바퀴 끝 창 [계속] = 다음 바퀴 새 미로 (v6.463)
  if (isStageLapEnd(exp)) {
    startNextStageLap(exp);
    return;
  }
  // 갈래 지도: 휴식 칸 창에서 [계속] = 지도를 이어 간다 (바퀴는 그대로)
  if (exp.branch) {
    exp.phase = 'moving';
    return;
  }
  exp.lap++;
  exp.pos = 0;
  planLap(exp);
  exp.phase = 'moving';
}

/** 드래프트 고르기 (GDD 25-5 ①·121장 4 ②): 바퀴 끝 팝업에서 카드 한 장을 임시 타일로 손에 쥔다. 이번 원정 동안 길에 놓을 수 있고 덱·보유에는 들어가지 않는다 */
export function chooseDraft(exp: ExpeditionState, index: number): PlaceResult {
  const d = exp.draft;
  if (exp.phase !== 'nest-choice' || !d) return { ok: false, reason: '지금은 고를 수 없습니다' };
  if (d.picked !== null) return { ok: false, reason: '이미 골랐습니다' };
  const id = d.options[index];
  if (id === undefined) return { ok: false, reason: '없는 카드입니다' };
  d.picked = index;
  exp.hand.push(id);
  addTemp(exp, id, 'draft');
  exp.variantLog.drafts.push({ tileId: id, lap: lapNoOf(exp) });
  return { ok: true };
}

/** 확정(계속·귀환) 때 드래프트 창을 닫는다. 고른 타일은 임시 타일로 손에 남아 이번 원정 동안 놓을 수 있다 (GDD 121장 4 ② — 옛 '안 놓으면 사라짐' 대체) */
function discardDraft(exp: ExpeditionState): void {
  exp.draft = null;
}

/** 지금 쓸 수 있는 골드: 가진 골드 + 이번 원정에서 번(쓴) 골드 */
export function goldAvailable(exp: Pick<ExpeditionState, 'goldBank' | 'goldLoot'>): number {
  return (exp.goldBank ?? 0) + (exp.goldLoot ?? []).reduce((a, g) => a + g.amount, 0);
}

/** 갈림길 골드 (GDD 6-4): 챕터 표 × 갈래 보상 배율(어려움·무한 바퀴), 최소 crossroads.gold. 스테이지 모험이 아니면 최소값 */
export function crossroadsGold(exp: Pick<ExpeditionState, 'stage'> & { gear?: ExpeditionState['gear'] }): number {
  const C = TV.events.crossroads;
  const base = exp.stage ? C.goldByChapter[getStage(exp.stage.id)?.chapter ?? 0] ?? 0 : 0;
  return Math.round(Math.max(C.gold, Math.round(base * stageRewardMult(exp))) * goldGainMultOf(exp.gear?.fx)); // 각인석 모험 골드 (C.995)
}

export type EventResult = { ok: true; text: string } | { ok: false; reason: string };

/** 이벤트 타일 고르기 (GDD 25-5 ③). choice: 상인 = 판매 줄 번호(null 그냥 지나감), 제단 = 특성 후보 번호(null 거절), 갈림길 = 0 보호막 / 1 골드, 보물·함정 = 무시.
 *  끝나면 그 타일은 길에서 사라지고 이동을 이어간다. 실패하면 아무것도 바뀌지 않는다 */
export function resolveEvent(exp: ExpeditionState, choice: number | null): EventResult {
  const ev = exp.eventPending;
  if (exp.phase !== 'event' || !ev) return { ok: false, reason: '이벤트가 없습니다' };
  const E = TV.events;
  let log: string;
  let text: string;
  if (ev.event === 'merchant') {
    if (choice === null) {
      log = 'leave';
      text = '그냥 지나갔습니다';
    } else {
      const o = ev.offers?.[choice];
      if (!o) return { ok: false, reason: '없는 물건입니다' };
      if (goldAvailable(exp) < o.price) return { ok: false, reason: '골드가 모자랍니다' };
      exp.goldLoot.push({ amount: -o.price, lap: lapNoOf(exp) });
      if (o.kind === 'food') exp.foodLoot.push({ food: o.id as FoodId, lap: lapNoOf(exp) });
      else {
        exp.acquired.push({ tileId: o.id, lap: lapNoOf(exp) });
        exp.hand.push(o.id);
      }
      log = `buy:${o.kind}:${o.id}`;
      text = `${numText(o.price)} 골드에 샀습니다`;
    }
  } else if (ev.event === 'altar') {
    if (choice === null) {
      log = 'decline';
      text = '제단을 지나쳤습니다';
    } else {
      const id = ev.traits?.[choice];
      if (!id) return { ok: false, reason: '없는 블록입니다' };
      changeRisk(exp, E.altar.risk, 'altar');
      exp.traitBoosts[id] = (exp.traitBoosts[id] ?? 0) + E.altar.traitPower;
      log = `trait:${id}`;
      text = `위력 +${Math.round(E.altar.traitPower * 100)}% (이번 모험)`;
    }
  } else if (ev.event === 'treasure') {
    const t = ev.treasure ?? {};
    if (t.supply) {
      // 던전 보물 내용 (튜토리얼 미로 — C.617): 보물 방을 밟은 횟수만 남기고 정산 때 가방으로(grantMazeSupplies — 이미 가졌으면 안 줌)
      if (exp.branch) exp.branch.supplies = (exp.branch.supplies ?? 0) + 1;
      log = 'supply';
    } else if (t.food) {
      exp.foodLoot.push({ food: t.food, lap: lapNoOf(exp) });
      log = `food:${t.food}`;
    } else {
      exp.goldLoot.push({ amount: t.gold ?? 0, lap: lapNoOf(exp) });
      log = `gold:${t.gold ?? 0}`;
    }
    text = '보물을 챙겼습니다';
  } else if (ev.event === 'trap') {
    exp.trapArmed = true;
    log = 'armed';
    text = '다음 전투는 상처를 입은 채 시작합니다. 이기면 보상이 큽니다.';
  } else if (isFeatureEvent(ev.event)) {
    const r = resolveFeature(exp, ev, choice, { lap: lapNoOf(exp), gold: goldAvailable(exp), base: crossroadsGold(exp) });
    if (!r.ok) return r;
    ({ log, text } = r);
  } else {
    if (choice === 0) {
      exp.nextShield = Math.max(exp.nextShield, E.crossroads.shield);
      log = 'shield';
      text = `다음 전투 보호막 ${Math.round(E.crossroads.shield * 100)}%`;
    } else if (choice === 1) {
      const gold = crossroadsGold(exp);
      exp.goldLoot.push({ amount: gold, lap: lapNoOf(exp) });
      log = 'gold';
      text = `골드 +${numText(gold)}`;
    } else return { ok: false, reason: '길을 골라야 합니다' };
  }
  exp.variantLog.events.push({ event: ev.event, choice: log, lap: lapNoOf(exp) });
  if (exp.slots[ev.cell] === ev.tileId) {
    exp.slots[ev.cell] = null;
    dropTempCell(exp, ev.cell);
  } // 한 번 밟으면 사라진다 (메아리 칸에서 한 번 더 난 이벤트면 메아리는 남는다)
  exp.eventPending = null;
  exp.phase = 'moving';
  return { ok: true, text };
}

/** 펫 모험 보상 배율 (GDD 9-4 v6.386 콘, C.659 — 옛 pet-gold 골드 +8% 대체): 1 + 증가율. 펫이 없으면 1 */
function petRewardMult(exp: Pick<ExpeditionState, 'pet'>): number {
  return 1 + petBonus(exp.pet, 'reward');
}

/** 장비 드롭 굴림 (GDD 91장 2번): gearDrops 일 때만. ★ = 원정 난이도, 등급 = dropGrades[상대 등급], 종류 무작위 */
function rollGearDrop(exp: ExpeditionState, from: 'normal' | 'elite' | 'boss'): void {
  if (!exp.gearDrops || exp.tutorial) return;
  const G = BALANCE.provisional.gear;
  const rng = createRng((exp.seed ^ GEAR_SEED_SALT ^ Math.imul(exp.battles.length, 2246822519)) >>> 0);
  const rand = () => nextFloat(rng);
  if (rand() >= Math.min(1, G.dropChance[from] * lapRewardMult(exp.lap) * (1 + sortieMods(exp.sortie).drop) * stageModeMult(exp, 'drop'))) return; // 이어하기 배율 (121장 5) · 출정품 드롭 (241-D 5)
  const roll = rollGear({ grade: rollGrade(G.dropGrades[from]!, rand), star: exp.difficulty, ...(exp.gearArmorOnly ? { kind: 'armor' as const } : {}) }, rand); // 장신구 해금 전 = 방어구만 (C.915)
  (exp.gearFinds ??= []).push({ roll, lap: lapNoOf(exp), from });
}

/** 각인석 드롭 굴림 (GDD 9-1 v6.269, C.583 — provisional): weaponDrops 일 때만(C.840 — 무기 해금 뒤, 옛 gearDrops), 이긴 강적·보스 전투마다 weapon.engraveDrop[상대] 확률(출정품 드롭 배율 포함),
 *  등급 = gear.dropGrades[상대], 효과 고르게. 장비 드롭과 다른 난수(시드 ^ ENGRAVE_SEED_SALT ^ 전투 번호) */
function rollEngraveDrop(exp: ExpeditionState, from: 'normal' | 'elite' | 'boss'): void {
  if (!exp.weaponDrops || exp.tutorial) return;
  const chance = BALANCE.provisional.weapon.engraveDrop[from] ?? 0;
  if (chance <= 0) return;
  const rng = createRng((exp.seed ^ ENGRAVE_SEED_SALT ^ Math.imul(exp.battles.length, 2246822519)) >>> 0);
  const rand = () => nextFloat(rng);
  if (rand() >= Math.min(1, chance * (1 + sortieMods(exp.sortie).drop))) return;
  (exp.engraveFinds ??= []).push({ stone: rollEngrave(rollGrade(BALANCE.provisional.gear.dropGrades[from]!, rand), rand), lap: lapNoOf(exp), from });
}

/** 이 원정의 battleIndex 번째 전투(0부터)를 이기면 수련권이 나오나 (GDD 216장 1). 지금 상대(pending) 등급으로 본다 — 강적·보스만, 튜토리얼은 없음.
 *  전투 화면이 승리 창에 '수련권 +1' 을 미리 띄울 때 exp.battles.length 로, finishBattle 은 기록을 넣은 뒤 length − 1 로 부른다(같은 값) */
export function ticketDropOf(exp: ExpeditionState, battleIndex: number = exp.battles.length, p: PendingBattle | null = exp.pending): boolean {
  if (!p || exp.tutorial || exp.raid) return false; // 토벌전은 드롭 없음 (C.566)
  const from = p.boss ? 'boss' : p.enemy.class === 'elite' ? 'elite' : 'normal';
  if (from === 'normal') return false;
  const rng = createRng((exp.seed ^ TICKET_SEED_SALT ^ Math.imul(battleIndex + 1, 2246822519)) >>> 0);
  return rollTrainingTicket(from, () => nextFloat(rng));
}

/** 바퀴 끝 펫 굴림 (GDD 90장): 바퀴 끝 보상 펫(petDrops, 2%) · pet-seek 타일 +1장(10%). 바퀴마다 따로 만든 난수라 다른 굴림을 밀지 않는다 */
function lapPetRolls(exp: ExpeditionState): { petTile?: string | null; petFound?: string | null } {
  if (exp.tutorial || (!exp.pet && !exp.petDrops)) return {};
  const rng = createRng((exp.seed ^ PET_SEED_SALT ^ Math.imul(lapNoOf(exp), 2654435761)) >>> 0);
  const out: { petTile?: string | null; petFound?: string | null } = {};
  if (exp.petDrops) {
    const hit = nextFloat(rng) < BALANCE.provisional.pets.lapDropChance;
    const id = rollAnyPet(() => nextFloat(rng), getFaction(exp.factionId).pets); // 이 종족 펫 목록 안에서 (C.569)
    if (hit) {
      (exp.petFinds ??= []).push({ petId: id, lap: lapNoOf(exp) });
      out.petFound = id;
    }
  }
  const tileChance = petBonus(exp.pet, 'seekTile');
  if (tileChance > 0 && nextFloat(rng) < tileChance) out.petTile = drawTile(exp);
  return out;
}

/** 바퀴 끝 임시 타일 (GDD 210장 2, C.355): chance(70%) 확률로 고르기 없이 무작위 1장, 나머지는 없음. 굴림은 걷기 RNG(exp.rng) — 같은 시드 = 같은 결과.
 *  후보 풀은 옛 드래프트와 같다(타일 변수 켬·타일 잠김 아님: 덱·덱 밖 타일·이벤트 타일, 변수 RNG) — 런 로그 drafts 에 그대로 남긴다. 그 밖(변수 끔)은 덱에서 1장.
 *  바퀴 합계 상한(tilesPerLap.max)·빈 덱 규칙은 drawTile 과 같다 */
function rollLapTempTile(exp: ExpeditionState): string | null {
  if (nextFloat(exp.rng) >= TV.draft.chance) return null;
  if (!(exp.tileVariants && !exp.tilesLocked)) return drawTile(exp, 0, 'lap');
  if (exp.tilesThisLap >= EX.tilesPerLap.max) return null;
  const id = drawDraft(exp.varRng, exp.factionId, exp.deck)[0];
  if (id === undefined) return null;
  addTemp(exp, id, 'lap');
  exp.variantLog.drafts.push({ tileId: id, lap: lapNoOf(exp) });
  exp.hand.push(id);
  exp.tilesThisLap++;
  return id;
}

/** 덱에서 타일 1장 획득. 바퀴 합계 상한(tilesPerLap.max)을 넘기면 얻지 않는다. reserve 만큼은 남겨 둔다(흡수 보상이 바퀴 완주 보상을 밀어내지 않게).
 *  temp 가 있으면 임시 타일 (GDD 121장 4 ②: 손에만, 가방·acquired 에 안 들어감), 없으면 영구 타일(펫 타일 찾기) */
function drawTile(exp: ExpeditionState, reserve = 0, temp?: TempSource): string | null {
  if (exp.deck.length === 0 || exp.tilesThisLap >= EX.tilesPerLap.max - reserve) return null;
  const id = exp.deck[nextInt(exp.rng, exp.deck.length)]!;
  if (temp) addTemp(exp, id, temp);
  else exp.acquired.push({ tileId: id, lap: lapNoOf(exp) });
  exp.hand.push(id);
  exp.tilesThisLap++;
  return id;
}

type TempSource = NonNullable<ExpeditionState['tempLog']>[number]['from'];

/** 임시 타일 하나를 손 기록에 더한다 (hand 에는 부르는 쪽이 넣는다) */
function addTemp(exp: ExpeditionState, id: string, from: TempSource): void {
  (exp.tempHand ??= []).push(id);
  (exp.tempLog ??= []).push({ tileId: id, lap: lapNoOf(exp), from });
}

/** 이 칸에 놓인 타일이 임시 타일인가 (GDD 121장 4 ② — 화면 구석 표시) */
export function isTempCell(exp: Pick<ExpeditionState, 'tempCells'>, cell: number): boolean {
  return (exp.tempCells ?? []).includes(cell);
}

/** 손의 이 타일 중 임시 타일 수 */
export function tempHandCount(exp: Pick<ExpeditionState, 'tempHand'>, tileId: string): number {
  return (exp.tempHand ?? []).filter((t) => t === tileId).length;
}

function dropTempCell(exp: ExpeditionState, cell: number): boolean {
  const i = (exp.tempCells ?? []).indexOf(cell);
  if (i < 0) return false;
  exp.tempCells!.splice(i, 1);
  return true;
}

/** 원정 끝 영구 타일 (GDD 121장 4 ①): 귀환으로 끝나고 마친 바퀴가 1 이상이면 확률 굴림 — 원정 2~3번에 1장 꼴. 덱에서 1장 */
function rollPermTile(exp: ExpeditionState, reason: EndReason): void {
  if (exp.tutorial || exp.tilesLocked || reason === 'tutorial-clear' || exp.deck.length === 0) return;
  // 미로 (C.611): 바퀴가 없어 걸은 칸 ÷ 바퀴 칸 수(12)를 간 바퀴로 친다 — 타일 얻는 곳(영구 타일 굴림)은 바퀴 모험과 같게
  const laps = exp.branch ? Math.floor(walkedStepsOf(exp.branch) / EX.loopTiles) : exp.lapsCompleted; // 지난 바퀴 걸음도 센다 (무한 모험)
  if (laps < 1) return;
  const P = PX.permTile;
  const rng = createRng((exp.seed ^ PERM_TILE_SEED_SALT) >>> 0);
  const chance = Math.min(P.max, P.chance + P.perExtraLap * (laps - 1));
  const hit = nextFloat(rng) < chance;
  const id = exp.deck[Math.min(exp.deck.length - 1, Math.floor(nextFloat(rng) * exp.deck.length))]!;
  exp.permTile = hit ? id : null;
  if (hit) exp.acquired.push({ tileId: id, lap: lapNoOf(exp) });
}

export type PlaceResult = { ok: true } | { ok: false; reason: string };

/** 타일 배치 (임시 규칙): 전투/휴식 중이 아닐 때, 지금 위치보다 앞쪽 칸의 빈 슬롯에, 손에 든 타일만. 한 번 놓으면 원정 동안 유지 */
export function placeTile(exp: ExpeditionState, tileId: string, cell: number): PlaceResult {
  if (exp.phase !== 'moving' && exp.phase !== 'nest-choice') return { ok: false, reason: '지금은 배치할 수 없습니다' };
  if (!Number.isInteger(cell) || cell < 1 || cell >= EX.loopTiles) return { ok: false, reason: '슬롯이 없는 칸입니다' };
  if (cell <= exp.pos) return { ok: false, reason: '지나간 칸에는 놓을 수 없습니다' };
  if (exp.slots[cell] !== null) return { ok: false, reason: '이미 타일이 있습니다' };
  const i = exp.hand.indexOf(tileId);
  if (i < 0) return { ok: false, reason: '손에 없는 타일입니다' };
  if (exp.planLimit !== undefined && placedCount(exp) >= exp.planLimit) return { ok: false, reason: `배치는 최대 ${exp.planLimit}칸입니다` };
  exp.hand.splice(i, 1);
  exp.slots[cell] = tileId;
  // 임시 타일 (GDD 121장 4 ②): 손에 같은 타일의 임시 몫이 있으면 그것부터 놓는다
  const ti = (exp.tempHand ?? []).indexOf(tileId);
  if (ti >= 0) {
    exp.tempHand!.splice(ti, 1);
    (exp.tempCells ??= []).push(cell);
  }
  // 전투 타일은 이번 바퀴의 야생 전투 하나를 대신한다 (그 칸이 야생 칸이면 그 칸, 아니면 남은 것 중 하나)
  const w = exp.wildCells.indexOf(cell);
  if (w >= 0) exp.wildCells.splice(w, 1);
  else if (causesBattle(tileId) && exp.wildCells.length > 0) exp.wildCells.pop();
  if (w >= 0 && !causesBattle(tileId)) {
    // 휴식 타일이 야생 칸에 놓이면 그 야생 전투는 다른 빈 칸으로 옮긴다
    const free = [];
    for (let c = Math.max(exp.pos + 1, 1); c < EX.loopTiles; c++) if (exp.slots[c] === null && !exp.wildCells.includes(c)) free.push(c);
    if (free.length > 0) exp.wildCells.push(free[nextInt(exp.rng, free.length)]!);
  }
  return { ok: true };
}

/** 놓은 타일 되돌리기 (GDD 18-4): 확정(출발·계속) 전에 놓은 타일을 칸에서 빼 손으로 돌려보낸다. 전투 타일이 대신했던 야생 전투는 그 칸으로 돌아온다(길을 걷는 중일 때만 — 바퀴 끝 팝업에서는 다음 바퀴 계획이 새로 짜인다) */
export function unplaceTile(exp: ExpeditionState, cell: number): PlaceResult {
  if (exp.phase !== 'moving' && exp.phase !== 'nest-choice') return { ok: false, reason: '지금은 되돌릴 수 없습니다' };
  if (!Number.isInteger(cell) || cell < 1 || cell >= EX.loopTiles) return { ok: false, reason: '슬롯이 없는 칸입니다' };
  if (cell <= exp.pos) return { ok: false, reason: '지나간 칸입니다' };
  const id = exp.slots[cell];
  if (id === null || id === undefined) return { ok: false, reason: '타일이 없는 칸입니다' };
  exp.slots[cell] = null;
  exp.hand.push(id);
  if (dropTempCell(exp, cell)) (exp.tempHand ??= []).push(id);
  if (exp.phase === 'moving' && causesBattle(id)) {
    const tileBattles = exp.slots.filter((t, c) => c >= 1 && t !== null && causesBattle(t)).length;
    if (exp.wildCells.length < Math.max(0, plannedBattles(exp.lap) - tileBattles)) exp.wildCells.push(cell);
  }
  return { ok: true };
}

/** 놓은 타일 옮기기 (GDD 18-4): from 칸의 타일을 to 칸(빈 칸)으로. 실패하면 아무것도 바꾸지 않는다 */
export function moveTile(exp: ExpeditionState, from: number, to: number): PlaceResult {
  if (from === to) return { ok: false, reason: '같은 칸입니다' };
  const id = exp.slots[from];
  if (id === null || id === undefined) return { ok: false, reason: '타일이 없는 칸입니다' };
  if (exp.slots[to] !== null && exp.slots[to] !== undefined) return { ok: false, reason: '이미 타일이 있습니다' };
  const before = { slots: [...exp.slots], hand: [...exp.hand], wild: [...exp.wildCells], temp: tempSnap(exp) };
  const u = unplaceTile(exp, from);
  const p = u.ok ? placeTile(exp, id, to) : u;
  if (!p.ok) {
    exp.slots = before.slots;
    exp.hand = before.hand;
    exp.wildCells = before.wild;
    Object.assign(exp, before.temp);
  }
  return p;
}

/** 놓은 타일 두 칸 맞바꾸기 (GDD 18-8): 둘 다 타일이 있는 칸이어야 한다. 야생 전투 칸 계산은 둘 다 이미 찬 칸이라 바뀌지 않는다 */
export function swapTiles(exp: ExpeditionState, a: number, b: number): PlaceResult {
  if (exp.phase !== 'moving' && exp.phase !== 'nest-choice') return { ok: false, reason: '지금은 바꿀 수 없습니다' };
  if (a === b) return { ok: false, reason: '같은 칸입니다' };
  for (const c of [a, b]) {
    if (!Number.isInteger(c) || c < 1 || c >= EX.loopTiles) return { ok: false, reason: '슬롯이 없는 칸입니다' };
    if (c <= exp.pos) return { ok: false, reason: '지나간 칸입니다' };
    if (exp.slots[c] === null || exp.slots[c] === undefined) return { ok: false, reason: '타일이 없는 칸입니다' };
  }
  const t = exp.slots[a]!;
  exp.slots[a] = exp.slots[b]!;
  exp.slots[b] = t;
  // 임시 표시도 타일을 따라간다
  const ta = isTempCell(exp, a);
  const tb = isTempCell(exp, b);
  if (ta !== tb) exp.tempCells = (exp.tempCells ?? []).map((c) => (c === a ? b : c === b ? a : c));
  return { ok: true };
}

/** 손의 타일과 놓은 타일 교체 (GDD 18-8): cell 의 타일은 손으로, 손의 tileId 는 그 칸으로. 실패하면 아무것도 바꾸지 않는다 */
export function swapWithHand(exp: ExpeditionState, tileId: string, cell: number): PlaceResult {
  const old = exp.slots[cell];
  if (old === null || old === undefined) return { ok: false, reason: '타일이 없는 칸입니다' };
  if (old === tileId) return { ok: false, reason: '같은 타일입니다' };
  if (!exp.hand.includes(tileId)) return { ok: false, reason: '손에 없는 타일입니다' };
  const before = { slots: [...exp.slots], hand: [...exp.hand], wild: [...exp.wildCells], rng: structuredClone(exp.rng), temp: tempSnap(exp) };
  const u = unplaceTile(exp, cell);
  const p = u.ok ? placeTile(exp, tileId, cell) : u;
  if (!p.ok) {
    exp.slots = before.slots;
    exp.hand = before.hand;
    exp.wildCells = before.wild;
    exp.rng = before.rng;
    Object.assign(exp, before.temp);
  }
  return p;
}

function tempSnap(exp: ExpeditionState): { tempHand: string[]; tempCells: number[] } {
  return { tempHand: [...(exp.tempHand ?? [])], tempCells: [...(exp.tempCells ?? [])] };
}

/**
 * 카드 배치 단계 (GDD 17-1): 원정이 시작되기 직전에 덱의 타일을 손에 쥐어 12칸 길에 놓게 한다.
 * 덱은 보상으로 뽑을 타일 목록이기도 해서 그대로 두고, 손에만 사본을 쥔다. 단계가 끝나면 finishPlanning 이 손을 비운다.
 */
/** 사냥터 고르기 (GDD 24-2): 배치 단계(출발 전)에서만. 적·먹이는 전투 때 뽑으므로 시드·길 계획은 그대로 */
export function chooseGround(exp: ExpeditionState, groundId: string): void {
  if (exp.phase !== 'moving' || exp.pos !== 0 || exp.lap !== 1 || exp.elapsedSeconds !== 0) throw new Error('모험 시작 전에만 사냥터를 고를 수 있다');
  if (!isGroundId(groundId)) throw new Error(`알 수 없는 사냥터: ${groundId}`);
  exp.groundId = groundId;
}

/** 원정 난이도 ★ 고르기 (GDD 32-1 4번): 배치 단계(출발 전)에서만. unlockedMax 를 주면 그보다 높은 ★ 는 거부한다 */
export function chooseDifficulty(exp: ExpeditionState, star: number, unlockedMax?: number): void {
  if (exp.phase !== 'moving' || exp.pos !== 0 || exp.lap !== 1 || exp.elapsedSeconds !== 0) throw new Error('모험 시작 전에만 난이도를 고를 수 있다');
  const s = clampExpeditionDifficulty(star);
  if (s !== star) throw new Error(`알 수 없는 난이도: ${star}`);
  if (unlockedMax !== undefined && s > unlockedMax) throw new Error(`아직 열리지 않은 난이도: ${star}`);
  exp.difficulty = s;
}

/** 길에 놓인 타일 수 (0번 둥지 칸 제외) */
export function placedCount(exp: Pick<ExpeditionState, 'slots'>): number {
  return exp.slots.filter((s, c) => c >= 1 && s !== null).length;
}

/** 배치 단계 시작: 손 = 가져온 타일 전부(C.140 부터 가진 타일 전부). limit 를 주면 그 칸 수까지만 놓을 수 있다 (GDD 85장 11번 8칸) */
export function beginPlanning(exp: ExpeditionState, limit?: number): void {
  if (exp.phase !== 'moving' || exp.pos !== 0 || exp.lap !== 1 || exp.elapsedSeconds !== 0) throw new Error('모험 시작 전에만 배치 단계를 열 수 있다');
  exp.hand = [...exp.deck];
  if (limit !== undefined) exp.planLimit = Math.max(0, Math.floor(limit));
  else delete exp.planLimit;
}

/** 배치 단계 끝: 놓지 않은 타일은 버린다(어차피 보유 타일이라 잃지 않는다). 손은 원정 중 획득한 타일 전용이 된다.
 *  C.140: 보상으로 뽑힐 타일(deck) = 놓은 타일 (옛 '8장 덱'과 같은 역할 — 하나도 안 놓았으면 가진 타일 전부 그대로). 놓은 칸 수를 돌려준다 */
export function finishPlanning(exp: ExpeditionState): number {
  exp.hand = [];
  delete exp.planLimit;
  const placed = exp.slots.filter((s, c): s is string => c >= 1 && s !== null);
  if (placed.length > 0) exp.deck = placed;
  return placed.length;
}

/**
 * 원정이 끝났을 때 놓지 않고 남은 획득 타일 (GDD 17-1): 다음 원정 덱으로 보관한다. 패배로 잃은 타일(마지막 바퀴 획득분)은 뺀다.
 * 호출하는 쪽(game.ts)이 덱 상한·보유 수량을 지켜 덱에 넣는다
 */
export function unplacedKept(exp: ExpeditionState): string[] {
  if (exp.phase !== 'ended') throw new Error('모험이 끝나지 않았다');
  const lost = [...summarize(exp).lost];
  const temp = [...(exp.tempHand ?? [])]; // 임시 타일은 보관하지 않는다 (GDD 121장 4 ②)
  const kept: string[] = [];
  for (const id of exp.hand) {
    const ti = temp.indexOf(id);
    if (ti >= 0) {
      temp.splice(ti, 1);
      continue;
    }
    const li = lost.indexOf(id);
    if (li >= 0) lost.splice(li, 1);
    else kept.push(id);
  }
  return kept;
}

function endExpedition(exp: ExpeditionState, outcome: 'returned' | 'defeated', reason: EndReason): StepEvent {
  exp.phase = 'ended';
  exp.absorbOffer = null;
  if (outcome === 'defeated') {
    // 마지막 바퀴에서 얻은 특성·계통 진행도를 잃는다: 보유에서 빼고 슬롯은 바퀴 시작 때로 되돌린다
    const lostIds = new Set(exp.acquiredTraits.filter((a) => a.lap === lapNoOf(exp)).map((a) => a.traitId));
    exp.build.owned = exp.build.owned.filter((id) => !lostIds.has(id));
    exp.build.slots = exp.lapStartSlots.map((id) => (id !== null && (exp.build.owned.includes(id) || id === exp.build.main) ? id : null)); // 노멀 메인 블록(1번 칸, C.798)은 보유 목록에 없다
    if (exp.lapStartBlank === undefined) delete exp.build.blank;
    else exp.build.blank = exp.lapStartBlank;
    tidySlots(exp.build);
  }
  exp.outcome = outcome;
  exp.endReason = reason;
  if (outcome === 'returned') rollPermTile(exp, reason);
  exp.pending = null;
  delete exp.battleEntry; // 222장 6: 끝난 전투는 되돌리지 않는다
  exp.eventPending = null;
  exp.queuedBattle = null;
  exp.draft = null;
  return { kind: 'ended', outcome, reason };
}

export interface ExpeditionSummary {
  outcome: 'returned' | 'defeated';
  /** 보존되는 획득 타일 */
  kept: string[];
  /** 잃는 타일: 패배 시 마지막 바퀴에서 얻은 것만 */
  lost: string[];
  /** 보존되는 / 잃는 새 특성 */
  keptTraits: string[];
  lostTraits: string[];
  /** 지킨 / 잃은 먹이 전리품 (GDD 23-1, 패배 시 마지막 바퀴 것만 잃는다) */
  keptFood: FoodId[];
  lostFood: FoodId[];
  /** 지킨 골드(번 것 − 쓴 것) / 잃은 골드 (패배 시 마지막 바퀴에 번 것) (C.57) */
  keptGold: number;
  lostGold: number;
  laps: number;
}

export function summarize(exp: ExpeditionState): ExpeditionSummary {
  if (exp.phase !== 'ended' || !exp.outcome) throw new Error('모험이 끝나지 않았다');
  // 패배 = 마지막 바퀴 것만 잃는다 · 시간 초과 실패(C.767) = 이번 모험 것 전부 잃는다
  const lostLap = (a: { lap: number }) => isTimeOver(exp) || a.lap === lapNoOf(exp);
  const lostEntries = exp.outcome === 'defeated' ? exp.acquired.filter(lostLap) : [];
  const keptEntries = exp.acquired.filter((a) => !lostEntries.includes(a));
  const lostTraitEntries = exp.outcome === 'defeated' ? exp.acquiredTraits.filter(lostLap) : [];
  const loot = exp.foodLoot ?? [];
  const lostFoodEntries = exp.outcome === 'defeated' ? loot.filter(lostLap) : [];
  return {
    outcome: exp.outcome,
    kept: keptEntries.map((a) => a.tileId),
    lost: lostEntries.map((a) => a.tileId),
    keptTraits: exp.acquiredTraits.filter((a) => !lostTraitEntries.includes(a)).map((a) => a.traitId),
    lostTraits: lostTraitEntries.map((a) => a.traitId),
    keptFood: loot.filter((a) => !lostFoodEntries.includes(a)).map((a) => a.food),
    lostFood: lostFoodEntries.map((a) => a.food),
    ...goldSplit(exp),
    // 도달 바퀴: 둥지 칸 귀환 = 마친 바퀴, 패배·튜토리얼 클리어(바퀴 도중 귀환) = 지금 바퀴 (C.68: 1바퀴 도중 클리어가 0 으로 보이던 것)
    laps: exp.outcome === 'returned' && exp.endReason !== 'tutorial-clear' ? doneLapsOf(exp) : lapNoOf(exp),
  };
}

function goldSplit(exp: ExpeditionState): { keptGold: number; lostGold: number } {
  const loot = exp.goldLoot ?? [];
  const lost = exp.outcome === 'defeated' ? loot.filter((g) => (isTimeOver(exp) || g.lap === lapNoOf(exp)) && g.amount > 0) : []; // 시간 초과 실패(C.767) = 번 골드 전부 (쓴 골드는 그대로 빠진다)
  const lostGold = lost.reduce((a, g) => a + g.amount, 0);
  return { keptGold: loot.reduce((a, g) => a + g.amount, 0) - lostGold, lostGold };
}

/** 런 로그 미로 기록 (GDD 6-17, C.609): 시드·밟은 칸·고른 카드(방향)·자동 여부·자동 고른 수·고른 타일·고정 던전·체크포인트에서 귀환했으면 그 칸 */
export function mapRecordOf(exp: Pick<ExpeditionState, 'branch' | 'groundId' | 'endReason' | 'phase'>): NonNullable<RunRecord['map']> {
  const b = exp.branch!;
  const m = branchMapOf(exp);
  const atCp = exp.phase === 'ended' && exp.endReason === 'returned' && m?.cells[b.at]?.kind === 'checkpoint';
  return {
    seed: b.seed, visited: [...b.visited], auto: b.auto, autoPicks: b.autoPicks, picked: [...b.picked], cards: [...b.cards], rooms: [...(b.rooms ?? [])],
    ...(b.auto ? { autoBlocks: b.autoBlocks !== false } : {}), // 자동 블록 켜짐 (C.731) — 자동 진행 옵션과 함께
    ...(b.supplies ? { supplies: b.supplies } : {}),
    ...(b.dungeon ? { dungeon: b.dungeon } : {}), ...(atCp ? { checkpoint: b.at } : {}),
    ...(b.prevLaps?.length ? { prevLaps: b.prevLaps.map((l) => ({ seed: l.seed, visited: [...l.visited], cards: [...l.cards], ...(l.rooms ? { rooms: [...l.rooms] } : {}) })) } : {}),
  };
}

/** 런 로그 RunRecord (GDD 9장): 바퀴 수, 귀환/패배, 획득·상실 목록 */
export function buildRunRecord(exp: ExpeditionState): RunRecord {
  const s = summarize(exp);
  return {
    runId: exp.runId,
    laps: s.laps,
    outcome: s.outcome,
    gained: s.kept,
    lost: s.lost,
    gainedTraits: s.keptTraits,
    lostTraits: s.lostTraits,
    riskPeak: exp.riskPeak,
    breakthrough: exp.breakthrough !== null,
    endReason: exp.endReason!,
    seed: exp.seed,
    factionId: exp.factionId,
    groundId: exp.groundId,
    difficulty: exp.difficulty,
    streak: exp.streak,
    ...(exp.stage ? { stage: exp.stage.id, stageDiff: exp.stage.diff, chapter: Number(exp.stage.id.split('-')[0]), stageRun: exp.stage.run ?? 1, ...(exp.stage.boss !== undefined ? { stageBoss: exp.stage.boss } : {}), ...(exp.stage.choices?.length ? { stageLapChoices: [...exp.stage.choices] } : {}), ...(exp.stage.mode === 'endless' ? { stageMode: 'endless' as const, stageBossKills: exp.stage.bossKills ?? 0, stageLevel: exp.stage.level ?? 1 } : {}) } : {}),
    synergies: (exp.variantLog?.synergies ?? []).map((x) => x.id),
    mutations: (exp.variantLog?.mutations ?? []).map((x) => ({ ...x })),
    events: (exp.variantLog?.events ?? []).map((x) => ({ ...x })),
    drafts: (exp.variantLog?.drafts ?? []).map((x) => ({ ...x })),
    gold: s.keptGold,
    ...(exp.tutorial ? { tutorial: true } : {}),
    continueRun: continueRunOf(exp),
    ...(exp.abandoned ? { abandoned: exp.abandoned } : {}),
    ...(exp.gaveUp ? { giveUp: { condition: giveUpConditionLoss(exp) } } : {}), // [포기]로 끝냄 + 건 컨디션 패널티 (C.878, 형식 140)
    kills: killsByEnemy(exp.battles), // 잡은 적 id·수 (GDD 200장 6, C.330)
    ...(exp.lapItems?.length ? { lapItems: exp.lapItems.map((u) => ({ ...u })) } : {}), // 바퀴별 쓴 소모품 (GDD 212장 5)
    ...(exp.sortie?.length ? { sortie: [...exp.sortie] } : {}), // 출발 때 쓴 출정품 (GDD 241-D 5)
    ...(exp.sortieFinds?.length ? { sortieFinds: exp.sortieFinds.map((f) => f.id) } : {}),
    ...(exp.wandererMeets?.length ? { wandererMeets: exp.wandererMeets.map((m) => ({ ...m })) } : {}), // 우라하라 마주침 (GDD 5-5, C.549)
    ...(exp.branch ? { map: mapRecordOf(exp) } : {}), // 미로 (GDD 6-17, C.593 → C.609): 시드·밟은 칸·고른 카드·자동 여부·고른 타일·던전·체크포인트
  };
}

/** 런 로그 이어하기 기록 (GDD 121장 4·5, 9장): 배율 단계·받은 임시 타일 수·놓인 채 끝난 임시 타일·원정 끝 영구 타일 */
function continueRunOf(exp: ExpeditionState): NonNullable<RunRecord['continueRun']> {
  return {
    r: PX.continueScale.reward,
    e: PX.continueScale.enemy,
    got: exp.tempLog?.length ?? 0,
    placed: (exp.tempCells ?? []).map((c) => exp.slots[c]).filter((t): t is string => !!t),
    ...(exp.permTile !== undefined ? { perm: exp.permTile } : {}),
  };
}

/** 이 종족이 쓸 수 있는 타일만 덱에 넣을 수 있다 (스킨 이름이 있는 타일, 이벤트 타일 제외 — 드래프트로만) */
export function deckOptions(factionId: string): string[] {
  return deckTilesFor(factionId).map((t) => t.id);
}

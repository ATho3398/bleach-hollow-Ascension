// 홈 체력·회복 (GDD 123장 2·4, C.198): 세이브 쪽 API. 수치 계산은 src/engine/nest.ts(homeHpOf·passHomeHp·enterSpa·soakSpa·healHomeHp),
// 수치는 balance.ts provisional.nest.homeHp. 런 로그 homeHeals(온천, 옛 기록은 포션도)를 여기서 남긴다. 종족 무관 — 온천 이름은 종족 설정 spaName.
// 튜토리얼(C.199 회복 안내)도 이 함수들을 부른다: spaEnter → spaSoak(분) → spaLeave, grantFood → feedNest.
import { hasOwnBlock } from './engine/combat/combat';
import { trait4CondsOfNest } from './engine/evolution/traitPool';
import { buildCombatParams } from './engine/absorb';
import { BALANCE } from './config/balance';
import { defaultCombatParams, evoStatConvert, playerStatsOf, type CombatParams } from './engine/combat';
import { statName } from './data/elements';
import { fixParticles } from './engine/josa';
import { applyEvolutionToParams, currentStats, refStatOf } from './engine/evolution';
import { STAT_IDS, type StatId } from './data/schema';
import type { TrainingResult } from './engine/training';
import { statDisplay, type StatDisplay } from './statDisplay';
import { combatPower } from './engine/combatPower';
import { addFood } from './engine/food';
import { applyGearToParams, type GearCarry } from './engine/gear';
import { loadoutCarry } from './weapon';
import type { ExpeditionState } from './engine/expedition';
import type { FoodId } from './engine/faction';
import { enterSpa, healHomeHp, homeHpCap, homeHpOf, leaveSpa, setHomeHp, soakSpa, type SpaEnd } from './engine/nest';
import { logHomeHeal, logSpaEnd, statBonusOf, hogyokuDamageOfSave, tickIdle, type SaveData } from './game';
import { storeConsumable } from './shop';
import { guidePending } from './engine/tutorial';

/** 치료제(옛 체력 포션) 품목 id — 우라하라·상점 약 칸. C.223 회복 물건(100%, GDD 5절) — C.760 부터 방에서도 쓴다 */
export const HP_POTION_ID = 'w-hp-potion';

/** 지금 홈 체력: 비율(0~상한)·상한(빈사 10%)·빈사·온천에 있나 */
export interface HomeHp {
  fraction: number;
  cap: number;
  dying: boolean;
  inSpa: boolean;
}

export function homeHp(save: Pick<SaveData, 'nest'>): HomeHp {
  return { fraction: homeHpOf(save.nest), cap: homeHpCap(save.nest), dying: save.nest.collapsed, inSpa: save.nest.spa != null };
}

/** 원정에서의 최대 체력 (방 체력 막대 '현재 / 최대' 숫자): 원정 전투와 같은 식 — 빌드·진화·붕옥/초월자 보너스·수련·장비. 쇠약·빈사 축소는 빼고 본래 값 */
export function homeMaxHp(save: SaveData): number {
  const p = expeditionParamsOf(save);
  return p.playerMaxHp * (playerStatsOf(p).hp / p.playerRefStat) * p.playerHpScale;
}

/** 원정 전투와 같은 식으로 만든 전투 수치 (빌드·진화·붕옥/초월자 보너스·수련·장비) */
export function expeditionParamsOf(save: SaveData): CombatParams {
  return withCarry(bodyParamsOf(save), loadoutCarry(save));
}

/** 장비를 싣기 전 몸 수치 (빌드·진화·붕옥·수련·4단계 특성) — 낀 장비를 바꿔도 그대로인 몫. 장비 갈아 끼우기 미리 보기(gearPower)가 한 번만 만들어 쓴다 */
export function bodyParamsOf(save: SaveData): Partial<CombatParams> {
  const params = buildCombatParams(save.build, save.factionId);
  applyEvolutionToParams(params, save.evolution, save.factionId, statBonusOf(save).total, save.training.completed, hogyokuDamageOfSave(save));
  if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(save.nest, save.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
  return params;
}

/** 몸 수치 + 장비 합계 = 원정 전투 수치 (body 는 안 바뀐다) */
export function withCarry(body: Partial<CombatParams>, carry: GearCarry | null): CombatParams {
  const params = { ...body };
  applyGearToParams(params, carry, false);
  return { ...defaultCombatParams(), ...params };
}

/** 능력치 환산 한 줄 (C.655, GDD 7-2 v6.382): 이 몸이 공격속도를 다른 능력치로 쓰면 '공격속도 → 블록속도로 적용', 아니면 null.
 *  몸 데이터(statConvert)만 본다 — 상태 화면 공격속도 칸·장비 상세·무기 부위 상세가 같이 쓴다 */
export function statConvertNote(save: SaveData): string | null {
  const to = statConvertTarget(save);
  return to ? `${statName('aspd', save.factionId)} → ${to}` : null;
}

/** 환산 줄의 뒤쪽만 '블록속도로 적용' (상태 화면 공격속도 칸 값 자리), 아니면 null */
export function statConvertTarget(save: SaveData): string | null {
  const sc = evoStatConvert(expeditionParamsOf(save));
  if (sc?.attackSpeed !== 'blockSpeed') return null;
  return fixParticles(`${statName('bspd', save.factionId)}(으)로 적용`);
}

/** 상태 화면 능력치 표시 값 (GDD 245장 4): 원정 전투와 같은 수치로 — 최대 체력 = 방 체력 막대 최대값, 공격 간격, 받는 피해 배율(지금 단계 권장 적 기준) */
export function statusStatDisplay(save: SaveData): Record<StatId, StatDisplay> {
  const p = expeditionParamsOf(save);
  return statDisplay(playerStatsOf(p), refStatOf(save.evolution.tierIndex), p);
}

/** 전투력 (GDD 8-1 v6.495, C.764): 상태 화면 능력치와 같은 출처(원정 전투 수치)로 계산한 한눈에 보는 숫자 */
export function combatPowerOfSave(save: SaveData): number {
  return combatPower(expeditionParamsOf(save));
}

/** 이번 모험에서 흡수로 자란 전투력 전·후 (GDD 8-1, C.1006): 떠날 때 세이브(전) ↔ 그 세이브에 모험의 블록·노력치만 얹은 것(후) — 돌봄 상태·보상·진화 몫은 안 섞인다.
 *  반드시 원정을 세이브에 합치기 전에 부른다 */
export function growthPowerOf(save: SaveData, exp: Pick<ExpeditionState, 'build' | 'evolution'>): { from: number; to: number } {
  const evolution = exp.evolution.abilities ? exp.evolution : { ...exp.evolution, abilities: save.evolution.abilities };
  return { from: combatPowerOfSave(save), to: combatPowerOfSave({ ...save, build: exp.build, evolution }) };
}

/** 끝난 수련으로 자란 전투력 전·후 (GDD 8-9): 지금 세이브(후) ↔ 이번에 오른 노력치·수련 완료를 뺀 것(전) — 배부름·컨디션 하락은 안 섞인다 */
export function trainingPowerOf(save: SaveData, r: TrainingResult): { from: number; to: number } {
  const ev = { ...save.evolution.ev };
  for (const s of STAT_IDS) ev[s] = Math.max(0, ev[s] - (r.ev[s] ?? 0));
  const training = r.completedNow ? { ...save.training, completed: false } : save.training;
  return { from: combatPowerOfSave({ ...save, training, evolution: { ...save.evolution, ev } }), to: combatPowerOfSave(save) };
}

/** 이 배분으로 rounds 회를 끝낸 몸의 전투력 전·후 (GDD 8-9 미리보기): 정산과 같은 previewTraining 결과 + 수련치 완료까지 */
export function trainingPreviewPower(save: SaveData, grown: SaveData['evolution'], rounds: number): { from: number; to: number } {
  const tx = BALANCE.provisional.training;
  const completed = save.training.completed || save.training.points + rounds * tx.session.trainPoints >= tx.pointsToComplete;
  return { from: combatPowerOfSave(save), to: combatPowerOfSave({ ...save, training: { ...save.training, completed }, evolution: grown }) };
}

/** 진화 결과 '달라진 점' 능력치 칩 값 (GDD 8-5 v6.477): 상태 화면 값과 같되, 방어·정신력은 받는 피해 배율(권장 단계 적 기준 — 진화하면 기준이 바뀌어
 *  나빠진 것처럼 보임) 대신 능력치 숫자 그대로 */
export function evolutionStatSnapshot(save: SaveData): Record<StatId, StatDisplay> {
  const out = statusStatDisplay(save);
  const stats = playerStatsOf(expeditionParamsOf(save));
  for (const k of ['def', 'spr'] as const) out[k] = { text: String(Math.round(stats[k])), value: stats[k] };
  return out;
}

/** 능력치 칸 상세 보기 (GDD v6.081 8절 '능력치 칸 = 숫자 + 실제 값 + 상세 보기', C.457): 능력치 하나에 노력치 delta 를 더하면 실제 값이 어떻게 되는가.
 *  전투 능력치(붕옥·초월자 배율 포함)에 그 배율 그대로 더한다 — 원정 전투와 같은 식. steps = 더할 노력치들(0 = 지금) */
export function statusStatSteps(save: SaveData, k: StatId, steps: readonly number[]): { delta: number; stat: number; shown: StatDisplay }[] {
  const p = expeditionParamsOf(save);
  const base = playerStatsOf(p);
  const ref = refStatOf(save.evolution.tierIndex);
  const mul = 1 + statBonusOf(save).total;
  return steps.map((delta) => {
    const stats = { ...base, [k]: base[k] + delta * mul };
    return { delta, stat: stats[k], shown: statDisplay(stats, ref, { ...p, playerStats: stats })[k] };
  });
}

/** 능력치 v(종족값 + 노력치·계승 — 붕옥·초월자 배율 전, 테스트 패널 입력 칸과 같은 숫자)일 때 실제 값 (GDD v6.081 8절, 테스트 패널 양방향 입력 C.457) */
export function shownAtStat(save: SaveData, k: StatId, v: number): StatDisplay {
  const cur = currentStats(save.evolution, save.factionId)[k];
  return statusStatSteps(save, k, [v - cur])[0]!.shown;
}

/** 실제 값 target 이 되는 능력치 숫자 (0~상한 정수, 이분 탐색 — 체력은 오를수록 커지고 속도·받는 피해는 작아진다). 힘·지능은 그대로 */
export function statForShown(save: SaveData, k: StatId, target: number): number {
  if (!Number.isFinite(target)) return 0;
  const max: number = BALANCE.provisional.stats.statMax;
  const f = (v: number) => shownAtStat(save, k, v).value;
  const rising = f(max) >= f(0);
  let lo = 0;
  let hi: number = max;
  // rising: f(v) >= target 인 가장 작은 v / falling: f(v) <= target 인 가장 작은 v (상한에 닿으면 그 값)
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const ok = rising ? f(mid) >= target - 1e-9 : f(mid) <= target + 1e-9;
    if (ok) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** 온천 들어가기를 막는 이유 (화면 문구) */
export const SPA_BLOCK_TEXT: Record<'dead' | 'already' | 'full' | 'hungry' | 'expedition', string> = {
  dead: '사망 — 부활만 할 수 있습니다',
  already: '이미 온천에 있습니다',
  full: '체력과 컨디션이 이미 가득합니다',
  hungry: '배가 고파 온천에 못 들어갑니다',
  expedition: '모험 중에는 못 들어갑니다',
};

/** 온천에 들어간다. 못 들어가면 이유 키, 들어가면 null */
/** walkIn = 화면에서 걸어 들어간다 (GDD 241-B 4: 탕에 다 앉은 뒤부터 찬다) */
export function spaEnter(save: SaveData, nowMs: number = Date.now(), walkIn = false): keyof typeof SPA_BLOCK_TEXT | null {
  if (save.activeExpedition != null) return 'expedition';
  // 들어가기 전까지의 시간은 먼저 대기로 흘린다 (C.214 — 온천이 10초에 가득이라, 마지막 1분 시계 뒤 시간이 온천 시간으로 잡히면 들어가자마자 가득 찼다)
  tickIdle(save, nowMs);
  return enterSpa(save.nest, nowMs, guidePending(save.help, 'recover'), walkIn); // 튜토리얼 회복 안내 중의 온천만 10초 (GDD 145장 1)
}

/** 온천에서 나온다 (뒤로). 런 로그 homeHeals 'spa'. 온천이 아니었으면 null */
export function spaLeave(save: SaveData, nowMs: number = Date.now(), tutorial = false): SpaEnd | null {
  if (save.activeExpedition == null) tickIdle(save, nowMs); // 나오기 전까지의 온천 시간을 먼저 흘린다 (C.214 — 그사이 가득 차 저절로 나왔으면 아래는 null)
  const e = leaveSpa(save.nest, nowMs, 'left');
  logSpaEnd(save, e, tutorial);
  return e;
}

/** 온천 시간을 바로 minutes 분 흘린다 (튜토리얼 '쉬게 하기' — 예: 5분 = 체력 +50%·배부름 −50). 온천이 아니면 들어가서. 저절로 나오면 기록 */
export function spaSoak(save: SaveData, minutes: number, nowMs: number = Date.now(), tutorial = false): { hp: number; ended: SpaEnd | null } {
  if (save.activeExpedition != null) return { hp: 0, ended: null };
  tickIdle(save, nowMs); // 흘리기 전까지의 시간을 먼저 (C.214)
  const r = soakSpa(save.nest, minutes, nowMs);
  logSpaEnd(save, r.ended, tutorial);
  return r;
}

/** 먹이를 가방에 넣는다 (튜토리얼 지급 등, 종류별 상한까지). 넣은 개수. 먹이기는 game.ts feedNest */
export function grantFood(save: Pick<SaveData, 'shared'>, food: FoodId, n = 1): number {
  return addFood(save.shared.food, food, n);
}

/** 홈 체력을 그 값으로 맞춘다 (튜토리얼 연출 — 상한 안). 바뀐 뒤 값 */
export function setHomeHpOf(save: Pick<SaveData, 'nest'>, fraction: number): number {
  return setHomeHp(save.nest, fraction);
}

/** 상태 화면 일반 공격·블록 묶음 한쪽 (GDD 7-3·14 v6.399, C.672): 전투 밖 상시 값(장비·각인·무기·특성 상시분·노력치)만 — 전투 중에만 켜지는 버프는 뺀다 */
export interface HitStatLine {
  /** 증가 데미지 = 내 1타 피해 배율 − 1 (비율) */
  inc: number;
  /** 추가 데미지 = 그 타 피해의 비율만큼 피해 하나 더 (비율) */
  extra: number;
  /** 붕옥 데미지 비율 (C.679, GDD 12-3 v6.406 — 증가 데미지와 따로 이름으로 한 줄. 전투에선 기본 피해 기준 덧셈) */
  hogyoku: number;
  /** 치명타 피해 배율 */
  critMul: number;
}

/** 상태 화면 피해 묶음 값 (C.672): 원정 전투와 같은 식(expeditionParamsOf)에서 상시 배율만 곱한다 — 엔진 계산은 그대로, 표시만 합산.
 *  일반 공격 = 무기 칼날 등 내 피해 +(playerPowerMultiplier) × 흡수 특성 공격력 배율 × 진화체 특성 평타 +·변이 피해 +.
 *  블록 = 내 피해 + × 진화체 특성 블록 +·변이 피해 +.
 *  치명 피해 = 기본 ×1.5 + 각인·장비 + 진화체 특성 치명 피해 +. 속성 피해 = 칸 값(진화체·장비·각인 '속성' 포함, %) */
export function statusHitStats(save: SaveData): { basic: HitStatLine; block: HitStatLine; elementDamage: Record<string, number> } {
  const p = expeditionParamsOf(save);
  const a = p.abilityEffects ?? {};
  // 몸 자체 보정(블록형 몸 ×1.2·물공 몸 평타형 대가·실패형 블록 배율)은 '피해 +' 원천이 아니라 빼고, 원천이 있는 상시 몫만 (provisional — 보고)
  const both = (p.playerPowerMultiplier ?? 1) * (1 + (a.mutation?.dealt ?? 0));
  const basic = both * (p.attackPowerMultiplier ?? 1) * (1 + (a.basicBonus ?? 0));
  const block = both * (1 + (a.blockPower ?? 0));
  const critMul = (p.critMultiplier ?? BALANCE.provisional.combat.critMultiplier) + (a.evoCritDmg ?? 0) + (p.detach?.critDmg ?? 0); // 탈착 특성 '급소'
  const x = p.extraDamage ?? BALANCE.provisional.combat.extraDamage;
  const hg = p.hogyokuDamage ?? 0; // 붕옥 데미지 (C.679): 증가 데미지와 따로 한 줄
  return {
    basic: { inc: basic - 1, extra: x.basic, hogyoku: hg, critMul },
    block: { inc: block - 1, extra: x.block, hogyoku: hg, critMul },
    elementDamage: { ...p.elementDamage },
  };
}

/** 이 몸에 고유 블록이 있나 (고유 효과 설명용) */
export const ownBlockOf = (save: SaveData): boolean => hasOwnBlock(expeditionParamsOf(save));

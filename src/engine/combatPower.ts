// 전투력 (GDD 8-1·6-8 v6.495, C.764 — 사용자 2026-12-09 "모든게 종합된 전투력을 표기해줘 … 대강 이정도다의 느낌"): 종족 무관.
//  모의 전투 없이 '최종 전투 수치'(CombatParams — 특성·노력치·진화·무기·각인·붕옥·장비·펫이 이미 반영된 값, 능력치 창과 같은 출처)만 모아 가중합한다.
//  각 값은 1단계 기준 몸(★1 기준 능력치 · 기본 전투 수치) 대비 비율 → 가중 기하평균(중요도 = 지수) × scale → 1단계 기준 몸 = 1000.
//  모든 비율이 k 배면 k 배(고르게 크면 선형과 같다)이고, 한쪽만 몰빵하면 덜 오른다. 수치는 balance provisional.combatPower.
//  권장 전투력 = 그 난이도 기준 능력치(refStat·R)를 모든 능력치에 가진 기준 몸의 전투력 — 표시·참고용(적 세기 규칙은 그대로).
import { numText } from '../numText';
import { BALANCE } from '../config/balance';
import { STAT_IDS, type Stats } from '../data/schema';
import { baseSpawnSecondsOf, defaultCombatParams, mainShareOf, playerAttackSecondsOf, playerStatsOf, spawnTableOf, type CombatParams } from './combat';
import { evadeTotalOf } from './combat/core/counter';
import { evoMaxHpMultOf } from './combat/evoUnique';
import { worldRefStat } from './evolution/evolution';

const CP = BALANCE.provisional.combatPower;
/** 비율 바닥값 (능력치 0 등 — 곱이라 0 이 되지 않게) */
const MIN_RATIO = 0.05;

/** 전투력 세 쪽 (각 쪽 안도 가중 기하평균한 비율, 1단계 기준 몸 = 각 1) — 검증 표·시험용 */
export interface CombatPowerParts {
  attack: number;
  health: number;
  speed: number;
  power: number;
}

const uniform = (v: number): Stats => Object.fromEntries(STAT_IDS.map((k) => [k, v])) as unknown as Stats;

/** 기준 몸 수치 (능력치 = v 로 고른 기본 전투 수치) */
function refBody(v: number): CombatParams {
  return { ...defaultCombatParams(), playerStats: uniform(v) };
}

let refCache: { hp: number; atkSec: number; spawnSec: number; crit: number } | null = null;
/** 1단계 기준 몸의 최대 체력·공격 간격·블록 간격·치명 기대값 (나누는 값) */
function refOf(): { hp: number; atkSec: number; spawnSec: number; crit: number } {
  if (refCache) return refCache;
  const p = refBody(worldRefStat());
  refCache = { hp: maxHpOf(p), atkSec: playerAttackSecondsOf(p), spawnSec: baseSpawnSecondsOf(p), crit: critExpectOf(p) };
  return refCache;
}

/** 최대 체력 (상태 화면·전투 시작과 같은 식 — 늘 붙는 진화체 최대 체력 배율까지) */
function maxHpOf(p: CombatParams): number {
  return p.playerMaxHp * (playerStatsOf(p).hp / p.playerRefStat) * p.playerHpScale * evoMaxHpMultOf(p);
}

/** 치명 기대 배율: 1 + 확률(상한 안) × (치명 피해 배율 − 1) — 평타·블록 평균 */
function critExpectOf(p: CombatParams): number {
  const basic = Math.min(p.critChanceMax, Math.max(0, p.critChance));
  const block = Math.min(p.blockCritChanceMax ?? p.critChanceMax, Math.max(0, p.blockCritChance ?? p.critChance));
  const chance = (basic + block) / 2;
  return 1 + chance * Math.max(0, p.critMultiplier - 1);
}

/** 메인 블록 확률 옵션 + 견성겸 (GDD 7-6): 출현표에서 메인 블록 몫이 실제로 는 만큼(100%까지) 센 블록·체인이 는다 — 이미 100%면 더 껴도 안 오른다. 메인이 없는 몸은 효과가 없어 안 센다. 블록 간격은 그대로 */
function blockShareOf(p: CombatParams): number {
  if (p.kit || (!p.mainBlockShareBonus && !p.unique?.ownShare)) return 1;
  return 1 + (mainShareOf(spawnTableOf(p).entries) - mainShareOf(spawnTableOf({ ...p, mainBlockShareBonus: 0, unique: null }).entries)) * CP.attack.blockShareWeight;
}

/** 고유 효과(전설·칭호) 어림 몫: 주는 피해 배율 · 받는 피해 배율. 회피·공격속도는 전투 수치에 이미 실려 있다. 지금 리스크처럼 자꾸 바뀌는 값은 안 본다 */
function uniqueRatios(p: CombatParams): { dealt: number; taken: number } {
  const u = p.unique;
  if (!u) return { dealt: 1, taken: 1 };
  const U = CP.unique;
  const race = (m: Record<string, number>) => Object.entries(m).reduce((a, [k, v]) => a + v * (U.raceShare[k] ?? 0), 0);
  const match = u.matchup ? Math.max(0, u.matchup.strong - p.strongMultiplier) + Math.max(0, u.matchup.weak - p.weakMultiplier) : 0;
  const dealt = 1 + u.dealt + race(u.raceDealt) + race(u.raceExtra) + u.lowHp * U.lowHp + (u.hurt ? u.hurt.per * u.hurt.max * U.hurt : 0) + (u.riskLow?.dealt ?? 0) * U.riskLow
    + (u.chainNext?.dealt ?? 0) * U.chainNext + (u.evadePower?.pct ?? 0) * U.evadePower + u.repeat * U.repeat + (u.critSpawnSeconds ? U.critSpawn : 0) + match * U.matchup
    + (u.opener?.pct ?? 0) * U.opener + u.critNext * U.critNext + u.alternate * U.alternate + u.startBlock * U.startBlock + u.hurtBlock * U.hurtBlock + (p.liberationEnabled ? u.voidGauge * U.voidGauge : 0)
    + u.releaseSeconds * U.releaseSecond - Math.max(0, u.voidMult - 1) * U.voidMult;
  const taken = Math.max(0.05, 1 - race(u.raceTaken) - u.heavyTaken * U.heavy - (u.survive ? U.survive : 0)
    - (u.hitHeal ? u.hitHeal.chance * u.hitHeal.heal * U.hitHeal : 0) - (u.chainShield?.pct ?? 0) * U.chainShield - (p.liberationEnabled ? u.releaseHeal * U.releaseHeal : 0) - (u.lowTaken?.pct ?? 0) * U.lowTaken
    - (u.tickHeal ?? []).reduce((a, h) => a + h.heal / h.seconds, 0) * U.tickHeal - (u.winHeal ?? 0) * U.winHeal);
  return { dealt: Math.max(MIN_RATIO, dealt), taken };
}

/** 전투력 세 쪽과 합 (params = 원정 전투와 같은 식으로 만든 전투 수치) */
export function combatPowerParts(params: Partial<CombatParams>): CombatPowerParts {
  const p: CombatParams = { ...defaultCombatParams(), ...params };
  const st = playerStatsOf(p);
  const w = worldRefStat();
  const ref = refOf();
  const r = (v: number) => Math.max(MIN_RATIO, v); // 0 이하 비율은 바닥값 (곱셈이라 0 이면 전체가 0)
  // 공격: 지능(블록) 위주 + 힘(일반 공격) × 치명 기대값 × 피해 증가 × 추가 데미지 × 속성 피해 (+ 붕옥 데미지 = 기본 피해에 더하는 몫)
  const statPart = r(st.int / w) ** CP.attack.int * r(st.atk / w) ** CP.attack.atk;
  const crit = critExpectOf(p) / ref.crit;
  const uq = uniqueRatios(p);
  const dealt = (p.attackPowerMultiplier ?? 1) * (p.playerPowerMultiplier ?? 1) * uq.dealt * blockShareOf(p) * (1 + (p.motion?.blockCut ?? 0) * CP.attack.motionWeight);
  const x = p.extraDamage ?? { basic: 0, block: 0 };
  const extra = 1 + Math.max(0, (x.basic + x.block) / 2);
  const elemMax = Math.max(0, ...Object.values(p.elementDamage ?? {}).map((v) => (Number.isFinite(v) ? v : 0)));
  const elem = 1 + (elemMax / 100) * CP.attack.elementWeight;
  const attack = r(statPart * (crit * dealt * extra * elem + Math.max(0, p.hogyokuDamage ?? 0)));
  // 체력: 최대 체력 · 방어 · 정신력 (받는 피해 배율은 두 막기 능력치에 곱한다 — 회피 = 그만큼 덜 맞는 기대값)
  const taken = Math.max(0.05, (p.damageTakenMultiplier ?? 1) * uq.taken * (1 - Math.min(1, Math.max(0, evadeTotalOf(p)))));
  const H = CP.health;
  const health = r(maxHpOf(p) / ref.hp) ** H.hp * r(st.def / w / taken) ** H.def * r(st.spr / w / taken) ** H.spr;
  // 속도: 기준 간격 ÷ 내 간격
  const speed = r(ref.atkSec / Math.max(1e-6, playerAttackSecondsOf(p))) ** CP.speed.aspd * r(ref.spawnSec / Math.max(1e-6, baseSpawnSecondsOf(p))) ** CP.speed.bspd;
  // 세 쪽 가중 기하평균 (중요도 = 지수): 모든 값이 k 배면 전투력도 k 배(선형과 같음), 한쪽만 몰빵하면 덜 오른다
  const W = CP.weights;
  const power = Math.max(0, Math.round(CP.scale * attack ** W.attack * health ** W.health * speed ** W.speed));
  return { attack, health, speed, power };
}

/** 전투력 (정수) */
export function combatPower(params: Partial<CombatParams>): number {
  return combatPowerParts(params).power;
}

/** 권장 전투력: 기준 능력치 refStat(★n 의 n단계 기준 능력치·스테이지 R)를 모든 능력치에 가진 기준 몸의 전투력 */
export function recommendedPower(refStat: number): number {
  if (!Number.isFinite(refStat) || refStat <= 0) return 0;
  return combatPower(refBody(refStat));
}

/** 비교 단계: 내 전투력 ÷ 권장 ≥ 1 'ok'(초록) · ≥ warnAt 'warn'(노랑) · 그 아래 'low'(빨강) */
export type PowerGrade = 'ok' | 'warn' | 'low';
export function powerGrade(mine: number, recommended: number): PowerGrade {
  if (recommended <= 0) return 'ok';
  const r = mine / recommended;
  return r >= 1 ? 'ok' : r >= CP.warnAt ? 'warn' : 'low';
}

/** 화면 글자 '12,345' */
export function powerText(n: number): string {
  return numText(Math.round(n));
}

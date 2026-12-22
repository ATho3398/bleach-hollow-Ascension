// 능력치·공격 속도·블록 생성 간격 계산

import { BALANCE } from '../../../config/balance';
import { NORMAL_ELEMENT } from '../../../data/elements';
import { STAT_IDS, type AttackCategory, type EnemyDef, type EnemyPattern, type Stats } from '../../../data/schema';
import type { Block } from '../tray';
import { t4Interval } from '../trait4';
import { evoStat, evoStatConvert } from '../evoUnique';
import type { CombatParams } from './paramTypes';
import type { CombatState, SpawnGaugeView } from './stateTypes';
import { BP, CX, elapsedSeconds, isBasicBlockId, ticksOf } from './base';
import { halted, kitSpawnCutOf, kitStanceStackOf, liberationActive, stanceFixedSecondsOf, stanceHoldBonusOf, stanceOf, stanceSpeedBonusOf, trayFull, uniqueActive } from './status';
import { sourceOf, spawnTableOf } from './pool';

/** 지금 생성 타이머 간격(초): 해방 중이면 해방 생성 배율로, 각성(전투 소모품) 중이면 그 배율로 줄인다 */
export function spawnIntervalOf(s: CombatState): number {
  const it = s.params.battleItem;
  const haste = s.hasteTicks > 0 && it?.effect === 'haste' ? it.spawnMult : 1;
  // 진화체 고유 능력 블록 생성 속도 ± (C.641 한매·정심 +, 벽력화륜 −): 간격 ÷ (1 + 값)
  const evoSpawn = s.params.evo ? 1 + Math.max(-0.5, evoStat(s, 'spawnSpeed')) : 1; // 음수 = 느려짐(최대 간격 ×2 — C.641 벽력화륜)
  // 능력치 환산 (C.655): 일반 공격 없는 몸은 지금 효과 공속(해방·가속·펫 포함, 상한 뒤) 이득을 블록 생성 속도로
  const conv = convertSpawnDivOf(s.params, freeAttackSeconds(s));
  const curve = (spawnCurveOf(s.params, s.player.stats.bspd) * evoSpawnFactorOf(s.params)) / (liberationActive(s) ? liberationSpawnSpeedOf(s.params) : 1) / haste / evoSpawn / conv; // (펫 블록 속도 버프는 C.659 에 삭제 — 요루이치 = 블록 생성)
  // 영창 스택 (GDD 12-4 v6.048 귀도): 스택만큼 주기를 줄인다(빼기) + 속도 옵션(빼기). 상한 (GDD v6.055 7절): 다 합쳐도 블록 1초에 1개보다 빨리 돌지 않는다 (옛 영창 하한 0.3초 대체)
  const seconds = speedSeconds(curve, kitSpawnCutOf(s) + (s.params.spawnSecondsCut ?? 0), CX.spawnSecondsMin);
  const slow = s.params.spawnSlow; // 상대 규칙 (GDD 11-2): 상한을 잡은 뒤에 늘린다 — 빠른 몸도 똑같이 느려진다
  return slow ? seconds * (1 + Math.min(slow.max, slow.step * Math.floor(elapsedSeconds(s) / slow.everySeconds))) : seconds;
}

/**
 * 속도 두 단계 (GDD 7절 v6.373, 사용자 2026-12-05 "노력치로는 완전 다 찍어도 최고 속도 0.5초 … 넘는 수치는 그냥 날라가는거임. 0.3이 완전 한계"):
 * ① 몸 능력치 배율 = (세계 기준 ÷ 몸 능력치)^지수 → 기준 몸 간격 기준 statMin 에 닿는 배율(statMin ÷ 기준 몸 간격)에서 자름(넘친 몫 버림)
 * ② × 노력치 밖 능력치 몫 = 지금 능력치(장비 더함·해방 ×배율) 배율 ÷ 몸 능력치 배율 — 나머지 배율·옵션·최종 상한은 부르는 쪽(speedSeconds)
 * 기준 몸 간격 = 평타 playerAttackSeconds(1초) · 블록 흡수 0칸 몸의 출현표 간격. 특성·물공 몸처럼 출현표가 빠른 몸은 그 비율만큼 더 빠르다(노력치 밖 몫).
 * 몸 능력치 = playerStats − 장비 능력치(gearSpeedStats). 종족·진화체 분기 없음
 */
export function tieredSpeedFactor(ref: number, bodyStat: number, curStat: number, factorMin: number): number {
  const body = speedFactorOf(ref, bodyStat);
  return Math.max(factorMin, body) * (speedFactorOf(ref, curStat) / body);
}

/** 몸 능력치(장비 몫 뺌) — 속도 두 단계의 ① */
export function bodySpeedStatOf(p: Pick<CombatParams, 'playerStats' | 'playerRefStat' | 'gearSpeedStats'>, id: 'aspd' | 'bspd'): number {
  return Math.max(1, playerStatsOf(p)[id] - (p.gearSpeedStats?.[id] ?? 0));
}

/** 기준 몸(흡수 0칸·물공 블록 없음·블록 배율 1)의 블록 출현표 간격(초) = 기본 블록 간격 × (1 − 막기·회복 몫 — 공격 블록 속도로 돌려준 몫, spawnTableOf) — 블록 능력치 끝 배율의 기준 */
export function refSpawnSeconds(): number {
  return BP.basicSpawnSeconds * Math.max(0.1, 1 - (BP.freedRoleShare ?? 0));
}

/** 능력치만의 속도 끝 배율 (GDD 7절 v6.373): 평타 0.5초 ÷ 1초 · 블록 1.7초 ÷ 기준 몸 간격 */
export function statFactorMinOf(id: 'aspd' | 'bspd'): number {
  return id === 'aspd' ? CX.attackSecondsStatMin / CX.playerAttackSeconds : CX.spawnSecondsStatMin / refSpawnSeconds();
}

/** 블록 생성 곡선(해방·가속·영창·진화체 능력 전): 출현표 간격 × 능력치 두 단계. curBspd = 지금 블록속도(전투 복사본) */
function spawnCurveOf(p: CombatParams, curBspd: number = playerStatsOf(p).bspd): number {
  return spawnTableOf(p).seconds * tieredSpeedFactor(p.playerRefStat, bodySpeedStatOf(p, 'bspd'), curBspd, statFactorMinOf('bspd'));
}

/** 속도 간격 (GDD v6.055 8절, 사용자): [곡선 값을 0.01초 단위로 반올림] − 옵션 감소 합, 상한(min) 아래로는 안 간다 */
export function speedSeconds(curve: number, cut: number, min: number): number {
  return Math.max(min, Math.round(curve * 100) / 100 - Math.max(0, cut));
}

/** 속도 곡선 배율 (GDD v6.055 8절, 사용자 — 공격·블록 같은 모양): (세계 기준 50 ÷ 능력치)^speedExponent. 능력치 50 = 1, 100 = 0.785, 430 = 0.47 */
export function speedFactorOf(ref: number, stat: number): number {
  return Math.pow(ref / Math.max(1, stat), CX.speedExponent);
}

/** 블록속도 배율: 블록 생성 간격에 곱한다 (1 보다 작으면 블록이 빨리 생긴다). 상한은 spawnIntervalOf */
export function blockSpeedFactorOf(p: Pick<CombatParams, 'playerStats' | 'playerRefStat'>): number {
  return speedFactorOf(p.playerRefStat, playerStatsOf(p).bspd);
}

/** 평소(해방·가속·스택 없음) 블록 생성 간격(초): 출현표 평균 간격 × 블록속도 배율 → 0.01초 반올림 − 옵션, 상한 적용 (상태 화면 블록속도 값) */
export function baseSpawnSecondsOf(p: CombatParams): number {
  return speedSeconds((spawnCurveOf(p) * evoSpawnFactorOf(p)) / convertSpawnDivOf(p, playerAttackSecondsOf(p)), p.spawnSecondsCut ?? 0, CX.spawnSecondsMin);
}

/**
 * 능력치 환산 (C.655, GDD 7-2·8-7 v6.382 — 사용자 2026-12-05 "공속 고정이거나, 블록 써야 공격하는 애들 … 걔네 전용 계산식"):
 * 공속 이득 r = 몸 기본 평타 간격(노력치·장비 0) ÷ 지금 효과 간격. 효과 간격은 모든 원천(노력치·장비·무기·특성·펫·해방·가속·진화체 능력)을 합쳐
 * 능력치 끝(0.5초)·최종 끝(0.3초)에서 이미 자른 값 — 그래서 일반 몸과 같은 투자에 같은 끝. 1 아래(느려짐)는 1. 몸 이름·종족 분기 없음(데이터 statConvert 만)
 */
export function speedConvertGainOf(p: Pick<CombatParams, 'evo' | 'playerAttackSeconds'>, nowSeconds: number): number {
  const base = p.evo?.baseAttackSeconds ?? p.playerAttackSeconds;
  return Math.max(1, base / Math.max(1e-6, nowSeconds));
}

/** 블록 생성 간격에 나누는 환산 배율: statConvert.attackSpeed = 'blockSpeed' 인 몸만 1 + 몫 × (r − 1), 아니면 1. 블록 최종 끝(1.0초)은 부르는 쪽 speedSeconds — 넘친 몫 버림 */
export function convertSpawnDivOf(p: Pick<CombatParams, 'evo' | 'playerAttackSeconds'>, nowAttackSeconds: number): number {
  if (evoStatConvert(p)?.attackSpeed !== 'blockSpeed') return 1;
  return 1 + BALANCE.provisional.statConvert.blockSpeedShare * (speedConvertGainOf(p, nowAttackSeconds) - 1);
}

/** 블록 피해에 곱하는 환산 배율: statConvert.basicPower = 'blockPower' 인 몸만 평타 피해 배율(제단 평타 위력·평타 버프·단련·특성 평타 +·진화체 평타 +), 아니면 1 */
export function convertBlockPowerOf(s: CombatState): number {
  return evoStatConvert(s.params)?.basicPower === 'blockPower' ? s.params.attackPowerMultiplier * basicPowerOf(s) : 1;
}

/** 4단계 한 줄 특성 '블록 생성 간격 −' (GDD 8-7 2차 토르멘타, C.515): 간격에 곱하는 배율 */
function evoSpawnFactorOf(p: Pick<CombatParams, 'abilityEffects'>): number {
  return Math.max(0.05, 1 - (p.abilityEffects?.evoSpawnCut ?? 0));
}

/** 지금 블록 생성 타이머 간격(초) — 상한 적용 뒤 (화면·테스트) */
export function spawnSecondsNow(s: CombatState): number {
  return spawnIntervalOf(s);
}

// ── 능력치·상성 (GDD 20-1~20-3) ──

export function uniformStats(v: number): Stats {
  return { hp: v, atk: v, int: v, def: v, spr: v, aspd: v, bspd: v };
}

/** 내 능력치: 주어진 값, 없으면 모두 세계 기준 능력치 (1단계 기준 몸) */
export function playerStatsOf(p: Pick<CombatParams, 'playerStats' | 'playerRefStat'>): Stats {
  return p.playerStats ?? uniformStats(p.playerRefStat);
}

/** 적 능력치 = 난이도 기준 능력치 × 적 성향 (없는 능력치는 ×1) */
export function enemyStatsOf(p: Pick<CombatParams, 'refStat'>, enemy: EnemyDef): Stats {
  const out = uniformStats(p.refStat);
  for (const k of STAT_IDS) out[k] *= enemy.statBias?.[k] ?? 1;
  return out;
}

/** 공격 분류가 쓰는 공격 능력치: 물리 = 힘, 특수 = 지능, 혼합 = 둘의 평균 */
export function offenseStat(st: Stats, cat: AttackCategory): number {
  return cat === 'physical' ? st.atk : cat === 'special' ? st.int : (st.atk + st.int) / 2;
}

/** 공격 분류를 막는 방어 능력치: 물리 = 방어, 특수 = 정신력, 혼합 = 둘의 평균 */
export function defenseStat(st: Stats, cat: AttackCategory): number {
  return cat === 'physical' ? st.def : cat === 'special' ? st.spr : (st.def + st.spr) / 2;
}

/** 피해 능력치 비 = 공격 능력치 ÷ (상대 방어 능력치 × (1 − 무시 비율)). 무시 = 불 속성 특성 '작열' (GDD 45장 3번, 허의 방어 무시는 5번에서 삭제) */
export function statRatio(att: Stats, def: Stats, cat: AttackCategory, ignore = 0): number {
  return offenseStat(att, cat) / Math.max(1e-6, defenseStat(def, cat) * (1 - ignore));
}

/** 내 자동 기본 공격 간격(초) (GDD v6.055 8절 속도 곡선, 사용자): 기본 간격 × (세계 기준 50 ÷ 공격속도)^0.35 ÷ 배율 → 0.01초 반올림 − 옵션, 상한 0.3초. 해방·가속 중 값은 currentAttackSeconds */
export function playerAttackSecondsOf(p: CombatParams): number {
  return speedSeconds(attackCurveOf(p), p.attackSecondsCut ?? 0, CX.attackSecondsMin);
}

/** 평타 곡선 값(반올림·옵션·최종 상한 전). stats = 전투 중엔 전투 복사본(s.player.stats — 해방 ×배율이 해방 중에만 실림, C.645).
 *  속도 두 단계 (GDD 7절 v6.373): 몸 능력치 곡선을 attackSecondsStatMin(0.5초)에서 먼저 자르고, 장비 능력치·해방 배율·특성·진화체 능력은 그 뒤에 곱한다 */
function attackCurveOf(p: CombatParams, stats: Stats = playerStatsOf(p)): number {
  const statCurve = p.playerAttackSeconds * tieredSpeedFactor(p.playerRefStat, bodySpeedStatOf(p, 'aspd'), stats.aspd, statFactorMinOf('aspd'));
  return statCurve / (p.attackSpeedMultiplier * (1 + (p.abilityEffects?.evoAttackSpeed ?? 0)));
}

/** 지금 내 평타 간격: 고유 효과 중이면 공격 속도 배율만큼 짧다 */
export function currentAttackSeconds(s: CombatState): number {
  // 자세 평타 간격 고정 (GDD 12-4 천년혈전 대도 1초·천쇄참월 0.8초, C.460) — 빠른 몫은 stanceFixedExcess 가 추가 피해로
  const fx = stanceFixedSecondsOf(s);
  return fx ?? freeAttackSeconds(s);
}

/** 고정 간격을 빼고 본 평타 간격 (공격속도·해방·가속·소도 스택, 상한 적용) */
function freeAttackSeconds(s: CombatState): number {
  const haste = s.basicHaste && s.basicHaste.ticks > 0 ? 1 - s.basicHaste.haste : 1;
  // 소도 스택 (GDD 12-4 천년혈전 v6.086, C.460): 1스택 공격속도 +speedPerStack — 지금 자세 스택만
  const sp = 1 + stanceSpeedBonusOf(s);
  // 진화체 고유 능력 (GDD 8-7 1차, C.499): 공격 속도 +(÷) · 간격 −비율(×) · 간격 −초
  const evoMul = s.params.evo ? Math.max(0, 1 - evoStat(s, 'interval')) / (1 + evoStat(s, 'attackSpeed')) : 1;
  const evoCut = s.params.evo ? evoStat(s, 'intervalCut') : 0;
  // 4단계 특성 (GDD 8-6): 간격 −% · −초 · 상한 간격 고정(전광)
  const t4i = s.t4 ? t4Interval(s) : null;
  if (t4i?.cap) return CX.attackSecondsMin;
  // 펫 공격 속도 버프 (C.650): 노력치 밖 몫 — 최종 상한(0.3초)은 그대로
  const plain = (attackCurveOf(s.params, s.player.stats) / (uniqueActive(s) ? s.params.liberationAttackSpeed : 1)) * haste / sp * (t4i?.mult ?? 1) / petBuffMul(s, 'aspd');
  // 진화체 능력 간격 하한 (GDD 8-7, C.527 provisional): 능력(간격 −%·공속 +·간격 −초)을 다 합쳐도 줄기 전 간격 × intervalFloor(최대 −60%) 아래로 안 줄어든다 — 옛 ×0.05
  const floor = BALANCE.provisional.evoAbilityCaps.intervalFloor;
  if (s.params.evo && plain * evoMul - evoCut < plain * floor) return speedSeconds(plain * floor, s.params.attackSecondsCut ?? 0, CX.attackSecondsMin);
  // 상한 (GDD v6.055 7절): 공격속도·특성·장비·해방·가속을 다 합쳐도 평타 0.3초에 1번보다 빠르지 않다. 추가 평타(extraBasicAttack)는 무관
  return speedSeconds(plain * evoMul, (s.params.attackSecondsCut ?? 0) + evoCut + (t4i?.cut ?? 0), CX.attackSecondsMin);
}

/** 지금 평타 타이머 간격(초) — 상한 적용 뒤 (화면·테스트) */
export function attackSecondsNow(s: CombatState): number {
  return currentAttackSeconds(s);
}

/** 해방 중 블록 생성 속도 배율: 생성 타이머(흡수·기본·물공)가 이 배율로 빨리 돈다. 고유 효과면 × 체인 속도 배율 */
export function liberationSpawnSpeedOf(p: CombatParams): number {
  return p.liberationSpawnSpeed * (p.liberationUnique ? p.liberationChainSpeed : 1);
}

/** 이 적의 기본 공격 간격(초): 패턴이 정하면(속공·단단) 그 값, 아니면 공통 값. 기본 공격 묶음(enemyHitPacing)만큼 늘어난다 */
export function enemyAttackSecondsOf(p: CombatParams, pattern: EnemyPattern | undefined): number {
  if (p.enemyAttackSecondsFixed) return p.enemyAttackSecondsFixed; // 테스트 모드 적 설정 창 (C.457): 적 공격 간격을 초로 정함
  return (pattern && 'attackSeconds' in pattern ? pattern.attackSeconds : p.enemyAttackSeconds) * (p.enemyHitPacing ?? 1);
}

// ── 물공 블록·특성 (GDD 49장, C.103): 평타를 돕는 효과. 종족·진화체는 모르고 params.physBlock·abilityEffects 만 본다 ──

/** 바에 쌓인 그 속성 공격 블록 수 (불씨 모으기) */
function stackedAttackBlocks(s: CombatState, element: string): number {
  let n = 0;
  for (const b of s.tray) {
    if (b.kind !== 'skill') continue;
    const src = sourceOf(s.params, b.traitId);
    if (src?.role === 'attack' && blockElementOf(s.params, b) === element) n++;
  }
  return n;
}

/** 지금 평타 한 번에 곱해지는 물공 배율: 다음 평타 버프 합 × 바위 자세 쌓임 × 물살 × 단련 × 불씨 (화면 예고·테스트용으로도 쓴다) */
export function basicPowerOf(s: CombatState): number {
  const a = s.params.abilityEffects;
  let m = 1 + (s.basicBuffs ?? []).reduce((sum, b) => sum + b.bonus, 0);
  if (s.stoneStance && s.stoneStance.stacked > 0) m *= 1 + s.stoneStance.stacked;
  if (a.current) m *= 1 + Math.min(a.current.max, a.current.per * (s.currentHits ?? 0));
  if (a.tempering) m *= 1 + Math.min(a.tempering.max, a.tempering.per * (s.temperingBlocks ?? 0));
  if (a.emberStack) m *= 1 + Math.min(a.emberStack.max, a.emberStack.per * stackedAttackBlocks(s, a.emberStack.element));
  if (a.basicBonus) m *= 1 + a.basicBonus;
  // 진화체 고유 능력 평타 피해 + (GDD 8-7 1차, C.499)
  if (s.params.evo) m *= 1 + evoStat(s, 'basicPower');
  return m;
}

/** 펫 버프가 지금 켜져 있나 (그 종류) */
export function petBuffOn(s: CombatState, kind: string): boolean {
  return !!s.petBuff && s.petBuff.left > 0 && s.params.petBuff?.kind === kind;
}
/** 펫 속도 버프 배율 (켜져 있으면 1 + 값, 아니면 1) */
function petBuffMul(s: CombatState, kind: 'aspd'): number {
  return petBuffOn(s, kind) ? 1 + s.params.petBuff!.value : 1;
}

/** 블록 표시용 속성 (GDD 20장 v5.4 `속성_계열`): 생성원의 속성, 속성 없는 기본 블록은 내 캐릭터 속성. 필살·공허·콤보는 null */
export function blockElementOf(p: CombatParams, b: Block): string | null {
  if (b.kind !== 'skill') return null;
  const src = sourceOf(p, b.traitId);
  if (src?.prism && b.element) return b.element; // 속성이 바뀌는 전용 블록 (C.808): 바에서 맞춘 지금 속성
  if (src?.element) return src.element;
  return isBasicBlockId(src?.id) ? p.playerElements[0] ?? NORMAL_ELEMENT : null;
}

/** 자세 평타 배율: 대도 스택 · 유지 보너스 · 고정 간격보다 빠른 공속 몫(고정 ÷ 원래 간격). 자세 모드가 아니면 1 */
export function stanceBasicPowerOf(s: CombatState): number {
  const st = stanceOf(s);
  if (!st) return 1;
  let m = 1 + (st.powerPerStack ? st.powerPerStack * kitStanceStackOf(s) : 0);
  m *= 1 + stanceHoldBonusOf(s);
  const fx = stanceFixedSecondsOf(s);
  // 공속 고정 몸의 환산 (C.655 GDD 7-2 — C.460 규칙 그대로): 고정 간격보다 빠른 효과 공속 몫 = 평타 피해 (r = 고정 간격 ÷ 효과 간격)
  if (fx !== null) m *= speedConvertGainOf({ evo: null, playerAttackSeconds: fx }, freeAttackSeconds(s));
  return m;
}

export function spawnGaugeOf(s: CombatState): SpawnGaugeView {
  const intervalSeconds = spawnIntervalOf(s);
  const total = Math.max(1, ticksOf(s.params, intervalSeconds));
  const fill = Math.min(1, Math.max(0, 1 - s.spawnTimer / total));
  if (s.script) return { fill: 0, intervalSeconds, state: 'off' };
  if (s.sealTicks > 0) return { fill, intervalSeconds, state: 'sealed' };
  if (trayFull(s)) return { fill: 1, intervalSeconds, state: 'full' };
  if (halted(s)) return { fill, intervalSeconds, state: 'paused' };
  return { fill, intervalSeconds, state: 'filling' };
}

// 4단계 특성 풀 전투 장치 (GDD 8-6, 코딩381 — 봇 검수 trait-sim-1204 장치를 게임으로, provisional).
// 엔진은 효과 '종류(kind)'만 안다 — 종족·진화체 분기 없음(CLAUDE.md 2번). 특성 → 효과 목록 = balance.ts provisional.trait4.fx, 이름·칸 = src/data/evolution/traitPool4.json.
// params.trait4 가 없으면 이 파일의 어떤 함수도 상태를 바꾸지 않고 난수도 쓰지 않는다(기존 밸런스 그대로).
// 상태(T4State)는 전투마다 새로 만든다 — 전투가 끝나면 모든 특성 효과는 0(다음 전투로 이월 없음, 사용자 12-04).
// 평타 없는 몸(evoNoBasic)은 평타 효과를 블록에, 블록 피해 0 인 블록(피해 없는 블록)은 블록 피해 강화를 다음 평타에 (최종본 구현 메모).
import type { CombatParams, CombatState } from './combat';
import { prdRoll } from './prd';
import { createRng, nextFloat } from '../rng';
import { defenseStat } from './combat';

/** 효과 종류 (엔진 개념). 수치는 데이터 */
/** 전투 밖 조건: bond 교감 70↑ · condition 컨디션 80↑ · full 배부름 70↑ (부르는 쪽 conds 가 거짓이면 그 효과 전체가 꺼짐) */
export type T4Need = 'bond' | 'condition' | 'full';
/** src = 특성 이름(발동 글자) — 부르는 쪽이 채운다 */
export type T4Fx = T4FxBase & { need?: T4Need; src?: string };
type T4FxBase =
  | { kind: 'stat'; stat: 'atk' | 'int' | 'def'; pct: number }
  | { kind: 'hurtHalve'; chance: number }
  | { kind: 'firstBasics'; n: number; bonus: number }
  | { kind: 'basicByFoeHp'; max: number }
  | { kind: 'nthBasic'; every: number; bonus: number }
  | { kind: 'blockQuickFollow'; window: number; bonus: number }
  | { kind: 'chain3Buff'; target: 'block' | 'basic'; bonus: number; secs: number }
  | { kind: 'chain3NextBlocks'; n: number; bonus: number }
  | { kind: 'critUp'; basic?: number; block?: number }
  | { kind: 'critHaste'; secs: number }
  | { kind: 'hurtCritBuff'; crit: number; secs: number }
  | { kind: 'critDmgHpAbove'; above: number; bonus: number }
  | { kind: 'critDmgPerCrit'; per: number }
  | { kind: 'blockCritPerTray'; per: number; max: number }
  | { kind: 'blockCritNextBlock'; bonus: number }
  | { kind: 'critDmg'; basic?: number; block?: number }
  | { kind: 'blockCritDmgPerChain'; per: number }
  | { kind: 'basicThenBlockCrit'; window: number; crit: number }
  | { kind: 'critChainBuff'; secs: number; crit: number }
  | { kind: 'crossCrit'; bonus: number }
  | { kind: 'stackDealt'; per: number; max: number }
  | { kind: 'trueExtra'; basic?: number; block?: number; cond?: 'liberation' }
  | { kind: 'hurtNextBasic'; bonus: number }
  | { kind: 'basicStackStat'; per: number; max: number; cond?: 'risk60' }
  | { kind: 'nthBlock'; every: number; bonus: number }
  | { kind: 'blockRamp'; per: number; max: number; decay: number }
  | { kind: 'timeRamp'; per: number; every: number; max: number }
  | { kind: 'alternate'; bonus: number }
  | { kind: 'hurtToBasic'; ratio: number; cd: number; cap: number }
  | { kind: 'lowHpHeal'; below: number; heal: number }
  | { kind: 'capBigHit'; above: number; cut: number }
  | { kind: 'foeSlow'; pct: number }
  | { kind: 'blockShield'; perChain: number; secs: number }
  | { kind: 'hurtNextBlock'; bonus: number }
  | { kind: 'hurtAccumNullify'; at: number }
  | { kind: 'intervalPct'; pct: number }
  | { kind: 'speedToPower'; per: number; step: number }
  | { kind: 'intervalCut'; secs: number; cond?: 'liberation' }
  | { kind: 'nthBasicHaste'; every: number; secs: number }
  | { kind: 'blockThenBasic'; secs: number; bonus: number }
  | { kind: 'blockNextBasics'; n: number; bonus: number }
  /** 육성 효과 (전투 밖 — 원정·노력치 쪽 src/engine/evolution/traitPool.ts 가 읽음, 전투 장치는 무시) */
  | { kind: 'growEv' | 'growRisk' | 'growWinHeal' | 'growEvHpDef' | 'growHunger' | 'growAbsorbHpDef' | 'growEndHealPerBlock'; pct: number }
  | { kind: 'growEvChance'; chance: number }
  | { kind: 'startBlocks'; n: number; slowNext: number; slow: number }
  | { kind: 'libExtend'; per: number; max: number }
  | { kind: 'basicDrain'; pct: number }
  | { kind: 'basicByLostHp'; per: number; max: number }
  | { kind: 'foeWeaken'; per: number; max: number }
  | { kind: 'foeMaxHpCut'; pct: number; elite: number }
  | { kind: 'foeSlowStack'; per: number; max: number }
  | { kind: 'startShieldDmg'; shield: number; pct: number }
  | { kind: 'chain3TrueBlock'; pct: number; secs: number }
  | { kind: 'overload'; every: number; pct: number }
  | { kind: 'fullTrayBlock'; bonus: number }
  | { kind: 'resonance'; secs: number }
  | { kind: 'revive'; hp: number; secs: number; bonus: number }
  | { kind: 'basicStackPower'; per: number; max: number }
  | { kind: 'basicFoeLow'; below: number; bonus: number }
  | { kind: 'hurtStackBasic'; per: number; max: number; secs: number }
  | { kind: 'blockAge'; per: number; max: number }
  | { kind: 'calm'; per: number; max: number }
  | { kind: 'pctHpEvery'; every: number; pct: number; elite: number }
  | { kind: 'petSignal'; bonus: number; noPetSecs: number }
  | { kind: 'hpGateStun'; gates: number[]; secs: number; bonus: number }
  | { kind: 'execLine'; add: number; fallbackBelow: number; fallback: number }
  | { kind: 'execLineRamp'; every: number; add: number; max: number; fallbackBelow: number; fallbackPer: number; fallbackMax: number }
  | { kind: 'doubleHit'; chance: number }
  | { kind: 'basicPct'; bonus: number };

/** 전투 밖 조건(교감·컨디션·배부름·리스크)은 전투 입력에 없다 — 부르는 쪽이 켜짐/꺼짐을 준다 */
export interface T4Conds { bond: boolean; condition: boolean; full: boolean; risk: number; rebirths?: number }
export interface Trait4Params { fx: T4Fx[]; conds: T4Conds }

export interface T4State {
  basics: number; basicHits: number; blockUses: number; blocksConsumed: number; attacks: number; hits: number;
  lastBlockTick: number; lastBasicTick: number; lastKind: 'basic' | 'block' | null;
  until: Record<string, number>;
  next: Record<string, number>;
  nextBlocksLeft: number; nextBlocksBonus: number;
  stacks: Record<string, number>;
  rampBlocks: number;
  hurtStore: number; hurtReadyTick: number;
  lowHealUsed: boolean; reviveUsed: boolean;
  takenAcc: number; nullifyReady: boolean;
  foeSlow: number; weaken: number;
  overloadSum: number; overloadCount: number; overloadBonus: number;
  born: Record<number, number>;
  calm: number;
  gatesPassed: number; stunUntil: number;
  libExt: number; libExtStartedAt: number;
  slowSpawnsLeft: number;
  /** 격타: 남은 강화 평타 수·보너스 · 블록 피해 0 몸: 다음 평타로 넘긴 블록 강화 */
  nextBasicsLeft: number; nextBasicsBonus: number; carryBlockToBasic: number;
  /** 마지막으로 추가 피해를 낸 특성 이름 (발동 글자) */
  procName: string;
  startInterval: number;
  petTimer: number;
  critDmgNow: number;
  drainOverflow: number;
  prdHalve: number;
  /** 발동 횟수(효과 종류별) · 켜져 있던 틱(조건부·지속형) */
  /** 특성 방어막 조각 (진화체 보호막·흙 파열과 따로 — 초안 구현 메모): 남은 양·끝나는 틱 */
  shields: { left: number; until: number }[];
  /** 측정: 실제로 잃은 체력 · 특성이 회복한 양 */
  hpLost: number; healed: number;
  procs: Record<string, number>;
  onTicks: Record<string, number>;
  rng: ReturnType<typeof createRng>;
}

const T4_SALT = 0x5bd1e995;
const needOk = (p: CombatParams, f: T4Fx): boolean => !f.need || !!p.trait4?.conds[f.need];
const fxOf = <K extends T4Fx['kind']>(p: CombatParams, kind: K): (Extract<T4FxBase, { kind: K }> & { need?: T4Need; src?: string })[] =>
  (p.trait4?.fx ?? []).filter((f) => f.kind === kind && needOk(p, f)) as (Extract<T4FxBase, { kind: K }> & { need?: T4Need; src?: string })[];
const ticks = (p: CombatParams, sec: number): number => Math.max(1, Math.round(sec / p.tickSeconds));
const isEliteFoe = (s: CombatState): boolean => s.enemy.def.class === 'elite' || !!s.boss;
const procT4 = (t: T4State, k: string, n = 1): void => { t.procs[k] = (t.procs[k] ?? 0) + n; };
const libOn = (s: CombatState): boolean => s.liberation.ticksLeft > 0;
const hpRatio = (s: CombatState): number => s.player.hp / Math.max(1e-6, s.player.maxHp);

export function newT4State(p: CombatParams, seed: number): T4State | undefined {
  if (!p.trait4) return undefined; // 효과가 없어도 상태는 만든다(측정용 잃은 체력 기록 — 효과·난수는 그대로)
  return {
    basics: 0, basicHits: 0, blockUses: 0, blocksConsumed: 0, attacks: 0, hits: 0, lastBlockTick: -1e9, lastBasicTick: -1e9, lastKind: null,
    until: {}, next: {}, nextBlocksLeft: 0, nextBlocksBonus: 0, stacks: {}, rampBlocks: 0, hurtStore: 0, hurtReadyTick: 0,
    lowHealUsed: false, reviveUsed: false, takenAcc: 0, nullifyReady: false, foeSlow: 0, weaken: 0,
    overloadSum: 0, overloadCount: 0, overloadBonus: 0, born: {}, calm: 0, gatesPassed: 0, stunUntil: -1, libExt: 0, libExtStartedAt: -1,
    slowSpawnsLeft: 0, nextBasicsLeft: 0, nextBasicsBonus: 0, carryBlockToBasic: 0, procName: '', startInterval: 0, petTimer: 0, critDmgNow: 0, drainOverflow: 0, prdHalve: 0, shields: [], hpLost: 0, healed: 0, procs: {}, onTicks: {},
    rng: createRng((seed ^ T4_SALT) >>> 0),
  };
}

/** 전투 시작: 능력치 배율 · 시작 방어막 · 적 최대 체력 − · 시작 블록 +. grant = 엔진의 블록 주기 */
export function t4Start(s: CombatState, grant: (n: number) => number, startInterval: number): void {
  const t = s.t4; const p = s.params;
  if (!t) return;
  t.startInterval = startInterval;
  const stats = fxOf(p, 'stat');
  if (stats.length) s.player.stats = { ...s.player.stats }; // params.playerStats 를 같이 쓰므로 복사 뒤 곱한다
  for (const f of stats) s.player.stats[f.stat] *= 1 + f.pct;
  for (const f of fxOf(p, 'startShieldDmg')) { t.shields.push({ left: s.player.maxHp * f.shield, until: Number.MAX_SAFE_INTEGER }); procT4(t, 'startShieldDmg'); }
  for (const f of fxOf(p, 'foeMaxHpCut')) {
    const cut = isEliteFoe(s) ? f.elite : f.pct;
    s.enemy.maxHp *= 1 - cut; s.enemy.hp = Math.min(s.enemy.hp, s.enemy.maxHp); procT4(t, 'foeMaxHpCut');
  }
  for (const f of fxOf(p, 'startBlocks')) { const n = grant(f.n); t.slowSpawnsLeft += f.slowNext; procT4(t, 'startBlocks', n); }
  const ps = fxOf(p, 'petSignal')[0];
  if (ps && !p.petAttack) t.petTimer = ticks(p, ps.noPetSecs);
}

/** 매 틱 (advanceTick 앞쪽): 바 블록 나이 · 펫 없는 몸 신호 · 켜진 시간 세기 */
export function t4Tick(s: CombatState): void {
  const t = s.t4; const p = s.params;
  if (!t) return;
  const live = new Set<number>();
  for (const b of s.tray) { live.add(b.uid); if (t.born[b.uid] === undefined) t.born[b.uid] = s.tick; }
  // 예약해 둔 묶음(바에서 빠짐)은 누른 순간의 나이로 멈춰 둔다 — 잊으면 숙성 보너스가 사라진다 (GDD 7절 v6.320 '누른 순간 그 묶음')
  for (const q of s.useQueue ?? []) for (const b of q.blocks) { live.add(b.uid); t.born[b.uid] = (t.born[b.uid] ?? s.tick - 1) + 1; }
  if (fxOf(p, 'blockAge').length) for (const k of Object.keys(t.born)) if (!live.has(+k)) delete t.born[+k];
  const ps = fxOf(p, 'petSignal')[0];
  if (ps && !p.petAttack && --t.petTimer <= 0) { t.petTimer = ticks(p, ps.noPetSecs); t.next.petSignal = ps.bonus; procT4(t, 'petSignal'); }
  // 켜져 있는 시간 (조건부·지속형) — 보고용
  const on = (k: string, c: boolean) => { if (c) t.onTicks[k] = (t.onTicks[k] ?? 0) + 1; };
  for (const f of p.trait4!.fx) {
    switch (f.kind) {
      case 'critDmgHpAbove': on(f.kind, hpRatio(s) >= f.above); break;
      case 'trueExtra': on(f.kind, !f.cond || libOn(s)); break;
      case 'intervalCut': on(f.kind, !f.cond || libOn(s)); break;
      case 'basicFoeLow': on(f.kind, s.enemy.hp < s.enemy.maxHp * f.below); break;
      case 'hurtCritBuff': case 'critChainBuff': case 'chain3Buff': case 'chain3TrueBlock': case 'nthBasicHaste': case 'blockThenBasic': case 'resonance': case 'revive':
        on(f.kind, (t.until[f.kind] ?? -1) > s.tick); break;
      case 'basicStackStat': on(f.kind, condOk(s, f.cond)); break;
      case 'fullTrayBlock': on(f.kind, s.tray.length >= p.trayCapacity); break;
      case 'stackDealt': on(f.kind, stackCount(s) > 0); break;
      default: break;
    }
  }
}

function condOk(s: CombatState, c: 'risk60' | 'liberation' | undefined): boolean {
  if (!c) return true;
  if (c === 'liberation') return libOn(s);
  const risk = (s.params.trait4?.conds.risk ?? 0) + (s.riskGained ?? 0);
  return risk >= 60 && risk < 100; // 폭주(100) 중 꺼짐
}

/** 나·적 스택 수 (쌓은 기세): 진화체 능력 스택 합 + 적 지속 피해 1 */
function stackCount(s: CombatState): number {
  let n = 0;
  for (const x of Object.values(s.evo?.stacks ?? {})) n += Math.max(0, Math.floor(x.n));
  if (s.enemy.dot) n += 1;
  return n;
}

/** 평타·블록 공통 주는 피해 배율 (playerHit 에서 한 번) */
export function t4DealtMult(s: CombatState, block: boolean): number {
  const t = s.t4; const p = s.params;
  if (!t) return 1;
  let m = 1;
  for (const f of fxOf(p, 'stackDealt')) m *= 1 + Math.min(f.max, f.per * stackCount(s));
  for (const f of fxOf(p, 'timeRamp')) m *= 1 + Math.min(f.max, f.per * Math.floor((s.tick * p.tickSeconds) / f.every));
  for (const f of fxOf(p, 'hpGateStun')) if (t.stunUntil > s.tick) m *= 1 + f.bonus;
  if (t.next.petSignal) { m *= 1 + t.next.petSignal; t.next.petSignal = 0; }
  // 처형선 없는 몸의 대체 (깊은 소멸선·번지는 허무)
  if (!p.abilityEffects.execute) {
    const low = s.enemy.hp < s.enemy.maxHp * (fxOf(p, 'execLine')[0]?.fallbackBelow ?? fxOf(p, 'execLineRamp')[0]?.fallbackBelow ?? 0);
    if (low) {
      for (const f of fxOf(p, 'execLine')) { m *= 1 + f.fallback; procT4(t, 'execLine'); }
      for (const f of fxOf(p, 'execLineRamp')) m *= 1 + Math.min(f.fallbackMax, f.fallbackPer * Math.floor(t.hits / f.every));
    }
  }
  void block;
  return m;
}

/** 처형선 + (처형선 있는 몸) */
export function t4ExecLineAdd(s: CombatState): number {
  const t = s.t4; const p = s.params;
  if (!t) return 0;
  let add = 0;
  for (const f of fxOf(p, 'execLine')) add += f.add;
  for (const f of fxOf(p, 'execLineRamp')) add += Math.min(f.max, f.add * Math.floor(t.hits / f.every));
  return add;
}

export interface T4Pre { mult: number; crit: number; critDmg: number }

/** 평타 직전: 피해 배율·치명 +·치명 피해 + */
export function t4BasicPre(s: CombatState, baseInterval: number, nowInterval: number): T4Pre {
  const t = s.t4; const p = s.params;
  const out: T4Pre = { mult: 1, crit: 0, critDmg: 0 };
  if (!t) return out;
  const n = t.basics + 1;
  for (const f of fxOf(p, 'basicPct')) out.mult *= 1 + f.bonus;
  for (const f of fxOf(p, 'firstBasics')) if (n <= f.n) { out.mult *= 1 + f.bonus; procT4(t, f.kind); }
  for (const f of fxOf(p, 'basicByFoeHp')) if (p.trait4!.conds.bond) out.mult *= 1 + f.max * (s.enemy.hp / Math.max(1e-6, s.enemy.maxHp));
  for (const f of fxOf(p, 'nthBasic')) if (n % f.every === 0) { out.mult *= 1 + f.bonus; procT4(t, f.kind); }
  for (const f of fxOf(p, 'critUp')) out.crit += f.basic ?? 0;
  for (const f of fxOf(p, 'hurtCritBuff')) if ((t.until.hurtCritBuff ?? -1) > s.tick) out.crit += f.crit;
  for (const f of fxOf(p, 'critChainBuff')) if (p.trait4!.conds.bond && (t.until.critChainBuff ?? -1) > s.tick) out.crit += f.crit;
  for (const f of fxOf(p, 'critDmg')) out.critDmg += f.basic ?? 0;
  for (const f of fxOf(p, 'critDmgHpAbove')) if (hpRatio(s) >= f.above) out.critDmg += f.bonus;
  if (t.next.crossBasic) { out.mult *= 1 + t.next.crossBasic; t.next.crossBasic = 0; procT4(t, 'crossCrit'); }
  if (t.next.hurtBasic) { out.mult *= 1 + t.next.hurtBasic; t.next.hurtBasic = 0; procT4(t, 'hurtNextBasic'); }
  for (const f of fxOf(p, 'basicStackStat')) if (condOk(s, f.cond)) out.mult *= 1 + f.per * Math.min(f.max, t.stacks.basicStackStat ?? 0);
  for (const f of fxOf(p, 'alternate')) if (t.lastKind === 'block') { out.mult *= 1 + f.bonus; procT4(t, f.kind); }
  for (const f of fxOf(p, 'speedToPower')) out.mult *= 1 + f.per * Math.max(0, Math.floor((baseInterval - nowInterval) / f.step + 1e-6));
  for (const f of fxOf(p, 'blockThenBasic')) if ((t.until.blockThenBasic ?? -1) > s.tick) { out.mult *= 1 + f.bonus; procT4(t, f.kind); }
  if (t.nextBasicsLeft > 0) { out.mult *= 1 + t.nextBasicsBonus; t.nextBasicsLeft--; procT4(t, 'blockNextBasics'); }
  if (t.carryBlockToBasic > 0) { out.mult *= 1 + t.carryBlockToBasic; t.carryBlockToBasic = 0; }
  for (const f of fxOf(p, 'basicByLostHp')) out.mult *= 1 + Math.min(f.max, f.per * (1 - hpRatio(s)) * 100); // 잃은 체력 1%당 per
  for (const f of fxOf(p, 'basicStackPower')) out.mult *= 1 + Math.min(f.max, f.per * t.basicHits);
  for (const f of fxOf(p, 'basicFoeLow')) if (s.enemy.hp < s.enemy.maxHp * f.below) out.mult *= 1 + f.bonus;
  for (const f of fxOf(p, 'hurtStackBasic')) if ((t.until.hurtStackBasic ?? -1) > s.tick) out.mult *= 1 + f.per * (t.stacks.rage ?? 0);
  for (const f of fxOf(p, 'revive')) if ((t.until.revive ?? -1) > s.tick) out.mult *= 1 + f.bonus;
  if (t.drainOverflow > 0) { out.mult *= 1 + t.drainOverflow; t.drainOverflow = 0; }
  return out;
}

/** 평타 피해가 정해진 뒤 (치명 여부). 돌려주는 값 = 따로 넣을 추가 피해(관통·껍질) */
export function t4BasicPost(s: CombatState, damage: number, crit: boolean, attackTimerSet: (ticksLeft: (now: number) => number) => void, asBlock = false): number {
  const t = s.t4; const p = s.params;
  if (!t) return 0;
  t.basics++;
  if (!asBlock) { t.attacks++; t.lastBasicTick = s.tick; t.lastKind = 'basic'; }
  if (damage > 0) { t.basicHits++; if (!asBlock) t.hits++; }
  let extra = 0;
  for (const f of fxOf(p, 'trueExtra')) if ((f.basic ?? 0) > 0 && (!f.cond || libOn(s)) ) extra += (t.procName = f.src ?? t.procName, damage * (f.basic ?? 0) * defBias(s, 'physical'));
  for (const f of fxOf(p, 'hurtToBasic')) if (t.hurtStore > 0 && damage > 0) { extra += (t.procName = f.src ?? t.procName, Math.min(f.cap * damage, t.hurtStore)); t.hurtStore = 0; procT4(t, f.kind); }
  for (const f of fxOf(p, 'critHaste')) if (crit) { const cut = ticks(p, f.secs); attackTimerSet((now) => Math.max(ticks(p, 0.3), now - cut)); procT4(t, f.kind); }
  for (const f of fxOf(p, 'critChainBuff')) if (crit && p.trait4!.conds.bond) { t.until.critChainBuff = s.tick + ticks(p, f.secs); procT4(t, f.kind); }
  for (const f of fxOf(p, 'crossCrit')) if (crit) t.next.crossBlock = f.bonus;
  for (const f of fxOf(p, 'basicStackStat')) if (damage > 0 && condOk(s, f.cond)) { t.stacks.basicStackStat = Math.min(f.max, (t.stacks.basicStackStat ?? 0) + 1); }
  for (const f of fxOf(p, 'nthBasicHaste')) if (damage > 0 && t.basicHits % f.every === 0) { t.until.nthBasicHaste = s.tick + ticks(p, f.secs); procT4(t, f.kind); }
  for (const f of fxOf(p, 'basicDrain')) if (damage > 0) {
    const heal = damage * f.pct; const room = s.player.maxHp - s.player.hp;
    s.player.hp += Math.min(room, heal); t.healed += Math.min(room, heal);
    if (heal > room) t.drainOverflow += (heal - room) / Math.max(1e-6, damage); // 넘친 몫 → 다음 평타 피해 비율
    procT4(t, f.kind);
  }
  if (!asBlock) extra += afterAnyHit(s, damage);
  return extra;
}

/** 방어 무시 몫: 적 방어 능력치가 기준보다 높을수록 커진다 (기준 = 같은 난이도 적 기준 능력치) */
function defBias(s: CombatState, cat: 'physical' | 'special'): number {
  return Math.max(1, defenseStat(s.enemy.stats, cat) / Math.max(1e-6, s.params.refStat));
}

/** 평타·블록 공통 '맞힌 뒤' */
function afterAnyHit(s: CombatState, damage: number): number {
  const t = s.t4!; const p = s.params;
  let extra = 0;
  if (damage <= 0) return 0;
  for (const f of fxOf(p, 'foeWeaken')) t.weaken = Math.min(f.max, t.weaken + f.per);
  for (const f of fxOf(p, 'foeSlowStack')) t.foeSlow = Math.min(f.max, t.foeSlow + 1);
  for (const f of fxOf(p, 'startShieldDmg')) { const sh = shieldLeft(s); if (sh > 0) { extra += (t.procName = f.src ?? t.procName, sh * f.pct); procT4(t, f.kind); } }
  for (const f of fxOf(p, 'pctHpEvery')) if (t.attacks % f.every === 0) { extra += (t.procName = f.src ?? t.procName, s.enemy.maxHp * f.pct * (isEliteFoe(s) ? f.elite : 1)); procT4(t, f.kind); }
  for (const f of fxOf(p, 'libExtend')) if (libOn(s) && !s.liberation.endless) {
    const room = ticks(p, f.max) - t.libExt;
    const add = Math.min(room, ticks(p, f.per));
    if (add > 0) { s.liberation.ticksLeft += add; t.libExt += add; procT4(t, f.kind); }
  }
  return extra;
}

/** 블록 쓰기 직전 (바에서 빠지기 전): 바 블록 수·그 묶음 나이 */
export interface T4BlockCtx { trayLen: number; full: boolean; ageSec: number }
export function t4BlockCtx(s: CombatState, uids: number[]): T4BlockCtx | null {
  const t = s.t4;
  if (!t) return null;
  const ages = uids.map((u) => (s.tick - (t.born[u] ?? s.tick)) * s.params.tickSeconds);
  return { trayLen: s.tray.length, full: s.tray.length >= s.params.trayCapacity, ageSec: ages.length ? Math.max(...ages) : 0 };
}

/** 블록 직전: chainRatio = 3체인 배율 ÷ 지금 체인 배율 (공명) */
export function t4BlockPre(s: CombatState, chain: number, ctx: T4BlockCtx | null, chainRatio: number): T4Pre & { flat: number } {
  const t = s.t4; const p = s.params;
  const out = { mult: 1, crit: 0, critDmg: 0, flat: 0 };
  if (!t) return out;
  const n = t.blockUses + 1;
  for (const f of fxOf(p, 'blockQuickFollow')) if ((s.tick - t.lastBlockTick) * p.tickSeconds <= f.window) { out.mult *= 1 + f.bonus; procT4(t, f.kind); }
  for (const f of fxOf(p, 'chain3Buff')) if (f.target === 'block' && p.trait4!.conds.condition && (t.until.chain3Buff ?? -1) > s.tick) out.mult *= 1 + f.bonus;
  if (t.nextBlocksLeft > 0) { out.mult *= 1 + t.nextBlocksBonus; t.nextBlocksLeft--; procT4(t, 'chain3NextBlocks'); }
  for (const f of fxOf(p, 'critUp')) out.crit += f.block ?? 0;
  for (const f of fxOf(p, 'blockCritPerTray')) out.crit += f.per * Math.min(f.max, Math.max(0, (ctx?.trayLen ?? 1) - chain));
  if (t.next.critBlock) { out.mult *= 1 + t.next.critBlock; t.next.critBlock = 0; procT4(t, 'blockCritNextBlock'); }
  for (const f of fxOf(p, 'critDmg')) out.critDmg += f.block ?? 0;
  for (const f of fxOf(p, 'critDmgHpAbove')) if (hpRatio(s) >= f.above) out.critDmg += f.bonus;
  for (const f of fxOf(p, 'blockCritDmgPerChain')) out.critDmg += f.per * chain;
  for (const f of fxOf(p, 'basicThenBlockCrit')) if ((s.tick - t.lastBasicTick) * p.tickSeconds <= f.window) { out.crit += f.crit; procT4(t, f.kind); }
  for (const f of fxOf(p, 'critChainBuff')) if (p.trait4!.conds.bond && (t.until.critChainBuff ?? -1) > s.tick) out.crit += f.crit;
  if (t.next.crossBlock) { out.mult *= 1 + t.next.crossBlock; t.next.crossBlock = 0; procT4(t, 'crossCrit'); }
  for (const f of fxOf(p, 'nthBlock')) if (n % f.every === 0) { out.mult *= 1 + f.bonus; procT4(t, f.kind); }
  for (const f of fxOf(p, 'blockRamp')) {
    if ((s.tick - t.lastBlockTick) * p.tickSeconds > f.decay) t.rampBlocks = 0;
    out.mult *= 1 + Math.min(f.max, f.per * t.rampBlocks);
  }
  for (const f of fxOf(p, 'alternate')) if (t.lastKind === 'basic') { out.mult *= 1 + f.bonus; procT4(t, f.kind); }
  for (const f of fxOf(p, 'hurtNextBlock')) if (p.trait4!.conds.bond && t.next.hurtBlock) { out.mult *= 1 + f.bonus; t.next.hurtBlock = 0; procT4(t, f.kind); }
  if (t.overloadBonus > 0) { out.flat += t.overloadBonus; t.overloadBonus = 0; procT4(t, 'overload'); }
  for (const f of fxOf(p, 'fullTrayBlock')) if (ctx?.full) { out.mult *= 1 + f.bonus; procT4(t, f.kind); }
  for (const f of fxOf(p, 'resonance')) if (chain < 3 && (t.until.resonance ?? -1) > s.tick && chainRatio > 1) { out.mult *= chainRatio; procT4(t, f.kind); void f; }
  for (const f of fxOf(p, 'blockAge')) out.mult *= 1 + Math.min(f.max, f.per * Math.floor(ctx?.ageSec ?? 0));
  for (const f of fxOf(p, 'hurtStackBasic')) void f;
  return out;
}

/** 블록 피해가 정해진 뒤. 돌려주는 값 = 따로 넣을 추가 피해 */
export function t4BlockPost(s: CombatState, chain: number, damage: number, crit: boolean): number {
  const t = s.t4; const p = s.params;
  if (!t) return 0;
  t.blockUses++; t.blocksConsumed += chain; t.attacks++; t.lastBlockTick = s.tick; t.lastKind = 'block';
  if (damage > 0) t.hits++;
  let extra = 0;
  if (chain >= 3) {
    for (const f of fxOf(p, 'chain3Buff')) if (p.trait4!.conds.condition) { t.until.chain3Buff = s.tick + ticks(p, f.secs); procT4(t, f.kind); }
    for (const f of fxOf(p, 'chain3NextBlocks')) { t.nextBlocksLeft = f.n; t.nextBlocksBonus = f.bonus; }
    for (const f of fxOf(p, 'chain3TrueBlock')) if (damage > 0) { t.until.chain3TrueBlock = s.tick + ticks(p, f.secs); }
    for (const f of fxOf(p, 'resonance')) { t.until.resonance = s.tick + ticks(p, f.secs); void f; }
  }
  for (const f of fxOf(p, 'trueExtra')) if ((f.block ?? 0) > 0 && (!f.cond || libOn(s))) extra += (t.procName = f.src ?? t.procName, damage * (f.block ?? 0) * defBias(s, 'special'));
  for (const f of fxOf(p, 'chain3TrueBlock')) if ((t.until.chain3TrueBlock ?? -1) >= s.tick) { extra += (t.procName = f.src ?? t.procName, damage * f.pct * defBias(s, 'special')); procT4(t, f.kind); }
  for (const f of fxOf(p, 'blockCritNextBlock')) if (crit) t.next.critBlock = f.bonus;
  for (const f of fxOf(p, 'crossCrit')) if (crit) t.next.crossBasic = f.bonus;
  for (const f of fxOf(p, 'critChainBuff')) if (crit && p.trait4!.conds.bond) { t.until.critChainBuff = s.tick + ticks(p, f.secs); procT4(t, f.kind); }
  for (const f of fxOf(p, 'blockRamp')) { t.rampBlocks = Math.min(Math.round(f.max / f.per), t.rampBlocks + 1); procT4(t, f.kind); }
  for (const f of fxOf(p, 'blockShield')) { t.shields.push({ left: s.player.maxHp * f.perChain * chain, until: s.tick + ticks(p, f.secs) }); procT4(t, f.kind); }
  for (const f of fxOf(p, 'blockThenBasic')) { t.until.blockThenBasic = s.tick + ticks(p, f.secs); void f; }
  for (const f of fxOf(p, 'blockNextBasics')) { t.nextBasicsLeft = f.n; t.nextBasicsBonus = f.bonus; }
  for (const f of fxOf(p, 'overload')) {
    t.overloadSum += damage; t.overloadCount += chain;
    if (t.overloadCount >= f.every) { t.overloadBonus = t.overloadSum * f.pct; t.overloadSum = 0; t.overloadCount = 0; }
  }
  extra += afterAnyHit(s, damage);
  return extra;
}

/** 특성 방어막 남은 양 (시간 지난 조각 빼고) */
function shieldLeft(s: CombatState): number {
  return (s.t4?.shields ?? []).reduce((a, x) => a + (x.until > s.tick ? x.left : 0), 0);
}

/** 방어막 시간 끝 (흙벽): 시간 지난 조각을 버린다 */
export function t4ShieldExpire(s: CombatState): void {
  const t = s.t4;
  if (!t || t.shields.length === 0) return;
  t.shields = t.shields.filter((x) => x.until > s.tick && x.left > 0);
}

/** 받는 피해 (방어막·체력 전): 반감·고요·큰 피해 막기·무효 */
export function t4Incoming(s: CombatState, amount: number): number {
  const t = s.t4; const p = s.params;
  if (!t || amount <= 0) return amount;
  if (t.nullifyReady) { t.nullifyReady = false; procT4(t, 'hurtAccumNullify'); return 0; }
  for (const f of fxOf(p, 'hurtHalve')) {
    const r = prdRoll(t.prdHalve, f.chance, () => nextFloat(t.rng));
    t.prdHalve = r.fails;
    if (r.hit) { amount *= 0.5; procT4(t, f.kind); }
  }
  for (const f of fxOf(p, 'calm')) amount *= 1 - f.per * Math.min(f.max, t.calm);
  for (const f of fxOf(p, 'capBigHit')) {
    const lim = s.player.maxHp * f.above;
    if (amount > lim) { amount = lim + (amount - lim) * (1 - f.cut); procT4(t, f.kind); }
  }
  return amount;
}

/** 특성 방어막이 막는다 (엔진 보호막 바로 앞 — 해방 게이지는 막힌 몫도 센다, 엔진 보호막과 같은 규칙). 돌려주는 값 = 남은 피해 */
export function t4AbsorbShield(s: CombatState, amount: number): number {
  const t = s.t4;
  if (!t || amount <= 0 || t.shields.length === 0) return amount;
  t.shields.sort((a, b) => a.until - b.until);
  for (const x of t.shields) { if (amount <= 0) break; if (x.until <= s.tick) continue; const a = Math.min(x.left, amount); x.left -= a; amount -= a; }
  return amount;
}

/** 적 공격이 닿음 (고요 세기 — 피해 0 이어도) */
export function t4EnemySwing(s: CombatState): void {
  const t = s.t4;
  if (!t) return;
  for (const f of fxOf(s.params, 'calm')) { t.calm = Math.min(f.max, t.calm + 1); procT4(t, f.kind); }
}

/** 받은 뒤 (실제 잃은 체력 lost, 막힌 몫 포함 받은 양 taken) */
export function t4Hurt(s: CombatState, taken: number): void {
  const t = s.t4; const p = s.params;
  if (!t || taken <= 0 || s.player.hp <= 0) return;
  for (const f of fxOf(p, 'hurtCritBuff')) { t.until.hurtCritBuff = s.tick + ticks(p, f.secs); procT4(t, f.kind); }
  for (const f of fxOf(p, 'hurtNextBasic')) { t.next.hurtBasic = f.bonus; void f; }
  for (const f of fxOf(p, 'hurtToBasic')) if (s.tick >= t.hurtReadyTick) {
    // 더하는 양 = 받은 피해 × ratio (절대값) — 다음 평타에서 그 평타 피해 × cap 까지
    t.hurtStore = taken * f.ratio;
    t.hurtReadyTick = s.tick + ticks(p, f.cd);
  }
  for (const f of fxOf(p, 'hurtNextBlock')) if (p.trait4!.conds.bond) { t.next.hurtBlock = f.bonus; void f; }
  for (const f of fxOf(p, 'hurtStackBasic')) { t.stacks.rage = Math.min(f.max, (t.stacks.rage ?? 0) + 1); t.until.hurtStackBasic = s.tick + ticks(p, f.secs); procT4(t, f.kind); }
  for (const f of fxOf(p, 'hurtAccumNullify')) {
    t.takenAcc += taken;
    if (!t.nullifyReady && t.takenAcc >= s.player.maxHp * f.at) { t.nullifyReady = true; t.takenAcc = 0; }
  }
  for (const f of fxOf(p, 'lowHpHeal')) if (p.trait4!.conds.full && !t.lowHealUsed && hpRatio(s) < f.below) { t.lowHealUsed = true; const before = s.player.hp; s.player.hp = Math.min(s.player.maxHp, s.player.hp + s.player.maxHp * f.heal); t.healed += s.player.hp - before; procT4(t, f.kind); }
}

/** 쓰러질 피해: 다시 일어남. true = 버팀 */
export function t4Revive(s: CombatState): boolean {
  const t = s.t4; const p = s.params;
  if (!t || t.reviveUsed) return false;
  const f = fxOf(p, 'revive')[0];
  if (!f) return false;
  t.reviveUsed = true;
  s.player.hp = s.player.maxHp * f.hp;
  t.healed += s.player.hp;
  t.until.revive = s.tick + ticks(p, f.secs);
  procT4(t, f.kind);
  return true;
}

/** 적 공격 간격 배율 (굳은 땅·수렁) */
export function t4FoeIntervalMult(s: CombatState): number {
  const t = s.t4; const p = s.params;
  if (!t) return 1;
  let m = 1;
  for (const f of fxOf(p, 'foeSlow')) m *= 1 + f.pct;
  for (const f of fxOf(p, 'foeSlowStack')) m *= 1 + f.per * t.foeSlow;
  return m;
}

/** 적 공격력 배율 (쇠약) */
export function t4FoeDamageMult(s: CombatState): number {
  return s.t4 ? 1 - s.t4.weaken : 1;
}

/** 내 평타 간격: plain = 상한 전 간격. 돌려주는 값 = { mult, cut, cap } — cap 이면 상한 간격 그대로 */
export function t4Interval(s: CombatState): { mult: number; cut: number; cap: boolean } {
  const t = s.t4; const p = s.params;
  const out = { mult: 1, cut: 0, cap: false };
  if (!t) return out;
  for (const f of fxOf(p, 'intervalPct')) out.mult *= 1 - f.pct;
  for (const f of fxOf(p, 'intervalCut')) if (!f.cond || libOn(s)) out.cut += f.secs;
  if ((t.until.nthBasicHaste ?? -1) > s.tick) out.cap = true;
  return out;
}

/** 블록 생성 간격 배율 (기습: 다음 n개 느림) — 타이머를 새로 잡을 때 한 번 */
export function t4SpawnMult(s: CombatState): number {
  const t = s.t4;
  if (!t || t.slowSpawnsLeft <= 0) return 1;
  t.slowSpawnsLeft--;
  return 1 + (fxOf(s.params, 'startBlocks')[0]?.slow ?? 0);
}

/** 펫 공격이 맞음 (추격 신호) */
export function t4PetHit(s: CombatState): void {
  const t = s.t4;
  if (!t) return;
  for (const f of fxOf(s.params, 'petSignal')) { t.next.petSignal = f.bonus; procT4(t, f.kind); }
}

/** 적 체력이 바뀐 뒤 (몰아붙이기 관문) */
export function t4AfterFoeHp(s: CombatState): void {
  const t = s.t4;
  if (!t) return;
  for (const f of fxOf(s.params, 'hpGateStun')) {
    while (t.gatesPassed < f.gates.length && s.enemy.hp <= s.enemy.maxHp * f.gates[t.gatesPassed]!) {
      t.gatesPassed++;
      t.stunUntil = s.tick + ticks(s.params, f.secs);
      procT4(t, f.kind);
    }
  }
}

/** 몰아붙이기 경직 중인가 (적 타이머 멈춤) */
export function t4FoeStunned(s: CombatState): boolean {
  return !!s.t4 && s.t4.stunUntil > s.tick;
}

/** 이번 치명 피해 + (playerCrit 에서 읽음) */
export function t4CritDmgNow(s: CombatState): number {
  return s.t4?.critDmgNow ?? 0;
}

/** 급소: 치명 평타 피해가 내 치명 확률 1%p당 per% 더 — 확률은 부르는 쪽이 준다 */
export function t4CritPerChance(s: CombatState, chance: number): number {
  let add = 0;
  for (const f of fxOf(s.params, 'critDmgPerCrit')) add += (f.per / 100) * chance * 100;
  return add;
}

/** 연타(3단계 뇌 바꿀 안): 연격 확률 */
export function t4DoubleHit(s: CombatState): number {
  return fxOf(s.params, 'doubleHit').reduce((a, f) => a + f.chance, 0);
}

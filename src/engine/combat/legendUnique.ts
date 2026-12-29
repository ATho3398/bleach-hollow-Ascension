// 고유 효과 장치 (GDD 9-1 전설 고유 효과 · 11-3 칭호 효과): 장비·칭호가 준 효과 목록(data/uniqueFx)을 전투 수치 하나(params.unique)로 모으고,
// 전투 엔진(combat.ts)이 시점마다 아래 함수를 부른다. 장비 id·칭호 id·종족 id 분기 없음 — params.unique 가 없으면 상태·난수·결과가 예전과 같다.
// 능력치(stat·statAll)는 여기 오지 않는다 — 장비 % 줄과 같은 합(engine/gear GearCarry.pct)에 더한다. 엔진 안쪽 동작이 필요한 것(고유 블록 생성)은 부르는 쪽이 함수로 넘긴다.
import type { FxContext, UniqueFx } from '../../data/uniqueFx';
import { raceOf } from '../../data/enemies/races';
import { createRng, nextFloat, type Rng } from '../rng';
import type { CombatParams, CombatState, PendingHit } from './combat';

/** 전투에 실린 고유 효과 합 (비율은 0~1) */
export interface UniqueParams {
  /** 내 종족 id — 적 종족표가 내 종족에 따라 다른 적(번호 보유자)용 */
  factionId: string;
  /** 전투 시작 때 리스크 게이지 */
  risk: number;
  dealt: number;
  lowHp: number;
  heavyTaken: number;
  raceTaken: Record<string, number>;
  raceDealt: Record<string, number>;
  raceExtra: Record<string, number>;
  riskGain: number;
  riskLow: { at: number; dealt: number } | null;
  chainNext: { chain: number; dealt: number } | null;
  evadePower: { pct: number; seconds: number } | null;
  dodge: number;
  attackSpeed: number;
  critSpawnSeconds: number | null;
  hurt: { per: number; max: number } | null;
  ownShare: number;
  repeat: number;
  survive: { seconds: number; off: readonly FxContext[] } | null;
  matchup: { weak: number; strong: number } | null;
  releaseSeconds: number;
  voidMult: number;
}

/** 전투 중 상태 (params.unique 가 있을 때만 생긴다) */
export interface UniqueState {
  rng: Rng;
  /** 다음 블록 강화 대기: 체인 뒤 (한 번 몫) */
  chainOn: boolean;
  /** 회피 뒤 힘 증가가 끝나는 틱 */
  powerUntil: number;
  /** 지금 쓰는 블록에 걸린 다음 블록 강화 */
  now: number;
  seenEvades: number;
  seenCrits: number;
  /** 다음 고유 블록 생성이 되는 틱 */
  spawnReady: number;
  hurt: number;
  survived: boolean;
  invulnUntil: number;
  /** 발동 횟수 (측정·결과용) */
  procs: Record<'spawn' | 'repeat' | 'survive' | 'next', number>;
}

const UNIQUE_SEED_SALT = 0x3c6ef372;
/** 다시 나가는 블록이 닿는 때 = 원래 블록 뒤 이 초 (숫자 두 개가 겹치지 않게) */
const REPEAT_DELAY_SECONDS = 0.2;

const add = (m: Record<string, number>, k: string, v: number): void => { m[k] = (m[k] ?? 0) + v; };

/** 효과 목록 → 전투 수치 합. 능력치 효과만 있거나 비었으면 null. 같은 종류끼리는 더하고, 배율·창은 큰 쪽 */
export function compileUnique(list: readonly UniqueFx[], ctx: { factionId: string; risk: number }): UniqueParams | null {
  const fx = list.filter((f) => f.kind !== 'stat' && f.kind !== 'statAll');
  if (fx.length === 0) return null;
  const u: UniqueParams = {
    factionId: ctx.factionId, risk: ctx.risk, dealt: 0, lowHp: 0, heavyTaken: 0, raceTaken: {}, raceDealt: {}, raceExtra: {}, riskGain: 0, riskLow: null, chainNext: null,
    evadePower: null, dodge: 0, attackSpeed: 0, critSpawnSeconds: null, hurt: null, ownShare: 0, repeat: 0, survive: null, matchup: null, releaseSeconds: 0, voidMult: 1,
  };
  for (const f of fx) {
    switch (f.kind) {
      case 'dealt': u.dealt += f.pct / 100; break;
      case 'lowHp': u.lowHp += f.pct / 100; break;
      case 'heavyTaken': u.heavyTaken += f.pct / 100; break;
      case 'raceTaken': add(u.raceTaken, f.race, f.pct / 100); break;
      case 'raceDealt': add(u.raceDealt, f.race, f.pct / 100); break;
      case 'raceExtra': add(u.raceExtra, f.race, f.pct / 100); break;
      case 'riskGain': u.riskGain += f.pct / 100; break;
      case 'riskLow': u.riskLow = { at: Math.max(u.riskLow?.at ?? 0, f.at), dealt: (u.riskLow?.dealt ?? 0) + f.pct / 100 }; break;
      case 'chainNext': u.chainNext = { chain: Math.min(u.chainNext?.chain ?? f.chain, f.chain), dealt: (u.chainNext?.dealt ?? 0) + f.pct / 100 }; break;
      case 'evadePower': u.evadePower = { pct: (u.evadePower?.pct ?? 0) + f.pct / 100, seconds: Math.max(u.evadePower?.seconds ?? 0, f.seconds) }; break;
      case 'dodge': u.dodge += f.pct / 100; break;
      case 'attackSpeed': u.attackSpeed += f.pct / 100; break;
      case 'critSpawn': u.critSpawnSeconds = Math.min(u.critSpawnSeconds ?? f.seconds, f.seconds); break;
      case 'hurtRamp': u.hurt = { per: (u.hurt?.per ?? 0) + f.pct / 100, max: Math.max(u.hurt?.max ?? 0, f.max) }; break;
      case 'ownShare': u.ownShare = Math.min(1, u.ownShare + f.pct / 100); break;
      case 'blockRepeat': u.repeat += f.pct / 100; break;
      case 'survive': if (!u.survive || f.seconds > u.survive.seconds) u.survive = { seconds: f.seconds, off: f.off }; break;
      case 'matchup': u.matchup = { weak: Math.max(u.matchup?.weak ?? 0, f.weak), strong: Math.max(u.matchup?.strong ?? 0, f.strong) }; break;
      case 'releaseSeconds': u.releaseSeconds += f.seconds; break;
      case 'voidMult': u.voidMult *= f.mult; break;
    }
  }
  return u;
}

/** 전투 파라미터에 싣는다 (장비 적용 뒤, 엔진 바깥 칸으로 되는 것 = 회피·공격속도는 여기서 바로) */
export function applyUniqueToParams(params: Partial<CombatParams>, u: UniqueParams | null | undefined): void {
  if (!u) return;
  params.unique = { ...u };
  if (u.dodge > 0) params.evadeChance = (params.evadeChance ?? 0) + u.dodge; // 장비 회피 합 상한과 별도
  if (u.attackSpeed > 0) params.attackSpeedMultiplier = (params.attackSpeedMultiplier ?? 1) * (1 + u.attackSpeed);
}

/** 이 전투에서 꺼지는 효과를 뺀다 (도전의 탑·번호 쟁탈전) */
export function uniqueContext(params: Partial<CombatParams>, where: FxContext): void {
  const u = params.unique;
  if (u?.survive?.off.includes(where)) params.unique = { ...u, survive: null };
}

/** 리스크 게이지 오르는 양 배율 (효과 없으면 1) */
export const uniqueRiskMult = (u: Pick<UniqueParams, 'riskGain'> | null | undefined): number => (u ? Math.max(0, 1 - u.riskGain) : 1);

export function newUniqueState(p: Pick<CombatParams, 'unique'>, seed: number): UniqueState | null {
  if (!p.unique) return null;
  return {
    rng: createRng((seed ^ UNIQUE_SEED_SALT) >>> 0), chainOn: false, powerUntil: -1, now: 0, seenEvades: 0, seenCrits: 0, spawnReady: 0, hurt: 0, survived: false, invulnUntil: -1,
    procs: { spawn: 0, repeat: 0, survive: 0, next: 0 },
  };
}

const foeRace = (s: CombatState, u: UniqueParams): string => raceOf(s.enemy.def, u.factionId);

/** 지금 리스크 게이지: 게이지를 쓰는 초월자면 그 게이지, 아니면 시작 값 + 이 전투에서 오른 몫 */
function riskNow(s: CombatState, u: UniqueParams): number {
  return s.kit && (s.params.kit?.riskRelease || s.params.kit?.riskDrain) ? s.kit.risk : u.risk + s.riskGained;
}

/** 체력이 낮아서 오른 피해 비율 */
export function uniqueLowHpNow(s: CombatState): number {
  const u = s.params.unique;
  return u ? u.lowHp * Math.min(1, Math.max(0, 1 - s.player.hp / Math.max(1e-6, s.player.maxHp))) : 0;
}
/** 맞아서 오른 피해 비율 */
export const uniqueHurtNow = (s: CombatState): number => (s.ufx && s.params.unique?.hurt ? s.ufx.hurt * s.params.unique.hurt.per : 0);
/** 리스크가 낮아서 오른 피해 비율 */
export function uniqueRiskLowNow(s: CombatState): number {
  const u = s.params.unique;
  return u?.riskLow && riskNow(s, u) <= u.riskLow.at ? u.riskLow.dealt : 0;
}

/** 내가 주는 피해 배율: 증가분을 모두 더해 한 번 곱한다. 다음 블록 강화는 블록일 때만 */
export function uniqueDealtMult(s: CombatState, block: boolean): number {
  const u = s.params.unique;
  if (!u) return 1;
  return 1 + u.dealt + (u.raceDealt[foeRace(s, u)] ?? 0) + uniqueLowHpNow(s) + uniqueHurtNow(s) + uniqueRiskLowNow(s) + (block ? s.ufx?.now ?? 0 : 0);
}

/** 내 일반 공격·블록의 추가 데미지 비율 (7-3: 따로 한 번 더 들어가는 피해) */
export function uniqueExtraRate(s: CombatState, h: Pick<PendingHit, 'basic' | 'event'>): number {
  const u = s.params.unique;
  if (!u || !((h.basic && h.event.kind === 'player-attack') || h.event.kind === 'block')) return 0;
  return u.raceExtra[foeRace(s, u)] ?? 0;
}

/** 받는 피해 배율: 그 종족에게 받는 피해 − */
export function uniqueTakenMult(s: CombatState): number {
  const u = s.params.unique;
  return u ? Math.max(0, 1 - (u.raceTaken[foeRace(s, u)] ?? 0)) : 1;
}
/** 적 강공격 피해 배율 */
export const uniqueHeavyMult = (s: CombatState): number => Math.max(0, 1 - (s.params.unique?.heavyTaken ?? 0));

/** 내가 주는 피해의 상성 배율 (적이 나에게 주는 피해는 그대로) */
export function uniqueMatchup(p: Pick<CombatParams, 'strongMultiplier' | 'weakMultiplier' | 'unique'>): Pick<CombatParams, 'strongMultiplier' | 'weakMultiplier'> {
  const m = p.unique?.matchup;
  return m ? { strongMultiplier: Math.max(p.strongMultiplier, m.strong), weakMultiplier: Math.max(p.weakMultiplier, m.weak) } : p;
}

/** 고유 블록이 아닌 블록의 몫을 줄여 고유 블록에 준다 (폭주 블록 몫 그대로). 고유 블록이 표에 없으면 그대로 */
export function uniqueSpawnEntries<T extends { kind: string; chance: number }>(p: Pick<CombatParams, 'unique'>, entries: T[], isOwn: (e: T) => boolean): T[] {
  const cut = p.unique?.ownShare ?? 0;
  if (cut <= 0) return entries;
  const sum = (own: boolean) => entries.reduce((a, e) => a + (e.kind === 'skill' && isOwn(e) === own ? e.chance : 0), 0);
  const mine = sum(true);
  const moved = sum(false) * cut;
  if (mine <= 0 || moved <= 0) return entries;
  return entries.map((e) => (e.kind !== 'skill' ? e : { ...e, chance: isOwn(e) ? e.chance * (mine + moved) / mine : e.chance * (1 - cut) }));
}

/** 지금 무적인가 */
export const uniqueInvulnerable = (s: CombatState): boolean => !!s.ufx && s.tick < s.ufx.invulnUntil;

/** 쓰러질 공격을 버틴다 (전투당 한 번): 체력 1 로 남고 잠깐 무적. 버텼으면 true */
export function uniqueSurvive(s: CombatState): boolean {
  const v = s.params.unique?.survive;
  if (!v || !s.ufx || s.ufx.survived || s.script) return false;
  s.ufx.survived = true;
  s.ufx.invulnUntil = s.tick + Math.max(1, Math.round(v.seconds / s.params.tickSeconds));
  s.ufx.procs.survive++;
  s.player.hp = 1;
  s.events.push({ kind: 'evo-proc', text: '버팀', damage: 0 });
  return true;
}

/** 적 공격에 맞았다 (지속 피해 제외) */
export function uniqueOnHurt(s: CombatState): void {
  const h = s.params.unique?.hurt;
  if (h && s.ufx) s.ufx.hurt = Math.min(h.max, s.ufx.hurt + 1);
}

/** 회피가 늘었으면 힘 증가를 지금부터 새로 켠다 (안 겹침) */
function noteEvades(s: CombatState, f: UniqueState): void {
  const n = s.evades ?? 0;
  const ep = s.params.unique?.evadePower;
  if (ep && n > f.seenEvades) f.powerUntil = s.tick + Math.max(1, Math.round(ep.seconds / s.params.tickSeconds));
  f.seenEvades = n;
}

/** 회피 뒤 지금 오른 힘 비율 (꺼져 있으면 0). 능력치를 바꾸지 않고 공격 계산(damage.ts attackerStatsOf)이 읽는다 — 해방·펫 버프와 순서가 섞여도 안 꼬인다 */
export function uniquePowerNow(s: CombatState): number {
  const ep = s.params.unique?.evadePower;
  return ep && s.ufx && s.tick < s.ufx.powerUntil ? ep.pct : 0;
}

/** 다음 블록에 걸려 있는 강화 비율 (상태 표시용) */
export function uniqueNextNow(s: CombatState): number {
  const u = s.params.unique;
  const f = s.ufx;
  return u && f?.chainOn ? u.chainNext?.dealt ?? 0 : 0;
}

/** 블록 쓰기 직전: 걸린 강화를 이 블록에 싣는다 */
export function uniqueBlockStart(s: CombatState): void {
  if (!s.ufx) return;
  noteEvades(s, s.ufx);
  s.ufx.now = uniqueNextNow(s);
}

type BlockHit = Extract<PendingHit['event'], { kind: 'block' }>;

/** 블록을 쓴 뒤 (from = 쓰기 전 사건 수): 강화 소모 → 체인이면 다음 강화 → 다시 나감. 다시 나가는 몫은 피해만 예약해 넣으므로 또 발동하지 않는다 */
export function uniqueBlockEnd(s: CombatState, from: number): void {
  const u = s.params.unique;
  const f = s.ufx;
  if (!u || !f) return;
  const used = f.now;
  f.now = 0;
  let hit: BlockHit | null = null;
  for (const e of s.events.slice(from)) {
    const h = e.kind === 'swing' ? e.hit : e;
    if (h.kind === 'block' && h.role !== 'guard') hit = h;
  }
  if (!hit) return;
  if (hit.damage > 0 && used > 0) {
    f.chainOn = false;
    f.procs.next++;
  }
  if (u.chainNext && hit.block === 'skill' && hit.chain >= u.chainNext.chain) f.chainOn = true;
  if (u.repeat <= 0 || hit.damage <= 0 || s.script || nextFloat(f.rng) >= u.repeat) return;
  if (s.status !== 'playing') return;
  f.procs.repeat++;
  s.events.push({ kind: 'evo-proc', text: '한 번 더', damage: 0 });
  const src = [...(s.pendingHits ?? [])].reverse().find((h) => h.event === hit);
  const gap = Math.max(1, Math.round(REPEAT_DELAY_SECONDS / s.params.tickSeconds));
  const { echo: _echo, ...copy } = src ?? {
    atTick: s.tick, target: 'enemy' as const, amount: hit.damage, event: hit, ...(hit.element && hit.block !== 'void' ? { elements: [hit.element] } : {}),
    finisher: { kind: hit.block === 'skill' ? 'skill' as const : hit.block, traitId: hit.traitId, element: hit.element, ...(hit.block === 'skill' ? { family: hit.family, weak: hit.weak, matchup: hit.matchup } : {}) },
  } as PendingHit;
  (s.pendingHits ??= []).push({ ...copy, event: { ...hit }, atTick: Math.max(copy.atTick, s.tick) + gap });
}

/** 틱마다: 회피 확인 · 치명타가 터졌으면 고유 블록 하나 (쉬는 시간마다 한 번). spawnOwn = 엔진이 고유 블록을 놓는 함수(놓았으면 true) */
export function uniqueTick(s: CombatState, spawnOwn: () => boolean): void {
  const f = s.ufx;
  if (!f) return;
  noteEvades(s, f);
  const crits = s.crits ?? 0;
  const crit = crits > f.seenCrits;
  f.seenCrits = crits;
  const cd = s.params.unique?.critSpawnSeconds;
  if (!cd || !crit || s.script || s.tick < f.spawnReady || !spawnOwn()) return;
  f.spawnReady = s.tick + Math.max(1, Math.round(cd / s.params.tickSeconds));
  f.procs.spawn++;
  s.events.push({ kind: 'evo-proc', text: '고유 블록', damage: 0 });
}

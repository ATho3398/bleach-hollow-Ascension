// 고유 효과 장치 (GDD 9-1 전설 고유 효과 · 11-3 칭호 효과): 장비·칭호가 준 효과 목록(data/uniqueFx)을 전투 수치 하나(params.unique)로 모으고,
// 전투 엔진(combat.ts)이 시점마다 아래 함수를 부른다. 장비 id·칭호 id·종족 id 분기 없음 — params.unique 가 없으면 상태·난수·결과가 예전과 같다.
// 능력치(stat·statAll)는 여기 오지 않는다 — 장비 % 줄과 같은 합(engine/gear GearCarry.pct)에 더한다. 엔진 안쪽 동작이 필요한 것(고유 블록 생성)은 부르는 쪽이 함수로 넘긴다.
import { isCarryFx, isTripFx, type FxContext, type UniqueFx } from '../../data/uniqueFx';
import { raceOf } from '../../data/enemies/races';
import { createRng, nextFloat, type Rng } from '../rng';
import type { CombatParams, CombatState, PendingHit } from './combat';
import type { Block } from './tray';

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
  // ── 각인석 (GDD 9-1, C.995) ──
  startBlock: number;
  hitHeal: { chance: number; heal: number } | null;
  hurtBlock: number;
  chainShield: { chain: number; pct: number; seconds: number } | null;
  critNext: number;
  lowTaken: { at: number; pct: number } | null;
  alternate: number;
  voidGauge: number;
  releaseHeal: number;
  opener: { pct: number; seconds: number } | null;
  // ── 패치 툴 옵션 (C.1003) ──
  /** n초마다 회복 (저마다 따로 돈다) */
  tickHeal: readonly { seconds: number; heal: number }[];
  winHeal: number;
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
  procs: Record<'spawn' | 'repeat' | 'survive' | 'next' | 'startBlock' | 'hitHeal' | 'hurtBlock' | 'chainShield' | 'alternate' | 'releaseHeal' | 'tickHeal' | 'winHeal', number>;
  /** 다음 블록 강화 대기: 치명타 뒤 (한 번 몫) */
  critOn: boolean;
  /** 직전에 쓴 블록 (종류 + 계열 — 폭주 블록은 안 센다) · 지금 쓰는 블록 */
  lastBlock: string | null;
  nowBlock: string | null;
  /** 피격으로 생길 블록 수 (다음 틱에 놓는다) */
  hurtBlocks: number;
  /** 3체인 보호막: 남은 양 · 끝나는 틱 */
  shield: { left: number; until: number };
  seenReleases: number;
}

const UNIQUE_SEED_SALT = 0x3c6ef372;
/** 다시 나가는 블록이 닿는 때 = 원래 블록 뒤 이 초 (숫자 두 개가 겹치지 않게) */
const REPEAT_DELAY_SECONDS = 0.2;

const add = (m: Record<string, number>, k: string, v: number): void => { m[k] = (m[k] ?? 0) + v; };

/** 효과 목록 → 전투 수치 합. 능력치 효과만 있거나 비었으면 null. 같은 종류끼리는 더하고, 배율·창은 큰 쪽 */
export function compileUnique(list: readonly UniqueFx[], ctx: { factionId: string; risk: number }): UniqueParams | null {
  const fx = list.filter((f) => !isCarryFx(f) && !isTripFx(f));
  if (fx.length === 0) return null;
  const u: UniqueParams = {
    factionId: ctx.factionId, risk: ctx.risk, dealt: 0, lowHp: 0, heavyTaken: 0, raceTaken: {}, raceDealt: {}, raceExtra: {}, riskGain: 0, riskLow: null, chainNext: null,
    evadePower: null, dodge: 0, attackSpeed: 0, critSpawnSeconds: null, hurt: null, ownShare: 0, repeat: 0, survive: null, matchup: null, releaseSeconds: 0, voidMult: 1,
    startBlock: 0, hitHeal: null, hurtBlock: 0, chainShield: null, critNext: 0, lowTaken: null, alternate: 0, voidGauge: 0, releaseHeal: 0, opener: null, tickHeal: [], winHeal: 0,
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
      case 'startBlock': u.startBlock += f.pct / 100; break;
      case 'hitHeal': u.hitHeal = { chance: Math.min(1, (u.hitHeal?.chance ?? 0) + f.pct / 100), heal: Math.max(u.hitHeal?.heal ?? 0, f.heal / 100) }; break;
      case 'hurtBlock': u.hurtBlock = Math.min(1, u.hurtBlock + f.pct / 100); break;
      case 'chainShield': u.chainShield = { chain: Math.min(u.chainShield?.chain ?? f.chain, f.chain), pct: (u.chainShield?.pct ?? 0) + f.pct / 100, seconds: Math.max(u.chainShield?.seconds ?? 0, f.seconds) }; break;
      case 'critNext': u.critNext += f.pct / 100; break;
      case 'lowTaken': u.lowTaken = { at: Math.max(u.lowTaken?.at ?? 0, f.at / 100), pct: (u.lowTaken?.pct ?? 0) + f.pct / 100 }; break;
      case 'alternate': u.alternate += f.pct / 100; break;
      case 'voidGauge': u.voidGauge += f.amount; break;
      case 'releaseHeal': u.releaseHeal += f.pct / 100; break;
      case 'opener': u.opener = { pct: (u.opener?.pct ?? 0) + f.pct / 100, seconds: Math.max(u.opener?.seconds ?? 0, f.seconds) }; break;
      case 'tickHeal': u.tickHeal = [...u.tickHeal, { seconds: f.seconds, heal: f.heal / 100 }]; break;
      case 'winHeal': u.winHeal += f.pct / 100; break;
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
    procs: { spawn: 0, repeat: 0, survive: 0, next: 0, startBlock: 0, hitHeal: 0, hurtBlock: 0, chainShield: 0, alternate: 0, releaseHeal: 0, tickHeal: 0, winHeal: 0 },
    critOn: false, lastBlock: null, nowBlock: null, hurtBlocks: 0, shield: { left: 0, until: -1 }, seenReleases: 0,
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
  return 1 + u.dealt + (u.raceDealt[foeRace(s, u)] ?? 0) + uniqueLowHpNow(s) + uniqueHurtNow(s) + uniqueRiskLowNow(s) + uniqueOpenerNow(s) + (block ? s.ufx?.now ?? 0 : 0);
}

/** 내 일반 공격·블록의 추가 데미지 비율 (7-3: 따로 한 번 더 들어가는 피해) */
export function uniqueExtraRate(s: CombatState, h: Pick<PendingHit, 'basic' | 'event'>): number {
  const u = s.params.unique;
  if (!u || !((h.basic && h.event.kind === 'player-attack') || h.event.kind === 'block')) return 0;
  return u.raceExtra[foeRace(s, u)] ?? 0;
}

/** 전투 초반이라 오른 피해 비율 */
export function uniqueOpenerNow(s: CombatState): number {
  const o = s.params.unique?.opener;
  return o && s.tick * s.params.tickSeconds < o.seconds ? o.pct : 0;
}
/** 체력이 낮아서 줄어든 받는 피해 비율 */
export function uniqueLowTakenNow(s: CombatState): number {
  const l = s.params.unique?.lowTaken;
  return l && s.player.hp <= s.player.maxHp * l.at ? l.pct : 0;
}

/** 받는 피해 배율: 그 종족에게 받는 피해 − · 낮은 체력일 때 − */
export function uniqueTakenMult(s: CombatState): number {
  const u = s.params.unique;
  return u ? Math.max(0, 1 - (u.raceTaken[foeRace(s, u)] ?? 0) - uniqueLowTakenNow(s)) : 1;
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
  const p = s.params.unique?.hurtBlock ?? 0;
  if (p > 0 && s.ufx && !s.script && nextFloat(s.ufx.rng) < p) s.ufx.hurtBlocks++; // 블록은 다음 틱에 놓는다 (uniqueTick)
}

const heal = (s: CombatState, fraction: number): number => {
  const add = Math.min(s.player.maxHp - s.player.hp, s.player.maxHp * fraction);
  if (add <= 0 || s.player.hp <= 0) return 0;
  s.player.hp += add;
  return add;
};

/** 내 일반 공격·블록이 닿았다: 확률로 체력 회복 */
export function uniqueOnHit(s: CombatState, h: Pick<PendingHit, 'basic' | 'event' | 'amount'>): void {
  const v = s.params.unique?.hitHeal;
  if (!v || !s.ufx || s.script || s.status !== 'playing' || h.amount <= 0 || !((h.basic && h.event.kind === 'player-attack') || h.event.kind === 'block')) return;
  if (nextFloat(s.ufx.rng) < v.chance && heal(s, v.heal) > 0) s.ufx.procs.hitHeal++;
}

/** 3체인 보호막이 먼저 막는다. 남은 피해를 돌려준다 */
export function uniqueAbsorb(s: CombatState, amount: number): number {
  const x = s.ufx?.shield;
  if (!x || amount <= 0 || x.left <= 0 || s.tick >= x.until) return amount;
  const a = Math.min(x.left, amount);
  x.left -= a;
  return amount - a;
}
/** 지금 3체인 보호막 양 (상태 표시용) */
export const uniqueShieldNow = (s: CombatState): number => (s.ufx && s.tick < s.ufx.shield.until ? s.ufx.shield.left : 0);

/** 폭주 블록을 쓸 때 더 차는 해방 게이지 */
export const uniqueVoidGauge = (s: CombatState): number => s.params.unique?.voidGauge ?? 0;

/** 전투 시작 (시작 블록을 준 뒤): 확률로 블록 더. grant = 엔진이 블록 n개를 놓는 함수(놓은 수) */
export function uniqueStart(s: CombatState, grant: (n: number) => number): void {
  const p = s.params.unique?.startBlock ?? 0;
  if (p <= 0 || !s.ufx || s.script) return;
  const n = Math.floor(p + 1e-9) + (nextFloat(s.ufx.rng) < p - Math.floor(p + 1e-9) ? 1 : 0);
  if (n > 0) s.ufx.procs.startBlock += grant(n);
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
  return u && f ? (f.chainOn ? u.chainNext?.dealt ?? 0 : 0) + (f.critOn ? u.critNext : 0) : 0;
}

/** 블록 쓰기 직전: 걸린 강화를 이 블록에 싣는다 */
export function uniqueBlockStart(s: CombatState, b?: Pick<Block, 'kind' | 'traitId' | 'family'>): void {
  const f = s.ufx;
  if (!f) return;
  noteEvades(s, f);
  f.now = uniqueNextNow(s);
  f.nowBlock = b && b.kind !== 'void' ? `${b.kind}|${b.traitId ?? ''}|${b.family ?? ''}` : null;
  const alt = s.params.unique?.alternate ?? 0;
  if (alt > 0 && f.nowBlock && f.lastBlock && f.nowBlock !== f.lastBlock) {
    f.now += alt;
    f.procs.alternate++;
  }
}

type BlockHit = Extract<PendingHit['event'], { kind: 'block' }>;

/** 블록을 쓴 뒤 (from = 쓰기 전 사건 수): 강화 소모 → 체인이면 다음 강화 → 다시 나감. 다시 나가는 몫은 피해만 예약해 넣으므로 또 발동하지 않는다 */
export function uniqueBlockEnd(s: CombatState, from: number): void {
  const u = s.params.unique;
  const f = s.ufx;
  if (!u || !f) return;
  const used = uniqueNextNow(s);
  f.now = 0;
  if (f.nowBlock) f.lastBlock = f.nowBlock;
  let hit: BlockHit | null = null;
  for (const e of s.events.slice(from)) {
    const h = e.kind === 'swing' ? e.hit : e;
    if (h.kind === 'block' && h.role !== 'guard') hit = h;
  }
  if (!hit) return;
  if (hit.damage > 0 && used > 0) {
    f.chainOn = false;
    f.critOn = false;
    f.procs.next++;
  }
  if (u.chainNext && hit.block === 'skill' && hit.chain >= u.chainNext.chain) f.chainOn = true;
  const cs = u.chainShield;
  if (cs && hit.block === 'skill' && hit.chain >= cs.chain && !s.script) {
    f.shield = { left: s.player.maxHp * cs.pct, until: s.tick + Math.max(1, Math.round(cs.seconds / s.params.tickSeconds)) }; // 새로 갱신 — 안 쌓임
    f.procs.chainShield++;
  }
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

/** 이겼다: 체력 회복 (이긴 뒤 남은 체력이 다음 전투로 이어진다) */
export function uniqueOnWin(s: CombatState): void {
  if (s.ufx && !s.script && heal(s, s.params.unique?.winHeal ?? 0) > 0) s.ufx.procs.winHeal++;
}

/** 틱마다: 회피 확인 · 해방 회복 · 시간마다 회복 · 피격 블록 · 치명타가 터졌으면 고유 블록 하나 (쉬는 시간마다 한 번).
 *  spawnOwn = 엔진이 고유 블록을 놓는 함수(놓았으면 true) · grant = 평소 출현표에서 블록 n개를 놓는 함수(놓은 수) */
export function uniqueTick(s: CombatState, spawnOwn: () => boolean, grant: (n: number) => number = () => 0): void {
  const f = s.ufx;
  if (!f) return;
  noteEvades(s, f);
  const crits = s.crits ?? 0;
  const crit = crits > f.seenCrits;
  f.seenCrits = crits;
  if (crit && (s.params.unique?.critNext ?? 0) > 0) f.critOn = true;
  const releases = s.liberation.uses;
  if (releases > f.seenReleases && !s.script && heal(s, s.params.unique?.releaseHeal ?? 0) > 0) f.procs.releaseHeal++;
  f.seenReleases = releases;
  if (!s.script) for (const h of s.params.unique?.tickHeal ?? []) {
    if (s.tick > 0 && s.tick % Math.max(1, Math.round(h.seconds / s.params.tickSeconds)) === 0 && heal(s, h.heal) > 0) f.procs.tickHeal++;
  }
  if (f.hurtBlocks > 0) {
    f.procs.hurtBlock += grant(f.hurtBlocks);
    f.hurtBlocks = 0;
  }
  const cd = s.params.unique?.critSpawnSeconds;
  if (!cd || !crit || s.script || s.tick < f.spawnReady || !spawnOwn()) return;
  f.spawnReady = s.tick + Math.max(1, Math.round(cd / s.params.tickSeconds));
  f.procs.spawn++;
  s.events.push({ kind: 'evo-proc', text: '고유 블록', damage: 0 });
}

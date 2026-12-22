// 진화체 고유 능력 장치 (GDD 8-7 1차 구현, C.499 — docs/drafts/evo-impl-1119.md): 4단계 진화체의 고유 능력·특수 블록·해방(레스렉시온/만해) 변형을
// 규칙(언제 + 거르기 + 효과)과 늘 붙는 효과(passive)로 돌린다. 데이터 = src/data/evolution/uniques.json(진화체 id × 종족), 수치 = balance provisional.evoUniques.
// 엔진은 진화체·종족 id 를 모른다 — params.evo 에 실린 규칙만 본다(코드 분기 없음). 전투 엔진(combat.ts)이 시점마다 아래 훅을 부르고,
// 피해·블록 생성처럼 엔진 안쪽이 필요한 일은 combat.ts 가 등록한 EvoApi 로 한다(순환 import 없이).
// 스택·게이지는 '맞으면/멈추면 초기화' 같은 끊김 조건이 없다(GDD 8-7 ②) — 시간 스택은 스택마다 제 시간만, 'every' 시계는 조건이 거짓이면 멈췄다가 이어 간다.
import type { EvoAbilityDef, EvoAction, EvoNeed, EvoNum, EvoPassive, EvoRule, EvoSource, EvoSpecialDef, EvoStat, EvoTrigger } from '../../data/evolution/uniques';
import type { PerFaction } from '../../data/schema';
import type { CombatParams, CombatState } from './combat';
import { chainGroupsOf, type Block, type ChainLink } from './tray';
import { BALANCE } from '../../config/balance';
import { POISON_DOT_ELEMENT } from '../../data/elements';
import { t4ExecLineAdd } from './trait4';

/** 전투에 싣는 고유 능력 (applyEvolutionToParams 가 채운다). nums = 평소 수치, relNums = 레스렉시온/만해 중 수치 */
export interface EvoParams {
  /** 진화체 id (기록·화면용 — 엔진은 분기하지 않는다) */
  formId: string;
  ability: EvoAbilityDef;
  nums: Record<string, number>;
  relNums: Record<string, number>;
  /** 원정 동안 이어 가는 스택(carry)의 이번 전투 시작 값 */
  carry?: Record<string, number>;
  /** 출처 effort (C.524 모양 손잡이): 그 몸 타입의 주 노력치 투자율 0~1 — applyEvolutionToParams 가 채운다(evoEffortOf). 없으면 0 */
  effort?: number;
  /** 몸 기본 평타 간격(초, 노력치·장비 0 공속의 곡선 값 — C.655 능력치 환산의 기준). applyEvolutionToParams 가 채운다. 없으면 playerAttackSeconds */
  baseAttackSeconds?: number;
  /** 진화체 속성 (출처 blockLv 의 '그 속성' — C.524). null·없음 = 속성 없는 몸(노멀·허무 등): 모든 속성 공격 블록을 센다 */
  element?: string | null;
}

/** 특수 블록의 traitId 머리 */
export const EVO_TRAIT_PREFIX = 'evo:';

interface StackState {
  n: number;
  /** 스택마다 끝나는 틱 (시간 스택만, 오래된 것부터) */
  exp?: number[];
}

/** 전투 중 고유 능력 상태 (저장하지 않는다 — 전투 밖으로는 carry 스택만 원정이 넘긴다) */
export interface EvoState {
  /** 마지막에 켠 빛깔 속성 (C.808 prism lights — 다 켜졌을 때 전용 블록 속성) */
  prismLast?: string;
  stacks: Record<string, StackState>;
  buffs: Record<string, { value: number; until: number }>;
  charges: Record<string, { n: number; value: number }>;
  /** 규칙마다 every 카운터 · every 트리거 시계(틱) · streak 통과 틱 */
  counters: number[];
  clocks: number[];
  streaks: number[][];
  timers: Record<string, number>;
  /** 발동 작은 글자별 횟수 (런 로그 abilityProcs 의 evo:<글자>) */
  procs: Record<string, number>;
  /** 지금 보호막이 막은 합 (깨지면 shieldBreak 의 amount) */
  shieldAbsorbed: number;
  /** basics 동작으로 치는 평타의 추가 배율 · 그 평타인가 (평타 n대 카운터를 세지 않는다) */
  extraBonus: number;
  fromEvo: boolean;
  /** 이번 평타 치명 확정 (basicPre forceCrit) */
  forceCrit: boolean;
  /** 지금 쓰는 블록의 치명 피해 + (blockPre blockCritDmg — 그 블록 피해 계산 동안만) */
  critDmgNow?: number;
  /** 처형한 수 */
  executes: number;
  /** 굳음 (C.514): 바 묶음(블록 uid 를 이은 키) → 그 묶음이 처음 모인 틱 */
  groups: Record<string, number>;
  /** 바로 앞에 쓴 블록 (규칙 거르기 after — C.515) */
  lastBlock?: { kind: EvoCtx['kind']; chain: number; element: string | null };
  /** 시간 보호막 조각 (shield seconds — C.515): 남은 양·끝나는 틱. 막을 땐 먼저 끝나는 조각부터 깎인다 */
  shields: { left: number; until: number }[];
  /** 다음에 생기는 블록 속성 강제 대기 (forceNext — C.515) */
  forceNext: { element: string; n: number } | null;
  /** 이번 평타 치명 확률 + (basicPre basicCrit — 상한 70% 안(C.529), C.515) */
  basicCritNow: number;
  /** 적 공격 시계 늦추기 누적 (foeAttackSlow — C.515) */
  foeSlowAcc: number;
  /** 내가 쉬는 끝 틱 (rest — C.643 아라포 '지침'): 이 틱 전까지 일반 공격·블록 사용 없음 */
  restUntil: number;
  /** 이번 해방에 늘린 틱 (releaseExtend 상한 — C.643 프레네시, 해방 시작 때 0) */
  relExt: number;
}

/** 규칙 실행 맥락 */
export interface EvoCtx {
  chain: number;
  consumed: number;
  amount: number;
  damage: number;
  element: string | null;
  kind: 'skill' | 'void' | 'combo' | 'liberation' | 'special' | null;
  crit: boolean;
  echo: boolean;
  /** pre 단계가 모으는 값: 피해 +비율 · 평타 n회분 더하기 · 치명 + · 치명 확정 · 방어 무시 */
  mult: number;
  flat: number;
  critBonus: number;
  critDmg: number;
  /** 이 블록은 피해 없음 (blockPre noDamage) */
  noDamage: boolean;
  forceCrit: boolean;
  ignore: number;
  chargeValues: Record<string, number>;
  /** hurt·shieldHit: 강공격 피해였다 (C.515) */
  heavy: boolean;
  /** 이 규칙에서 방금 넣은 추가 피해 (heal of 'hit' — C.515) */
  hitDamage: number;
  block?: Block;
  special?: string;
  timer?: string;
  /** 블록 계열 id (block·blockPre) */
  family: string | null;
  /** 굳은 묶음을 썼다 (block·blockPre, C.514) */
  hardened: boolean;
  /** basicShot (basicPre): 이 평타가 특수 공격 — 피해 ×mult · 속성 · 능력치 분류 · 화면 도트 이펙트 · 이름 (C.514) */
  shot?: EvoShot;
  /** 쓴 체인의 속성 구성 (block·blockPre — 섞인 체인 거르기 mix, C.638) */
  mix?: Record<string, number>;
  /** 쓴 체인 안 표식 블록 수 (block·blockPre — 'hunt' 전부 · 'hunt+' 강화된 것, C.643 카사도르) */
  marks?: Record<string, number>;
  /** 쓴 체인에 능력이 준 블록이 있었다 (block·blockPre — C.643 센테야) */
  gift?: boolean;
  /** basicPre miss: 이 평타 빗나감 (C.643 실패형) */
  miss?: boolean;
  /** blockPre chainCut: 이 블록 체인 − (C.643 실패형) */
  chainCut: number;
  /** 이번 규칙 효과가 아무 일도 안 했다 — 발동 글자 없음 (convert, C.643) */
  skipProc?: boolean;
}

/** 특수 평타 (C.514 석양홍) */
export interface EvoShot {
  mult: number;
  element: string | null;
  category: 'physical' | 'special' | null;
  fx: { family: string; stage: number } | null;
  name: string;
}

/** combat.ts 가 등록하는 엔진 안쪽 동작 */
export interface EvoApi {
  /** 평소 출현표에서 블록 1개 (허 제외). 넣었으면 true */
  spawnDraw(s: CombatState): boolean;
  /** 그 속성('self' = 내 속성)·계열 블록 1개 (그 생성원이 없으면 false) */
  spawnMade(s: CombatState, element: string | null, family: string | null): boolean;
  /** 바에 블록을 놓고 spawn 사건·spawn 규칙 (front = 맨 앞) */
  place(s: CombatState, b: Omit<Block, 'uid'>, front?: boolean): Block | null;
  /** 추가 평타 1회 (타이머 그대로) */
  extraBasic(s: CombatState): void;
  /** 추가 피해 1단위: basic = 평타 1회 · block = 기본 블록 1단계 · void = 공허 블록 1개 (element 속성, ignore 방어 무시) */
  unitOf(s: CombatState, basis: 'basic' | 'block' | 'void', element: string | null, ignore: number): number;
  /** 추가 피해를 넣는다 (치명·특성 배율 포함, 화면 사건). exact = 이미 정해진 피해 그대로(치명·배율 다시 안 붙임 — raw·last) */
  strike(s: CombatState, damage: number, text: string, element: string | null, exact?: boolean): void;
  /** 지속 피해로 넣는다 (dot 사건 — 독 숫자처럼, C.515) */
  dot(s: CombatState, damage: number, element?: string | null): void;
  /** 바의 index 블록이 지금 무슨 속성인가 (허 = void) */
  elementOf(s: CombatState, b: Block): string | null;
  /** 처형 (강적·보스 제외는 부르는 쪽이 본다) */
  execute(s: CombatState): void;
  /** 해방 게이지 + */
  addGauge(s: CombatState, v: number): void;
  ticksOf(p: CombatParams, seconds: number): number;
  /** 지금 체인 상한 (진화체 chainExtend 포함 — 굳음 묶음 계산용) */
  chainCap(s: CombatState): number;
  /** 이 체인 수 블록 몸동작 길이(틱) — 몸동작이 없으면 0 (buff afterMotion, C.638) */
  motionTicks(s: CombatState, chain: number): number;
  /** 능력 난수 0~1 (규칙 chance — C.643) */
  rand(s: CombatState): number;
  /** 펫이 같이 친 추가 피해 (펫 작은 이펙트·숫자, 모션 없음 — C.643 카사도르). 펫이 없으면 그냥 추가 피해 */
  petStrike(s: CombatState, damage: number, text: string, element: string | null): void;
  /** spawnMade 와 같고 gift 표시 (C.643 센테야) */
  spawnGift(s: CombatState, element: string | null, family: string | null): boolean;
}

let API: EvoApi | null = null;
export function registerEvoApi(api: EvoApi): void {
  API = api;
}
const api = (): EvoApi => {
  if (!API) throw new Error('진화체 고유 능력: 엔진 API 미등록');
  return API;
};

// ── 기본 ──

/** 처형 발동 글자 (두 종족 공용) */
export const EXECUTE_TEXT = '처형!';

/** 고유 능력 또는 처형 특성이 있으면 상태를 만든다 */
export function newEvoState(p: CombatParams): EvoState | undefined {
  const ev = p.evo;
  if (!ev && !p.abilityEffects.execute) return undefined;
  const st: EvoState = {
    stacks: {}, buffs: {}, charges: {}, counters: [], clocks: [], streaks: [], timers: {}, procs: {},
    shieldAbsorbed: 0, extraBonus: 0, fromEvo: false, forceCrit: false, executes: 0, groups: {},
    shields: [], forceNext: null, basicCritNow: 0, foeSlowAcc: 0, restUntil: 0, relExt: 0,
  };
  for (const [name, def] of Object.entries(ev?.ability.stacks ?? {})) {
    const start = def.carry ? Math.max(0, ev?.carry?.[name] ?? 0) : 0;
    st.stacks[name] = { n: start, ...(def.seconds !== undefined ? { exp: [] } : {}) };
  }
  return st;
}

/** 레스렉시온/만해 중인가 (기본 해방 제외) */
export function evoReleasing(s: Pick<CombatState, 'params' | 'liberation'>): boolean {
  return s.params.liberationUnique && s.liberation.ticksLeft > 0;
}

/** 수치: 숫자 그대로, 문자열이면 balance 키 (해방 중 값 우선) */
export function evoNum(s: Pick<CombatState, 'params' | 'liberation'>, v: EvoNum | undefined, fallback = 0): number {
  if (v === undefined) return fallback;
  if (typeof v === 'number') return v;
  const ev = s.params.evo;
  if (!ev) return fallback;
  const table = evoReleasing(s) ? ev.relNums : ev.nums;
  return table[v] ?? ev.nums[v] ?? fallback;
}

const isElite = (s: CombatState): boolean => s.enemy.def.class === 'elite' || !!s.boss;

function emptyCtx(): EvoCtx {
  return { chain: 0, consumed: 0, amount: 0, damage: 0, element: null, kind: null, crit: false, echo: false, mult: 0, flat: 0, critBonus: 0, critDmg: 0, noDamage: false, forceCrit: false, ignore: 0, chargeValues: {}, family: null, hardened: false, heavy: false, hitDamage: 0, chainCut: 0 };
}

function specialIdOf(b: Block | undefined): string | null {
  return b && b.kind === 'skill' && b.traitId?.startsWith(EVO_TRAIT_PREFIX) ? b.traitId.slice(EVO_TRAIT_PREFIX.length) : null;
}

/** 이 블록이 진화체 특수 블록이면 그 정의 */
export function evoSpecialOf(p: Pick<CombatParams, 'evo'>, traitId: string | null | undefined): (EvoSpecialDef & { id: string }) | null {
  if (!traitId?.startsWith(EVO_TRAIT_PREFIX)) return null;
  const id = traitId.slice(EVO_TRAIT_PREFIX.length);
  const d = p.evo?.ability.specials?.[id];
  return d ? { ...d, id } : null;
}

/** 출처 값 */
function sourceValue(s: CombatState, name: string, ctx: EvoCtx): number {
  const st = s.evo;
  const [kind, key] = name.split(':') as [string, string | undefined];
  switch (kind) {
    case 'one': return 1;
    case 'chain': return ctx.chain;
    case 'consumed': return ctx.consumed;
    case 'amount': return ctx.amount;
    case 'amountPct': return Math.max(0, (ctx.amount / Math.max(1e-6, s.player.maxHp)) * 100); // 사건 양 = 최대 체력 % (C.643 판타노 '맞은 피해 1%당')
    case 'damage': return ctx.damage;
    case 'bar': {
      const blocks = s.tray.filter((b) => !b.fixed);
      if (!key) return blocks.length;
      return blocks.filter((b) => api().elementOf(s, b) === key).length;
    }
    case 'lostHpPct': return Math.max(0, (1 - s.player.hp / Math.max(1e-6, s.player.maxHp)) * 100);
    case 'shieldPct': return Math.max(0, ((s.player.shield ?? 0) / Math.max(1e-6, s.player.maxHp)) * 100);
    case 'risk': return Math.max(0, (s.params.riskStart ?? 0) + s.riskGained);
    case 'stack': return st?.stacks[key!]?.n ?? 0;
    case 'buff': {
      const b = st?.buffs[key!];
      return b && b.until >= s.tick ? b.value : 0; // 끝나는 틱까지 (그 틱 evoTick 이 every 규칙 뒤에 지운다 — C.515)
    }
    case 'charge': return st?.charges[key!]?.n ?? 0;
    case 'chargeValue': return ctx.chargeValues[key!] ?? 0;
    case 'maxHp': return s.player.maxHp;
    case 'effort': return Math.min(1, Math.max(0, s.params.evo?.effort ?? 0));
    case 'blockLv': return evoBlockLvOf(s.params);
    case 'investMax': return Math.max(Math.min(1, Math.max(0, s.params.evo?.effort ?? 0)), evoBlockLvOf(s.params)); // C.638 각성형
    case 'shield': return Math.max(0, s.player.shield ?? 0); // C.641 이소 '남은 방어막 비례'(절대량)
    case 'elemDmgMax': return Math.max(0, ...EVO_MAIN_ELEMENTS.map((id) => s.params.elementDamage?.[id] ?? 0)) / 100; // C.643 아르코이리스 (속성 피해 칸은 % — 비율로)
    case 'mark': return ctx.marks?.[key!] ?? 0; // C.643 카사도르
  }
  return 0;
}

/** 속성 피해 '가장 높은 값' 출처가 보는 속성 (C.643 아르코이리스 주속성 순환 물·불·흙·뇌) */
export const EVO_MAIN_ELEMENTS = ['water', 'fire', 'earth', 'thunder'] as const;

/** 출처 blockLv (C.524 모양 손잡이, GDD 8-7): 그 진화체 속성 블록 투자율 0~1 = 특성 몫 × 무게 + 강화 몫 × (1 − 무게).
 *  특성 몫 = min(1, 그 속성 공격 블록 생성원 수 ÷ traits), 강화 몫 = min(1, (그 블록들의 가장 큰 위력 배율 − 1) ÷ (enhanceLevels × 강화 1단계 이득)).
 *  속성 없는 몸(element null)은 모든 속성 공격 블록을 센다. 종족·진화체 분기 없음 — params.skills 만 본다 */
export function evoBlockLvOf(p: Pick<CombatParams, 'skills' | 'evo'>): number {
  const I = BALANCE.provisional.evoInvest;
  const el = p.evo?.element ?? null;
  const atk = (p.skills ?? []).filter((sk) => sk.role === 'attack' && sk.element !== null && (el === null || sk.element === el));
  if (atk.length === 0) return 0;
  const traitPart = Math.min(1, atk.length / I.traits);
  const gain = Math.max(...atk.map((sk) => sk.powerMultiplier)) - 1;
  const enhPart = Math.min(1, Math.max(0, gain / (I.enhanceLevels * BALANCE.provisional.absorb.enhance.earlyPerLevel)));
  return I.traitWeight * traitPart + (1 - I.traitWeight) * enhPart;
}

function perValue(s: CombatState, per: EvoSource | EvoSource[] | undefined, ctx: EvoCtx): number {
  if (per === undefined) return 1;
  let m = 1;
  for (const x of Array.isArray(per) ? per : [per]) m *= sourceValue(s, x, ctx);
  return m;
}

function needsOk(s: CombatState, list: EvoNeed[] | undefined, ctx: EvoCtx): boolean {
  for (const n of list ?? []) {
    let v: number | null = null;
    if (n.stack) v = sourceValue(s, `stack:${n.stack}`, ctx);
    else if (n.buff) v = sourceValue(s, `buff:${n.buff}`, ctx);
    else if (n.charge) v = sourceValue(s, `charge:${n.charge}`, ctx);
    else if (n.special) v = s.tray.filter((b) => specialIdOf(b) === n.special).length;
    else if (n.src) v = sourceValue(s, n.src, ctx); // C.643 칼마 '리스크 0일 때'
    if (v !== null) {
      if (n.none) {
        if (v > 0) return false;
        continue;
      }
      if (n.atLeast !== undefined && v < evoNum(s, n.atLeast) * perValue(s, n.atLeastPer, ctx)) return false;
      if (n.below !== undefined && !(v < evoNum(s, n.below))) return false;
      if (n.atLeast === undefined && n.below === undefined && v <= 0) return false;
    }
    if (n.barFull !== undefined && (s.tray.length >= s.params.trayCapacity) !== n.barFull) return false;
    if (n.shield !== undefined && ((s.player.shield ?? 0) > 0) !== n.shield) return false;
    if (n.elite !== undefined && isElite(s) !== n.elite) return false;
    if (n.pet !== undefined && !!s.params.petAttack !== n.pet) return false; // C.643 카사도르 '펫 필수'
    // 전투 시작 n초 안 (C.524 모양 손잡이 — 켜지는 상황)
    if (n.elapsedBelow !== undefined && !(s.tick * s.params.tickSeconds < evoNum(s, n.elapsedBelow))) return false;
  }
  return true;
}

/** 치명 상한 돌파가 지금 켜져 있나 (GDD 7-4 v6.184, C.529): 고유 능력 critBreak — true 면 늘, 조건 객체면 그 조건(need·when)이 참인 동안만 */
export function evoCritBreakOn(s: CombatState): boolean {
  const cb = s.params.evo?.ability.critBreak;
  if (!cb) return false;
  if (cb === true) return true;
  return whenOk(s, cb.when) && needsOk(s, cb.need, emptyCtx());
}

function whenOk(s: CombatState, when: 'release' | 'normal' | undefined): boolean {
  if (!when) return true;
  return when === 'release' ? evoReleasing(s) : !evoReleasing(s);
}

// ── 스택·버프·충전 ──

function stackDef(s: CombatState, name: string) {
  return s.params.evo?.ability.stacks?.[name];
}

/** 스택 상한 (max × maxPer — C.515 '최대 체력 50%') */
function stackMax(s: CombatState, name: string): number {
  const def = stackDef(s, name);
  if (def?.max === undefined) return Infinity;
  return evoNum(s, def.max, Infinity) * (def.maxPer ? sourceValue(s, def.maxPer, emptyCtx()) : 1);
}

function addStack(s: CombatState, name: string, k: number): void {
  const st = s.evo!.stacks[name] ??= { n: 0 };
  const def = stackDef(s, name);
  const max = stackMax(s, name);
  if (k <= 0) return;
  if (def?.overflow === 'reset' && st.n >= max) {
    st.n = 0;
    if (st.exp) st.exp = [];
    return;
  }
  if (st.exp && def?.seconds !== undefined) {
    const until = s.tick + api().ticksOf(s.params, evoNum(s, def.seconds));
    for (let i = 0; i < Math.round(k); i++) st.exp.push(until);
    while (st.exp.length > max) st.exp.shift(); // 가득이면 가장 오래된 스택이 새 스택으로 (스택마다 따로 시간)
    st.n = st.exp.length;
    return;
  }
  st.n = Math.min(max, st.n + k);
}

function setStack(s: CombatState, name: string, n: number): void {
  const st = s.evo!.stacks[name] ??= { n: 0 };
  const v = Math.max(0, n);
  if (st.exp) {
    const keep = Math.floor(v);
    st.exp = st.exp.slice(Math.max(0, st.exp.length - keep)); // 오래된 것부터 빠진다
    st.n = st.exp.length;
  } else st.n = v;
}

/** 발동 한 번 세기 (+ 작은 글자 사건 — show false 면 세기만: 추가 피해는 그 피해 사건이 글자를 낸다) */
function proc(s: CombatState, text: string | undefined, damage = 0, show = true): void {
  if (!text || !s.evo) return;
  const p = s.evo.procs;
  p[text] = (p[text] ?? 0) + 1;
  if (show) s.events.push({ kind: 'evo-proc', text, damage });
}

// ── 효과 ──

function runActions(s: CombatState, rule: EvoRule, ctx: EvoCtx): void {
  const ev = s.evo!;
  for (const a of rule.do) {
    if (s.status !== 'playing') return;
    const v = (x: EvoNum | undefined, d = 0) => evoNum(s, x, d);
    const val = () => v(a.value, 1) * perValue(s, a.per, ctx) * (a.grow ? 1 + v(a.grow.value) * perValue(s, a.grow.per, ctx) : 1);
    switch (a.act) {
      case 'add': addStack(s, a.stack!, val()); break;
      case 'mul': setStack(s, a.stack!, (ev.stacks[a.stack!]?.n ?? 0) * v(a.value, 1)); break;
      case 'clear': setStack(s, a.stack!, 0); break;
      case 'consume': {
        const have = ev.stacks[a.stack!]?.n ?? 0;
        const want = a.value === undefined && a.per === undefined ? have : val();
        const take = Math.min(have, Math.max(0, want));
        setStack(s, a.stack!, have - take);
        ctx.consumed = take;
        break;
      }
      case 'buff': {
        const until = s.tick + (a.afterMotion ? api().motionTicks(s, Math.max(1, ctx.chain)) : 0) + api().ticksOf(s.params, v(a.seconds) * perValue(s, a.secondsPer, ctx) * (a.secondsGrow ? 1 + v(a.secondsGrow.value) * perValue(s, a.secondsGrow.per, ctx) : 1));
        const cur = ev.buffs[a.buff!];
        const live = cur && cur.until > s.tick ? cur.value : 0;
        const nv = a.refresh === 'max' ? Math.max(live, val()) : a.refresh === 'add' ? live + val() : val();
        ev.buffs[a.buff!] = { value: nv, until };
        break;
      }
      case 'charge': {
        const c = (ev.charges[a.charge!] ??= { n: 0, value: 0 });
        const def = s.params.evo!.ability.charges?.[a.charge!];
        const max = def?.max !== undefined ? v(def.max, Infinity) : Infinity;
        c.n = Math.min(max, c.n + Math.round(val()));
        if (a.amount !== undefined) c.value = v(a.amount) * perValue(s, a.amountPer, ctx);
        break;
      }
      case 'spawn': {
        const n = Math.max(1, Math.round(v(a.value, 1)));
        for (let k = 0; k < n; k++) {
          if (a.block === 'draw') api().spawnDraw(s);
          else if (a.block === 'make') (a.gift ? api().spawnGift : api().spawnMade)(s, a.element ?? null, a.family ?? null);
          else spawnSpecial(s, a.block!, !!a.force);
        }
        break;
      }
      case 'shield': {
        const max = s.player.maxHp;
        const cur = s.player.shield ?? 0;
        if (cur <= 0) ev.shieldAbsorbed = 0;
        s.player.shield = Math.min(Math.max(cur, max * v(a.cap)), cur + (a.of === 'damage' ? ctx.damage : max) * val()); // of damage (C.643 판타노 '평타 피해의 n%')
        // 시간 보호막 (C.515 무랄라·토르투가): 이번에 더한 양이 seconds 뒤 사라진다(남은 양 = shieldEnd 의 amount)
        const added = s.player.shield - cur;
        if (a.seconds !== undefined && added > 0) ev.shields.push({ left: added, until: s.tick + Math.max(1, api().ticksOf(s.params, v(a.seconds))) });
        break;
      }
      case 'shieldCut': s.player.shield = Math.max(0, (s.player.shield ?? 0) - s.player.maxHp * val()); fitShields(s); break;
      case 'blockMult': ctx.mult += val(); break;
      case 'blockFlat': ctx.flat += val(); break;
      case 'blockCrit': ctx.critBonus += val(); break;
      case 'blockCritDmg': ctx.critDmg += val(); break;
      case 'noDamage': ctx.noDamage = true; break;
      case 'basicMult': ctx.mult += val(); break;
      case 'forceCrit': ctx.forceCrit = true; break;
      case 'basicCrit': ctx.critBonus += val(); break;
      case 'forceNext': {
        const cap = a.max !== undefined ? v(a.max, Infinity) : Infinity;
        const cur = ev.forceNext && ev.forceNext.element === a.element ? ev.forceNext.n : 0;
        ev.forceNext = { element: a.element!, n: Math.min(cap, cur + Math.max(1, Math.round(v(a.value, 1)))) };
        break;
      }
      case 'ignoreDef': ctx.ignore = Math.max(ctx.ignore, val()); break;
      case 'stun': {
        // 적 경직 (C.584 흙 '지각 파열'): 넉백과 같은 장치 — 적의 공격·시전·특수 행동 타이머가 멈춘다 (더 긴 쪽)
        const ticks = api().ticksOf(s.params, v(a.seconds) * (a.value === undefined ? 1 : val()));
        if (ticks > 0) s.knockbackTicks = Math.max(s.knockbackTicks ?? 0, ticks);
        break;
      }
      case 'hit': {
        const basis = a.basis ?? 'basic';
        let amount = basis === 'raw' ? val() : basis === 'last' ? ctx.damage * val() : basis === 'foeMaxHp' ? s.enemy.maxHp * val() : api().unitOf(s, basis, a.element ?? null, v(a.ignoreDef)) * val();
        if (a.poison) amount *= 1 + (s.params.abilityEffects.evoPoisonDot ?? 0); // 4단계 특성 '독 지속 피해 +' (C.515 비보라)
        ctx.hitDamage = amount;
        if (amount <= 0) break;
        if (a.dot) api().dot(s, amount, a.poison ? POISON_DOT_ELEMENT : null); // 독 지속 피해(a.poison)면 독 속성으로 남긴다 (C.532)
        else if (a.pet) api().petStrike(s, amount, rule.proc ?? '', a.element ?? null); // 펫이 같이 (C.643 카사도르)
        else api().strike(s, amount, rule.proc ?? '', a.element ?? null, basis === 'raw' || basis === 'last' || basis === 'foeMaxHp');
        break;
      }
      case 'basics': {
        const n = Math.max(0, Math.round(val())); // C.524: per·grow 도 받는다 (없으면 value 그대로)
        for (let k = 0; k < n && s.status === 'playing'; k++) {
          ev.extraBonus = v(a.bonus);
          ev.fromEvo = true;
          try {
            api().extraBasic(s);
          } finally {
            ev.extraBonus = 0;
            ev.fromEvo = false;
          }
        }
        break;
      }
      case 'heal': {
        const base = a.of === 'damage' ? ctx.damage : a.of === 'hit' ? ctx.hitDamage : s.player.maxHp;
        let heal = Math.min(s.player.maxHp - s.player.hp, base * val());
        // 흡혈 전투 상한 (C.643 추파카브라 '고정 혈 블록 회복' — 마스터AU 너프 ②): 혈 속성 흡혈과 같은 한 전투 합계 상한(최대 체력 × drainCapFraction) 안에서만
        if (a.drain) {
          heal = Math.min(heal, Math.max(0, s.player.maxHp * s.params.drainCapFraction - (s.player.drained ?? 0)));
          if (heal > 0) s.player.drained = (s.player.drained ?? 0) + heal;
        }
        if (heal > 0) {
          s.player.hp += heal;
          s.events.push({ kind: 'drain', target: 'player', heal });
        }
        break;
      }
      case 'echo': {
        const b = ctx.block;
        if (!b || ctx.echo || b.kind !== 'skill') break;
        // 잔상은 체인이 안 되고 늘 1개 단독 (C.643 마스터AU 너프 ⑤ — 니에블라 '블록 치명 → 공짜 블록'이 체인으로 묶여 특성 없이도 보스 0.86, 토르멘타 낙뢰처럼)
        api().place(s, { kind: b.kind, traitId: b.traitId, family: b.family ?? null, element: b.element ?? null, echo: true, solo: true });
        break;
      }
      case 'absorb': {
        const b = ctx.block;
        if (!b) break;
        const i = s.tray.findIndex((x) => x.uid === b.uid);
        if (i >= 0) s.tray.splice(i, 1);
        break;
      }
      case 'absorbBar': {
        let n = 0;
        for (let i = s.tray.length - 1; i >= 0; i--) {
          const x = s.tray[i]!;
          if (x.fixed || api().elementOf(s, x) !== a.element) continue;
          s.tray.splice(i, 1);
          n++;
        }
        ctx.consumed = n;
        break;
      }
      case 'useSpecial': {
        const i = s.tray.findIndex((x) => specialIdOf(x) === a.special);
        if (i >= 0) useEvoSpecial(s, i, true);
        break;
      }
      case 'timer': ev.timers[a.timer!] = s.tick + Math.max(1, api().ticksOf(s.params, v(a.seconds) * perValue(s, a.secondsPer, ctx))); break;
      case 'timerCut': {
        const t = ev.timers[a.timer!];
        if (t !== undefined) ev.timers[a.timer!] = Math.max(s.tick + 1, t - api().ticksOf(s.params, v(a.seconds)));
        break;
      }
      case 'execute':
        if (!isElite(s)) {
          ev.executes++;
          api().execute(s);
        }
        break;
      case 'basicShot':
        ctx.shot = { mult: val(), element: a.element ?? null, category: a.category ?? null, fx: a.fx ?? null, name: rule.proc ?? '' };
        break;
      case 'risk': {
        // 리스크 증감 (C.643 칼마): 0 아래로는 안 간다 — 전투가 끝나면 원정 게이지에 riskGained 로 넘어간다
        const cur = Math.max(0, (s.params.riskStart ?? 0) + s.riskGained);
        s.riskGained += Math.max(-cur, val());
        break;
      }
      case 'miss': ctx.miss = true; break;
      case 'chainCut': ctx.chainCut += Math.max(0, Math.round(val())); break;
      case 'rest': {
        const ticks = api().ticksOf(s.params, v(a.seconds));
        if (ticks <= 0) break;
        ev.restUntil = Math.max(ev.restUntil, s.tick + ticks);
        s.events.push({ kind: 'evo-rest', seconds: v(a.seconds) });
        break;
      }
      case 'releaseExtend': {
        if (!evoReleasing(s)) { ctx.skipProc = true; break; }
        const want = api().ticksOf(s.params, v(a.seconds) * perValue(s, a.secondsPer, ctx));
        const cap = a.max !== undefined ? api().ticksOf(s.params, v(a.max)) : Infinity;
        const add = Math.max(0, Math.min(want, cap - ev.relExt));
        if (add <= 0) { ctx.skipProc = true; break; }
        s.liberation.ticksLeft += add;
        ev.relExt += add;
        break;
      }
      case 'convert': if (!convertBlock(s, a.mark!, a.element!)) ctx.skipProc = true; break;
    }
  }
}

/** 규칙 하나의 거르기 (every·streak 제외) */
function filtersOk(s: CombatState, r: EvoRule, ctx: EvoCtx): boolean {
  if (!whenOk(s, r.when)) return false;
  if (r.charge && !(r.charge in ctx.chargeValues)) return false;
  if (r.special && ctx.special !== undefined && r.special !== ctx.special) return false;
  if (r.timer && r.timer !== ctx.timer) return false;
  if (r.on === 'block' || r.on === 'blockPre' || r.on === 'spawn') {
    const kinds = r.kind ?? ['skill'];
    if (!ctx.kind || !kinds.includes(ctx.kind)) return false;
    if (r.element && !(ctx.element && r.element.includes(ctx.element))) return false;
    if (r.notElement && ctx.element && r.notElement.includes(ctx.element)) return false;
    if (r.minChain !== undefined && ctx.chain < evoNum(s, r.minChain)) return false;
    if (r.chain && !r.chain.includes(ctx.chain)) return false;
    if (r.crit !== undefined && ctx.crit !== r.crit) return false;
    if (r.echo !== undefined && ctx.echo !== r.echo) return false;
    if (r.family && !(ctx.family && r.family.includes(ctx.family))) return false;
    if (r.hardened !== undefined && ctx.hardened !== r.hardened) return false;
    if (r.mark && !((ctx.marks?.[r.mark] ?? 0) > 0)) return false; // C.643 카사도르
    if (r.gift !== undefined && !!ctx.gift !== r.gift) return false; // C.643 센테야
    if (r.mix) {
      // 섞인 체인 구성 (C.638): 거르기에 적힌 속성 수가 정확히 같고, 적히지 않은 속성 블록은 없어야
      const have = ctx.mix ?? (ctx.element ? { [ctx.element]: ctx.chain } : {});
      const keys = new Set([...Object.keys(have), ...Object.keys(r.mix)]);
      for (const k of keys) if ((have[k] ?? 0) !== (r.mix[k] ?? 0)) return false;
    }
    if (r.after) {
      // 바로 앞에 쓴 블록 (C.515 토르멘타 '2체인 바로 다음 3체인')
      const prev = s.evo?.lastBlock;
      if (!prev) return false;
      if (!(r.after.kind ?? ['skill']).includes(prev.kind as 'skill')) return false;
      if (r.after.chain && !r.after.chain.includes(prev.chain)) return false;
      if (r.after.element && !(prev.element && r.after.element.includes(prev.element))) return false;
    }
  }
  if (r.heavy !== undefined && ctx.heavy !== r.heavy) return false;
  if (!needsOk(s, r.need, ctx)) return false;
  // 확률 (C.643 실패형 '실수'): 다른 거르기를 다 넘은 뒤에만 굴린다
  return r.chance === undefined || api().rand(s) < evoNum(s, r.chance);
}

/** 표식 바꾸기 (C.643 카사도르 펫): 바 맨 앞부터 element 속성 스킬 블록(표식·고정·특수·잔상 아님) 1개 → 표식 mark.
 *  없고 바가 그 표식 블록뿐이면 맨 앞 안 강화된 표식 블록 1개를 강화. 바가 비었거나 할 게 없으면 false */
function convertBlock(s: CombatState, mark: string, element: string): boolean {
  const plain = (b: Block) => b.kind === 'skill' && !b.fixed && !b.mark && !b.echo && !specialIdOf(b) && (b.sealTicks ?? 0) <= 0;
  const target = s.tray.find((b) => plain(b) && api().elementOf(s, b) === element);
  if (target) {
    target.mark = mark;
    return true;
  }
  const loose = s.tray.filter((b) => !b.fixed);
  if (loose.length === 0 || !loose.every((b) => b.mark === mark)) return false;
  const up = loose.find((b) => !b.markPlus);
  if (!up) return false;
  up.markPlus = true;
  return true;
}

/** on 트리거 규칙을 돌린다 */
function fire(s: CombatState, on: EvoTrigger, ctx: EvoCtx): void {
  const ev = s.params.evo;
  const st = s.evo;
  if (!ev || !st) return;
  const rules = ev.ability.rules ?? [];
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i]!;
    if (r.on !== on) continue;
    if (s.status !== 'playing') return;
    if (!filtersOk(s, r, ctx)) {
      if (r.streak) st.streaks[i] = []; // 연달아가 끊김 (다른 블록을 썼다)
      continue;
    }
    if (r.streak) {
      const within = r.streak.withinSeconds === undefined ? Infinity : api().ticksOf(s.params, evoNum(s, r.streak.withinSeconds));
      const list = (st.streaks[i] ??= []).filter((t) => s.tick - t <= within);
      list.push(s.tick);
      if (list.length < evoNum(s, r.streak.count, 1)) {
        st.streaks[i] = list;
        continue;
      }
      st.streaks[i] = [];
    }
    if (r.every !== undefined && on !== 'every') {
      if (on === 'basic' && st.fromEvo) continue; // basics 동작 평타는 카운터를 세지 않는다
      const n = (st.counters[i] ?? 0) + 1;
      if (n < Math.max(1, evoNum(s, r.every, 1))) {
        st.counters[i] = n;
        continue;
      }
      st.counters[i] = 0;
    }
    ctx.skipProc = false;
    runActions(s, r, ctx);
    if (ctx.skipProc) continue; // 아무 일도 안 함 (convert·releaseExtend — C.643)
    proc(s, r.proc, 0, !r.do.some((a) => a.act === 'hit'));
    // 발동 연출 (C.584): 화면이 이미 있는 도트 이펙트를 적 위에 한 번 — 엔진은 사건만
    if (r.fx && s.status === 'playing') s.events.push({ kind: 'evo-fx', sheet: r.fx.sheet, element: r.fx.element ?? null, shake: !!r.fx.shake });
  }
}

// ── 엔진 훅 (combat.ts 가 부른다) ──

/** 전투 시작: 고정 특수 블록을 바 맨 앞에 놓고 start 규칙 */
export function evoStart(s: CombatState): void {
  const ev = s.params.evo;
  if (!ev || !s.evo) return;
  for (const [id, d] of Object.entries(ev.ability.specials ?? {})) {
    const n = Math.round(evoNum(s, d.fixed));
    for (let k = 0; k < n; k++) api().place(s, { kind: 'skill', traitId: EVO_TRAIT_PREFIX + id, family: null, element: null, solo: true, fixed: true }, true);
  }
  fire(s, 'start', emptyCtx());
}

/** 매 틱: 시간 스택·버프 끝 · every 시계 · timer */
export function evoTick(s: CombatState): void {
  const ev = s.params.evo;
  const st = s.evo;
  if (!ev || !st) return;
  // every 규칙이 먼저 (C.515): 끝나는 틱에도 그 스택·버프가 있는 것으로 센다 — 2초 필드 = 1초마다 2번
  const rules = ev.ability.rules ?? [];
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i]!;
    if (r.on !== 'every' || s.status !== 'playing') continue;
    const ctx = emptyCtx();
    if (!whenOk(s, r.when) || !needsOk(s, r.need, ctx)) continue; // 조건이 거짓이면 시계가 멈춘다(0 으로 안 돌아감)
    const n = (st.clocks[i] ?? 0) + 1;
    if (n < Math.max(1, api().ticksOf(s.params, evoNum(s, r.seconds, 1)))) {
      st.clocks[i] = n;
      continue;
    }
    st.clocks[i] = 0;
    runActions(s, r, ctx);
    if (ctx.skipProc) continue;
    proc(s, r.proc, 0, !r.do.some((a) => a.act === 'hit'));
    if (r.fx && s.status === 'playing') s.events.push({ kind: 'evo-fx', sheet: r.fx.sheet, element: r.fx.element ?? null, shake: !!r.fx.shake });
  }
  for (const x of Object.values(st.stacks)) {
    if (!x.exp || x.exp.length === 0) continue;
    while (x.exp.length > 0 && x.exp[0]! <= s.tick) x.exp.shift();
    x.n = x.exp.length;
  }
  for (const [k, b] of Object.entries(st.buffs)) if (b.until <= s.tick) delete st.buffs[k];
  if (ev.ability.harden) updateHarden(s);
  // 시간 보호막이 다 됨 (C.515): 남은 양을 보호막에서 빼고 shieldEnd (amount = 남은 양)
  if (st.shields.length > 0) {
    fitShields(s);
    const due = st.shields.filter((x) => x.until <= s.tick);
    if (due.length > 0) {
      st.shields = st.shields.filter((x) => x.until > s.tick);
      for (const x of due) {
        const left = Math.min(x.left, s.player.shield ?? 0);
        s.player.shield = Math.max(0, (s.player.shield ?? 0) - left);
        if (left > 0 && s.status === 'playing') fire(s, 'shieldEnd', { ...emptyCtx(), amount: left });
      }
    }
  }
  for (const [name, at] of Object.entries(st.timers)) {
    if (at > s.tick || s.status !== 'playing') continue;
    delete st.timers[name];
    fire(s, 'timer', { ...emptyCtx(), timer: name });
  }
}

// ── 굳음 (C.514 만리장) ──

/** 바의 발동 묶음 중 굳음 대상(harden.chain 개 · element 블록만)의 키 → 칸 */
function hardenCandidates(s: CombatState): { key: string; start: number; length: number }[] {
  const h = s.params.evo?.ability.harden;
  if (!h) return [];
  const out: { key: string; start: number; length: number }[] = [];
  for (const g of chainGroupsOf(s.tray, api().chainCap(s), evoChainLinkOf(s.params))) {
    if (g.length !== h.chain) continue;
    const blocks = s.tray.slice(g.start, g.start + g.length);
    if (blocks.some((b) => b.kind !== 'skill' || b.fixed || specialIdOf(b))) continue;
    if (h.element && !blocks.every((b) => h.element!.includes(api().elementOf(s, b) ?? ''))) continue;
    out.push({ key: blocks.map((b) => b.uid).join(','), ...g });
  }
  return out;
}

/** 매 틱: 새로 모인 묶음은 지금 틱을 기억, 흩어진 묶음은 잊는다 · 굳은 묶음 수를 harden.stack 에 */
function updateHarden(s: CombatState): void {
  const st = s.evo!;
  const h = s.params.evo!.ability.harden!;
  const seen: Record<string, number> = {};
  let hard = 0;
  const need = api().ticksOf(s.params, evoNum(s, h.seconds));
  for (const c of hardenCandidates(s)) {
    seen[c.key] = st.groups[c.key] ?? s.tick;
    if (s.tick - seen[c.key]! >= need) hard++;
  }
  // 예약해 둔 묶음(바에서 빠짐)은 누른 순간 그대로 — 굳었으면 쓸 때도 굳은 것, 덜 굳었으면 기다리는 동안 굳지 않는다
  for (const q of s.useQueue ?? []) {
    const key = q.blocks.map((b) => b.uid).join(',');
    const at = st.groups[key];
    if (at !== undefined) seen[key] = at + 1;
  }
  st.groups = seen;
  if (h.stack) setStack(s, h.stack, hard);
}

/** 이 블록 uid 묶음이 지금 굳었나 */
export function evoGroupHardened(s: CombatState, uids: readonly number[]): boolean {
  const h = s.params.evo?.ability.harden;
  const st = s.evo;
  if (!h || !st || uids.length !== h.chain) return false;
  const at = st.groups[uids.join(',')];
  return at !== undefined && s.tick - at >= api().ticksOf(s.params, evoNum(s, h.seconds));
}

/** 화면: 굳은 묶음의 시작 칸들 (0부터) */
export function evoHardenedStarts(s: CombatState): number[] {
  if (!s.params.evo?.ability.harden || !s.evo) return [];
  return hardenCandidates(s).filter((c) => evoGroupHardened(s, s.tray.slice(c.start, c.start + c.length).map((b) => b.uid))).map((c) => c.start);
}

/** 굳음 화면 글자 (없으면 null) */
export function evoHardenName(p: Pick<CombatParams, 'evo'>): PerFaction<string> | string | null {
  return p.evo?.ability.harden?.name ?? null;
}

// ── 체인 상한 넘기기 (C.514 현음) ──

/** 이 진화체의 지금 체인 상한 (base = 계열 단계 기준 상한). chainExtend 가 없으면 base */
export function evoChainCapOf(s: Pick<CombatState, 'params' | 'liberation'>, base: number): number {
  const x = s.params.evo?.ability.chainExtend;
  if (!x) return base;
  const top = s.params.chainMultipliers.length + x.tiers.length;
  return Math.max(1, Math.min(top, Math.round(evoNum(s, x.max, base))));
}

/** chain 이 계열 단계 수(top)를 넘으면 그 단계: 맨 위 단계 기술 배율 × mult, 이름. 아니면 null */
export function evoChainTierOf(s: Pick<CombatState, 'params' | 'liberation'>, chain: number): { mult: number; name: PerFaction<string> | string } | null {
  const x = s.params.evo?.ability.chainExtend;
  const k = chain - s.params.chainMultipliers.length - 1;
  const t = x && k >= 0 ? x.tiers[k] : undefined;
  return t ? { mult: evoNum(s, t.mult, 1), name: t.name } : null;
}

/** 평타 직전: 충전 1회씩 쓰고 basicPre 규칙 → 이번 평타 배율·치명 확정·방어 무시 */
export function evoBasicPre(s: CombatState): EvoCtx | null {
  const st = s.evo;
  if (!s.params.evo || !st) return null;
  const ctx = emptyCtx();
  for (const [name, c] of Object.entries(st.charges)) {
    if (c.n <= 0) continue;
    c.n--;
    ctx.chargeValues[name] = c.value;
  }
  fire(s, 'basicPre', ctx);
  ctx.mult += st.extraBonus;
  ctx.ignore = Math.max(ctx.ignore, evoStat(s, 'ignoreDef'));
  st.forceCrit = ctx.forceCrit;
  st.basicCritNow = ctx.critBonus;
  return ctx;
}

/** 평타를 친 뒤 (damage = 마지막 타격 피해) */
export function evoBasicPost(s: CombatState, ctx: EvoCtx | null, damage: number): void {
  if (!ctx || !s.evo) return;
  s.evo.forceCrit = false;
  s.evo.basicCritNow = 0;
  ctx.damage = damage;
  fire(s, 'basic', ctx);
}

/** 블록 쓰기 직전 (blockPre 규칙 → 이 블록 피해 +·평타 n회분·치명 +) */
export function evoBlockPre(s: CombatState, info: { kind: EvoCtx['kind']; element: string | null; chain: number; block?: Block; echo?: boolean; special?: string; family?: string | null; hardened?: boolean; mix?: Record<string, number>; marks?: Record<string, number>; gift?: boolean }): EvoCtx | null {
  if (!s.params.evo || !s.evo) return null;
  const ctx = { ...emptyCtx(), ...info, echo: !!info.echo, family: info.family ?? null, hardened: !!info.hardened };
  fire(s, 'blockPre', ctx);
  return ctx;
}

/** 블록을 쓴 뒤 (crit·damage 가 정해진 뒤) */
export function evoBlockPost(s: CombatState, ctx: EvoCtx | null, crit: boolean, damage: number): void {
  if (!ctx) return;
  ctx.crit = crit;
  ctx.damage = damage;
  fire(s, 'block', ctx);
  if (s.evo) s.evo.lastBlock = { kind: ctx.kind, chain: ctx.chain, element: ctx.element };
}

/** 바에 블록이 생겼다 */
export function evoOnSpawn(s: CombatState, b: Block): void {
  if (!s.params.evo || !s.evo) return;
  const special = specialIdOf(b);
  fire(s, 'spawn', { ...emptyCtx(), kind: special ? 'special' : b.kind, element: api().elementOf(s, b), block: b, echo: !!b.echo, ...(special ? { special } : {}) });
}

/** 레스렉시온/만해 지속(초) 예외 — 없으면 null */
export function evoReleaseSecondsOf(p: CombatParams): number | null {
  const ev = p.evo;
  const v = ev?.ability.releaseSeconds;
  if (v === undefined) return null;
  return typeof v === 'number' ? v : ev!.relNums[v] ?? ev!.nums[v] ?? null;
}

export function evoReleaseStart(s: CombatState): void {
  if (s.evo) s.evo.relExt = 0;
  fire(s, 'releaseStart', emptyCtx());
}

export function evoReleaseEnd(s: CombatState): void {
  fire(s, 'releaseEnd', emptyCtx());
}

/** 시간 보호막 조각 합이 지금 보호막보다 크면(다른 데서 깎임) 먼저 끝나는 조각부터 줄인다 */
function fitShields(s: CombatState): void {
  const st = s.evo;
  if (!st || st.shields.length === 0) return;
  let over = st.shields.reduce((a, x) => a + x.left, 0) - (s.player.shield ?? 0);
  if (over <= 1e-9) return;
  st.shields.sort((a, b) => a.until - b.until);
  for (const x of st.shields) {
    const cut = Math.min(x.left, over);
    x.left -= cut;
    over -= cut;
    if (over <= 1e-9) break;
  }
  st.shields = st.shields.filter((x) => x.left > 1e-9);
}

/** 보호막이 피해를 막았다 (broke = 이번에 0 이 됐다, heavy = 강공격 — C.515 토르투가) */
export function evoOnShield(s: CombatState, absorbed: number, broke: boolean, heavy = false): void {
  const st = s.evo;
  if (!s.params.evo || !st || absorbed <= 0) return;
  st.shieldAbsorbed += absorbed;
  fitShields(s);
  fire(s, 'shieldHit', { ...emptyCtx(), amount: absorbed, heavy });
  if (broke) {
    const total = st.shieldAbsorbed;
    st.shieldAbsorbed = 0;
    fire(s, 'shieldBreak', { ...emptyCtx(), amount: total });
  }
}

/** 내 체력이 줄었다 (보호막 뒤 실제로 잃은 양 — C.515 추파카브라) */
export function evoOnHurt(s: CombatState, lost: number, heavy = false): void {
  if (!s.params.evo || !s.evo || lost <= 0 || s.status !== 'playing') return;
  fire(s, 'hurt', { ...emptyCtx(), amount: lost, heavy });
}

/** 이번 평타 치명 확률 + (basicPre basicCrit — 상한 70% 안, critBreak 능력만 돌파 C.529, C.515) */
export function evoBasicCritNow(s: CombatState): number {
  return s.evo?.basicCritNow ?? 0;
}

/** 적 일반 공격 시계를 이번 틱 멈추나 (foeAttackSlow — 시계가 (1 − 값) 빠르기로, C.515 토르멘타) */
export function evoFoeSlowSkip(s: CombatState): boolean {
  const st = s.evo;
  if (!s.params.evo || !st) return false;
  const slow = Math.min(0.95, Math.max(0, evoStat(s, 'foeAttackSlow')));
  if (slow <= 0) return false;
  st.foeSlowAcc += slow;
  if (st.foeSlowAcc < 1) return false;
  st.foeSlowAcc -= 1;
  return true;
}

/** 오리지널 블록 (GDD 8-8 v6.160 ③, C.531): 이 속성 흡수 블록이 이 진화체에서 바뀌는 특수 블록 — 없으면 null */
export function evoOriginalFor(p: Pick<CombatParams, 'evo'>, element: string | null | undefined): { special: string; mode: 'spawn' | 'fixed' } | null {
  const ob = p.evo?.ability.originalBlock;
  return ob && element && ob.element === element ? { special: ob.special, mode: ob.mode } : null;
}

/** 오리지널 블록 1개를 바 끝에 (그 속성 블록이 생길 차례 — mode spawn). 놓았으면 true */
export function evoSpawnOriginal(s: CombatState, special: string): boolean {
  return spawnSpecial(s, special);
}

/** 출현표 손질 (C.515): exclude = 저절로 안 생기는 속성 · self = 자기 블록(속성·계열)과 그 확률 +p · forced = 다음 블록 강제 속성 ·
 *  drop = 오리지널 블록(고정 칸)으로 바뀌어 더 안 생기는 속성 — 그 몫은 다른 스킬 블록으로 옮긴다 (C.531) */
export function evoSpawnRulesOf(s: CombatState): { exclude: readonly string[]; self: { element: string; family: string; bonus: number } | null; forced: string | null; drop: string | null; weight: Record<string, number> } {
  const ev = s.params.evo;
  if (!ev || !s.evo) return { exclude: [], self: null, forced: null, drop: null, weight: {} };
  const sb = ev.ability.selfBlock;
  const bonus = sb ? evoStat(s, 'selfSpawn') : 0;
  const element = sb ? (sb.element === 'self' ? s.params.playerElements[0] ?? null : sb.element) : null;
  return {
    exclude: ev.ability.spawnExclude ?? [],
    self: sb && element && bonus > 0 ? { element, family: sb.family, bonus } : null,
    forced: s.evo.forceNext && s.evo.forceNext.n > 0 ? s.evo.forceNext.element : null,
    drop: ev.ability.originalBlock?.mode === 'fixed' ? ev.ability.originalBlock.element : null,
    weight: evoStatByElement(s, 'spawnWeight'), // 속성 블록 출현 가중 (C.643 아르코이리스 주속성 ×2)
  };
}

/** 강제 속성 블록 1개가 생겼다 (대기 −1) */
export function evoForcedUsed(s: CombatState): void {
  const f = s.evo?.forceNext;
  if (!f) return;
  f.n--;
  if (f.n <= 0) s.evo!.forceNext = null;
}

/** 이 진화체의 체인 배율 덮어쓰기 (공격 블록, chain 1~): 없으면 null */
export function evoChainMultOf(s: CombatState, chain: number): number | null {
  const v = s.params.evo?.ability.chainMultipliers?.[chain - 1];
  return v === undefined ? null : evoNum(s, v);
}

/** 해방 중 체력 하한 (0 = 없음) */
export function evoHpFloor(s: CombatState): number {
  const v = s.params.evo?.ability.releaseHpFloor;
  return v !== undefined && evoReleasing(s) ? evoNum(s, v) : 0;
}

/** 블록이 저절로 하나도 안 생김 (C.643 칼마 — 규칙 spawn 으로만) */
export function evoNoSpawn(p: Pick<CombatParams, 'evo'>): boolean {
  return p.evo?.ability.spawnRule === 'none';
}

/** 지금 쉬는 중 (rest — C.643 아라포 '지침'): 일반 공격·블록 사용 없음 */
export function evoResting(s: Pick<CombatState, 'evo' | 'tick'>): boolean {
  return !!s.evo && s.tick < s.evo.restUntil;
}

/** 최대 체력 배율 (passive maxHp, 조건·출처 없는 것만 — 전투 시작 때 한 번, C.643 아라포) */
export function evoMaxHpMultOf(p: Pick<CombatParams, 'evo'>): number {
  const ev = p.evo;
  if (!ev) return 1;
  let m = 1;
  for (const x of ev.ability.passives ?? []) if (x.stat === 'maxHp' && !x.need && !x.per && !x.when) m += typeof x.value === 'number' ? x.value : ev.nums[x.value] ?? 0;
  return Math.max(0.05, m);
}

/** 속성별 늘 붙는 효과 합 (elementDamage·spawnWeight — C.643 아르코이리스): element → 합 */
export function evoStatByElement(s: CombatState, stat: 'elementDamage' | 'spawnWeight'): Record<string, number> {
  const ev = s.params.evo;
  const out: Record<string, number> = {};
  if (!ev) return out;
  const ctx = emptyCtx();
  for (const p of ev.ability.passives ?? []) {
    if (p.stat !== stat || !p.element || !whenOk(s, p.when) || !needsOk(s, p.need, ctx)) continue;
    out[p.element] = (out[p.element] ?? 0) + passiveValue(s, p, ctx);
  }
  return out;
}

/** 허 블록 말고는 저절로 안 생김 */
export function evoVoidOnly(p: CombatParams): boolean {
  return p.evo?.ability.spawnRule === 'voidOnly';
}

/** 일반 공격 없음 (C.638 사신 한매): 평타 타이머가 돌지 않는다 */
export function evoNoBasic(p: Pick<CombatParams, 'evo'>): boolean {
  return p.evo?.ability.noBasic === true;
}

/** 능력치 환산 규칙 (C.655, GDD 7-2·8-7 v6.382): 몸 데이터 statConvert 만 본다 — 몸 이름·종족 분기 없음 */
export function evoStatConvert(p: Pick<CombatParams, 'evo'>): NonNullable<EvoAbilityDef['statConvert']> | null {
  return p.evo?.ability.statConvert ?? null;
}

/** 섞인 체인 연결 (C.638 사신 벽력화륜): chainMix 묶음 안 속성의 스킬 블록끼리(특수·고정·잔상 아님) 체인으로 묶는다. 없으면 undefined(옛 규칙) */
export function evoChainLinkOf(p: Pick<CombatParams, 'evo'>): ChainLink | undefined {
  const groups = p.evo?.ability.chainMix;
  if (!groups || groups.length === 0) return undefined;
  const plain = (b: Block) => b.kind === 'skill' && !b.fixed && !specialIdOf(b) && !!b.element;
  return (a, b) => plain(a) && plain(b) && groups.some((g) => g.includes(a.element!) && g.includes(b.element!));
}

/** 늘 붙는 효과 합 (passive) */
export function evoStat(s: CombatState, stat: EvoStat): number {
  const ev = s.params.evo;
  if (!ev) return 0;
  let sum = 0;
  const ctx = emptyCtx();
  for (const p of ev.ability.passives ?? []) {
    if (p.stat !== stat || p.element || !whenOk(s, p.when) || !needsOk(s, p.need, ctx)) continue;
    sum += passiveValue(s, p, ctx);
  }
  return sum;
}

function passiveValue(s: CombatState, p: EvoPassive, ctx: EvoCtx): number {
  const step = p.step !== undefined ? evoNum(s, p.step, 1) : 0;
  const per = perValue(s, p.per, ctx);
  const grow = p.grow ? 1 + evoNum(s, p.grow.value) * perValue(s, p.grow.per, ctx) : 1;
  const raw = evoNum(s, p.value) * (step > 0 ? Math.floor(per / step + 1e-9) : per) * grow;
  return p.max !== undefined ? Math.min(evoNum(s, p.max), raw) : raw;
}

/** 처형선 (적 최대 체력 비율): 평타선 = 처형 특성 선 + execLine, 블록선 = execBlockLine (GDD 8-8 — 다른 색 선) */
export function evoExecLinesOf(s: CombatState): { basic: number; block: number } {
  const ex = s.params.abilityEffects.execute;
  const basic = (ex?.line ?? 0) + (ex || s.params.evo ? evoStat(s, 'execLine') : 0) + (ex && s.t4 ? t4ExecLineAdd(s) : 0);
  const block = s.params.evo ? evoStat(s, 'execBlockLine') : 0;
  return { basic: Math.min(1, Math.max(0, basic)), block: Math.min(1, Math.max(0, block)) };
}

/** 처형한 수 */
export function evoExecutes(s: CombatState): number {
  return s.evo?.executes ?? 0;
}

/** 처형 판정 (dealDamage 직전): 평타면 처형선 아래 = 남은 체력 전부, 강적·보스는 그 아래에서 모든 피해 ×eliteMult. 돌려주는 값 = 넣을 피해 */
export function evoDamageAdjust(s: CombatState, amount: number, basic: boolean): number {
  const ex = s.params.abilityEffects.execute;
  if (!ex || amount <= 0 || s.enemy.maxHp <= 0) return amount;
  const line = evoExecLinesOf(s).basic;
  if (s.enemy.hp > s.enemy.maxHp * line) return amount;
  if (isElite(s)) return amount * ex.eliteMult;
  if (!basic) return amount;
  if (s.evo) {
    s.evo.executes++;
    proc(s, EXECUTE_TEXT, s.enemy.hp);
    fire(s, 'kill', emptyCtx());
  }
  return Math.max(amount, s.enemy.hp + 1);
}

/** 특수 블록을 지금 쓸 수 있는가 (처형 블록 = 블록 처형선 아래 · 강적·보스 아님) */
export function evoSpecialUsable(s: CombatState, b: Block | undefined): boolean {
  const d = evoSpecialOf(s.params, b?.traitId);
  if (!d) return false;
  if (d.need && !needsOk(s, d.need, emptyCtx())) return false; // C.515 추파카브라 '저장된 피해가 있을 때'
  if (d.usable === 'execBlock') {
    const line = evoExecLinesOf(s).block;
    return !isElite(s) && line > 0 && s.enemy.hp <= s.enemy.maxHp * line;
  }
  return true;
}

/** 특수 블록이 꺼진 이유 (C.508 점검C 8 — 화면 안내): line0 = 블록 처형선 0 · elite = 강적·보스 · above = 적 체력이 선 위 · need = 데이터 조건(offNote, C.515). 켜져 있으면 null */
export function evoSpecialOffReason(s: CombatState, b: Block | undefined): 'line0' | 'elite' | 'above' | 'need' | null {
  const d = evoSpecialOf(s.params, b?.traitId);
  if (!d || evoSpecialUsable(s, b)) return null;
  if (d.need && !needsOk(s, d.need, emptyCtx())) return 'need';
  if (d.usable !== 'execBlock') return null;
  if (evoExecLinesOf(s).block <= 0) return 'line0';
  return isElite(s) ? 'elite' : 'above';
}

/** 특수 블록 놓기 (maxOnBar 를 넘으면 안 놓음). force = 바가 가득이면 맨 오른쪽 옛 블록(고정 칸 아님)을 밀어낸다 */
function spawnSpecial(s: CombatState, id: string, force = false): boolean {
  const d = s.params.evo?.ability.specials?.[id];
  if (!d) return false;
  if (d.maxOnBar !== undefined && s.tray.filter((b) => specialIdOf(b) === id).length >= evoNum(s, d.maxOnBar, Infinity)) return false;
  if (force && s.tray.length >= s.params.trayCapacity) {
    for (let i = s.tray.length - 1; i >= 0; i--) {
      if (s.tray[i]!.fixed) continue;
      s.tray.splice(i, 1);
      break;
    }
  }
  return api().place(s, { kind: 'skill', traitId: EVO_TRAIT_PREFIX + id, family: null, element: null, solo: true }) !== null;
}

/** 특수 블록 쓰기 (바의 index): keep 이 아니면 바에서 빠지고 special 규칙. auto = 능력이 대신 누름(해방 끝 자동 사용 등) */
export function useEvoSpecial(s: CombatState, index: number, auto = false): boolean {
  const b = s.tray[index];
  const d = evoSpecialOf(s.params, b?.traitId);
  if (!b || !d || !s.evo) return false;
  if (!evoSpecialUsable(s, b)) return false;
  if (!d.keep) s.tray.splice(index, 1);
  if (!auto) api().addGauge(s, s.params.liberationGaugePerBlock);
  fire(s, 'special', { ...emptyCtx(), kind: 'special', special: d.id, block: b });
  if (s.evo) s.evo.lastBlock = { kind: 'special', chain: 1, element: d.element ?? null };
  return true;
}

/** 원정으로 넘길 carry 스택 (이번 전투 끝 값) */
export function evoCarryOut(s: CombatState): Record<string, number> | null {
  const ev = s.params.evo;
  if (!ev || !s.evo) return null;
  const out: Record<string, number> = {};
  for (const [name, d] of Object.entries(ev.ability.stacks ?? {})) if (d.carry) out[name] = s.evo.stacks[name]?.n ?? 0;
  return Object.keys(out).length > 0 ? out : null;
}

/** 런 로그 발동 횟수 (abilityProcs 에 evo:<글자> 로 합친다) */
export function evoProcsOf(s: CombatState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(s.evo?.procs ?? {})) out[`evo:${k}`] = v;
  return out;
}

/** 화면 네모(스택 표시): 정의에 mark 가 있는 스택·버프·충전.
 *  type·max·effects (C.508 점검C 7): 무엇인지(개수·%·회)·상한·그 스택/버프로 지금 붙은 효과(passives 의 per 가 이 칸인 것) — 네모 설명 창이 읽는다 */
export interface EvoMarkInfo {
  key: string;
  on: 'self' | 'foe';
  icon: string;
  name: PerFaction<string> | string;
  value: number;
  seconds: number | null;
  type: 'stack' | 'buff' | 'charge';
  max: number | null;
  effects: { stat: EvoStat; value: number }[];
}

export function evoMarksOf(s: CombatState): EvoMarkInfo[] {
  const ev = s.params.evo;
  const st = s.evo;
  if (!ev || !st) return [];
  const out: EvoMarkInfo[] = [];
  const ts = s.params.tickSeconds;
  const ctx = emptyCtx();
  const effectsOf = (src: string) => (ev.ability.passives ?? [])
    .filter((p) => (Array.isArray(p.per) ? p.per : [p.per]).includes(src as EvoSource) && whenOk(s, p.when) && needsOk(s, p.need, ctx))
    .map((p) => ({ stat: p.stat, value: passiveValue(s, p, ctx) }))
    .filter((e) => e.value !== 0);
  for (const [name, d] of Object.entries(ev.ability.stacks ?? {})) {
    const x = st.stacks[name];
    if (!d.mark || !x || x.n <= 0) continue;
    const left = x.exp && x.exp.length > 0 ? (x.exp[x.exp.length - 1]! - s.tick) * ts : null;
    const max = stackMax(s, name);
    const r = (n: number) => (d.maxPer ? Math.round(n) : n); // 체력 단위 저장(maxPer — C.515 추파카브라)은 정수로
    out.push({ key: `evo-s-${name}`, on: d.on ?? 'self', icon: d.mark.icon, name: d.mark.name, value: d.maxPer ? Math.round(x.n) : Math.round(x.n * 10) / 10, seconds: left, type: 'stack', max: Number.isFinite(max) ? r(max) : null, effects: effectsOf(`stack:${name}`) });
  }
  for (const [name, d] of Object.entries(ev.ability.buffs ?? {})) {
    const b = st.buffs[name];
    if (!d.mark || !b || b.until <= s.tick) continue;
    out.push({ key: `evo-b-${name}`, on: d.on ?? 'self', icon: d.mark.icon, name: d.mark.name, value: b.value, seconds: (b.until - s.tick) * ts, type: 'buff', max: null, effects: effectsOf(`buff:${name}`) });
  }
  for (const [name, d] of Object.entries(ev.ability.charges ?? {})) {
    const c = st.charges[name];
    if (!d.mark || !c || c.n <= 0) continue;
    const max = d.max !== undefined ? evoNum(s, d.max, Infinity) : Infinity;
    out.push({ key: `evo-c-${name}`, on: 'self', icon: d.mark.icon, name: d.mark.name, value: c.n, seconds: null, type: 'charge', max: Number.isFinite(max) ? max : null, effects: effectsOf(`charge:${name}`) });
  }
  // 다음 블록 강제 대기 (C.515 비보라): 횟수 네모
  const fm = ev.ability.forceNextMark;
  if (fm && st.forceNext && st.forceNext.n > 0) out.push({ key: 'evo-f-next', on: 'self', icon: fm.icon, name: fm.name, value: st.forceNext.n, seconds: null, type: 'charge', max: null, effects: [] });
  return out;
}

/** 이 행동에 쓰는 action 종류 목록 (테스트·점검용) */
export function evoActionsOf(p: CombatParams): EvoAction['act'][] {
  return (p.evo?.ability.rules ?? []).flatMap((r) => r.do.map((a) => a.act));
}

/** 속성이 바뀌는 진화체 전용 고유 블록(C.808 t-prism)의 지금 속성: 고유 능력 ability.prism 이 정한다(종족 분기 없음 — 데이터). 없으면 null */
export function evoPrismElement(s: Pick<CombatState, 'params' | 'evo'>): string | null {
  const pr = s.params.evo?.ability.prism;
  if (!pr || pr.order.length === 0) return null;
  const st = s.evo?.stacks ?? {};
  if (pr.stack) return pr.order[Math.min(Math.max(0, Math.floor(st[pr.stack]?.n ?? 0)), pr.order.length - 1)] ?? null;
  if (pr.lights) {
    const unlit = pr.order.find((el) => { const k = pr.lights![el]; return !k || (st[k]?.n ?? 0) <= 0; });
    return unlit ?? s.evo?.prismLast ?? pr.order[pr.order.length - 1] ?? null;
  }
  return pr.order[0] ?? null;
}

/** 블록을 쓴 뒤 (C.808): 빛깔 속성 블록이면 '마지막에 켠 빛깔'로 기억 */
export function evoPrismNote(s: Pick<CombatState, 'params' | 'evo'>, element: string | null): void {
  const pr = s.params.evo?.ability.prism;
  if (pr?.lights && s.evo && element && pr.lights[element]) s.evo.prismLast = element;
}

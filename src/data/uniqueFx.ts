// 고유 효과 데이터 (GDD 9-1 전설 고유 효과 · 11-3 칭호 효과): 전설 장비(gear.json legends[].unique)와 칭호(titles.json effects)가 같은 효과 종류를 쓴다.
// 종족·장비·칭호 id 를 모른다 — 종류(kind)와 수치만. 전투에서 하는 일은 engine/combat/legendUnique.ts. 수치는 모두 provisional(pct = %)
import { STAT_IDS, type StatId } from './schema';
import { isRace, type RaceId } from './enemies/races';
import { undoPatchedFx } from '../config/patch/runtime';

/** 이 효과가 꺼지는 전투 (tower = 도전의 탑, rank = 번호 쟁탈전) */
export const FX_CONTEXTS = ['tower', 'rank'] as const;
export type FxContext = (typeof FX_CONTEXTS)[number];

export type UniqueFx =
  /** 능력치 하나 +pct% (내 능력치 기준 — 장비 % 줄과 같은 합에 더함) */
  | { kind: 'stat'; stat: StatId; pct: number }
  /** 올스탯 +pct% = 체력·힘·지능·방어·정신력 (공격속도·블록속도는 따로 — engine/gear GEAR_OPTION_STATS) */
  | { kind: 'statAll'; pct: number }
  /** 내가 주는 피해 +pct% */
  | { kind: 'dealt'; pct: number }
  /** 적 강공격 피해 −pct% */
  | { kind: 'heavyTaken'; pct: number }
  /** 그 종족에게 받는 피해 −pct% */
  | { kind: 'raceTaken'; race: RaceId; pct: number }
  /** 그 종족에게 주는 피해 +pct% */
  | { kind: 'raceDealt'; race: RaceId; pct: number }
  /** 그 종족을 때리면 추가 데미지 pct% (7-3 추가 데미지 = 따로 한 번 더) */
  | { kind: 'raceExtra'; race: RaceId; pct: number }
  /** 리스크 게이지 오르는 양 −pct% */
  | { kind: 'riskGain'; pct: number }
  /** 리스크 게이지가 at 이하면 피해 +pct% */
  | { kind: 'riskLow'; at: number; pct: number }
  /** chain 체인 이상을 쓰면 다음 블록 피해 +pct% */
  | { kind: 'chainNext'; chain: number; pct: number }
  /** 회피율 +pct% (장비 회피 합 상한과 별도) */
  | { kind: 'dodge'; pct: number }
  /** 회피하면 seconds 초 동안 힘 +pct% (다시 회피하면 새로 셈, 안 겹침) */
  | { kind: 'evadePower'; pct: number; seconds: number }
  /** 공격속도 +pct% */
  | { kind: 'attackSpeed'; pct: number }
  /** 치명타가 터지면 고유 블록 1개 즉시 생성 (seconds 초에 한 번) */
  | { kind: 'critSpawn'; seconds: number }
  /** 맞을 때마다 피해 +pct% (그 전투 동안 최대 max 번) */
  | { kind: 'hurtRamp'; pct: number; max: number }
  /** 고유 블록이 아닌 블록 등장 확률 −pct% (폭주 블록 제외, 줄어든 몫은 고유 블록으로) */
  | { kind: 'ownShare'; pct: number }
  /** 블록을 쓸 때 pct% 확률로 한 번 더 나감 */
  | { kind: 'blockRepeat'; pct: number }
  /** 쓰러질 공격을 한 번 버티고 seconds 초 무적 (전투당 한 번, off = 꺼지는 전투) */
  | { kind: 'survive'; seconds: number; off: FxContext[] }
  /** 내가 주는 피해의 상성 배율: 불리 weak · 유리 strong */
  | { kind: 'matchup'; weak: number; strong: number }
  /** 해방 시간 +seconds 초 */
  | { kind: 'releaseSeconds'; seconds: number }
  /** 체력이 낮을수록 피해 증가, 최대 +pct% */
  | { kind: 'lowHp'; pct: number }
  /** 폭주 블록 확률 × mult */
  | { kind: 'voidMult'; mult: number }
  // ── 각인석 (GDD 9-1, C.995): 같은 효과를 여러 개 착용하면 확률·수치는 더하고, 시간·보호막은 새로 켜질 뿐 겹치지 않는다 ──
  /** 전투 시작 시 pct% 확률로 블록 1개 더 (100% 를 넘은 몫은 한 개 더 굴린다) */
  | { kind: 'startBlock'; pct: number }
  /** 타격 시 pct% 확률로 최대 체력 heal% 회복 */
  | { kind: 'hitHeal'; pct: number; heal: number }
  /** 피격 시 pct% 확률로 블록 1개 */
  | { kind: 'hurtBlock'; pct: number }
  /** chain 체인 이상을 쓰면 최대 체력 pct% 보호막 (seconds 초) */
  | { kind: 'chainShield'; chain: number; pct: number; seconds: number }
  /** 치명타가 터지면 다음 블록 피해 +pct% */
  | { kind: 'critNext'; pct: number }
  /** 체력이 at% 이하면 받는 피해 −pct% */
  | { kind: 'lowTaken'; at: number; pct: number }
  /** 직전과 다른 블록을 쓰면 그 블록 피해 +pct% */
  | { kind: 'alternate'; pct: number }
  /** 폭주 블록을 쓰면 해방 게이지 +amount */
  | { kind: 'voidGauge'; amount: number }
  /** 해방하면 최대 체력 pct% 회복 */
  | { kind: 'releaseHeal'; pct: number }
  /** 전투 시작 후 seconds 초 동안 피해 +pct% */
  | { kind: 'opener'; pct: number; seconds: number }
  /** 모험 전투에서 이기면 컨디션 +amount (전투 밖 — 모험이 읽는다) */
  | { kind: 'winCondition'; amount: number }
  /** 모험 골드 +pct% (전투 밖 — 모험이 읽는다) */
  | { kind: 'goldGain'; pct: number }
  // ── 패치 툴 옵션 (GDD 9-1·17-5, C.1003): 아직 어떤 물건의 기본 효과도 아니다 ──
  /** seconds 초마다 최대 체력 heal% 회복 (여러 개면 저마다 돈다) */
  | { kind: 'tickHeal'; seconds: number; heal: number }
  /** 전투에서 이기면 최대 체력 pct% 회복 (이어지는 모험의 남은 체력) */
  | { kind: 'winHeal'; pct: number }
  /** 치명타 확률 +pct%p (장비 치명과 같은 합 — 일반 공격·블록 둘 다) */
  | { kind: 'crit'; pct: number }
  /** 치명타 피해 배율 +pct%p (각인석 치명 피해와 같은 합) */
  | { kind: 'critDamage'; pct: number };

export type UniqueFxKind = UniqueFx['kind'];

const pos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const pct = (o: Record<string, unknown>): string[] => (pos(o.pct) ? [] : ['pct: 양수']);
const race = (o: Record<string, unknown>): string[] => (isRace(o.race) ? [] : [`race: 없는 종족 ${String(o.race)}`]);

/** 종류마다 필요한 칸 (새 종류는 여기와 legendUnique.ts 에) */
const CHECK: Record<UniqueFxKind, (o: Record<string, unknown>) => string[]> = {
  stat: (o) => [...pct(o), ...((STAT_IDS as readonly unknown[]).includes(o.stat) ? [] : ['stat'])],
  statAll: pct, dealt: pct, heavyTaken: pct, riskGain: pct, dodge: pct, attackSpeed: pct, ownShare: pct, blockRepeat: pct, lowHp: pct,
  raceTaken: (o) => [...pct(o), ...race(o)], raceDealt: (o) => [...pct(o), ...race(o)], raceExtra: (o) => [...pct(o), ...race(o)],
  riskLow: (o) => [...pct(o), ...(pos(o.at) ? [] : ['at: 양수'])],
  chainNext: (o) => [...pct(o), ...(Number.isInteger(o.chain) && (o.chain as number) >= 1 ? [] : ['chain: 1 이상 정수'])],
  evadePower: (o) => [...pct(o), ...(pos(o.seconds) ? [] : ['seconds: 양수'])],
  critSpawn: (o) => (pos(o.seconds) ? [] : ['seconds: 양수']),
  releaseSeconds: (o) => (pos(o.seconds) ? [] : ['seconds: 양수']),
  hurtRamp: (o) => [...pct(o), ...(Number.isInteger(o.max) && (o.max as number) >= 1 ? [] : ['max: 1 이상 정수'])],
  survive: (o) => [...(pos(o.seconds) ? [] : ['seconds: 양수']), ...(Array.isArray(o.off) && o.off.every((x) => (FX_CONTEXTS as readonly unknown[]).includes(x)) ? [] : [`off: ${FX_CONTEXTS.join(' | ')}`])],
  matchup: (o) => (pos(o.weak) && pos(o.strong) ? [] : ['weak·strong: 양수']),
  voidMult: (o) => (pos(o.mult) ? [] : ['mult: 양수']),
  startBlock: pct, hurtBlock: pct, critNext: pct, alternate: pct, releaseHeal: pct, goldGain: pct,
  hitHeal: (o) => [...pct(o), ...(pos(o.heal) ? [] : ['heal: 양수'])],
  chainShield: (o) => [...pct(o), ...(pos(o.seconds) ? [] : ['seconds: 양수']), ...(Number.isInteger(o.chain) && (o.chain as number) >= 1 ? [] : ['chain: 1 이상 정수'])],
  lowTaken: (o) => [...pct(o), ...(pos(o.at) ? [] : ['at: 양수'])],
  opener: (o) => [...pct(o), ...(pos(o.seconds) ? [] : ['seconds: 양수'])],
  voidGauge: (o) => (pos(o.amount) ? [] : ['amount: 양수']),
  winCondition: (o) => (pos(o.amount) ? [] : ['amount: 양수']),
  tickHeal: (o) => [...(pos(o.seconds) ? [] : ['seconds: 양수']), ...(pos(o.heal) ? [] : ['heal: 양수'])],
  winHeal: pct, crit: pct, critDamage: pct,
};
export const UNIQUE_FX_KINDS = Object.keys(CHECK) as readonly UniqueFxKind[];
/** 효과 한 줄에서 틀린 것 (없으면 빈 목록) */
export function uniqueFxErrors(r: unknown): string[] {
  const o = r as Record<string, unknown> | null;
  const check = Object.prototype.hasOwnProperty.call(CHECK, o?.kind as string) ? CHECK[o!.kind as UniqueFxKind] : undefined;
  return check ? check(o!) : [`없는 종류 ${String(o?.kind)}`];
}

/** 효과 목록 검증 (빈 목록 허용). where = 오류 글자에 쓸 자리 */
export function parseUniqueFx(raw: unknown, where: string): readonly UniqueFx[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error(`고유 효과 데이터 오류 (${where}): 목록이 아니다`);
  for (const r of raw as Record<string, unknown>[]) {
    const errors = uniqueFxErrors(r);
    if (errors.length > 0) throw new Error(`고유 효과 데이터 오류 (${where} ${String(r?.kind)}): ${errors.join(', ')}`);
  }
  return raw as UniqueFx[];
}

/** 데이터에서 효과 목록을 읽는다: 패치 툴이 고친 목록이 틀렸으면 게임을 멈추지 않고 그 목록만 고치기 전으로 (C.1003). 데이터 자체가 틀렸으면 그대로 던진다 */
export function readUniqueFx(raw: unknown, where: string): readonly UniqueFx[] {
  try {
    return parseUniqueFx(raw, where);
  } catch (e) {
    if (!undoPatchedFx(raw)) throw e;
    return parseUniqueFx(raw, where);
  }
}

/** 리스크 게이지 오르는 양 배율 (riskGain 합) */
export const riskGainMultOf = (list: readonly UniqueFx[] | undefined): number => Math.max(0, 1 - (list ?? []).reduce((a, f) => a + (f.kind === 'riskGain' ? f.pct / 100 : 0), 0));

/** 전투가 아니라 모험이 읽는 효과 (전투 수치 params.unique 에는 싣지 않는다) */
const TRIP_KINDS: ReadonlySet<UniqueFxKind> = new Set(['winCondition', 'goldGain']);
export const isTripFx = (f: UniqueFx): boolean => TRIP_KINDS.has(f.kind);
/** 능력치·치명처럼 장비 합계 칸에 더하는 효과 (engine/gear addUniqueFx — 전투 고유 효과 목록에는 싣지 않는다) */
const CARRY_KINDS: ReadonlySet<UniqueFxKind> = new Set(['stat', 'statAll', 'crit', 'critDamage']);
export const isCarryFx = (f: UniqueFx): boolean => CARRY_KINDS.has(f.kind);
/** 모험 골드 배율 (goldGain 합) */
export const goldGainMultOf = (list: readonly UniqueFx[] | undefined): number => 1 + (list ?? []).reduce((a, f) => a + (f.kind === 'goldGain' ? f.pct / 100 : 0), 0);
/** 모험 전투에서 이길 때 오르는 컨디션 (winCondition 합) */
export const winConditionOf = (list: readonly UniqueFx[] | undefined): number => (list ?? []).reduce((a, f) => a + (f.kind === 'winCondition' ? f.amount : 0), 0);

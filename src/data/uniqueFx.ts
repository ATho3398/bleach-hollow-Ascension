// 고유 효과 데이터 (GDD 9-1 전설 고유 효과 · 11-3 칭호 효과): 전설 장비(gear.json legends[].unique)와 칭호(titles.json effects)가 같은 효과 종류를 쓴다.
// 종족·장비·칭호 id 를 모른다 — 종류(kind)와 수치만. 전투에서 하는 일은 engine/combat/legendUnique.ts. 수치는 모두 provisional(pct = %)
import { STAT_IDS, type StatId } from './schema';
import { isRace, type RaceId } from './enemies/races';

/** 이 효과가 꺼지는 전투 (tower = 도전의 탑, rank = 번호 쟁탈전) */
export const FX_CONTEXTS = ['tower', 'rank'] as const;
export type FxContext = (typeof FX_CONTEXTS)[number];

export type UniqueFx =
  /** 능력치 하나 +pct% (내 능력치 기준 — 장비 % 줄과 같은 합에 더함) */
  | { kind: 'stat'; stat: StatId; pct: number }
  /** 모든 능력치 +pct% */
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
  | { kind: 'goldGain'; pct: number };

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
};

/** 효과 목록 검증 (빈 목록 허용). where = 오류 글자에 쓸 자리 */
export function parseUniqueFx(raw: unknown, where: string): readonly UniqueFx[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error(`고유 효과 데이터 오류 (${where}): 목록이 아니다`);
  for (const r of raw as Record<string, unknown>[]) {
    const check = CHECK[r?.kind as UniqueFxKind];
    const errors = check ? check(r) : [`없는 종류 ${String(r?.kind)}`];
    if (errors.length > 0) throw new Error(`고유 효과 데이터 오류 (${where} ${String(r?.kind)}): ${errors.join(', ')}`);
  }
  return raw as UniqueFx[];
}

/** 리스크 게이지 오르는 양 배율 (riskGain 합) */
export const riskGainMultOf = (list: readonly UniqueFx[] | undefined): number => Math.max(0, 1 - (list ?? []).reduce((a, f) => a + (f.kind === 'riskGain' ? f.pct / 100 : 0), 0));

/** 전투가 아니라 모험이 읽는 효과 (전투 수치 params.unique 에는 싣지 않는다) */
const TRIP_KINDS: ReadonlySet<UniqueFxKind> = new Set(['winCondition', 'goldGain']);
export const isTripFx = (f: UniqueFx): boolean => TRIP_KINDS.has(f.kind);
/** 모험 골드 배율 (goldGain 합) */
export const goldGainMultOf = (list: readonly UniqueFx[] | undefined): number => 1 + (list ?? []).reduce((a, f) => a + (f.kind === 'goldGain' ? f.pct / 100 : 0), 0);
/** 모험 전투에서 이길 때 오르는 컨디션 (winCondition 합) */
export const winConditionOf = (list: readonly UniqueFx[] | undefined): number => (list ?? []).reduce((a, f) => a + (f.kind === 'winCondition' ? f.amount : 0), 0);

// 환생 (GDD 22-1·22-7). 종족 무관 순수 로직: 환생 횟수·누적 계승 노력치·★ 표시·이어지는 블록.
// 세이브 전체를 바꾸는 일(초기화·남김·보상·런 로그)은 game.ts performRebirth 가 이 모듈을 써서 한다. 문구는 종족 설정 rebirth.
import { BALANCE } from '../config/balance';
import { STAT_IDS, type Stats } from '../data/schema';
import { isBasicBlockTrait, isMainSlot, tidySlots, type BuildState } from './absorb/build';
import { isFormOnlyTrait } from '../data/traits';
import { evCapsOf, zeroStats, type EvolutionState } from './evolution';

const RB = BALANCE.provisional.rebirth;

/** 저장 구조(SaveData.rebirth, 형식 20) */
export interface RebirthState {
  /** 지금까지 환생한 횟수 */
  count: number;
  /** 누적 계승 노력치 (소수 그대로 쌓는다). 새 생은 이 값의 정수 부분을 받는다 */
  carry: Stats;
  /** 환생으로 오른 4단계 노력치 총 상한 몫, 능력치별 누적 정수 (GDD 8-1·11-4 v6.584, C.870 — 형식 139). 합이 총 상한에 더해진다 */
  evCapBonus: Stats;
}

export function newRebirthState(): RebirthState {
  return { count: 0, carry: zeroStats(), evCapBonus: zeroStats() };
}

/** 정수 total 을 가중치 비율로 나눈다 (큰 나머지 순 — 합이 정확히 total). 가중치가 모두 0 이면 똑같이 */
export function splitByWeight(total: number, weight: Partial<Stats>): Stats {
  const w = STAT_IDS.map((k) => Math.max(0, weight[k] ?? 0));
  const sum = w.reduce((a, b) => a + b, 0);
  const share = sum > 0 ? w.map((x) => (total * x) / sum) : STAT_IDS.map(() => total / STAT_IDS.length);
  const out = zeroStats();
  STAT_IDS.forEach((k, i) => { out[k] = Math.floor(share[i]! + 1e-9); });
  let left = total - STAT_IDS.reduce((a, k) => a + out[k], 0);
  const order = STAT_IDS.map((k, i) => ({ k, r: share[i]! - out[k] })).sort((a, b) => b.r - a.r);
  for (let i = 0; left > 0 && order.length; i = (i + 1) % order.length, left--) out[order[i]!.k] += 1;
  return out;
}

/** 옛 세이브(C.679 '환생마다 +340')의 누적 몫을 능력치별로 이어 쓰기: min(횟수, 5) × 340 을 똑같이 나눈다 (종족값을 몰라 같은 비율) */
export function legacyEvCapBonus(count: number): Stats {
  return splitByWeight(Math.min(RB.evCapRebirthMax, Math.max(0, Math.floor(count))) * RB.evCapPerRebirth, {});
}

/** 능력치별 1회 최대 몫 = 340 을 4단계 능력치 하나 상한(999 − 종족값) 비율로 나눈 정수 (합 = 340) */
export function evCapGainMax(e: EvolutionState): Stats {
  return splitByWeight(RB.evCapPerRebirth, evCapsOf(e).perStatOf);
}

/**
 * 이번 환생으로 오르는 노력치 상한 몫, 능력치별 (GDD 8-1·11-4 v6.584, C.870 — 사용자 2026-12-14 "내가 쌓은 노력치 비례해서 상한도 늘어나는 시스템임"):
 * 최대 몫 × min(1, 이번 생 그 능력치 노력치(계승분 포함) ÷ 그 능력치 몫 상한(총 상한 × 같은 비율)), 내림. 다 찍으면 최대 몫 그대로(합 340). 이미 5회 환생했으면 0.
 */
export function rebirthEvCapGain(state: Pick<RebirthState, 'count'>, e: EvolutionState): Stats {
  const out = zeroStats();
  if (state.count >= RB.evCapRebirthMax) return out;
  const caps = evCapsOf(e);
  const max = evCapGainMax(e);
  const room = splitByWeight(caps.total, caps.perStatOf);
  for (const k of STAT_IDS) {
    const have = e.ev[k] + (e.carry?.[k] ?? 0);
    const fill = room[k] > 0 ? Math.min(1, have / room[k]) : 0;
    out[k] = fill >= 1 ? max[k] : Math.floor(max[k] * fill + 1e-9);
  }
  return out;
}

/** 능력치별 상한 몫 합 */
export function statSum(v: Stats): number {
  return STAT_IDS.reduce((a, k) => a + v[k], 0);
}

const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

/** 저장된 값 정리 (모르는 값·음수 보정) */
export function sanitizeRebirth(raw: unknown): RebirthState {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof RebirthState, unknown>>;
  const c = (typeof r.carry === 'object' && r.carry !== null ? r.carry : {}) as Partial<Record<string, unknown>>;
  const carry = zeroStats();
  for (const s of STAT_IDS) carry[s] = nonNeg(c[s]);
  const count = Math.floor(nonNeg(r.count));
  const b = r.evCapBonus;
  let evCapBonus: Stats;
  if (typeof b === 'object' && b !== null) {
    evCapBonus = zeroStats();
    for (const s of STAT_IDS) evCapBonus[s] = Math.floor(nonNeg((b as Record<string, unknown>)[s]));
  } else evCapBonus = legacyEvCapBonus(count); // 칸이 없는 옛 값: 횟수 × 340 을 똑같이 나눠 이어 쓰기
  return { count, carry, evCapBonus };
}

/** 환생할 수 있는 단계인가 (5단계 이상) */
export function canRebirth(e: Pick<EvolutionState, 'tierIndex'>): boolean {
  return e.tierIndex >= RB.minTierIndex;
}

/** 환생 직전 노력치(이번 생 노력치 + 이번 생 계승분)의 evCarryRate 를 누적에 더한 값. 누적 상한 없음 */
export function nextCarry(state: Pick<RebirthState, 'carry'>, e: Pick<EvolutionState, 'ev' | 'carry'>): Stats {
  const out = zeroStats();
  for (const s of STAT_IDS) out[s] = state.carry[s] + (e.ev[s] + (e.carry?.[s] ?? 0)) * RB.evCarryRate;
  return out;
}

/** 새 생이 받는 계승 노력치 (정수 부분) */
export function startingCarry(carry: Stats): Stats {
  const out = zeroStats();
  for (const s of STAT_IDS) out[s] = Math.floor(carry[s] + 1e-9);
  return out;
}

/** 이름 옆 환생 표시: 0회 '', 1~4회 ★ 를 횟수만큼, 5회부터 ★ + 숫자 (예 ★7) */
export function rebirthStars(count: number): string {
  if (count <= 0) return '';
  return count < RB.starsUpTo ? '★'.repeat(count) : `★${count}`;
}

/** 이어지는 블록인가: 진화체 전용(C.808)·노멀 블록(새 몸도 처음부터 가진다)은 옮겨 적지 않는다 */
function inheritable(id: string): boolean {
  return !isFormOnlyTrait(id) && !isBasicBlockTrait(id);
}

/** 이어지는 블록 = 장착(슬롯 순서) + 보유한 흡수 블록 전부, 중복 없음 (GDD 11-4 v6.580, C.866 — 고르기 없음) */
export function inheritableTraits(build: Pick<BuildState, 'slots'> & Partial<Pick<BuildState, 'owned'>>): string[] {
  return [...new Set([...build.slots, ...(build.owned ?? [])].filter((id): id is string => id !== null && inheritable(id)))];
}

/**
 * 환생 뒤 블록 (GDD 11-4 v6.580, C.866 — 사용자 2026-12-14 "환생할 떄, 가지고 갈 블록 이거 없애. 걍 내가 지금까지 먹은건 다 강화되있는거임"):
 * 흡수한 블록(보유 전부)과 속성 강화 횟수가 전부 이어진다. 진화체 전용·노멀 메인 블록은 빠지고 1번 칸 잠금(main)은 풀린다(1단계엔 진화체가 없다).
 * 메인 칸이 빠져 서브 칸(absorb.slotCount)만 남고, 장착하던 블록을 칸 순서대로 앞에서부터 채운다 — 넘치는 블록은 보유 목록에 남는다.
 */
export function rebirthBuild(build: BuildState): BuildState {
  const n = BALANCE.absorb.slotCount;
  const subs = isMainSlot(build, 0) ? [...build.slots.slice(1), build.slots[0]!] : build.slots; // 서브 칸 자리 그대로, 메인이던 블록은 맨 뒤
  const equipped = [...new Set(subs.filter((id): id is string => id !== null && inheritable(id)))].slice(0, n);
  const slots: (string | null)[] = Array.from({ length: n }, (_, i) => (subs[i] && equipped.includes(subs[i]!) ? subs[i]! : null));
  for (const id of equipped) if (!slots.includes(id)) slots[slots.indexOf(null)] = id;
  const blank = build.blank === undefined ? undefined : build.blank - (subs === build.slots ? 0 : 1); // 빈 블록은 환생해도 그 자리 (1단계 칸 안이고 비었을 때)
  const out: BuildState = {
    owned: build.owned.filter(inheritable),
    slots,
    equipOrder: (build.equipOrder ?? []).filter((id) => equipped.includes(id)),
    enhance: { ...(build.enhance ?? {}) },
    ...(blank !== undefined && slots[blank] === null ? { blank } : {}),
  };
  tidySlots(out); // 남는 서브 칸은 노멀 블록으로
  return out;
}

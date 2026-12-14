// 환생 (GDD 22-1·22-7). 종족 무관 순수 로직: 환생 횟수·누적 계승 노력치·★ 표시·이어지는 블록.
// 세이브 전체를 바꾸는 일(초기화·남김·보상·런 로그)은 game.ts performRebirth 가 이 모듈을 써서 한다. 문구는 종족 설정 rebirth.
import { BALANCE } from '../config/balance';
import { STAT_IDS, type Stats } from '../data/schema';
import { isBasicBlockTrait, type BuildState } from './absorb/build';
import { isFormOnlyTrait } from '../data/traits';
import { zeroStats, type EvolutionState } from './evolution';

const RB = BALANCE.provisional.rebirth;

/** 저장 구조(SaveData.rebirth, 형식 20) */
export interface RebirthState {
  /** 지금까지 환생한 횟수 */
  count: number;
  /** 누적 계승 노력치 (소수 그대로 쌓는다). 새 생은 이 값의 정수 부분을 받는다 */
  carry: Stats;
}

export function newRebirthState(): RebirthState {
  return { count: 0, carry: zeroStats() };
}

const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

/** 저장된 값 정리 (모르는 값·음수 보정) */
export function sanitizeRebirth(raw: unknown): RebirthState {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof RebirthState, unknown>>;
  const c = (typeof r.carry === 'object' && r.carry !== null ? r.carry : {}) as Partial<Record<string, unknown>>;
  const carry = zeroStats();
  for (const s of STAT_IDS) carry[s] = nonNeg(c[s]);
  return { count: Math.floor(nonNeg(r.count)), carry };
}

/** 환생할 수 있는 단계인가 (5단계 이상) */
export function canRebirth(e: Pick<EvolutionState, 'tierIndex'>): boolean {
  return e.tierIndex >= RB.minTierIndex;
}

/** 환생 직전 노력치(이번 생 노력치 + 이번 생 계승분)의 evCarryRate 를 누적에 더한 값. 누적 상한 없음 */
export function nextCarry(state: RebirthState, e: Pick<EvolutionState, 'ev' | 'carry'>): Stats {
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

/** 이어지는 블록인가: 진화체 전용·노멀 메인 블록(C.798·C.808)은 이어받지 않는다 */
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
 * 칸은 1단계 칸 수(absorb.slotCount)로 돌아가고, 장착하던 블록을 칸 순서대로 앞에서부터 채운다 — 넘치는 블록은 보유 목록에 남는다.
 */
export function rebirthBuild(build: BuildState): BuildState {
  const n = BALANCE.absorb.slotCount;
  const equipped = [...new Set(build.slots.filter((id): id is string => id !== null && inheritable(id)))].slice(0, n);
  const slots: (string | null)[] = Array.from({ length: n }, (_, i) => equipped[i] ?? null);
  return {
    owned: build.owned.filter(inheritable),
    slots,
    equipOrder: (build.equipOrder ?? []).filter((id) => equipped.includes(id)),
    enhance: { ...(build.enhance ?? {}) },
  };
}

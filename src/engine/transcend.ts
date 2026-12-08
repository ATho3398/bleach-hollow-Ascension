// 붕옥·초월자 (GDD 22-3·22-9): 종족 무관 공통 로직. 초월자 결정·보유 보너스·붕옥 게이지. 수치는 BALANCE.provisional.hogyoku.
import { BALANCE } from '../config/balance';
import type { AttackCategory } from '../data/schema';
import { comboKey, TRANSCENDENTS, type TranscendentDef } from '../data/transcendents';

const HX = BALANCE.provisional.hogyoku;

/** 합체 판정에 쓰는 한 캐릭터의 상태 (속성·공격 분류·히든 진화체 여부·환생 횟수 — 결정은 공격 분류만, 나머지는 기록·표시) */
export interface FusionInput {
  rebirths: number;
  hidden: boolean;
  elements: readonly string[];
  category: AttackCategory;
}

/** 이 두 캐릭터 조합의 초월자 (GDD 12-4 v6.037): 진화체 분류 조합(순서 무관) 하나에 초월자 하나. 두 캐릭터가 아니면 null */
export function transcendentForPair(chars: readonly Pick<FusionInput, 'category'>[], defs: readonly TranscendentDef[] = TRANSCENDENTS): TranscendentDef | null {
  if (chars.length !== 2) return null;
  const key = comboKey(chars[0]!.category, chars[1]!.category);
  return defs.find((d) => comboKey(d.combo[0], d.combo[1]) === key) ?? null;
}

/** 합체로 무엇이 되나: 그 조합의 초월자, 이미 가졌으면 null (합체 막힘 — 같은 초월자는 다시 안 나온다) */
export function decideTranscendent(chars: readonly Pick<FusionInput, 'category'>[], owned: readonly string[], defs: readonly TranscendentDef[] = TRANSCENDENTS): TranscendentDef | null {
  const def = transcendentForPair(chars, defs);
  return def && !owned.includes(def.id) ? def : null;
}

/** 모든 초월자를 모았나 */
export function allTranscendentsOwned(owned: readonly string[], defs: readonly TranscendentDef[] = TRANSCENDENTS): boolean {
  return defs.every((d) => owned.includes(d.id));
}

/** 슬롯 보너스 (GDD 12-4 v6.406, C.679) = 초월자 1종마다 전 능력치 +2%(최대 종 수만큼) — 능력치 999 위로도 얹힌다.
 *  전 능력치에 곱하는 배율의 + 부분 (0.05 = +5%). 옛 붕옥 강화 몫(강마다 +0.1%)은 C.679 에 삭제 → 붕옥 데미지(hogyokuDamageOf) */
export function slotStatBonus(transcendents: number, defs: readonly TranscendentDef[] = TRANSCENDENTS): { transcendents: number; total: number } {
  const tr = Math.round(Math.min(defs.length, Math.max(0, transcendents)) * HX.perTranscendentBonus * 1e6) / 1e6;
  return { transcendents: tr, total: tr };
}

/** 붕옥 데미지 (GDD 12-3 v6.406, C.679 — 사용자 지정): 세 트랙 강 수 합 × 1%(balance hogyoku.damagePerStep) = 내 피해 + 비율(곱). 150강 = 1.5(+150%) */
export function hogyokuDamageOf(tracks: Readonly<Partial<Record<string, number>>>, fused = false): number {
  const now = HX.trackIds.reduce((a, id) => a + Math.min(HX.trackMax, Math.max(0, Math.floor(tracks[id] ?? 0))), 0);
  // 합체 뒤 (GDD 12-3 v6.444, C.714 — 마스터AW 결정 '최고 기록 유지'): 합체 직전 = 세 트랙 모두 trackMax(합체 조건) → 그 값 아래로 안 떨어진다
  const sum = fused ? Math.max(now, HX.trackMax * HX.trackIds.length) : now;
  return Math.round(sum * HX.damagePerStep * 1e6) / 1e6;
}

/** 붕옥 강화 트랙 id = 재료 id (balance hogyoku.trackIds — 종족 무관) */
export type HogyokuTrackId = (typeof HX.trackIds)[number];
export const HOGYOKU_TRACK_IDS: readonly HogyokuTrackId[] = HX.trackIds;

/** 붕옥 개발 재료 3종 (GDD 12-3) — 트랙마다 강 수, 재료마다 개수 등에 같이 쓴다 */
export type HogyokuCost = Record<HogyokuTrackId, number>;

/** 트랙 track 을 n강(1~trackMax)으로 올리는 데 드는 그 트랙 재료 수 */
export function trackStepCost(track: HogyokuTrackId, n: number): number {
  void track; // 세 트랙 같은 식 (GDD 12-3 v6.016: n강 = n개) — 트랙마다 달라지면 여기서
  return Math.max(1, Math.floor(n)) * HX.costPerLevel;
}

/** 트랙 track 의 from+1 ~ to 강 재료 합 */
export function trackCostSum(track: HogyokuTrackId, from: number, to: number): number {
  let sum = 0;
  for (let n = Math.max(0, from) + 1; n <= Math.min(HX.trackMax, to); n++) sum += trackStepCost(track, n);
  return sum;
}

/** 개발 %(종합 해방도, 0~1) = 세 트랙 강 수 평균 ÷ trackMax */
export function hogyokuProgress(tracks: Readonly<HogyokuCost>): number {
  const ids = HOGYOKU_TRACK_IDS;
  const avg = ids.reduce((a, id) => a + Math.min(HX.trackMax, Math.max(0, tracks[id] ?? 0)), 0) / ids.length;
  return avg / HX.trackMax;
}

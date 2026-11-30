// 노력치 초기화권·노력치 책 (GDD 8-1 v6.266, C.581 — 사용자 2026-11-30 "노력치 초기화권. 노력치 -1짜리, -10짜리 만들고 사용할 때, 게이지랑 숫자 입력 중 선택해서
// 한번에 여러개 사용할 수 있게 하자. 그리고 노력치 책도 하나 만들고."): 종족 무관 엔진. 품목 이름 = 초기화권은 상점 데이터, 책은 종족 설정 evBookNames.
// 수치(한 장이 깎는 양·책 한 권 +n·값·보상 확률)는 balance provisional.evItems.
//  ① 초기화권: 고른 능력치 하나의 노력치를 step 깎는다 — 0 아래로 안 감, 상한 밖 몫(evFree)·환생 계승분은 안 깎는다(상한에 세는 노력치만).
//  ② 책: 그 능력치 노력치 +bookEv — 상한(능력치 하나·총, 4단계는 계승분 포함)을 넘겨서는 안 오른다. 흡수 배율(허우적·단계 배율)은 붙지 않는다.
//  한 번에 여러 개: 최대 = 가진 수와 '깎을 수 있는/올릴 수 있는 만큼'에 드는 개수 중 작은 것(마지막 한 개는 0·상한에서 멈춘다).
import { BALANCE } from '../config/balance';
import { STAT_IDS, type StatId } from '../data/schema';
import { effectiveCarry, evCapsOf, evCounted, evTotal, type EvolutionState } from './evolution/evolution';

const EX = BALANCE.provisional.evItems;

export const EV_RESET_IDS: readonly string[] = Object.keys(EX.resets);
export const EV_BOOK_PREFIX = 'ev-book-';
export const EV_BOOK_IDS: readonly string[] = STAT_IDS.map((s) => `${EV_BOOK_PREFIX}${s}`);
/** 가방(shared.items)에 쌓이는 노력치 품목 id 전부 */
export const EV_ITEM_IDS: readonly string[] = [...EV_RESET_IDS, ...EV_BOOK_IDS];

export type EvItem = { kind: 'reset'; id: string; step: number } | { kind: 'book'; id: string; stat: StatId; step: number };

export function evItemOf(id: string): EvItem | null {
  const r = EX.resets[id];
  if (r) return { kind: 'reset', id, step: r.step };
  if (id.startsWith(EV_BOOK_PREFIX)) {
    const stat = id.slice(EV_BOOK_PREFIX.length) as StatId;
    if ((STAT_IDS as readonly string[]).includes(stat)) return { kind: 'book', id, stat, step: EX.bookEv };
  }
  return null;
}

export function isEvItem(id: string): boolean {
  return evItemOf(id) !== null;
}

export function evBookId(stat: StatId): string {
  return `${EV_BOOK_PREFIX}${stat}`;
}

export function evResetPrice(id: string): number | null {
  return EX.resets[id]?.price ?? null;
}

const r2 = (v: number): number => Math.round(v * 100) / 100;

/** 그 능력치에서 깎을 수 있는 노력치 = 상한에 세는 노력치(ev − 상한 밖 몫). 계승분은 따로라 안 센다 */
export function evReducible(e: Pick<EvolutionState, 'ev' | 'evFree'>, stat: StatId): number {
  return evCounted(e)[stat];
}

/** 그 능력치에 더 올릴 수 있는 노력치 (책): 능력치 하나 상한·총 상한까지 남은 칸 — 4단계(withCarry)는 상한 안에 드는 계승분까지 센다 (addEv 와 같은 칸, 배율 없음) */
export function evRaisable(e: EvolutionState, stat: StatId): number {
  const cap = evCapsOf(e);
  const counted = evCounted(e);
  const carry = cap.withCarry && !e.customStats ? effectiveCarry(e) : null;
  const carryOf = (s: StatId) => Math.max(0, carry?.[s] ?? 0);
  const carryPos = STAT_IDS.reduce((a, s) => a + carryOf(s), 0);
  return r2(Math.max(0, Math.min(cap.perStatOf[stat] - counted[stat] - carryOf(stat), cap.total - evTotal(counted) - carryPos)));
}

/** 한 번에 쓸 수 있는 최대 개수: 가진 수와 '깎을 수 있는/올릴 수 있는 만큼'에 드는 개수(올림 — 마지막 한 개는 0·상한에서 멈춘다) 중 작은 것 */
export function evItemMaxUse(e: EvolutionState, id: string, stat: StatId, owned: number): number {
  const it = evItemOf(id);
  if (!it || owned <= 0) return 0;
  const s = it.kind === 'book' ? it.stat : stat;
  const room = it.kind === 'book' ? evRaisable(e, s) : evReducible(e, s);
  return Math.max(0, Math.min(Math.floor(owned), Math.ceil(room / it.step - 1e-9)));
}

/** 쓰면 바뀌는 노력치 (부호 있음: 초기화권 음수, 책 양수). count 는 0~최대로 자른다 */
export function evItemDelta(e: EvolutionState, id: string, stat: StatId, count: number): number {
  const it = evItemOf(id);
  if (!it || count <= 0) return 0;
  const s = it.kind === 'book' ? it.stat : stat;
  if (it.kind === 'book') return r2(Math.min(evRaisable(e, s), count * it.step));
  return -r2(Math.min(evReducible(e, s), count * it.step));
}

/** 노력치에 반영한다 (가진 수·기록은 부르는 쪽). 실제로 바뀐 양(부호 있음)을 돌려준다 */
export function applyEvItem(e: EvolutionState, id: string, stat: StatId, count: number): number {
  const it = evItemOf(id);
  if (!it) return 0;
  const s = it.kind === 'book' ? it.stat : stat;
  const d = evItemDelta(e, id, s, count);
  if (d !== 0) e.ev[s] = r2(Math.max(0, e.ev[s] + d));
  return d;
}

/** 승리 보상 책 굴림 (보스전·토벌전, provisional drops): 붙으면 책 품목 id, 아니면 null. rand 두 번(붙나·어느 능력치) */
export function rollEvBook(source: 'bossRush' | 'raid', rand: () => number): string | null {
  const p = EX.drops[source] ?? 0;
  if (!(rand() < p)) return null;
  const stat = STAT_IDS[Math.min(STAT_IDS.length - 1, Math.floor(rand() * STAT_IDS.length))]!;
  return evBookId(stat);
}

/** 우라하라 '노력치 책' 품목: 무작위 책 1권 (능력치 무작위) */
export function randomEvBook(rand: () => number): string {
  return evBookId(STAT_IDS[Math.min(STAT_IDS.length - 1, Math.floor(rand() * STAT_IDS.length))]!);
}

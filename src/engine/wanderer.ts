// 우라하라 (GDD 5-5, C.549): 자유 모험에서 길 한 칸에 들어설 때마다 낮은 확률로 마주치는 방문 상인 — 마주친 순간부터 15분(실제 시간) 시장에 와 있다. 종족 무관 —
// 확률·머무는 시간·티어·등급표·가격은 balance.ts provisional.wanderer, 품목(이름·등급·효과 종류)은 src/data/shop/wanderer.json.
// 티어는 화면에 보이지 않는다(파는 품목 등급만 달라진다). 여기는 판정만 — 세이브·런 로그 기록은 game.ts·shop.ts 가 한다.
import { BALANCE } from '../config/balance';
import { createRng, nextFloat } from './rng';
import { WANDERER_GRADES, WANDERER_ITEMS, type WandererGrade } from '../data/shop';

const WX = BALANCE.provisional.wanderer;

/** 상인이 펼친 품목 한 칸 */
export interface WandererStockItem {
  itemId: string;
  price: number;
  /** 이미 샀나 (한 칸에 1개) */
  sold: boolean;
}

/** 지금 시장에 와 있는 상인 */
export interface WandererVisit {
  /** 마주친(온) 실제 시각 (ms) — 떠나는 시각 = at + stayMinutes 분 (wandererLeaveAt) */
  at: number;
  /** 마주친 원정의 runId (테스트 패널로 부르면 0) */
  runId: number;
  /** 숨은 티어 1~4 (화면에 안 보임) */
  tier: number;
  stock: WandererStockItem[];
  /** 처음 마주친 방문 (GDD 5-5 v6.333, C.618): 품목 고정(provisional.wanderer.firstVisit)·모두 반값 — 값은 stock[].price 에 이미 깎아 둔다 */
  first?: true;
}

/** 슬롯 공유 상인 상태 (세이브 shared.wanderer, 형식 99 — 옛 lapsSince 는 C.549 에 삭제) */
export interface WandererState {
  visit: WandererVisit | null;
  /** 우라하라를 한 번이라도 마주쳤나 (형식 109, C.618 — 첫 방문 고정·반값·안내는 이것이 false 일 때 한 번) */
  met: boolean;
}

export function newWandererState(): WandererState {
  return { visit: null, met: false };
}

/** 머무는 시간 (ms) */
export function wandererStayMs(): number {
  return WX.stayMinutes * 60_000;
}

/** 떠나는 시각 (ms) */
export function wandererLeaveAt(visit: Pick<WandererVisit, 'at'>): number {
  return visit.at + wandererStayMs();
}

/** 앞선 기기 시계에서 만난 방문인가 — 시계를 되돌리면 머무는 시간보다 더 뒤에 온 것이 된다. 떠난 것으로 친다 */
export function wandererFromFuture(visit: Pick<WandererVisit, 'at'>, nowMs: number): boolean {
  return visit.at - nowMs > wandererStayMs();
}

/** 지금 와 있나: 방문이 있고 떠날 시각 전 */
export function wandererHereAt(state: WandererState, nowMs: number): boolean {
  return state.visit !== null && nowMs < wandererLeaveAt(state.visit) && !wandererFromFuture(state.visit, nowMs);
}

/** 남은 시간 (ms, 와 있지 않으면 0) */
export function wandererRemainingMs(state: WandererState, nowMs: number): number {
  return state.visit ? Math.max(0, wandererLeaveAt(state.visit) - nowMs) : 0;
}

/** 남은 시간 'mm:ss' (초 올림 — 15:00 에서 시작해 00:01 다음 사라짐) */
export function wandererClock(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

/** 이 바퀴에서 칸 하나에 들어설 때 마주칠 확률: 1~2바퀴 meetChance, meetFromLap 바퀴부터 meetChanceFromLap3. chanceMult = 펫 seekWanderer 배율(없으면 1), 최대 1 */
export function wandererMeetChance(lap: number, chanceMult = 1): number {
  const base = lap >= WX.meetFromLap ? WX.meetChanceFromLap3 : WX.meetChance;
  return Math.max(0, Math.min(1, base * chanceMult));
}

/** 원정 전용 난수 (재현 가능): 원정 시드·바퀴·칸 → 그 칸의 굴림 난수. salt 로 마주침 판정(0)과 품목 뽑기(1)를 나눈다 */
export function wandererCellRng(seed: number, lap: number, cell: number, salt = 0): () => number {
  const mix = (seed ^ 0x5eed77a1 ^ Math.imul(lap + 1, 0x9e3779b1) ^ Math.imul(cell + 1, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35)) >>> 0;
  const rng = createRng(mix);
  nextFloat(rng); // 첫 값은 버린다 (가까운 시드끼리 첫 값이 닮지 않게)
  return () => nextFloat(rng);
}

/** 이 칸에서 마주치나 (원정 시드로 재현 가능) */
export function rollWandererMeet(seed: number, lap: number, cell: number, chanceMult = 1): boolean {
  return wandererCellRng(seed, lap, cell)() < wandererMeetChance(lap, chanceMult);
}

function weighted<T>(entries: readonly (readonly [T, number])[], rand: () => number): T {
  const total = entries.reduce((a, [, w]) => a + Math.max(0, w), 0);
  let r = rand() * total;
  for (const [v, w] of entries) {
    if (w <= 0) continue;
    if (r < w) return v;
    r -= w;
  }
  return entries.filter(([, w]) => w > 0).at(-1)![0];
}

/** 티어 확률 (C.681 진행도 비례): 만난 콘텐츠 단계 level(지금 = 모험 ★ 1~5 — R 체계가 들어오면 여기서 R → 줄로 바꾼다). 없으면 옛 tierWeights */
export function wandererTierWeights(level?: number): number[] {
  if (level === undefined || !Number.isFinite(level)) return WX.tierWeights;
  const rows = WX.tierWeightsByLevel;
  return rows[Math.max(0, Math.min(rows.length - 1, Math.round(level) - 1))]!;
}

/** 숨은 티어 뽑기 (1~티어 수). level = 만난 곳의 단계(진행도 비례, C.681) */
export function rollWandererTier(rand: () => number, level?: number): number {
  return weighted(wandererTierWeights(level).map((w, i) => [i + 1, w] as const), rand);
}

/** 그 티어의 등급 확률 (0~1). 품목이 없는 등급은 뺀다 */
export function wandererGradeOdds(tier: number): Record<WandererGrade, number> {
  const row = WX.gradeWeights[Math.max(0, Math.min(WX.gradeWeights.length - 1, tier - 1))]!;
  const usable = WANDERER_GRADES.filter((g) => WANDERER_ITEMS.some((it) => it.grade === g));
  const sum = usable.reduce((a, g) => a + (row[g] ?? 0), 0);
  return Object.fromEntries(WANDERER_GRADES.map((g) => [g, usable.includes(g) && sum > 0 ? (row[g] ?? 0) / sum : 0])) as Record<WandererGrade, number>;
}

/** 품목 가격 (balance) */
export function wandererPrice(itemId: string): number {
  return (WX.items[itemId] ?? WX.items[groupOf(itemId)])?.price ?? 0;
}

/** 품목의 묶음 키 (C.676): 묶음이 없으면 자기 id */
function groupOf(itemId: string): string {
  return WANDERER_ITEMS.find((it) => it.id === itemId)?.group ?? itemId;
}

/** 효과량 (balance) */
export function wandererAmount(itemId: string): number {
  return (WX.items[itemId] ?? WX.items[groupOf(itemId)])?.amount ?? 0;
}

/** 티어 품목 확률표 (C.681): 품목 id → % (묶음 % 를 품목 수로 똑같이 나눔, 합 100) */
export function wandererTierTable(tier: number): Record<string, number> {
  const ti = Math.max(0, Math.min(WX.tierWeights.length - 1, tier - 1));
  const out: Record<string, number> = {};
  for (const c of WX.tierTable) {
    const p = c.pct[ti] ?? 0;
    if (p <= 0) continue;
    for (const id of c.items) out[id] = (out[id] ?? 0) + p / c.items.length;
  }
  return out;
}

/** 진열 stockSize 칸 (C.681, 사용자 2026-12-07 "한 7개정도 파는데, 같은 템 2개 나올수도 있음. 그냥 각 슬롯마다 계산 새로"): 칸마다 그 티어 확률표로 따로 굴린다 — 같은 품목 두 칸 가능.
 *  skip = 아직 못 쓰는 품목은 표에서 빼고 남은 % 로 굴린다 (GDD 241-0: 펫 해금 전 펫 알) */
export function rollWandererStock(tier: number, rand: () => number, skip?: (itemId: string) => boolean): WandererStockItem[] {
  const table = Object.entries(wandererTierTable(tier)).filter(([id]) => WANDERER_ITEMS.some((it) => it.id === id) && !skip?.(id));
  const out: WandererStockItem[] = [];
  if (table.length === 0) return out;
  for (let i = 0; i < WX.stockSize; i++) {
    const id = weighted(table.map(([k, w]) => [k, w] as const), rand);
    out.push({ itemId: id, price: wandererPrice(id), sold: false });
  }
  return out;
}

/** 첫 방문 값 (GDD 5-5 v6.333): 정가 × firstVisit.priceRate 내림, 최소 1 */
export function wandererFirstPrice(itemId: string): number {
  return Math.max(1, Math.floor(wandererPrice(itemId) * WX.firstVisit.priceRate));
}

/** 첫 방문 품목 (고정 목록, provisional): 목록 순서대로 stockSize 칸, 모두 반값. skip = 아직 못 쓰는 품목(목록에 넣지 않았지만 안전하게 한 번 더) */
export function firstVisitStock(skip?: (itemId: string) => boolean): WandererStockItem[] {
  return WX.firstVisit.items
    .filter((id) => WANDERER_ITEMS.some((it) => it.id === id) && !skip?.(id))
    .slice(0, WX.stockSize)
    .map((itemId) => ({ itemId, price: wandererFirstPrice(itemId), sold: false }));
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const finiteNonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** 저장된 상인 상태 정리: 모르는 품목·깨진 칸은 버리고, 칸이 하나도 안 남으면 방문 없음 */
export function sanitizeWanderer(raw: unknown): WandererState {
  const r = isRec(raw) ? raw : {};
  const v = isRec(r.visit) ? r.visit : null;
  let visit: WandererVisit | null = null;
  if (v && Array.isArray(v.stock)) {
    const stock = v.stock.filter((s): s is Record<string, unknown> => isRec(s) && typeof s.itemId === 'string' && WANDERER_ITEMS.some((it) => it.id === s.itemId))
      .map((s) => ({ itemId: s.itemId as string, price: finiteNonNeg(s.price), sold: s.sold === true }));
    const tier = finiteNonNeg(v.tier);
    if (stock.length > 0) visit = { at: finiteNonNeg(v.at), runId: finiteNonNeg(v.runId), tier: Math.max(1, Math.min(WX.tierWeights.length, tier || 1)), stock, ...(v.first === true ? { first: true as const } : {}) };
  }
  // met 이 없는 값(형식 108 이전 — 마이그레이션이 채움)은 방문이 있으면 이미 마주친 것
  return { visit, met: r.met === true || visit !== null };
}

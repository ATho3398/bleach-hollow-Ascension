// 가챠 상점 뽑기 창 (GDD 5-3, 사용자 2026-12-17 "카드식으로 2개만 놔두고, 누르면 상세 뽑기창 … 1개 뽑기, 10연속 뽑기 오른쪽 밑에 띄우고, 누르면 뽑겠냐 묻고"):
// [1회 뽑기]·[10연속 뽑기] 판정과 여러 번 뽑기. 뽑는 규칙(풀·첫 뽑기·런 로그)은 buyShopItem 그대로 되풀이한다 — 여기선 횟수·값·막힌 이유만.
import { getGoldItem } from './data/shop';
import { TRADE_CURRENCY_NAME } from './data/economy';
import type { FactionConfig } from './engine/faction';
import { fixParticles } from './engine/josa';
import type { SaveData } from './game';
import { buyShopItem, goldRows, shortText, traitDrawPool, type BuyResult } from './shop';

/** 뽑기 버튼 횟수: 1회 · 10연속 (10연속 = 1회 값 × 10, 할인 없음) */
export const GACHA_DRAW_COUNTS = [1, 10] as const;

export interface GachaDrawState {
  /** 버튼 횟수 (1 · 10) */
  want: number;
  /** 실제로 뽑는 횟수 — 특성 뽑기는 남은 특성 수까지만 (C.921, 사용자 2026-12-17 "남은 개수만큼") */
  n: number;
  /** 1회 값 (null = 값 없음) */
  unit: number | null;
  /** n회 값 = 1회 값 × n */
  total: number | null;
  /** 막힌 이유 (null = 뽑을 수 있음) */
  reason: string | null;
}

/** n회 뽑기를 지금 할 수 있나: 품목 자체 막힘(해금·특성 다 가짐) → 남은 특성 수 → n회 값 골드 */
export function gachaDrawState(save: SaveData, faction: FactionConfig, id: string, want: number, nowMs: number = Date.now()): GachaDrawState {
  const row = goldRows(save, faction, nowMs).find((r) => r.id === id);
  if (!row) return { want, n: want, unit: null, total: null, reason: '지금은 살 수 없는 품목입니다' };
  // 특성 뽑기: 남은 특성이 버튼 횟수보다 적으면 남은 수만큼만 뽑고 그만큼만 낸다 (C.921)
  const n = getGoldItem(id)?.kind === 'traitDraw' ? Math.max(1, Math.min(want, traitDrawPool(save).length)) : want;
  const unit = row.price;
  const total = unit === null ? null : unit * n;
  const gold = save.shared.tradeCoins;
  // 줄의 막힌 이유가 '1회 값 골드 부족'이면 아래에서 n회 값으로 다시 센다
  const goldOnly = unit !== null && gold < unit && row.lock === shortText('gold', unit - gold);
  if (!row.canBuy && !goldOnly) return { want, n, unit, total, reason: row.lock ?? '살 수 없습니다' };
  if (total !== null && gold < total) return { want, n, unit, total, reason: shortText('gold', total - gold) };
  return { want, n, unit, total, reason: total === null ? '살 수 없습니다' : null };
}

/** 확인 창 문구 */
export function gachaConfirmText(name: string, n: number, total: number): { title: string; body: string } {
  return { title: n === 1 ? `${name} 1회` : `${name} ${n}연속`, body: fixParticles(`${TRADE_CURRENCY_NAME} ${total}(으)로 ${n}회 뽑을까요?`) };
}

/** 버튼 횟수(want)로 뽑는다: 실제 횟수 n(특성은 남은 수까지)이 전부 되는지 먼저 보고(안 되면 아무것도 안 바뀜), buyShopItem 을 n번 */
export function drawGacha(save: SaveData, faction: FactionConfig, id: string, want: number, nowMs: number = Date.now(), rand: () => number = Math.random): { ok: true; results: (BuyResult & { ok: true })[] } | { ok: false; reason: string } {
  const st = gachaDrawState(save, faction, id, want, nowMs);
  if (st.reason) return { ok: false, reason: st.reason };
  const results: (BuyResult & { ok: true })[] = [];
  for (let i = 0; i < st.n; i++) {
    const r = buyShopItem(save, faction, id, nowMs, rand);
    if (!r.ok) break; // 판정을 먼저 했으니 오지 않는다
    results.push(r);
  }
  return { ok: true, results };
}

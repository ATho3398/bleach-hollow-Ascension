// 가챠 상점 뽑기 창 (GDD 5-3, 사용자 2026-12-17): 카드 2장 → 뽑기 창 [1회 뽑기][10연속 뽑기] → 확인 → 결과. 판정·여러 번 뽑기 = src/gachaDraw.ts
import { numText } from '../src/numText';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { DETACH_TRAITS } from '../src/engine/traitShop';
import { grantStarterTiles, newSaveData } from '../src/game';
import { drawGacha, gachaConfirmText, gachaDrawState, GACHA_DRAW_COUNTS } from '../src/gachaDraw';

const H = getFaction('hollow');
const TP = BALANCE.provisional.gacha.traitDrawPrice;
const TD = BALANCE.provisional.tileDraw.price;
const rich = () => { const s = newSaveData('hollow', 1); s.shared.tradeCoins = 1e8; return s; };

describe('가챠 뽑기 창', () => {
  const tiles = () => { const s = rich(); grantStarterTiles(s); s.shared.unlocks.tiles = 0; return s; };

  it('버튼 = 1회 · 10연속, 10연속 값 = 1회 × 10 (할인 없음)', () => {
    expect([...GACHA_DRAW_COUNTS]).toEqual([1, 10]);
    const s = tiles();
    expect(gachaDrawState(s, H, 'tile-draw', 1)).toEqual({ want: 1, n: 1, unit: TD, total: TD, reason: null });
    expect(gachaDrawState(s, H, 'tile-draw', 10)).toEqual({ want: 10, n: 10, unit: TD, total: TD * 10, reason: null });
    expect(gachaDrawState(rich(), H, 'gacha-trait', 1)).toEqual({ want: 1, n: 1, unit: TP, total: TP, reason: null });
  });

  it('골드 부족 = n회 값 기준 이유, 1회는 되고 10연속만 막힐 수 있다', () => {
    const s = tiles();
    s.shared.tradeCoins = TD * 3;
    expect(gachaDrawState(s, H, 'tile-draw', 1).reason).toBeNull();
    expect(gachaDrawState(s, H, 'tile-draw', 10).reason).toBe(`골드 ${numText(TD * 7)} 부족`);
    s.shared.tradeCoins = 0;
    expect(gachaDrawState(s, H, 'tile-draw', 1).reason).toBe(`골드 ${numText(TD)} 부족`);
    expect(gachaDrawState(s, H, 'tile-draw', 10).reason).toBe(`골드 ${numText(TD * 10)} 부족`);
  });

  it('특성 10연속 = 남은 특성 수만큼만 뽑고 그만큼만 낸다(C.921 "남은 개수만큼"), 다 가지면 둘 다 "특성을 다 가졌습니다"', () => {
    const s = rich();
    const unit = gachaDrawState(s, H, 'gacha-trait', 1).unit!;
    const left = DETACH_TRAITS.length;
    expect(gachaDrawState(s, H, 'gacha-trait', 10)).toEqual({ want: 10, n: Math.min(10, left), unit, total: unit * Math.min(10, left), reason: null });
    s.shared.traits = DETACH_TRAITS.slice(0, left - 2).map((t) => t.id);
    const gold0 = s.shared.tradeCoins;
    const r = drawGacha(s, H, 'gacha-trait', 10);
    expect(r.ok && r.results.length).toBe(2);
    expect(s.shared.traits).toHaveLength(left);
    expect(s.shared.tradeCoins).toBe(gold0 - unit * 2);
    for (const n of GACHA_DRAW_COUNTS) expect(gachaDrawState(s, H, 'gacha-trait', n).reason).toBe('특성을 다 가졌습니다');
  });

  it('특성 1회 뽑기 = 결과 1개(뽑힌 특성 id) · 골드 1회 값 · 런 로그', () => {
    const s = rich();
    const r = drawGacha(s, H, 'gacha-trait', 1, 1, () => 0.5);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.results).toHaveLength(1);
    expect(s.shared.traits).toEqual([r.results[0]!.trait]);
    expect(s.shared.tradeCoins).toBe(1e8 - TP);
    expect(s.runLog.shopPurchases.map((p) => p.result)).toEqual([r.results[0]!.trait]);
  });

  it('막히면 아무것도 안 바뀜', () => {
    const s = tiles();
    s.shared.tradeCoins = TD * 9;
    const d0 = s.tiles.draws;
    expect(drawGacha(s, H, 'tile-draw', 10)).toEqual({ ok: false, reason: `골드 ${numText(TD)} 부족` });
    expect([s.shared.tradeCoins, s.tiles.draws, s.runLog.shopPurchases.length]).toEqual([TD * 9, d0, 0]);
  });

  it('타일 뽑기: 잠김 그대로 · 열리면 10연속 = 10장, 첫 장은 환경 타일 규칙 그대로', () => {
    const s = rich();
    for (const n of GACHA_DRAW_COUNTS) expect(gachaDrawState(s, H, 'tile-draw', n).reason).toBe('길리안 진화 후 해방');
    grantStarterTiles(s);
    s.shared.unlocks.tiles = 0;
    const draws0 = s.tiles.draws;
    const r = drawGacha(s, H, 'tile-draw', 10, 1, () => 0.99);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.results).toHaveLength(10);
    expect(r.results[0]!.firstDraw).toBe(draws0 === 0);
    expect(s.tiles.draws).toBe(draws0 + 10);
    expect(s.shared.tradeCoins).toBe(1e8 - TD * 10);
  });

  it('확인 창 문구 = "골드 n(으)로 N회 뽑을까요?"', () => {
    expect(gachaConfirmText('특성 뽑기', 10, 1000000)).toEqual({ title: '특성 뽑기 10연속', body: '골드 1,000,000으로 10회 뽑을까요?' });
    expect(gachaConfirmText('타일 뽑기', 1, 100002)).toEqual({ title: '타일 뽑기 1회', body: '골드 100,002로 1회 뽑을까요?' });
  });

  it('화면: 뽑기 상점 = 한 화면(배너 + 장면), 확인 창 거쳐 뽑기 · 판매 탭 없음', () => {
    const v = readFileSync('src/ui/gachaView.ts', 'utf8');
    expect(v).toMatch(/dataset\.act = `draw-\$\{st\.want\}`/);
    expect(v).toContain('gachaConfirmText(row.name, st.n, st.total ?? 0, row.currency)');
    expect(v).not.toMatch(/sellRows|판매'/);
    expect(readFileSync('src/ui/shopView.ts', 'utf8')).toContain("kindTabs.every((t) => t === 'gacha')) return gachaView(");
  });
});

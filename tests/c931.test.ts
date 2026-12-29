// C.931 (사용자 2026-12-22): 대기·모험 음식 줄이기 · 상점 이름 · 뽑기 화면 상세 확률 · 각인석 뽑기
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { GEAR_GRADES } from '../src/data/gear';
import { GACHA_KINDS, GACHA_LOOKS, TILE_DRAW_GROUP_NAMES } from '../src/data/shop';
import { idleYield } from '../src/engine/idle';
import { ENGRAVE_EFFECTS, parseEngraveId } from '../src/engine/weapon';
import { drawGacha, gachaConfirmText, gachaDrawState, gachaOdds } from '../src/gachaDraw';
import { newSaveData } from '../src/game';
import { buyShopItem, goldRows } from '../src/shop';

const IX = BALANCE.provisional.idle;
const G = BALANCE.provisional.gacha;
const H = getFaction('hollow');
const S = getFaction('shinigami');
const ID = 'gacha-engrave';
const open = (gold = 1e7) => { const s = newSaveData('hollow', 1); s.shared.tradeCoins = gold; s.shared.unlocks.weapon = 1; return s; };

describe('대기 보상 음식', () => {
  it('24시간 · 교감 최대 = 3개, 그 밖엔 3개를 넘지 않는다(확정 + 확률 1개까지, C.932)', () => {
    expect(idleYield(IX.maxHours, IX.rateMax).food).toBe(3);
    for (let h = 0; h <= IX.maxHours; h += 0.25) for (const r of [IX.rateMin, 0.8, IX.rateMax]) { const y = idleYield(h, r, 5); expect(y.food + (y.foodChance > 0 ? 1 : 0)).toBeLessThanOrEqual(3); }
    expect(idleYield(IX.maxHours, IX.rateMin).food).toBe(1);
  });
});

describe('각인석 뽑기', () => {
  it('4단계(무기 해금) 전 = 잠금 한 줄, 못 뽑고 아무것도 안 바뀐다 (두 종족)', () => {
    for (const [fid, f] of [['hollow', H], ['shinigami', S]] as const) {
      const s = newSaveData(fid, 1);
      s.shared.tradeCoins = 1e7;
      const row = goldRows(s, f).find((r) => r.id === ID)!;
      expect(row.canBuy).toBe(false);
      expect(row.lock).toMatch(/해방/);
      expect(drawGacha(s, f, ID, 10).ok).toBe(false);
      expect([s.shared.tradeCoins, Object.keys(s.shared.engraves).length]).toEqual([1e7, 0]);
    }
  });
  it('1회 100,000 · 10회 ×10, 가방·런 로그(구매 result · 무기 stone)에 남는다', () => {
    const s = open();
    expect(gachaDrawState(s, H, ID, 1)).toEqual({ want: 1, n: 1, unit: 100000, total: 100000, reason: null });
    const r = drawGacha(s, H, ID, 10);
    if (!r.ok) throw new Error(r.reason);
    const ids = r.results.map((x) => x.engrave!);
    expect(ids).toHaveLength(10);
    expect(ids.every((id) => parseEngraveId(id)?.plus === 0)).toBe(true);
    expect(s.shared.tradeCoins).toBe(1e7 - 1000000);
    expect(Object.values(s.shared.engraves).reduce((a, n) => a + n, 0)).toBe(10);
    expect(s.runLog.shopPurchases.map((p) => [p.itemId, p.currency, p.result])).toEqual(ids.map((id) => [ID, 'gold', id]));
    expect(s.runLog.weapon.map((w) => [w.kind, w.source, w.stone])).toEqual(ids.map((id) => ['stone', 'shop', id]));
  });
  it('등급 70·22·7·1, 효과 고르게', () => {
    const pct = (g: number, e = 0) => { const s = open(); let i = 0; const r = buyShopItem(s, H, ID, 1, () => (i++ === 0 ? g : e)); return r.ok ? parseEngraveId(r.engrave)! : null; };
    expect([0, 0.699, 0.701, 0.919, 0.921, 0.989, 0.991, 0.9999].map((v) => pct(v)!.grade)).toEqual(['normal', 'normal', 'rare', 'rare', 'epic', 'epic', 'legendary', 'legendary']);
    expect(ENGRAVE_EFFECTS.map((_, i) => pct(0, (i + 0.5) / ENGRAVE_EFFECTS.length)!.effect)).toEqual([...ENGRAVE_EFFECTS]);
  });
  it('통화는 데이터(gacha.currency)만 바꾸면 영옥으로 — 값·부족 문구·차감·기록', () => {
    const s = open(5);
    s.shared.jade = 150000;
    G.currency.engraveDraw = 'jade';
    try {
      expect(gachaDrawState(s, H, ID, 1).reason).toBeNull();
      expect(gachaDrawState(s, H, ID, 10).reason).toBe('영옥 850,000 부족');
      expect(gachaConfirmText('각인석 뽑기', 1, 100000, 'jade').body).toContain('영옥 100,000');
      expect(drawGacha(s, H, ID, 1).ok).toBe(true);
      expect([s.shared.tradeCoins, s.shared.jade, s.runLog.shopPurchases[0]!.currency]).toEqual([5, 50000, 'jade']);
    } finally {
      G.currency.engraveDraw = 'gold';
    }
  });
});

describe('상세 확률', () => {
  const sum = (rows: { p: number }[]) => rows.reduce((a, r) => a + r.p, 0);
  it('타일: 두 종족 합 100%, 첫 뽑기 안내는 뽑기 전만', () => {
    for (const fid of ['hollow', 'shinigami'] as const) {
      const s = newSaveData(fid, 1);
      const parts = gachaOdds(s, 'tile-draw');
      expect(sum(parts.flatMap((p) => p.rows))).toBeCloseTo(1, 9);
      expect(parts.some((p) => p.note?.includes('첫 뽑기'))).toBe(true);
      s.tiles.draws = 1;
      expect(gachaOdds(s, 'tile-draw').some((p) => p.note?.includes('첫 뽑기'))).toBe(false); // 10회 확정 한 줄은 늘 남는다 (C.949)
    }
    for (const g of Object.keys(BALANCE.provisional.tileDraw.weights)) expect(TILE_DRAW_GROUP_NAMES[g]).toBeTruthy();
  });
  it('특성: 가진 것과 상관없이 합 100% · 각인석: 등급표 = 가중치, 효과 이름에 수치 없음', () => {
    const s = open();
    s.shared.traits = { tough: { n: 1, plus: 0 } };
    const t = gachaOdds(s, 'gacha-trait').flatMap((x) => x.rows); // 표 = 티어마다 하나 (GDD 5-6)
    expect(sum(t)).toBeCloseTo(1, 9);
    expect(t.filter((r) => r.p === 0)).toHaveLength(0); // 중복으로 나온다 (GDD 5-6)
    const [grade, fx] = gachaOdds(s, ID);
    expect(grade!.rows.map((r) => Math.round(r.p * 100))).toEqual(GEAR_GRADES.map((g) => G.engraveDraw.grades[g]));
    expect(sum(fx!.rows)).toBeCloseTo(1, 9);
    for (const r of fx!.rows) expect(r.name).not.toMatch(/\d|\+/);
  });
});

describe('화면 데이터', () => {
  it('뽑기 종류마다 모양·통화가 있다', () => {
    for (const k of GACHA_KINDS) { expect(GACHA_LOOKS[k]).toBeTruthy(); expect(G.currency[k]).toBe('gold'); }
  });
  it('소모품 상점은 시장 캐릭터보다 위 레이어', () => {
    const css = readFileSync('src/ui/bha/market.css', 'utf8');
    const z = (sel: string) => Number(css.match(new RegExp(`${sel} \\{ z-index: (\\d+)`))![1]);
    expect(z('\\.bha-market \\.bha-prop--shop')).toBeGreaterThan(z('\\.bha-market__char'));
  });
  it('뽑기 화면·판정에 종족 분기 없음', () => {
    for (const p of ['src/ui/gachaView.ts', 'src/gachaDraw.ts']) expect(readFileSync(p, 'utf8')).not.toMatch(/=== '(hollow|shinigami)'/);
  });
});

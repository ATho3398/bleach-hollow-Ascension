// 뽑기 공용 규칙 (GDD 5-3, 사용자 2026-12-22): 티어 굴림 60/27/11/2 · 10회 뽑기 레어 이상 1개 확정 — 많은 횟수로 확인
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { GACHA_BALL_TILE_GROUPS, GOLD_ITEMS as GOLD } from '../src/data/shop';
import { getFaction } from '../src/data/factions';
import { rollTier, sureMinTier, weightOdds } from '../src/engine/gachaTier';
import { drawGacha, gachaBallOf, gachaOdds } from '../src/gachaDraw';
import { newSaveData } from '../src/game';

const W = BALANCE.provisional.gacha.traitTiers;
const H = getFaction('hollow');
/** 고정 시드 난수 (mulberry32) */
const rng = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

describe('뽑기 공용 티어 굴림', () => {
  it('확률 = 60/27/11/2, 하한 2면 27:11:2 비율', () => {
    const rand = rng(1), n = 200000, a = [0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) { a[rollTier(W, rand)]!++; b[rollTier(W, rand, 2)]!++; }
    [60, 27, 11, 2].forEach((p, i) => expect(Math.abs(a[i + 1]! / n - p / 100)).toBeLessThan(0.005));
    [0, 27, 11, 2].forEach((p, i) => expect(Math.abs(b[i + 1]! / n - p / 40)).toBeLessThan(0.005));
  });
  it('마지막 1개만 확정: 앞 9개가 다 노말일 때만, 10회에서만', () => {
    const nine = Array(9).fill(1);
    expect(sureMinTier(10, 9, nine)).toBe(2);
    expect(sureMinTier(10, 9, [...nine.slice(1), 2])).toBe(1);
    expect(sureMinTier(10, 5, nine.slice(4))).toBe(1);
    expect(sureMinTier(1, 0, [])).toBe(1); // 1회 10번에는 확정이 없다
  });
  it('확정이 "노말이면 다시 굴림"과 같은 확률: 10회 묶음 5만 번', () => {
    const rand = rng(7), n = 50000; let gold = 0, normal = 0, bad = 0;
    for (let k = 0; k < n; k++) {
      const got: number[] = [];
      for (let i = 0; i < 10; i++) got.push(rollTier(W, rand, sureMinTier(10, i, got)));
      if (got.every((t) => t === 1)) bad++;
      gold += got.filter((t) => t === 4).length; normal += got.filter((t) => t === 1).length;
    }
    expect(bad).toBe(0);
    const allNormal = 0.6 ** 10; // 확정이 끼어드는 묶음
    expect(Math.abs(normal / n - (6 - allNormal))).toBeLessThan(0.03);
    expect(Math.abs(gold / n - (0.2 + allNormal * 0.05))).toBeLessThan(0.01);
  });
  it('하한 이상이 없는 표면 표 그대로', () => expect(weightOdds({ basic: 1 }, () => 1, 2)).toEqual({ basic: 1 }));
});

describe('실제 뽑기: 타일·각인석·특성 10회 = 레어(환경) 이상 1개', () => {
  const idOf = (k: string) => (GOLD.find((g) => g.kind === k)!.id);
  it.each([['tileDraw'], ['engraveDraw'], ['traitDraw']])('%s', (kind) => {
    const rand = rng(kind.length); let ones = 0; let oneAllNormal = 0;
    const low = () => rand() * (kind === 'traitDraw' ? 0.62 : 0.72); // 노말이 자주 나오게 눌러 확정이 실제로 끼어들게 한다
    for (let k = 0; k < 60; k++) {
      const s = newSaveData('hollow');
      s.shared.unlocks.weapon = 1; s.shared.unlocks.tiles = 1; s.tiles.unlocked = true; s.tiles.draws = 1; s.shared.tradeCoins = 1e9;
      const r = drawGacha(s, H, idOf(kind), 10, 0, low);
      if (!r.ok) throw new Error(r.reason);
      const t = r.results.map((x) => gachaBallOf(x, 'hollow') ?? 1);
      expect(Math.max(...t)).toBeGreaterThanOrEqual(2);
      if (t.slice(0, 9).every((x) => x === 1)) ones++;
      const one = Array.from({ length: 10 }, () => { const q = drawGacha(s, H, idOf('engraveDraw'), 1, 0, low); return q.ok ? gachaBallOf(q.results[0]!, 'hollow')! : 0; });
      if (one.every((x) => x === 1)) oneAllNormal++;
    }
    expect(oneAllNormal).toBeGreaterThan(0); // 1회 10번은 모두 노말일 수 있다
    if (kind === 'engraveDraw') expect(ones).toBeGreaterThan(0);
  });
  it('상세 확률에 확정 한 줄', () => {
    const s = newSaveData('hollow');
    for (const [k, name] of [['tileDraw', '환경'], ['traitDraw', '레어'], ['engraveDraw', '레어']]) expect(gachaOdds(s, idOf(k!))[0]!.note).toContain(`10회 뽑기는 ${name} 이상 1개 확정`);
    expect(Object.values(GACHA_BALL_TILE_GROUPS)).toContain(1);
  });
});

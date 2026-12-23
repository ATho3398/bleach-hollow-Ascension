// 뽑기 결과 창 칸 (GDD 5-3): 칸 아래 = 이름, 처음 얻은 것 = NEW!(owned 1), 가진 수는 칸에 안 쓴다. 네 뽑기 × 1회·10회 같은 데이터
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { FEATURE_IDS } from '../src/engine/unlocks';
import { drawGacha } from '../src/gachaDraw';
import { grantStarterTiles, newSaveData } from '../src/game';
import { gachaResultItem, gachaRows } from '../src/ui/gachaView';
import { engraveOwned } from '../src/weapon';

const H = getFaction('hollow');
const rich = () => {
  const s = newSaveData('hollow', 1);
  s.shared.tradeCoins = 1e9;
  for (const id of FEATURE_IDS) s.shared.unlocks[id] ??= 0;
  grantStarterTiles(s);
  return s;
};
const seeded = () => { let i = 0; return () => (i++ * 0.137) % 1; };

describe('뽑기 결과 칸', () => {
  const ids = gachaRows(rich(), H).map((r) => r.id);
  it('뽑기는 네 종류', () => expect(ids).toHaveLength(4));

  for (const id of ids) for (const n of [1, 10]) {
    it(`${id} ${n}회: 모든 칸에 이름, 같은 종류의 NEW! 는 첫 칸 하나뿐`, () => {
      const s = rich();
      const r = drawGacha(s, H, id, n, 1, seeded());
      if (!r.ok) throw new Error(r.reason);
      const items = r.results.map((x, i) => gachaResultItem(H, s, x, i));
      expect(items).toHaveLength(n);
      const seen = new Set<string>();
      for (const it of items) {
        expect(it.label).toBeTruthy();
        expect(it.label).not.toMatch(/새로|^\d+개$|각인석/);
        expect(it.badge).toBeUndefined();
        expect(it.effect ?? it.desc).toBeTruthy();
        const kind = it.key.replace(/#\d+$/, '');
        if (seen.has(kind)) expect(it.isNew).toBe(false);
        seen.add(kind);
      }
    });
  }

  it('이미 가진 특성은 NEW! 가 아니다', () => {
    const s = rich();
    const a = drawGacha(s, H, 'gacha-trait', 1, 1, () => 0.5);
    const b = drawGacha(s, H, 'gacha-trait', 1, 1, () => 0.5);
    expect(a.ok && a.results[0]!.owned).toBe(1);
    expect(b.ok && b.results[0]!.owned).toBe(2);
  });

  it('각인석 보유 = 가방 + 장착, 강화한 것 포함 · 다른 등급은 따로', () => {
    const s = rich();
    s.shared.engraves = { 'eg:atk:rare': 2, 'eg:atk:rare:1': 1, 'eg:atk:epic': 5 };
    s.weapon.engraves = ['eg:atk:rare:2', null, null];
    expect(engraveOwned(s, 'eg:atk:rare')).toBe(4);
    expect(engraveOwned(s, 'eg:int:rare')).toBe(0);
  });

  it('화면: NEW! 는 금색 토큰으로 기울임, 칸 글자에 새로 없음, 말풍선 자리는 기기 안 좌표', () => {
    const css = readFileSync('src/ui/bha/rewards.css', 'utf8');
    expect(css + readFileSync('src/ui/bha/rewardGrid.ts', 'utf8')).not.toContain('bha-rewards__own');
    expect(css).toMatch(/\.bha-rewards__new \{[^}]*color: var\(--bha-rare\);[^}]*rotate\(/);
    expect(readFileSync('src/ui/gachaView.ts', 'utf8')).not.toContain("'새로'");
    expect(readFileSync('src/ui/bha/rewardGrid.ts', 'utf8')).toContain('elementLocalRect(cell)');
  });
});

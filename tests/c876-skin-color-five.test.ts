// C.876 (GDD 15절 v6.589): 기본 호로 색 여는 조건 = 그 속성 누적 흡수 5(provisional, 사용자 "속성 15번 흡수 너무 빡세 한 5번으로 ㄱㄱ")
// · 잠긴 색 칩 = '아직 열리지 않은 색'만(조건 비공개 — 사용자 C.850 "조건은 공개하지 말고")
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { skinItemId } from '../src/data/shop';
import { characterSkinEntries } from '../src/data/skins/lookOptions';
import { applyStartLook, claimSkinUnlocks, migrateSave, newSaveData, type SaveData } from '../src/game';

const NOW = 1_800_000_000_000;

describe('C.876', () => {
  it('기준 = 5 (provisional)', () => {
    expect(BALANCE.provisional.skinUnlock.elementAbsorbs).toBe(5);
  });
  it('이미 5회 이상 흡수한 세이브 = 불러온 뒤 홈에 오면 그 색 열림 (4회는 안 열림)', () => {
    const s = newSaveData('hollow', NOW);
    applyStartLook(s, getFaction('hollow'), 0.5);
    s.evolution.lifeElementAbsorbs = { water: 7, fire: 5, earth: 4 };
    const m = migrateSave(JSON.parse(JSON.stringify(s))) as SaveData;
    expect(claimSkinUnlocks(m, NOW)).toEqual(['hollowwater', 'hollowfire']);
    const card = characterSkinEntries('hollow', { test: false, owned: m.shared.cosmetics, dex: [] }).find((r) => r.colorPick)!;
    expect(card.variants.filter((v) => !v.locked).map((v) => v.id)).toEqual(['hollowstart', 'hollowwater', 'hollowfire']);
    expect(m.shared.cosmetics).not.toContain(skinItemId('hollowearth'));
  });
  it('잠긴 색 문구 = 조건·숫자 없음', async () => {
    const { colorLockLine } = await import('../src/ui/bha/skinPick');
    expect(colorLockLine({ id: 'hollowfire', label: '홍염', element: 'fire' }, 'hollow')).toBe('홍염: 아직 열리지 않은 색');
    const ui = readFileSync('src/ui/bha/skinPick.ts', 'utf8');
    expect(ui).not.toMatch(/번 흡수|흡수하면|BALANCE/);
  });
});

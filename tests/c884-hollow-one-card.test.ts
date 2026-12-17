// C.884 (GDD 15절 v6.598, 사용자 2026-12-15 "그리고 호로 다른 색 다 빼고, 보라랑 속성별 색만 놔둬" · "그리고 뭔 1단계 호로랑 호로랑 스킨을 2개로 나눠놧냐;"):
// 스킨 탭 진화체 > 호로 = '호로' 색 카드 하나(보라 + 속성 8색). 옛 1단계 외형(사마귀·거구·망령·속박자) = 종족 설정 skinColors.replaces → retired, 옛 세이브 입음 → 보라.
import { describe, expect, it } from 'vitest';
import { FACTIONS, getFaction } from '../src/data/factions';
import { canWear, getSkin, skinsFor, tierLookTiers } from '../src/data/skins';
import { characterSkinEntries, formSkinGroups } from '../src/data/skins/lookOptions';
import { COSMETIC_ITEMS, skinItemId } from '../src/data/shop';
import { migrateSave, newSaveData, pickStartLook } from '../src/game';
import { skinUnlocksDue } from '../src/engine/skinUnlock';
import { parseFactionConfig } from '../src/engine/faction';

const OLD = ['mantis', 'brute', 'ghoul', 'shackled'];
const hollowSub = () => formSkinGroups('hollow').find((g) => g.tiers.includes(getFaction('hollow').skinColors!.tier))!.id;

describe('C.884 호로 1단계 = 색 카드 하나', () => {
  it('없앨 목록은 종족 설정 skinColors.replaces (데이터) — 사신은 색 카드 없음', () => {
    expect(getFaction('hollow').skinColors!.replaces).toEqual(OLD);
    expect(getFaction('shinigami').skinColors).toBeNull();
    const raw = JSON.parse(JSON.stringify(FACTIONS.find((f) => f.id === 'hollow')));
    raw.skinColors.replaces = 'brute';
    expect(() => parseFactionConfig(raw)).toThrow(/skinColors/);
  });
  for (const test of [true, false]) {
    it(`스킨 탭 호로 칸 = '호로' 카드 하나, 색 9개 (${test ? '테스트 모드' : '모든 스킨 보유'})`, () => {
      const owned = [...OLD, ...skinsFor('hollow').map((s) => s.id)].map(skinItemId);
      const rows = characterSkinEntries('hollow', { test, owned, dex: [] }).filter((e) => e.cls === 'form' && e.sub === hollowSub());
      expect(rows.map((e) => e.name)).toEqual(['호로']);
      expect(rows[0]!.colorPick).toBe(true);
      expect(rows[0]!.variants.map((v) => v.label)).toEqual(['보라', '잿빛', '청해', '홍염', '황토', '뇌명', '혈흔', '독무', '심연']);
    });
  }
  it('색 카드 단계는 단계 모델(옛 "1단계 호로" 카드)에서 빠진다', () => {
    expect(tierLookTiers('hollow').some((t) => t.tier === 1)).toBe(false);
    expect(tierLookTiers('shinigami').some((t) => t.tier === 1)).toBe(true); // 색 카드 없는 종족은 그대로
  });
  it('옛 외형은 목록·추첨·상점·획득 밖 (getSkin 으로 옛 id 는 읽힌다)', () => {
    for (const id of OLD) {
      expect(getSkin(id)?.retired, id).toBe(true);
      expect(getSkin(id)?.replacedBy, id).toBe('hollowstart');
      expect(canWear('hollow', id), id).toBe(false);
      expect(pickStartLook({ id: 'hollow', startLooks: [id] }, 0.99)).toBeNull();
      expect(COSMETIC_ITEMS.some((c) => c.category === 'skin' && c.look === id), id).toBe(false);
    }
    expect(getFaction('hollow').startLooks).toEqual([]);
    expect(skinUnlocksDue('hollow', { water: 99, fire: 99, earth: 99, thunder: 99, normal: 99, blood: 99, poison: 99, kyo: 99 }, []).some((s) => OLD.includes(s.id))).toBe(false);
  });
  it('옛 세이브에서 거구를 입고 있었으면 불러올 때 보라(hollowstart) — 환급 없음', () => {
    const s = newSaveData('hollow', 1000);
    const raw = JSON.parse(JSON.stringify(s));
    raw.skin = 'brute';
    raw.shared.cosmetics = raw.shared.cosmetics.filter((x: string) => x !== skinItemId('hollowstart'));
    raw.shared.cosmetics.push(skinItemId('brute'));
    const jade = raw.shared.jade;
    const m = migrateSave(raw)!;
    expect(m.skin).toBe('hollowstart');
    expect(m.shared.cosmetics).toContain(skinItemId('hollowstart'));
    expect(m.shared.jade).toBe(jade);
  });
});

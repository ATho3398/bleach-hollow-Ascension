// C.875 (GDD 15절 '시작 모습·색 고르기', 사용자 2026-12-15 "호로 스킨 기본 하나만 놔두고 눌러서 색 지정가능한 방식으로 수정"):
// 색 목록·조건 = 종족 설정 skinColors(json) · 스킨 창 카드 하나 + 색 칩 · 이미 얻은 속성 스킨 = 그 색 열림(스킨 id 그대로라 세이브 형식 변화 없음)
import { describe, expect, it } from 'vitest';
import { FACTIONS, getFaction } from '../src/data/factions';
import { getSkin, skinColorDefs } from '../src/data/skins';
import { characterSkinEntries } from '../src/data/skins/lookOptions';
import { skinItemId } from '../src/data/shop';
import { claimSkinUnlocks, equipSkin, migrateSave, newSaveData, applyStartLook, type SaveData } from '../src/game';
import { BALANCE } from '../src/config/balance';
import { parseFactionConfig } from '../src/engine/faction';

const NOW = 1_800_000_000_000;

describe('C.875 색 고르는 기본 스킨', () => {
  it('색 목록 = 종족 설정 skinColors 그대로 (보라 기본 + 속성 8색, 이름·속성·그림)', () => {
    const sc = getFaction('hollow').skinColors!;
    expect(sc.colors.map((c) => c.name)).toEqual(['보라', '잿빛', '청해', '홍염', '황토', '뇌명', '혈흔', '독무', '심연']);
    expect(sc.colors[0]!.skin).toBe(getFaction('hollow').startSkin);
    expect(sc.colors[0]!.element).toBeUndefined();
    const defs = skinColorDefs();
    expect(defs.map((d) => d.id)).toEqual(sc.colors.map((c) => c.skin));
    expect(getSkin('hollowwater')!.name).toBe('청해 호로'); // 옛 이름 그대로
    expect(getFaction('shinigami').skinColors).toBeNull();
  });
  it('3번째 종족도 json 만으로 색 묶음을 붙일 수 있다 (검사기 통과·틀린 값 거부)', () => {
    const raw = JSON.parse(JSON.stringify(FACTIONS.find((f) => f.id === 'shinigami')));
    raw.skinColors = { group: 'x', name: '사신', tier: 1, colors: [{ id: 'base', skin: 'x0', name: '검정', rig: 'r' }] };
    expect(() => parseFactionConfig(raw)).not.toThrow();
    raw.skinColors = { group: 'x', name: '사신', tier: 1, colors: [] };
    expect(() => parseFactionConfig(raw)).toThrow(/skinColors/);
  });
  it('새 호로: 카드 하나, 보라만 열림 · 나머지 8색 자물쇠', () => {
    const s = newSaveData('hollow', NOW);
    applyStartLook(s, getFaction('hollow'), 0.5);
    const rows = characterSkinEntries('hollow', { test: false, owned: s.shared.cosmetics, dex: [] });
    const cards = rows.filter((r) => r.colorPick);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.name).toBe('호로');
    expect(cards[0]!.variants.map((v) => [v.label, !!v.locked])).toEqual([['보라', false], ...['잿빛', '청해', '홍염', '황토', '뇌명', '혈흔', '독무', '심연'].map((n) => [n, true])]);
    expect(rows.some((r) => r.secret)).toBe(false);
  });
  it('색 열기 = 누적 흡수 기준 그대로 → 칩 열림 · 고르면 입음 · 못 연 색은 못 입음', () => {
    const s = newSaveData('hollow', NOW);
    applyStartLook(s, getFaction('hollow'), 0.5);
    expect(equipSkin(s, 'hollowfire')).toBe(false);
    s.evolution.lifeElementAbsorbs = { fire: BALANCE.provisional.skinUnlock.elementAbsorbs };
    expect(claimSkinUnlocks(s, NOW)).toEqual(['hollowfire']);
    const card = characterSkinEntries('hollow', { test: false, owned: s.shared.cosmetics, dex: [] }).find((r) => r.colorPick)!;
    expect(card.variants.find((v) => v.id === 'hollowfire')!.locked).toBeUndefined();
    expect(equipSkin(s, 'hollowfire')).toBe(true);
    expect(s.skin).toBe('hollowfire');
  });
  it('이미 얻은 속성 스킨(옛 세이브) = 그 색 열림·입은 것 그대로 (불러오기 거쳐도)', () => {
    const s = newSaveData('hollow', NOW);
    applyStartLook(s, getFaction('hollow'), 0.5);
    s.shared.cosmetics.push(skinItemId('hollowkyo'));
    s.skin = 'hollowkyo';
    const m = migrateSave(JSON.parse(JSON.stringify(s))) as SaveData;
    expect(m.skin).toBe('hollowkyo');
    const card = characterSkinEntries('hollow', { test: false, owned: m.shared.cosmetics, dex: [] }).find((r) => r.colorPick)!;
    expect(card.variants.filter((v) => !v.locked).map((v) => v.id)).toEqual(['hollowstart', 'hollowkyo']);
  });
  it('테스트 모드 = 9색 전부 열림, 카드 하나', () => {
    const cards = characterSkinEntries('hollow', { test: true, owned: [], dex: [] }).filter((r) => r.colorPick);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.variants.every((v) => !v.locked)).toBe(true);
    expect(cards[0]!.variants).toHaveLength(9);
  });
});

// C.648 (GDD 9-1·9-3·6-6·5-3·5-5·14절 v6.375, 사용자 2026-12-05 UI 9건): 무기 대각선·무기 능력 칸 · 장비 칸 → 분류 탭 · 블록 장착 제목 ·
// 소모품 '사용' 칩 삭제 · 캐릭터 변경 카드 그림 칸 안 · 다시 뽑기권 삭제(형식 111 환급) · 타일 합성 창(같은 3장 / 다른 3장 = 무작위 +) · 장비 빈 안내 삭제 · 머리 줄 [?]·재화 칩
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { GOLD_ITEMS, WANDERER_ITEMS } from '../src/data/shop';
import { baseTilesFor, upgradeIdOf } from '../src/data/tiles';
import { createRng, nextFloat } from '../src/engine/rng';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, synthesizeTile, synthesizeTiles, synthPreview, synthRandomPool, type SaveData } from '../src/game';
import { inventoryOf } from '../src/inventory';
import { getFaction } from '../src/data/factions';
import { actionChipOf } from '../src/ui/lcdScreens';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const COST = BALANCE.provisional.tileVariants.synthCost;

function withTiles(n: Record<string, number>): SaveData {
  const s = newSaveData('hollow', 1);
  s.tiles.unlocked = true;
  s.tiles.collection = { ...n };
  return s;
}

describe('타일 합성 (GDD 6-6 v6.375)', () => {
  const [a, b, c] = baseTilesFor('hollow').filter((t) => upgradeIdOf(t.id)).map((t) => t.id);
  it('재료 칸 3개: 덜 차면 결과 없음 · 같은 3장 = 그 타일 + · 하나라도 다르면 ?(무작위)', () => {
    expect(COST).toBe(3);
    expect(synthPreview('hollow', [a!, a!, null])).toEqual({ kind: 'none' });
    expect(synthPreview('hollow', [a!, a!, a!])).toEqual({ kind: 'same', upgradedId: `${a}-plus` });
    expect(synthPreview('hollow', [a!, b!, c!])).toEqual({ kind: 'random' });
    expect(synthPreview('hollow', [a!, a!, b!])).toEqual({ kind: 'random' });
    expect(synthPreview('hollow', [`${a}-plus`, a!, a!])).toEqual({ kind: 'none' }); // 상위 타일은 재료가 아니다
  });
  it('같은 타일 3장 → 그 타일 + 1장 (옛 synthesizeTile 그대로)', () => {
    const s = withTiles({ [a!]: 4 });
    expect(synthesizeTiles(s, [a!, a!, a!])).toEqual({ ok: true, upgradedId: `${a}-plus` });
    expect(s.tiles.collection[a!]).toBe(1);
    expect(s.tiles.collection[`${a}-plus`]).toBe(1);
    expect(synthesizeTile(s, a!).ok).toBe(false); // 1장 남음
  });
  it('서로 다른 3장 → 이 종족 + 타일 중 균등 무작위 1장, 재료는 장수만큼 빠진다 · 같은 시드면 같은 결과', () => {
    const pool = synthRandomPool('hollow');
    expect(pool.length).toBe(baseTilesFor('hollow').filter((t) => upgradeIdOf(t.id)).length);
    const run = (seed: number) => {
      const s = withTiles({ [a!]: 1, [b!]: 1, [c!]: 1 });
      const rng = createRng(seed);
      const r = synthesizeTiles(s, [a!, b!, c!], () => nextFloat(rng));
      return { r, s };
    };
    const one = run(7);
    expect(one.r.ok && one.r.random).toBe(true);
    if (!one.r.ok) throw new Error('fail');
    expect(pool).toContain(one.r.upgradedId);
    expect([one.s.tiles.collection[a!], one.s.tiles.collection[b!], one.s.tiles.collection[c!]]).toEqual([0, 0, 0]);
    expect(one.s.tiles.collection[one.r.upgradedId]).toBe(1);
    const again = run(7);
    expect(again.r).toEqual(one.r);
    // 균등: 많이 돌리면 + 타일이 다 한 번 이상 나온다
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const s = withTiles({ [a!]: 1, [b!]: 1, [c!]: 1 });
      const r = synthesizeTiles(s, [a!, b!, c!], () => (i + 0.5) / 400);
      if (r.ok) seen.add(r.upgradedId);
    }
    expect([...seen].sort()).toEqual([...pool].sort());
  });
  it('2장 + 1장 섞어 넣기도 무작위, 장수가 모자라면 거절', () => {
    const s = withTiles({ [a!]: 1, [b!]: 1 });
    expect(synthesizeTiles(s, [a!, a!, b!])).toEqual({ ok: false, reason: '가진 장수가 모자라다' });
    expect(synthesizeTiles(s, [a!, b!])).toEqual({ ok: false, reason: '타일 3장이 필요하다' });
    expect(synthesizeTiles(withTiles({ 'event-merchant': 3 }), ['event-merchant', 'event-merchant', 'event-merchant']).ok).toBe(false);
  });
  it('화면: [합성] → 합성 창(위 결과 1칸·아래 재료 3칸, 다르면 ?) — 옛 합성 목록 없음', () => {
    const lcd = read('src/ui/lcdScreens.ts');
    expect(lcd).toContain('openTileSynth(save,');
    expect(lcd).not.toContain('chestUi.synth');
    const v = read('src/ui/tileSynthView.ts');
    expect(v).toContain("el('b', 'bha-tsynth__q', '?')");
    expect(v).toContain("'bha-tsynth__mats'");
  });
});

describe('다시 뽑기권 삭제 (GDD 5-3 v6.375)', () => {
  it('상점·우라하라·세이브에 없다', () => {
    expect(GOLD_ITEMS.some((g) => g.id === 'reroll' || (g.kind as string) === 'reroll')).toBe(false);
    expect(WANDERER_ITEMS.some((w) => (w.kind as string) === 'reroll')).toBe(false);
    const s = newSaveData('hollow', 1);
    expect('rerollTickets' in s.shared).toBe(false);
    expect(inventoryOf(s, getFaction('hollow')).some((e) => e.id === 'reroll')).toBe(false);
    expect(read('src/ui/absorbView.ts')).not.toContain('다시 뽑기 ·');
  });
  it('형식 110 → 111: 남은 장수 × 120 골드 환급, 칸 삭제 · 0장이면 골드 그대로', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(111);
    expect(BALANCE.shop.rerollRefundGold).toBe(120);
    const old = newSaveData('hollow', 1) as unknown as { shared: Record<string, unknown> };
    old.shared.rerollTickets = 3;
    old.shared.tradeCoins = 50;
    SAVE_MIGRATIONS[110]!(old as never);
    expect(old.shared.tradeCoins).toBe(50 + 360);
    expect('rerollTickets' in old.shared).toBe(false);
    const zero = newSaveData('hollow', 1) as unknown as { shared: Record<string, unknown> };
    zero.shared.rerollTickets = 0;
    zero.shared.tradeCoins = 7;
    SAVE_MIGRATIONS[110]!(zero as never);
    expect(zero.shared.tradeCoins).toBe(7);
  });
  it('형식 110 세이브를 불러오면 환급된 골드로 이어 쓴다', () => {
    const raw = JSON.parse(JSON.stringify(newSaveData('hollow', 1))) as Record<string, any>;
    raw.meta.format = 110;
    raw.shared.rerollTickets = 2;
    raw.shared.tradeCoins = 10;
    const m = migrateSave(raw)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.shared.tradeCoins).toBe(10 + 240);
    expect('rerollTickets' in m.shared).toBe(false);
  });
});

describe('가방 화면 (C.648)', () => {
  it('장비 칸을 누르면 끼고 있든 없든 그 분류 탭으로 (옵션 창 없음) · 펫 칸도', () => {
    const v = read('src/ui/equipView.ts');
    expect(v).toContain("    b.onclick = () => {\n      ui.tab = GEAR_SLOT_KIND[s];\n      redraw(`slot:${s}`);\n    };");
    expect(v).not.toMatch(/if \(it\) return openGear/);
    expect(v).not.toMatch(/if \(pid\) return openPet/);
    expect(v).not.toContain('장비가 없다. 모험 드롭');
  });
  it('무기 탭: 대각선 칼 · 부위 칸 제각각(일렬 아님) · 무기 능력 칸 늘 보임(버튼 창 없음)', () => {
    const v = read('src/ui/weaponView.ts');
    expect(v).toContain('weaponAbilityBox(faction, save)');
    expect(v).not.toContain("label: '무기 능력'");
    const ys = [...v.matchAll(/(handle|guard|blade|engrave): \{ x: (\d+), y: (\d+), t: \d+, bend/g)].map((m) => Number(m[3]));
    expect(ys.length).toBe(4);
    expect(new Set(ys).size).toBe(4); // 한 줄이 아니다
  });
  it("소모품 카드: 쓸 수 있으면 '사용' 칩 없음, 못 쓰면 이유", () => {
    expect(actionChipOf({ action: 'use' })).toBeUndefined();
    expect(actionChipOf({ action: 'use', lock: '못 쓴다' })).toBe('못 씀');
  });
  it("블록 칸 제목 = '블록 장착' (특성 칸과 구분), 칸 수 = 3 + 진화마다 +1", () => {
    expect(read('src/ui/buildPanel.ts')).toContain("panel({ title: '블록 장착'");
    expect(BALANCE.absorb.slotCount + BALANCE.provisional.evolution.slotsPerEvolution * 2).toBe(5); // 3단계 = 5칸 (사진 2 '0/5')
  });
  it('캐릭터 변경 카드 그림 = 배율 없이 칸 안 · 머리 줄 오른쪽 비움 = 잰 재화 칩 폭', () => {
    expect(read('src/ui/bha/screens-lcd.css')).toContain('.bha-charpick__card .bha-dexart > :is(img, canvas) { transform: none;');
    expect(read('src/ui/bha/corner.ts')).toContain("app.style.setProperty('--bha-corner-span'");
  });
});

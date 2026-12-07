// C.663 대장장이 (GDD 9-2 v6.390 — 사용자 2026-12-05 "대장장이는 해방하면 열리게 해." · "대장장이는 그냥 장비 제작만 하는거로 하자" ·
// "각종 초기화권은 대장장이 제작에 소모품 제작 추가해서 거기서 제작도 가능하게" · "장비 상점에 장비랑 장신구 나눠서 팔게 해라")
import { readFileSync } from 'node:fs';
import { LEGEND_BLUEPRINT_IDS } from '../src/engine/blueprint';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { GEAR_LEGENDS, getGearLegend } from '../src/data/gear';
import { MATERIAL_IDS } from '../src/data/materials';
import { SHOP_KIND_TABS } from '../src/data/shop';
import { createExpedition, rollMatDrop, type ExpeditionState } from '../src/engine/expedition';
import { enhanceMaterials } from '../src/engine/gear';
import { checkUnlocks, migrateSave, newSaveData, recordExpedition, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { enhanceGearItem } from '../src/inventory';
import { craftCost, craftItem, craftLegend, craftStar, rerollLegend, SMITH_ITEM_IDS, smithOpen } from '../src/smith';

const SX = BALANCE.provisional.smith;
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const opened = (): SaveData => {
  const s = newSaveData('hollow', 0);
  s.evolution.tierIndex = 3;
  s.evolution.ascended = true;
  checkUnlocks(s, 1);
  return s;
};
const fill = (s: SaveData, n: number) => { for (const m of MATERIAL_IDS) s.shared.items[m] = n; for (const b of LEGEND_BLUEPRINT_IDS) s.shared.items[b] = n; }; // C.681: 전설 제작 = 설계도 1장도 든다

describe('해금·데이터', () => {
  it('대장장이 = 해방 클리어 (그 전엔 닫힘, 안내 카드 unlock-smith)', () => {
    const s = newSaveData('hollow', 0);
    expect(smithOpen(s)).toBe(false);
    expect(craftLegend(s, 'lg-ouken')).toEqual({ ok: false, reason: '대장장이가 아직 열리지 않았다' });
    expect(BALANCE.provisional.unlocks.smith).toEqual({ ascended: true });
    expect(smithOpen(opened())).toBe(true);
  });
  it('전설 15개마다 그 장비 재료 2~4종 · 재료 22종이 모두 어딘가에 쓰인다', () => {
    for (const l of GEAR_LEGENDS) expect(l.materials.length).toBeGreaterThanOrEqual(2);
    expect(new Set(GEAR_LEGENDS.flatMap((l) => l.materials)).size).toBe(MATERIAL_IDS.length);
  });
  it('장비 상점 = [장비] [장신구] 두 탭', () => {
    expect(SHOP_KIND_TABS.gear).toEqual(['equipment', 'accessory']);
  });
});

describe('제작·다시 굴리기·소모품', () => {
  it('전설 제작: 재료·골드를 쓰고 ★ = 지금 권장, 기본 + 랜덤 1줄, 런 로그 gear get craft + smith craft', () => {
    const s = opened();
    expect(craftLegend(s, 'lg-ouken')).toMatchObject({ ok: false });
    fill(s, 10);
    s.shared.tradeCoins = 5000;
    const r = craftLegend(s, 'lg-ouken', 7, () => 0.1);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.item).toMatchObject({ grade: 'legendary', legend: 'lg-ouken', star: craftStar(s), plus: 0 });
    expect(Object.keys(r.item.extra!)).toHaveLength(1);
    expect(s.shared.tradeCoins).toBe(5000 - SX.craft.gold);
    for (const m of getGearLegend('lg-ouken')!.materials) expect(s.shared.items[m]).toBe(10 - SX.craft.matEach);
    expect(s.runLog.gear.at(-1)).toMatchObject({ kind: 'get', source: 'craft', legend: 'lg-ouken' });
    expect(s.runLog.smith!.at(-1)).toMatchObject({ kind: 'craft', gold: SX.craft.gold, mats: craftCost(getGearLegend('lg-ouken')!).mats });
  });
  it('랜덤 옵션 다시 굴리기: 강화·기본 옵션 그대로, 재료 + 골드', () => {
    const s = opened();
    fill(s, 20);
    s.shared.tradeCoins = 9000;
    const r = craftLegend(s, 'lg-medallion', 1, () => 0.1);
    if (!r.ok) throw new Error(r.reason);
    r.item.plus = 3;
    const base = { ...r.item.stats };
    expect(rerollLegend(s, r.item.uid, 2, () => 0.95)).toMatchObject({ ok: true });
    expect(r.item.plus).toBe(3);
    expect(r.item.stats).toEqual(base);
    expect(s.runLog.smith!.at(-1)!.kind).toBe('reroll');
  });
  it('소모품 제작: 초기화권 → 가방, 모자라면 이유', () => {
    const s = opened();
    expect(SMITH_ITEM_IDS).toEqual(['ev-reset-1', 'ev-reset-10', 'ev-reset-all', 'trait-reset']); // 코딩393 전체·특성 초기화권
    expect(craftItem(s, 'ev-reset-1')).toMatchObject({ ok: false });
    fill(s, 10);
    s.shared.tradeCoins = 1000;
    expect(craftItem(s, 'ev-reset-1')).toEqual({ ok: true, have: 1 });
    expect(s.shared.items['ev-reset-1']).toBe(1);
    expect(s.shared.tradeCoins).toBe(1000 - SX.items['ev-reset-1']!.gold);
  });
  it('원정 중에는 못 한다', () => {
    const s = opened();
    fill(s, 10);
    s.shared.tradeCoins = 5000;
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(craftLegend(s, 'lg-ouken')).toEqual({ ok: false, reason: '모험 중에는 할 수 없다' });
  });
});

describe('전설 강화 +10 = 그 장비 재료 + 골드', () => {
  it('단계마다 재료 1·1·2·2·3·3·4·4·5·5개(종류마다) + 골드 240 × 단계', () => {
    expect(BALANCE.provisional.gear.maxPlus).toBe(10);
    const s = opened();
    fill(s, 40);
    s.shared.tradeCoins = 100000;
    const r = craftLegend(s, 'lg-gikongan', 1, () => 0.2);
    if (!r.ok) throw new Error(r.reason);
    expect(enhanceMaterials(r.item)).toEqual({ 'mat-amber': 1, 'mat-glue': 1 });
    for (let i = 1; i <= 10; i++) expect(enhanceGearItem(s, r.item.uid, 3)).toMatchObject({ ok: true, plus: i });
    expect(s.shared.items['mat-amber']).toBe(40 - SX.craft.matEach - 30);
    expect(enhanceMaterials(r.item)).toBeNull();
  });
});

describe('재료 얻는 곳 확대', () => {
  it('재료 던전 4·6·9·12개 · 강적·보스 승리 재료 드롭 → 원정 끝 가방 + 런 로그 smith mat', () => {
    expect(BALANCE.provisional.specialDungeon.daily.gearMat.materials).toEqual([4, 6, 9, 12]);
    // 굴림: 강적 10%·보스 30% → 재료 1~2개 (따로 만든 난수 — 같은 시드·전투 번호면 같은 결과), 일반은 없음
    let hits = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const e = { gearDrops: true, tutorial: false, seed, battles: [], lap: 1 } as unknown as ExpeditionState;
      rollMatDrop(e, 'boss');
      rollMatDrop(e, 'normal');
      for (const f of e.matFinds ?? []) {
        hits++;
        const n = Object.values(f.mats).reduce((a, b) => a + b, 0);
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(2);
        expect(f.from).toBe('boss');
      }
    }
    expect(hits).toBeGreaterThan(200 * 0.3 * 0.6);
    expect(hits).toBeLessThan(200 * 0.3 * 1.4);
    // 정산: 원정 끝 가방 + 런 로그 smith mat (지고 와도)
    const s = newSaveData('hollow', 0);
    const e = createExpedition({ factionId: 'hollow', seed: 3, hunger: 20, condition: 80, deck: [], build: s.build, evolution: s.evolution });
    Object.assign(e, { phase: 'ended', outcome: 'defeated', endReason: 'battle-lost', lapsCompleted: 1, matFinds: [{ mats: { 'mat-amber': 2 }, lap: 1, from: 'elite' }] });
    recordExpedition(s, e, 50);
    expect(s.shared.items['mat-amber']).toBe(2);
    expect(s.runLog.smith!.at(-1)).toMatchObject({ kind: 'mat', source: 'drop', from: 'elite', mats: { 'mat-amber': 2 } });
  });
});

describe('세이브·화면', () => {
  it('형식 116, 115 → 116 은 구조 보정 없음 · 해방 클리어 슬롯은 불러올 때 대장장이가 열린다', () => {
    expect(SAVE_FORMAT_VERSION).toBe(119); // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115)
    const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
    s.meta.format = 115;
    s.evolution.ascended = true;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.meta.format).toBe(119);
    expect(smithOpen(m)).toBe(true);
  });
  it('시장 대장장이 = 화면 · 상세 창 "전설 옵션: 준비 중" · 종족 분기 없음', () => {
    const v = read('src/ui/smithView.ts');
    expect(v).toContain("'전설 옵션: 준비 중'");
    for (const f of ['src/smith.ts', 'src/ui/smithView.ts']) expect(read(f)).not.toMatch(/'hollow'|'shinigami'/);
  });
});

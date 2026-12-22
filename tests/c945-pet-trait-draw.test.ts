// C.945 (사용자 2026-12-22): 펫 공통 특성 뽑기 · 각인석 '장착' 말 · 장비 1,000칸 · 특수던전 입장권 칩
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { PET_TRAIT_ICONS } from '../src/data/shop';
import { grantGear, gearFull, rollGear, sanitizeGear } from '../src/engine/gear';
import { addPetTrait, bestPetTrait, grantPet, PET_TRAIT_KINDS, petTraitDrawsLeft, setPetTrait } from '../src/engine/pet';
import { drawGacha, gachaDrawState, gachaOdds } from '../src/gachaDraw';
import { migrateSave, newSaveData } from '../src/game';
import { sellBulk, sellRows } from '../src/sell';
import { buyShopItem, goldRows } from '../src/shop';
import { rowWindow } from '../src/ui/bha/lazyGrid';

const ID = 'gacha-pet-trait';
const MAX = BALANCE.provisional.pets.common.maxPlus;
const H = getFaction('hollow');
const open = (fid = 'hollow', gold = 1e8) => { const s = newSaveData(fid, 1); s.shared.tradeCoins = gold; s.shared.unlocks.pet = 1; grantPet(s.shared.pets, 'pet-kon', 1); return s; };

describe('펫 공통 특성 뽑기', () => {
  it('펫 해금 전 = 잠금, 아무것도 안 바뀐다 (두 종족)', () => {
    for (const fid of ['hollow', 'shinigami']) {
      const s = newSaveData(fid, 1); s.shared.tradeCoins = 1e6;
      const f = getFaction(fid);
      const row = goldRows(s, f).find((r) => r.id === ID)!;
      expect([row.canBuy, !!row.lock]).toEqual([false, true]);
      expect(drawGacha(s, f, ID, 1).ok).toBe(false);
      expect([s.shared.tradeCoins, s.shared.pets.traits.length]).toEqual([1e6, 0]);
    }
  });
  it('1회 10,000 · 10회 100,000, 16종 같은 확률', () => {
    const s = open();
    expect(gachaDrawState(s, H, ID, 1)).toMatchObject({ n: 1, total: 10000, reason: null });
    expect(gachaDrawState(s, H, ID, 10)).toMatchObject({ n: 10, total: 100000 });
    const rows = gachaOdds(s, ID).flatMap((o) => o.rows);
    expect(rows).toHaveLength(16);
    expect(new Set(rows.map((r) => r.p))).toEqual(new Set([1 / 16]));
    const got = PET_TRAIT_KINDS.map((_, i) => { const r = buyShopItem(open(), H, ID, 1, () => (i + 0.5) / 16); return r.ok ? r.petTrait!.kind : ''; });
    expect(got).toEqual([...PET_TRAIT_KINDS]);
    for (const k of PET_TRAIT_KINDS) expect(PET_TRAIT_ICONS[k] ?? PET_TRAIT_ICONS.elem).toBeTruthy();
  });
  it('처음 = 보유 +0, 다시 = 강화 +1, 장착 칸은 그대로, 런 로그에 남는다', () => {
    const s = open();
    const a = buyShopItem(s, H, ID, 1, () => 0);
    if (!a.ok) throw new Error(a.reason);
    expect(a.petTrait).toMatchObject({ plus: 0, isNew: true });
    setPetTrait(s.shared.pets, 'pet-kon', 0, a.petTrait!.uid);
    const b = buyShopItem(s, H, ID, 2, () => 0);
    expect(b.ok && b.petTrait).toMatchObject({ uid: a.petTrait!.uid, plus: 1, isNew: false });
    expect(s.shared.pets.owned['pet-kon']!.slots[0]).toBe(a.petTrait!.uid);
    expect(s.shared.tradeCoins).toBe(1e8 - 20000);
    expect(s.runLog.pets.map((p) => [p.kind, p.draw])).toEqual([['traitGet', true], ['traitEnhance', true]]);
  });
  it('최대 강화 종류는 빠지고, 전부 최대면 "다 모았습니다"', () => {
    const s = open();
    const uid = addPetTrait(s.shared.pets, PET_TRAIT_KINDS[0]!)!;
    s.shared.pets.traits.find((t) => t.uid === uid)!.plus = MAX;
    expect(petTraitDrawsLeft(s.shared.pets)).toBe(15 * (MAX + 1));
    const r = buyShopItem(s, H, ID, 1, () => 0);
    expect(r.ok && r.petTrait!.kind).toBe(PET_TRAIT_KINDS[1]);
    for (const k of PET_TRAIT_KINDS) { if (!bestPetTrait(s.shared.pets, k)) addPetTrait(s.shared.pets, k); }
    for (const t of s.shared.pets.traits) t.plus = MAX;
    s.shared.pets.traits.at(-1)!.plus = MAX - 3;
    expect(gachaDrawState(s, H, ID, 10)).toMatchObject({ n: 3, total: 30000 }); // 남은 만큼만
    expect(drawGacha(s, H, ID, 10).ok).toBe(true);
    const gold = s.shared.tradeCoins;
    expect(goldRows(s, H).find((x) => x.id === ID)!.lock).toBe('다 모았습니다');
    expect(drawGacha(s, H, ID, 1).ok).toBe(false);
    expect(s.shared.tradeCoins).toBe(gold);
  });
  it('옛 세이브: 같은 종류 여러 개·강화·장착 칸이 불러와도 그대로, 뽑으면 가장 높은 것이 오른다', () => {
    const s = open();
    const [a, b] = [addPetTrait(s.shared.pets, 'heal')!, addPetTrait(s.shared.pets, 'heal')!];
    s.shared.pets.traits.find((t) => t.uid === b)!.plus = 4;
    setPetTrait(s.shared.pets, 'pet-kon', 2, a);
    const back = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(back.shared.pets).toEqual(s.shared.pets);
    const i = PET_TRAIT_KINDS.indexOf('heal' as never);
    const r = buyShopItem(back, H, ID, 1, () => (i + 0.5) / 16);
    expect(r.ok && r.petTrait).toMatchObject({ uid: b, plus: 5 });
  });
});

describe('각인석 말 = 장착', () => {
  it('화면 문구에 박다 계열 없음 (주석 제외)', () => {
    const files = ['src/ui/weaponView.ts', 'src/ui/engraveView.ts', 'src/data/economy/index.ts', 'src/weapon.ts', 'src/data/shop/blurbs.json', ...readdirSync('src/data/tutorial').map((f) => `src/data/tutorial/${f}`).filter((f) => f.endsWith('.json'))];
    for (const f of files) expect(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), f).not.toMatch(/박[을은는힌힘혀힙아기음]|박다/);
  });
});

describe('장비 1,000칸', () => {
  const full = () => { const s = newSaveData('hollow', 1); while (!gearFull(s.shared.gear)) grantGear(s.shared.gear, rollGear({ grade: s.shared.gear.items.length % 2 ? 'rare' : 'normal', star: 1 }, Math.random), 1); return s; };
  it('1,000개까지 들고 불러와도 그대로, 1,001번째는 안 들어간다', () => {
    const s = full();
    expect(s.shared.gear.items).toHaveLength(1000);
    expect(grantGear(s.shared.gear, rollGear({ grade: 'normal', star: 1 }, Math.random), 1)).toBeNull();
    expect(sanitizeGear(JSON.parse(JSON.stringify(s.shared.gear))).items).toEqual(s.shared.gear.items);
  });
  it('일괄 판매: 고른 것만, 합계 = 줄 값의 합', () => {
    const s = full();
    const pick = sellRows(s, H).filter((e) => e.grade === 'normal');
    const r = sellBulk(s, H, pick.map((e) => e.key), 'test', 1);
    expect(r).toEqual({ lines: pick.length, count: pick.length, gold: pick.reduce((a, e) => a + e.unit, 0) });
    expect(s.shared.gear.items).toHaveLength(1000 - pick.length);
    expect(s.shared.gear.items.every((i) => i.grade !== 'normal')).toBe(true);
    expect(s.runLog.sales).toHaveLength(pick.length);
  });
  it('보이는 줄만: 창 범위는 보이는 줄을 다 담고 양 끝에서 넘치지 않는다', () => {
    expect(rowWindow(0, 180, 90, 250)).toEqual([0, 5]);
    expect(rowWindow(9000, 180, 90, 250)).toEqual([97, 105]);
    expect(rowWindow(250 * 90 - 180, 180, 90, 250)).toEqual([245, 250]);
  });
});

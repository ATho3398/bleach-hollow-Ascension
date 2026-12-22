// C.953 (펫 특성 = 재료 강화·티어) · C.945 (사용자 2026-12-22): 펫 공통 특성 뽑기 · 각인석 '장착' 말 · 장비 1,000칸 · 특수던전 입장권 칩
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { PET_TRAIT_ICONS } from '../src/data/shop';
import { grantGear, gearFull, rollGear, sanitizeGear } from '../src/engine/gear';
import { addPetTrait, applyPetsToParams, grantPet, PET_TRAIT_KINDS, petTraitMaterials, petTraitTier, setPetTrait } from '../src/engine/pet';
import { drawGacha, gachaDrawState, gachaOdds } from '../src/gachaDraw';
import { migrateSave, newSaveData } from '../src/game';
import { enhancePetTraitWithGold } from '../src/inventory';
import { normalPetTraitRows, sellBulk, sellEntry, sellRows } from '../src/sell';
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
  it('1회 10,000 · 10회 100,000, 티어 60/27/11/2 · 티어 안에서는 같은 확률', () => {
    const s = open();
    expect(gachaDrawState(s, H, ID, 1)).toMatchObject({ n: 1, total: 10000, reason: null });
    expect(gachaDrawState(s, H, ID, 10)).toMatchObject({ n: 10, total: 100000 });
    const parts = gachaOdds(s, ID);
    expect(parts.map((o) => [o.grade, o.rows.length, Math.round(o.rows.reduce((x, r) => x + r.p, 0) * 100)])).toEqual([['normal', 5, 60], ['rare', 13, 27], ['epic', 2, 11], ['legendary', 1, 2]]);
    for (const o of parts) expect(new Set(o.rows.map((r) => r.p)).size).toBe(1);
    expect(parts.flatMap((o) => o.rows)).toHaveLength(PET_TRAIT_KINDS.length);
    // 표와 실제 뽑기가 같다
    const n = 20000, got: Record<string, number> = {};
    let x = 7; const rand = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const t = open('hollow', 1e12);
    for (let i = 0; i < n; i++) { const r = buyShopItem(t, H, ID, 1, rand); if (r.ok) { const g = petTraitTier(r.petTrait!.kind); got[g] = (got[g] ?? 0) + 1; } }
    for (const [g, p] of Object.entries(BALANCE.provisional.gacha.petTraitDraw.grades)) expect(Math.abs(got[g]! / n - p / 100), g).toBeLessThan(0.012);
    for (const k of PET_TRAIT_KINDS) expect(PET_TRAIT_ICONS[k] ?? (k.startsWith('elem:') && PET_TRAIT_ICONS.elem), k).toBeTruthy();
  });
  it('처음 = 본체 +0, 또 나오면 개수만 는다(자동 강화 없음), 런 로그에 남는다', () => {
    const s = open();
    const a = buyShopItem(s, H, ID, 1, () => 0);
    if (!a.ok) throw new Error(a.reason);
    expect(a.petTrait).toMatchObject({ isNew: true, count: 1 });
    const k = a.petTrait!.kind;
    expect(petTraitTier(k)).toBe('normal');
    setPetTrait(s.shared.pets, 'pet-kon', 0, a.petTrait!.uid);
    const b = buyShopItem(s, H, ID, 2, () => 0);
    expect(b.ok && b.petTrait).toMatchObject({ uid: a.petTrait!.uid, isNew: false, count: 2 });
    expect(s.shared.pets.traits).toEqual([{ uid: a.petTrait!.uid, kind: k, plus: 0 }]);
    expect(s.shared.pets.spare).toEqual({ [k]: 1 });
    expect(s.shared.pets.owned['pet-kon']!.slots[0]).toBe(a.petTrait!.uid);
    expect(s.shared.tradeCoins).toBe(1e8 - 20000);
    expect(s.runLog.pets.map((p) => [p.kind, p.draw])).toEqual([['traitGet', true], ['traitGet', true]]);
  });
  it('10회 = 레어 이상 1개 확정, 1회는 확정 없음', () => {
    const low = () => 0; // 늘 가장 낮은 티어
    const s = open();
    const r = drawGacha(s, H, ID, 10, 1, low);
    if (!r.ok) throw new Error(r.reason);
    expect(r.results.map((x) => petTraitTier(x.petTrait!.kind))).toEqual([...Array(9).fill('normal'), 'rare']);
    const one = drawGacha(s, H, ID, 1, 1, low);
    expect(one.ok && petTraitTier(one.results[0]!.petTrait!.kind)).toBe('normal');
    expect(gachaOdds(s, ID)[0]!.note).toContain('10회 뽑기는 레어 이상 1개 확정');
  });
  it('전부 +10 이어도 계속 뽑힌다', () => {
    const s = open();
    for (const k of PET_TRAIT_KINDS) addPetTrait(s.shared.pets, k);
    for (const t of s.shared.pets.traits) t.plus = MAX;
    expect(goldRows(s, H).find((x) => x.id === ID)!.lock).toBeNull();
    const r = drawGacha(s, H, ID, 10);
    expect(r.ok && r.results.length).toBe(10);
    expect(Object.values(s.shared.pets.spare).reduce((a, n) => a + n, 0)).toBe(10);
  });
});

describe('펫 공통 특성 강화 = 같은 특성 1개 + 골드', () => {
  const have = (kind: string, spare: number, gold = 1e8) => { const s = open('hollow', gold); const uid = addPetTrait(s.shared.pets, kind)!; if (spare) s.shared.pets.spare[kind] = spare; setPetTrait(s.shared.pets, 'pet-kon', 0, uid); return { s, uid }; };
  it('값 = 5,000 × 다음 단계, 재료 1개씩, 최대 +10, 장착은 그대로', () => {
    const { s, uid } = have('stat:atk', MAX + 2);
    let gold = 1e8;
    for (let i = 1; i <= MAX; i++) { gold -= 5000 * i; expect(enhancePetTraitWithGold(s, uid, 1)).toEqual({ ok: true, plus: i }); expect(s.shared.tradeCoins).toBe(gold); }
    expect(s.shared.pets.spare['stat:atk']).toBe(2);
    expect(enhancePetTraitWithGold(s, uid, 1).ok).toBe(false);
    expect(s.shared.pets.spare['stat:atk']).toBe(2);
    expect(s.shared.pets.owned['pet-kon']!.slots[0]).toBe(uid);
  });
  it('재료가 없거나 골드가 모자라면 아무것도 안 바뀐다 — 본체는 재료가 아니다', () => {
    for (const { s, uid } of [have('heal', 0), have('heal', 1, 4999)]) {
      const before = JSON.stringify(s);
      expect(enhancePetTraitWithGold(s, uid, 1).ok).toBe(false);
      expect(JSON.stringify(s)).toBe(before);
    }
  });
  it('옛 세이브의 같은 종류 여러 개: 장착·강화한 것은 남고, 놀고 있는 +0 만 재료가 된다', () => {
    const { s, uid } = have('heal', 0);
    const [idle, up] = [addPetTrait(s.shared.pets, 'heal')!, addPetTrait(s.shared.pets, 'heal')!];
    s.shared.pets.traits.find((t) => t.uid === up)!.plus = 4;
    expect(petTraitMaterials(s.shared.pets, uid)).toBe(1);
    expect(enhancePetTraitWithGold(s, uid, 1)).toEqual({ ok: true, plus: 1 });
    expect(s.shared.pets.traits.map((t) => [t.uid, t.plus])).toEqual([[uid, 1], [up, 4]]);
    expect(idle).toBeTruthy();
    expect(enhancePetTraitWithGold(s, uid, 1).ok).toBe(false);
  });
  it('형식 150 세이브: 특성·강화·장착 그대로, 남는 것 0 · 저장 왕복', () => {
    const { s, uid } = have('revive', 0);
    s.shared.pets.traits[0]!.plus = 6;
    const old = JSON.parse(JSON.stringify(s)); delete old.shared.pets.spare; old.meta.format = 150;
    const back = migrateSave(old)!;
    expect(back.shared.pets).toEqual(s.shared.pets);
    expect(back.shared.pets.owned['pet-kon']!.slots[0]).toBe(uid);
    back.shared.pets.spare = { revive: 3 };
    expect(migrateSave(JSON.parse(JSON.stringify(back)))!.shared.pets.spare).toEqual({ revive: 3 });
    const bad = JSON.parse(JSON.stringify(back)); bad.shared.pets.spare = { revive: -2, 'no-such': 5, heal: 'x' };
    expect(migrateSave(bad)!.shared.pets.spare).toEqual({});
  });
  it('노말 = 고정값: 능력치에 +3 만 더한다', () => {
    const base = { hp: 100, atk: 100, int: 100, def: 100, spr: 100, aspd: 100, bspd: 100 };
    const p = { playerStats: { ...base } } as never as Parameters<typeof applyPetsToParams>[0];
    applyPetsToParams(p, { id: 'pet-kon', level: 0, traits: [{ kind: 'flat:atk', plus: 0 }, { kind: 'stat:atk', plus: 0 }] });
    expect(p.playerStats!.atk).toBeCloseTo(100 * 1.04 + 3);
    expect({ ...p.playerStats!, atk: 100 }).toEqual(base);
  });
});

describe('펫 공통 특성 판매', () => {
  it('티어 값 · 장착·강화한 것 제외 · 노말 모두 판매 · 뽑아서 팔면 손해', () => {
    const s = open();
    const [worn, up, idle] = [addPetTrait(s.shared.pets, 'flat:atk')!, addPetTrait(s.shared.pets, 'stat:atk')!, addPetTrait(s.shared.pets, 'revive')!];
    setPetTrait(s.shared.pets, 'pet-kon', 0, worn);
    s.shared.pets.traits.find((t) => t.uid === up)!.plus = 1;
    Object.assign(s.shared.pets.spare, { 'flat:atk': 3, 'flat:hp': 2 });
    const rows = sellRows(s, H).filter((e) => e.key.startsWith('pettrait-'));
    expect(rows.map((e) => [e.key, e.count, e.unit])).toEqual([['pettrait-revive', 1, 15000], ['pettrait-flat:hp', 2, 300], ['pettrait-flat:atk', 3, 300]]);
    expect(sellBulk(s, H, normalPetTraitRows(s, H).map((e) => e.key), 'pet', 1)).toEqual({ lines: 2, count: 5, gold: 1500 });
    expect(s.shared.pets.traits.map((t) => t.uid)).toEqual([worn, up, idle]);
    expect(s.shared.pets.spare).toEqual({});
    expect(sellEntry(s, H, 'pettrait-revive', 1, 'pet', 1)).toMatchObject({ ok: true, gold: 15000 });
    expect(s.shared.pets.traits.map((t) => t.uid)).toEqual([worn, up]);
    const g = BALANCE.provisional.gacha.petTraitDraw;
    const mean = Object.entries(g.grades).reduce((a, [k, p]) => a + (p / 100) * BALANCE.provisional.pets.common.sell[k]!, 0);
    expect(mean).toBeLessThan(g.price / 5);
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

// C.796 (GDD 9-1, 사용자 2026-12-10 "각인칸은 이미지 없이 하고, 각인칸 3개 띄우는거로 가자. 그리고 소모품에 각인탭 만들어놓고, 각인 강화는 거기서 하는거로 … 각인 슬롯 자체는 강화 없애. 아예 시스템상 없애."
//  · "합성도 가능하고 합성한걸 강화도 할거임. 아래등급 각인석 3개 합성하면 확률로 윗등급 각인석 뜸. 각인석 강화는 단순히 수치 증가고 +3강까지 가능"):
// 각인 부위 강화 삭제(칸 3개 고정) · 각인석 강화(+3) · 각인석 합성 · 세이브 변환(환급) · 가방 소모품 '각인' 칸.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { ENGRAVE_SLOTS, engraveFuseGrade, engraveFuseInfo, engraveId, engravePlusCost, engravePlusNext, engraveValue, newWeaponState, parseEngraveId, rollEngraveFuse, sanitizeWeapon, weaponCarryItems, weaponCostTo, WEAPON_PARTS, WEAPON_SPOTS } from '../src/engine/weapon';
import { migrateEngraveTrack, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS } from '../src/game';
import { enhanceEngrave, engraveName, fuseEngraves, setEngrave } from '../src/weapon';
import { bagGroupOf } from '../src/ui/lcdScreens';
import { uiSource } from './helpers/uiSource';

const W = BALANCE.provisional.weapon;
const NOW = 1_800_000_000_000;
function rich(gold = 1e7, stones = 1e5) {
  const s = newSaveData('shinigami', 0);
  s.evolution.tierIndex = 3;
  s.shared.tradeCoins = gold;
  s.shared.refineStones = stones;
  return s;
}

describe('각인 부위 강화 삭제 — 칸 3개 고정', () => {
  it('강화 부위 = 손잡이·코등이·칼날 3개, 화면 자리 = 각인까지 4개, 새 무기 = 빈 각인 칸 3개', () => {
    expect([...WEAPON_PARTS]).toEqual(['handle', 'guard', 'blade']);
    expect([...WEAPON_SPOTS]).toEqual(['handle', 'guard', 'blade', 'engrave']);
    expect(ENGRAVE_SLOTS).toBe(3);
    expect(newWeaponState()).toEqual({ parts: { handle: 0, guard: 0, blade: 0 }, engraves: [null, null, null] });
    expect('slotLevels' in W).toBe(false);
  });
  it('강화 없이 세 칸 모두 박을 수 있다', () => {
    const s = rich();
    const id = engraveId('atk', 'rare');
    s.shared.engraves[id] = 3;
    expect([0, 1, 2].map((i) => setEngrave(s, i, id, NOW))).toEqual([true, true, true]);
    expect(setEngrave(s, 3, id, NOW)).toBe(false);
  });
  it('옛 세이브(형식 132): 각인 부위 단계까지 쓴 골드·제련석 환급 · 부위 삭제 · 박힌 각인석 그대로 3칸', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(133);
    expect(typeof SAVE_MIGRATIONS[132]).toBe('function');
    const s = rich(100, 5);
    const stone = engraveId('aspd', 'epic');
    (s as unknown as { weapon: unknown }).weapon = { parts: { handle: 7, guard: 0, blade: 30, engrave: 50 }, engraves: [stone, null] };
    migrateEngraveTrack(s);
    const back = weaponCostTo(50);
    expect(back.gold).toBeGreaterThan(0);
    expect(s.shared.tradeCoins).toBe(100 + back.gold);
    expect(s.shared.refineStones).toBe(5 + back.stones);
    expect(sanitizeWeapon(s.weapon)).toEqual({ parts: { handle: 7, guard: 0, blade: 30 }, engraves: [stone, null, null] });
  });
});

describe('각인석 강화 (+3까지, 수치만 증가)', () => {
  it('id: 강화 0 = 옛 id 그대로, 강화 n = 꼬리 :n · 최대 넘는 꼬리는 모르는 id', () => {
    expect(engraveId('atk', 'rare')).toBe('eg:atk:rare');
    expect(engraveId('atk', 'rare', 2)).toBe('eg:atk:rare:2');
    expect(parseEngraveId('eg:atk:rare')).toEqual({ effect: 'atk', grade: 'rare', plus: 0 });
    expect(parseEngraveId('eg:atk:rare:3')).toEqual({ effect: 'atk', grade: 'rare', plus: 3 });
    for (const bad of ['eg:atk:rare:0', 'eg:atk:rare:4', 'eg:atk:rare:x', 'eg:atk:rare:1:1']) expect(parseEngraveId(bad)).toBeNull();
    expect(W.engravePlus.max).toBe(3);
  });
  it('효과: 강화할수록 꼭 커진다(모든 효과·등급) · 강화 0 값은 옛 값 그대로', () => {
    for (const [effect, vals] of Object.entries(W.engrave)) {
      (['normal', 'rare', 'epic', 'legendary'] as const).forEach((g, gi) => {
        const v = [0, 1, 2, 3].map((n) => engraveValue(engraveId(effect as 'atk', g, n)));
        expect(v[0]).toBe(vals[gi]);
        for (let n = 1; n <= 3; n++) expect(v[n]!, `${effect} ${g} +${n}`).toBeGreaterThan(v[n - 1]!);
      });
    }
  });
  it('비용 = 단계 값 × 등급 배율, 최대면 null · 비싸다(전설 +1 한 번 > 무기 부위 하나 0→100 총비용)', () => {
    expect(engravePlusCost('eg:atk:normal')).toEqual({ gold: W.engravePlus.cost.gold[0], stones: W.engravePlus.cost.stones[0] });
    expect(engravePlusCost('eg:atk:legendary:2')).toEqual({ gold: W.engravePlus.cost.gold[2]! * W.engravePlus.gradeMult[3]!, stones: W.engravePlus.cost.stones[2]! * W.engravePlus.gradeMult[3]! });
    expect(engravePlusCost('eg:atk:legendary:3')).toBeNull();
    expect(engravePlusNext('eg:atk:legendary:3')).toBeNull();
    expect(engravePlusCost('eg:atk:legendary')!.gold).toBeGreaterThan(W.costTotal.gold);
  });
  it('가방 각인석: 1개만 +1 로 바뀌고 재화가 빠진다 · 모자라면 그대로 · 런 로그 plus', () => {
    const s = rich();
    const id = engraveId('int', 'rare');
    s.shared.engraves[id] = 2;
    const c = engravePlusCost(id)!;
    const r = enhanceEngrave(s, { from: 'bag', id }, NOW);
    expect(r).toEqual({ ok: true, stone: 'eg:int:rare:1', plus: 1, gold: c.gold, stones: c.stones });
    expect(s.shared.engraves).toEqual({ [id]: 1, 'eg:int:rare:1': 1 });
    expect(s.shared.tradeCoins).toBe(1e7 - c.gold);
    expect(s.shared.refineStones).toBe(1e5 - c.stones);
    expect(s.runLog.weapon.at(-1)).toMatchObject({ kind: 'plus', stone: 'eg:int:rare:1', level: 1, gold: c.gold, stones: c.stones });
    const poor = rich(0, 0);
    poor.shared.engraves[id] = 1;
    expect(enhanceEngrave(poor, { from: 'bag', id }, NOW)).toEqual({ ok: false, reason: 'gold' });
    expect(poor.shared.engraves).toEqual({ [id]: 1 });
    expect(enhanceEngrave(poor, { from: 'bag', id: 'eg:atk:epic' }, NOW)).toEqual({ ok: false, reason: 'none' });
  });
  it('박힌 각인석: 칸 그대로 +1 → +3 까지, 그 뒤는 max · 전투 합계가 커진다 · 빼면 강화된 채 가방으로', () => {
    const s = rich();
    const id = engraveId('atk', 'legendary');
    s.shared.engraves[id] = 1;
    setEngrave(s, 1, id, NOW);
    const before = weaponCarryItems(s.weapon, s.evolution, s.factionId)[0]!.stats.atk!;
    for (let n = 1; n <= 3; n++) expect(enhanceEngrave(s, { from: 'slot', slot: 1 }, NOW)).toMatchObject({ ok: true, plus: n });
    expect(s.weapon.engraves).toEqual([null, 'eg:atk:legendary:3', null]);
    expect(enhanceEngrave(s, { from: 'slot', slot: 1 }, NOW)).toEqual({ ok: false, reason: 'max' });
    expect(weaponCarryItems(s.weapon, s.evolution, s.factionId)[0]!.stats.atk!).toBeGreaterThan(before);
    expect(setEngrave(s, 1, null, NOW)).toBe(true);
    expect(s.shared.engraves).toEqual({ 'eg:atk:legendary:3': 1 });
    expect(engraveName('eg:atk:legendary:3', getFaction('shinigami'))).toContain('각인석 +3 · ');
    expect(sanitizeWeapon({ parts: {}, engraves: ['eg:atk:legendary:3', 'eg:atk:legendary:9'] }).engraves).toEqual(['eg:atk:legendary:3', null, null]);
  });
});

describe('각인석 합성 (같은 등급 3개 → 확률로 윗등급 1개)', () => {
  it('재료 규칙: 같은 등급 3개(효과 달라도 됨) · 강화 0 · 전설은 안 됨', () => {
    expect(engraveFuseGrade(['eg:atk:rare', 'eg:int:rare', 'eg:aspd:rare'])).toBe('rare');
    expect(engraveFuseGrade(['eg:atk:rare', 'eg:int:rare'])).toBeNull();
    expect(engraveFuseGrade(['eg:atk:rare', 'eg:int:rare', 'eg:aspd:epic'])).toBeNull();
    expect(engraveFuseGrade(['eg:atk:rare', 'eg:int:rare', 'eg:aspd:rare:1'])).toBeNull();
    expect(engraveFuseGrade(['eg:atk:legendary', 'eg:int:legendary', 'eg:aspd:legendary'])).toBeNull();
    expect(engraveFuseInfo('legendary')).toBeNull();
    expect(engraveFuseInfo('normal')).toEqual({ chance: W.engraveFuse.chance[0], gold: W.engraveFuse.gold[0], to: 'rare' });
    for (const c of W.engraveFuse.chance) expect(c > 0 && c < 1).toBe(true);
  });
  it('굴림: 확률 아래 = 성공(윗등급, 효과 = 재료 중 하나) · 위 = 실패(재료 중 1개)', () => {
    const mats = ['eg:atk:rare', 'eg:atk:rare', 'eg:atk:rare'];
    expect(rollEngraveFuse(mats, () => 0)).toEqual({ success: true, out: 'eg:atk:epic' });
    expect(rollEngraveFuse(mats, () => 0.999)).toEqual({ success: false, out: 'eg:atk:rare' });
    const mixed = ['eg:atk:normal', 'eg:int:normal', 'eg:bspd:normal'];
    const seq = [0, 0.5]; // 성공 · 가운데 재료
    expect(rollEngraveFuse(mixed, () => seq.shift()!)).toEqual({ success: true, out: 'eg:int:rare' });
  });
  it('가방: 성공 = 재료 3개 빠지고 윗등급 1개 · 실패 = 1개만 남음 · 골드 차감 · 런 로그 fuse · 모자라면 그대로', () => {
    const s = rich(250000); // C.915 ×25
    s.shared.engraves = { 'eg:atk:rare': 3, 'eg:int:rare': 1 };
    const gold = engraveFuseInfo('rare')!.gold;
    expect(fuseEngraves(s, ['eg:atk:rare', 'eg:atk:rare', 'eg:atk:rare'], () => 0, NOW)).toEqual({ ok: true, success: true, stone: 'eg:atk:epic', gold });
    expect(s.shared.engraves).toEqual({ 'eg:int:rare': 1, 'eg:atk:epic': 1 });
    expect(s.shared.tradeCoins).toBe(250000 - gold);
    expect(s.runLog.weapon.at(-1)).toMatchObject({ kind: 'fuse', stone: 'eg:atk:epic', success: true, mats: ['eg:atk:rare', 'eg:atk:rare', 'eg:atk:rare'], gold });
    s.shared.engraves = { 'eg:atk:rare': 3 };
    expect(fuseEngraves(s, ['eg:atk:rare', 'eg:atk:rare', 'eg:atk:rare'], () => 0.999, NOW)).toMatchObject({ ok: true, success: false, stone: 'eg:atk:rare' });
    expect(s.shared.engraves).toEqual({ 'eg:atk:rare': 1 });
    // 가진 것보다 많이 넣음 · 골드 모자람 = 아무것도 안 바뀜
    expect(fuseEngraves(s, ['eg:atk:rare', 'eg:atk:rare', 'eg:atk:rare'], () => 0, NOW)).toEqual({ ok: false, reason: 'mats' });
    const poor = rich(0);
    poor.shared.engraves = { 'eg:atk:rare': 3 };
    expect(fuseEngraves(poor, ['eg:atk:rare', 'eg:atk:rare', 'eg:atk:rare'], () => 0, NOW)).toEqual({ ok: false, reason: 'gold' });
    expect(poor.shared.engraves).toEqual({ 'eg:atk:rare': 3 });
  });
});

describe('화면: 소모품 각인 칸 · 각인 창', () => {
  it("각인석은 가방 소모품 '각인' 칸에 놓인다(강화한 것도) — 기타 탭이 아님", () => {
    expect(bagGroupOf({ id: 'eg:atk:rare', category: 'etc' })).toBe('engrave');
    expect(bagGroupOf({ id: 'eg:atk:rare:2', category: 'etc' })).toBe('engrave');
    expect(bagGroupOf({ id: 'refine-stone', category: 'etc' })).toBe('etc');
  });
  it('각인 화면 = 장비 탭과 같은 틀 · [각인 강화] 버튼 → 소모품 각인 칸의 강화 창 · 각인 칸 머리 줄에 [각인 강화][각인 합성]', () => {
    const ev = readFileSync('src/ui/engraveWear.ts', 'utf8');
    expect(ev).toContain('openWearPage({');
    expect(ev).toContain("up.dataset.act = 'engrave-enhance'");
    expect(readFileSync('src/ui/weaponView.ts', 'utf8')).toContain('onEnhance: hd.onEngraveEnhance');
    const lcd = uiSource('lcdScreens');
    expect(lcd).toContain("itemsUi.group = 'engrave';");
    expect(lcd).toContain('openEngraveEnhance(faction, save, () => { persist(); fill(); })');
    expect(lcd).toContain("label: '각인 합성'");
  });
  it('종족 분기 없음: 새 화면 파일에 종족 id 글자가 없다', () => {
    for (const f of ['engraveView', 'engraveWear', 'petView', 'petTraitPick', 'bha/wear', 'bha/compareBox']) expect(readFileSync(`src/ui/${f}.ts`, 'utf8')).not.toMatch(/'hollow'|'shinigami'/);
  });
});

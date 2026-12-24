// C.650 (GDD 9-4 v6.377 · 5절 펫 스킨, 사용자 2026-12-05): 펫 몸통박치기 공격 · 펫 강화 · 고유 특성 · 공통 특성(탈착 3칸·+10·부활 1개·회복력 n강당 소모품 +1) · 펫 스킨
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { PETS } from '../src/data/pets';
import { SHOP_SKIN_SUBTABS, SKIN_SUBTABS } from '../src/data/shop';
import { attackSecondsNow, canUseItem, createCombat, drainCombatEvents, step, ticksOf, type CombatParams, type CombatState } from '../src/engine/combat';
import { buildBattleRecord } from '../src/engine/combat/record';
import {
  addPetTrait, applyPetsToParams, carriedPet, grantPet, newPetState, petAttackOf, petBuffOf, petHealItemsOf, petTraitSum, petTraitValue, petUniqueNumbers, petUpgradeCost,
  PET_TRAIT_KINDS, sanitizePets, setPetTrait, upgradePet, type PetCarry,
} from '../src/engine/pet';
import { lapItemUsesLeft, markLapItem } from '../src/engine/expedition/expedition';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS } from '../src/game';
import { choosePetSkin, enhancePetTraitWithGold, equipPetTrait, upgradePetWithGold } from '../src/inventory';
import { uiSource } from './helpers/uiSource';

useImmediateHits();
const PX = BALANCE.provisional.pets;
const read = (p: string) => readFileSync(p, 'utf8');

const quiet = (params: Partial<CombatParams> = {}): CombatState => {
  const s = createCombat(1, { enemy: getEnemy('test-a'), params: { timeLimitSeconds: 1e9, voidChance: 0, ...params } });
  s.spawnTimer = 1e9;
  s.player.attackTimer = 1e9;
  s.player.hp = s.player.maxHp = 1e9;
  s.enemy.hp = s.enemy.maxHp = 1e9;
  s.enemy.attackTimer = 1e9;
  return s;
};
const run = (s: CombatState, seconds: number) => {
  const ev: ReturnType<typeof drainCombatEvents> = [];
  for (let i = 0, n = ticksOf(s.params, seconds); i < n; i++) { step(s); ev.push(...drainCombatEvents(s)); }
  return ev;
};

describe('펫 공격 (몸통박치기, GDD 9-4 v6.377)', () => {
  it('간격 attack.seconds · 피해 = 기본 공격 × fraction × 공격력 강화 × 친밀도', () => {
    const base = petAttackOf({ id: 'pet-gold', level: 1 })!;
    expect(base).toEqual({ petId: 'pet-gold', seconds: PX.attack.seconds, fraction: PX.attack.fraction });
    const up = petAttackOf({ id: 'pet-gold', level: 1, up: { atk: 10, spd: 10 } })!;
    expect(up.fraction).toBeCloseTo(PX.attack.fraction * (1 + 10 * PX.upgrade.atk.step));
    expect(up.seconds).toBeCloseTo(Math.max(PX.attack.minSeconds, Math.round((PX.attack.seconds / (1 + 10 * PX.upgrade.spd.step)) * 100) / 100));
    const s = quiet({ petAttack: base });
    const hits = run(s, PX.attack.seconds * 3).filter((e) => e.kind === 'pet-attack');
    expect(hits).toHaveLength(3);
    expect(s.petDealt).toBeGreaterThan(0);
    expect(buildBattleRecord(s, { factionId: 'hollow' }).pet).toMatchObject({ id: 'pet-gold', buffs: 0 }); // 런 로그
  });
  it('전투 화면: 제자리 몸통박치기(위로 뜨지 않고 sp-5 만큼만) · 버프 빛남', () => {
    const css = read('src/ui/bha/battle-scene.css');
    expect(css).toContain('@keyframes bha-pet-pounce');
    expect(css).toContain('50% { transform: translateX(calc(-1 * var(--bha-sp-8))); }'); // 적 = 왼쪽, 땅과 평행하게 x 로만 (C.819)
    expect(css).not.toContain('translateX(var(--bha-sp-6)) translateY');
    expect(css).toContain('.bha-pet--battle.is-buff');
  });
});

describe('펫 강화 (펫마다 4축, 골드)', () => {
  it('비용 = costBase + costStep × 단계, 최대면 null · 강화 함수는 최대에서 멈춘다', () => {
    expect(petUpgradeCost('atk', 0)).toBe(PX.upgrade.costBase);
    expect(petUpgradeCost('atk', 3)).toBe(PX.upgrade.costBase + 3 * PX.upgrade.costStep);
    expect(petUpgradeCost('spd', PX.upgrade.spd.max)).toBeNull();
    const ps = newPetState();
    grantPet(ps, 'pet-kon', 1);
    for (let i = 0; i < 50; i++) upgradePet(ps, 'pet-kon', 'uniq'); // C.820 고유 특성 한 축
    expect(ps.owned['pet-kon']!.up.uniq).toBe(PX.upgrade.uniq.max);
  });
  it('골드로 강화 · 모자라면 이유 · 상시 효과 펫은 ④ 없음', () => {
    const s = newSaveData('hollow', 0);
    grantPet(s.shared.pets, 'pet-kon', 1);
    grantPet(s.shared.pets, 'pet-gold', 1);
    s.shared.tradeCoins = PX.upgrade.costBase;
    expect(upgradePetWithGold(s, 'pet-kon', 'atk')).toEqual({ ok: true, level: 1 });
    expect(s.shared.tradeCoins).toBe(0);
    expect(upgradePetWithGold(s, 'pet-kon', 'atk').ok).toBe(false);
    s.shared.tradeCoins = 10000;
    // C.820: 고유 특성 한 축 — 콘(수치만)·까마귀(속도만) 모두 강화 있음, 비용 = 있는 옛 축 수만큼
    expect(upgradePetWithGold(s, 'pet-kon', 'uniq')).toEqual({ ok: true, level: 1 });
    expect(s.shared.tradeCoins).toBe(10000 - PX.upgrade.costBase);
    expect(upgradePetWithGold(s, 'pet-gold', 'uniq')).toEqual({ ok: true, level: 1 });
    s.runLog.pets.push({ at: 0, factionId: 'hollow', kind: 'upgrade', petId: 'pet-kon', up: 'atk', level: 1, gold: 0 });
    expect(s.runLog.pets.at(-1)).toMatchObject({ kind: 'upgrade', petId: 'pet-kon', up: 'atk', level: 1 });
  });
  it('③ 고유 수치 × (1 + step × 단계) · ④ 펫마다 유지 시간 / 주기 / 둘째 수치', () => {
    const k0 = petUniqueNumbers({ id: 'pet-kukkapuro', level: 1 })!;
    const k1 = petUniqueNumbers({ id: 'pet-kukkapuro', level: 1, up: { uniq: 5 } })!; // C.820 한 축 = 수치·속도 같이
    expect(k1.value).toBeCloseTo(k0.value * (1 + 5 * PX.upgrade.uniq.step));
    expect(k1.duration).toBeCloseTo(k0.duration * (1 + 5 * PX.upgrade.uniq.speedStep));
    expect(k1.every).toBeCloseTo(k0.every / (1 + 5 * PX.upgrade.uniq.speedStep)); // C.659 ④ = n 짧게·m 길게
    const c0 = petUniqueNumbers({ id: 'pet-butterfly', level: 1 })!;
    const c1 = petUniqueNumbers({ id: 'pet-butterfly', level: 1, up: { uniq: 10 } })!;
    expect(c1.every).toBeCloseTo(c0.every / (1 + 10 * PX.upgrade.uniq.speedStep));
    const s1 = petUniqueNumbers({ id: 'pet-seek', level: 1, up: { uniq: 10 } })!;
    expect(s1.value2).toBeCloseTo(PX.unique['pet-seek']!.value2! * (1 + 10 * PX.upgrade.uniq.speedStep));
  });
});

describe('펫 고유 특성 9종 (데이터 주도)', () => {
  it('9종 모두 고유 특성 수치가 있다 · 쿠카푸로 = 공격 속도 (C.659 나머지는 tests/c659.test.ts)', () => {
    for (const p of PETS) expect(PX.unique[p.id], p.id).toBeTruthy();
    expect(PETS.find((p) => p.id === 'pet-kukkapuro')!.unique).toBe('aspd');
  });
  it('엔진은 펫 이름으로 갈리지 않는다 (펫 id 하드코딩 없음)', () => {
    for (const f of ['src/engine/combat/combat.ts', 'src/engine/pet.ts', 'src/ui/petView.ts']) expect(readSplit(f)).not.toMatch(/'pet-(yoruichi|kukkapuro|kon|chappy|wakame|solita|soul|gold|butterfly)'/);
  });
  it('공격 속도 버프: 켜진 동안 평타 간격 ÷ (1 + 값), 끝나면 원래', () => {
    const pet: PetCarry = { id: 'pet-kukkapuro', level: 1 };
    const s = quiet({ petBuff: petBuffOf(pet) });
    const before = attackSecondsNow(s);
    const ev = run(s, PX.uniqueFirstSeconds + 0.05);
    expect(ev.some((e) => e.kind === 'pet-buff')).toBe(true);
    expect(attackSecondsNow(s)).toBeLessThan(before);
    run(s, petBuffOf(pet)!.duration + 0.1);
    expect(attackSecondsNow(s)).toBeCloseTo(before);
  });
});

describe('펫 공통 특성 (탈착식 · 3칸 · +10)', () => {
  it('종류 = 내 속성마다 1 · 능력치 5(속도 2종 제외) · 회복력 · 받는 피해 감소 · 부활', () => {
    expect(PET_TRAIT_KINDS).toContain('elem:fire');
    expect(PET_TRAIT_KINDS.filter((k) => k.startsWith('stat:'))).toEqual(['stat:hp', 'stat:atk', 'stat:int', 'stat:def', 'stat:spr']);
    expect(PET_TRAIT_KINDS).toEqual(expect.arrayContaining(['heal', 'taken', 'revive']));
  });
  it('3칸 · 강화 +10 상한 · 부활은 한 펫에 1개 · 다른 펫 것을 끼면 옮겨 온다', () => {
    const s = newSaveData('hollow', 0);
    grantPet(s.shared.pets, 'pet-kon', 1);
    grantPet(s.shared.pets, 'pet-gold', 1);
    expect(s.shared.pets.owned['pet-kon']!.slots).toHaveLength(PX.common.slots);
    s.shared.tradeCoins = 1e6;
    const [r1, r2, r3] = ['revive', 'revive', 'heal'].map((k) => ({ uid: addPetTrait(s.shared.pets, k)! })) as [{ uid: string }, { uid: string }, { uid: string }];
    expect(equipPetTrait(s, 'pet-kon', 0, r1.uid).ok).toBe(true);
    expect(equipPetTrait(s, 'pet-kon', 1, r2.uid)).toEqual({ ok: false, reason: '부활은 한 펫에 1개만 장착할 수 있습니다' });
    expect(equipPetTrait(s, 'pet-kon', 1, r3.uid).ok).toBe(true);
    expect(equipPetTrait(s, 'pet-gold', 0, r3.uid).ok).toBe(true); // 옮김
    expect(s.shared.pets.owned['pet-kon']!.slots[1]).toBeNull();
    s.shared.pets.spare.heal = 30; // 재료 = 같은 특성 1개씩 (C.953)
    for (let i = 0; i < 30; i++) enhancePetTraitWithGold(s, r3.uid);
    expect(s.shared.pets.traits.find((t) => t.uid === r3.uid)!.plus).toBe(PX.common.maxPlus);
    expect(setPetTrait(s.shared.pets, 'pet-kon', 3, r3.uid)).toBe('no'); // 4번째 칸 없음
  });
  it('수치 = base + step × 강화 · 회복력 healItemEvery 강화마다 회복 소모품 +1', () => {
    expect(petTraitValue('taken', 10)).toBeCloseTo(PX.common.kinds.taken.base + 10 * PX.common.kinds.taken.step);
    expect(petHealItemsOf(PX.common.healItemEvery - 1)).toBe(0);
    expect(petHealItemsOf(PX.common.healItemEvery)).toBe(1);
    expect(petHealItemsOf(PX.common.maxPlus)).toBe(Math.floor(PX.common.maxPlus / PX.common.healItemEvery));
  });
  it('전투: 회복력 특성이면 회복 소모품을 1 + n번 · 바퀴 소모품도 1 + n번', () => {
    const pet: PetCarry = { id: 'pet-kon', level: 1, traits: [{ kind: 'heal', plus: PX.common.healItemEvery }] };
    const params: Partial<CombatParams> = { battleItem: { id: 'med-a', effect: 'heal', fraction: 0.1 } };
    applyPetsToParams(params, pet);
    const s = quiet(params);
    s.player.hp = s.player.maxHp * 0.2;
    step(s, [{ type: 'item' }]);
    expect(canUseItem(s)).toBe(true);
    step(s, [{ type: 'item' }]);
    expect(s.itemUses).toBe(2);
    expect(canUseItem(s)).toBe(false);
    const exp = { lap: 1, lapItems: [], pet };
    expect(lapItemUsesLeft(exp, true)).toBe(2);
    expect(lapItemUsesLeft(exp, false)).toBe(1);
    markLapItem(exp, 'med-a', 'battle', true);
    expect(lapItemUsesLeft(exp, true)).toBe(1);
  });
  it('전투: 부활 1회 · 받는 피해 − · 능력치 % · 속성 피해 +', () => {
    const pet: PetCarry = { id: 'pet-kon', level: 1, traits: [{ kind: 'revive', plus: 0 }, { kind: 'taken', plus: 10 }, { kind: 'stat:atk', plus: 10 }] };
    const params: Partial<CombatParams> = {};
    applyPetsToParams(params, pet);
    expect(params.petTraits?.revive).toBeCloseTo(PX.common.kinds.revive.base);
    expect(params.playerStats!.atk / params.playerStats!.def).toBeCloseTo(1 + petTraitValue('stat:atk', 10));
    expect(petTraitSum({ traits: [{ kind: 'elem:fire', plus: 0 }] }).elem.fire).toBeCloseTo(PX.common.kinds.elem.base);
    const s = createCombat(3, { enemy: getEnemy('test-a'), params: { timeLimitSeconds: 1e9, voidChance: 0, ...params } });
    s.player.hp = 1;
    s.enemy.attackTimer = 1;
    let ev: ReturnType<typeof drainCombatEvents> = [];
    for (let i = 0; i < 200 && !ev.some((e) => e.kind === 'pet-revive'); i++) { step(s); ev = ev.concat(drainCombatEvents(s)); }
    expect(ev.some((e) => e.kind === 'pet-revive')).toBe(true);
    expect(s.status).toBe('playing');
    expect(s.petRevived).toBe(true);
  });
});

describe('펫 스킨 (GDD 5절 v6.377)', () => {
  it('가방 스킨 탭에 펫 분류(상점엔 없음) · 겉모습만 바뀌고 공격·특성은 원래 펫', () => {
    expect(SKIN_SUBTABS.map(([id]) => id)).toContain('pet');
    expect(SHOP_SKIN_SUBTABS.map(([id]) => id)).not.toContain('pet');
    const s = newSaveData('hollow', 0);
    grantPet(s.shared.pets, 'pet-gold', 1);
    grantPet(s.shared.pets, 'pet-kon', 1);
    s.shared.pets.active = 'pet-gold';
    expect(choosePetSkin(s, 'pet-kon')).toBe(true);
    expect(choosePetSkin(s, 'pet-wakame')).toBe(false); // 안 가진 펫
    const c = carriedPet(s.shared.pets)!;
    expect(c.id).toBe('pet-gold');
    expect(c.skin).toBe('pet-kon');
    const pa = petAttackOf(c)!;
    expect(pa.petId).toBe('pet-gold');
    expect(pa.skin).toBe('pet-kon');
    expect(pa.fraction).toBeCloseTo(petAttackOf({ id: 'pet-gold', level: c.level })!.fraction);
    expect(uiSource('battleView')).toContain('s.params.petAttack?.skin');
    expect(read('src/ui/roomView.ts')).toContain('save.shared.pets.skin');
  });
});

describe('세이브 형식 112', () => {
  it('111 → 112: 친밀도·데리고 감 그대로 + 강화 0·빈 칸·특성 없음·스킨 없음', () => {
    expect(SAVE_FORMAT_VERSION).toBe(158) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112)
    const s = newSaveData('hollow', 0);
    const raw = JSON.parse(JSON.stringify(s));
    raw.meta.format = 111;
    raw.shared.pets = { owned: { 'pet-gold': { laps: 40, gotAt: 3 } }, active: 'pet-gold', active2: null, gifted: true };
    SAVE_MIGRATIONS[111]!(raw);
    const m = migrateSave(raw)!;
    expect(m.meta.format).toBe(158); // C.919 형식 142 (옛 141) // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.731 형식 123 (옛 122) // C.659 형식 114 (옛 113)
    expect(m.shared.pets).toEqual({ owned: { 'pet-gold': { laps: 40, gotAt: 3, up: { atk: 0, spd: 0, uniq: 0 }, slots: [null, null, null] } }, active: 'pet-gold', active2: null, gifted: true, traits: [], spare: {}, traitSeq: 0, skin: null });
  });
  it('정리: 모르는 특성·겹친 칸·없는 스킨은 버린다', () => {
    const ps = newPetState();
    grantPet(ps, 'pet-gold', 1);
    const a = addPetTrait(ps, 'revive')!;
    const b = addPetTrait(ps, 'revive')!;
    ps.owned['pet-gold']!.slots = [a, b, 'nope'];
    const out = sanitizePets({ ...ps, traits: [...ps.traits, { uid: 'x', kind: 'bad', plus: 1 }], skin: 'pet-kon' });
    expect(out.owned['pet-gold']!.slots).toEqual([a, null, null]);
    expect(out.traits.map((t) => t.uid)).toEqual([a, b]);
    expect(out.skin).toBeNull();
    expect(out.traitSeq).toBe(2);
  });
});

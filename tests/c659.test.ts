// C.659 (GDD 9-4 v6.386, 사용자 2026-12-05 최종): 펫 고유 특성 정정 — 사용자 표기 9종 · 까마귀/지옥나비 나누기 · 그림자 박쥐 숨김 ·
// 영혼 펫 모든 속성·솔리타 힘·챠피 지능·쿠카푸로 공속(n초마다 m초) · 요루이치 블록 생성 · 까마귀 공격 무시 방어막 · 미역대사 따라 쓰기 · 지옥나비 회복 · 콘 모험 보상
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getFaction } from '../src/data/factions';
import { getPet } from '../src/data/pets';
import { BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, step, ticksOf, type Block, type CombatEvent, type CombatParams, type CombatState } from '../src/engine/combat';
import { petBonus, petBuffOf, petUniqueNumbers, type PetCarry } from '../src/engine/pet';
import { migrateSave, migrateSplitCrowButterfly, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS } from '../src/game';
import { petUniqueHasValue, petUniqueSpeedName, petUniqueText } from '../src/inventory';

useImmediateHits();
const PX = BALANCE.provisional.pets;
const read = (p: string) => readFileSync(p, 'utf8');
const NINE = ['pet-gold', 'pet-butterfly', 'pet-soul', 'pet-solita', 'pet-kukkapuro', 'pet-yoruichi', 'pet-chappy', 'pet-kon', 'pet-wakame'];

const quiet = (params: Partial<CombatParams> = {}): CombatState => {
  const s = createCombat(1, { enemy: getEnemy('test-a'), params: { timeLimitSeconds: 1e9, voidChance: 0, critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, ...params } });
  s.spawnTimer = 1e9;
  s.player.attackTimer = 1e9;
  s.player.hp = s.player.maxHp = 1e9;
  s.enemy.hp = s.enemy.maxHp = 1e9;
  s.enemy.attackTimer = 1e9;
  return s;
};
const run = (s: CombatState, seconds: number): CombatEvent[] => {
  const ev: CombatEvent[] = [];
  for (let i = 0, n = ticksOf(s.params, seconds); i < n; i++) { step(s); ev.push(...drainCombatEvents(s)); }
  return ev;
};
const buff = (id: string, up?: PetCarry['up']) => petBuffOf({ id, level: 1, up })!;
let uid = 80000;
const blk = (): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' });

describe('사용자 표기 9종 · 까마귀/지옥나비 · 그림자 박쥐 숨김', () => {
  it('두 종족 같은 9종 · 이름 = 사용자 표기(영혼 펫·솔리타·챠피·까마귀·지옥나비…)', () => {
    for (const f of ['hollow', 'shinigami']) {
      const fc = getFaction(f);
      expect(fc.pets).toEqual(NINE);
      expect(NINE.map((id) => fc.petNames[id])).toEqual(['까마귀', '지옥나비', '영혼 펫', '솔리타', '쿠카푸로', '요루이치', '챠피', '콘', '미역대사']);
      expect(fc.pets).not.toContain('pet-seek');
    }
    expect(getPet('pet-gold')!.art).toBe('pet.bone-crow');
    expect(getPet('pet-butterfly')!.art).toBe('pet.hell-butterfly');
    const all = read('src/data/factions/hollow.json') + read('src/data/factions/shinigami.json') + read('src/inventory.ts') + read('src/ui/petView.ts');
    for (const word of ['와카메', '차피', '길 잃은 혼백', '솔리타 바스타', '뼈 까마귀', '골드 펫', '탐색 펫']) expect(all).not.toContain(word);
  });
  it('고유 특성 종류 = 사용자 지시', () => {
    const kinds = Object.fromEntries(NINE.map((id) => [id, getPet(id)!.unique]));
    expect(kinds).toEqual({ 'pet-gold': 'shield', 'pet-butterfly': 'heal', 'pet-soul': 'allelem', 'pet-solita': 'atk', 'pet-kukkapuro': 'aspd', 'pet-yoruichi': 'spawn', 'pet-chappy': 'int', 'pet-kon': 'reward', 'pet-wakame': 'echo' });
    for (const id of NINE) expect(petUniqueText({ id, level: 1 }, { id: 'hollow' })).not.toBe('');
  });
});

describe('강화: ④ n 짧게·m 길게 / ③ 수치', () => {
  it('버프 펫 ④ = n ÷ · m × · 한 번 펫 ④ = n ÷ · 콘 ④ 없음 · 요루이치·까마귀 ③ 없음', () => {
    const st = PX.upgrade.uniq.speedStep * 10;
    for (const id of ['pet-soul', 'pet-solita', 'pet-chappy', 'pet-kukkapuro']) {
      const a = petUniqueNumbers({ id, level: 1 })!, b = petUniqueNumbers({ id, level: 1, up: { uniq: 10 } })!;
      expect(b.every).toBeCloseTo(a.every / (1 + st));
      expect(b.duration).toBeCloseTo(a.duration * (1 + st));
    }
    for (const id of ['pet-yoruichi', 'pet-gold', 'pet-wakame', 'pet-butterfly']) {
      const a = petUniqueNumbers({ id, level: 1 })!, b = petUniqueNumbers({ id, level: 1, up: { uniq: 10 } })!;
      expect(b.every).toBeCloseTo(a.every / (1 + st));
      expect(b.duration).toBe(0);
    }
    expect(petUniqueSpeedName('pet-kon')).toBeNull();
    expect(petUniqueHasValue('pet-yoruichi')).toBe(false);
    expect(petUniqueHasValue('pet-gold')).toBe(false);
    expect(petUniqueHasValue('pet-wakame')).toBe(true);
    expect(petUniqueNumbers({ id: 'pet-wakame', level: 1, up: { uniq: 10 } })!.value).toBeCloseTo(PX.unique['pet-wakame']!.value * (1 + 10 * PX.upgrade.uniq.step));
  });
});

describe('전투 고유 특성', () => {
  it('솔리타 힘 · 챠피 지능: m초 동안 그 능력치만 ×, 끝나면 원래', () => {
    for (const [id, k, other] of [['pet-solita', 'atk', 'int'], ['pet-chappy', 'int', 'atk']] as const) {
      const s = quiet({ petBuff: buff(id) });
      const v0 = s.player.stats[k], o0 = s.player.stats[other];
      run(s, PX.uniqueFirstSeconds + 0.05);
      expect(s.player.stats[k]).toBeCloseTo(v0 * (1 + buff(id).value));
      expect(s.player.stats[other]).toBeCloseTo(o0);
      run(s, buff(id).duration + 0.1);
      expect(s.player.stats[k]).toBeCloseTo(v0);
    }
  });
  it('영혼 펫: 켜진 동안 속성이 있는 내 공격 피해 + (모든 속성)', () => {
    const s = quiet({ petBuff: buff('pet-soul') });
    run(s, PX.uniqueFirstSeconds + 0.05);
    const hp0 = s.enemy.hp;
    s.player.attackTimer = 1;
    const ev = run(s, 0.2);
    const hit = ev.find((e) => e.kind === 'player-attack') as { damage: number } | undefined;
    expect(hit).toBeDefined();
    const off = quiet();
    off.player.attackTimer = 1;
    const hit0 = run(off, 0.2).find((e) => e.kind === 'player-attack') as { damage: number };
    expect(hit!.damage).toBeCloseTo(hit0.damage * (1 + buff('pet-soul').value));
    expect(hp0 - s.enemy.hp).toBeCloseTo(hit!.damage);
  });
  it('요루이치: n초마다 블록 1개 (바가 가득이면 없음)', () => {
    const s = quiet({ petBuff: buff('pet-yoruichi'), trayCapacity: 8 });
    const n0 = s.tray.length;
    run(s, PX.uniqueFirstSeconds + 0.05);
    expect(s.tray.length).toBe(n0 + 1);
    run(s, buff('pet-yoruichi').every);
    expect(s.tray.length).toBe(n0 + 2);
  });
  it('까마귀: 방어막 1개까지 · 적 일반 공격 1번 무효 · 강공격은 못 막음', () => {
    const s = quiet({ petBuff: buff('pet-gold') });
    run(s, PX.uniqueFirstSeconds + buff('pet-gold').every * 2 + 0.1);
    expect(s.petBuff!.stacks).toBe(1); // 쌓이지 않는다
    const hp0 = s.player.hp;
    s.enemy.attackTimer = 1;
    const ev = run(s, 0.3);
    expect(ev.some((e) => e.kind === 'pet-ward')).toBe(true);
    expect(s.player.hp).toBe(hp0);
    expect(s.petBuff!.stacks).toBe(0);
    s.enemy.attackTimer = 1;
    run(s, 0.3);
    expect(s.player.hp).toBeLessThan(hp0); // 방어막이 없으면 맞는다
    expect(readSplit('src/engine/combat/combat.ts')).toContain("h.event.kind !== 'enemy-attack'"); // 강공격(heavy-hit)·반격은 못 막음
  });
  it('미역대사: n초마다 따라 쓰기 +1(cap 까지) · 블록을 쓰면 1 소모하고 그 피해 × m% 를 별도 사건으로', () => {
    const b = buff('pet-wakame');
    const s = quiet({ petBuff: b, trayCapacity: 8 });
    run(s, PX.uniqueFirstSeconds + b.every * (b.cap! + 2) + 0.1);
    expect(s.petBuff!.stacks).toBe(b.cap);
    s.tray.push(blk());
    applyInput(s, { type: 'use', cell: s.tray.length - 1 });
    const ev = drainCombatEvents(s);
    const block = ev.find((e) => e.kind === 'block') as { damage: number };
    const echo = ev.find((e) => e.kind === 'pet-echo') as { damage: number } | undefined;
    expect(echo).toBeDefined();
    expect(echo!.damage).toBeCloseTo(block.damage * b.value);
    expect(s.petBuff!.stacks).toBe(b.cap! - 1);
  });
  it('지옥나비: n초마다 최대 체력 × m 회복', () => {
    const s = quiet({ petBuff: buff('pet-butterfly') });
    s.player.hp = s.player.maxHp * 0.5;
    run(s, PX.uniqueFirstSeconds + 0.05);
    expect(s.player.hp / s.player.maxHp).toBeCloseTo(0.5 + PX.unique['pet-butterfly']!.value);
  });
  it('콘: 원정 상시 모험 보상 + (전투 버프 없음), 강화 = % 만', () => {
    expect(petBuffOf({ id: 'pet-kon', level: 1 })).toBeNull();
    expect(petBonus({ id: 'pet-kon', level: 1, up: { uniq: 10 } }, 'reward')).toBeCloseTo(PX.unique['pet-kon']!.value * (1 + 10 * PX.upgrade.uniq.step));
  });
});

describe('세이브 형식 114 (까마귀·지옥나비 나누기)', () => {
  const old = (factionId: 'hollow' | 'shinigami', mut: (raw: Record<string, any>) => void) => {
    const raw = JSON.parse(JSON.stringify(newSaveData(factionId, 1))) as Record<string, any>;
    raw.meta.format = 113;
    mut(raw);
    return migrateSave(raw)!;
  };
  const pets = (owned: Record<string, unknown>, active: string | null) => ({ owned, active, active2: null, gifted: true, traits: [], traitSeq: 0, skin: null });
  const rec = (laps: number) => ({ laps, gotAt: 1, up: { atk: 3, spd: 0, uniq: 0 }, slots: [null, null, null] });
  it('형식 114 · 변환 113', () => {
    expect(SAVE_FORMAT_VERSION).toBe(150) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114)
    expect(typeof SAVE_MIGRATIONS[113]).toBe('function');
  });
  it('사신만 = 옛 pet-gold(지옥나비 그림) → 지옥나비, 강화·데리고 감 그대로', () => {
    const m = old('shinigami', (r) => { r.shared.pets = pets({ 'pet-gold': rec(40) }, 'pet-gold'); r.activeExpedition = { exp: { pet: { id: 'pet-gold', level: 3 } } }; });
    expect(Object.keys(m.shared.pets.owned)).toEqual(['pet-butterfly']);
    expect(m.shared.pets.owned['pet-butterfly']).toMatchObject({ laps: 40, up: { atk: 3 } });
    expect(m.shared.pets.active).toBe('pet-butterfly');
  });
  it('호로만 = 까마귀 그대로 · 두 종족 = 까마귀 그대로 + 지옥나비 하나 더(같은 친밀도) · 숨긴 그림자 박쥐는 칸에서 내림', () => {
    const h = old('hollow', (r) => { r.shared.pets = pets({ 'pet-gold': rec(40), 'pet-seek': rec(1) }, 'pet-seek'); });
    expect(Object.keys(h.shared.pets.owned).sort()).toEqual(['pet-gold', 'pet-seek']);
    expect(h.shared.pets.active).toBeNull();
    // 두 종족 트랙이 다 있는 슬롯: 변환 함수 직접 (트랙 칸 = 호로 지금 + 사신 다른 트랙)
    const both = JSON.parse(JSON.stringify(newSaveData('hollow', 1)));
    both.shared.pets = pets({ 'pet-gold': rec(40) }, 'pet-gold');
    both.otherTracks = [{ ...JSON.parse(JSON.stringify(newSaveData('shinigami', 1))), activeExpedition: { exp: { pet: { id: 'pet-gold', level: 3 } } } }];
    migrateSplitCrowButterfly(both);
    expect(both.shared.pets.owned['pet-gold']).toMatchObject({ laps: 40, up: { atk: 3 } });
    expect(both.shared.pets.owned['pet-butterfly']).toEqual({ laps: 40, gotAt: 1 });
    expect(both.shared.pets.active).toBe('pet-gold');
    expect(both.otherTracks[0].activeExpedition.exp.pet.id).toBe('pet-butterfly'); // 사신 트랙 원정의 옛 pet-gold = 지옥나비
  });
});

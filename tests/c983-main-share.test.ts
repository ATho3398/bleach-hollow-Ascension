// GDD 7-6 (사용자 2026-12-28 "메인 40% 나머지 20%씩 할까?" · "하나 막는거로 아예 하나는 지우면 메인60%에 나머지 40이 되고 … 블록 풀셋하면 메인 100%되게" · "상한은 100%임. 노멀은 너 말대로 하자")
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { ENEMIES } from '../src/data/enemies';
import { FORM_TABLE } from '../src/data/evolution';
import { buildCombatParams, gainTrait, newBuild, setBlank, setSlot, slotKind, type BuildState } from '../src/engine/absorb';
import { createCombat, defaultCombatParams, drainCombatEvents, playCombatHuman, spawnTableOf, step, type CombatParams } from '../src/engine/combat';
import { blockPoolOf, drawBasic, drawSpawn, mainShareOf } from '../src/engine/combat/core/pool';
import { combatPower } from '../src/engine/combatPower';
import { applyEvolutionToParams, syncFormMain } from '../src/engine/evolution';
import { applyGearToParams, carryOfItems } from '../src/engine/gear';
import { newSaveData } from '../src/game';
import { cellShares, mainShareNote } from '../src/blockShares';

const BP = BALANCE.provisional.blockPool;
const FIRE = 't4:fire:physical', NORMAL = 't4:normal:physical'; // 불 물리 메인 = a 계열
const body = (form: string | null, fill: string[] = [], blank = false): BuildState => {
  const b = newBuild();
  if (form) syncFormMain(b, form, 'hollow');
  const free = b.slots.map((_, i) => i).filter((i) => slotKind(b, i) === 'block');
  if (blank) setBlank(b, free.pop()!);
  fill.forEach((id, k) => { b.owned.push(id); expect(setSlot(b, free[k]!, id).ok).toBe(true); });
  return b;
};
const params = (b: BuildState, over: Partial<CombatParams> = {}): CombatParams => ({ ...defaultCombatParams(), ...buildCombatParams(b, 'hollow'), voidChance: 0, voidChanceBonus: 0, ...over });
/** 칸 순서와 상관없이 [메인, 서브 큰 순서…] % (소수 1자리) */
const pcts = (p: CombatParams): number[] => {
  const e = spawnTableOf(p).entries.filter((x) => x.kind === 'skill'), r = (x: number) => Math.round(x * 1000) / 10;
  const all = [...e.filter((x) => x.source!.main), ...e.filter((x) => !x.source!.main).sort((a, b) => b.chance - a.chance)].map((x) => x.chance);
  expect(all.reduce((a, x) => a + x, 0)).toBeCloseTo(1, 9);
  return all.map(r);
};

describe('메인 40 / 20 / 20 / 20', () => {
  it('확정 비율은 밸런스 파일에 있다', () => expect([BP.mainShare, BP.mainShareNormal, BP.mainShareMax]).toEqual([0.4, 0.5, 1]));
  it.each([[[]], [['t-water-a']], [['t-water-a', 't-water-b', 't-water-c']]])('속성 진화체, 서브에 %j', (fill) => {
    expect(pcts(params(body(FIRE, fill)))).toEqual([40, 20, 20, 20]);
    expect(pcts(params(body(FIRE, fill.slice(0, 2), true)))).toEqual([60, 20, 20]);
  });
  it.each([[[]], [['t-water-b']]])('노멀 진화체, 서브에 %j', (fill) => {
    expect(pcts(params(body(NORMAL, fill)))).toEqual([50, 25, 25]);
    expect(pcts(params(body(NORMAL, fill, true)))).toEqual([75, 25]);
  });
  it('모든 4단계 진화체: 메인이 있으면 40 또는 50(노멀), 빈 블록이면 60 또는 75', () => {
    for (const f of FORM_TABLE.filter((x) => x.tier === 4)) {
      const b = body(f.id);
      if (!b.main) continue;
      const normal = b.slots.some((_, i) => slotKind(b, i) === 'locked');
      expect(pcts(params(b))[0], f.id).toBe(normal ? 50 : 40);
      expect(pcts(params(body(f.id, [], true)))[0], f.id).toBe(normal ? 75 : 60);
    }
  });
});

describe('같은 계열 겹침은 서브끼리만', () => {
  const s = BALANCE.provisional.combat.familySpawnSlowdown, w = 1 / (1 + s);
  it('메인과 같은 계열 서브 1·2·3개: 메인 40 그대로, 서브 몫 합 60', () => {
    const at = (fill: string[]) => pcts(params(body(FIRE, fill)));
    expect(at(['t-water-a'])).toEqual([40, 20, 20, 20]);
    const two = at(['t-water-a', 't-earth-a']);
    expect(two[0]).toBe(40);
    expect(two[1]).toBeCloseTo(60 / (1 + 2 * w), 0);
    expect(two[2]).toBeCloseTo(60 * w / (1 + 2 * w), 0);
    expect(at(['t-water-a', 't-earth-a', 't-thunder-a'])).toEqual([40, 20, 20, 20]);
  });
  it('빈 블록 + 같은 계열 둘도 메인 60, 노멀 진화체 + 같은 계열 둘도 50', () => {
    expect(pcts(params(body(FIRE, ['t-water-a', 't-earth-a'], true)))).toEqual([60, 20, 20]);
    expect(pcts(params(body(NORMAL, ['t-water-a', 't-earth-a'])))).toEqual([50, 25, 25]);
  });
  it('성향(absorbedSpawn)도 메인 몫을 안 바꾼다', () => {
    const p = params(body(FIRE, ['t-water-b']), { dispositions: ['aspd'] });
    expect(pcts(p)[0]).toBe(40);
    expect(spawnTableOf(p).seconds).toBeLessThan(spawnTableOf({ ...p, dispositions: [] }).seconds);
  });
});

describe('메인 확률 옵션 → 견성겸, 상한 100%', () => {
  it('+n%p 를 더하고 견성겸은 그다음 서브 몫의 35%', () => {
    expect(pcts(params(body(FIRE), { mainBlockShareBonus: 0.1 }))[0]).toBe(50);
    const form: Partial<CombatParams> = { formBlock: { element: 'fire', family: 'family-a' } as CombatParams['formBlock'] };
    const p = params(body(FIRE, [], true), { ...form, mainBlockShareBonus: 0.2 });
    applyGearToParams(p, carryOfItems([{ stats: {}, plus: 0, legend: 'lg-kenseikan' }]));
    expect(pcts(p)[0]).toBe(87); // 80 + 20 × 35%
  });
  it('빈 블록 60 + 40%p = 정확히 100, 더 얹어도 100 · 서브 0% · 폭주 몫과 간격은 그대로', () => {
    const p = params(body(FIRE, ['t-water-b'], true), { voidChance: 0.1 });
    for (const bonus of [0.4, 0.9]) {
      const t = spawnTableOf({ ...p, mainBlockShareBonus: bonus });
      expect(mainShareOf(t.entries)).toBeCloseTo(1, 12);
      t.entries.filter((e) => e.kind === 'skill' && !e.source!.main).forEach((e) => expect(e.chance).toBeCloseTo(0, 12));
      expect(t.entries.find((e) => e.kind === 'void')!.chance).toBeCloseTo(0.1, 12);
      expect(t.seconds).toBeCloseTo(spawnTableOf(p).seconds, 12);
    }
  });
  it('전투력은 실제로 는 몫만 센다: 100% 에 닿은 뒤에는 안 오른다', () => {
    const p = params(body(FIRE, [], true));
    const at = (b: number) => combatPower({ ...p, mainBlockShareBonus: b });
    expect(at(0.2)).toBeGreaterThan(at(0));
    expect(at(0.9)).toBe(at(0.4));
  });
});

describe('메인 100% 전투', () => {
  const make = (form: string, over: Partial<CombatParams> = {}) => {
    const b = body(form, [], true), p = params(b, { mainBlockShareBonus: 1, ...over });
    applyEvolutionToParams(p, { ...newSaveData('hollow', 0).evolution, tierIndex: 3, formId: form }, 'hollow');
    return createCombat(11, { enemy: ENEMIES[0]!, params: { ...p, mainBlockShareBonus: 1 } });
  };
  it('모든 4단계 진화체: 끝까지 오류 없이 돌고 저절로 나온 블록은 메인뿐', () => {
    for (const f of FORM_TABLE.filter((x) => x.tier === 4 && !x.retired)) {
      const c = make(f.id);
      if (!c.params.skills.some((x) => x.main)) continue;
      const t = spawnTableOf(c.params).entries.filter((e) => e.kind === 'skill' && e.chance > 1e-9);
      expect(t.map((e) => e.source!.main), f.id).toEqual([true]);
      playCombatHuman(c);
      expect(c.status, f.id).not.toBe('playing');
    }
  });
  it('블록이 계속 나온다 · 0% 서브는 바에 없다', () => {
    const c = make(FIRE, { voidChance: 0 });
    let spawns = 0;
    for (let i = 0; i < 200 && c.status === 'playing'; i++) { step(c); spawns += drainCombatEvents(c).filter((e) => e.kind === 'spawn').length; }
    expect(spawns).toBeGreaterThan(2);
    expect(c.tray.filter((b) => b.kind === 'skill').every((b) => b.traitId === c.params.skills.find((x) => x.main)!.id)).toBe(true);
  });
  it('뽑기 끝자리 반올림에서도 0% 블록은 안 고른다 · 충전(노멀 블록 하나)도 메인', () => {
    const c = make(FIRE, { voidChance: 0 });
    const e = spawnTableOf(c.params).entries;
    for (let i = 0; i < 300; i++) expect(drawSpawn(c, e.map((x) => ({ ...x, chance: x.chance * 0.5 })))!.source!.main).toBe(true);
    expect(blockPoolOf(c.params)).toEqual([]);
    expect(drawBasic(c)!.source.main).toBe(true);
  });
});

describe('메인 없는 몸 · 화면', () => {
  it('보이는 서브끼리 같은 몫, 메인 확률 옵션 효과 없음', () => {
    const p = params(body(null, ['t-water-a']));
    expect(pcts(p)).toEqual([33.3, 33.3, 33.3]);
    expect(spawnTableOf({ ...p, mainBlockShareBonus: 0.5 })).toEqual(spawnTableOf(p));
    expect(pcts(params(body(null, [], true)))).toEqual([50, 50]);
  });
  it('가방 칸 % = 전투 출현표', () => {
    const s = newSaveData('hollow', 0);
    s.build = body(FIRE, ['t-water-b'], true);
    expect(cellShares(s)!.map((x) => Math.round(x * 100))).toEqual([60, 20, 20, 0]);
    s.build = body(NORMAL);
    expect(cellShares(s)!.map((x) => Math.round(x * 100)).sort((a, b) => b - a)).toEqual([50, 25, 25, 0]);
  });
  it('옵션 설명 한 줄: 지금 % 와 최대 100%, 메인이 없으면 효과 없음', () => {
    const s = newSaveData('hollow', 0);
    expect(mainShareNote(s)).toContain('효과 없음');
    s.build = body(FIRE, [], true);
    expect(mainShareNote(s)).toBe('지금 메인 블록 등장 60% (최대 100%)');
  });
});

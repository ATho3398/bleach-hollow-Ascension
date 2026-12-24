// GDD 8-3·7-6 (사용자 2026-12-24 "블록 서브 슬롯에 뭐 끼우면, 그 블록으로 대체되는거로. 슬롯에 흐리게 참 권 귀 블록 띄워놓고 … 노멀 진화체면 진화체 블록 가운데로 옮기고 거긴 착용 불가로 처리 … 등장 안함 블록")
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getTrait, TRAITS } from '../src/data/traits';
import { FORM_TABLE } from '../src/data/evolution';
import { FACTIONS } from '../src/data/factions';
import { STAGES } from '../src/data/adventure';
import { autoPlace, buildCombatParams, buildOffer, cloneBuild, gainTrait, newBuild, normalCellCount, SEAT_LOCKED, setBlank, setSlot, slotKind, MAIN_LOCKED, type BuildState } from '../src/engine/absorb';
import { defaultCombatParams, spawnTableOf, type CombatParams } from '../src/engine/combat';
import { mainShareOf } from '../src/engine/combat/core/pool';
import { syncFormMain } from '../src/engine/evolution';
import { rebirthBuild } from '../src/engine/rebirth';
import { applyGearToParams, carryOfItems } from '../src/engine/gear';
import { SAVE_MIGRATIONS } from '../src/game/migrations';
import { BLANK_BLOCK, checkBlankBlock, hasBlankBlock, migrateSave, newSaveData, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { cellShares } from '../src/blockShares';
import { blockCells, cellCountText } from '../src/ui/blockCells';
import { BLANK_ID, canPlace, clearCell, placeTrait } from '../src/ui/buildPanel';
import type { ExpeditionState } from '../src/engine/expedition';

const sized = (n: number): BuildState => ({ ...newBuild(), slots: Array.from({ length: n }, () => null) });
const params = (b: BuildState, f = 'hollow'): CombatParams => ({ ...defaultCombatParams(), ...buildCombatParams(b, f), voidChance: 0, voidChanceBonus: 0 });
const table = (b: BuildState, f = 'hollow') => spawnTableOf(params(b, f)).entries.filter((e) => e.kind === 'skill');
const kinds = (b: BuildState) => b.slots.map((_, i) => slotKind(b, i));

describe('칸 = 메인 + 서브, 서브 앞 3칸은 노멀 자리', () => {
  it('비면 노멀 3계열, 끼우면 계열과 상관없이 그 칸의 노멀만 사라지고, 빼면 돌아온다', () => {
    const b = newBuild();
    expect(kinds(b)).toEqual(['basic', 'basic', 'basic']);
    expect(table(b).map((e) => e.family)).toEqual(['family-a', 'family-b', 'family-c']);
    b.owned.push('t-water-c');
    setSlot(b, 0, 't-water-c'); // c 계열을 a 자리에
    expect(table(b).map((e) => [e.source!.id, e.family])).toEqual([['t-water-c', 'family-c'], ['basic-skill', 'family-b'], ['basic-skill', 'family-c']]);
    table(b).forEach((e) => expect(e.chance).toBeCloseTo(1 / 3));
    setSlot(b, 0, null);
    expect(table(b).map((e) => e.source!.id)).toEqual(['basic-skill', 'basic-skill', 'basic-skill']);
  });
  it('4번째 이후 서브 칸은 노멀이 없는 빈 칸 · 자동 배치 = 같은 계열 자리 → 다른 자리 → 빈 칸', () => {
    const b = sized(5);
    expect(kinds(b)).toEqual(['basic', 'basic', 'basic', 'empty', 'empty']);
    for (const id of ['t-fire-c', 't-water-c', 't-earth-c', 't-thunder-c']) gainTrait(b, id);
    expect(b.slots).toEqual(['t-water-c', 't-earth-c', 't-fire-c', 't-thunder-c', null]);
    expect(autoPlace(b, 't-fire-c')).toBe(-1); // 이미 낀 블록
  });
});

describe('노멀 진화체', () => {
  it.each(['hollow', 'shinigami'])('%s: 노멀 블록이 메인으로 가고 원래 자리는 착용 불가, 거기 낀 블록은 보유로', (f) => {
    for (const cat of ['physical', 'special']) {
      const b = sized(6);
      for (const id of ['t-fire-a', 't-fire-b', 't-fire-c']) gainTrait(b, id);
      syncFormMain(b, `t4:normal:${cat}`, f);
      const at = kinds(b).indexOf('locked');
      expect(kinds(b)[0]).toBe('main');
      expect(getTrait(b.main!).family).toBe(['family-a', 'family-b', 'family-c'][at - 1]);
      expect(b.slots[at]).toBeNull();
      expect(b.owned).toEqual(['t-fire-a', 't-fire-b', 't-fire-c']);
      expect(setSlot(b, at, 't-fire-a')).toEqual({ ok: false, reason: SEAT_LOCKED });
      expect(setBlank(b, at)).toEqual({ ok: false, reason: SEAT_LOCKED });
      expect(canPlace(b, { area: 'body', index: at })).toBe(false);
      expect(table(b, f).filter((e) => e.family === getTrait(b.main!).family && e.source!.id === 'basic-skill')).toHaveLength(0);
    }
  });
  it('메인 등장 % 가 같은 조건의 속성 진화체보다 높다 (빈 몸 1/3 vs 1/4, 가득 1/5 vs 1/6)', () => {
    const share = (form: string, fill: string[]) => {
      const b = sized(6);
      syncFormMain(b, form, 'hollow');
      for (const id of fill) gainTrait(b, id);
      const list = params(b);
      return mainShareOf(spawnTableOf({ ...list, familySpawnSlowdown: 0 }).entries);
    };
    expect(share('t4:normal:physical', [])).toBeCloseTo(1 / 3);
    expect(share('t4:fire:physical', [])).toBeCloseTo(1 / 4);
    const five = ['t-water-b', 't-water-c', 't-earth-b', 't-earth-c', 't-thunder-b'];
    expect(share('t4:normal:physical', five)).toBeCloseTo(1 / 5);
    expect(share('t4:fire:physical', five)).toBeCloseTo(1 / 6);
  });
});

describe('빈 블록', () => {
  it('끼운 칸 0%, 그 몫은 나머지가 · 메인 칸 불가 · 옮기기·빼기·덮기', () => {
    const b = sized(4);
    syncFormMain(b, 't4:fire:physical', 'hollow');
    expect(setBlank(b, 0)).toEqual({ ok: false, reason: MAIN_LOCKED });
    expect(placeTrait(b, { area: 'body', index: 1 }, BLANK_ID)).toEqual({ ok: true });
    expect(kinds(b)).toEqual(['main', 'blank', 'basic', 'basic']);
    expect(table(b)).toHaveLength(3);
    table(b).forEach((e) => expect(e.chance).toBeCloseTo(1 / 3));
    gainTrait(b, 't-water-b');
    expect(kinds(b)).toEqual(['main', 'blank', 'block', 'basic']); // 저절로 덮지 않는다
    placeTrait(b, { area: 'body', index: 2 }, BLANK_ID, { area: 'body', index: 1 }); // 자리 바꾸기
    expect([b.slots[1], b.blank]).toEqual(['t-water-b', 2]);
    clearCell(b, { area: 'body', index: 2 });
    expect(b.blank).toBeUndefined();
    setBlank(b, 1);
    expect(b.owned).toContain('t-water-b'); // 덮인 블록은 보유에
  });
  it('흡수 후보·보유·블록 데이터에 없다', () => {
    expect(TRAITS.some((t) => t.id === BLANK_ID)).toBe(false);
    const b = newBuild();
    setBlank(b, 0);
    expect(b.owned).toEqual([]);
    expect(buildOffer.length).toBeGreaterThan(0);
  });
  const boss = STAGES.find((s) => s.kind === 'boss')!, normal = STAGES.find((s) => s.kind !== 'boss')!;
  const run = (stage: string, extra: object = {}, battle: object = {}) => ({
    stage: { id: stage }, battles: [{ won: true, enemyClass: 'boss', enemyId: 'x', skillsUsed: [], blocksByChain: [0, 0, 0], voidUsed: 0, comboBlocksUsed: 0, ...battle }], ...extra,
  }) as unknown as ExpeditionState;
  it('조건: 챕터 보스를 블록 0번으로 이김 — 일반 스테이지·튜토리얼·블록 사용·패배는 아니다, 한 번만', () => {
    const s = newSaveData('hollow', 0);
    expect(checkBlankBlock(s, run(normal.id), 5)).toBe(false);
    expect(checkBlankBlock(s, run(boss.id, { tutorial: true }), 5)).toBe(false);
    expect(checkBlankBlock(s, run(boss.id, {}, { blocksByChain: [1, 0, 0] }), 5)).toBe(false);
    expect(checkBlankBlock(s, run(boss.id, {}, { won: false }), 5)).toBe(false);
    expect(hasBlankBlock(s)).toBe(false);
    expect(checkBlankBlock(s, run(boss.id), 5)).toBe(true);
    expect(s.shared.blankBlock).toBe(5);
    expect(checkBlankBlock(s, run(boss.id), 9)).toBe(false);
    expect(BLANK_BLOCK.provisional).toBe(true);
  });
  it('환생해도 끼운 자리와 소유가 남는다 · 저장·불러오기 · 안 가진 세이브의 표시는 지운다', () => {
    const s = newSaveData('hollow', 0);
    s.shared.blankBlock = 7;
    setBlank(s.build, 1);
    expect(rebirthBuild(s.build).blank).toBe(1);
    const back = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect([back.shared.blankBlock, back.build.blank]).toEqual([7, 1]);
    delete s.shared.blankBlock;
    expect(migrateSave(JSON.parse(JSON.stringify(s)))!.build.blank).toBeUndefined();
  });
});

describe('늘 두 종류 이상 나온다', () => {
  it('모든 진화체 × 칸 수 × 채움 × 빈 블록: 종류 ≥ 2, 합 1, 메인 ≤ 상한 (장비 확률 최대 + 견성겸까지)', () => {
    const fill = ['t-fire-a', 't-water-b', 't-earth-c', 't-thunder-a', 't-poison-c', 't-blood'].filter((id) => TRAITS.some((t) => t.id === id));
    for (const f of FACTIONS) for (const form of [null, ...FORM_TABLE.map((x) => x.id)]) for (const n of [3, 4, 5, 6]) for (const k of [0, 1, fill.length]) for (const blank of [false, true]) {
      const b = sized(n);
      syncFormMain(b, form, f.id);
      if (b.main && n < 6) continue; // 메인 블록은 4단계(6칸)에만
      for (const id of fill.slice(0, k)) gainTrait(b, id);
      if (blank) setBlank(b, b.main ? n - 1 : 0);
      const p = params(b, f.id);
      applyGearToParams(p, carryOfItems([{ stats: { block: 0.3 }, plus: 0, legend: 'lg-kenseikan' }]));
      const e = spawnTableOf(p).entries.filter((x) => x.kind === 'skill' && x.chance > 0.01);
      const at = `${f.id} ${form} ${n}칸 ${k}개 빈블록${blank}`;
      expect(new Set(e.map((x) => `${x.source!.id}/${x.family}`)).size, at).toBeGreaterThanOrEqual(2);
      expect(e.reduce((a, x) => a + x.chance, 0), at).toBeCloseTo(1, 6);
      if (b.main) expect(mainShareOf(e), at).toBeLessThanOrEqual(BALANCE.provisional.blockPool.mainShareMax + 1e-9);
    }
  });
});

describe('세이브 형식 올리기: 낀 블록·보유·강화를 잃지 않는다', () => {
  const old = (form: string | null, tier: number, owned: string[], slots: (string | null)[], main?: string): SaveData => {
    const s = newSaveData('hollow', 0);
    s.meta.format = 155;
    s.evolution.tierIndex = tier;
    s.evolution.formId = form;
    s.build = { ...s.build, owned, slots, enhance: { fire: 12, normal: 4 }, ...(main ? { main } : {}) };
    return s;
  };
  const cases: [string, SaveData][] = [
    ['1단계', old(null, 0, ['t-fire-c', 't-water-c'], ['t-fire-c', null, 't-water-c'])],
    ['3단계', old('t3:fire', 2, ['t-fire-a', 't-fire-b', 't-fire-c', 't-water-a', 't-blood'], ['t-fire-a', 't-fire-b', 't-fire-c', 't-water-a', 't-blood'])],
    ['4단계 속성', old('t4:fire:physical', 3, ['t-fire-a', 't-fire-b', 't-water-a'], ['t-fire-a', 't-fire-b', null, 't-water-a', null, null], 't-fire-a')],
    ['4단계 노멀 (착용 불가 자리에 낀 블록)', old('t4:normal:physical', 3, ['t-fire-a', 't-water-b', 't-earth-c'], ['t-normal-a', 't-fire-a', 't-water-b', 't-earth-c', null, null], 't-normal-a')],
  ];
  it.each(cases)('%s', (name, s) => {
    const before = cloneBuild(s.build);
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    for (const id of before.owned) expect(m.build.owned, name).toContain(id);
    expect(m.build.enhance).toEqual(before.enhance);
    expect(m.build.slots).toHaveLength(before.slots.length);
    m.build.slots.forEach((id, i) => { if (slotKind(m.build, i) !== 'locked') expect(id, `${name} ${i}`).toBe(before.slots[i]); else expect(id).toBeNull(); });
    expect(migrateSave(JSON.parse(JSON.stringify(m)))!.build).toEqual(m.build); // 다시 열어도 같다
  });
});

describe('같은 블록은 한 칸에만', () => {
  it('손으로·자동으로·흡수로 다시 넣어도 두 칸에 있지 않다', () => {
    const b = newBuild(); b.slots = Array.from({ length: 6 }, () => null);
    syncFormMain(b, 't4:fire:physical', 'hollow');
    gainTrait(b, 't-water-a');
    gainTrait(b, 't-water-a');
    autoPlace(b, 't-water-a');
    placeTrait(b, { area: 'body', index: 4 }, 't-water-a');
    placeTrait(b, { area: 'body', index: 3 }, b.main!);
    setSlot(b, 5, 't-water-a');
    expect(b.slots.filter((x) => x === 't-water-a')).toHaveLength(1);
    expect(b.slots.filter((x) => x === b.main)).toHaveLength(1);
  });
});

describe('형식 156 → 157: 모험 중간 저장 · 쉬는 트랙', () => {
  it('중간 저장의 착용 불가 자리 블록은 보유로, 나머지 칸은 그대로', () => {
    const s = newSaveData('hollow', 1);
    const build = { ...newBuild(), main: 't-normal-a', slots: ['t-normal-a', 't-fire-a', 't-water-b', null, 't-earth-c', null], owned: ['t-fire-a', 't-water-b', 't-earth-c'], enhance: { fire: 7 } };
    (s as unknown as { activeExpedition: unknown }).activeExpedition = { exp: { build } };
    const rest = JSON.parse(JSON.stringify({ ...newSaveData('shinigami', 1), activeExpedition: { exp: { build } } }));
    s.otherTracks = [rest];
    SAVE_MIGRATIONS[156]!(s);
    for (const t of [s, s.otherTracks[0]!]) {
      const b = (t.activeExpedition as unknown as { exp: { build: BuildState } }).exp.build;
      expect(b.slots).toEqual(['t-normal-a', null, 't-water-b', null, 't-earth-c', null]);
      expect(b.owned).toContain('t-fire-a');
      expect(b.enhance).toEqual({ fire: 7 });
    }
  });
});

describe('화면 값', () => {
  it('칸 번호·칸 수·등장 % = 전투 출현표', () => {
    const s = newSaveData('shinigami', 0);
    s.build = sized(6);
    syncFormMain(s.build, null, 'shinigami');
    gainTrait(s.build, 't-water-a');
    const shares = cellShares(s)!;
    expect(shares.reduce((a, x) => a + x, 0)).toBeCloseTo(1);
    expect(shares.slice(3)).toEqual([0, 0, 0]);
    expect(blockCells(s.build).map((c) => c.no)).toEqual(['1번', '2번', '3번', '4번', '5번', '6번']);
    expect(cellCountText(s.build)).toBe('1 / 6');
    const n = sized(6);
    syncFormMain(n, 't4:normal:physical', 'hollow');
    expect(blockCells(n).map((c) => c.no)).toEqual(['메인', '1번', '2번', '3번', '4번', '5번']);
    expect(cellCountText(n)).toBe('1 / 5');
    expect(normalCellCount(n)).toBe(3);
  });
});

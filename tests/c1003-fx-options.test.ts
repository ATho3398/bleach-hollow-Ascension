// C.1003 (GDD 9-1·17-5): 패치 툴에서 옵션(고유 효과) 줄을 넣고 빼기 — 저장 형식·합치기·틀린 값·고르는 목록·새 효과·추가 효과가 전투와 화면에 실린다
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { applyTo, emptyPatch, fxListNow, mergePatch, parsePatch, printPatch, type PatchDoc, type PatchFxList, type PatchValue } from '../src/config/patch/core';
import { PATCH_TREES } from '../src/config/patch/runtime';
import { ENEMIES } from '../src/data/enemies';
import { extraFxOf, gearFxOf } from '../src/data/extraFx';
import { getFaction } from '../src/data/factions';
import { GEAR_LEGENDS, GEAR_NAMED, getGearLegend } from '../src/data/gear';
import { TITLES } from '../src/data/titles';
import { UNIQUE_FX_KINDS, uniqueFxErrors, type UniqueFx } from '../src/data/uniqueFx';
import { baseSpawnSecondsOf, createCombat, defaultCombatParams, step, type CombatParams, type CombatState } from '../src/engine/combat';
import { STAT_IDS, type Stats } from '../src/data/schema';
import { worldRefStat } from '../src/engine/evolution/evolution';
import { combatPower } from '../src/engine/combatPower';
import { applyGearToParams, carryOfItems, emptyCarry, addUniqueFx } from '../src/engine/gear';
import { newTestSave, setForm } from '../src/engine/testMode';
import { autoLines } from '../src/tools/values/auto';
import { buildCatalog, fieldsOf, type Catalog } from '../src/tools/values/catalog';
import { Draft, type Store } from '../src/tools/values/draft';
import { detailOf, freshFx, FX_DETAILS, FX_GROUPS, fxDiffText, fxPowerRatio, fxRange, fxText, fxWarnings, matchFx, newDetails, realSpeedPct, searchFx, speedNote } from '../src/tools/values/fxCatalog';
import { loadAllTrees } from '../src/tools/values/leaves';
import { checkDoc, checkValue } from '../src/tools/values/rules';
import { commitLine, say, whereIs } from '../src/tools/publish/changes';
import { Undo } from '../src/tools/shared/undo';
import { evoUniqueLines } from '../src/ui/evolutionPanel';
import { uniqueFxLines } from '../src/ui/uniqueText';
import { loadoutCarry } from '../src/weapon';

const OUKEN = 'data/gear/gear#legends/@lg-ouken/unique';
const DEF25 = { kind: 'stat', stat: 'def', pct: 25 };
const INT10 = { kind: 'stat', stat: 'int', pct: 10 };
const HEAVY = { kind: 'heavyTaken', pct: 50 };
const BASE: PatchFxList = [DEF25, HEAVY];
const doc = (values: Record<string, { v: PatchValue; base: PatchValue }>): PatchDoc => ({ format: 1, values });
const listLine = (v: PatchFxList, base: PatchFxList = BASE): PatchDoc => doc({ [OUKEN]: { v, base } });
const mem = (): Store => { const all: Record<string, string> = {}; return { getItem: (k) => all[k] ?? null, setItem: (k, v) => void (all[k] = v), removeItem: (k) => void delete all[k] }; };

let cat: Catalog;
beforeAll(async () => {
  await loadAllTrees();
  cat = buildCatalog();
});
const drafts: Draft[] = [];
const draftOf = (committed = emptyPatch(), store: Store | null = null, undo?: Undo): Draft => { const d = new Draft(cat.byPath, committed, store, undo); drafts.push(d); return d; };
afterEach(() => { for (const d of drafts.splice(0)) d.revertAll(); expect(getGearLegend('lg-ouken')!.unique).toEqual(BASE); });

describe('저장 형식', () => {
  it('옛 형식(칸 하나씩)은 그대로 읽히고, 목록은 정해진 자리에서만 된다', () => {
    const old = doc({ [`${OUKEN}/0/pct`]: { v: 30, base: 25 } });
    expect(parsePatch(printPatch(old))).toEqual(old);
    const now = listLine([INT10]);
    expect(parsePatch(printPatch(now))).toEqual(now);
    for (const path of ['balance/items#gear/x', 'data/gear/gear#legends', `${OUKEN}/0`, 'data/gear/gear#legends/@lg-ouken/materials'])
      expect(() => parsePatch(printPatch(doc({ [path]: { v: [INT10], base: [] } }))), path).toThrow();
    expect(() => parsePatch(printPatch(doc({ [OUKEN]: { v: 3, base: BASE } })))).toThrow();
  });
  it('옛 칸 줄과 목록 줄이 같이 있으면 목록이 이긴다 (순서와 상관없이)', () => {
    const kid = { [`${OUKEN}/0/pct`]: { v: 99, base: 25 } };
    for (const values of [{ ...kid, ...listLine([INT10]).values }, { ...listLine([INT10]).values, ...kid }]) {
      const t = { legends: [{ id: 'lg-ouken', unique: JSON.parse(JSON.stringify(BASE)) as unknown[] }] };
      expect(applyTo('data/gear/gear', t, values)).toEqual([]);
      expect(t.legends[0]!.unique).toEqual([INT10]);
    }
    expect(fxListNow(OUKEN, BASE, kid)).toEqual([{ ...DEF25, pct: 99 }, HEAVY]);
    expect(checkDoc(doc({ ...kid, ...listLine([INT10]).values }), cat).map((i) => i.level)).toEqual(['warn']);
  });
  it('합치기: 한쪽만 고치면 그쪽, 둘 다 고치면 부딪힘 — 한쪽이 옛 칸 하나만 고친 것도 안다', () => {
    const start = emptyPatch();
    const kid = doc({ [`${OUKEN}/1/pct`]: { v: 60, base: 50 } });
    expect(mergePatch(start, start, listLine([INT10]))).toMatchObject({ conflicts: [], taken: [OUKEN] });
    expect(mergePatch(start, listLine([INT10]), listLine([INT10])).conflicts).toEqual([]);
    expect(mergePatch(start, listLine([INT10]), listLine([HEAVY]))).toMatchObject({ conflicts: [OUKEN], doc: listLine([INT10]) });
    expect(mergePatch(start, listLine([INT10]), kid)).toMatchObject({ conflicts: [OUKEN], doc: listLine([INT10]) });
    const back = mergePatch(start, kid, listLine([INT10]));
    expect(back.conflicts).toEqual([OUKEN]);
    expect(back.doc).toEqual(listLine([DEF25, { ...HEAVY, pct: 60 }]));
  });
});

describe('틀린 patch.json 에서도 게임이 켜진다', () => {
  afterEach(() => { vi.doUnmock('../src/config/patch/patch.json'); vi.unstubAllEnvs(); vi.resetModules(); });
  const boot = async (values: unknown) => {
    vi.resetModules();
    vi.stubEnv('BHA_PATCH', 'on');
    const patch = { format: 1, values };
    vi.doMock('../src/config/patch/patch.json', () => ({ ...patch, default: patch }));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const gear = await import('../src/data/gear');
    const titles = await import('../src/data/titles');
    const extra = await import('../src/data/extraFx');
    const run = await import('../src/config/patch/runtime');
    const warned = warn.mock.calls.length;
    warn.mockRestore();
    return { of: (id: string) => gear.getGearLegend(id)!.unique, titles: titles.TITLES, extra, skipped: run.patchSkipped, warned };
  };
  it('그 줄만 원래대로 두고 알린다, 맞는 줄은 그대로 쓰인다', async () => {
    const g = await boot({
      [OUKEN]: { v: [{ kind: 'no-such', pct: 5 }], base: BASE },
      'data/gear/gear#legends/@lg-medallion/unique': { v: [{ kind: 'stat', stat: 'int', pct: -5 }], base: [] },
      'data/gear/gear#legends/@lg-soul-king-body/unique': { v: 7, base: [] },
      'data/gear/gear#legends/@lg-espada-robe/unique': { v: [], base: [] },
      'data/gear/gear#legends/@lg-kenseikan/unique': { v: [INT10], base: [] },
      'balance/items#gear/dodgeCap': { v: [INT10], base: [] },
      'data/extraFx#pets/pet-gold': { v: [INT10], base: [] },
      'data/extraFx#pets/none': { v: [INT10], base: [] },
      'data/titles/titles#@hidden-rank-1/effects': { v: [{ kind: 'raceDealt', race: '없음', pct: 3 }], base: [] },
      'data/titles/titles#@tag-1/effects': { v: [INT10], base: [] },
    });
    expect(g.of('lg-ouken')).toEqual(BASE);
    expect(g.of('lg-medallion')).toEqual([{ kind: 'matchup', weak: 0.95, strong: 1.35 }]);
    expect(g.of('lg-soul-king-body')).toEqual([{ kind: 'statAll', pct: 5 }]);
    expect(g.of('lg-espada-robe')).toEqual([]); // 다 뺀 것은 틀린 것이 아니다
    expect(g.of('lg-kenseikan')).toEqual([INT10]);
    expect(g.extra.extraFxOf('pets', 'pet-gold')).toEqual([INT10]);
    expect(g.titles.find((t) => t.id === 'hidden-rank-1')!.effects).toEqual([{ kind: 'dealt', pct: 10 }]);
    expect(g.titles.find((t) => t.id === 'tag-1')!.effects).toEqual([INT10]);
    expect(g.skipped).toEqual(expect.arrayContaining([OUKEN, 'data/extraFx#pets/none', 'data/titles/titles#@hidden-rank-1/effects']));
    expect(g.warned).toBeGreaterThanOrEqual(5);
  });
});

describe('고르는 목록', () => {
  it('게임이 아는 효과 종류가 빠짐없이 한 번씩 있고, 앞 셋은 스탯 증가 · 속도 증가 · 회복', () => {
    const count = new Map<string, number>();
    for (const { detail } of FX_DETAILS) if (detail.kind !== 'stat') count.set(detail.kind, (count.get(detail.kind) ?? 0) + 1);
    expect([...count.keys(), 'stat'].sort()).toEqual([...UNIQUE_FX_KINDS].sort());
    expect([...count.values()].every((n) => n === 1)).toBe(true);
    expect(FX_GROUPS.slice(0, 3).map((g) => g.name)).toEqual(['스탯 증가', '속도 증가', '회복']);
    expect(FX_GROUPS[0]!.details.map((d) => d.name)).toEqual(['힘', '지능', '체력', '방어', '정신력', '올스탯']);
    expect(newDetails(FX_GROUPS[1]!).map((d) => d.name)).toEqual(['공격속도', '블록속도']);
    expect(FX_DETAILS.filter((x) => x.detail.kind === 'stat').map((x) => x.detail.fixed!.stat).sort()).toEqual([...STAT_IDS].sort()); // 능력치 7종도 한 번씩
    expect(FX_DETAILS.filter((x) => x.detail.old).map((x) => x.detail.id)).toEqual(['stat:aspd']);
  });
  it('기본값 그대로 넣으면 늘 쓸 수 있는 효과이고, 게임 글이 있고, 경고가 없다', () => {
    for (const { detail } of FX_DETAILS) {
      const f = freshFx(detail);
      expect(uniqueFxErrors(f), detail.id).toEqual([]);
      expect(fxText(f), detail.id).toMatch(/[가-힣].*\d/);
      expect(fxWarnings(f), detail.id).toEqual([]);
      expect(detailOf(f)!.detail).toBe(detail);
      for (const x of detail.fields) { const r = fxRange(detail, x.key); expect(r.min <= r.def && r.def <= r.max, detail.id).toBe(true); }
    }
  });
  it('지금 게임의 모든 물건 효과가 목록에 있다', () => {
    for (const f of [...GEAR_LEGENDS.flatMap((l) => l.unique), ...TITLES.flatMap((t) => t.effects ?? [])]) expect(detailOf(f as never), f.kind).toBeTruthy();
  });
  it('예전에 능력치 방식으로 넣은 공격속도 줄은 그대로 열리고 이름으로 구별된다 (C.1005)', () => {
    const f = { kind: 'stat', stat: 'aspd', pct: 15 };
    expect(uniqueFxErrors(f)).toEqual([]);
    expect(detailOf(f)!.detail.name).toBe('공격속도(능력치)');
    expect(fxText(f)).toBe('공격속도(능력치) +15%');
    expect(fxText({ kind: 'attackSpeed', pct: 15 })).toBe('공격속도 +15%');
    const c = emptyCarry();
    addUniqueFx(c, [f as never]);
    expect(c.pct).toEqual({ aspd: 0.15 });
  });
  it('블록속도: 실제로 빨라지는 몫 = 게임 계산과 같다 (C.1005)', () => {
    const f = { kind: 'stat', stat: 'bspd', pct: 15 };
    const w = worldRefStat();
    const body = Object.fromEntries(STAT_IDS.map((s) => [s, w])) as never;
    const sec = (list: never[]) => { const p = { ...defaultCombatParams(), playerRefStat: w, playerStats: body }; const c = emptyCarry(); addUniqueFx(c, list); applyGearToParams(p, c); return baseSpawnSecondsOf(p); };
    const real = (sec([]) / sec([f as never]) - 1) * 100;
    expect(Math.abs(realSpeedPct(f)! - real)).toBeLessThan(1);
    expect(realSpeedPct(f)!).toBeLessThan(15);
    expect(speedNote(f)).toMatch(/블록은 실제로 약 5% 빨라집니다/);
    expect(speedNote({ kind: 'attackSpeed', pct: 15 })).toBe('');
  });
  it('찾기: 줄임말·흔한 표기 (C.1005)', () => {
    const ids = (q: string) => searchFx(q).map((x) => x.detail.id);
    for (const q of ['공속', '공속증가', '공속 증가', '공격 속도']) expect(ids(q)[0], q).toBe('attackSpeed');
    for (const q of ['블속', '블속업', '블록 속도']) expect(ids(q)[0], q).toBe('stat:bspd');
    for (const q of ['올스텟', '올스탯', '올스텟 증가']) expect(ids(q)[0], q).toBe('statAll');
    for (const q of ['스텟', '스탯', '스텟증가']) expect(ids(q).sort(), q).toEqual(FX_GROUPS[0]!.details.map((x) => x.id).sort());
    expect(ids('속도')).toEqual(['attackSpeed', 'stat:bspd']);
    expect(ids('치확')[0]).toBe('crit');
  });
  it('찾기: 힘 · 회복 · 보호막', () => {
    expect(searchFx('힘')[0]!.detail.id).toBe('stat:atk');
    expect(searchFx('회복').map((x) => x.detail.id)).toEqual(expect.arrayContaining(['hitHeal', 'tickHeal', 'releaseHeal', 'winHeal']));
    expect(searchFx('보호막')[0]!.detail.id).toBe('chainShield');
    expect(searchFx('없는말')).toEqual([]);
  });
  it('바꾸면 같은 뜻의 수치는 이어지고, 너무 센 값·넘치는 확률은 노란 경고만', () => {
    const by = (id: string) => FX_DETAILS.find((x) => x.detail.id === id)!.detail;
    expect(freshFx(by('stat:int'), DEF25)).toEqual({ ...DEF25, stat: 'int' });
    expect(freshFx(by('raceTaken'), { kind: 'raceDealt', race: 'quincy', pct: 12 })).toMatchObject({ race: 'quincy', pct: 12 });
    expect(fxWarnings({ kind: 'stat', stat: 'int', pct: 500 })).toHaveLength(1);
    expect(fxWarnings({ kind: 'dodge', pct: 120 })).toHaveLength(1);
    expect(fxWarnings({ kind: 'tickHeal', seconds: 0.5, heal: 1 })).toHaveLength(1);
    expect(checkValue(cat.byPath.get(OUKEN)!, [{ kind: 'stat', stat: 'int', pct: 500 }]).map((i) => i.level)).toEqual(['warn']);
    expect(checkValue(cat.byPath.get(OUKEN)!, [{ kind: 'stat', stat: 'int', pct: 0 }]).map((i) => i.level)).toEqual(['block']);
  });
});

describe('편집', () => {
  it('옵션 칸이 있는 물건: 전설 17 · 이름 있는 장비 · 칭호 · 펫 · 진화체. 각인석·일반 장비는 까닭만', () => {
    const has = (re: RegExp) => cat.items.filter((it) => re.test(it.id) && fieldsOf(it).filter((f) => f.name === '옵션').length === 1).length;
    expect(has(/^gear:lg-/)).toBe(17);
    expect(has(/^title:/)).toBe(TITLES.length);
    for (const re of [/^pet:pet-/, /^form:t4:/]) expect(has(re), String(re)).toBeGreaterThan(5);
    for (const n of GEAR_NAMED) expect(has(new RegExp(`^gear:${n.id}$`)), n.name).toBe(1);
    expect(has(/^weapon:/)).toBe(0);
    expect(cat.items.filter((it) => it.id.startsWith('weapon:') && it.group === '각인석').every((it) => it.note)).toBe(true);
    expect(cat.items.find((it) => it.id === 'gear:epic')!.note).toMatch(/무작위/);
  });
  it('넣고 · 빼고 · 옮기고 · 되돌리기 — 게임이 읽는 목록이 바로 바뀐다', () => {
    const undo = new Undo();
    const d = draftOf(emptyPatch(), mem(), undo);
    const leaf = cat.byPath.get(OUKEN)!;
    const legend = getGearLegend('lg-ouken')!;
    d.set([OUKEN], [...BASE, INT10], '');
    expect(legend.unique).toEqual([DEF25, HEAVY, INT10]);
    d.set([OUKEN], [DEF25, INT10], '');
    d.set([OUKEN], [INT10, DEF25], '');
    expect(d.diff()).toHaveLength(1);
    expect(fxDiffText(BASE, d.get(leaf) as PatchFxList)).toBe('뺌: 적 강공격 피해 −50% · 넣음: 지능 +10%');
    undo.undo();
    expect(legend.unique).toEqual([DEF25, INT10]);
    undo.undo();
    undo.undo();
    expect(d.changed(OUKEN)).toBe(false);
    expect(d.diff()).toEqual([]);
    d.set([OUKEN], [INT10], '');
    d.set([OUKEN], [DEF25, HEAVY], ''); // 손으로 원래와 똑같이 만들면 바뀐 것이 아니다
    expect(d.changed(OUKEN)).toBe(false);
  });
  it('예전에 칸 하나만 고친 줄: 값이 그대로 보이고, 고치는 순간 목록 한 줄로 모인다. 버리면 옛 줄 그대로', () => {
    const start = doc({ [`${OUKEN}/0/pct`]: { v: 30, base: 25 } });
    const d = draftOf(start);
    const leaf = cat.byPath.get(OUKEN)!;
    expect(d.get(leaf)).toEqual([{ ...DEF25, pct: 30 }, HEAVY]);
    expect(d.changed(OUKEN)).toBe(true);
    expect(d.diff()).toEqual([]);
    expect(checkDoc(d.mine, cat)).toEqual([]);
    d.set([OUKEN], [...(d.get(leaf) as PatchFxList), INT10], '');
    expect(Object.keys(d.mine.values)).toEqual([OUKEN]);
    expect(d.diff()).toHaveLength(1);
    expect(whereIs({ catalog: cat }, `${OUKEN}/0/pct`)!.field.name).toBe('옵션');
    expect(commitLine({ catalog: cat }, d.diff().map((x) => x.path))).toBe('patch(툴): 왕건 1개 조정');
    d.discard([OUKEN]);
    expect(d.mine).toEqual(start);
    expect(getGearLegend('lg-ouken')!.unique).toEqual([{ ...DEF25, pct: 30 }, HEAVY]);
  });
  it('저장본을 다시 열어도 이어지고, 원래 목록이 코드에서 바뀌면 알린다', () => {
    const store = mem();
    draftOf(emptyPatch(), store).set([OUKEN], [INT10], '');
    expect(draftOf(emptyPatch(), store).get(cat.byPath.get(OUKEN)!)).toEqual([INT10]);
    const d = draftOf(listLine([INT10], [DEF25]));
    expect(d.moved().map((m) => m.path)).toEqual([OUKEN]);
    d.acceptBase([OUKEN]);
    expect(d.moved()).toEqual([]);
    expect(d.get(cat.byPath.get(OUKEN)!)).toEqual([INT10]);
  });
  it('옵션 없던 칭호에도 넣을 수 있고, 바뀐 것 글은 게임 글로 나온다', () => {
    const t = TITLES.find((x) => !x.effects?.length)!;
    const path = `data/titles/titles#@${t.id}/effects`;
    const d = draftOf();
    d.set([path], [INT10], '');
    expect((PATCH_TREES.get('data/titles/titles') as { id: string; effects?: unknown }[]).find((x) => x.id === t.id)!.effects).toEqual([INT10]);
    expect(say([INT10])).toBe('지능 +10%');
    expect(say([])).toBe('옵션 없음');
  });
  it('어느 줄이 원래 줄인지 안다', () => {
    const m = matchFx(BASE, [INT10, HEAVY, { ...DEF25, pct: 40 }]);
    expect(m.was).toEqual([null, HEAVY, DEF25]);
    expect(m).toMatchObject({ gone: [], moved: true });
  });
});

const body = (): Stats => Object.fromEntries(STAT_IDS.map((k) => [k, worldRefStat()])) as unknown as Stats;
const normal = ENEMIES.find((e) => e.class === 'normal' && !e.testOnly)!;
const paramsWith = (fx: readonly UniqueFx[], extra: Partial<CombatParams> = {}): Partial<CombatParams> => {
  const p: Partial<CombatParams> = { ...extra, playerStats: body() };
  const c = emptyCarry();
  addUniqueFx(c, fx);
  applyGearToParams(p, c);
  return p;
};
const fight = (params: Partial<CombatParams>, hp = 1e6): CombatState => createCombat(5, { enemy: { ...normal, hpInAttacks: hp }, params });

describe('새 효과가 전투에서 돈다', () => {
  it('시간마다 회복: n초마다 최대 체력 m%, 여러 개면 저마다', () => {
    const run = (fx: UniqueFx[]): { heals: number; up: number } => {
      const s = fight(paramsWith(fx));
      s.player.hp = s.player.maxHp * 0.3;
      let up = 0;
      for (let i = 0, last = s.player.hp; i < Math.round(12 / s.params.tickSeconds) && s.status === 'playing'; i++) { step(s); up += Math.max(0, s.player.hp - last); last = s.player.hp; }
      return { heals: s.ufx?.procs.tickHeal ?? 0, up: up / s.player.maxHp };
    };
    expect(run([]).up).toBe(0);
    const one = run([{ kind: 'tickHeal', seconds: 3, heal: 1 }]);
    expect(one.heals).toBeGreaterThanOrEqual(3);
    expect(one.up).toBeGreaterThan(0.02);
    expect(run([{ kind: 'tickHeal', seconds: 3, heal: 1 }, { kind: 'tickHeal', seconds: 5, heal: 1 }]).heals).toBeGreaterThan(one.heals);
  });
  it('승리 시 회복', () => {
    const win = (fx: UniqueFx[]): number => {
      const s = fight(paramsWith(fx, { enemyCritChance: 0 }), 1);
      s.player.hp = s.player.maxHp * 0.8;
      for (let i = 0; i < 4000 && s.status === 'playing'; i++) step(s);
      expect(s.status).toBe('won');
      return s.player.hp / s.player.maxHp;
    };
    expect(win([{ kind: 'winHeal', pct: 10 }]) - win([])).toBeCloseTo(0.1, 1);
  });
  it('치명타 확률·피해는 장비 치명과 같은 합', () => {
    const p = paramsWith([{ kind: 'crit', pct: 10 }, { kind: 'critDamage', pct: 20 }]);
    const base = defaultCombatParams();
    expect(p.critChance! - base.critChance).toBeCloseTo(0.1);
    expect(p.critMultiplier! - base.critMultiplier).toBeCloseTo(0.2);
    expect(p.unique ?? null).toBeNull();
  });
  it('종류마다 전투력이 줄지 않는다 (폭주 블록만 빼고)', () => {
    for (const { detail } of FX_DETAILS) if (detail.kind !== 'voidMult') expect(fxPowerRatio([freshFx(detail)]), detail.id).toBeGreaterThanOrEqual(1);
    expect(fxPowerRatio([])).toBe(1);
    expect(fxPowerRatio([INT10])).toBeGreaterThan(1);
  });
});

describe('추가 효과 (이름 있는 장비 · 펫 · 진화체)', () => {
  const FORM = 't4:blood:physical';
  const saveOf = () => { const s = newTestSave('hollow', 1); setForm(s, FORM, 1); return s; };
  const power = (s: ReturnType<typeof saveOf>, pet = true): number => { const p: Partial<CombatParams> = { playerStats: body() }; applyGearToParams(p, loadoutCarry(s, pet)); return combatPower(p); };
  it('기본은 모두 비어 있고, 비면 합계·전투가 예전과 똑같다', () => {
    for (const box of Object.values(PATCH_TREES.get('data/extraFx') as Record<string, Record<string, unknown[]>>)) for (const [id, list] of Object.entries(box)) expect(list, id).toEqual([]);
    const s = saveOf();
    const trail = (): string => { const p: Partial<CombatParams> = {}; applyGearToParams(p, loadoutCarry(s)); const c = fight(p, 300); const out: number[] = []; for (let i = 0; i < 900 && c.status === 'playing'; i++) { step(c); out.push(c.player.hp, c.enemy.hp, c.tray.length); } return JSON.stringify(out); };
    const before = trail();
    const d = draftOf();
    d.set([`data/extraFx#forms/${FORM}`], [{ kind: 'dealt', pct: 50 }], '');
    expect(trail()).not.toBe(before);
    d.revert([`data/extraFx#forms/${FORM}`]);
    expect(trail()).toBe(before);
  });
  it('이름 있는 장비: 합계에 한 번, 상세 줄에도', () => {
    const n = GEAR_NAMED[0]!;
    const it0 = { uid: 'a', kind: n.kind, grade: n.grade, name: n.name, plus: 0, stats: {}, special: null, gotAt: 0 } as never;
    const lines = (): string => uniqueFxLines(gearFxOf(it0).fx, getFaction('hollow')).join('\n');
    expect(lines()).not.toMatch(/지능 \+10%/);
    draftOf().set([`data/extraFx#gear/${n.id}`], [INT10], '');
    expect(carryOfItems([it0, it0]).pct?.int).toBeCloseTo(0.1);
    expect(lines()).toBe('지능 +10%');
  });
  it('펫: 데려간 전투에서만(펫 금지 대결은 빠짐) · 진화체: 그 진화체일 때만', () => {
    const s = saveOf();
    const id = getFaction('hollow').pets.find((p) => p !== 'pet-seek')!;
    s.shared.pets.owned[id] ??= { laps: 0, up: 0 } as never;
    s.shared.pets.active = id;
    const base = power(s);
    const d = draftOf();
    d.set([`data/extraFx#pets/${id}`], [{ kind: 'dealt', pct: 20 }], '');
    expect(extraFxOf('pets', id)).toHaveLength(1);
    expect(power(s)).toBeGreaterThan(base);
    expect(power(s, false)).toBe(base);
    s.shared.pets.active = null;
    expect(power(s)).toBe(base);
    expect(autoLines(cat.items.find((x) => x.id === `pet:${id}`)!)[0]!.text).toMatch(/피해 \+20%/);
    d.set([`data/extraFx#forms/${FORM}`], [{ kind: 'dealt', pct: 20 }], '');
    const on = power(s);
    expect(on).toBeGreaterThan(base);
    expect(evoUniqueLines(FORM, 'hollow', '해방').some((l) => /피해 \+20%/.test(l.text))).toBe(true);
    setForm(s, 't4:fire:physical', 2);
    expect(power(s)).toBeLessThan(on);
  });
});

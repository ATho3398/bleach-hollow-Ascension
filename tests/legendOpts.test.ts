// 전설 공통 효과 3줄 (GDD 9-1 v6.425, 사용자 2026-12-07 "고유 효과는 그대로 갖고있고, 나머지 공통 효과를 3개 해서 그거 각각 변환, 세공, 강화할 수 잇게 ㄱㄱ /
// 변환=여러 공통 효과 중 하나로 바꾸끼 / 세공=뽑은 공통효과 기본 수치 변경하기 / 강화=현재 효과에서 고정 %만큼 수치 강화(곱연산이라 세공 잘띄우는게 중요하고, 변환시 강화수치 초기화+재료반환x)")
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getGearLegend } from '../src/data/gear';
import { MATERIAL_IDS } from '../src/data/materials';
import {
  ACC_OPTIONS, LEGEND_ARMOR_RANDOM, legendOptGrade, legendOptLines, legendOptRange, legendOptsLines, maxPlusOf, optUpMult, sanitizeGear,
} from '../src/engine/gear';
import { checkUnlocks, newSaveData, type SaveData } from '../src/game';
import { legendBlueprintId } from '../src/engine/blueprint';
import { craftLegend, legendOptAction, optActionCost } from '../src/smith';

const LO = BALANCE.provisional.gear.legendOpts;
const SX = BALANCE.provisional.smith;
const opened = (): SaveData => {
  const s = newSaveData('hollow', 0);
  s.evolution.tierIndex = 3;
  s.evolution.ascended = true;
  checkUnlocks(s, 1);
  for (const m of MATERIAL_IDS) s.shared.items[m] = 200;
  s.shared.tradeCoins = 1_000_000;
  return s;
};
const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]!; };
const craft = (s: SaveData, id: string, rand = seq(0.1, 0.5, 0.3, 0.9, 0.6, 0.2)) => {
  s.shared.items[legendBlueprintId(id)] = 1; // 전설 제작 = 설계도 1장 (C.681)
  const r = craftLegend(s, id, 1, rand);
  if (!r.ok) throw new Error(r.reason);
  return r.item;
};

describe('구조', () => {
  it('제작한 전설 = 서로 다른 공통 효과 3줄(풀 안) · stats = 세 줄 합 · 랜덤 1줄·장비 강화 없음', () => {
    const s = opened();
    const a = craft(s, 'lg-ouken');
    expect(a.opts).toHaveLength(LO.count);
    expect(new Set(a.opts!.map((o) => o.key)).size).toBe(3);
    for (const o of a.opts!) expect(LEGEND_ARMOR_RANDOM).toContain(o.key);
    expect(a.stats).toEqual(legendOptsLines('armor', a.star, a.opts!));
    expect(a.extra).toBeUndefined();
    expect(maxPlusOf('legendary')).toBe(0);
    const b = craft(s, 'lg-medallion');
    for (const o of b.opts!) expect(ACC_OPTIONS).toContain(o.key);
  });
  it('기본 수치 = 기준 × (0.6 ~ 1.4) · 색 구간 하위 40/30/20/10% · 강화 = 단계마다 ×1.05 곱', () => {
    const r = legendOptRange('armor', 4, 'taken');
    expect(r.min.taken).toBeCloseTo(0.03 * 0.6, 4);
    expect(r.max.taken).toBeCloseTo(0.03 * 1.4, 4);
    expect([0, 0.39, 0.4, 0.69, 0.7, 0.89, 0.9, 1].map(legendOptGrade)).toEqual(['normal', 'normal', 'rare', 'rare', 'epic', 'epic', 'legendary', 'legendary']);
    expect(optUpMult(10)).toBeCloseTo(1.05 ** 10, 6);
    const d = legendOptLines('armor', 4, { key: 'dodge', q: 1, up: 2 }).dodge!;
    expect(d).toBeCloseTo(0.03 * 1.4 * 1.05 ** 2, 4);
  });
  it('세이브 정리: stats 는 줄 합으로 다시 맞춤 · 풀 밖·겹친 줄이면 고정 시드로 새로 굴림', () => {
    const s = opened();
    const a = craft(s, 'lg-ouken');
    const raw = JSON.parse(JSON.stringify(s.shared.gear));
    const rec = raw.items.find((x: { uid: string }) => x.uid === a.uid);
    const back = () => sanitizeGear(raw).items.find((x) => x.uid === a.uid)!;
    rec.stats = { hp: 1 };
    expect(back().stats).toEqual(a.stats);
    rec.opts[1].key = 'crit'; // 방어구 풀 밖
    const re = back().opts!;
    expect(re).toHaveLength(3);
    for (const o of re) expect(LEGEND_ARMOR_RANDOM).toContain(o.key);
  });
});

describe('변환·세공·강화', () => {
  it('강화: 재료 enhanceMats[n] + 골드 6000 × n(C.915 ×25), +10 까지 — 값은 곱연산', () => {
    const s = opened();
    const it = craft(s, 'lg-gikongan');
    const def = getGearLegend('lg-gikongan')!;
    const gold0 = s.shared.tradeCoins;
    for (let i = 1; i <= LO.maxUp; i++) expect(legendOptAction(s, it.uid, 0, 'optUp', 5)).toMatchObject({ ok: true });
    expect(it.opts![0]!.up).toBe(10);
    expect(legendOptAction(s, it.uid, 0, 'optUp', 5)).toEqual({ ok: false, reason: '최대 강화 (+10)' });
    expect(gold0 - s.shared.tradeCoins).toBe(6000 * 55);
    expect(200 - s.shared.items[def.materials[0]!]!).toBe(SX.craft.matEach + SX.enhanceMats.reduce((a, b) => a + b, 0));
    expect(s.runLog.smith!.at(-1)).toMatchObject({ kind: 'optUp', line: 0, up: 10, uid: it.uid });
  });
  it('세공: 효과·강화 그대로 기본 수치만 / 변환: 다른 효과(겹침 없음)·강화 0·재료 반환 없음', () => {
    const s = opened();
    const it = craft(s, 'lg-ouken');
    legendOptAction(s, it.uid, 1, 'optUp', 5);
    legendOptAction(s, it.uid, 1, 'optUp', 5);
    const before = { ...it.opts![1]! };
    const r = legendOptAction(s, it.uid, 1, 'refine', 6, () => 0.95);
    expect(r).toMatchObject({ ok: true, opt: { key: before.key, q: 0.95, up: 2 } });
    expect(legendOptGrade(it.opts![1]!.q)).toBe('legendary');
    const others = [it.opts![0]!.key, it.opts![2]!.key];
    const gold = s.shared.tradeCoins;
    const c = legendOptAction(s, it.uid, 1, 'convert', 7, () => 0.5);
    if (!c.ok) throw new Error(c.reason);
    expect(c.opt.key).not.toBe(before.key);
    expect(others).not.toContain(c.opt.key);
    expect(c.opt.up).toBe(0);
    expect(gold - s.shared.tradeCoins).toBe(SX.convert.gold);
    expect(s.runLog.smith!.at(-1)).toMatchObject({ kind: 'convert', line: 1, prevKey: before.key, key: c.opt.key, up: 0 });
    expect(it.stats).toEqual(legendOptsLines('armor', it.star, it.opts!));
  });
  it('모자라면·모험 중엔 못 함 · 비용 표시', () => {
    const s = opened();
    const it = craft(s, 'lg-ouken');
    expect(optActionCost(s, it.uid, 0, 'refine')).toEqual({ mats: Object.fromEntries(getGearLegend('lg-ouken')!.materials.map((m) => [m, SX.refine.matEach])), gold: SX.refine.gold });
    s.shared.tradeCoins = 0;
    expect(legendOptAction(s, it.uid, 0, 'refine')).toMatchObject({ ok: false });
    s.shared.tradeCoins = 9999;
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(legendOptAction(s, it.uid, 0, 'refine')).toEqual({ ok: false, reason: '모험 중에는 할 수 없습니다' });
  });
});

describe('옛 전설 (마이그레이션 없음 — 사용자 2026-12-07 "이런식으로 시스템 수정하는건 마이그레이션 안해도 돼")', () => {
  it('공통 효과 3줄이 없으면 불러올 때 uid 고정 시드로 채우고, 옛 랜덤 1줄·강화 단계는 버린다 (같은 세이브는 같은 결과)', () => {
    const raw = () => ({ items: [{ uid: 'g7', kind: 'armor', grade: 'legendary', star: 3, legend: 'lg-onmitsu-gaiters', stats: { hp: 10, def: 5, spr: 5, dodge: 0.03 }, extra: { taken: 0.03 }, plus: 4, gotAt: 0 }], equipped: { armor: 'g7' }, nextId: 8 });
    const a = sanitizeGear(raw()).items[0]!;
    const b = sanitizeGear(raw()).items[0]!;
    expect(a.opts).toHaveLength(3);
    expect(a.opts).toEqual(b.opts);
    expect(a.opts!.every((o) => o.up === 0)).toBe(true);
    expect(a.plus).toBe(0);
    expect(a.extra).toBeUndefined();
    expect(a.stats).toEqual(legendOptsLines('armor', 3, a.opts!));
  });
  it('노말~영웅은 그대로 (공통 효과 없음)', () => {
    const g = sanitizeGear({ items: [{ uid: 'g2', kind: 'armor', grade: 'epic', star: 2, opt: 'def', stats: { def: 9, hp: 3 }, plus: 0, gotAt: 0 }] });
    expect(g.items[0]!.opts).toBeUndefined();
    expect(g.items[0]!.stats).toEqual({ def: 9, hp: 3 });
  });
});

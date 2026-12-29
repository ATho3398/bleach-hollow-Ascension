// 착용할 칸은 늘 하나 골라져 있고 카드·상세·비교가 모두 그 칸 기준 (GDD 9-3, 사용자 2026-12-29 "비교할 땐 지금 내가 낀 장비랑 비교해서 수치가 떠야지" · "장비 비교 버튼 어디감?")
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { slotsForKind } from '../src/data/gear';
import { equippedSlotOf, grantGear, rollGear } from '../src/engine/gear';
import { createRng, nextFloat } from '../src/engine/rng';
import { newTestSave } from '../src/engine/testMode';
import { gearPowerProbe } from '../src/gearPower';
import { combatPowerOfSave } from '../src/home';
import { equipGearItem } from '../src/inventory';
import { wearItemActions, wearTarget, type WearActionsSpec } from '../src/ui/bha/wear';
import { targetSlotOf } from '../src/ui/equipView';
import { traitCompareRows } from '../src/ui/petTraitPick';

describe('착용할 칸', () => {
  const S = ['a', 'b', 'c'] as const;
  it('고른 칸 → 그 종류에서 마지막으로 고른 칸 → 빈 칸 → 첫 칸', () => {
    expect(wearTarget(['b'], S, (s) => s === 'c')).toBe('b');
    expect(wearTarget(['다른 종류', 'c'], S, (s) => s === 'b')).toBe('c');
    expect(wearTarget(['다른 종류', undefined], S, (s) => s === 'b')).toBe('b');
    expect(wearTarget([null], S, () => false)).toBe('a');
  });
  it.each(FACTIONS.map((f) => f.id))('카드 ▲▼ = 그 칸에 실제로 착용한 뒤 전투력 변화 (%s)', (fid) => {
    const s = newTestSave(fid), r = createRng(5), rand = () => nextFloat(r), g = s.shared.gear;
    g.items = []; g.equipped = { weapon: null, armor: null, acc1: null, acc2: null, acc3: null };
    const add = (kind: 'armor' | 'accessory', opt: string) => grantGear(g, rollGear({ kind, grade: 'epic', epicAccessory: true, star: 3, opt }, rand), 1)!;
    equipGearItem(s, add('armor', 'def').uid, 'armor');
    for (const [i, o] of ['atk', 'int', 'hp'].entries()) equipGearItem(s, add('accessory', o).uid, slotsForKind('accessory')[i]!);
    const bag = [add('armor', 'hp'), add('accessory', 'atk'), add('accessory', 'def')];
    for (const it of bag) {
      const probe = gearPowerProbe(s), slot = targetSlotOf(s, it)!, shown = probe.at(it, slot) - probe.now, before = combatPowerOfSave(s);
      expect(equipGearItem(s, it.uid, slot)).toBe(slot);
      expect(equippedSlotOf(g, it.uid)).toBe(slot);
      expect(combatPowerOfSave(s) - before).toBe(shown);
    }
  });
});

describe('상세 창 버튼 (장비·각인석·펫 특성 공용)', () => {
  const calls: string[] = [];
  const spec = (o: Partial<WearActionsSpec>): WearActionsSpec => ({ worn: false, full: false, why: null, close: () => calls.push('close'), onWear: () => calls.push('wear'), onTakeOff: () => calls.push('off'), onCompare: () => calls.push('compare'), ...o });
  const names = (o: Partial<WearActionsSpec>) => wearItemActions(spec(o)).map((a) => `${a.label(1)}${a.disabled ? ' 흐림' : ''}`);
  it('비교 버튼은 고른 칸이 비었어도 있고, 착용 중인 것을 볼 때만 없다', () => {
    expect(names({})).toEqual(['착용', '착용한 것과 비교']);
    expect(names({ full: true, compareLabel: '착용 장비와 비교' })).toEqual(['착용 (교체)', '착용 장비와 비교']);
    expect(names({ worn: true })).toEqual(['해제']);
  });
  it('못 하는 까닭이 있으면 숨기지 않고 흐리게 + 이유', () => {
    expect(names({ why: '모험 중' })).toEqual(['착용 흐림', '착용한 것과 비교']);
    expect(wearItemActions(spec({ compareWhy: '같은 각인석' }))[1]).toMatchObject({ disabled: true, note: '같은 각인석' });
  });
  it('[착용] = 칸 고르기 단계 없이 바로', () => {
    wearItemActions(spec({}))[0]!.onClick(1);
    expect(calls).toEqual(['close', 'wear']);
  });
});

describe('펫 특성 비교', () => {
  const t = (kind: string, plus: number) => ({ uid: `${kind}${plus}`, kind, plus });
  it('빈 칸 = 그대로 오르는 값, 같은 종류 = 차이, 다른 종류 = 빠지는 것과 생기는 것 둘 다', () => {
    const kind = 'elem:fire', next = t(kind, 2);
    const [solo] = traitCompareRows(undefined, next, 'hollow');
    expect(solo!.delta).toBeGreaterThan(0);
    expect(traitCompareRows(t(kind, 2), next, 'hollow')[0]!.delta).toBe(0);
    expect(traitCompareRows(t(kind, 3), next, 'hollow')[0]!.delta).toBeLessThan(0);
    expect(traitCompareRows(t('taken', 1), next, 'hollow').map((r) => [r.key, Math.sign(r.delta)])).toEqual([['taken', -1], [kind, 1]]);
  });
});

describe('화면 연결', () => {
  const read = (f: string): string => readFileSync(`src/ui/${f}`, 'utf8');
  it('세 화면이 같은 칸 규칙·같은 비교 줄을 쓴다', () => {
    for (const f of ['equipView.ts', 'engraveWear.ts', 'petView.ts']) expect(read(f), f).toContain('wearTarget(');
    for (const f of ['equipView.ts', 'engraveWear.ts', 'petTraitPick.ts']) for (const k of ['wearVersus(', 'wearItemActions({']) expect(read(f), `${f} ${k}`).toContain(k);
    expect(read('legendGearView.ts')).toContain('extra: gearVersus(');
  });
});

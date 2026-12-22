// C.575 (GDD 8-1·11·7 v6.263 — 사용자 2026-11-30 "400번이면 적당히 좋은데?? ㄱㅊ" · "올맥스 말고 노력치 총력에 맞춰서 할 수 있게 하자. 뭐 최대 한 5800정도 찍을 수 있게해서."
// · "스탯으로 올리는 상한이랑, 모든 수를 써서 올려도 찍을 수 있는 맥스 상한은 따로 둬." · v6.266 "3200으로 낮추고"): 4단계 노력치 총력 3200 · 능력치 하나 999 − 종족값 · 4단계 획득 ×2.75 ·
// 계승분은 4단계 상한 안으로 자름(1~3단계는 따로) · 속도 상한 두 겹 표시. 수치 provisional
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BALANCE } from '../src/config/balance';
import { getForm } from '../src/data/evolution';
import { STAT_IDS, type Stats } from '../src/data/schema';
import { addEv, baseStatsOf, currentStats, effectiveCarry, evCaps, evCapsOf, evGainMultOfTier, evoEffortOf, evTotal, newEvolution, statAttackSecondsOf, type EvolutionState } from '../src/engine/evolution';
import { newSaveData } from '../src/game';
import { speedCapLine } from '../src/ui/lcdScreens';
import { uiSource } from './helpers/uiSource';

const SX = BALANCE.provisional.stats;
const zero = (): Stats => Object.fromEntries(STAT_IDS.map((s) => [s, 0])) as Stats;

/** 4단계 진화체 몸 (노력치 0) */
function tier4(formId = 't4:normal:physical'): EvolutionState {
  const e = newEvolution();
  e.tierIndex = 3;
  e.formId = formId;
  e.formHistory = ['t2:base', 't3:normal', formId];
  getForm(formId);
  return e;
}

describe('수치 (balance provisional)', () => {
  it('4단계 총 상한 3200(v6.266, 옛 안 5800) · 4단계부터 능력치 하나 = 999 − 종족값 · 4단계 획득 = 총 상한에서 계산(×1.438) · 진화체 능력 effort 분모는 옛 472', () => {
    expect(SX.evCapTotal[3]).toBe(3200);
    expect(SX.evCapPerStatFullFromTier).toBe(3);
    expect(SX.evGainByTier).toEqual([1, 1, 1]);
    expect(SX.evLastTierFill).toEqual({ absorbs: 400, refEvPerAbsorb: 5.0 });
    expect([0, 1, 2].map(evGainMultOfTier)).toEqual([1, 1, 1]);
    expect(evGainMultOfTier(3)).toBeCloseTo((3200 - 324) / 2000, 9); // 총 상한에서 계산 (마스터AT: 숫자 하나만 바꾸면 따라오게)
    expect(BALANCE.provisional.evoInvest.effortCapTotal).toBe(472);
  });
});

describe('4단계 노력치 상한', () => {
  it('능력치 하나 = 999 − 그 진화체 종족값 → 노력치만으로 999 · 7종 다 채우려면 3200 보다 훨씬 많이 든다(올맥스 없음)', () => {
    const e = tier4();
    const base = baseStatsOf(e, 'hollow');
    const cap = evCapsOf(e);
    for (const s of STAT_IDS) expect(cap.perStatOf[s]).toBe(SX.statMax - base[s]);
    expect(STAT_IDS.reduce((a, s) => a + cap.perStatOf[s], 0)).toBeGreaterThan(cap.total);
    addEv(e, { atk: 100_000 });
    expect(e.ev.atk).toBe(SX.statMax - base.atk);
    expect(currentStats(e, 'hollow').atk).toBe(SX.statMax);
  });
  it('총 상한 3200 에서 멈춘다', () => {
    const e = tier4();
    for (const s of STAT_IDS) addEv(e, { [s]: 100_000 });
    expect(evTotal(e.ev)).toBe(3200);
  });
  it('획득 배율: 4단계 ×1.438 · 3단계 ×1', () => {
    const e = tier4();
    expect(addEv(e, { hp: 4 })).toEqual({ hp: 5.75 });
    const t3 = newEvolution();
    t3.tierIndex = 2;
    t3.formId = 't3:normal';
    t3.formHistory = ['t2:base', 't3:normal'];
    expect(addEv(t3, { hp: 4 })).toEqual({ hp: 4 });
  });
  it('1~3단계 상한은 그대로 (비율 0.7, 계승분 따로)', () => {
    expect(evCaps(2)).toMatchObject({ total: 324, perStat: 226, withCarry: false });
  });
});

describe('계승분 (GDD 11절 v6.263): 4단계에서 노력치 + 계승 합이 상한을 넘지 않는다', () => {
  it('능력치 하나: 노력치 + 계승 ≤ 999 − 종족값 · 총: 노력치 + 계승 ≤ 3200 (계승분을 자른다)', () => {
    const e = tier4();
    const base = baseStatsOf(e, 'hollow');
    e.ev.atk = 800;
    e.carry = { ...zero(), atk: 500, hp: 40 };
    const c = effectiveCarry(e);
    expect(c.atk).toBe(SX.statMax - base.atk - 800);
    expect(c.hp).toBe(40);
    expect(currentStats(e, 'hollow').atk).toBe(SX.statMax);
    // 총 상한: 노력치 3000(atk·aspd·hp 800 + def 600) + 계승 600 → 계승은 남은 200 안으로
    const f = tier4();
    Object.assign(f.ev, { atk: 800, aspd: 800, hp: 800, def: 600 });
    f.carry = { ...zero(), int: 300, spr: 300 };
    expect(evTotal(f.ev)).toBe(3000);
    expect(evTotal(effectiveCarry(f))).toBeLessThanOrEqual(200);
    expect(evTotal(effectiveCarry(f))).toBeGreaterThanOrEqual(198); // 같은 비율로 줄여 내림
    expect(evTotal(f.ev) + evTotal(effectiveCarry(f))).toBeLessThanOrEqual(3200);
  });
  it('계승분이 있으면 그만큼 노력치 자리가 줄어든다 (노력치 + 계승 합으로 상한)', () => {
    const e = tier4();
    e.carry = { ...zero(), hp: 300 };
    for (const s of STAT_IDS) addEv(e, { [s]: 100_000 });
    expect(evTotal(e.ev) + evTotal(effectiveCarry(e))).toBe(3200);
    expect(evTotal(e.ev)).toBe(2900);
  });
  it('1~3단계는 옛처럼 계승분을 따로 (자르지 않는다)', () => {
    const e = newEvolution();
    e.tierIndex = 2;
    e.formId = 't3:normal';
    e.formHistory = ['t2:base', 't3:normal'];
    e.carry = { ...zero(), hp: 400 };
    expect(effectiveCarry(e).hp).toBe(400);
  });
});

describe('진화체 능력 effort 는 옛 분모 그대로 (상한이 커져도 4단계 고유 능력이 갑자기 약해지지 않게)', () => {
  it('주 노력치 330 = effort 1 (472 × 0.7)', () => {
    expect(evoEffortOf({ atk: 165, aspd: 165 }, 3, 'physical')).toBe(1);
    expect(evoEffortOf({ atk: 82, aspd: 83 }, 3, 'physical')).toBeCloseTo(0.5, 2);
  });
});

describe('속도 상한 두 겹 (GDD 7절 v6.263)', () => {
  it('능력치 999 = 곡선상 평타 약 0.35초 · 진짜 상한 0.30초·블록 1초는 그대로', () => {
    expect(Math.round(statAttackSecondsOf(SX.statMax) * 100) / 100).toBe(0.35);
    expect(BALANCE.provisional.combat.attackSecondsMin).toBe(0.3);
    expect(BALANCE.provisional.combat.spawnSecondsMin).toBe(1);
  });
  it("상태 화면 상세 보기 한 줄 (C.646 두 단계): '능력치만 끝 0.50초 · 능력치 999 + 지금 특성·장비 n초 · 모든 수 끝 0.30초'", () => {
    const s = newSaveData('hollow', 1);
    expect(speedCapLine(s, 'aspd')).toBe('능력치만 끝 0.50초 · 능력치 999 + 지금 특성·장비 0.50초 · 모든 수 끝 0.30초');
    expect(speedCapLine(s, 'bspd')).toMatch(/^능력치만 끝 1\.70초 · 능력치 999 \+ 지금 특성·장비 [0-9.]+초 · 모든 수 끝 1\.00초$/);
    const src = uiSource('lcdScreens');
    expect(src).toContain("if (id === 'aspd' || id === 'bspd') lines.push(speedCapLine(save, id));");
    expect(src).toContain('노력치 총력(이 단계 최대, 계승 포함)');
  });
});

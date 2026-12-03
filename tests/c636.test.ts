// C.6PP (GDD 7-4 v6.360 '확률 판정 = PRD', 사용자 2026-12-03 "그럼 구현 ㄱㄱ"): 내 평타 치명·블록 치명·회피·적 치명 = PRD(의사 난수 분포).
// 평균 = 표기 확률 · 긴 연속 실패가 줄어듦 · 전투 중 P 변경(횟수 유지) · 확정 치명 = 횟수 0 · 같은 시드 = 같은 결과.
import { describe, expect, it } from 'vitest';
import { newPrdCounters, prdC, prdMeanProbability, prdRoll } from '../src/engine/combat/prd';
import { createRng, nextFloat } from '../src/engine/rng';
import { createCombat, playCombatHuman, step, type CombatParams } from '../src/engine/combat';
import { getForm } from '../src/data/evolution';
import { evoParamsOf } from '../src/engine/evolution';
import { getEnemy } from '../src/data/enemies';

/** n 번 굴려 (평균 발동률, 가장 긴 연속 실패) */
function simulate(p: number, n: number, seed = 12345): { rate: number; maxDry: number } {
  const rng = createRng(seed);
  let fails = 0;
  let hits = 0;
  let maxDry = 0;
  for (let i = 0; i < n; i++) {
    const r = prdRoll(fails, p, () => nextFloat(rng));
    fails = r.fails;
    if (r.hit) hits++;
    maxDry = Math.max(maxDry, fails);
  }
  return { rate: hits / n, maxDry };
}

/** 독립 판정으로 같은 n 번 굴렸을 때 가장 긴 연속 실패 */
function independentMaxDry(p: number, n: number, seed = 12345): number {
  const rng = createRng(seed);
  let run = 0;
  let maxDry = 0;
  for (let i = 0; i < n; i++) {
    if (nextFloat(rng) < p) run = 0;
    else maxDry = Math.max(maxDry, ++run);
  }
  return maxDry;
}

describe('PRD 상수 C(P)', () => {
  it('평균 발동 확률이 P (계산식 오차 1e-6 안) · C ≤ P · P 가 커질수록 C/P 가 1 에 가까워짐', () => {
    let lastRatio = 0;
    for (const p of [0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 0.9]) {
      const c = prdC(p);
      expect(c).toBeGreaterThan(0);
      expect(c).toBeLessThanOrEqual(p);
      expect(prdMeanProbability(c)).toBeCloseTo(p, 6);
      expect(c / p).toBeGreaterThan(lastRatio);
      lastRatio = c / p;
    }
  });
  it('알려진 값(도타 2·워크래프트 3 PRD 표): P 25% → C ≈ 8.474% · P 10% → C ≈ 1.475%', () => {
    expect(prdC(0.25)).toBeCloseTo(0.08474, 4);
    expect(prdC(0.1)).toBeCloseTo(0.01475, 4);
  });
  it('끝값: P ≤ 0 → 0 · P ≥ 1 → 1', () => {
    expect(prdC(0)).toBe(0);
    expect(prdC(-0.2)).toBe(0);
    expect(prdC(1)).toBe(1);
    expect(prdC(1.3)).toBe(1);
  });
});

describe('PRD 판정', () => {
  for (const p of [0.05, 0.1, 0.3, 0.5, 0.7]) {
    it(`P ${p}: 100만 번 평균 = P ±0.3%p`, () => {
      expect(Math.abs(simulate(p, 1_000_000).rate - p)).toBeLessThanOrEqual(0.003);
    });
  }
  it('긴 연속 실패가 독립 판정보다 확 줄어듦 — P 0.3 에선 ⌈1/C⌉−1 번 넘게 연달아 실패하지 않는다', () => {
    const p = 0.3;
    const { maxDry } = simulate(p, 1_000_000);
    const cap = Math.ceil(1 / prdC(p)) - 1; // 판정 확률이 1 에 닿기 전까지
    expect(maxDry).toBeLessThanOrEqual(cap);
    expect(maxDry).toBeLessThan(independentMaxDry(p, 1_000_000) / 2);
  });
  it('P ≤ 0 = 굴리지 않음(횟수 그대로, 난수 안 씀) · P ≥ 1 = 늘 발동(횟수 0)', () => {
    let used = 0;
    const rand = () => { used++; return 0.5; };
    expect(prdRoll(4, 0, rand)).toEqual({ hit: false, fails: 4 });
    expect(prdRoll(4, 1, rand)).toEqual({ hit: true, fails: 0 });
    expect(used).toBe(0);
  });
  it('전투 중 P 변경 = 횟수는 두고 그 순간 P 의 C 로 (P 0.1 로 5번 실패 뒤 P 0.5 → 판정 확률 C(0.5)×6)', () => {
    let fails = 0;
    for (let i = 0; i < 5; i++) fails = prdRoll(fails, 0.1, () => 0.999).fails;
    expect(fails).toBe(5);
    const at = Math.min(1, prdC(0.5) * 6);
    expect(prdRoll(fails, 0.5, () => at - 1e-9).hit).toBe(true);
    expect(prdRoll(fails, 0.5, () => at + 1e-9).hit).toBe(false);
  });
});

describe('전투 연결', () => {
  const foe = getEnemy('test-elite');
  const base: Partial<CombatParams> = { critChance: 0.3, enemyCritChance: 0.2, evadeChance: 0.15 };
  it('전투마다 횟수 0 에서 시작 · 같은 시드 = 같은 결과(치명·적 치명·회피 횟수와 PRD 횟수까지)', () => {
    const a = playCombatHuman(createCombat(777, { enemy: foe, params: { ...base } }));
    const b = playCombatHuman(createCombat(777, { enemy: foe, params: { ...base } }));
    expect(createCombat(1, { enemy: foe, params: { ...base } }).prd).toEqual(newPrdCounters());
    expect([a.crits, a.enemyCrits, a.evades, a.prd]).toEqual([b.crits, b.enemyCrits, b.evades, b.prd]);
    expect(a.crits).toBeGreaterThan(0);
  });
  it('확정 치명(진화체 forceCrit — 사신 백랑파 확정 충전) = 평타 치명 횟수 0', () => {
    const evo = evoParamsOf(getForm('t4:water:mixed'), 'shinigami')!;
    const s = createCombat(5, { enemy: foe, params: { ...base, critChance: 0.05, evo } });
    s.evo!.charges.sure = { n: 1, value: 1 } as never;
    s.prd!.basicCrit = 7;
    const before = s.crits ?? 0;
    for (let i = 0; i < 2000 && (s.crits ?? 0) === before; i++) step(s);
    expect(s.crits).toBe(before + 1);
    expect(s.prd!.basicCrit).toBe(0);
  });
});

// C.646 (GDD 7절 v6.373, 사용자 2026-12-05 "노력치로는 완전 다 찍어도 최고 속도 0.5초임 … 0.3이 완전 한계. 블록 등장 속도도 그렇게 만들어"):
// 속도 두 단계 — 몸 능력치 배율을 능력치만의 끝(평타 0.5초·기준 몸 블록 1.7초)에서 먼저 자르고, 노력치 밖 몫(장비 능력치·특성·진화체 능력·해방·가속·옵션)을 곱한 뒤 최종 상한(0.3초·1초)에서 자른다. 넘친 몫은 버림
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { STAT_IDS, type Stats } from '../src/data/schema';
import {
  attackSecondsNow, baseSpawnSecondsOf, createCombat, defaultCombatParams, playerAttackSecondsOf, refSpawnSeconds, spawnSecondsNow, spawnTableOf, statFactorMinOf, type CombatParams,
} from '../src/engine/combat';
import { applyGearToParams, emptyCarry } from '../src/engine/gear';

const CX = BALANCE.provisional.combat;
const MAX = BALANCE.provisional.stats.statMax;
const uni = (v: number, o: Partial<Stats> = {}): Stats => ({ ...Object.fromEntries(STAT_IDS.map((k) => [k, v])), ...o }) as Stats;
const body = (o: Partial<Stats> = {}, p: Partial<CombatParams> = {}): CombatParams => ({ ...defaultCombatParams(), playerStats: uni(50, o), ...p });

describe('C.646 balance: 능력치만의 속도 끝', () => {
  it('평타 0.5초 · 블록 1.7초(provisional) · 최종 상한 0.3초·1초 그대로', () => {
    expect(CX.attackSecondsStatMin).toBe(0.5);
    expect(CX.spawnSecondsStatMin).toBe(1.7);
    expect(CX.attackSecondsMin).toBe(0.3);
    expect(CX.spawnSecondsMin).toBe(1);
    expect(statFactorMinOf('aspd')).toBeCloseTo(0.5, 9);
    // 기준 몸 = 흡수 0칸 몸의 출현표 간격
    expect(spawnTableOf(body()).seconds).toBeCloseTo(refSpawnSeconds(), 9);
  });
});

describe('평타: 노력치 최대 몸 = 0.5초에서 멈춤', () => {
  it('공격속도 999(능력치 끝)·그 사이 큰 값 모두 0.50초 — 곡선(0.35초)의 넘친 몫은 버림', () => {
    for (const v of [400, 600, MAX]) expect(playerAttackSecondsOf(body({ aspd: v }))).toBeCloseTo(0.5, 9);
    expect(playerAttackSecondsOf(body({ aspd: 300 }))).toBeGreaterThan(0.5);
  });
  it('노력치 밖 배율(특성 공격 속도 ×)로 0.5초 아래로 — 0.3초까지', () => {
    expect(playerAttackSecondsOf(body({ aspd: MAX }, { attackSpeedMultiplier: 1.25 }))).toBeCloseTo(0.4, 9);
    expect(playerAttackSecondsOf(body({ aspd: MAX }, { attackSpeedMultiplier: 5 / 3 }))).toBeCloseTo(0.3, 9);
    // 옵션(−초)도 노력치 밖 몫
    expect(playerAttackSecondsOf(body({ aspd: MAX }, { attackSecondsCut: 0.1 }))).toBeCloseTo(0.4, 9);
  });
  it('0.3초 밖은 버림 — 배율을 더 쌓아도 0.30초', () => {
    expect(playerAttackSecondsOf(body({ aspd: MAX }, { attackSpeedMultiplier: 3 }))).toBe(0.3);
    expect(playerAttackSecondsOf(body({ aspd: MAX }, { attackSpeedMultiplier: 3, attackSecondsCut: 0.5 }))).toBe(0.3);
  });
  it('장비 공격속도 능력치는 노력치 밖 — 몸 능력치 끝(0.5초)을 넘어 빨라진다, 0.3초에서 끝', () => {
    const p: Partial<CombatParams> = body({ aspd: 500 });
    expect(playerAttackSecondsOf(p as CombatParams)).toBeCloseTo(0.5, 9);
    applyGearToParams(p, { ...emptyCarry(), stats: { aspd: 400 } });
    expect(p.gearSpeedStats).toEqual({ aspd: 400, bspd: 0 });
    const withGear = playerAttackSecondsOf(p as CombatParams);
    expect(withGear).toBeLessThan(0.5);
    expect(withGear).toBeCloseTo(Math.round(0.5 * Math.pow(500 / 900, CX.speedExponent) * 100) / 100, 9);
    applyGearToParams(p, { ...emptyCarry(), stats: { aspd: 100000 } });
    expect(playerAttackSecondsOf(p as CombatParams)).toBe(0.3);
  });
  it('전투 중 타이머도 같은 값 (해방 전 평소)', () => {
    const s = createCombat(3, { enemy: { ...getEnemy('test-a'), hpInAttacks: 100000 }, params: body({ aspd: MAX }) });
    expect(attackSecondsNow(s)).toBeCloseTo(0.5, 9);
  });
});

describe('블록: 같은 두 단계', () => {
  it('기준 몸(흡수 0칸) 블록속도 999 = 1.70초에서 멈춤', () => {
    for (const v of [500, MAX]) expect(baseSpawnSecondsOf(body({ bspd: v }))).toBeCloseTo(1.7, 9);
    const s = createCombat(3, { enemy: { ...getEnemy('test-a'), hpInAttacks: 100000 }, params: body({ bspd: MAX }) });
    expect(spawnSecondsNow(s)).toBeCloseTo(1.7, 9);
  });
  it('노력치 밖 배율(블록 생성 ×·옵션)로 1.7초 아래로 — 1.0초까지, 그 밖은 버림', () => {
    // 블록 배율 1.7 → 기본 블록 간격 ÷1.7 → 1.00초
    expect(baseSpawnSecondsOf(body({ bspd: MAX }, { blockSpawnMultiplier: 1.7 }))).toBeCloseTo(1.0, 9);
    expect(baseSpawnSecondsOf(body({ bspd: MAX }, { spawnSecondsCut: 0.3 }))).toBeCloseTo(1.4, 9);
    expect(baseSpawnSecondsOf(body({ bspd: MAX }, { blockSpawnMultiplier: 5 }))).toBe(1);
    expect(baseSpawnSecondsOf(body({ bspd: MAX }, { blockSpawnMultiplier: 5, spawnSecondsCut: 1 }))).toBe(1);
  });
  it('장비 블록속도 능력치는 노력치 밖 — 1.7초 아래로', () => {
    const p: Partial<CombatParams> = body({ bspd: 600 });
    expect(baseSpawnSecondsOf(p as CombatParams)).toBeCloseTo(1.7, 9);
    applyGearToParams(p, { ...emptyCarry(), stats: { bspd: 400 } });
    expect(baseSpawnSecondsOf(p as CombatParams)).toBeLessThan(1.7);
    expect(baseSpawnSecondsOf(p as CombatParams)).toBeGreaterThanOrEqual(1);
  });
  it('능력치 끝 아래(블록속도 100)는 예전 곡선 그대로', () => {
    const table = spawnTableOf(body()).seconds;
    expect(baseSpawnSecondsOf(body({ bspd: 100 }))).toBeCloseTo(Math.round(table * Math.pow(0.5, CX.speedExponent) * 100) / 100, 9);
  });
});

describe('엔진 공통 — 종족·진화체 분기 없음', () => {
  it('combat.ts 속도 두 단계 함수에 종족 id 문자열이 없다', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readSplit('src/engine/combat/combat.ts');
    const a = src.indexOf('export function tieredSpeedFactor');
    const b = src.indexOf('function spawnCurveOf');
    const chunk = src.slice(a, b + 400);
    expect(chunk).not.toMatch(/hollow|shinigami/);
  });
});

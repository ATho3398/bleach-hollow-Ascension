// C.655 능력치 환산 (GDD 7-2·8-7 v6.382, 사용자 2026-12-05 "공속 고정이거나, 블록 써야 공격하는 애들 … 걔네 전용 계산식 만들어놔"):
// 일반 공격 없는 몸(데이터 statConvert.attackSpeed = 'blockSpeed')은 효과 공속(모든 원천 합산, 0.5·0.3초 상한 뒤)의 몸 기본 간격 대비 이득을 블록 생성 속도로(몫 statConvert.blockSpeedShare, 블록 1.0초 상한 — 넘친 몫 버림).
// 공속 고정 몸(초월자 대도)은 C.460 규칙 그대로 — 고정 간격보다 빠른 효과 공속 몫 = 평타 피해. 엔진은 몸 데이터만 본다(이름·종족 분기 없음)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { STAT_IDS, type Stats } from '../src/data/schema';
import { evoFileShapeErrors, evoFormEntry, validateEvoUniques } from '../src/data/evolution/uniques';
import uniquesRaw from '../src/data/evolution/uniques.json';
import { baseSpawnSecondsOf, convertSpawnDivOf, defaultCombatParams, playerAttackSecondsOf, speedConvertGainOf, type CombatParams, type EvoParams } from '../src/engine/combat';

const SC = BALANCE.provisional.statConvert;
const CX = BALANCE.provisional.combat;
const MAX = BALANCE.provisional.stats.statMax;
const uni = (v: number, o: Partial<Stats> = {}): Stats => ({ ...Object.fromEntries(STAT_IDS.map((k) => [k, v])), ...o }) as Stats;
const evo = (convert: boolean, baseAttackSeconds = 1): EvoParams => ({
  formId: 'test:any', nums: {}, relNums: {}, baseAttackSeconds,
  ability: { noBasic: convert, ...(convert ? { statConvert: { attackSpeed: 'blockSpeed' as const } } : {}) } as EvoParams['ability'],
});
const body = (o: Partial<Stats>, ev: EvoParams | null, p: Partial<CombatParams> = {}): CombatParams => ({ ...defaultCombatParams(), playerStats: uni(50, o), evo: ev, ...p });

describe('데이터', () => {
  it('일반 공격 없는 몸(사신 한매)은 공속 → 블록 생성 속도·평타 피해 → 블록 피해 환산 데이터를 가진다', () => {
    const a = evoFormEntry('h4:restraint', 'shinigami')!.ability!;
    expect(a.noBasic).toBe(true);
    expect(a.statConvert).toEqual({ attackSpeed: 'blockSpeed', basicPower: 'blockPower' });
    expect(validateEvoUniques()).toEqual([]);
  });
  it('일반 공격 없는 몸에 환산이 없으면 모양 검사가 막는다 · 모르는 환산 칸도', () => {
    const raw = JSON.parse(JSON.stringify(uniquesRaw)) as { forms: Record<string, Record<string, { ability?: Record<string, unknown> }>> };
    delete raw.forms['h4:restraint']!.shinigami!.ability!.statConvert;
    expect(evoFileShapeErrors(raw).some((e) => e.includes('statConvert.attackSpeed'))).toBe(true);
    raw.forms['h4:restraint']!.shinigami!.ability!.statConvert = { attackSpeed: 'critChance' };
    expect(evoFileShapeErrors(raw).some((e) => e.includes("'blockSpeed' 만"))).toBe(true);
  });
  it('몫은 provisional 0~1', () => {
    expect(SC.blockSpeedShare).toBeGreaterThan(0);
    expect(SC.blockSpeedShare).toBeLessThanOrEqual(1);
  });
});

describe('공속 이득 r', () => {
  it('= 몸 기본 간격 ÷ 지금 효과 간격, 느려지면 1', () => {
    expect(speedConvertGainOf({ evo: evo(true, 0.8), playerAttackSeconds: 1 }, 0.4)).toBeCloseTo(2, 9);
    expect(speedConvertGainOf({ evo: evo(true, 0.8), playerAttackSeconds: 1 }, 1.2)).toBe(1);
    expect(speedConvertGainOf({ evo: null, playerAttackSeconds: 1 }, 0.5)).toBeCloseTo(2, 9);
  });
  it('환산 데이터가 없는 몸은 블록 배율 1 (일반 몸 그대로)', () => {
    const p = body({ aspd: MAX }, evo(false));
    expect(convertSpawnDivOf(p, playerAttackSecondsOf(p))).toBe(1);
    expect(baseSpawnSecondsOf(p)).toBeCloseTo(baseSpawnSecondsOf(body({ aspd: 50 }, evo(false))), 9);
  });
});

describe('일반 공격 없는 몸: 공속 → 블록 생성 속도', () => {
  it('공속 투자만큼 블록이 빨리 생긴다 — 1 + 몫 × (r − 1)', () => {
    const p0 = body({ aspd: 50 }, evo(true));
    const p1 = body({ aspd: 120 }, evo(true));
    const r = 1 / playerAttackSecondsOf(p1);
    expect(convertSpawnDivOf(p1, playerAttackSecondsOf(p1))).toBeCloseTo(1 + SC.blockSpeedShare * (r - 1), 9);
    expect(baseSpawnSecondsOf(p1)).toBeLessThan(baseSpawnSecondsOf(p0));
  });
  it('공속은 환산 전 능력치 끝 0.5초에서 먼저 잘린다 — 999 와 그 사이 큰 값이 같은 이득', () => {
    const a = body({ aspd: 600 }, evo(true));
    const b = body({ aspd: MAX }, evo(true));
    expect(playerAttackSecondsOf(b)).toBeCloseTo(CX.attackSecondsStatMin, 9);
    expect(convertSpawnDivOf(a, playerAttackSecondsOf(a))).toBeCloseTo(convertSpawnDivOf(b, playerAttackSecondsOf(b)), 9);
  });
  it('노력치 밖 몫(특성 공격 속도 ×)이 0.3초까지 더 — 그 밖은 버림', () => {
    const b = body({ aspd: MAX }, evo(true));
    const c = body({ aspd: MAX }, evo(true), { attackSpeedMultiplier: 5 / 3 });
    const d = body({ aspd: MAX }, evo(true), { attackSpeedMultiplier: 4 });
    expect(convertSpawnDivOf(c, playerAttackSecondsOf(c))).toBeGreaterThan(convertSpawnDivOf(b, playerAttackSecondsOf(b)));
    expect(convertSpawnDivOf(d, playerAttackSecondsOf(d))).toBeCloseTo(convertSpawnDivOf(c, playerAttackSecondsOf(c)), 9);
  });
  it('블록 생성 최종 상한 1.0초 — 블록속도까지 다 찍은 몸은 넘친 몫 버림', () => {
    const p = body({ aspd: MAX, bspd: MAX }, evo(true), { attackSpeedMultiplier: 5 / 3 });
    expect(baseSpawnSecondsOf(p)).toBeCloseTo(CX.spawnSecondsMin, 9);
  });
});

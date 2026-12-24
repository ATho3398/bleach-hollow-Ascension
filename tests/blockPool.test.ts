// 블록 풀 (GDD 44장 → 44-1 B안, C.97 → 44-2 재조정, C.98): 기본 블록 5종은 늘 나오고(별도 타이머, 가중 추첨) 흡수 블록은 특성마다 타이머로 더해진다. 흡수 칸·성향 보정으로 비율이 바뀐다
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getFaction } from '../src/data/factions';
import { TRAITS } from '../src/data/traits';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';
import {
  basicSources, BASIC_GUARD_ID, BASIC_HEAL_ID, BASIC_SKILL_ID, blockPoolOf, createCombat, isBasicBlockId, spawnRatesOf, spawnTableOf, step, type CombatParams, type CombatState,
} from '../src/engine/combat';
import { applyEvolutionToParams, newEvolution } from '../src/engine/evolution';

const BP = BALANCE.provisional.blockPool;
const FACTION = 'hollow';
const build = (...ids: string[]): Partial<CombatParams> => {
  const b = newBuild();
  for (const id of ids) gainTrait(b, id);
  return buildCombatParams(b, FACTION);
};
const paramsOf = (p: Partial<CombatParams>) => createCombat(1, { enemy: getEnemy('test-a'), params: p }).params;
/** 블록 생성만 보는 전투: 시간 제한 없음 */
const long = (seed: number, p: Partial<CombatParams>) => createCombat(seed, { enemy: getEnemy('test-a'), params: { ...p, timeLimitSeconds: 1e9 } });
const chance = (p: CombatParams, pred: (id: string, family: string | null) => boolean) =>
  blockPoolOf(p).filter((e) => pred(e.source.id, e.family)).reduce((a, e) => a + e.chance, 0);
const sum = (p: CombatParams) => chance(p, () => true);

/** 블록 n 개가 나올 때까지 돌린다 (쓰지 않으니 바가 차면 비우고 센다) */
function spawned(s: CombatState, n: number): { traitId: string | null; family: string | null }[] {
  const out: { traitId: string | null; family: string | null }[] = [];
  s.player.hp = s.player.maxHp = 1e12;
  s.enemy.hp = s.enemy.maxHp = 1e12;
  s.params.voidChance = s.params.voidChanceBonus = 0;
  while (out.length < n && s.status === 'playing') {
    step(s);
    for (const b of s.tray) if (b.kind === 'skill') out.push({ traitId: b.traitId, family: b.family ?? null });
    s.tray = [];
  }
  return out;
}

describe('기본 블록 풀 (GDD 44장 2번)', () => {
  it('기본 블록 풀 = 공격 3계열 각 1/3 (C.174 GDD 105장: 막기·회복은 버튼, 흡수 칸과 상관없다)', () => {
    const fams = getFaction(FACTION).families.map((f) => f.id);
    for (const [p, on] of [[paramsOf(build()), fams], [paramsOf(build('t-poison-c')), fams.slice(1)]] as const) { // 계열 없는 독 블록 = 첫 노멀 자리를 덮는다
      expect(blockPoolOf(p)).toHaveLength(on.length);
      for (const f of on) expect(chance(p, (id, fam) => id === BASIC_SKILL_ID && fam === f)).toBeCloseTo(1 / on.length);
      expect(chance(p, (id) => id === BASIC_GUARD_ID || id === BASIC_HEAL_ID)).toBe(0);
      expect(sum(p)).toBeCloseTo(1);
    }
  });

  it('흡수 0칸이면 기본 블록만 나온다', () => {
    const out = spawned(long(2, build()), 300);
    expect(out.every((b) => isBasicBlockId(b.traitId))).toBe(true);
  });

  it('독 탄 1칸: 독 탄이 나오고 덮이지 않은 노멀 2계열도 함께 나온다 (막기·회복 블록은 없다, C.174)', () => {
    const p = build('t-poison-c');
    const r = spawnRatesOf(paramsOf(p));
    const out = spawned(long(4, p), 2000);
    const atk = out.filter((b) => b.traitId !== BASIC_GUARD_ID && b.traitId !== BASIC_HEAL_ID); // C.136: absorbedShare = 공격 블록 중 몫
    const rate = (pred: (b: { traitId: string | null }) => boolean) => atk.filter(pred).length / atk.length;
    expect(rate((b) => b.traitId === 't-poison-c')).toBeGreaterThan(r.absorbedShare - 0.05);
    expect(rate((b) => b.traitId === 't-poison-c')).toBeLessThan(r.absorbedShare + 0.05);
    for (const id of [BASIC_GUARD_ID, BASIC_HEAL_ID]) expect(out.some((b) => b.traitId === id)).toBe(false);
    expect(new Set(out.filter((b) => b.traitId === BASIC_SKILL_ID).map((b) => b.family))).toEqual(new Set(['family-b', 'family-c'])); // 덮은 자리(family-a)의 노멀은 안 나온다
  });
});

describe('생성 간격과 흡수 칸 (GDD 44-1 B안)', () => {
  it('총 간격 = 찬 칸 수 표 filledSpawnSeconds (0칸 = basicSpawnSeconds), 블록 가속은 총 간격을 나눈다 · 칸이 찰수록 빨라진다', () => {
    const at = (p: CombatParams) => spawnTableOf(p).seconds;
    const freed = 1 - (BP.freedRoleShare ?? 0);
    expect(at(paramsOf(build()))).toBeCloseTo(BP.basicSpawnSeconds * freed);
    for (let n = 1; n <= 3; n++) expect(at(paramsOf(build(...['t-fire-a', 't-earth-c', 't-thunder-b'].slice(0, n))))).toBeCloseTo(BP.filledSpawnSeconds[n - 1]! * freed);
    expect(at(paramsOf({ ...build('t-poison-c'), blockSpawnMultiplier: 2 }))).toBeCloseTo(at(paramsOf(build('t-poison-c'))) / 2);
    [BP.basicSpawnSeconds, ...BP.filledSpawnSeconds].reduce((a, b) => { expect(b).toBeLessThan(a); return b; });
  });

  it('흡수 칸이 늘수록 흡수 블록 비율이 오르고 기본 블록 비율이 줄어든다', () => {
    const ids = ['t-fire-a', 't-earth-c', 't-thunder-b'];
    const shares = [0, 1, 2, 3].map((n) => spawnRatesOf(paramsOf(build(...ids.slice(0, n)))).absorbedShare);
    expect(shares[0]).toBe(0);
    for (let n = 1; n <= 3; n++) expect(shares[n]!).toBeGreaterThan(shares[n - 1]!);
  });

  it('독 탄 1칸 몸에서 실제로 나온 블록 중 노멀이 약 2/3 (비어 있는 노멀 자리 2 + 끼운 블록 1)', () => {
    const out = spawned(long(5, build('t-poison-c')), 400);
    expect(Math.abs(out.filter((b) => isBasicBlockId(b.traitId)).length / out.length - 2 / 3)).toBeLessThanOrEqual(0.08);
  });
});

describe('막기·회복 = 블록 밖 버튼 (GDD 105장, C.174 — 옛 "새 몸에서도 막기·회복 블록이 나온다")', () => {
  it('블록 바에는 막기·회복 블록이 나오지 않는다', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const out = spawned(long(seed, build()), 200);
      expect(out.some((b) => b.traitId === BASIC_GUARD_ID || b.traitId === BASIC_HEAL_ID), `seed ${seed}`).toBe(false);
    }
  });

  it('버튼 세기 = basicRoleBlocks × 70% (C.136: 속성 막기·회복 특성은 삭제 — GDD 84장 7번)', () => {
    for (const role of ['guard', 'heal'] as const) expect(TRAITS.some((t) => t.kind === 'skill' && t.role === role)).toBe(false);
    const [, g, h] = basicSources(paramsOf(build()));
    expect(g!.role).toBe('guard');
    expect(g!.powerMultiplier).toBe(BP.basicGuardRatio);
    expect(h!.role).toBe('heal');
    expect(h!.powerMultiplier).toBe(BP.basicHealRatio);
  });

  it('막기 게이지가 다 차야 막기를 누를 수 있고, 누르면 막기 상태가 된다 (회복 버튼은 없다, C.177 GDD 105장 수정)', () => {
    const s = createCombat(1, { enemy: getEnemy('test-a'), params: build() });
    s.spawnTimer = 1e9;
    expect(step(s, { type: 'guard' })).toEqual([false]);
    s.guardGauge = 1;
    step(s, { type: 'guard' });
    expect(s.guard.ticks).toBeGreaterThan(0);
    expect(s.guardGauge).toBe(0);
  });
});

describe('성향 특성 보정 (GDD 44장 4번, 44-1)', () => {
  const withDisp = (d: CombatParams['dispositions'], ids: string[] = []) => paramsOf({ ...build(...ids), dispositions: d });
  const basicAtk = (p: CombatParams) => chance(p, (id) => id === BASIC_SKILL_ID);
  const guard = (p: CombatParams) => chance(p, (id) => id === BASIC_GUARD_ID);
  const heal = (p: CombatParams) => chance(p, (id) => id === BASIC_HEAL_ID);

  it('방어 → 막기 게이지가 빨리 찬다, 영력도 빨라지고 힘은 느려진다 (C.177 GDD 105장 수정 2: 성향 = 게이지 차는 속도)', () => {
    /** 2초 동안 찬 막기 게이지 */
    const filled = (d: CombatParams['dispositions']) => {
      const s = createCombat(1, { enemy: getEnemy('test-a'), params: { ...build(), dispositions: d, timeLimitSeconds: 1e9 } });
      s.player.hp = s.player.maxHp = 1e12;
      s.enemy.hp = s.enemy.maxHp = 1e12;
      for (let i = 0; i < 20; i++) step(s);
      return s.guardGauge;
    };
    const base = filled([]);
    expect(base).toBeGreaterThan(0);
    expect(filled(['def'])).toBeGreaterThan(base);
    expect(filled(['spr'])).toBeGreaterThan(base);
    expect(filled(['atk'])).toBeLessThan(base);
  });

  it('속도 → 흡수 특성 타이머가 빨라져 흡수 블록 비율이 오른다 (0칸이면 변화 없음)', () => {
    const p = withDisp(['aspd'], ['t-poison-c']);
    const k = BP.temperament.aspd!.absorbedSpawn!;
    expect(spawnRatesOf(p).absorbedShare).toBeCloseTo(k / (k + 2)); // 끼운 블록 1 + 흐린 노멀 2
    expect(spawnRatesOf(p).absorbedShare).toBeGreaterThan(spawnRatesOf(withDisp([], ['t-poison-c'])).absorbedShare);
    expect(spawnRatesOf(withDisp(['aspd'])).absorbedShare).toBe(0);
  });

  it('진화 상태의 성향이 전투 파라미터로 들어간다', () => {
    const p = build();
    applyEvolutionToParams(p, { ...newEvolution(), ability: 'def' }, FACTION);
    expect(p.dispositions).toEqual(['def']);
  });
});

describe('흡수 조건 "장착 기술 없음" 뜻 유지 (GDD 44장 6번)', () => {
  it('기본 블록 5종이 나와도 params.skills 는 장착 흡수 특성만이다', () => {
    expect(paramsOf(build()).skills).toEqual([]);
    expect(paramsOf(build('t-poison-c')).skills.map((x) => x.id)).toEqual(['t-poison-c']);
  });
});

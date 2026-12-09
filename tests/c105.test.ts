// C.105 물공 블록 보장 생성원 + 49-9 목표(흙 버티기·혈 속도) (GDD 49-11): 물공 블록은 기본 블록 몫(44-3)에서 빠져 자기 타이머(provisional.physBlocks.spawnSeconds) 하나로 나온다.
// 기본 타이머는 막기·회복만 내되 그 속도는 그대로. 수치는 BALANCE.provisional.physBlocks (provisional)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getForm } from '../src/data/evolution';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';
import {
  BASIC_GUARD_ID, BASIC_HEAL_ID, BASIC_SKILL_ID, applyInput, basicPowerOf, basicSpawnSecondsOf, basicTimerPoolOf, blockPoolOf, createCombat, drainCombatEvents, elapsedSeconds,
  physSpawnSecondsOf, playCombatHuman, spawnRatesOf, spawnTableOf, step, ticksOf, type Block, type CombatEvent, type CombatParams, type CombatState, type PhysBlock,
} from '../src/engine/combat';
import { abilityEffectsOf, formAbilitiesOf, physBlockOf, zeroStats } from '../src/engine/evolution';

const PB = BALANCE.provisional.physBlocks;
const normal = getEnemy('test-a');
let uid = 9000;
const blk = (traitId: string, family: string | null = 'family-a'): Block => ({ uid: uid++, kind: 'skill', traitId, family });
const STILL: Partial<CombatParams> = { critChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, startBlocks: 0 }; // C.603: 전투 시작 블록 0 — 빈 바에 놓은 블록을 0칸에서 쓴다(옛 동작)
const physOf = (id: string): PhysBlock | null => physBlockOf(formAbilitiesOf(getForm(id), zeroStats(), 'atk'));
const fxOf = (id: string) => abilityEffectsOf(formAbilitiesOf(getForm(id), zeroStats(), 'atk')).effects;
/** 흡수 6칸 몸 (5단계에 갓 닿은 몸과 같은 칸 수) */
const build6 = (): Partial<CombatParams> => {
  const b = newBuild();
  for (const id of ['t-fire-a', 't-water-a', 't-earth-a', 't-fire-b', 't-water-b', 't-fire-c']) gainTrait(b, id); // C.184: 노멀 skill 특성은 기본 블록(GDD 111장 1)
  return buildCombatParams(b, 'hollow');
};
// C.757: 물공 기술은 진화체 고유 블록(formBlock) 하나에만 — 이 파일의 효과 검사는 기본 공격 블록(계열 무관)을 고유 블록으로 둔다
const mk = (extra: Partial<CombatParams>, seed = 1, enemy = normal) => createCombat(seed, { enemy, params: { ...STILL, ...(extra.physBlock && extra.formBlock === undefined ? { formBlock: { element: null, family: null } } : {}), ...extra } });
const run = (s: CombatState, seconds: number): CombatEvent[] => {
  const evs: CombatEvent[] = [];
  for (let i = 0; i < ticksOf(s.params, seconds) && s.status === 'playing'; i++) {
    step(s);
    evs.push(...drainCombatEvents(s));
  }
  return evs;
};
/** seconds 동안 생긴 블록 (쓰지 않으니 바가 차면 비우고 센다, 시간 제한·체력 무시) */
function spawnedIn(s: CombatState, seconds: number): { traitId: string | null; family: string | null }[] {
  const out: { traitId: string | null; family: string | null }[] = [];
  s.player.hp = s.player.maxHp = 1e12;
  s.enemy.hp = s.enemy.maxHp = 1e12;
  s.params.voidChance = s.params.voidChanceBonus = 0;
  for (let i = 0; i < ticksOf(s.params, seconds) && s.status === 'playing'; i++) {
    step(s);
    for (const b of s.tray) if (b.kind === 'skill') out.push({ traitId: b.traitId, family: b.family ?? null });
    s.tray = [];
  }
  return out;
}
const nextBasic = (s: CombatState) => {
  for (let i = 0; i < 100 && s.status === 'playing'; i++) {
    step(s);
    if (drainCombatEvents(s).some((e) => e.kind === 'player-attack')) return;
  }
};

describe('C.105 물공 블록 생성원 타이머 (GDD 49-11)', () => {
  const earthBody = () => mk({ ...build6(), timeLimitSeconds: 1e9, physBlock: physOf('t4:earth:physical')! }, 3);
  const plainBody = () => mk({ ...build6(), timeLimitSeconds: 1e9 }, 3);

  // C.757 (GDD 8-7 v6.487 진화체 고유 블록 — 사용자 2026-12-09, 마스터AW 결정): 물공 블록 자기 타이머·물공 몫 폐지 — 바뀐 블록은 원래 블록의 출현표 몫 그대로.
  // 옛 검사(물공 몫 1개·기본 타이머 빈 풀·물공 개수 ≈ 시간 ÷ spawnSeconds)는 이 규칙으로 바꿨다
  it('물공 몸도 출현표·기본 타이머는 보통 몸과 같다 (물공 몫·물공 타이머 없음)', () => {
    const a = earthBody();
    const b = plainBody();
    expect(spawnTableOf(a.params).entries.filter((e) => e.phys)).toHaveLength(0);
    expect(physSpawnSecondsOf(a.params)).toBeNull();
    expect(spawnRatesOf(a.params).phys).toBe(0);
    expect(basicTimerPoolOf(a.params)).toEqual(blockPoolOf(a.params));
    expect(spawnTableOf(a.params).entries.map((e) => e.chance)).toEqual(spawnTableOf(b.params).entries.map((e) => e.chance));
  });

  it('막기·회복은 버튼(C.174) — 물공 몸도 블록으로는 안 나오고, 기본 공격 3계열·흡수 블록이 평소대로 나온다', () => {
    const out = spawnedIn(earthBody(), 600);
    expect(out.filter((x) => x.traitId === BASIC_GUARD_ID || x.traitId === BASIC_HEAL_ID)).toHaveLength(0);
    expect(new Set(out.filter((x) => x.traitId === BASIC_SKILL_ID).map((x) => x.family))).toEqual(new Set(['family-a', 'family-b', 'family-c']));
    expect(out.some((x) => x.traitId && !x.traitId.startsWith('basic-'))).toBe(true);
  });

  it('보통 몸은 옛 규칙 그대로: 기본 타이머에서 공격 3계열·막기·회복이 다 나온다', () => {
    const out = spawnedIn(plainBody(), 300);
    expect(out.some((x) => x.traitId === BASIC_SKILL_ID)).toBe(true);
    expect(new Set(out.filter((x) => x.traitId === BASIC_SKILL_ID).map((x) => x.family))).toEqual(new Set(['family-a', 'family-b', 'family-c']));
  });
});

describe('C.105 흙 버티기 · 혈 속도 (GDD 49-9)', () => {
  it('받은 피해 집계: damageTaken = 바위 자세 감소 뒤의 양 (보호막 전)', () => {
    const a = mk({ playerElements: ['earth'], physBlock: physOf('t4:earth:physical')!, abilityEffects: fxOf('t4:earth:physical') });
    a.tray.push(blk(BASIC_SKILL_ID));
    applyInput(a, { type: 'use', cell: 0 });
    drainCombatEvents(a);
    const before = a.player.hp;
    const raw = run(a, 3).filter((e): e is Extract<CombatEvent, { kind: 'enemy-attack' }> => e.kind === 'enemy-attack').reduce((s, e) => s + e.damage, 0);
    expect(raw).toBeGreaterThan(0);
    expect(a.damageTaken).toBeCloseTo(raw * (1 - PB.stoneStance.takenReduction), 5);
    expect(a.damageTaken).toBeCloseTo(before - a.player.hp, 5);
  });

  it('흙: 바위 자세가 켜진 동안 받는 피해가 같은 몸(물공 없음)보다 확실히 적다 (−55%)', () => {
    const on = mk({ playerElements: ['earth'], physBlock: physOf('t4:earth:physical')!, abilityEffects: fxOf('t4:earth:physical'), playerAttackSeconds: 1e6 }, 7);
    const off = mk({ playerElements: ['earth'], playerAttackSeconds: 1e6 }, 7);
    on.tray.push(blk(BASIC_SKILL_ID));
    applyInput(on, { type: 'use', cell: 0 });
    run(on, PB.stoneStance.seconds - 0.5);
    run(off, PB.stoneStance.seconds - 0.5);
    expect(PB.stoneStance.takenReduction).toBeGreaterThanOrEqual(0.5);
    expect(on.damageTaken!).toBeLessThan(off.damageTaken! * 0.6);
  });

  // C.757 (마스터AW 결정 B·D): 측정 몸 = 대응 블록(혈 블록)을 낀 몸 — 혈 블록을 쓸 때 피 튀기기, 평타형 대가는 대응 블록을 가졌을 때만
  it('혈: 혈 블록(고유 블록)을 쓰면 피 튀기기 — 평타 n회 + · 혈 블록을 낀 물공 몸이 물공 없는 같은 몸보다 빨리 잡는다', () => {
    const FB = { formBlock: { element: 'blood', family: 'family-a' } };
    const withBlood = (): Partial<CombatParams> => {
      const b = newBuild();
      for (const id of ['t-blood', 't-fire-a', 't-water-a', 't-earth-a', 't-fire-b', 't-water-b']) gainTrait(b, id);
      return buildCombatParams(b, 'hollow');
    };
    const a = mk({ ...withBlood(), ...FB, playerElements: ['blood'], physBlock: physOf('t4:blood:physical')!, abilityEffects: fxOf('t4:blood:physical') }, 11);
    a.enemy.hp = a.enemy.maxHp = 1e12; // n회 동안 안 죽게
    const c = mk({ ...withBlood(), ...FB, playerElements: ['blood'], physBlock: physOf('t4:blood:physical')!, abilityEffects: fxOf('t4:blood:physical') }, 11);
    c.tray.push(blk(BASIC_SKILL_ID));
    applyInput(c, { type: 'use', cell: 0 });
    expect(basicPowerOf(c)).toBeCloseTo(1); // 기본 공격 블록은 고유 블록이 아니다 — 피 튀기기 없음
    a.tray.push(blk('t-blood', null));
    applyInput(a, { type: 'use', cell: 0 });
    expect(basicPowerOf(a)).toBeCloseTo(1 + PB.knockback.bonus);
    for (let i = 0; i < PB.knockback.hits; i++) nextBasic(a);
    expect(basicPowerOf(a)).toBeCloseTo(1);
    expect(PB.knockback.hits).toBeGreaterThanOrEqual(20);
    // 사람형 봇: 혈 블록을 낀 물공 혈이 같은 몸(물공 없음)보다 빠르다 — 옛 전투 길이·시드 6판 평균
    let onSum = 0;
    let offSum = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const onEnd = playCombatHuman(mk({ ...withBlood(), ...FB, playerElements: ['blood'], physBlock: physOf('t4:blood:physical')!, abilityEffects: fxOf('t4:blood:physical'), hpScale: 1, playerHpScale: 1, motion: undefined }, seed));
      const offEnd = playCombatHuman(mk({ ...withBlood(), playerElements: ['blood'], hpScale: 1, playerHpScale: 1, motion: undefined }, seed));
      expect(onEnd.status).toBe('won');
      expect(offEnd.status).toBe('won');
      onSum += elapsedSeconds(onEnd);
      offSum += elapsedSeconds(offEnd);
    }
    expect(onSum).toBeLessThan(offSum);
  });

  it('수치는 49-2 3판 표에서 출발해 49-9 목표로 조정한 값 (provisional)', () => {
    expect(PB.spawnSeconds).toBe(3.5); // C.118: 6 ÷ 1.7 (전투 절반, 모든 블록 타이머 같은 비율)
    expect(PB.spawnSecondsByElement).toEqual({ blood: 1.8 }); // C.118: 3 ÷ 1.7
    expect(PB.stoneStance).toEqual({ seconds: 12, takenReduction: 0.55, perHit: 0.1, max: 0.5 });
    expect(PB.hardFist).toEqual({ hits: 3, bonus: 0.4 });
    expect(PB.knockback).toEqual({ hits: 40, bonus: 1.95, seconds: 0.5 }); // C.757 (마스터AW B ±30%): 1.5 → 1.95
    expect(PB.flash).toEqual({ hits: 5, each: 0.78 }); // C.757: hits 4 → 5 · each 0.6 → 0.78
    expect(PB.current).toEqual({ per: 0.03, max: 0.3 });
  });
});

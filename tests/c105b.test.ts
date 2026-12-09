// C.105b 물공 생성원 간격을 속성별로 (GDD 49-11, 마스터J 지시): physBlocks.spawnSecondsByElement 에 있는 속성은 그 값, 없으면 spawnSeconds. 혈만 짧게(49-9 "혈은 속도"). 첫 블록 시점도 그 간격을 따른다
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { PHYS_ELEMENT_IDS } from '../src/data/evolution';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';
import { BASIC_SKILL_ID, blockSpeedFactorOf, createCombat, physSpawnSecondsOf, spawnSecondsNow, spawnTableOf, step, ticksOf, type CombatParams } from '../src/engine/combat';
import { applyEvolutionToParams, newEvolution, physSpawnSecondsFor } from '../src/engine/evolution';

const PB = BALANCE.provisional.physBlocks;
const build6 = (): Partial<CombatParams> => {
  const b = newBuild();
  for (const id of ['t-normal-a', 't-water-a', 't-earth-a', 't-normal-b', 't-water-b', 't-normal-c']) gainTrait(b, id);
  return buildCombatParams(b, 'hollow');
};
const bodyOf = (formId: string): CombatParams => {
  const p = build6();
  applyEvolutionToParams(p, { ...newEvolution(), tierIndex: 4, formId }, 'hollow');
  return createCombat(5, { enemy: getEnemy('test-a'), params: { ...p, timeLimitSeconds: 1e9 } }).params;
};

describe('C.105b 속성별 물공 생성원 간격', () => {
  it('혈만 짧고 나머지 5속성은 공통 spawnSeconds (데이터에서 읽는다, 속성 분기 없음)', () => {
    expect(PB.spawnSecondsByElement).toEqual({ blood: 1.8 }); // C.118: 3 ÷ 1.7 (모든 블록 타이머 같은 비율)
    expect(physSpawnSecondsFor('blood')).toBe(1.8);
    for (const el of PHYS_ELEMENT_IDS.filter((e) => e !== 'blood')) expect(physSpawnSecondsFor(el)).toBe(PB.spawnSeconds);
    expect(physSpawnSecondsFor(null)).toBe(PB.spawnSeconds);
    expect(PB.spawnSecondsByElement.blood!).toBeLessThan(PB.spawnSeconds);
  });

  // C.756 (GDD 8-7 v6.486 진화체 고유 블록): 물공 블록 자기 타이머 폐지 — 간격 값(physBlockSpawnSeconds)은 남아도 출현표에 쓰이지 않는다(물공 몫 없음)
  it('간격 값은 채워지지만 물공 타이머는 없다 (physSpawnSecondsOf = null · 출현표 물공 몫 0)', () => {
    expect(bodyOf('t4:blood:physical').physBlockSpawnSeconds).toBe(1.8);
    expect(physSpawnSecondsOf(bodyOf('t4:blood:physical'))).toBeNull();
    expect(spawnTableOf(bodyOf('t4:earth:physical')).entries.some((e) => e.phys)).toBe(false);
    expect(BASIC_SKILL_ID).toBe('basic-skill');
  });
});

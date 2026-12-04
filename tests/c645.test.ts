// C.645: 레스렉시온/만해 해방 ×배율이 params.playerStats(원본)를 제자리에서 바꾸던 버그 — 전투 안 능력치는 복사본, 해방이 끝나면 배율이 정확히 사라진다
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import {
  applyInput, attackSecondsNow, baseSpawnSecondsOf, createCombat, LIBERATION_GAUGE_MAX, liberationActive, playCombatBot, speedFactorOf, step, ticksOf, type CombatParams, type CombatState,
} from '../src/engine/combat';
import { buildCombatParams, newBuild } from '../src/engine/absorb';
import { applyEvolutionToParams, newEvolution } from '../src/engine/evolution';

const LB = BALANCE.provisional.liberation;
const enemy = getEnemy('test-a');

/** 아란칼화(레스렉시온/만해 = liberationUnique)한 몸의 전투 파라미터 — 종족은 설정 파일에서 */
const uniqueParams = (faction: string): Partial<CombatParams> => {
  const p = buildCombatParams(newBuild(), faction);
  const e = newEvolution(1);
  e.tierIndex = 3;
  e.ascended = true;
  applyEvolutionToParams(p, e, faction, 0, false);
  p.playerStats = { hp: 97, atk: 97, int: 97, def: 97, spr: 97, aspd: 97, bspd: 97 };
  return p;
};

const quiet = (s: CombatState) => {
  s.spawnTimer = 1e9;
  s.params.voidChance = s.params.voidChanceBonus = 0;
  s.enemy.attackTimer = 1e9;
  s.enemy.actionTimer = 1e9;
  s.enemy.hp = s.enemy.maxHp = 1e12;
  return s;
};

describe('C.645 해방 배율은 전투 복사본에만', () => {
  for (const faction of ['hollow', 'shinigami']) {
    it(`${faction}: 같은 params 로 여러 판 돌려도 playerStats 불변`, () => {
      const params = uniqueParams(faction);
      expect(params.liberationUnique).toBe(true);
      expect(params.liberationStatMultiplier).toBeGreaterThan(1);
      const before = { ...params.playerStats! };
      let uses = 0;
      for (let seed = 1; seed <= 5; seed++) {
        const s = createCombat(seed, { enemy, params });
        expect(s.player.stats).not.toBe(params.playerStats);
        s.liberation.gauge = LIBERATION_GAUGE_MAX;
        applyInput(s, { type: 'liberate' });
        uses += s.liberation.uses;
        playCombatBot(s);
        expect(params.playerStats).toEqual(before);
      }
      expect(uses).toBeGreaterThan(0);
    });

    it(`${faction}: 해방이 끝난 뒤 공격 간격·블록 간격 = 해방 전`, () => {
      const params = uniqueParams(faction);
      const s = quiet(createCombat(1, { enemy, params }));
      const atk0 = attackSecondsNow(s);
      const spawn0 = baseSpawnSecondsOf(s.params);
      const stats0 = { ...s.player.stats };
      s.liberation.gauge = LIBERATION_GAUGE_MAX;
      expect(applyInput(s, { type: 'liberate' })).toBe(true);
      expect(liberationActive(s)).toBe(true);
      expect(s.player.stats.atk).toBeCloseTo(stats0.atk * LB.uniqueStatMultiplier, 6);
      // 해방 중엔 빠르다: 공격 속도 ×liberationAttackSpeed + 공속 능력치 ×배율(전투 복사본)
      const curve = (stats: { aspd: number }) => s.params.playerAttackSeconds! * speedFactorOf(s.params.playerRefStat!, stats.aspd);
      expect(attackSecondsNow(s)).toBeLessThan(atk0);
      expect(curve(s.player.stats)).toBeLessThan(curve(stats0));
      // 원본은 해방 중에도 그대로 → 블록 간격 기준값도 그대로 (해방 생성 배율은 spawnIntervalOf 에서 따로)
      expect(baseSpawnSecondsOf(s.params)).toBe(spawn0);
      for (let i = 0; i < ticksOf(s.params, 120) && liberationActive(s) && s.status === 'playing'; i++) step(s);
      expect(liberationActive(s)).toBe(false);
      expect(s.player.stats).toEqual(stats0);
      expect(attackSecondsNow(s)).toBe(atk0);
      expect(baseSpawnSecondsOf(s.params)).toBe(spawn0);
    });
  }
});

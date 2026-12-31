// 아란칼화 / 만해 구상화 도전 한 번 (GDD 8-5, C.1008): 이어 깨기 봇이 4단계에 처음 닿은 몸(해방 전)으로 체력·게이지를 이어 가며 싸운다. 소모품·펫 없음
import { applyDifficultyToParams } from '../../src/engine/difficulty';
import { BALANCE } from '../../src/config/balance';
import { carryTrial, applyTrialCarry, newTrial, trialEnemy } from '../../src/engine/ascensionTrial';
import { createCombat, elapsedSeconds, playCombatHuman } from '../../src/engine/combat';
import type { SaveData } from '../../src/game';
import { applyGearToParams } from '../../src/engine/gear';
import { bodyParamsOf } from '../../src/home';
import { loadoutCarry } from '../../src/weapon';
import type { PlayerFile } from './storyBodies';

export interface TrialRun { win: boolean; /** 전투별 (진짜는 마지막) */ secs: number[]; /** 진 전투 순번 (0부터), 이겼으면 -1 */ lostAt: number; /** 전투를 마칠 때마다의 체력 비율 */ hp: number[] }

/** 4단계에 처음 닿은 몸 — 아직 해방 전 */
export function trialBody(f: PlayerFile): SaveData {
  const s = structuredClone((f.entries.find((e) => e.save.evolution.tierIndex >= BALANCE.provisional.liberation.minTierIndex) ?? { save: f.final }).save);
  delete s.evolution.ascended;
  return s;
}

/** 가짜 fakes 마리를 이긴 뒤 진짜 */
export function playTrial(s: SaveData, seed: number, fakes: number): TrialRun {
  const t = newTrial(seed, s.nest.risk, 0);
  const out: TrialRun = { win: false, secs: [], lostAt: -1, hp: [] };
  for (let i = 0; i <= fakes; i++) {
    const real = i === fakes;
    const params = structuredClone(bodyParamsOf(s));
    applyDifficultyToParams(params, BALANCE.provisional.ascension.difficulty);
    applyGearToParams(params, loadoutCarry(s), true); // 화면(runAscensionTrial)과 같은 순서 — 강적 피해도
    applyTrialCarry(params, t);
    const c = playCombatHuman(createCombat((seed + i * 7919) >>> 0, { enemy: trialEnemy(real, 'x'), params }));
    out.secs.push(elapsedSeconds(c));
    if (c.status !== 'won') return { ...out, lostAt: i };
    carryTrial(t, c, !real);
    out.hp.push(t.hp);
  }
  return { ...out, win: true };
}

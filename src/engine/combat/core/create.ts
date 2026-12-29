// 전투 만들기 createCombat

import { newDetachState } from '../detachFx';
import { hasSpecialActions } from '../../../data/enemies';
import { createRng } from '../../rng';
import { newPrdCounters } from '../prd';
import { newUniqueState, uniqueStart } from '../legendUnique';
import { newT4State, t4Start } from '../trait4';
import { evoStart, newEvoState, evoMaxHpMultOf } from '../evoUnique';
import type { CombatParams } from './paramTypes';
import type { CombatSetup, CombatState } from './stateTypes';
import { CRIT_SEED_SALT, LB, LIBERATION_GAUGE_MAX, ticksOf } from './base';
import { defaultCombatParams } from './params';
import { withNormalHeavy } from './status';
import { enemyAttackSecondsOf, enemyStatsOf, playerAttackSecondsOf, playerStatsOf } from './stats';
import { spawnTableOf } from './pool';
import { newKitState } from './gauge';
import { grantExtraBlocks, grantStartBlocks, grantUniqueBlocks, syncPrismBlocks } from './spawns';
import { gimmickEverySeconds } from './enemy';

export function createCombat(seed: number, setup: CombatSetup): CombatState {
  const params: CombatParams = { ...defaultCombatParams(), ...setup.params, ...(setup.boss ? { timeLimitSeconds: setup.boss.timeLimitSeconds } : {}) };
  setup = { ...setup, enemy: withNormalHeavy(setup.enemy, params.normalHeavy) };
  const t = (sec: number) => ticksOf(params, sec);
  // 적 체력 = 플레이어 기본 공격 N회 분량 (CLAUDE.md 규칙 3). 육성으로 공격력이 오르면 같이 오른다
  const maxHp = setup.enemy.hpInAttacks * params.hpAttackScale * params.playerAttackDamage * params.growthMultiplier * params.hpScale * (params.hpClassScale?.[setup.boss ? 'boss' : setup.enemy.class] ?? 1); // 등급별 배율 (GDD 7-15, 시작 블록 보정)
  // 전투 안 능력치는 복사본 (C.645): 해방 ×배율이 params.playerStats(원본 — 같은 params 로 여러 판 도는 봇 측정·속도 간격 계산이 읽음)를 바꾸지 않게
  const pStats = { ...playerStatsOf(params) };
  // 내 체력 = 기본 체력 × (체력 ÷ 세계 기준 능력치) (GDD 20-3·32-1: 기준은 1단계 값으로 고정 — 진화하면 최대 체력이 실제로 커진다)
  const playerHp = params.playerMaxHp * (pStats.hp / params.playerRefStat) * params.playerHpScale * evoMaxHpMultOf(params); // 진화체 최대 체력 배율 (C.643 아라포)
  const evo = newEvoState(params);
  const t4 = newT4State(params, seed);
  const detach = newDetachState(params);
  const ufx = newUniqueState(params, seed);
  const state: CombatState = {
    seed,
    params,
    rng: createRng(seed),
    critRng: createRng((seed ^ CRIT_SEED_SALT) >>> 0),
    crits: 0,
    enemyCrits: 0,
    prd: newPrdCounters(),
    tick: 0,
    status: 'playing',
    lossReason: null,
    enemy: {
      def: setup.enemy,
      hp: maxHp,
      maxHp,
      attackTimer: params.enemyFirstStrike ? 1 : t(enemyAttackSecondsOf(params, setup.enemy.pattern)),
      actionTimer: hasSpecialActions(setup.enemy.pattern) ? t(setup.enemy.pattern.everySeconds) : 0,
      actionIndex: 0,
      cast: null,
      stance: null,
      stats: enemyStatsOf(params, setup.enemy),
      dot: null,
    },
    player: {
      hp: playerHp * Math.min(1, Math.max(0.01, params.playerStartHpFraction)), maxHp: playerHp, attackTimer: t(playerAttackSecondsOf(params)), stats: pStats, dot: null,
      ...(params.startShieldFraction > 0 ? { shield: playerHp * params.startShieldFraction } : {}),
    },
    tray: [],
    nextUid: 1,
    // 생성 타이머 하나 (GDD 84장 6번): 첫 블록은 간격의 절반 뒤
    spawnTimer: Math.max(1, Math.round(t(spawnTableOf(params).seconds) / 2)),
    shuffleTimer: params.trayShuffleSeconds > 0 ? t(params.trayShuffleSeconds) : 0,
    sealTicks: 0,
    guard: { ticks: 0, reflect: 0 },
    guardGauge: 0,
    itemUsed: false,
    hasteTicks: 0,
    gearCooldown: params.activeGear ? t(params.gearCooldownSeconds * params.gearStartCooldown) : 0,
    gearShieldTicks: 0,
    skillsUsed: [],
    blocksByTrait: {},
    blocksByChain: [0, 0, 0],
    chainsByFamily: {},
    chain3Count: 0,
    weakChain3Count: 0,
    guardSuccesses: 0,
    voidUsed: 0,
    riskGained: 0,
    finisher: null,
    liberation: { gauge: params.liberationEnabled && !setup.script ? Math.min(LIBERATION_GAUGE_MAX, Math.max(0, params.liberationStartGauge)) : 0, usedAtTick: null, uses: 0, chains: 0, ticksLeft: 0, spawnAcc: 0, nextSlot: 0, base: null, risk: 0 },
    ...(setup.boss ? { boss: { setup: { ...setup.boss, phases: setup.boss.phases.map((x) => ({ ...x })) }, phase: 1, attackMult: 1, gimmickTimer: t(gimmickEverySeconds(setup.boss)), seals: 0, ...(setup.boss.gimmick === 'summon' ? { minion: null, summons: 0, minionKills: 0 } : {}) } } : {}),
    inputs: [],
    events: [],
    ...(setup.script ? { script: { ...setup.script, allow: [...setup.script.allow] } } : {}),
    ...(params.kit ? { kit: newKitState(params) } : {}),
    ...(evo ? { evo } : {}),
    ...(t4 ? { t4 } : {}),
    ...(detach ? { detach } : {}),
    ...(ufx ? { ufx } : {}),
  };
  // 진화체 고유 능력 (GDD 8-7 1차, C.499): 고정 특수 블록(바 맨 앞)·전투 시작 규칙
  if (evo) { evoStart(state); syncPrismBlocks(state); }
  grantStartBlocks(state); // 전투 시작 블록 3개 (GDD 7절 v6.295, C.603)
  if (t4) t4Start(state, (n) => grantExtraBlocks(state, n), playerAttackSecondsOf(params));
  if (ufx) uniqueStart(state, (n) => grantUniqueBlocks(state, n));
  return state;
}

/** 전투 시작 해방 게이지 (C.391 GDD 239장 4: 고정값 liberation.startGauge — 옛 안정 수치 비례를 기본 시작값으로 묶음) */
export function liberationStartGaugeOf(): number {
  return LB.startGauge;
}

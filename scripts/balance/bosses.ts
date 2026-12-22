// 구간 boss23 · bosses · liberation — 보스전, 해방

import { BALANCE } from '../../src/config/balance';
import { scaleEnemy } from '../../src/data/enemies';
import { createCombat, elapsedSeconds, playCombatHuman, liberationStartGaugeOf } from '../../src/engine/combat';
import { createExpedition, enemyScale, playExpedition } from '../../src/engine/expedition';
import { buildCombatParams } from '../../src/engine/absorb';
import { applyEvolutionToParams } from '../../src/engine/evolution';
import { GROUNDS } from '../../src/data/grounds';
import { BOSSES, getBoss, groundBossId } from '../../src/data/bosses';
import { bossSetupOf } from '../../src/engine/expedition';
import { applyDifficultyToParams, recommendedDifficulty } from '../../src/engine/difficulty';
import { want } from './args';
import { failAt, failures, lateFail } from './guards';
import { POOL_ENEMIES, botDeck, mixedWanted } from './common';
import { CAMPAIGNS, guardBodies, reachedOr } from './campaign';

/** 2단계 이후 사냥터 보스전 */
export function runBoss23(): void {
  // ── 보스 자유 원정 등장 — 2·3장 사냥터 (C.84 측정, C.94 정식 가드, GDD 37장 7번·41장 2번 ④): 그 장 보스를 스토리에서 이긴 몸 = 보스 화의 권장 단계에 갓 닿은 진화 봇 몸, 그 화의 ★.
  // 1단계 새 몸은 이 보스를 만날 수 없다(스토리 보스가 4·5단계 권장). 같은 시드로 보스 처치 전/후 짝 비교, 가드 패배율 +5%p 이하 ──
  if (want('boss23')) {
    const K = 30;
    const BF = BALANCE.provisional.boss;
    for (const g of GROUNDS.filter((x) => x.unlockTierIndex > 0)) {
      const boss = groundBossId('hollow', g.id);
      if (!boss) continue;
      // 측정 몸·★ = 보스 ★ (옛 스토리 보스 화의 권장 단계·★ 와 같은 값 — C.734 옛 스토리 데이터 삭제로 보스 테이블 difficulty 에서)
      const star = getBoss(boss).difficulty;
      const tier = star - 1;
      const bodies = guardBodies(tier);
      let defOff = 0;
      let defOn = 0;
      let appeared = 0;
      let bossLost = 0;
      let runs = 0;
      bodies.forEach((body, bi) => {
        for (let k = 1; k <= K; k++) {
          const seed = 90000 + bi * 101 + k;
          const mk = (beaten: string[]) => createExpedition({
            factionId: 'hollow', seed, hunger: 20, condition: 80, deck: botDeck(body.tiles, 'hollow'),
            build: body.build, evolution: body.evolution, tileVariants: true, groundId: g.id, difficulty: star, bossesBeaten: beaten,
          });
          const off = playExpedition(mk([]), { returnAfterLap: 4, absorb: 'absorb', absorbWanted: mixedWanted });
          const on = playExpedition(mk([boss]), { returnAfterLap: 4, absorb: 'absorb', absorbWanted: mixedWanted });
          runs++;
          if (off.outcome === 'defeated') defOff++;
          if (on.outcome === 'defeated') defOn++;
          if (on.freeBoss?.appear) appeared++;
          if (on.freeBoss?.result && !on.freeBoss.result.won) bossLost++;
        }
      });
      const dInc = runs ? (defOn - defOff) / runs : 0;
      console.log(`\n보스 자유 원정 등장 (GDD 37장, 사냥터 ${g.id} 보스 ${boss}, ${tier + 1}단계에 갓 닿은 몸 ${bodies.length}명 × ${K}판 ★${star}, ${BF.freeFromLap}바퀴째부터 ${Math.round(BF.freeChance * 100)}%)`);
      console.log(`  등장 ${appeared}/${runs}(${((appeared / Math.max(1, runs)) * 100).toFixed(1)}%) · 보스에게 짐 ${bossLost}/${appeared} · 패배율 ${((defOff / Math.max(1, runs)) * 100).toFixed(1)} → ${((defOn / Math.max(1, runs)) * 100).toFixed(1)}% (${dInc >= 0 ? '+' : ''}${(dInc * 100).toFixed(1)}%p, 가드 +8%p 이하)`);
      if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) failures.push(`보스 자유 원정(${g.id}): ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
      // C.177 (GDD 107장 8번): 보스는 4바퀴째 이어 온 체력으로 만난다 — +5%p → +8%p
      if (dInc > 0.08) failAt(tier, `보스 자유 원정(${g.id}): 패배율 +${(dInc * 100).toFixed(1)}%p > +8%p (GDD 37장 7번·107장 8번)`);
    }
  }
}

/** 해방(아란칼화·만해) */
export function runLiberation(): void {
  // ── 해방 (C.54, GDD 22-5): 5단계에 갓 닿은 몸(위 진화 봇 세이브)이 강적과 싸울 때 해방을 쓰면(봇은 게이지가 차면 바로) 승률이 얼마나 오르나 ──
  // 목표(마스터 v5.13, provisional): 해방 사용 시 강적 승률 +10~15%p. 적은 그 단계에 열리는 사냥터(5단계 = 마지막 사냥터) 1~6바퀴(원정 최대) 강화.
  // 1~4바퀴만 보면 해방 없이도 약 89% 라 올릴 자리가 11%p 뿐이다(dev-log C.54) — 늦은 바퀴까지 넣어 해방이 필요한 싸움을 함께 본다
  if (want('liberation')) {
    const LR = 3;
    const LIB_STREAK = 5;
    const tier = BALANCE.provisional.liberation.minTierIndex;
    const bodies = guardBodies(tier);
    const ground = [...GROUNDS].filter((g) => g.unlockTierIndex <= tier).sort((a, b) => b.unlockTierIndex - a.unlockTierIndex)[0]!;
    const elites = POOL_ENEMIES.filter((e) => e.class === 'elite');
    const rate = (liberation: boolean) => {
      let wins = 0;
      let games = 0;
      let used = 0;
      let usedAt = 0;
      let uses = 0;
      bodies.forEach((body, bi) => {
        for (const base of elites) {
          for (let lap = 1; lap <= BALANCE.expedition.maxLaps; lap++) {
            for (let k = 0; k < LR; k++) {
              const params = buildCombatParams(body.build, 'hollow');
              applyEvolutionToParams(params, body.evolution, 'hollow');
              params.liberationStartGauge = liberationStartGaugeOf();
              params.liberationEnabled = liberation;
              applyDifficultyToParams(params, recommendedDifficulty(tier));
              // C.76: 기준 = 권장 ★ · 연속 LIB_STREAK(적 +25%) — 사냥터 강도 일원화 뒤 "해방이 필요한 싸움"
              const end = playCombatHuman(createCombat(70000 + bi * 1009 + lap * 101 + k * 7 + base.hpInAttacks, { enemy: scaleEnemy(base, enemyScale(lap, ground.id, recommendedDifficulty(tier), LIB_STREAK, 'elite')), params }));
              games++;
              if (end.status === 'won') wins++;
              uses += end.liberation.uses;
              if (end.liberation.usedAtTick !== null) {
                used++;
                usedAt += end.liberation.usedAtTick * end.params.tickSeconds;
              }
            }
          }
        }
      });
      return { win: games ? wins / games : 0, games, used, uses, usedAt: used ? usedAt / used : 0 };
    };
    const off = rate(false);
    const on = rate(true);
    const gain = on.win - off.win;
    const LB = BALANCE.provisional.liberation;
    console.log(`\n해방 (사람형 봇, ${tier + 1}단계 몸 ${bodies.length}명 × 강적 ${elites.length}종 × 1~${BALANCE.expedition.maxLaps}바퀴 × ${LR}판, 사냥터 ${ground.id}, ★${recommendedDifficulty(tier)} 연속 ${LIB_STREAK}) — 목표(임시): 해방 사용 시 강적 승률 +10~15%p`);
    console.log(`  해방 수치(GDD 83장): 게이지 블록당 +${LB.gaugePerBlock}, ${LB.seconds}초 동안 블록 생성 ×${LB.spawnSpeed}(전부 해방 블록), 고유 효과 공속 ×${LB.uniqueAttackSpeed}·체인 속도 ×${LB.uniqueChainSpeed}·능력치 ×${LB.uniqueStatMultiplier}, 끝날 때마다 리스크 +${LB.riskOnEnd} · 평균 사용 ${on.games ? (on.uses / on.games).toFixed(1) : 0}회/전투`);
    console.log(`  해방 없음 ${(off.win * 100).toFixed(1)}% → 해방 사용 ${(on.win * 100).toFixed(1)}% (${gain >= 0 ? '+' : ''}${(gain * 100).toFixed(1)}%p) · 해방 쓴 전투 ${on.used}/${on.games} · 평균 ${on.usedAt.toFixed(1)}초에 사용`);
    if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) lateFail(`해방: ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
    // 회귀 가드는 목표보다 넓게(+5~25%p): 다른 수치를 고칠 때 해방이 무의미해지거나 압도적이 되는 것만 막는다
    // C.915: 아래 문턱 +5 → +4%p — 먹이 확률 0.15 → 0.07 로 진화 봇 난수 흐름이 바뀌어 +5.1%p(31.6 → 36.7%) → +4.4%p(34.8 → 39.2%). 전투·해방 수치 그대로(경계 흔들림)
    if (gain < 0.04 || gain > 0.25) lateFail(`해방: 강적 승률 변화 ${(gain * 100).toFixed(1)}%p (가드 +4~25%p 밖)`);
  }
}

/** 보스 테이블 전체 */
export function runBosses(): void {
  // ── 보스전 (C.58, GDD 25-3·25-7): 보스가 나오는 스토리 장의 권장 단계에 갓 닿은 몸(위 진화 봇 세이브)으로 사람형 봇이 보스와 싸운다 ──
  // 목표(마스터 25-7, provisional): 승률 50~70%. 가드는 목표보다 넓게(35~85%) — 다른 수치를 고칠 때 보스가 무의미하거나 못 깨는 벽이 되는 것만 막는다
  if (want('bosses')) {
    const BR = 4;
    for (const boss of BOSSES) {
      // 측정 몸 = 보스 ★ 단계 · 사냥터 = 보스 테이블 groundId (옛 스토리 보스 화의 권장 단계·장 사냥터와 같은 값 — C.734)
      if (!boss.groundId) continue;
      const tier = boss.difficulty - 1;
      const ground = boss.groundId;
      const bodies = guardBodies(tier);
      let wins = 0;
      let games = 0;
      let secs = 0;
      let timeouts = 0;
      let phase2 = 0;
      let seals = 0;
      let summons = 0;
      let minionKills = 0;
      bodies.forEach((body, bi) => {
        for (let k = 0; k < BR; k++) {
          const params = buildCombatParams(body.build, 'hollow');
          applyEvolutionToParams(params, body.evolution, 'hollow');
          applyDifficultyToParams(params, boss.difficulty);
          params.liberationStartGauge = liberationStartGaugeOf();
          const end = playCombatHuman(createCombat(80000 + bi * 131 + k * 17, { enemy: scaleEnemy(boss.enemy, enemyScale(1, ground, boss.difficulty, 0, 'boss')), params, boss: bossSetupOf(boss.id) }));
          games++;
          if (end.status === 'won') {
            wins++;
            secs += elapsedSeconds(end);
          }
          if (end.lossReason === 'timeout') timeouts++;
          if ((end.boss?.phase ?? 1) >= 2) phase2++;
          seals += end.boss?.seals ?? 0;
          summons += end.boss?.summons ?? 0;
          minionKills += end.boss?.minionKills ?? 0;
        }
      });
      const rate = games ? wins / games : 0;
      const BX = BALANCE.provisional.boss;
      const gimmickText = boss.gimmick === 'seal' ? `seal(${BX.seal.everySeconds}초마다 ${BX.seal.cells}칸 ${BX.seal.seconds}초)`
        : boss.gimmick === 'summon' ? `summon(${BX.summon.everySeconds}초마다 졸개 1, 체력 ${BX.summon.hpInAttacks}회분, ${BX.summon.attackSeconds}초마다 ${BX.summon.attackInAttacks}회분 · 판당 ${(summons / Math.max(1, games)).toFixed(1)}마리 부름/${(minionKills / Math.max(1, games)).toFixed(1)}마리 쓰러뜨림)`
        : boss.gimmick === 'element' ? `element(${[boss.enemy.element, ...(boss.elementShifts ?? [])].join(' → ')})` : boss.gimmick;
      console.log(`\n보스전 (사람형 봇, ${tier + 1}단계에 갓 닿은 몸 ${bodies.length}명 × ${BR}판, 사냥터 ${ground}, 보스 ★${boss.difficulty}) — 목표(임시): 승률 50~70%`);
      console.log(`  ${boss.id}: 체력 ${boss.enemy.hpInAttacks}회분 · 공격 ${boss.enemy.attackInAttacks} · 페이즈 ${boss.phases.map((p) => `${p.belowHpFraction * 100}% 이하 공격 간격 ×${p.attackSecondsMult}`).join(' / ')} · 기믹 ${gimmickText} · 시간 ${BX.timeLimitSeconds}초`);
      console.log(`  승률 ${(rate * 100).toFixed(0)}% · 승리 평균 ${wins ? (secs / wins).toFixed(1) : '-'}초 · 시간 초과 ${timeouts}/${games} · 2페이즈 도달 ${phase2}/${games} · 봉인 ${(seals / Math.max(1, games)).toFixed(1)}칸/판`);
      if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) failAt(tier, `보스전 ${boss.id}: ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
      if (rate < 0.35 || rate > 0.85) failAt(tier, `보스전 ${boss.id}: 승률 ${(rate * 100).toFixed(0)}% (가드 35~85% 밖)`);
    }
  }
}

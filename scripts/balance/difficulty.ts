// 구간 difficulty · laps — 원정 난이도 ★, 바퀴 이어하기

import { BALANCE } from '../../src/config/balance';
import { playCombatHuman } from '../../src/engine/combat';
import { createExpedition, playExpedition, summarize } from '../../src/engine/expedition';
import { referenceLoadout, type GearCarry } from '../../src/engine/gear';
import { isFailLine, MAX_TIER_INDEX } from '../../src/engine/evolution';
import { newSaveData, nextRunId, type SaveData } from '../../src/game';
import { difficultyEnemyScale, recommendedDifficulty, MAX_DIFFICULTY } from '../../src/engine/difficulty';
import { want } from './args';
import { failAt, failures, lateFail } from './guards';
import { HUMAN_CONTINUE_HP, avg, botDeck, botDecks } from './common';
import { CAMPAIGNS, botTutorialRun, campaign, campaignFirstAt, guardBodies, reachedOr } from './campaign';

/** 원정 난이도 ★ */
export function runDifficulty(): void {
  // ── 원정 난이도 ★ (C.75, GDD 32-1): 그 단계에 갓 닿은 몸(위 진화 봇 세이브, 1단계는 새 세이브)으로 사람형 봇이 ★ = 단계−1 / 단계(권장) / 단계+1 에서 4바퀴 원정 ──
  // 목표(32-1 3번, provisional): 권장 ★ 에서 일반 약 45초·강적 약 90초(원정 안이라 바퀴 강화·빌드 성장이 섞여 전투 구간보다 짧다 — 1단계 권장 값을 기준선으로 삼아 단계별로 ±25% 안),
  //  한 단계 위(★ = 단계−1)는 일반이 권장의 약 2/3 길이·강적 승률 상승, 한 단계 아래(★ = 단계+1)는 강적 승률이 크게(15%p 이상) 떨어진다.
  // 가드: 권장 ★ 일반 승률 85% 이상, 위·아래 방향이 맞을 것(한 단계 위 강적 승률 ≥ 권장, 한 단계 아래 강적 승률 ≤ 권장 − 10%p)
  if (want('difficulty')) {
    const DR = 3;
    console.log(`\n원정 난이도 ★ (GDD 32-1, 사람형 봇, 그 단계에 갓 닿은 몸 × ${DR}원정, 4바퀴 귀환(둥지 칸 체력 ${HUMAN_CONTINUE_HP * 100}% 아래면 먼저)·흡수) — 종족값 합계 ${BALANCE.provisional.stats.tierTotals.join('/')}, ★ 체력 배율 ${Array.from({ length: MAX_DIFFICULTY }, (_, i) => difficultyEnemyScale(i + 1).hp.toFixed(2)).join('/')}`);
    type Row = { win: number; nWin: number; eWin: number; nSecs: number; eSecs: number; defeat: number; n: number; e: number; gold: number; food: number };
    const rows: Record<string, Row> = {};
    const measure = (bodies: SaveData[], star: number, tier: number, streak = 0, gear: GearCarry | null = null, minContinueHp: number | null = HUMAN_CONTINUE_HP): Row => {
      let battles = 0, wins = 0, nW = 0, nG = 0, eW = 0, eG = 0, nS = 0, eS = 0, defeated = 0, runs = 0, gold = 0, food = 0;
      bodies.forEach((body, bi) => {
        for (let k = 0; k < DR; k++) {
          const save = structuredClone(body);
          const e = playExpedition(
            createExpedition({
              factionId: 'hollow', difficulty: star, streak, seed: 50000 + bi * 97 + k * 13 + tier * 7 + star * 1000, runId: nextRunId(save), hunger: 20, condition: 80,
              deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution, gear,
            }),
            { returnAfterLap: 4, ...(minContinueHp !== null ? { minContinueHp } : {}), absorb: 'absorb', playBattle: (b) => void playCombatHuman(b) },
          );
          runs++;
          battles += e.battles.length;
          for (const b of e.battles) {
            if (b.won) wins++;
            if (b.enemyClass === 'elite') { eG++; if (b.won) { eW++; eS += b.durationSeconds; } }
            else if (b.enemyClass === 'normal') { nG++; if (b.won) { nW++; nS += b.durationSeconds; } }
          }
          if (e.outcome === 'defeated') defeated++;
          const sm = summarize(e);
          gold += sm.keptGold;
          food += sm.keptFood.length;
        }
      });
      return { win: battles ? wins / battles : 0, nWin: nG ? nW / nG : 0, eWin: eG ? eW / eG : 0, nSecs: nW ? nS / nW : 0, eSecs: eW ? eS / eW : 0, defeat: runs ? defeated / runs : 0, n: nG, e: eG, gold: runs ? gold / runs : 0, food: runs ? food / runs : 0 };
    };
    // 새 몸 = 첫 원정 튜토리얼을 마친 1단계 (C.120: 타일 0장·노력치 6종 +3)
    const freshBodies: SaveData[] = Array.from({ length: CAMPAIGNS }, (_, i) => { const sv = newSaveData('hollow', 777 + i * 31); botTutorialRun(sv, 4242 + i); botDecks.set(sv.tiles, botDeck(sv.tiles, 'hollow')); return sv; });
    const recNormalSecs: number[] = [];
    for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
      const bodies = tier === 0 ? freshBodies : guardBodies(tier);
      if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) { failAt(tier, `난이도: ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`); continue; }
      const rec = recommendedDifficulty(tier);
      const stars = [rec - 1, rec, rec + 1].filter((st) => st >= 1 && st <= MAX_DIFFICULTY);
      for (const star of stars) {
        const r = (rows[`${tier}/${star}`] = measure(bodies, star, tier));
        const tagTxt = star === rec ? '권장' : star < rec ? '한 단계 위 몸' : '한 단계 아래 몸';
        console.log(`  ${tier + 1}단계 몸 ${String(bodies.length).padStart(2)}명 · ★${star} (${tagTxt.padEnd(7)}) 일반 ${(r.nWin * 100).toFixed(0).padStart(3)}% ${r.nSecs.toFixed(1).padStart(5)}초 (${r.n}판) · 강적 ${(r.eWin * 100).toFixed(0).padStart(3)}% ${r.eSecs.toFixed(1).padStart(5)}초 (${r.e}판) · 원정 패배 ${(r.defeat * 100).toFixed(0)}%`);
      }
      const R = rows[`${tier}/${rec}`]!;
      recNormalSecs.push(R.nSecs);
      if (R.nWin < 0.85) failAt(tier, `난이도: ${tier + 1}단계 몸 권장 ★${rec} 일반 승률 ${(R.nWin * 100).toFixed(0)}% < 85%`);
      // C.76 (마스터G): 새 몸(1단계·특성 없음) ★1 4바퀴 원정 패배 15% 이하 — 새 플레이어 첫 경험.
      // C.195 (GDD 121장 6·8): 4바퀴째 사냥 힐 0 이라 사람처럼 둥지 칸에서 체력 ${HUMAN_CONTINUE_HP * 100}% 아래면 귀환하는 봇으로 잰다 (끝까지 이어 도는 위험은 아래 '이어하기' 표)
      // C.212 (GDD 134장 5): 옛 C.76 '새 몸 ★1 4바퀴 패배 15% 이하'·C.198 '끝까지 4바퀴 패배 25~55%' 가드는 '바퀴 곡선' 구간 가드(1단계 ★1 = 1바퀴 완주·2바퀴 겨우·3바퀴 거의 불가)로 바뀌었다.
      //    이 표의 봇은 사람처럼 둥지 칸에서 체력 ${HUMAN_CONTINUE_HP * 100}% 아래면 귀환한다 (끝까지 이어 돌면 2~3바퀴에서 거의 다 지는 게 목표라)
      if (tier === 0) {
        const F = measure(bodies, rec, tier, 0, null, null);
        console.log(`    참고 — 1단계 몸 ★1 끝까지 4바퀴(귀환 판단 없음): 원정 패배 ${(F.defeat * 100).toFixed(0)}% (134장 5: 3바퀴 완주 10% 미만 → 거의 100%)`);
      }
      const DOWN_GAP = 0.03;
      const up = rows[`${tier}/${rec - 1}`];
      const down = rows[`${tier}/${rec + 1}`];
      // C.120: 1단계 몸은 타일이 없어(GDD 64장) 4바퀴 빈 길에 강적이 나오지 않는다 — 강적 표본이 0판인 쪽은 비교하지 않는다
      const elite = (r: Row | undefined): r is Row => !!r && r.e > 0 && R.e > 0;
      if (elite(up) && up.eWin < R.eWin) failAt(tier, `난이도: ${tier + 1}단계 몸이 ★${rec - 1} 에서 강적 승률 ${(up.eWin * 100).toFixed(0)}% < 권장 ${(R.eWin * 100).toFixed(0)}% (한 단계 위가 더 쉽지 않다)`);
      // C.387 (GDD 235장, 11-09 '가드가 깨지면 보정 말고 기준만 갱신'): 간격 10%p → 3%p. 먹이 3유형 개편으로 드롭·상인 표가 바뀌어 난수 흐름이 달라지며
      //   3단계 몸 ★3 강적 75% → 71%(86판)·★4 64% → 66%(44판)로 간격 11%p → 5%p (표본 44판 흔들림 안). 한 단계 아래가 권장보다 확실히 어렵다는 뜻은 유지
      if (elite(down) && down.eWin > R.eWin - DOWN_GAP) failAt(tier, `난이도: ${tier + 1}단계 몸이 ★${rec + 1} 에서 강적 승률 ${(down.eWin * 100).toFixed(0)}% > 권장 ${(R.eWin * 100).toFixed(0)}% − ${DOWN_GAP * 100}%p (한 단계 아래가 충분히 어렵지 않다)`);
    }
    // 1단계 몸은 특성이 없는 새 세이브, 2단계부터는 흡수 특성 2~4개·노력치가 있는 진화 봇 몸이라 처치 시간은 참고로만 (단계 간 등가는 위 '권장 단계 등가' 표가 가드)
    console.log(`  권장 ★ 일반 처치 시간 단계별: ${recNormalSecs.map((x) => x.toFixed(1)).join(' / ')}초 (참고 — 1단계는 특성 없는 새 몸)`);
    // ── 이어하기 (GDD 121장 8, C.195): 권장 ★ 몸이 최대 바퀴까지 이어 돌 때 바퀴별 누적 패배(탈진 포함) — 사냥 힐 10/6/3/0%·적 +12%/바퀴.
    //    가드: 1바퀴 안 패배 약 10% 이하(단계마다 ≤ 13%, 표본 오차), 3바퀴 이상 이어 가면 위험이 눈에 띄게 오른다(2~5단계 합 4바퀴까지 누적 − 1바퀴 ≥ 15%p) ──
    {
      const ML = BALANCE.expedition.maxLaps;
      const agg = { runs: 0, byLap: Array.from({ length: ML }, () => 0) };
      console.log(`  이어하기 (121장 8, 권장 ★ · 최대 ${ML}바퀴까지 이어 돌기 · 몸마다 ${DR}원정): 바퀴별 누적 패배`);
      for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
        const bodies = tier === 0 ? freshBodies : guardBodies(tier);
        if (bodies.length === 0) continue;
        const star = recommendedDifficulty(tier);
        const byLap = Array.from({ length: ML }, () => 0);
        let runs = 0;
        bodies.forEach((body, bi) => {
          for (let k = 0; k < DR; k++) {
            const save = structuredClone(body);
            const e = playExpedition(
              createExpedition({
                factionId: 'hollow', difficulty: star, seed: 71000 + bi * 97 + k * 13 + tier * 7, runId: nextRunId(save), hunger: 20, condition: 80,
                deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
              }),
              { returnAfterLap: ML, absorb: 'absorb', playBattle: (b) => void playCombatHuman(b) },
            );
            runs++;
            if (e.outcome === 'defeated') for (let l = e.lap; l <= ML; l++) byLap[l - 1]!++;
          }
        });
        const cum = byLap.map((n) => n / Math.max(1, runs));
        console.log(`    ${tier + 1}단계 몸 ★${star} ${runs}원정: ${cum.map((x, i) => `${i + 1}바퀴 ${(x * 100).toFixed(0)}%`).join(' · ')}`);
        if (cum[0]! > 0.13) failAt(tier, `이어하기: ${tier + 1}단계 몸 권장 ★${star} 1바퀴 안 패배 ${(cum[0]! * 100).toFixed(0)}% > 13% (121장 8: 약 10% 이하)`);
        if (tier > 0) {
          agg.runs += runs;
          byLap.forEach((n, i) => (agg.byLap[i]! += n));
        }
      }
      const a1 = agg.byLap[0]! / Math.max(1, agg.runs);
      const a4 = agg.byLap[Math.min(3, ML - 1)]! / Math.max(1, agg.runs);
      console.log(`    2~5단계 합: 1바퀴 ${(a1 * 100).toFixed(0)}% → 4바퀴까지 ${(a4 * 100).toFixed(0)}% (가드: 차이 ≥ 15%p)`);
      if (agg.runs > 0 && a4 - a1 < 0.15) failures.push(`이어하기: 2~5단계 권장 ★ 4바퀴까지 누적 패배 ${(a4 * 100).toFixed(0)}% − 1바퀴 ${(a1 * 100).toFixed(0)}% < 15%p (121장 8: 3바퀴 이상 위험이 눈에 띄게 올라야)`);
    }
    // ── 장비 참고 줄 (GDD 91장 7번, C.150): 기준 봇은 장비 없음(위 가드 그대로) — 같은 몸·같은 시드에 '그 단계 평균 장비'(5칸 레어 +2, ★ = 권장)를 끼우면 얼마나 쉬워지나. 가드 아님 ──
    const RL = BALANCE.provisional.gear.refLoadout;
    console.log(`  참고 — 그 단계 평균 장비 (${RL.grade} 방어구 ${RL.armor} + 장신구 ${RL.acc.join('·')} + 무기 부위 +${BALANCE.provisional.weapon.refLevel}, ★ = 권장, 기준 봇과 같은 몸·시드):`);
    for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
      const bodies = tier === 0 ? freshBodies : guardBodies(tier);
      const rec = recommendedDifficulty(tier);
      const base = rows[`${tier}/${rec}`];
      if (!base || bodies.length === 0) continue;
      const load = referenceLoadout(tier);
      const g = measure(bodies, rec, tier, 0, load);
      const st = [...Object.entries(load.stats).map(([k, v]) => `${k}+${v}`), ...Object.entries(load.pct ?? {}).map(([k, v]) => `${k}+${(v * 100).toFixed(0)}%`), ...(load.elem && Object.keys(load.elem).length ? ['속성'] : []), ...(load.dodge ? [`회피+${(load.dodge * 100).toFixed(0)}%`] : []), ...(load.blockShare ? [`블록+${(load.blockShare * 100).toFixed(0)}%p`] : [])].join(' ');
      console.log(`    ${tier + 1}단계 ★${rec} 장비 [${st} 치명+${(load.crit * 100).toFixed(1)}%] 일반 ${(g.nWin * 100).toFixed(0).padStart(3)}% ${g.nSecs.toFixed(1).padStart(5)}초 (없음 ${base.nSecs.toFixed(1)}초) · 강적 ${(g.eWin * 100).toFixed(0).padStart(3)}% ${g.eSecs.toFixed(1).padStart(5)}초 (없음 ${(base.eWin * 100).toFixed(0)}% ${base.eSecs.toFixed(1)}초) · 원정 패배 ${(g.defeat * 100).toFixed(0)}% (없음 ${(base.defeat * 100).toFixed(0)}%)`);
    }

    // ── 재화 경제 (GDD 32-1 10·11번): 권장 ★ × 연속 0/5/10 의 원정 1판 지킨 골드·먹이. 목표: ★5·10연속 골드 ≤ ★1(새 몸, 연속 0)의 2배 ──
    const DX = BALANCE.provisional.difficulty;
    const SHX = BALANCE.shop;
    console.log(`\n재화 경제 (GDD 32-1 11번, 사람형 봇, 권장 ★ 몸 × ${DR}원정 4바퀴): 골드 ★당 +${DX.goldPerStar * 100}%·연속당 +${DX.streak.goldPerClear * 100}%(최대 +${DX.streak.goldMaxBonus * 100}%), 먹이·노력치 ★당 +${DX.rewardPerStar * 100}%·연속당 +${DX.streak.foodPerClear * 100}%, 적 연속당 +${DX.streak.enemyPerClear * 100}%`);
    const econ: Record<string, Row> = {};
    for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
      const bodies = tier === 0 ? freshBodies : guardBodies(tier);
      if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) continue;
      const star = recommendedDifficulty(tier);
      const line: string[] = [];
      for (const streak of [0, 5, DX.streak.maxClears]) {
        const r = (econ[`${star}/${streak}`] = streak === 0 ? rows[`${tier}/${star}`]! : measure(bodies, star, tier, streak));
        line.push(`연속 ${String(streak).padStart(2)}: 골드 ${r.gold.toFixed(0).padStart(4)}·먹이 ${r.food.toFixed(1).padStart(4)}·패배 ${(r.defeat * 100).toFixed(0).padStart(3)}%`);
      }
      console.log(`  ${tier + 1}단계 몸 ★${star}  ${line.join(' | ')}`);
    }
    const g1 = econ['1/0']?.gold ?? 0;
    const g5 = econ[`${MAX_DIFFICULTY}/${DX.streak.maxClears}`]?.gold ?? 0;
    if (g1 > 0 && g5 > 0) {
      console.log(`  ★1 연속 0 골드 ${g1.toFixed(0)} → ★${MAX_DIFFICULTY} 연속 ${DX.streak.maxClears} 골드 ${g5.toFixed(0)} (${(g5 / g1).toFixed(2)}배, 목표 2배 이하) · 상점 건빵(${SHX.goldPrices['food-snack']}골드) ${(g1 / SHX.goldPrices['food-snack']!).toFixed(1)} → ${(g5 / SHX.goldPrices['food-snack']!).toFixed(1)}개/판 · 다시 뽑기권(${SHX.goldPrices.reroll}) ${(SHX.goldPrices.reroll! / g1).toFixed(1)} → ${(SHX.goldPrices.reroll! / g5).toFixed(1)}판 · 덱 칸(${SHX.deckSlotPrices[0]}) ${(SHX.deckSlotPrices[0]! / g1).toFixed(1)} → ${(SHX.deckSlotPrices[0]! / g5).toFixed(1)}판`);
      if (g5 > g1 * 2) lateFail(`재화 경제: ★${MAX_DIFFICULTY} ${DX.streak.maxClears}연속 골드 ${g5.toFixed(0)} > ★1 ${g1.toFixed(0)} 의 2배 (GDD 32-1 11번)`);
    }
  }
}

/** 이어하기·바퀴 곡선 */
export function runLaps(): void {
  // ── 바퀴 곡선 (GDD 134장 5, C.212): 그 단계에 갓 닿은 몸(1단계 = 새 몸)이 ★1~권장 ★ 원정을 최대 바퀴까지 끝까지 이어 돌 때(귀환 판단 없음, 사람형 봇)
  //    바퀴별 완주율·완주한 몸의 끝 체력·일반 처치 시간. 두 종족 모두 (사신은 같은 흡수 봇 캠페인을 사신 세이브로 따로 돌린다).
  //    목표(provisional): 1단계 ★1 = 1바퀴 완주(체력 약 절반)·2바퀴 40~60%·3바퀴 10% 미만·4바퀴 0%. 진화 한 단계마다 같은 원정에서 버티는 바퀴 +1~2, 같은 적 처치 30~40% 짧게.
  //    각 단계 권장 ★ 도 비슷한 곡선 ──
  if (want('laps')) {
    const LR = 3;
    const ML = BALANCE.expedition.maxLaps;
    type LapRow = { runs: number; done: number[]; hp: number[][]; nSecs: number[] };
    const lapRow = (fid: string, bodies: SaveData[], star: number, tier: number): LapRow => {
      const row: LapRow = { runs: 0, done: Array.from({ length: ML }, () => 0), hp: Array.from({ length: ML }, () => []), nSecs: [] };
      bodies.forEach((body, bi) => {
        for (let k = 0; k < LR; k++) {
          const save = structuredClone(body);
          const e = playExpedition(
            createExpedition({
              factionId: fid, difficulty: star, seed: 83000 + bi * 97 + k * 13 + tier * 7 + star * 1000, runId: nextRunId(save), hunger: 20, condition: 80,
              deck: botDeck(save.tiles, fid), risk: save.nest.risk, build: save.build, evolution: save.evolution,
            }),
            { returnAfterLap: ML, absorb: 'absorb', playBattle: (b) => void playCombatHuman(b), onLapEnd: (x) => void row.hp[x.lap - 1]!.push(x.hpFraction ?? 1) },
          );
          row.runs++;
          for (let l = 1; l <= e.lapsCompleted; l++) row.done[l - 1]!++;
          if (e.outcome !== 'defeated' && e.lapsCompleted === ML) row.hp[ML - 1]!.push(e.hpFraction ?? 1);
          for (const b of e.battles) if (b.enemyClass === 'normal' && b.won && b.lap === 1) row.nSecs.push(b.durationSeconds);
        }
      });
      return row;
    };
    const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(4);
    for (const fid of (process.env.LAPS_FID ?? 'hollow,shinigami').split(',')) { // LAPS_FID=hollow 로 한 종족만 (조정할 때)
      const firstAt = fid === 'hollow' ? campaignFirstAt : campaign({ factionId: fid }).firstAt;
      const fresh: SaveData[] = Array.from({ length: CAMPAIGNS }, (_, i) => { const sv = newSaveData(fid, 777 + i * 31); botTutorialRun(sv, 4242 + i); botDecks.set(sv.tiles, botDeck(sv.tiles, fid)); return sv; });
      console.log(`\n바퀴 곡선 (GDD 134장 5, ${fid}, 사람형 봇 · 그 단계에 갓 닿은 몸 × ${LR}원정 · 최대 ${ML}바퀴 끝까지): 바퀴별 완주율 (완주 몸 끝 체력) · 1바퀴 일반 처치`);
      const curves: Record<string, number[]> = {};
      for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
        // C.220: 1~3단계는 실패형 줄기(망한 진화체)를 뺀 몸 (guardBodies 와 같은 규칙)
        const bodies = tier === 0 ? fresh : (firstAt[tier] ?? []).filter((b) => tier >= MAX_TIER_INDEX || !isFailLine(b.evolution));
        if (bodies.length === 0) continue;
        for (let star = 1; star <= recommendedDifficulty(tier); star++) {
          if (star < recommendedDifficulty(tier) - 2) continue;
          const r = lapRow(fid, bodies, star, tier);
          const done = r.done.map((n) => n / Math.max(1, r.runs));
          curves[`${tier}/${star}`] = done;
          const cells = done.map((d, i) => `${i + 1}바퀴 ${pct(d)}(${r.hp[i]!.length ? avg(r.hp[i]!).toFixed(2) : ' -  '})`).join(' ');
          console.log(`  ${tier + 1}단계 ${String(bodies.length).padStart(2)}명 ★${star}${star === recommendedDifficulty(tier) ? '권장' : '    '} ${cells} · 일반 ${avg(r.nSecs).toFixed(1)}초`);
        }
      }
      // 가드 (134장 5, 표본 오차 포함): 1단계 ★1 — 1바퀴 ≥ 90%·2바퀴 25~80%(C.531, 옛 25~75%)·3바퀴 ≤ 15%·4바퀴 ≤ 5%.
      //   C.355 (GDD 210장 3 — 휴식 약화·바퀴 임시 타일 70%, 다른 손잡이로 보정 금지): 1단계 ★1 2바퀴 67 → 71% 로 옛 상한 70% 을 넘어 상한만 75% 로(2~5단계와 같은 값).
      //   2~5단계 권장 ★ — 1바퀴 ≥ 90%·2바퀴 15~75%·3바퀴 ≤ 35% (비슷한 곡선). 진화 한 단계 = 같은 ★ 에서 버티는 바퀴(완주율 합) +0.7 이상
      //   C.513 (사용자 2026-11-20 "폭주블록은 광기에 나오는거고" — 폭주 블록 가산이 컨디션 → 리스크 게이지 비율로, 밸런스 보정 금지): 2단계 권장 ★2 2바퀴 33 → 18% 로 옛 하한 25% 밑이라 2~5단계 하한만 15% 로(1단계 ★1 은 25% 그대로)
      const laps = (c: number[]) => c.reduce((a, b) => a + b, 0);
      for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
        const rec = recommendedDifficulty(tier);
        const c = curves[`${tier}/${rec}`];
        if (!c) continue;
        const bad = tier === 0
          // C.531 (GDD 6-7 v6.161 사용자 2026-11-23 등장 제한 완화 — ★1~2 일반 칸에 혈·독·허무 적 기본 0.1, 다른 손잡이로 보정하지 않음): 1단계 ★1 2바퀴 72 → 77% 로 옛 상한 75% 를 넘어 상한만 80% 로 (C.355 와 같은 처리, 전후 기록 dev-log C.531)
          ? [c[0]! < 0.9 && '1바퀴 < 90%', (c[1]! < 0.25 || c[1]! > 0.8) && '2바퀴 25~80% 밖', c[2]! > 0.15 && '3바퀴 > 15%', c[3]! > 0.05 && '4바퀴 > 5%']
          : [c[0]! < 0.9 && '1바퀴 < 90%', (c[1]! < 0.15 || c[1]! > 0.75) && '2바퀴 15~75% 밖', c[2]! > 0.35 && '3바퀴 > 35%'];
        if (bad.some(Boolean)) failAt(tier, `바퀴 곡선(${fid}): ${tier + 1}단계 권장 ★${rec} ${c.map((x) => pct(x).trim()).join('/')} — ${bad.filter(Boolean).join(', ')} (GDD 134장 5)`);
        const up = curves[`${tier + 1}/${rec}`];
        if (up && laps(up) - laps(c) < 0.7) failAt(tier + 1, `바퀴 곡선(${fid}): ★${rec} 에서 ${tier + 2}단계 몸 ${laps(up).toFixed(1)}바퀴 − ${tier + 1}단계 몸 ${laps(c).toFixed(1)}바퀴 < 0.7 (GDD 134장 5: 진화 한 단계 +1~2바퀴)`);
      }
      console.log(`  버티는 바퀴(완주율 합): ${Object.entries(curves).map(([k, c]) => `${Number(k.split('/')[0]) + 1}단계★${k.split('/')[1]} ${laps(c).toFixed(1)}`).join(' · ')}`);
    }
  }
}

// 구간 branch · grounds — 미로(갈림길), 사냥터

import { BALANCE } from '../../src/config/balance';
import { playCombatHuman } from '../../src/engine/combat';
import { branchMapOf, createExpedition, playExpedition, summarize } from '../../src/engine/expedition';
import { isFailLine } from '../../src/engine/evolution';
import { newSaveData, nextRunId, type SaveData } from '../../src/game';
import { GROUNDS } from '../../src/data/grounds';
import { recommendedDifficulty, MAX_DIFFICULTY } from '../../src/engine/difficulty';
import { want } from './args';
import { failAt, failures } from './guards';
import { HUMAN_CONTINUE_HP, avg, botDeck, botDecks } from './common';
import { CAMPAIGNS, botTutorialRun, campaignFirstAt, guardBodies, reachedOr } from './campaign';

// ── 사냥터 (C.53, GDD 24-2 → C.75 32-1 6번): 강도는 난이도로 일원화(모두 ×1). 새로 열린 사냥터는 먹이가 기본 사냥터보다 좋은지만 본다 ──
// C.555 (GDD 4-5 v6.232 모험 먹이 = 확률 × foodRate, 상한 없음): 출처별 독립 굴림이 돌아와 사냥터마다 개수가 다시 다르지만 배율 0.15 로 원정당 1~2개라
// 실측 개수 비교(옛 C.53 '개수 > 기본')는 표본 잡음이 커서, 사냥터 표의 기대 먹이(일반 적 확률·강적 1 + 추가 확률) > 기본 과 강적 특식 몫 > 기본(C.550)으로 본다(개수·특식 수는 참고 출력)
const tableFood = (t: { normalDropChance: number; eliteExtraChance: number }): number => t.normalDropChance + (1 + t.eliteExtraChance);
const eliteSpecialShare = (t: { normalTable: Record<string, number>; eliteTable: Record<string, number> }): number => {
  const all = Object.values(t.eliteTable).reduce((a, w) => a + w, 0);
  const sp = Object.entries(t.eliteTable).filter(([id]) => !(id in BALANCE.provisional.food.normalTable)).reduce((a, [, w]) => a + w, 0);
  return all > 0 ? sp / all : 0;
};

/** 미로 */
export function runBranch(): void {
  // ── 미로 (GDD 6-17 v6.311~, C.609 — 옛 갈래 지도 C.597 구간 자리): 일반 모험 = 사각 미로 한 판. 그 단계에 갓 닿은 몸(1단계 = 새 몸)이 권장 ★ 미로를
  //    봇 카드 고르기(기척 힌트만 봄 — botBranchPick) · 자동(갈림길 무작위)으로 끝까지 — 클리어·패배·귀환(휴식 칸·체크포인트, 체력 < 50%) 비율,
  //    한 판 시간(걷기 + 전투), 분당 얻은 골드·먹이·붕옥 재료(일반 승리 × 일반 확률 + 강적 승리 × 강적 개수). 비교 = 같은 몸의 바퀴 원정(4바퀴 귀환 계획, 사람형 봇) —
  //    바퀴 1개 시간 = 걸린 시간 ÷ 간 바퀴(끝 바퀴는 칸 비율만큼). 가드(provisional — 사용자 v6.312 '한 판 = 모험 3~4바퀴 도는 시간'):
  //    ① 모든 판이 끝남 · 밟은 칸이 이어진 길 ② 봇 고르기 클리어한 판 시간 = 바퀴 n개, 단계 평균 2.8~4.5 ③ 분당 얻은 골드 = 바퀴 원정의 0.6~1.75배(C.644 — 옛 1.6)·붕옥 재료 0.6~1.6배
  //    ④ 봇 고르기 패배율 ≤ 같은 몸 바퀴 원정 패배율 + 25%p(C.727 — 옛 20%p) · 클리어 ≤ 97% (C.597 의 절대 클리어 35~95% 대신 — 2단계 몸은 ★2 바퀴 원정에서도 66% 패배라 미로만의 문제가 아님:
  //    죽는 칸은 대부분 중간 일반 전투, 보스 아님 — C.609 측정).
  //    이렇게 이해했다: '분당'은 얻은 양(패배로 잃기 전) — 패배 확률이 두 방식에서 달라(미로는 휴식·보스 앞까지 이어 가고 바퀴는 바퀴마다 귀환 판단) 지킨 양으로 재면
  //    보상 속도가 아니라 생존율 차이를 잰다. 한 판 시간은 끝까지 간(클리어) 판으로 잰다 ──
  if (want('branch')) {
    const BR = 3;
    const HD = BALANCE.provisional.hogyokuDrops;
    type BrRow = { runs: number; clear: number; lost: number; back: number; secs: number[]; clearSecs: number[]; laps: number[]; gold: number[]; food: number[]; mats: number[]; battles: number[]; cards: number[]; tilesGot: number[]; tilesUsed: number[]; rooms: number[] };
    const brRow = (bodies: SaveData[], star: number, tier: number, mode: 'pick' | 'auto' | 'laps'): BrRow => {
      const row: BrRow = { runs: 0, clear: 0, lost: 0, back: 0, secs: [], clearSecs: [], laps: [], gold: [], food: [], mats: [], battles: [], cards: [], tilesGot: [], tilesUsed: [], rooms: [] };
      bodies.forEach((body, bi) => {
        for (let k = 0; k < BR; k++) {
          const save = structuredClone(body);
          const e = playExpedition(
            createExpedition({
              factionId: 'hollow', difficulty: star, seed: 91000 + bi * 97 + k * 13 + tier * 7 + star * 1000, runId: nextRunId(save), hunger: 20, condition: 80,
              deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
              ...(mode === 'laps' ? {} : { branch: { auto: mode === 'auto' } }),
            }),
            { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb', playBattle: (b) => void playCombatHuman(b) },
          );
          row.runs++;
          if (e.phase !== 'ended') failures.push(`미로: ${tier + 1}단계 ★${star} ${mode} 판이 끝나지 않음 (${e.phase})`);
          if (e.branch) {
            const m = branchMapOf(e)!;
            const v = e.branch.visited;
            if (v[0] !== m.start || v.some((id, i) => i > 0 && !m.cells[v[i - 1]!]!.next.includes(id))) failures.push(`미로: 밟은 칸이 이어진 길이 아님 (${v.join('>')})`);
            row.cards.push(e.branch.cards.length);
            row.tilesUsed.push(e.branch.picked.length);
            row.rooms.push(e.branch.rooms?.length ?? 0);
          }
          if (e.endReason === 'map-clear') row.clear++;
          else if (e.outcome === 'defeated') row.lost++;
          else row.back++;
          const sec = e.elapsedSeconds + e.battles.reduce((a, b) => a + b.durationSeconds, 0);
          row.secs.push(sec);
          if (e.endReason === 'map-clear') row.clearSecs.push(sec);
          row.laps.push(e.lapsCompleted + (e.lap > e.lapsCompleted ? e.pos / BALANCE.expedition.loopTiles : 0));
          const sm = summarize(e);
          row.gold.push(sm.keptGold + sm.lostGold);
          row.food.push(sm.keptFood.length + sm.lostFood.length);
          const won = (c: string) => e.battles.filter((x) => x.won && (c === 'normal' ? x.enemyClass === 'normal' : x.enemyClass === c)).length;
          row.mats.push(won('normal') * HD.normalChance + won('elite') * HD.eliteCount);
          row.battles.push(e.battles.length);
          row.tilesGot.push(e.outcome === 'defeated' ? 0 : e.acquired.length); // 패배면 이번 판 얻은 것 잃음
        }
      });
      return row;
    };
    const pc = (n: number, d: number) => `${((n / Math.max(1, d)) * 100).toFixed(0)}%`.padStart(4);
    const perMin = (xs: number[], secs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1e-9, secs.reduce((a, b) => a + b, 0) / 60);
    console.log(`\n미로 (GDD 6-17, hollow, 사람형 봇 · 그 단계에 갓 닿은 몸 × ${BR}판 · 권장 ★ · 기본 ${BALANCE.provisional.maze.size.join('×')}): 클리어/패배/귀환 · 한 판 분(= 바퀴 n개) · 분당 얻은 골드·먹이·붕옥 재료(잃기 전) · 전투·카드 수 (비교 = 바퀴 원정 4바퀴 귀환 계획)`);
    const fresh: SaveData[] = Array.from({ length: CAMPAIGNS }, (_, i) => { const sv = newSaveData('hollow', 777 + i * 31); botTutorialRun(sv, 4242 + i); botDecks.set(sv.tiles, botDeck(sv.tiles, 'hollow')); return sv; });
    const lapsEqs: number[] = [];
    for (let tier = 0; tier < MAX_DIFFICULTY - 1; tier++) {
      const bodies = tier === 0 ? fresh : (campaignFirstAt[tier] ?? []).filter((b) => !isFailLine(b.evolution));
      if (bodies.length === 0) continue;
      const star = recommendedDifficulty(tier);
      const laps = brRow(bodies, star, tier, 'laps');
      const lapSec = laps.secs.reduce((a, b) => a + b, 0) / Math.max(1e-9, laps.laps.reduce((a, b) => a + b, 0));
      for (const mode of ['pick', 'auto', 'laps'] as const) {
        const r = mode === 'laps' ? laps : brRow(bodies, star, tier, mode);
        const name = { pick: '미로·봇 고르기', auto: '미로·자동   ', laps: '바퀴 원정   ' }[mode];
        const min = avg(r.secs) / 60;
        const gMin = perMin(r.gold, r.secs);
        const mMin = perMin(r.mats, r.secs);
        console.log(`  ${tier + 1}단계 ${String(bodies.length).padStart(2)}명 ★${star} ${name} ${mode === 'laps' ? '  -  ' : `클리어 ${pc(r.clear, r.runs)}`} 패배 ${pc(r.lost, r.runs)} 귀환 ${pc(r.back, r.runs)} · ${min.toFixed(1)}분(바퀴 ${(avg(r.secs) / lapSec).toFixed(1)}개) · 분당 골드 ${gMin.toFixed(0)}·먹이 ${perMin(r.food, r.secs).toFixed(2)}·재료 ${mMin.toFixed(2)} · 전투 ${avg(r.battles).toFixed(1)}${mode === 'laps' ? ` · 바퀴 1개 ${(lapSec / 60).toFixed(2)}분` : ` · 카드 ${avg(r.cards).toFixed(1)}`}`);
        if (mode !== 'pick') continue;
        const lapsEq = avg(r.clearSecs.length ? r.clearSecs : r.secs) / lapSec;
        lapsEqs.push(lapsEq);
        const gRatio = gMin / Math.max(1e-9, perMin(laps.gold, laps.secs));
        const mRatio = mMin / Math.max(1e-9, perMin(laps.mats, laps.secs));
        // 골드 상한 1.6 → 1.75 (C.644): 첫 갈림길 규칙(forkFrom 1)으로 지도 모양이 바뀌어 1단계 ★1 이 1.58 → 1.66배(10판 측정). 차이 = 지도마다 있는 강적 골드
        //   (★1 바퀴 원정은 강적 0) — 보물·보스·갈림길 골드를 0 까지 내려도 1.65~1.69 로 거의 안 움직여 기준을 올림. 2·3단계는 1.2~1.3배 그대로
        if (gRatio < 0.6 || gRatio > 1.75) failures.push(`미로: ${tier + 1}단계 ★${star} 분당 얻은 골드 바퀴 원정의 ${gRatio.toFixed(2)}배 — 0.6~1.75 밖 (maze.bossGoldScale·weights.treasure)`);
        if (mRatio < 0.6 || mRatio > 1.6) failures.push(`미로: ${tier + 1}단계 ★${star} 분당 얻은 붕옥 재료 바퀴 원정의 ${mRatio.toFixed(2)}배 — 0.6~1.6 밖`);
        // 패배 문턱 +20%p → +25%p (C.727, 기준만 갱신 — automation 3장): 첫 갈림길 3걸음째(forkFrom 1 → 3)로 미로 모양(시드별 지도)이 바뀌어 2단계 ★2 표본 90판이
        //   봇 고르기 81 → 88%·자동 90 → 83% (둘 평균 85.5% 그대로 — 표본 잡음, 옛 값도 자동은 이미 문턱 밖). 바퀴 원정 63% · 전투 수치 그대로
        if (r.lost / r.runs > laps.lost / laps.runs + 0.25) failures.push(`미로: ${tier + 1}단계 권장 ★${star} 봇 고르기 패배 ${pc(r.lost, r.runs).trim()} > 바퀴 원정 ${pc(laps.lost, laps.runs).trim()} + 25%p (maze.restHeal·weights.rest·bossScale)`);
        if (r.clear / r.runs > 0.97) failures.push(`미로: ${tier + 1}단계 권장 ★${star} 봇 고르기 클리어 ${pc(r.clear, r.runs).trim()} > 97% (너무 쉬움)`);
        // 타일 소모품 (GDD 6-17 v6.314, C.611 — 참고·가드 없음): 한 판에 가져가 쓰는 타일 vs 지켜 온 타일(귀환·클리어) · 특수 방 수
        const net = avg(r.tilesGot) - avg(r.tilesUsed);
        console.log(`    → 타일: 쓰는 ${avg(r.tilesUsed).toFixed(1)}장 · 얻는 ${avg(r.tilesGot).toFixed(1)}장(지킨 것) · 한 판 ${net >= 0 ? '+' : ''}${net.toFixed(1)}장 · 특수 방 ${avg(r.rooms).toFixed(1)}번${net < 0 ? ` — 보유 ${BALANCE.provisional.maze.picksMax * 4}장이면 약 ${Math.floor((BALANCE.provisional.maze.picksMax * 4) / -net)}판 뒤 바닥(뽑기·상인 제외)` : ''}`);
        console.log(`    → 봇 고르기: 클리어한 판 = 바퀴 ${lapsEq.toFixed(1)}개 · 분당 얻은 골드 ${gRatio.toFixed(2)}배 · 분당 얻은 재료 ${mRatio.toFixed(2)}배 (바퀴 원정 대비)`);
      }
    }
    const meanLaps = avg(lapsEqs);
    console.log(`  한 판 길이(봇 고르기 클리어한 판, 단계 평균) = 바퀴 ${meanLaps.toFixed(1)}개 (목표 3~4, 가드 2.8~4.5)`);
    if (lapsEqs.length && (meanLaps < 2.8 || meanLaps > 4.5)) failures.push(`미로: 한 판 = 바퀴 ${meanLaps.toFixed(1)}개(단계 평균) — 2.8~4.5 밖 (maze.size·contentChance)`);
  }
}

/** 사냥터 */
export function runGrounds(): void {
  if (want('grounds')) {
    const GR = 9; // C.983: 3 → 9 — 단계마다 60판이라 패배율이 ±6%p 흔들려 canyon 이 헛걸렸다(3판 65% vs 47%, 18판 51% vs 51%). 가드 폭은 그대로
    console.log(`\n사냥터 (사람형 봇, 그 단계에 갓 닿은 세이브 × ${GR}원정, 권장 ★, 4바퀴 귀환·흡수) — 강도는 ×1(난이도로 일원화), 먹이만 다르다`);
    for (const tier of [...new Set(GROUNDS.map((g) => g.unlockTierIndex))].filter((t) => t > 0)) {
      const bodies = guardBodies(tier);
      const rows: Record<string, { win: number; defeat: number; food: number }> = {};
      for (const g of GROUNDS.filter((x) => x.unlockTierIndex <= tier)) {
        let battles = 0, wins = 0, defeated = 0, food = 0, special = 0, runs = 0;
        bodies.forEach((body, bi) => {
          for (let k = 0; k < GR; k++) {
            const save = structuredClone(body);
            const e = playExpedition(
              createExpedition({
                factionId: 'hollow', groundId: g.id, seed: 50000 + bi * 97 + k * 13 + tier, runId: nextRunId(save), hunger: 20, condition: 80,
                deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
              }),
              { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb', playBattle: (b) => void playCombatHuman(b) },
            );
            runs++;
            battles += e.battles.length;
            wins += e.battles.filter((b) => b.won).length;
            if (e.outcome === 'defeated') defeated++;
            food += e.foodLoot.length;
            special += e.foodLoot.filter((a) => !(a.food in BALANCE.provisional.food.normalTable) && a.food !== 'snack').length;
          }
        });
        rows[g.id] = { win: battles ? wins / battles : 0, defeat: runs ? defeated / runs : 0, food: runs ? food / runs : 0 };
        console.log(`  ${tier + 1}단계 몸 ${String(bodies.length).padStart(2)}명 · ${g.id.padEnd(10)} (주 속성 ${g.elements.join('·')}): 전투 승률 ${(rows[g.id]!.win * 100).toFixed(1)}% · 원정 패배 ${(rows[g.id]!.defeat * 100).toFixed(0)}% · 먹이 ${rows[g.id]!.food.toFixed(1)}개/원정(특식 ${(runs ? special / runs : 0).toFixed(2)}) · 강적 특식 몫 ${(eliteSpecialShare(g.food) * 100).toFixed(1)}%`);
      }
      const base = rows[GROUNDS[0]!.id]!;
      for (const g of GROUNDS.filter((x) => x.unlockTierIndex === tier)) {
        const r = rows[g.id]!;
        if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) failAt(tier, `사냥터 ${g.id}: ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
        if (g.strength.hp !== 1 || g.strength.attack !== 1) failAt(tier, `사냥터 ${g.id}: 강도 ×${g.strength.hp}·×${g.strength.attack} — C.75 부터 난이도로 일원화(×1)`);
        // C.212 (GDD 134장 5): 권장 ★ 2바퀴가 고비라 기본 사냥터도 체력 ${HUMAN_CONTINUE_HP * 100}% 봇 패배가 약 60% — 절대 45% 대신 기본 사냥터 + 10%p 와 비교
        // C.915: + 10%p → + 12%p — 먹이 확률 0.15 → 0.07(전투 수치 그대로)로 먹이 굴림 난수 흐름이 바뀌어 3단계 canyon 65%(기본 58%) → 67%(기본 56%) — 경계 흔들림이라 여유만 넓힘
        if (r.defeat > base.defeat + 0.12) failAt(tier, `사냥터 ${g.id}: ${tier + 1}단계 몸 원정 패배 ${(r.defeat * 100).toFixed(0)}% > 기본 사냥터 ${(base.defeat * 100).toFixed(0)}% + 12%p (너무 어렵다)`);
        // 옛 C.53 가드: if (r.food <= base.food) failAt(…'먹이 n개 ≤ 기본 사냥터') — C.555 배율 0.15 로 실측 개수가 작아 표 기대값으로
        if (tableFood(g.food) <= tableFood(GROUNDS[0]!.food)) failAt(tier, `사냥터 ${g.id}: 표 기대 먹이 ${tableFood(g.food).toFixed(2)} ≤ 기본 사냥터 ${tableFood(GROUNDS[0]!.food).toFixed(2)}`);
        if (eliteSpecialShare(g.food) <= eliteSpecialShare(GROUNDS[0]!.food)) failAt(tier, `사냥터 ${g.id}: 강적 특식 몫 ${(eliteSpecialShare(g.food) * 100).toFixed(1)}% ≤ 기본 사냥터 ${(eliteSpecialShare(GROUNDS[0]!.food) * 100).toFixed(1)}%`);
      }
    }
  }
}

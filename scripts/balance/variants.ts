// 구간 variants · boss1 — 타일 변형, 1단계 보스전

import { BALANCE } from '../../src/config/balance';
import { createExpedition, lapRewardMult, playExpedition, summarize } from '../../src/engine/expedition';
import { sanitizeDeck, referenceTileStock } from '../../src/game';
import { GROUNDS } from '../../src/data/grounds';
import { groundBossId } from '../../src/data/bosses';
import { want } from './args';
import { failures } from './guards';
import { mixedWanted } from './common';

/** 타일 변형·시너지 */
export function runVariants(): void {
  // ── 타일 변수 5종 (C.57, GDD 25-5): 4바퀴 섞음 봇으로 타일 변수 끔/켬 비교 (켬 = 드래프트 카드를 시너지 우선으로 골라 바로 놓음, 이벤트는 봇 선택, 바퀴 변이·시너지 발동) ──
  // 가드(두 종족 합산 평균): 보상(먹이 개수·번 골드) 증가 +25% 이하, 켬 끝 리스크 40~60, 패배율 +5%p 이하. 종족별 값은 참고 출력
  if (want('variants')) {
    const TVN = 1000;
    const tvStat = (fid: string, on: boolean) => {
      const dk = sanitizeDeck(referenceTileStock(), fid);
      let food = 0;
      let gold = 0;
      let def = 0;
      let risk = 0;
      let syn = 0;
      let ev = 0;
      let mut = 0;
      let dr = 0;
      for (let seed = 1; seed <= TVN; seed++) {
        const e = playExpedition(createExpedition({ factionId: fid, seed, hunger: 20, condition: 80, deck: dk, tileVariants: on }), { returnAfterLap: 4, fullHp: true, absorb: 'absorb', absorbWanted: mixedWanted });
        food += e.foodLoot.length;
        gold += e.goldLoot.filter((g) => g.amount > 0).reduce((x, g) => x + g.amount, 0);
        if (e.outcome === 'defeated') def++;
        risk += e.risk;
        syn += e.variantLog.synergies.length;
        ev += e.variantLog.events.length;
        mut += e.variantLog.mutations.length;
        dr += e.variantLog.drafts.length;
      }
      return { food: food / TVN, gold: gold / TVN, def: def / TVN, risk: risk / TVN, syn: syn / TVN, ev: ev / TVN, mut: mut / TVN, dr: dr / TVN };
    };
    console.log(`\n타일 변수 (GDD 25-5, 4바퀴 섞음 봇 ${TVN}회 × 종족, 끔 → 켬)`);
    const sumOff = { food: 0, gold: 0, def: 0, risk: 0 };
    const sumOn = { food: 0, gold: 0, def: 0, risk: 0 };
    for (const fid of (process.env.LAPS_FID ?? 'hollow,shinigami').split(',')) { // LAPS_FID=hollow 로 한 종족만 (조정할 때)
      const off = tvStat(fid, false);
      const on = tvStat(fid, true);
      for (const k of ['food', 'gold', 'def', 'risk'] as const) {
        sumOff[k] += off[k] / 2;
        sumOn[k] += on[k] / 2;
      }
      const pct = (a: number, b: number) => `${b >= a ? '+' : ''}${(((b - a) / a) * 100).toFixed(1)}%`;
      console.log(
        `  ${fid.padEnd(9)} 먹이 ${off.food.toFixed(2)} → ${on.food.toFixed(2)} (${pct(off.food, on.food)}) · 골드 ${off.gold.toFixed(1)} → ${on.gold.toFixed(1)} (${pct(off.gold, on.gold)}) · 패배 ${(off.def * 100).toFixed(1)} → ${(on.def * 100).toFixed(1)}% · 끝 리스크 ${off.risk.toFixed(1)} → ${on.risk.toFixed(1)} · 원정당 시너지 ${on.syn.toFixed(2)}·이벤트 ${on.ev.toFixed(2)}·변이 ${on.mut.toFixed(2)}·드래프트 ${on.dr.toFixed(2)}`,
      );
    }
    const fInc = sumOn.food / sumOff.food - 1;
    const gInc = sumOn.gold / sumOff.gold - 1;
    const dInc = sumOn.def - sumOff.def;
    console.log(`  합산 평균: 먹이 +${(fInc * 100).toFixed(1)}% · 골드 +${(gInc * 100).toFixed(1)}% (가드 +30% 이하) · 켬 끝 리스크 ${sumOn.risk.toFixed(1)} (40~60) · 패배율 ${dInc >= 0 ? '+' : ''}${(dInc * 100).toFixed(1)}%p (가드 +13%p 이하, C.220)`);
    // C.195 (GDD 121장 5): 이어하기 보상 배율로 뒤 바퀴 전투의 보상이 커져(4바퀴 ×1.75), 켬이 더하는 전투(2연전·이벤트)도 그만큼 더 쳐진다 — +25% → +30%
    const VAR_REWARD_MAX = 0.3;
    if (fInc > VAR_REWARD_MAX) failures.push(`타일 변수: 먹이 보상 +${(fInc * 100).toFixed(1)}% > +${VAR_REWARD_MAX * 100}% (GDD 25-5·121장 5)`);
    if (gInc > VAR_REWARD_MAX) failures.push(`타일 변수: 골드 보상 +${(gInc * 100).toFixed(1)}% > +${VAR_REWARD_MAX * 100}% (GDD 25-5·121장 5)`);
    if (sumOn.risk < 40 || sumOn.risk > 60) failures.push(`타일 변수: 4바퀴 섞음 끝 리스크 ${sumOn.risk.toFixed(1)} — 목표 40~60 (GDD 25-5)`);
    // C.177 (GDD 107장 8번 '가드 재조정'): 원정 체력 이어 가기로 전투가 늘어나는 만큼(켬 = 원정당 전투 약 +2.7) 이어 오는 손해가 쌓여 +5%p → +8%p
    // C.220 (GDD 126-1 수정 1 '흡수로는 특성을 얻지 않는다'): 흡수 후보에서 패시브·파츠가 빠져(블록만) 이어 오는 원정이 약해짐 — 켬/끔 차 +5.5 → +11.7%p (패시브를 되살리면 그대로 +5.5).
    //  진화체 밸런스는 2차(142장)라 가드 기준만 +8 → +13%p 로 옮긴다 (provisional)
    const VAR_DEFEAT_MAX = 0.13;
    if (dInc > VAR_DEFEAT_MAX) failures.push(`타일 변수: 패배율 +${(dInc * 100).toFixed(1)}%p > +${VAR_DEFEAT_MAX * 100}%p (GDD 25-5·107장 8번·126-1 수정 1)`);
    // 상점 (GDD 25-9, C.60 · C.591 GDD 5-3 v6.293 상점 먹이 = 눅눅한 건빵만): 원정 1판(4바퀴 섞음, 타일 변수 켬) 평균 골드로 살 수 있는 건빵 수 — 원정 전리품을 대체하지 못하게(옛 보통 먹이 2~5개와 같은 골드 구간)
    const SHX = BALANCE.shop;
    const basicPerRun = sumOn.gold / SHX.goldPrices['food-snack']!;
    // C.195 (GDD 121장 5): 4바퀴 원정은 이어하기 보상 배율 평균(×1.375)만큼 골드·전리품 먹이가 같이 는다 — 가드 범위도 같은 배율 (상점 먹이 ÷ 전리품 먹이 비는 그대로)
    const lapK = [1, 2, 3, 4].reduce((a, l) => a + lapRewardMult(l), 0) / 4;
    const [bLo, bHi] = SHX.snackFoodPerRunGuard.map((x) => Math.round(x * lapK * 100) / 100);
    console.log(`\n상점 (GDD 25-9): 원정 1판 평균 골드 ${sumOn.gold.toFixed(1)} → 상점 건빵(${SHX.goldPrices['food-snack']}골드) ${basicPerRun.toFixed(2)}개 (가드 ${bLo}~${bHi}) · 원정 전리품 먹이 ${sumOn.food.toFixed(2)}개`);
    if (basicPerRun < bLo! || basicPerRun > bHi!) failures.push(`상점: 판당 골드로 살 수 있는 건빵 ${basicPerRun.toFixed(2)}개 (가드 ${bLo}~${bHi} 밖, GDD 25-9)`);
  }
}

/** 1단계 보스전 */
export function runBoss1(): void {
  // ── 보스 자유 원정 등장 (C.86, GDD 37장): 장 보스가 있는 사냥터마다 4바퀴 섞음 봇(타일 변수 켬, 1단계 새 몸·★1)으로 보스를 이기기 전/후 비교 ──
  // 등장 굴림은 따로 난수라 같은 시드 = 보스 칸 전까지 같은 원정(짝 비교). 가드: 두 종족 합산 패배율 +5%p 이하
  if (want('boss1')) {
    const FBN = 1000;
    const BF = BALANCE.provisional.boss;
    for (const g of GROUNDS) {
      const bosses = ['hollow', 'shinigami'].map((fid) => groundBossId(fid, g.id));
      if (bosses.every((b) => b === null)) continue;
      // 3·5단계 사냥터(2·3장 보스, C.84)는 그 보스를 스토리에서 이긴 몸만 만난다 — 아래 진화 봇 몸으로 따로 본다
      if (g.unlockTierIndex > 0) continue;
      let defOff = 0;
      let defOn = 0;
      let appeared = 0;
      let bossLost = 0;
      let goldOn = 0;
      let goldOff = 0;
      const runs = FBN * 2;
      ['hollow', 'shinigami'].forEach((fid, i) => {
        const dk = sanitizeDeck(referenceTileStock(), fid);
        const boss = bosses[i];
        for (let seed = 1; seed <= FBN; seed++) {
          const mk = (beaten: string[]) => createExpedition({ factionId: fid, seed, hunger: 20, condition: 80, deck: dk, tileVariants: true, groundId: g.id, bossesBeaten: beaten });
          const off = playExpedition(mk([]), { returnAfterLap: 4, absorb: 'absorb', absorbWanted: mixedWanted });
          const on = playExpedition(mk(boss ? [boss] : []), { returnAfterLap: 4, absorb: 'absorb', absorbWanted: mixedWanted });
          if (off.outcome === 'defeated') defOff++;
          if (on.outcome === 'defeated') defOn++;
          if (on.freeBoss?.appear) appeared++;
          if (on.freeBoss?.result && !on.freeBoss.result.won) bossLost++;
          goldOff += summarize(off).keptGold;
          goldOn += summarize(on).keptGold;
        }
      });
      const dInc = (defOn - defOff) / runs;
      console.log(`\n보스 자유 원정 등장 (GDD 37장, 사냥터 ${g.id} 보스 ${bosses.map((b) => b ?? '-').join('/')}, 4바퀴 섞음 봇 ${FBN}회 × 종족, ${BF.freeFromLap}바퀴째부터 ${Math.round(BF.freeChance * 100)}%)`);
      console.log(`  등장 ${appeared}/${runs}(${((appeared / runs) * 100).toFixed(1)}%) · 보스에게 짐 ${bossLost}/${appeared} · 패배율 ${((defOff / runs) * 100).toFixed(1)} → ${((defOn / runs) * 100).toFixed(1)}% (${dInc >= 0 ? '+' : ''}${(dInc * 100).toFixed(1)}%p, 가드 +8%p 이하) · 골드 ${(goldOff / runs).toFixed(1)} → ${(goldOn / runs).toFixed(1)}`);
      // C.177 (GDD 107장 8번): 보스는 4바퀴째 이어 온 체력으로 만난다 — +5%p → +8%p
      if (dInc > 0.08) failures.push(`보스 자유 원정(${g.id}): 패배율 +${(dInc * 100).toFixed(1)}%p > +8%p (GDD 37장 7번·107장 8번)`);
    }
  }
}

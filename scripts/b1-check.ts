// B-1 밸런스 점검 보조 (C.69, GDD 13장 B-1): npm run balance 가 다루지 않는 세 가지를 잰다.
//  ① (옛 스토리 1장 측정 — C.734 옛 스토리 삭제로 뺌)
//  ② 골드 경제: 종족별 4바퀴 섞음 봇 원정 1판 순수입(상인 지출·패배 상실 포함) → 상점 품목마다 몇 판이면 사는지 표
//  ③ 진화 속도: 단계별 걸음 기준을 원정 1회 평균 걸음으로 나눈 "원정 수" (2-3 목표 8~12 와 20-5 레벨 디자인 1.5/2.5/3/4.5 비교)
// 실행: npx vite-node scripts/b1-check.ts [--quick]
import { BALANCE, BALANCE_VERSION } from '../src/config/balance';
import { playCombatHuman } from '../src/engine/combat';
import { createExpedition, playExpedition, type ExpeditionState } from '../src/engine/expedition';
import { newSaveData, nextRunId, recordExpedition, sanitizeDeck, type SaveData } from '../src/game';

/** 봇의 보상 타일 목록 (C.140: 게임은 덱이 없어졌다 — GDD 85장 11번. 점검 기준을 바꾸지 않으려고 봇만 옛 '덱' 규칙(8장, 뽑은 타일 추가)을 들고 다닌다) */
const botDecks = new WeakMap<object, string[]>();
const botDeck = (tiles: SaveData['tiles'], fid: string): string[] => sanitizeDeck({ collection: tiles.collection, deck: botDecks.get(tiles) ?? [] }, fid);

const quick = process.argv.includes('--quick');
const SEEDS = quick ? 20 : 60;
const FACTIONS = ['hollow', 'shinigami'] as const;
const human = (b: Parameters<typeof playCombatHuman>[0]) => void playCombatHuman(b);
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

console.log(`B-1 점검 (밸런스 버전 ${BALANCE_VERSION}, 봇 ${SEEDS}명/종족)`);

function restNest(save: SaveData): void {
  save.nest.hunger = BALANCE.provisional.nest.startHunger;
  save.nest.condition = BALANCE.provisional.nest.startCondition;
  save.nest.weakened = false;
}

function freeRun(save: SaveData, seed: number): ExpeditionState {
  restNest(save);
  const e = playExpedition(
    createExpedition({
      factionId: save.factionId, seed, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition,
      deck: botDeck(save.tiles, save.factionId), risk: save.nest.risk, build: save.build, evolution: save.evolution,
      tileVariants: true, gold: save.shared.tradeCoins,
    }),
    { returnAfterLap: 4, absorb: 'absorb', playBattle: human },
  );
  recordExpedition(save, e, 0);
  return e;
}

// ── ② 골드 경제 ──
{
  const N = quick ? 100 : 300;
  console.log(`\n골드 경제 (4바퀴 흡수 봇 ${N}판 × 종족, 타일 변수 켬, 사람형 봇 전투, 새 세이브 상태에서 1판씩 — 순수입 = 번 것 − 상인 지출 − 패배로 잃은 것)`);
  const perRun: Record<string, number> = {};
  for (const fid of FACTIONS) {
    let earned = 0;
    let net = 0;
    let spent = 0;
    let defeats = 0;
    let food = 0;
    for (let seed = 1; seed <= N; seed++) {
      const save = newSaveData(fid, seed * 7919);
      botDecks.set(save.tiles, botDeck(save.tiles, fid));
      const before = save.shared.tradeCoins;
      const e = freeRun(save, seed * 977);
      earned += e.goldLoot.filter((g) => g.amount > 0).reduce((a, g) => a + g.amount, 0);
      spent += -e.goldLoot.filter((g) => g.amount < 0).reduce((a, g) => a + g.amount, 0);
      net += save.shared.tradeCoins - before;
      if (e.outcome === 'defeated') defeats++;
      food += e.foodLoot.length;
    }
    perRun[fid] = net / N;
    console.log(`  ${fid.padEnd(9)} 번 골드 ${(earned / N).toFixed(1)} · 상인 지출 ${(spent / N).toFixed(1)} · 순수입 ${(net / N).toFixed(1)}/판 · 패배 ${pct(defeats / N)} · 먹이 전리품 ${(food / N).toFixed(1)}개`);
  }
  const SX = BALANCE.shop;
  console.log('  상점 골드 품목 (가격 / 원정 몇 판 — 호로 · 사신)');
  for (const [id, price] of Object.entries(SX.goldPrices)) {
    console.log(`    ${id.padEnd(16)} ${String(price).padStart(4)}골드  ${(price / perRun.hollow!).toFixed(1).padStart(5)}판 · ${(price / perRun.shinigami!).toFixed(1).padStart(5)}판`);
  }
  SX.deckSlotPrices.forEach((price, i) => console.log(`    ${`deck-slot+${i + 1}`.padEnd(16)} ${String(price).padStart(4)}골드  ${(price / perRun.hollow!).toFixed(1).padStart(5)}판 · ${(price / perRun.shinigami!).toFixed(1).padStart(5)}판`));
}

// ── ②-b 새 몸(1단계, 특성 없음)의 첫 원정 패배율: 바퀴 수 × 덱 타일을 놓는가(강적 소굴 포함) ──
{
  const N = quick ? 60 : 200;
  console.log(`\n첫 원정 패배율 (새 세이브 1단계, 사람형 봇, 흡수, 타일 변수 켬, ${N}판 × 종족) — 2-1 "대부분 3~4바퀴에서 귀환" 곡선 참고`);
  for (const fid of FACTIONS) {
    const cells: string[] = [];
    for (const place of [true, false]) {
      for (const laps of [2, 3, 4]) {
        let def = 0;
        for (let seed = 1; seed <= N; seed++) {
          const save = newSaveData(fid, seed * 7919);
          botDecks.set(save.tiles, botDeck(save.tiles, fid));
          const e = playExpedition(
            createExpedition({
              factionId: fid, seed: seed * 613 + laps, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition,
              deck: botDeck(save.tiles, fid), risk: save.nest.risk, build: save.build, evolution: save.evolution, tileVariants: true, gold: save.shared.tradeCoins,
            }),
            { returnAfterLap: laps, absorb: 'absorb', place, playBattle: human },
          );
          if (e.outcome === 'defeated') def++;
        }
        cells.push(`${laps}바퀴 ${pct(def / N)}`);
      }
    }
    console.log(`  ${fid.padEnd(9)} 덱 타일 놓음(강적 소굴 포함): ${cells.slice(0, 3).join(' · ')} / 안 놓음(야생 전투만): ${cells.slice(3).join(' · ')}`);
  }
}

// ── ③ 진화 속도 ──
{
  const N = quick ? 40 : 120;
  console.log(`\n진화 속도 (4바퀴 흡수 봇, 사람형 봇 전투, 새 세이브 ${N}판 × 종족): 원정 1회 걸음 → 단계별 기준 ${BALANCE.provisional.evolution.stepsNeeded.join('/')}칸을 원정 수로`);
  for (const fid of FACTIONS) {
    const steps: number[] = [];
    for (let seed = 1; seed <= N; seed++) {
      const save = newSaveData(fid, seed * 7919);
      botDecks.set(save.tiles, botDeck(save.tiles, fid));
      const e = freeRun(save, seed * 4241);
      steps.push(e.evolution.steps);
    }
    const s = avg(steps);
    const runs = BALANCE.provisional.evolution.stepsNeeded.map((n) => (n / s).toFixed(1));
    console.log(`  ${fid.padEnd(9)} 원정 1회 평균 ${s.toFixed(1)}칸 → 단계별 약 ${runs.join(' / ')}원정 (합 ${(BALANCE.provisional.evolution.stepsNeeded.reduce((a, b) => a + b, 0) / s).toFixed(1)}원정) — 20-5 레벨 디자인 1.5/2.5/3/4.5, 2-3 "진화 1단계 ≈ 런 8~12회"`);
  }
}

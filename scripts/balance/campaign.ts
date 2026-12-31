// 진화 봇 캠페인 — 그 단계에 갓 닿은 세이브(campaignFirstAt)를 만들어 뒤 구간이 쓴다

import { BALANCE } from '../../src/config/balance';
import { createExpedition, playExpedition, summarize, type ExpeditionState } from '../../src/engine/expedition';
import { FORM_TABLE, formName, formsOfTier } from '../../src/data/evolution';
import { isFailLine, MAX_TIER_INDEX, TIER_COUNT } from '../../src/engine/evolution';
import { newSaveData, nextRunId, recordExpedition, type SaveData } from '../../src/game';
import { buyShopItem } from '../../src/shop';
import { getFaction } from '../../src/data/factions';
import { createRng, nextFloat } from '../../src/engine/rng';
import { CHAPTERS } from '../../src/data/adventure';
import { DIFF_BIT } from '../../src/engine/adventure';
import { needCampaign } from './args';
import { failures } from './guards';
import { HUMAN_CONTINUE_HP, avg, botDeck, botDecks } from './common';

// ── 진화 (C.47, GDD 20-5): 걸음 수 진화. 흡수 봇이 4바퀴 원정을 반복하고, 둥지에 돌아올 때 걸음이 차 있으면 자동 진화한다 ──
// 목표(provisional, 마스터 레벨 디자인): 단계마다 약 1.5 / 2.5 / 3원정 (C.220 4단계 개편: 옛 4→5 4.5 삭제). 가드는 단계별 평균이 목표의 0.6~1.8배, 마지막 단계 도달 80% 이상(원정 MAX_RUNS 안)
export const CAMPAIGNS = 30;
export const MAX_RUNS = 40;
const STAGE_TARGET = [1.5, 2.5, 3];
type CampaignStats = { stageRuns: number[][]; /** C.220: 그 단계에서 실패형 줄기(망한 진화체)가 아닌 봇만 — 가드용 */ stageRunsGuard: number[][]; finalRuns: number[]; formCounts: Record<number, Record<string, number>>; stepsPerRun: number[]; hidden: number; evolutions: number; finalDefeats: number[]; saves: SaveData[]; /** 그 단계(tierIndex)에 갓 닿은 순간의 세이브 사본 (사냥터 점검용) */ firstAt: Record<number, SaveData[]> };
/** 봇이 아란칼화 / 참백도 구상화를 깬 것으로 (C.220, GDD 126장 3 — 도전 승률은 story 구간이 따로 잰다 C.1008 — 여기 봇은 결과만): 레스렉시온/만해 (특성 칸은 C.226 151장 2 부터 4단계 진화 때) */
export function botAscend(save: SaveData): void {
  const e = save.evolution;
  if (e.ascended) return;
  e.ascended = true;
}
/** 첫 원정 튜토리얼 (C.120, GDD 67장): 새 세이브는 고정 길 1판(약한 적 1마리 → 튜토리얼 흡수 = 모든 능력치 +3)부터 */
export function botTutorialRun(save: SaveData, seed: number): void {
  const e = playExpedition(createExpedition({ factionId: save.factionId, seed, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition, deck: [], risk: save.nest.risk, build: save.build, evolution: save.evolution, tutorial: true }), { returnAfterLap: 1, absorb: 'absorb' });
  recordExpedition(save, e, 0);
  // C.848 첫 진화 관문(1챕터 보스 클리어): 이 측정들은 자유 원정 진화 곡선이라 1챕터를 깬 몸으로 시작한다 — 관문·1챕터 클리어율은 scripts/c736-story-chain.ts 가 잰다
  const gate = CHAPTERS[BALANCE.provisional.evolution.firstGateChapter - 1];
  const boss = gate?.stages[gate.stages.length - 1];
  if (boss) save.adventure.cleared[boss.id] = (save.adventure.cleared[boss.id] ?? 0) | DIFF_BIT.normal;
}
/** 타일 뽑기 봇 (C.120, GDD 64장 2번): 타일이 열렸으면 골드가 되는 만큼 상점 [타일 뽑기]를 하고, 덱에 빈 칸이 있으면 넣는다. 뽑은 수를 돌려준다 */
const botDraws = { count: 0, goldByTier: [[], [], [], []] as number[][], battleGoldByTier: [[], [], [], []] as number[][] };
function botBuyTiles(save: SaveData, seed: number): number {
  if (!save.tiles.unlocked) return 0;
  const rng = createRng(seed >>> 0);
  const f = getFaction(save.factionId);
  let n = 0;
  for (;;) {
    const r = buyShopItem(save, f, 'tile-draw', 0, () => nextFloat(rng));
    if (!r.ok || !r.tile) break;
    n++;
    const dk = botDecks.get(save.tiles) ?? [];
    if (dk.length < BALANCE.provisional.expedition.deckSize + save.shared.deckSlots) botDecks.set(save.tiles, [...dk, r.tile]);
  }
  botDraws.count += n;
  return n;
}
export function campaign(policy: { absorbWanted?: (seed: number) => (exp: ExpeditionState) => boolean; care?: 'good' | 'neglect'; stage?: number; factionId?: string } = {}): CampaignStats {
  const fid = policy.factionId ?? 'hollow';
  const out: CampaignStats = { stageRuns: [[], [], []], stageRunsGuard: [[], [], []], finalRuns: [], formCounts: { 2: {}, 3: {}, 4: {} }, stepsPerRun: [], hidden: 0, evolutions: 0, finalDefeats: [], saves: [], firstAt: {} };
  for (let seed = 1; seed <= CAMPAIGNS; seed++) {
    const save = newSaveData(fid, seed * 7919);
    botTutorialRun(save, seed * 1000);
    botDecks.set(save.tiles, botDeck(save.tiles, fid));
    let stageStart = 0;
    let defeats = 0;
    // 정책은 노리는 단계(stage, tierIndex)에서만 쓴다: 그 전에는 다 흡수해 특성을 모은다 (사람이 노리는 방식)
    const pick = policy.absorbWanted?.(seed);
    const wanted = pick ? (exp: ExpeditionState) => (policy.stage === undefined || exp.evolution.tierIndex === policy.stage ? pick(exp) : true) : undefined;
    for (let run = 1; run <= MAX_RUNS; run++) {
      // 둥지에서 쉬고 먹인다 (패배 쇠약 해소). 돌보지 않는 봇은 허기·컨디션을 그대로 둔다
      if (policy.care !== 'neglect') {
        save.nest.hunger = 20;
        save.nest.condition = 80;
        save.nest.weakened = false;
      }
      const e = playExpedition(
        createExpedition({
          factionId: fid, seed: seed * 1000 + run, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition,
          deck: botDeck(save.tiles, fid), risk: save.nest.risk, build: save.build, evolution: save.evolution, tilesLocked: !save.tiles.unlocked,
        }),
        { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb', ...(wanted ? { absorbWanted: wanted } : {}) },
      );
      const goldBefore = save.shared.tradeCoins;
      if (save.evolution.tierIndex < MAX_TIER_INDEX) out.stepsPerRun.push(e.evolution.steps - save.evolution.steps); // 마지막 단계는 걸음을 세지 않는다
      if (save.evolution.tierIndex < MAX_TIER_INDEX && e.outcome === 'defeated') defeats++;
      const tier = save.evolution.tierIndex;
      const failLine = isFailLine(save.evolution);
      const r = recordExpedition(save, e, 0);
      botDraws.goldByTier[tier]!.push(save.shared.tradeCoins - goldBefore);
      botDraws.battleGoldByTier[tier]!.push(summarize(e).keptGold);
      botBuyTiles(save, seed * 7 + run);
      if (r?.ok) {
        out.evolutions++;
        out.stageRuns[tier]!.push(run - stageStart);
        if (!failLine) out.stageRunsGuard[tier]!.push(run - stageStart);
        stageStart = run;
        if (tier === MAX_TIER_INDEX - 1) {
          out.finalRuns.push(run);
          out.finalDefeats.push(defeats);
          // C.220 (GDD 126장 3): 마지막 단계에 닿으면 봇은 아란칼화/참백도 구상화를 깬 것으로 — 옛 5단계 몸처럼 레스렉시온/만해·특성 칸 +1 로 뒤 구간(등급전·탑·해방)을 잰다
          botAscend(save);
        }
        out.formCounts[r.form.tier]![r.form.id] = (out.formCounts[r.form.tier]![r.form.id] ?? 0) + 1;
        if (r.form.hidden) out.hidden++;
        (out.firstAt[save.evolution.tierIndex] ??= []).push(structuredClone(save));
      }
    }
    out.saves.push(save);
  }
  return out;
}
const stageNames = ['1→2', '2→3', '3→4'];
export let campaignSaves: SaveData[] = [];
export let campaignFirstAt: Record<number, SaveData[]> = {};
/** C.220 (GDD 126장 4): 가드에 쓰는 그 단계 몸 — 1~3단계는 실패형 줄기(망한 진화체)를 뺀다(옛 구조에선 4단계부터라 1~3단계 가드에 없던 갈래). 4단계는 옛 구조처럼 전부 */
/** 그 단계에 닿은 봇 수 (실패형 줄기 포함 — 도달 가드용) */
function reachedAt(tier: number): number {
  return (campaignFirstAt[tier] ?? []).length;
}
/** 도달 가드: 1단계(새 몸)는 그 몸 수, 그 밖에는 그 단계에 닿은 봇 수 */
export function reachedOr(tier: number, bodies: readonly SaveData[]): number {
  return tier === 0 ? bodies.length : reachedAt(tier);
}
export function guardBodies(tier: number): SaveData[] {
  const all = campaignFirstAt[tier] ?? [];
  return tier < MAX_TIER_INDEX ? all.filter((b) => !isFailLine(b.evolution)) : all;
}
export let campaignFinalRuns: number[] = [];
export let campaignFinalDefeats: number[] = [];

/** 캠페인을 돌리고 단계별 원정 수·도달률 가드 */
export function runCampaign(): void {
  if (needCampaign) {
    const st = campaign();
    campaignSaves = st.saves;
    campaignFirstAt = st.firstAt;
    campaignFinalRuns = st.finalRuns;
    campaignFinalDefeats = st.finalDefeats;
    console.log(`\n진화 (흡수 봇 ${CAMPAIGNS}명 × 4바퀴 원정 최대 ${MAX_RUNS}회, 귀환 때 자동 진화) — 필요 걸음 ${BALANCE.provisional.evolution.stepsNeeded.join('/')}칸 (숨김)`);
    console.log(`  원정 1회 평균 ${avg(st.stepsPerRun).toFixed(1)}칸 (최소 ${Math.min(...st.stepsPerRun)} · 최대 ${Math.max(...st.stepsPerRun)})`);
    // C.120 (GDD 64·67장): 첫 원정 튜토리얼 1판 → 타일 0장 시작 → 첫 진화 3장 → 상점 타일 뽑기(골드가 되는 만큼)
    const TDp = BALANCE.provisional.tileDraw.price;
    const tutOk = st.saves.filter((x) => (x.runLog.tutorialRewards ?? []).length === 1 && x.runLog.runs[0]?.tutorial === true && x.runLog.absorbs.length > 0).length;
    const goldLine = (by: number[][]) => by.map((g, i) => (g.length ? `${i + 1}단계 ${avg(g).toFixed(0)}` : '')).filter(Boolean).join(' · ');
    console.log(`  첫 원정 튜토리얼 통과 ${tutOk}/${st.saves.length} · 타일 뽑기 ${botDraws.count}회(가격 ${TDp})`);
    console.log(`  원정 1회(4바퀴) 골드 = 전투 ${goldLine(botDraws.battleGoldByTier)} / 먹이 넘침 포함 ${goldLine(botDraws.goldByTier)} → 2단계 전투 골드로 뽑기 1회 = 원정 ${(TDp / Math.max(1, avg(botDraws.battleGoldByTier[1]!))).toFixed(1)}회`);
    if (tutOk !== st.saves.length) failures.push(`첫 원정 튜토리얼: 통과 ${tutOk}/${st.saves.length}`);
    const unlockedAll = st.saves.filter((x) => x.evolution.tierIndex >= 1).every((x) => x.tiles.unlocked && (x.tiles.collection['prey-nest-a'] ?? 0) >= 1);
    if (!unlockedAll) failures.push('첫 진화 시작 타일: 진화한 세이브 중 타일이 안 열린 세이브가 있다');
    console.log('  단계(진화)   도달 인원  평균 원정  목표   최소  최대   (그 단계 시작부터 센 원정 수)');
    st.stageRuns.forEach((rs, i) => {
      // C.220 (GDD 126장 4): 망한 진화체(3단계 실패형 줄기)는 일부러 약한 갈래 — 옛 구조에선 4단계부터라 1~3단계 가드에 없었다. 가드는 그 단계가 실패형 줄기가 아닌 봇만(전체는 참고 출력)
      const gs = st.stageRunsGuard[i] ?? rs;
      console.log(`  ${stageNames[i]}단계      ${String(rs.length).padStart(2)}/${CAMPAIGNS}     ${avg(rs).toFixed(1).padStart(5)}   ${String(STAGE_TARGET[i]).padStart(4)}   ${String(rs.length ? Math.min(...rs) : '-').padStart(3)}   ${String(rs.length ? Math.max(...rs) : '-').padStart(3)}   (실패형 줄기 빼면 ${gs.length}명 ${avg(gs).toFixed(1)})`);
      const m = avg(gs);
      if (rs.length < CAMPAIGNS * 0.8) failures.push(`진화: ${stageNames[i]}단계 도달 ${rs.length}/${CAMPAIGNS} < 80% (원정 ${MAX_RUNS}회 안)`);
      else if (m < STAGE_TARGET[i]! * 0.6 || m > STAGE_TARGET[i]! * 1.8) failures.push(`진화: ${stageNames[i]}단계 평균 ${m.toFixed(1)}원정 (실패형 줄기 제외, 목표 ${STAGE_TARGET[i]}의 0.6~1.8배 밖)`);
    });
    console.log(`  ${TIER_COUNT}단계 도달 ${st.finalRuns.length}/${CAMPAIGNS} · 평균 ${avg(st.finalRuns).toFixed(1)}번째 원정 · 히든 ${st.hidden}/${st.evolutions}회`);
    { // C.798 (GDD 8-7): 진화체 메인 블록 = 1번 칸 잠금 — 진화 판정이 가진 블록 전부라도 그 고유 블록을 안 가진 채 진화하면 1개 지급(참고 지표, 가드 없음)
      const recs = st.saves.flatMap((sv) => sv.runLog.tiers.evolutions).filter((r) => r.formMain);
      const granted = recs.filter((r) => r.formMain!.granted).length;
      console.log(`  메인 블록 잠금 ${recs.length}회 중 지급 ${granted}회(${recs.length ? Math.round((granted / recs.length) * 100) : 0}%) — 나머지는 가진 블록을 1번 칸으로`);
    }
    console.log(`  진화체 분포 (총 진화 ${st.evolutions}회)`);
    for (const tier of [2, 3, 4]) {
      const counts = st.formCounts[tier]!;
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      const top = sorted.map(([id, n]) => `${formName(FORM_TABLE.find((f) => f.id === id)!, 'hollow')} ${n}`).slice(0, 8).join(' · ');
      console.log(`    ${tier}단계 ${sorted.length}/${formsOfTier(tier).length}종: ${top}`);
    }
  }
}

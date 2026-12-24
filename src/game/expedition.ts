// 원정이 끝났을 때 정산 — recordExpedition 과 드롭·펫·장비·보스 첫 처치

import { BALANCE } from '../config/balance';
import { applyExpeditionEnd, collapseNest } from '../engine/nest';
import { buildRunRecord, summarize, petLapsOf, isTimeOver, type ExpeditionState } from '../engine/expedition';
import { canEvolve, cloneEvolution, evTotal, recordEvolutionBreakthrough, recordEvolutionCollapsedReturn, recordEvolutionHunterRun, type EvolveResult } from '../engine/evolution';
import { transcendShardsOfBattles } from '../engine/transcendKit';
import { abilitySlotCount, cloneLoadout, newAbilityLoadout } from '../engine/evolution';
import { absorbModeOf } from '../engine/runLog';
import { HOGYOKU_TRACK_IDS } from '../engine/transcend';
import { markGuideDone, queueGuide } from '../engine/tutorial';
import { STAT_IDS, type Stats } from '../data/schema';
import { addFood, settleFood } from '../engine/food';
import type { FoodId } from '../engine/faction';
import { settleEndless } from '../engine/endless';
import { settleStageClear } from '../engine/adventure';
import { addTrainingTicket } from '../engine/training';
import { noteEnemyAbsorb, noteEnemyBattle, whereGround } from '../engine/enemyDex';
import { isBossId } from '../data/bosses';
import { gainHogyokuMaterial } from '../engine/hogyokuMaterials';
import { gainEngrave } from '../weapon';
import { grantGear, sellGold } from '../engine/gear';
import { isGearItemKind } from '../data/gear';
import { getStage } from '../data/adventure';
import { addPetLaps, grantPet } from '../engine/pet';
import { storeConsumable } from '../shop';
import { settleMatFinds } from '../smith';
import { getMazeDungeon } from '../data/maze';
import type { SaveData } from './types';
import { cloneBuildOf } from './util';
import { rememberMaze } from './account';
import { settleStreak } from './tracks';
import { checkBlankBlock } from './blankBlock';
import { logVital } from './runLogs';
import { isTutorialAbort, tutorialInProgress } from './tutorial';
import { gearUnlocked, weaponUnlocked } from './unlocks';
import { checkTrackOpen, rollHogyokuDrops } from './hogyoku';
import { checkTitles, wornTitleRec } from './records';
import { grantStageGear } from './special';
import { evolutionReady, evolveAfterReturn, firstEvolutionGated } from './evolution';
import { settleWanderer } from './wanderer';

/** 귀환 정산 선택: holdEvolution = 진화 기준에 닿았어도 여기서 진화하지 않고 연출 차례(evolution.pending)만 남긴다 — 화면이 진화 연출을 틀고
 *  끝나면 evolveAfterReturn, 3번 터치 취소면 cancelEvolution 을 부른다 (GDD 8-5 v6.254, C.568). 튜토리얼 중이면 차례 없이 바로 진화(연출은 터치 취소 없음) */
export interface RecordExpeditionOptions {
  holdEvolution?: boolean;
}

/** 미로 타일 = 소모품 (GDD 6-17 v6.314 사용자 "모험에 쓰면 그냥 사라지게 해", C.611): 출발 전 골라 간 타일(exp.branch.picked)을 가방 타일(tiles.collection)에서 1장씩 뺀다.
 *  출발하는 순간 쓴 것으로 — 이벤트 칸을 밟았는지·자동 모드와 무관. 쓴 것을 돌려준다(런 로그 map.picked 가 같은 값) */
export function spendBranchTiles(save: Pick<SaveData, 'tiles'>, exp: Pick<ExpeditionState, 'branch'>): string[] {
  const picked = exp.branch?.picked ?? [];
  const col = save.tiles.collection;
  const used: string[] = [];
  for (const id of picked) {
    if ((col[id] ?? 0) <= 0) continue;
    col[id] = (col[id] ?? 0) - 1;
    if (col[id] === 0) delete col[id];
    used.push(id);
  }
  return used;
}

/** 보급 칸 정산 (튜토리얼 미로 — GDD 13-2 v6.313, C.611): 밟은 보급 칸이 있으면 던전 데이터 supply 를 가방으로. 물건·먹이마다 이미 그 개수만큼 가졌으면 안 준다
 *  (사용자 "어느길로 가도 그 튜토리얼에서 쓰이는 먹이랑 구급상자 있잖아. 그거 줘" — 13-5 회복 안내 지급은 이미 가졌으면 건너뜀). 준 것을 돌려준다 */
export function grantMazeSupplies(save: SaveData, map: { dungeon?: string; supplies?: number } | undefined): { items: [string, number][]; food: [FoodId, number][] } {
  const out = { items: [] as [string, number][], food: [] as [FoodId, number][] };
  if (!map?.dungeon || !map.supplies) return out;
  const sup = getMazeDungeon(map.dungeon)?.supply;
  if (!sup) return out;
  for (const [id, n] of Object.entries(sup.items)) {
    const add = n - (save.shared.items[id] ?? 0);
    if (add > 0) {
      storeConsumable(save, id, add);
      out.items.push([id, add]);
    }
  }
  for (const [id, n] of Object.entries(sup.food) as [FoodId, number][]) {
    const add = n - (save.shared.food[id] ?? 0);
    if (add > 0) out.food.push([id, addFood(save.shared.food, id, add)]);
  }
  return out;
}

/** 끝난 원정을 세이브에 반영: 전투 기록·런 기록, 보존된 타일을 보유에 더함, 둥지 상태 갱신.
 *  진화 타이밍(걸음 수)에 닿았으면 둥지에 돌아온 그 순간 상태로 자동 진화한다 (GDD 20-5 v4.1, 패배로 돌아와도). 진화했으면 그 결과를 돌려준다(화면이 연출).
 *  opts.holdEvolution 이고 물어도 되는 때면(GDD 8-5) 진화하지 않고 null — evolutionChoicePending 이 true 가 된다 */
export function recordExpedition(save: SaveData, exp: ExpeditionState, nowMs: number = Date.now(), opts: RecordExpeditionOptions = {}): EvolveResult | null {
  const log = save.runLog;
  log.battles.push(...exp.battles);
  log.runs.push({ ...buildRunRecord(exp), ...wornTitleRec(save), gender: save.gender, ...(save.name ? { name: save.name } : {}) });
  // 고정 던전 기억 (GDD 6-17 ⑫·⑪, C.609): 간 칸 · 체크포인트에서 귀환했으면 거기서 이어 감
  rememberMaze(save, log.runs[log.runs.length - 1]!.map);
  grantMazeSupplies(save, log.runs[log.runs.length - 1]!.map); // 보급 칸 (튜토리얼 미로 — C.611)
  // 적 도감 (GDD 200장 3·4): 치른 전투마다 만남 +1, 이겼으면 잡은 수 +1 (일반·강적·보스 모두). 처음 만난 곳 = 이 원정의 사냥터
  for (const b of exp.battles) noteEnemyBattle((save.enemyDex ??= {}), b.enemyId, b.won, whereGround(exp.groundId), nowMs);
  for (const a of exp.absorbRecords) noteEnemyAbsorb(save.enemyDex, a.enemyId, absorbModeOf(a), nowMs); // 흡수 종류별 횟수 (200장 9)
  log.absorbs.push(...exp.absorbRecords);
  // 첫 원정 튜토리얼 (GDD 67장 3·4번): 흡수 기록 대신 '튜토리얼 보상'으로 따로, 방에서 다음 할 일 안내를 띄울 차례로
  // 튜토리얼 [포기](endReason abort — C.862, 옛 C.835 [귀환]): 튜토리얼 완료로 치지 않는다 — 'first-run' 그대로, 보상·회복 안내 없음 → 다음 모험에서 다시 (provisional)
  const tutorialAbort = isTutorialAbort(exp);
  if (exp.tutorial && !tutorialAbort) {
    const r = exp.tutorialReward;
    if (r) (log.tutorialRewards ??= []).push({ at: nowMs, runId: exp.runId, factionId: exp.factionId, kind: 'first-absorb', enemyId: r.enemyId, element: r.element, ev: { ...r.ev }, tierIndex: exp.evolution.tierIndex });
    markGuideDone(save.help, 'first-run');
  }
  // 리스크 기록: 최고치, 폭주(호로화) 횟수, 돌파 후 생존(= 돌파하고도 귀환) 횟수 (GDD 9장)
  log.risk.peak = Math.max(log.risk.peak, exp.riskPeak);
  if (exp.breakthrough) {
    log.risk.breakthroughs++;
    if (exp.outcome === 'returned') log.risk.survivedBreakthroughs++;
  }
  // 속성 보너스 완성 기록(runLog.lineages)은 C.150 에 멈춤 — 같은 속성 3개 보너스 삭제 (GDD 94장 B 후속). 옛 기록 자리는 그대로 둔다
  // 전투 시간 초과 = 모험 실패 (C.767, GDD 6-18): 이 모험에서 받을 것 전부 없음 — 전리품·드롭·흡수(빌드·노력치·걸음)·펫 친밀도·무한 기록·영옥. 기록(런 로그·도감 만남)과 둥지 상태(리스크·허기·체력)는 남긴다
  const forfeit = isTimeOver(exp);
  // 붕옥 재료 사냥 드롭 (GDD 12-3 v6.015): 이 원정에서 이긴 전투마다 (+ 바퀴 변이 폭풍의 강적 추가분, GDD 25-5). 런 로그 slotLog.hogyokuMaterials 'hunt'
  const drops = forfeit ? null : rollHogyokuDrops(exp.battles, exp.runId, exp.bonusSoul ?? 0);
  if (drops) for (const id of HOGYOKU_TRACK_IDS) gainHogyokuMaterial(save, id, drops[id], 'hunt', nowMs);
  // 초월 조각 (GDD 12-4 v6.048, C.441): 초월자 트랙이 이긴 전투마다 일반 1·강적 3·보스 8 (승패 무관 — 이긴 전투만 셈). 런 로그 kitShards 'gain'
  if (!forfeit && save.transcendentId && exp.evolution.kit) {
    const shards = transcendShardsOfBattles(exp.battles.map((b) => ({ won: b.won, enemyClass: b.enemyClass, boss: isBossId(b.enemyId) })));
    if (shards > 0) {
      save.shared.transcendShards += shards;
      (save.runLog.kitShards ??= []).push({ at: nowMs, kind: 'gain', runId: exp.runId, amount: shards });
    }
    exp.transcendShards = shards;
  }
  // 먹이 전리품 (GDD 23-1): 지킨 먹이를 보유에 넣고(보관 상한 없음 — GDD v6.005), 그래도 하나도 없으면 간식 2개 (막힘 방지). 결과 화면이 exp.foodSettled 를 읽는다
  const sum = summarize(exp);
  exp.foodSettled = settleFood(save.shared.food, sum.keptFood, sum.lostFood);
  // 골드 (C.57): 번 것 − 상인에게 쓴 것 (패배하면 마지막 바퀴에 번 것은 잃는다)
  save.shared.tradeCoins = Math.max(0, save.shared.tradeCoins + sum.keptGold);
  // 시간 초과 실패 (C.767): 빌드·진화 사본을 합치지 않는다 — 떠날 때 그대로 (흡수한 블록·노력치·걸음 없음)
  if (!forfeit) {
    save.build = cloneBuildOf(exp.build);
    // 진화 상태: 원정 중 쌓인 걸음·흡수 속성·노력치·행동 기록을 합친다. 폭주(호로화)는 원정당 한 번 센다 (아란칼 행동 히든, GDD 20-5)
    const prevAbilities = save.evolution.abilities;
    save.evolution = cloneEvolution(exp.evolution);
    // 특성 보유·장착 (C.220): 원정 사본에 없으면(옛 원정 저장) 세이브 것을 그대로
    if (!save.evolution.abilities) save.evolution.abilities = prevAbilities ? cloneLoadout(prevAbilities) : { ...newAbilityLoadout(), slots: abilitySlotCount(save.rebirth.count, false) };
    if (exp.breakthrough) recordEvolutionBreakthrough(save.evolution);
    // 사냥꾼 조건 (GDD 126장 7, C.220): hunterLap 바퀴째 이상에서 강적을 hunterElites 마리 이상 쓰러뜨린 원정
    const HD = BALANCE.provisional.evolution.hidden;
    if (exp.battles.filter((b) => b.won && b.enemyClass === 'elite' && b.lap >= HD.hunterLap).length >= HD.hunterElites) recordEvolutionHunterRun(save.evolution);
  }
  for (const id of sum.kept) save.tiles.collection[id] = (save.tiles.collection[id] ?? 0) + 1;
  // 놓지 않고 남은 획득 타일은 이미 보유에 들어 있다 — 덱이 없어져(C.140) 따로 넣을 곳이 없다
  if (!forfeit) { // 시간 초과 실패 (C.767): 펫·장비·각인석·출정품·재료 드롭 없음
    settlePets(save, exp, nowMs);
    settleGear(save, exp, nowMs);
    settleEngraves(save, exp, nowMs);
    settleSortieFinds(save, exp);
    settleMatFinds(save, exp.matFinds ?? [], exp.runId, nowMs); // 장비 재료 (C.663)
  }
  settleWanderer(save, nowMs);
  const end = applyExpeditionEnd(save.nest, exp, nowMs);
  // 돌봄 상태 (GDD 102장·9장): 패배 = 쓰러짐, 귀환으로 풀린 쇠약·피곤
  if (end.collapsed) logVital(save, { at: nowMs, kind: 'collapse', cause: 'defeat', runId: exp.runId });
  if (end.died) logVital(save, { at: nowMs, kind: 'death', ...(summarize(exp).outcome === 'defeated' ? { cause: 'defeat' as const } : {}), runId: exp.runId });
  for (const st of end.recovered) logVital(save, { at: nowMs, kind: 'recover', status: st, runId: exp.runId });
  // 빈사로 귀환 (GDD 8-5 v6.164 혈 진화 조건, C.532): 정산 뒤 둥지가 빈사(져서 빈사가 됐거나 빈사로 떠나 빈사로 돌아옴) — 그 단계 기록 +1 · 런 기록 collapsedReturn.
  // 튜토리얼 빈사(아래)·사망은 세지 않는다
  if (save.nest.collapsed && !save.nest.dead && !exp.tutorial) {
    recordEvolutionCollapsedReturn(save.evolution);
    const run = log.runs[log.runs.length - 1];
    if (run && run.runId === exp.runId) run.collapsedReturn = true;
  }
  // 튜토리얼 회복 안내 (GDD 123장 5 수정 v5.280, C.199): 첫 원정을 마치면 빈사로 복귀 → 방에서 회복 안내(recover). '다음 할 일'은 그 안내를 마친 뒤 (recoverTutorial.recoverFeed)
  if (exp.tutorial && !tutorialAbort && !save.nest.dead) {
    if (collapseNest(save.nest, nowMs)) logVital(save, { at: nowMs, kind: 'collapse', cause: 'tutorial', runId: exp.runId });
    queueGuide(save.help, 'recover');
  }
  // 수련권 (GDD 216장 1·3, C.354): 귀환 지급은 없다 — 이 원정에서 강적·보스를 잡아 나온 수련권(ticketFinds)을 승패 무관 더하고 런 로그에 남긴다. 개수 제한 없음
  if (!forfeit) settleTrainingTickets(save, exp, nowMs); // 시간 초과 실패 (C.767): 수련권도 없음
  save.activeExpedition = null;
  save.lastScreen = 'room';
  // 연속 클리어 (GDD 32-1 10번): 자유 원정 귀환 +1 / 패배 0 — 스테이지 모험은 연속 클리어 없음(C.678, GDD 6-9 v6.405)
  if (!exp.stage) settleStreak(save, exp);
  // 스테이지 클리어 (C.678, GDD 6-1 v6.405): 목적지 보스를 쓰러뜨리고 귀환(map-clear) = 클리어 — 기록·영옥(노멀·어려움 첫 클리어 각 1)·다음 스테이지 열림
  // 무한 모험 (C.738, GDD 6-18): 귀환·쓰러짐 모두 기록 — 난이도별 최고 바퀴·보스 · 첫 '깸' 영옥 (C.751 난이도 잠금 없음). 스테이지 클리어·마지막 스테이지는 안 건드린다
  // 시간 초과 실패 (C.767): 최고 바퀴·보스 기록·첫 '깸' 영옥 갱신 없음
  if (exp.stage?.mode === 'endless') {
    if (!forfeit) {
      const r = settleEndless(save.endless, exp.stage.level ?? 1, exp.stage.run ?? 1, exp.stage.bossKills ?? 0);
      save.shared.jade += r.jade;
      exp.endlessSettled = r;
    }
  } else if (exp.stage) {
    save.adventure.last = { stage: exp.stage.id, diff: exp.stage.diff };
    // 끝방 보스 확률 = 이번 모험 안의 바퀴 수 (v6.463) — 모험 사이에 남기는 회차는 없다
    if (exp.endReason === 'map-clear') {
      const r = settleStageClear(save.adventure, exp.stage.id, exp.stage.diff);
      if (r) {
        save.shared.jade += r.jade;
        // 챕터 보스 스테이지 어려움 첫 클리어 = 영웅 장신구 1개 (C.712, balance adventure.hardBossFirstGear — 가득이면 판 골드)
        if (r.firstClear && exp.stage.diff === 'hard' && getStage(exp.stage.id)?.kind === 'boss' && gearUnlocked(save)) r.gear = grantStageGear(save, exp.seed, nowMs);
        exp.stageSettled = r;
        const run = log.runs[log.runs.length - 1];
        if (run && run.runId === exp.runId) run.stageClear = { first: r.firstClear, jade: r.jade, ...(r.opened ? { opened: r.opened } : {}) };
      }
      // 스토리 모험 3챕터 보스 첫 처치면 붕옥 등장 + 두 번째 트랙 (C.734 — 옛 '스토리 전부 클리어')
      checkTrackOpen(save, nowMs);
    }
  }
  // 모험 보스 (GDD 37장 → C.734 스토리 모험 끝방 보스): 도감 처치 수·런 로그·첫 처치 영옥 (골드·잔치는 원정 전리품으로 이미 들어왔다)
  settleFreeBoss(save, exp, nowMs);
  if (!forfeit) checkBlankBlock(save, exp, nowMs);
  checkTitles(save, 'expedition', nowMs);
  if (!canEvolve(save.evolution) || firstEvolutionGated(save)) return null;
  // 진화 연출 취소·배제 (GDD 8-5 v6.254, C.568): 마지막 취소 뒤 둥지로 돌아온 원정 수(패배 포함, 튜토리얼 제외 — 특수던전은 이 정산을 거치지 않는다).
  // 배제를 뺀 후보가 없는데 forceAfterRuns 번째 귀환이면 배제를 풀고 그 순간 판정으로 강제 진화(터치 취소 없음)
  const ev = save.evolution;
  let forced = false;
  if ((ev.excluded?.length ?? 0) > 0) {
    if (!exp.tutorial) ev.cancelRuns = (ev.cancelRuns ?? 0) + 1;
    if (!evolutionReady(save, exp) && (ev.cancelRuns ?? 0) >= BALANCE.provisional.evolution.cancel.forceAfterRuns) {
      delete ev.excluded;
      delete ev.cancelRuns;
      forced = true;
    }
  }
  if (!evolutionReady(save, exp)) return null; // 배제된 진화체뿐 — 다른 진화체 조건을 채울 때까지 연출 없음
  // 화면이 연출을 튼다 — 여기서는 진화하지 않고 차례만 세이브에 남긴다(연출 도중 껐다 켜도 방에서 다시 튼다, 공짜 취소 막음). 튜토리얼 중이면 바로 진화
  if (opts.holdEvolution && !exp.tutorial && !tutorialInProgress(save)) {
    ev.pending = { hunger: exp.hunger, condition: exp.condition, runId: exp.runId, ...(forced ? { forced: true } : {}) };
    return null;
  }
  return evolveAfterReturn(save, exp, nowMs);
}

/** 원정에서 나온 수련권 정산 (GDD 216장 1·3): 수련권 + 런 로그 trainingTickets */
function settleTrainingTickets(save: SaveData, exp: ExpeditionState, nowMs: number): void {
  for (const f of exp.ticketFinds ?? []) {
    addTrainingTicket(save.training);
    (save.runLog.trainingTickets ??= []).push({ at: nowMs, factionId: save.factionId, source: 'expedition', from: f.from, enemyId: f.enemyId, runId: exp.runId, lap: f.lap });
  }
}

/** 펫 정산 (GDD 90장): 바퀴 끝 보상 펫을 보관함에(이미 가졌으면 골드), 데리고 간 펫에 마친 바퀴를 친밀도로. 런 로그 pets */
function settlePets(save: SaveData, exp: ExpeditionState, nowMs: number): void {
  const ps = save.shared.pets;
  const log = save.runLog.pets;
  for (const f of exp.petFinds ?? []) {
    if (grantPet(ps, f.petId, nowMs)) log.push({ at: nowMs, factionId: save.factionId, kind: 'get', petId: f.petId, source: 'lap', runId: exp.runId });
    else {
      const gold = BALANCE.provisional.pets.dupGold;
      save.shared.tradeCoins += gold;
      log.push({ at: nowMs, factionId: save.factionId, kind: 'dupGold', petId: f.petId, runId: exp.runId, gold });
    }
  }
  if (exp.pet) petLaps(save, exp.pet.id, petLapsOf(exp), nowMs, exp.runId);
  if (exp.pet2) petLaps(save, exp.pet2.id, petLapsOf(exp), nowMs, exp.runId); // 2번째 칸 펫도 친밀도 (C.506)
}

/** 출정품 드롭 정산 (GDD 241-D 5): 원정에서 나온 출정품을 가방에(보유 상한 없음, C.651). 지고 와도 받는다(장비와 같이) */
function settleSortieFinds(save: SaveData, exp: ExpeditionState): void {
  for (const f of exp.sortieFinds ?? []) storeConsumable(save, f.id);
}

/** 각인석 정산 (GDD 9-1 v6.269, C.583): 원정에서 나온 각인석을 가방에(상한 없음, 지고 와도 받음). 런 로그 weapon stone */
function settleEngraves(save: SaveData, exp: ExpeditionState, nowMs: number): void {
  if (!weaponUnlocked(save)) return; // 무기 해금 전 = 각인석 없음 (C.840 — 원정 드롭 자체가 꺼져 있지만 옛 중간 저장까지 막는다)
  for (const f of exp.engraveFinds ?? []) gainEngrave(save, f.stone, 'drop', nowMs, { from: f.from, runId: exp.runId });
}

/** 장비 정산 (GDD 91장 2번): 원정에서 나온 장비를 보관함에(지고 와도 받음 — 펫과 같이). 가득이면 바로 판 골드. 런 로그 gear */
function settleGear(save: SaveData, exp: ExpeditionState, nowMs: number): void {
  if (!gearUnlocked(save)) return; // 장비 해금 전 = 장비 없음 (C.840)
  for (const f of exp.gearFinds ?? []) {
    const base = { at: nowMs, factionId: save.factionId, gearKind: f.roll.kind, grade: f.roll.grade, star: f.roll.star, ...(f.roll.legend ? { legend: f.roll.legend } : {}), source: 'drop' as const, from: f.from, runId: exp.runId, lap: f.lap };
    // 아이템이 아닌 종류(무기 — 형식 103 이전 원정 중간 저장에 남은 드롭, GDD 9-1 v6.269)는 판매가 골드로
    const it = isGearItemKind(f.roll.kind) ? grantGear(save.shared.gear, f.roll, nowMs) : null;
    if (it) save.runLog.gear.push({ ...base, kind: 'get', uid: it.uid });
    else {
      const gold = sellGold(f.roll);
      save.shared.tradeCoins += gold;
      save.runLog.gear.push({ ...base, kind: 'autoSell', gold });
    }
  }
}

/** 펫에 바퀴를 더하고 친밀도가 오르면 런 로그 level */
export function petLaps(save: SaveData, petId: string, laps: number, nowMs: number, runId?: number): void {
  const up = addPetLaps(save.shared.pets, petId, laps);
  if (up) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'level', petId, level: up.to, ...(runId !== undefined ? { runId } : {}) });
}

/** 노력치 n 을 지금 노력치 비율대로 나눈다 (노력치가 없으면 고르게). 소수는 큰 몫부터 1씩 */
function splitEv(ev: Stats, n: number): Partial<Record<(typeof STAT_IDS)[number], number>> {
  const total = evTotal(ev);
  const w = STAT_IDS.map((k) => (total > 0 ? ev[k] : 1));
  const sum = w.reduce((a, b) => a + b, 0);
  const raw = w.map((x) => (n * x) / sum);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  for (const i of raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i)) {
    if (left <= 0) break;
    out[i]!++;
    left--;
  }
  return Object.fromEntries(STAT_IDS.map((k, i) => [k, out[i]!]));
}

/** 모험 보스전 정산 (GDD 37장 4·6번 → C.734 스토리 모험 끝방 보스): 이기면 보스 도감 처치 수 +1, 런 로그 bossBattles 에 source "free"·원정 ★.
 *  보스 첫 처치(도감 처치 0 → 1)면 영옥 boss.reward.firstJade (옛 스토리 보스 첫 처치 영옥을 옮김). 칭호(보스 처치)는 칭호 평가가 런 로그로 준다 */
export function settleFreeBoss(save: SaveData, exp: ExpeditionState, nowMs: number = Date.now()): void {
  // 무한 모험은 바퀴마다 보스를 만난다 — 지난 바퀴 몫(past)까지 만난 순서대로 모두
  for (const br of [...(exp.freeBoss?.past ?? []), ...(exp.freeBoss?.result ? [exp.freeBoss.result] : [])]) settleBossResult(save, exp, br, nowMs);
}

function settleBossResult(save: SaveData, exp: ExpeditionState, br: NonNullable<NonNullable<ExpeditionState['freeBoss']>['result']>, nowMs: number): void {
  const dex = save.bossDex[br.bossId];
  const firstKill = br.won && !dex;
  if (br.won) save.bossDex[br.bossId] = { kills: (dex?.kills ?? 0) + 1, firstAt: dex?.firstAt ?? nowMs };
  if (firstKill && BALANCE.provisional.boss.reward.firstJade > 0) { // C.840: firstJade 0 — 모험에서 영옥 없음
    save.shared.jade += BALANCE.provisional.boss.reward.firstJade;
    exp.bossFirstJade = BALANCE.provisional.boss.reward.firstJade;
  }
  save.runLog.bossBattles.push({
    at: nowMs, runId: exp.runId, factionId: save.factionId, bossId: br.bossId, won: br.won, firstKill, durationSeconds: br.durationSeconds, phase: br.phase, seals: br.seals,
    lossReason: br.lossReason, tierIndex: exp.evolution.tierIndex, episode: null, source: 'free', difficulty: exp.difficulty,
  });
}

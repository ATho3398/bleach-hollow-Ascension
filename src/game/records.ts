// 칭호·등급전·승급(해방)·수련·탑 결과 기록

import { BALANCE } from '../config/balance';
import { currentStats, evCapFilled } from '../engine/evolution';
import { tryGetForm } from '../data/evolution';
import { pickLook } from '../engine/evolution/tierLook';
import type { RankBattleRecord } from '../engine/runLog';
import { applyChallenge, canChallenge, canRematch, holderRA, PLAYER_ID, rankUnlocked, rematchHolder, rematchResult, type ChallengeResult } from '../engine/rank';
import { RANK_HOLDERS } from '../data/ranks';
import { duelRuleOfHolder } from '../data/ranks/rules';
import { getFaction } from '../data/factions';
import { buildBattleRecord, elapsedSeconds, type CombatState } from '../engine/combat';
import { ASCENSION_FOE } from '../engine/ascensionTrial';
import { TITLES } from '../data/titles';
import { addTitleCounts, unlockTitles, type TitleCounts, type TitleTrigger } from '../engine/titles';
import { wornTitle } from '../titleWear';
import { STAT_IDS, type TitleDef } from '../data/schema';
import { addFood } from '../engine/food';
import type { FoodId } from '../engine/faction';
import { getSkin } from '../data/skins';
import { addTrainingTicket, rollTrainingTicket, applyTraining, type TrainingGameId, type TrainingOutcome } from '../engine/training';
import { noteEnemyBattle, WHERE_TOWER } from '../engine/enemyDex';
import { nextTowerFloor, type TowerFloor } from '../engine/tower';
import { createRng, nextFloat } from '../engine/rng';
import { uniqueRiskMult } from '../engine/combat/legendUnique';
import { grantGear, rollGear, sellGold } from '../engine/gear';
import type { SaveData } from './types';
import { runsCompleted, statBonusOf } from './util';
import { checkUnlocks, gearUnlocked } from './unlocks';
import { careBlock, dieIfDyingLost } from './care';

/** 지금 낀 이름 장비(전설) id 들 */
function wornLegendsOf(save: Pick<SaveData, 'shared'>): string[] {
  const g = save.shared.gear;
  const on = new Set(Object.values(g.equipped));
  return g.items.filter((it) => on.has(it.uid) && it.legend).map((it) => it.legend!);
}

/** 런 로그에 남길 '그때 단 칭호' (GDD 11-3 히든 조건). 안 달았으면 빈 칸 */
export function wornTitleRec(save: SaveData): { title?: string } {
  const id = wornTitle(save)?.id;
  return id ? { title: id } : {};
}

/** 칭호 평가 훅 (원정 종료·진화·로드). 새로 해금된 칭호 정의를 돌려주고, 알림은 UI 가 unlocked.seen 으로 띄운다 */
export function checkTitles(save: SaveData, trigger: TitleTrigger, nowMs: number = Date.now(), defs: readonly TitleDef[] = TITLES): TitleDef[] {
  // 합체 기록은 슬롯 단위라 지금 트랙의 런 로그에 붙여 읽는다 (칭호 '붕옥 완성')
  const e = save.evolution;
  const stats = currentStats(e, save.factionId, statBonusOf(save).total);
  const statTotal = STAT_IDS.reduce((a, k) => a + stats[k], 0);
  // 장비·칭호는 슬롯 공유라 전설을 만들고 얻은 기록은 다른 트랙 것도 읽는다 (칭호 '슈퍼 부대장')
  const logs = [save.runLog, ...(save.otherTracks ?? []).map((t) => t.runLog)];
  const smith = logs.flatMap((l) => l?.smith ?? []).filter((r) => r.kind === 'craft');
  const gear = logs.flatMap((l) => l?.gear ?? []).filter((r) => r.kind === 'get' && r.legend !== undefined);
  // 이 트랙 밖의 누계: 합체로 비워진 기록 + 같은 종족의 다른 트랙(초월자 등) (GDD 11-3 — 어떤 순서로 키워도 이어진다)
  const past: TitleCounts = { ...save.titleCounts[save.factionId] };
  for (const t of save.otherTracks) if (t.factionId === save.factionId) addTitleCounts(past, { ...t.runLog, smith: [], gear: [] }, defs); // 제작·장비 기록은 아래에서 모든 트랙 것을 한 번에 읽는다
  const live = {
    lineageKinds: e.formHistory.map((id) => tryGetForm(id)?.label.kind).filter((k): k is NonNullable<typeof k> => k !== undefined), tier: e.tierIndex + 1, statTotal,
    evCapFilled: evCapFilled(e), wornLegends: wornLegendsOf(save), ownedLegends: save.shared.gear.items.flatMap((it) => it.legend ?? []), hogyokuOpen: save.hogyoku.tabOpen, past,
  };
  const fresh = unlockTitles({ ...save.runLog, smith, gear, fusions: save.slotLog?.fusions ?? [] }, { ...save, titles: save.titles, live }, defs, trigger, nowMs);
  // 런 로그 (GDD 9장): 칭호 해금 순간의 트랙 상태 — 특별 태그(최초의 호로 등) 지급 기록
  for (const d of fresh) (save.runLog.titleUnlocks ??= []).push({ at: nowMs, titleId: d.id, factionId: save.factionId, trigger, tierIndex: e.tierIndex, formHistory: [...e.formHistory], statTotal });
  return fresh;
}

/** 등급전 도전 가능 여부 (GDD 21장): 4단계 + 이번 생 해방 클리어 · 바로 위 1칸 · 진 상대는 다음 원정 1회 후 */
export function rankChallenge(save: SaveData): ReturnType<typeof canChallenge> {
  return canChallenge(save.rank, save.evolution, runsCompleted(save));
}

/** 번호 쟁탈전에 들어간다: 싸우는 중 표시를 남기고 전투 시드를 준다. 도중에 껐다 다시 온 도전이면 그때 시드 그대로 */
export function beginRankBattle(save: SaveData, opponentId: string, seed: number, rematch?: number): number {
  const p = save.rank.pending;
  if (p?.opponentId === opponentId && p.rematch === rematch) return p.seed;
  const itemId = save.shared.battleItem ?? null;
  save.rank.pending = { opponentId, seed, itemId, itemCount: itemId ? save.shared.items[itemId] ?? 0 : 0, ...(rematch ? { rematch } : {}) };
  return seed;
}

/** 쟁탈전 도중 껐다 켰으면 다시 싸울 상대 id — 재도전이면 번호는 rank.pending.rematch (소모품은 들어가기 직전으로 되돌린다). 아니면 null — 더는 도전할 수 없는 표시는 지운다 */
export function resumeRankBattle(save: SaveData): string | null {
  const p = save.rank.pending;
  if (!p) return null;
  const c = p.rematch ? { ok: rankRematchable(save, p.rematch), opponentId: rematchHolder(p.rematch).id } : rankChallenge(save);
  const refund = (): void => {
    if (p.itemId !== null && p.itemCount > 0) save.shared.items[p.itemId] = p.itemCount;
    save.shared.battleItem = p.itemId;
  };
  if (save.nest.dead || !c.ok || c.opponentId !== p.opponentId) {
    if (!rankUnlocked(save.evolution)) refund(); // 해금 조건이 바뀌어 잠긴 도전(C.1007): 진 것으로 치지 않고 쓴 소모품도 돌려준다
    delete save.rank.pending;
    return null;
  }
  refund();
  (save.runLog.battleRestarts ??= []).push({ at: Date.now(), factionId: save.factionId, runId: 0, lap: 0, cell: 0, enemyId: p.opponentId }); // 원정 밖 = runId 0
  return p.opponentId;
}

/** 이긴 번호 재도전을 할 수 있나 (GDD 11-1) */
export function rankRematchable(save: SaveData, n: number): boolean {
  return canRematch(save.rank, save.evolution, n);
}

/** 등급전 결과를 세이브에 반영한다: 사다리(번호 뺏기/한 칸 하락)·등급 이력, 전투 기록(enemyClass 'rank')과 등급전 기록을 런 로그에,
 *  이기면 영혼 결정 +3. 도전 가능 여부는 부르는 쪽이 rankChallenge 로 먼저 본다 */
/** rematch = 이긴 번호 재도전(GDD 11-1): 기록만 남고 번호·사다리·전적·보상은 그대로.
 *  quit = 일시정지 [그만두기]로 나옴 (GDD 7절 '모든 전투에 복귀', provisional): 패배로 치되 사망 판정 없음 — 빈사여도 죽지 않는다 */
export function recordRankBattle(save: SaveData, s: CombatState, nowMs: number = Date.now(), quit = false, rematch?: number): ChallengeResult & { jade: number } {
  const won = s.status === 'won';
  const runs = runsCompleted(save);
  const targetRank = rematch ?? save.rank.ladder.indexOf(PLAYER_ID); // 바로 위 1칸 = 번호
  const bestBefore = save.rank.history.best;
  const r = rematch ? rematchResult(save.rank, rematch, won) : applyChallenge(save.rank, won, runs, nowMs);
  const jade = save.rank.history.best !== null && (bestBefore === null || save.rank.history.best < bestBefore) ? BALANCE.rank.recordJade : 0; // 등급 신기록 (GDD 5-1·11-2) — 이력은 환생해도 남아 번호마다 한 번
  save.shared.jade += jade;
  delete save.rank.pending;
  const battle = buildBattleRecord(s, { factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  battle.enemyClass = 'rank'; // 강적 처치 수(칭호·히든)에 섞이지 않게
  save.runLog.battles.push(battle);
  const rec: RankBattleRecord = {
    at: nowMs, runsCompleted: runs, opponentId: r.opponentId, won, rankBefore: r.before, rankAfter: r.after, firstRanked: r.firstRanked,
    targetRank, ...(rematch ? { rematch: true as const } : {}), ...wornTitleRec(save),
    seed: s.seed, durationSeconds: battle.durationSeconds, tierIndex: save.evolution.tierIndex, formId: save.evolution.formId,
    ...rankRecordRA(r.opponentId),
    ...(jade > 0 ? { jade } : {}),
  };
  save.runLog.rankBattles.push(rec);
  if (!quit) dieIfDyingLost(save, won, nowMs, 'rank'); // 그만두기 = 사망 판정 없음
  checkTitles(save, 'rank', nowMs);
  return { ...r, jade };
}

/** 아란칼화 / 만해 구상화 도전 가능 여부 (GDD 126장 3): 4단계(liberation.minTierIndex)부터, 이번 생에 아직 안 깼고, 사망이 아님.
 *  고유 해방이 없는 진화체도 도전한다(C.1007 — 등급전·장신구가 이 클리어로 열린다. 깨도 해방은 생기지 않음) */
export function ascensionAccess(save: Pick<SaveData, 'evolution' | 'nest'>): { ok: true } | { ok: false; reason: 'tier' | 'done' | 'dead' } {
  if (save.evolution.ascended) return { ok: false, reason: 'done' };
  if (save.evolution.tierIndex < BALANCE.provisional.liberation.minTierIndex) return { ok: false, reason: 'tier' };
  if (careBlock(save)) return { ok: false, reason: 'dead' };
  return { ok: true };
}

/** 아란칼화 / 만해 구상화 도전이 끝났다 (GDD 8-5): 이기면(진짜를 이김) 이번 생 레스렉시온/만해 해금, 호로는 외형이 아란칼로(종족 설정 ascension.lookChange).
 *  전투 기록(enemyClass 'ascension')·도전 기록(도전 한 번에 한 줄)을 런 로그에. 지면 잃는 것 없음(빈사로 지면 사망 규칙은 그대로).
 *  battle = 마지막 전투(필드에서 그만뒀으면 null) · quit = [그만두기]: 패배로 치되 사망 판정 없음 (GDD 7절 '모든 전투에 복귀') */
export function finishAscension(save: SaveData, r: { won: boolean; battle: CombatState | null; seed: number; seconds: number; fights?: number }, nowMs: number = Date.now(), quit = false): void {
  const { won } = r;
  const e = save.evolution;
  delete e.trial;
  if (r.battle) {
    const battle = buildBattleRecord(r.battle, { factionId: save.factionId, tierIndex: e.tierIndex });
    battle.enemyClass = 'ascension';
    save.runLog.battles.push(battle);
  }
  (save.runLog.ascensions ??= []).push({
    at: nowMs, factionId: save.factionId, bossId: ASCENSION_FOE.id, difficulty: BALANCE.provisional.ascension.difficulty, won, seed: r.seed, durationSeconds: Math.round(r.seconds * 10) / 10,
    tierIndex: e.tierIndex, formId: e.formId, ...(r.fights !== undefined ? { fights: r.fights } : {}), ...(quit ? { quit: true as const } : {}),
  });
  if (won && !e.ascended) {
    e.ascended = true;
    checkUnlocks(save, nowMs); // 해방 클리어 = 장신구 3칸이 열린다 (GDD 241-0)
    const fac = getFaction(save.factionId);
    const form = e.formId ? tryGetForm(e.formId) : undefined;
    if (fac.ascension.lookChange && form) {
      e.look = pickLook(fac, form, e.ev, e.stageSeed, true);
      if (e.look && getSkin(save.skin)?.startOnly) save.skin = null; // 진화 때처럼 시작 전용 스킨은 벗겨진다 (C.110)
    }
  }
  if (!quit) dieIfDyingLost(save, won, nowMs, 'ascension'); // 그만두기 = 사망 판정 없음
  checkTitles(save, 'rank', nowMs);
}

/** 전투 하나로 도전 결과를 적는다 (이김 = 진짜를 이김) — 봇·점검 도구용. 게임은 recordTrialBattle(src/game/ascensionTrial.ts) */
export function recordAscension(save: SaveData, s: CombatState, nowMs: number = Date.now(), quit = false): { won: boolean } {
  const won = s.status === 'won';
  finishAscension(save, { won, battle: s, seed: s.seed, seconds: elapsedSeconds(s) }, nowMs, quit);
  return { won };
}

/** 탑 수련권 굴림 (GDD 216장 1): 강적·보스 층만, 이 판 전투 시드 ^ 전용 값. 일반 층은 없음 */
export function towerTicketDrop(f: Pick<TowerFloor, 'kind'>, seed: number): boolean {
  if (f.kind === 'normal') return false;
  const rng = createRng((seed ^ 0x4cf5ad43) >>> 0);
  return rollTrainingTicket(f.kind, () => nextFloat(rng));
}

/** 탑 한 판 결과 (화면이 결과 줄에 쓴다) */
export interface TowerOutcome {
  won: boolean;
  /** 이 판이 그 층 첫 클리어 (보상을 받았다) */
  firstClear: boolean;
  /** 실제로 받은 보상 (첫 클리어가 아니면 0) */
  gold: number;
  food: [FoodId, number] | null;
  jade: number;
  /** 이 판에서 수련권 1장이 나왔다 (GDD 216장 1) */
  ticket: boolean;
  /** 다음 도전 층 (꼭대기를 깼으면 null) */
  next: number | null;
  /** 붕옥 파편 (GDD 244장 3): 10층마다 첫 클리어 */
  shards?: number;
  /** 영웅 장신구 (GDD 6-16 v6.445 코딩 F — 10층마다 첫 클리어). 보관함이 가득이면 sold = 바로 판 골드 */
  gear?: { kind: string; grade: string; star: number; sold: number; opt?: string };
}

/** 탑 영웅 장신구 1개 (GDD 6-16 v6.445 — 10층마다 첫 클리어, 무작위 옵션 1줄, ★ = 층 ★). 가득이면 바로 판 골드 — 런 로그 gear source 'tower' */
function grantTowerAccessory(save: SaveData, f: TowerFloor, seed: number, nowMs: number): NonNullable<TowerOutcome['gear']> {
  const rng = createRng(((seed >>> 0) ^ 0x51ed270b) >>> 0);
  const roll = rollGear({ kind: 'accessory', grade: 'epic', star: f.star, epicAccessory: true }, () => nextFloat(rng));
  const base = { at: nowMs, factionId: save.factionId, gearKind: roll.kind, grade: roll.grade, star: roll.star, source: 'tower' as const };
  const it = grantGear(save.shared.gear, roll, nowMs);
  if (it) {
    save.runLog.gear.push({ ...base, kind: 'get', uid: it.uid });
    return { kind: roll.kind, grade: roll.grade, star: roll.star, sold: 0, ...(roll.opt ? { opt: roll.opt } : {}) };
  }
  const gold = sellGold(roll);
  save.shared.tradeCoins += gold;
  save.runLog.gear.push({ ...base, kind: 'autoSell', gold });
  return { kind: roll.kind, grade: roll.grade, star: roll.star, sold: gold, ...(roll.opt ? { opt: roll.opt } : {}) };
}

/** 탑 전투 결과를 세이브에 반영한다 (GDD 36장 6~10번): 런 로그(towerBattles·전투 기록 enemyClass 'tower'), 이기면 최고 층·첫 클리어 보상·보스 도감, 칭호 평가.
 *  리스크·허기·컨디션은 바꾸지 않는다(해방 리스크도 쌓지 않는다). 도전할 수 있는 층은 다음 층(best + 1)뿐 — 다른 층이면 기록만 */
export function recordTowerBattle(save: SaveData, f: TowerFloor, s: CombatState, nowMs: number = Date.now()): TowerOutcome {
  const won = s.status === 'won';
  const battle = buildBattleRecord(s, { factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  battle.enemyClass = 'tower'; // 강적 처치 수(칭호·히든)에 섞이지 않게
  save.runLog.battles.push(battle);
  const firstClear = won && f.floor === save.tower.best + 1;
  const out: TowerOutcome = { won, firstClear, gold: 0, food: null, jade: 0, ticket: won && towerTicketDrop(f, s.seed), next: nextTowerFloor(save.tower.best) };
  // 수련권 (GDD 216장 1): 강적 층 20%·보스 층 50% — 이 판 전투 시드로 굴림(같은 판 = 같은 결과). 첫 클리어가 아니어도 이기면 굴린다
  if (out.ticket) {
    addTrainingTicket(save.training);
    (save.runLog.trainingTickets ??= []).push({ at: nowMs, factionId: save.factionId, source: 'tower', from: f.kind === 'boss' ? 'boss' : 'elite', enemyId: f.bossId ?? f.enemy.id, floor: f.floor });
  }
  if (firstClear) {
    save.tower.best = f.floor;
    out.gold = save.nest.collapsed ? Math.floor(f.reward.gold * BALANCE.provisional.nest.care.dying.rewardMult) : f.reward.gold; // 빈사 보상 절반
    save.shared.tradeCoins += out.gold;
    if (f.reward.food) out.food = [f.reward.food, addFood(save.shared.food, f.reward.food, 1)];
    out.jade = f.reward.jade;
    save.shared.jade += out.jade;
    if (f.reward.accessory && gearUnlocked(save)) out.gear = grantTowerAccessory(save, f, s.seed, nowMs);
    out.next = nextTowerFloor(save.tower.best);
  }
  // 보스 층은 보스 도감에도 처치 수를 센다 (첫 처치 영옥·보스 특성은 스토리에서만)
  if (won && f.bossId) {
    const dex = save.bossDex[f.bossId];
    save.bossDex[f.bossId] = { kills: (dex?.kills ?? 0) + 1, firstAt: dex?.firstAt ?? nowMs };
  }
  noteEnemyBattle((save.enemyDex ??= {}), f.bossId ?? f.enemy.id, won, WHERE_TOWER, nowMs); // 적 도감 (GDD 200장): 탑 층도 만남·잡은 수
  save.runLog.towerBattles.push({
    at: nowMs, factionId: save.factionId, floor: f.floor, star: f.star, R: Math.round(f.ra.R * 10) / 10, A: Math.round(f.ra.A * 1000) / 1000, enemyId: f.enemy.id, bossId: f.bossId, won, durationSeconds: battle.durationSeconds,
    tierIndex: save.evolution.tierIndex, formId: save.evolution.formId, firstClear,
  });
  dieIfDyingLost(save, won, nowMs, 'tower');
  checkTitles(save, 'tower', nowMs);
  return out;
}

/** 번호 보유자의 R·A·상대 규칙 (런 로그 — 코딩 F, GDD 11-2) */
function rankRecordRA(opponentId: string): { R?: number; A?: number; ruleId?: string } {
  const h = RANK_HOLDERS.find((x) => x.id === opponentId);
  if (!h) return {};
  const ra = holderRA(h);
  const rule = duelRuleOfHolder(opponentId);
  return { R: Math.round(ra.R * 10) / 10, A: Math.round(ra.A * 1000) / 1000, ...(rule ? { ruleId: rule.id } : {}) };
}

/** 해방 (GDD 83장, C.134): 22-2 의 해금 조건(수련 완료·등급 이력)은 폐기 — 1단계부터 영력 해방, 5단계부터 레스렉시온/만해(고유 효과).
 *  trained = 수련 완료(22-4) → 고유 효과 강화 (applyEvolutionToParams 의 trained) */
export function liberationAccess(save: Pick<SaveData, 'training'>): { usable: true; trained: boolean } {
  return { usable: true, trained: save.training.completed };
}

/** 원정 밖 전투(등급전·연습)에서 해방이 끝나며 오른 리스크를 둥지 게이지에 더한다 (원정 전투는 finishBattle 이 원정 게이지에) */
export function settleLiberationRisk(save: SaveData, s: Pick<CombatState, 'liberation'> & { params?: Pick<CombatState['params'], 'unique'> }): void {
  if (s.liberation.risk > 0) save.nest.risk = Math.min(BALANCE.provisional.risk.limit, save.nest.risk + s.liberation.risk * uniqueRiskMult(s.params?.unique));
}

/** 수련 한 판 결과를 세이브에 반영한다 (GDD 22-5): 수련권 1장, 수련치·노력치·둥지 비용, 런 로그, 완료면 칭호 평가. 시작 가능 여부는 부르는 쪽이 trainingGate 로 먼저 본다 */
export function recordTraining(save: SaveData, game: TrainingGameId, won: boolean, nowMs: number = Date.now()): TrainingOutcome {
  const out = applyTraining(save.training, save.nest, save.evolution, game, won, nowMs);
  save.runLog.trainings.push({ at: nowMs, factionId: save.factionId, game, won, level: out.level, points: out.points, completedNow: out.completedNow });
  checkTitles(save, 'training', nowMs);
  return out;
}

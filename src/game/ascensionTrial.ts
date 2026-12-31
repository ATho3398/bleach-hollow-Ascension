// 아란칼화 / 만해 구상화 도전을 세이브에 반영 (GDD 8-5, C.1008): 시작 · 대상과 겨루기 · 소모품 · 결과 · 그만두기 · 다시 켰을 때 이어하기. 규칙은 engine/ascensionTrial.ts
import { applyTrialCarry, carryTrial, newTrial, trialSpotOpen, type AscensionTrial } from '../engine/ascensionTrial';
import { buildBattleRecord, elapsedSeconds, type CombatParams, type CombatState } from '../engine/combat';
import { BATTLE_ITEM_IDS, spendBattleItem } from '../inventory';
import { ascensionAccess, finishAscension } from './records';
import type { SaveData } from './types';

/** 도전 시작 (모험·수련 중이거나 도전할 수 없으면 null). 하던 도전이 있으면 그것 */
export function beginTrial(save: SaveData, seed: number, nowMs: number = Date.now()): AscensionTrial | null {
  if (!ascensionAccess(save).ok || save.activeExpedition != null || save.training.active) return null; // 수련 중에도 못 한다 (GDD 8-9)
  return (save.evolution.trial ??= newTrial(seed, save.nest.risk, nowMs));
}

/** 고른 대상과 겨루기 시작: 싸우는 중 표시를 남긴다(끄면 이 전투부터 다시). 고를 수 없는 자리면 false */
export function enterTrialBattle(save: SaveData, spot: number, seed: number): boolean {
  const t = save.evolution.trial;
  if (!t || t.battle || !trialSpotOpen(t, spot)) return false;
  const items = Object.fromEntries(BATTLE_ITEM_IDS.flatMap((id) => ((save.shared.items[id] ?? 0) > 0 ? [[id, save.shared.items[id]!]] : [])));
  t.battle = { spot, seed: seed >>> 0, items, slot: save.shared.battleItem ?? null, itemsLeft: t.itemsLeft };
  return true;
}

/** 전투에 이어 온 값을 싣는다 (engine applyTrialCarry) */
export function trialCarryTo(save: SaveData, params: Partial<CombatParams>): void {
  if (save.evolution.trial) applyTrialCarry(params, save.evolution.trial);
}

/** 도전 중 소모품 하나 사용: 가진 것이 1개 줄고 도전 전체 횟수가 1 준다 */
export function spendTrialItem(save: SaveData, id: string): void {
  const t = save.evolution.trial;
  if (!t || t.itemsLeft <= 0) return;
  spendBattleItem(save, id);
  t.itemsLeft--;
}

export type TrialOutcome =
  /** 가짜를 이겼다 — 필드로 */
  | { kind: 'fake'; spot: number }
  /** 진짜를 이겼다 (성공) / 졌다·그만뒀다 (실패) — 도전 끝 */
  | { kind: 'cleared' | 'failed' };

/** 싸우던 전투의 결과. quit = [그만두기] = 도전 실패(사망 판정 없음) */
export function recordTrialBattle(save: SaveData, s: CombatState, nowMs: number = Date.now(), quit = false): TrialOutcome {
  const t = save.evolution.trial;
  if (!t?.battle) throw new Error('싸우는 중인 도전이 없다');
  const { spot } = t.battle;
  const won = s.status === 'won';
  t.fights++;
  t.seconds += elapsedSeconds(s);
  t.battle = null;
  if (won && spot !== t.answer) {
    carryTrial(t, s, true);
    t.gone.push(spot);
    const battle = buildBattleRecord(s, { factionId: save.factionId, tierIndex: save.evolution.tierIndex });
    battle.enemyClass = 'ascension'; // 강적 처치 수(칭호·히든)에 섞이지 않게
    save.runLog.battles.push(battle);
    return { kind: 'fake', spot };
  }
  finishAscension(save, { won, battle: s, seed: t.seed, seconds: t.seconds, fights: t.fights }, nowMs, quit);
  return { kind: won ? 'cleared' : 'failed' };
}

/** 필드에서 [그만두기] = 도전 실패와 같다(잃는 것 없음, 사망 판정 없음) */
export function quitTrial(save: SaveData, nowMs: number = Date.now()): void {
  const t = save.evolution.trial;
  if (!t) return;
  finishAscension(save, { won: false, battle: null, seed: t.seed, seconds: t.seconds, fights: t.fights }, nowMs, true);
}

/** 다시 켰을 때 이어 할 도전 (없으면 null). 싸우던 중이었으면 소모품을 들어가기 직전으로 되돌린다 — battle 이 남아 있으면 그 전투부터.
 *  그사이 도전할 수 없게 됐으면(사망 등) 도전을 정리한다 */
export function resumeTrial(save: SaveData, nowMs: number = Date.now()): AscensionTrial | null {
  const t = save.evolution.trial;
  if (!t) return null;
  const b = t.battle;
  if (b) {
    for (const id of BATTLE_ITEM_IDS) {
      if (b.items[id]) save.shared.items[id] = b.items[id]!;
      else delete save.shared.items[id];
    }
    save.shared.battleItem = b.slot;
    t.itemsLeft = b.itemsLeft;
  }
  if (!ascensionAccess(save).ok) {
    delete save.evolution.trial;
    return null;
  }
  if (b) (save.runLog.battleRestarts ??= []).push({ at: nowMs, factionId: save.factionId, runId: 0, lap: 0, cell: 0, enemyId: 'ascension-trial' }); // 원정 밖 = runId 0
  return t;
}

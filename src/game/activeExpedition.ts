// 진행 중 원정 이어 하기 — 읽기·전투 되돌리기·깨진 저장 기록

import { BALANCE_VERSION } from '../config/balance';
import { BALANCE } from '../config/balance';
import { reseatStoryBranch, settleNoReturnChoice, expeditionLeftAt, failExpedition, restoreExpedition, type AbandonReason, type ExpeditionState, type RestoreResult } from '../engine/expedition';
import type { SaveData, ScreenKey } from './types';
import { isRec } from './util';
import { recordExpedition } from './expedition';


export type ActiveExpeditionRead =
  | (RestoreResult & { ok: true })
  | { ok: false; reason: 'none' }
  /** 이어 하지 못한 원정 (C.311, GDD 192장 1): settled = 모험 실패(패배)로 정산해 런 로그·둥지에 반영했다(exp 는 끝난 상태), false = 기록만 남기거나(손상) 첫 모험 튜토리얼이라 그냥 비웠다 */
  | { ok: false; reason: AbandonReason; settled: boolean; exp: ExpeditionState | null };

/** 이어 하기 시한(ms) (GDD 192장 1, provisional) */
export function resumeWindowMs(): number {
  return BALANCE.provisional.expedition.resumeWindowMinutes * 60_000;
}

/** 전투 들어가기 직전 소모품을 원정 상태에 적는다 (GDD 222장 6): 그 전투(pending.seed)에 처음 들어갈 때만 — 다시 켜서 같은 전투를 다시 하면 그대로 둔다.
 *  적었으면 true (부르는 쪽이 원정 중간 저장을 다시 쓴다) */
export function markBattleEntry(save: Pick<SaveData, 'shared'>, exp: ExpeditionState): boolean {
  if (exp.phase !== 'battle' || !exp.pending) return false;
  if (exp.battleEntry?.seed === exp.pending.seed) return false;
  const itemId = save.shared.battleItem ?? null;
  exp.battleEntry = {
    seed: exp.pending.seed, itemId, itemCount: itemId ? save.shared.items[itemId] ?? 0 : 0,
    used: exp.lapItems?.length ?? 0, ...(exp.branch ? { charges: exp.branch.itemCharges } : {}),
  };
  return true;
}

/** 전투 도중 다시 켰을 때 소모품을 전투 직전 값으로 되돌린다 (GDD 222장 6). 여러 번 불러도 같은 결과. 되돌린(전투 중 썼던) 소모품 id, 없으면 null */
export function restoreBattleEntry(save: Pick<SaveData, 'shared'>, exp: ExpeditionState): string | null {
  const e = exp.battleEntry;
  if (exp.phase !== 'battle' || !exp.pending || !e || e.seed !== exp.pending.seed) return null;
  const changed = e.itemId !== null && (save.shared.items[e.itemId] ?? 0) !== e.itemCount;
  if (e.itemId !== null) {
    if (e.itemCount > 0) save.shared.items[e.itemId] = e.itemCount;
    else delete save.shared.items[e.itemId];
  }
  save.shared.battleItem = e.itemId;
  if (e.used !== undefined && exp.lapItems) exp.lapItems.length = Math.min(exp.lapItems.length, e.used);
  if (e.charges !== undefined && exp.branch) exp.branch.itemCharges = e.charges;
  return changed ? e.itemId : null;
}

/** 전투 재시작 (GDD 222장 6): 원정 전투 도중 다시 켜서 이어 하면 그 전투를 들어가기 직전 상태로 처음부터 — 소모품 되돌림 + 런 로그 battleRestarts. 전투 단계가 아니면 아무것도 안 함(false) */
export function restartBattleOnResume(save: SaveData, exp: ExpeditionState, nowMs: number = Date.now()): boolean {
  if (exp.phase !== 'battle' || !exp.pending) return false;
  const item = restoreBattleEntry(save, exp);
  (save.runLog.battleRestarts ??= []).push({
    at: nowMs, factionId: save.factionId, runId: exp.runId, lap: exp.lap, cell: exp.pending.cell, enemyId: exp.pending.boss ?? exp.pending.enemy.id,
    ...(item ? { itemRestored: item } : {}),
  });
  return true;
}

/** 이어할 원정이 있는가 (GDD 192장 1, C.311). 원정 중간 저장이 ① 나간 뒤(leftAtMs, 없으면 savedAtMs) 시한(resumeWindowMinutes)을 넘겼거나 ② 밸런스 버전이 다르면(새 패치) 이어 하지 않고
 *  **모험 실패(패배)로 정산**한다(recordExpedition 의 패배 경로 그대로: 쓰러짐·마지막 바퀴 획득물·골드 상실, 런 로그 runs endReason 'abandoned' + 이유). ③ 손상이면 상태가 없어 기록만(읽히는 만큼) 남기고 비운다.
 *  첫 모험 튜토리얼은 정산하지 않고 비운다(처음부터 다시 — 튜토리얼 보상·안내가 runs 기록 수를 본다). 시한 안 + 같은 버전이면 그대로 이어 한다(밸런스 수치는 지금 값).
 *  옛 동작(C.302 까지): 버전이 다르면 통째로 지워 흡수·노력치·블록·전리품·기록이 다 사라졌다 */
export function readActiveExpedition(save: SaveData, nowMs: number = Date.now()): ActiveExpeditionRead {
  if (save.activeExpedition == null) return { ok: false, reason: 'none' };
  const raw = save.activeExpedition;
  const r = restoreExpedition(raw);
  if (!r.ok) {
    save.activeExpedition = null;
    return { ok: false, reason: 'corrupt', settled: logCorruptExpedition(save, raw), exp: null };
  }
  // 옛 스토리 맵(C.736 갈림길 맵) 위 판 = 지금 외길 맵으로 옮겨 앉힌다 (C.746, GDD 6-17 v6.476) — 이어 하든 실패 정산하든 지도가 깨지지 않게
  if (r.exp.phase !== 'ended') reseatStoryBranch(r.exp);
  // 도중 귀환이 없는 모험(스토리·튜토리얼, C.856)이 귀환/계속 창에서 저장돼 있었으면(C.855 까지) 이어 간다 — 바퀴 끝 = 다음 바퀴, 휴식 칸 = 걷기
  if (r.exp.phase !== 'ended') settleNoReturnChoice(r.exp);
  const why: Exclude<AbandonReason, 'corrupt'> | null = r.balanceVersion !== BALANCE_VERSION ? 'version' : nowMs - expeditionLeftAt(r) > resumeWindowMs() ? 'stale' : null;
  if (why === null) return r; // 이어 하면 restartBattleOnResume 이 소모품을 되돌리고 기록한다 (222장 6)
  restoreBattleEntry(save, r.exp); // 222장 6: 전투 도중 저장을 실패 정산 — 소모품은 전투 직전 값
  if (r.exp.tutorial) {
    save.activeExpedition = null;
    return { ok: false, reason: why, settled: false, exp: null };
  }
  failExpedition(r.exp, why);
  // activeExpedition 을 비우고 lastScreen 을 방으로. 진화 기준에 닿았어도 여기선 연출이 없어 진화하지 않는다 — 연출 차례(evolution.pending)를 남겨 방에 들어오면 연출 (GDD 8-5 v6.254, C.568)
  recordExpedition(save, r.exp, nowMs, { holdEvolution: true });
  return { ok: false, reason: why, settled: true, exp: r.exp };
}

/** 손상된 원정 중간 저장 (C.311): 상태를 되살릴 수 없어 정산은 못 하고, 읽히는 값(runId·seed·종족)이 있으면 런 로그 runs 에 실패 기록 한 줄만 남긴다(9장). 남겼으면 true */
function logCorruptExpedition(save: SaveData, raw: unknown): boolean {
  const snap = isRec(raw) && isRec(raw.exp) ? raw.exp : null;
  if (!snap || !Number.isInteger(snap.runId) || !Number.isInteger(snap.seed) || typeof snap.factionId !== 'string') return false;
  if (snap.tutorial === true) return false;
  const lap = Number.isInteger(snap.lap) && (snap.lap as number) >= 1 ? (snap.lap as number) : 1;
  save.runLog.runs.push({
    runId: snap.runId as number, laps: lap, outcome: 'defeated', gained: [], lost: [], endReason: 'abandoned', seed: snap.seed as number, factionId: snap.factionId,
    gainedTraits: [], lostTraits: [], riskPeak: 0, breakthrough: false,
    ...(typeof snap.groundId === 'string' ? { groundId: snap.groundId } : {}),
    ...(Number.isInteger(snap.difficulty) ? { difficulty: snap.difficulty as number } : {}),
    gold: 0, abandoned: 'corrupt', gender: save.gender, ...(save.name ? { name: save.name } : {}),
  });
  return true;
}

/** 이어하기가 열 화면 (GDD 19-3): 마지막 화면이 원정이고 원정 중간 저장이 남아 있으면 원정, 아니면 방. 저장 내용의 손상 검사는 readActiveExpedition 이 한다 */
export function resumeTarget(save: Pick<SaveData, 'lastScreen' | 'activeExpedition'>): ScreenKey {
  return save.lastScreen === 'expedition' && save.activeExpedition != null ? 'expedition' : 'room';
}

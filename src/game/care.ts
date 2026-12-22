// 둥지 돌봄 — 먹이기·쓰다듬기·쇠약·빈사·사망·쉬는 동안

import { capAhead } from '../engine/dayStamp';
import { BALANCE } from '../config/balance';
import { applyAbsenceTime, cureStatus, departCare, dieNest, feedFood, touchNest, respondCare, tickCareRequest, homeHpOf, homeHpCap, leaveSpa, type TouchOutcome, type AbsenceReport, type CareAction, type CareOutcome, type CareStatus, type NestState } from '../engine/nest';
import { playerElementsOf, recordEvolutionBondCare, recordEvolutionLongAbsence } from '../engine/evolution';
import { kitRiskFloorOf } from '../engine/transcendKit';
import type { RunLog } from '../engine/runLog';
import { guidePending } from '../engine/tutorial';
import { takeFood } from '../engine/food';
import type { DeathReason, FoodId } from '../engine/faction';
import { foodReactionOf, type FoodReaction } from '../engine/foodPref';
import type { SaveData } from './types';
import { r2 } from './util';
import { trackRulesOf } from './tracks';
import { logSpaEnd, logVital } from './runLogs';
import { tutorialInProgress } from './tutorial';

/** 지금 캐릭터가 이 먹이를 먹으면 반응 (GDD 235장 2·3): 진화체 속성의 선호·비선호(일반 먹이), 싸구려 = 억지로 */
export function foodReactionFor(save: Pick<SaveData, 'evolution'>, food: FoodId): FoodReaction {
  return foodReactionOf(food, playerElementsOf(save.evolution));
}

/** 둥지에서 먹이 주기 (GDD 23-1): 그 먹이가 있어야 먹일 수 있고, 하나 쓴다. 없으면 null (아무것도 바뀌지 않는다).
 *  C.915 (GDD 3-5 v6.631): 옛 한도(10분 3개 뱉음·같은 먹이 2개 거절·배부름 가득 거절) 삭제 — 늘 먹는다. 배부름이 가득한 채로 먹이면 과식 셈,
 *  nest.overfeed.freeTimes 번 넘게 먹이면 'overfed'(교감 −·다음 모험 최대 체력 −, 런 로그 vitals 'overfed') */
export function feedNest(save: SaveData, food: FoodId, nowMs: number = Date.now()): 'ate' | 'overfed' | null {
  if (save.nest.dead) return null;
  if ((save.shared.food[food] ?? 0) <= 0) return null;
  const r = feedFood(save.nest, food, nowMs, foodReactionFor(save, food));
  applyTrackRiskFloor(save); // 먹이 리스크 감소도 최솟값 밑으로 안 감 (GDD 12-4 v6.054)
  if (r === 'overfed') logVital(save, { at: nowMs, kind: 'overfed', food });
  takeFood(save.shared.food, food);
  return r;
}

/** 배부름이 가득인가 (GDD 243장 6): 화면 배부름(100 − 허기, 반올림)이 100 — 더 먹여도 넘치기만 한다 */
export function isFullyFed(nest: Pick<NestState, 'hunger'>): boolean {
  return Math.round(100 - nest.hunger) >= 100;
}

/** 돌봄 수치 시계 (GDD 13-5 v6.200, C.537): 첫 튜토리얼(tutorialInProgress)이 끝나기 전에는 시간·미접속으로 배부름·컨디션·교감·쇠약/빈사 시계·홈 체력 자연 회복이 변하지 않는다
 *  (수치가 안 닳는 트랙과 같은 passNestFrozen 길 + 대기 회복도 멈춤). 온천·먹이·구급상자 등 플레이어 행동은 그대로. 정산 시각(lastTickMs·lastSeenAt)은 평소처럼 지금으로 옮겨 — 끝난 뒤 튜토리얼 시간을 몰아 빼지 않는다 */
export function careClockOf(save: SaveData): { decay: boolean; idleHeal: boolean } {
  if (tutorialInProgress(save)) return { decay: false, idleHeal: false };
  return { decay: trackRulesOf(save).timeDecay, idleHeal: true };
}

/** 돌봄 요청 시계 (GDD 82장): 방을 열 때·방에 있는 동안 부른다. 놓친 요청은 런 로그 care.missed 에 센다. 새 요청이 막 생겼으면 true */
export function tickCare(save: SaveData, nowMs: number = Date.now(), rand: () => number = Math.random): boolean {
  // 돌봄 요청이 없는 트랙 (트랙 종류 careRequests: false — 초월자, GDD 12-4 v6.028): 배지를 만들지 않는다
  if (!trackRulesOf(save).careRequests) {
    save.nest.careRequest = null;
    save.nest.nextCareAt = nowMs + BALANCE.provisional.nest.careRequest.firstDelayMinutes * 60_000;
    return false;
  }
  // 튜토리얼 중에는 돌봄 요청(쓰다듬기·재우기 배지)을 만들지 않는다 — 끝난 뒤부터 첫 요청 시계(firstDelayMinutes)가 간다 (GDD 245장 8)
  if (tutorialInProgress(save)) {
    save.nest.careRequest = null;
    save.nest.nextCareAt = nowMs + BALANCE.provisional.nest.careRequest.firstDelayMinutes * 60_000;
    return false;
  }
  const r = tickCareRequest(save.nest, nowMs, rand);
  if (r.missed) save.runLog.care.missed++;
  return r.created;
}

/** 쓰다듬기·재우기 버튼 (GDD 82장): 요청에 응답하면 효과, 아니면 거절(효과 없음). 응답·거절을 런 로그 care 에 센다 */
export function careNest(save: SaveData, action: CareAction, nowMs: number = Date.now(), rand: () => number = Math.random): CareOutcome {
  if (save.nest.dead) return 'refused';
  tickCare(save, nowMs, rand);
  const out = respondCare(save.nest, action, nowMs, rand);
  applyTrackRiskFloor(save); // 재우기·쓰다듬기 리스크 감소도 최솟값 밑으로 안 감 (GDD 12-4 v6.054)
  save.runLog.care[out][action]++;
  if (out === 'answered' && action === 'pet') recordEvolutionBondCare(save.evolution); // 숨은 모습 조건 (GDD 241-C 4)
  return out;
}

/** 캐릭터를 눌러 말을 건다 (GDD 241-C 7, C.406): 횟수에 따라 좋아함(교감 +) · 싫어하는 티 · 싫어함(교감 −). 런 로그 care.touch 에 세고, 좋아한 터치는 이 단계 교감 수에 든다 */
export function touchCharacter(save: SaveData, nowMs: number = Date.now()): TouchOutcome | null {
  const out = touchNest(save.nest, nowMs);
  if (!out) return null;
  const t = (save.runLog.care.touch ??= { like: 0, dislike: 0, hate: 0 });
  t[out.kind]++;
  if (out.kind === 'like') recordEvolutionBondCare(save.evolution);
  return out;
}

/** 튜토리얼 회복 안내(GDD 123장 5 수정, C.199) 중에는 빈사 사망 시계가 흐르지 않는다: 시간을 반영하기 전에 빈사 시작 시각을 지금으로 */
export function holdTutorialDying(save: SaveData, nowMs: number): void {
  if (guidePending(save.help, 'recover') && save.nest.collapsed && !save.nest.dead) save.nest.collapsedAt = nowMs;
}

/** 다시 열 때 꺼 둔 동안 (GDD 24-1 → 102장): 마지막 접속 시각부터 시간 흐름·교감 감소·쓰러짐·사망. 원정 중간 저장이 있으면 멈춤.
 *  쓰러짐·사망은 런 로그 vitals 에 남긴다(9장). 결과를 돌려주고 접속 시각을 지금으로(되돌린 시계면 그대로) */
export function absenceOf(save: SaveData, nowMs: number = Date.now()): AbsenceReport {
  holdTutorialDying(save, nowMs);
  const clock = careClockOf(save); // 튜토리얼 중엔 멈춘 시계 (GDD 13-5 v6.200)
  const r = applyAbsenceTime(save.nest, save.lastSeenAt, nowMs, save.activeExpedition != null, clock.decay, clock.idleHeal);
  const at = (h: number) => Math.round(save.lastSeenAt + h * 3_600_000);
  if (r.collapsed) logVital(save, { at: at(BALANCE.provisional.nest.care.collapseHours), kind: 'collapse', cause: 'absence', hours: r2(r.hours) });
  // 안정형 조건 (GDD 126장 7, C.220): 24시간 넘게 꺼 둔 수 — 원정 중간 저장이 있어도 실제로 꺼 둔 시간으로 센다
  if (r.hours > BALANCE.provisional.evolution.hidden.longAbsenceHours) recordEvolutionLongAbsence(save.evolution);
  if (r.died) logVital(save, { at: nowMs, kind: 'death', hours: r2(r.hours) });
  logSpaEnd(save, r.flow.spaEnded);
  markSeen(save, nowMs);
  return r;
}

/** 옛 이름: 꺼 둔 동안 오른 허기만 돌려준다 */
export function applyAbsence(save: SaveData, nowMs: number = Date.now()): number {
  return absenceOf(save, nowMs).flow.hunger;
}

/** 원정 출발 체력 (GDD 123장 2): 홈 체력 그대로. 빈사 원정은 최대 체력이 상한(10%)만큼이라 그 안의 비율로 */
export function departHpOf(save: Pick<SaveData, 'nest'>): number {
  const cap = homeHpCap(save.nest);
  return cap > 0 ? Math.min(1, homeHpOf(save.nest) / cap) : 1;
}

/** 지금 원정·훈련·탑·쟁탈전을 막는 상태 (GDD 102장 수정 v5.228): 사망뿐 — 빈사는 모험할 수 있다(출발 확인 창). 없으면 null */
export function careBlock(save: Pick<SaveData, 'nest'>): 'dead' | null {
  return save.nest.dead ? 'dead' : null;
}

/** 출발 (GDD 102-2): 이번 원정에 실을 쇠약·피곤·빈사 — 지금 수치가 문턱을 넘었으면 돌아올 때 풀린다. 원정을 만드는 쪽이 createExpedition 의 care 로 넘긴다 */
export function departCareOf(save: SaveData): { weak: boolean; tired: boolean; dying: boolean; overfed: boolean } {
  logSpaEnd(save, leaveSpa(save.nest, Date.now(), 'away')); // 온천에서 바로 나가는 길은 없지만, 남아 있으면 끊는다 (GDD 123장 4)
  return departCare(save.nest, Date.now());
}

/** 원정 밖 전투(탑·쟁탈전·훈련 인형)에 실을 빈사 (GDD 102장 수정: 체력 10%·속도 절반). 쇠약·피곤은 원정만 */
export function battleCareOf(save: Pick<SaveData, 'nest'>): { dying: boolean } {
  return { dying: save.nest.collapsed && !save.nest.dead };
}

/** 원정 밖 전투(탑·쟁탈전)에서 빈사로 지면 사망 (GDD 102장 수정). 죽었으면 true */
export function dieIfDyingLost(save: SaveData, won: boolean, nowMs: number, cause: string): boolean {
  if (won || !save.nest.collapsed || save.nest.dead) return false;
  dieNest(save.nest);
  logVital(save, { at: nowMs, kind: 'death', cause: 'defeat', where: cause });
  return true;
}

/** 약으로 상태 풀기 (GDD 102-4): 런 로그 cure. 풀렸으면 true */
export function cureNest(save: SaveData, status: CareStatus, nowMs: number = Date.now()): boolean {
  if (!cureStatus(save.nest, status)) return false;
  logVital(save, { at: nowMs, kind: 'cure', status });
  return true;
}

/** 지금 사망의 이유 (GDD 3-6 v6.605, C.894): 런 로그 vitals 의 마지막 사망 기록(그 뒤에 부활 기록이 없을 때)에서 읽는다 — 세이브에 새 칸 없음.
 *  cause 없음 = 빈사 시간이 다 됨(time) · cause defeat + where(탑·쟁탈전·승급) = 체력 0(hp) · cause defeat + runId = 그 원정 기록의 끝난 이유
 *  (battle-lost → hp, exhausted → exhausted, abandoned → abandoned, 기록을 못 찾음 → hp). 기록이 없으면(옛 세이브·사망 아님) null → 종족 문구 unknown */
export function deathReasonOf(log: Pick<RunLog, 'vitals' | 'runs'>): DeathReason | null {
  const vitals = Array.isArray(log.vitals) ? log.vitals : [];
  for (let i = vitals.length - 1; i >= 0; i--) {
    const v = vitals[i]!;
    if (v.kind === 'revive') return null;
    if (v.kind !== 'death') continue;
    if (v.cause !== 'defeat') return 'time';
    if (v.runId === undefined) return 'hp';
    const run = (Array.isArray(log.runs) ? log.runs : []).find((r) => r.runId === v.runId);
    return run?.endReason === 'exhausted' ? 'exhausted' : run?.endReason === 'abandoned' ? 'abandoned' : 'hp';
  }
  return null;
}

/** 마지막 접속 시각 갱신 (저장할 때마다). 기기 시계를 되돌렸으면 앞선 값을 그대로 둔다 — 같은 시간을 두 번 세지 않는다. 단 앞선 몫은 24시간까지(capAhead) */
export function markSeen(save: SaveData, nowMs: number = Date.now()): void {
  save.lastSeenAt = save.lastSeenAt >= nowMs ? capAhead(save.lastSeenAt, nowMs) : nowMs;
}

/** 리스크 최솟값 보정 (GDD 12-4 v6.054 — 아이젠 붕옥 감응도 20, 데이터 kit.riskFloor): 둥지 리스크가 그 트랙의 최솟값 밑이면 최솟값으로.
 *  불러올 때(옛 세이브 포함 — 형식 그대로, 읽을 때 보정)·저장할 때·정화제 뒤에 부른다. 원정 안은 changeRisk 가 막는다 */
export function applyTrackRiskFloor(t: Pick<SaveData, 'nest' | 'transcendentId'>): void {
  const floor = kitRiskFloorOf(t.transcendentId);
  if (t.nest && t.nest.risk < floor) t.nest.risk = floor;
}

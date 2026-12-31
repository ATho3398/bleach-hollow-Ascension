// 대기 보상 — 쌓기·받기·시간 넘기기·안내 끝내기

import { BALANCE } from '../config/balance';
import { tickNestOnline, type AbsenceReport, type NestState } from '../engine/nest';
import type { IdleRecord } from '../engine/runLog';
import { markGuideDone, type GuideId } from '../engine/tutorial';
import { addFood } from '../engine/food';
import type { FoodId } from '../engine/faction';
import { highestClearedStage } from '../engine/adventure';
import { stageStar } from '../engine/difficulty';
import { idleActiveHours, idleLostHours, idleRateOf, idleCounts, idleYield, offlineHours, type IdleLost, type IdleYield } from '../engine/idle';
import { gearFull, grantGear, rollGear, rollGrade } from '../engine/gear';
import { STAGES } from '../data/adventure';
import { featureUnlocked } from '../engine/unlocks';
import { carriedPet } from '../engine/pet';
import { rollTileDraw } from '../shop';
import type { IdlePending, SaveData, SharedState } from './types';
import { isRec } from './util';
import { logSpaEnd, logVital } from './runLogs';
import { tutorialInProgress } from './tutorial';
import { carriedPetsOf, gearUnlocked } from './unlocks';
import { absenceOf, careClockOf, holdTutorialDying, markSeen } from './care';
import { petLaps } from './expedition';
import { grantOwedGear } from './retroRewards';
import { settleTraining } from './training';

/** 튜토리얼 흐름 안내를 마칠 때 (GDD 13-5 v6.200): 끝나기 직전까지 흐른 시간을 멈춘 시계로 먼저 정산한 뒤 끝낸다 — 1분 시계 사이 몫이 끝난 뒤 평소대로 빠지지 않게 */
export function finishGuide(save: SaveData, id: GuideId, nowMs: number = Date.now()): void {
  if (tutorialInProgress(save)) tickIdle(save, nowMs);
  markGuideDone(save.help, id);
}

/** 테스트 모드 시간 빨리 감기 (GDD 102-7): 마지막 접속·시간 흐름 시각을 지금 − hours 로 두고 다시 연 것처럼 셈한다 */
export function fastForward(save: SaveData, hours: number, nowMs: number = Date.now()): AbsenceReport {
  const back = hours * 3_600_000;
  save.lastSeenAt = nowMs - back;
  save.nest.lastTickMs = save.lastSeenAt;
  if (save.training.active) save.training.active.tickMs -= back;
  accrueIdle(save, nowMs); // 다시 열 때와 같은 순서: 대기 보상 쌓기 → 시간 흐름
  const report = absenceOf(save, nowMs);
  settleTraining(save, nowMs);
  return report;
}

/** 깨진 받을 보상은 버린다(null), 시간은 0~maxHours 로 자른다 */
export function sanitizeIdlePending(raw: unknown): IdlePending | null {
  if (!isRec(raw)) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  const from = num(raw.from);
  const hours = num(raw.hours);
  const active = num(raw.activeHours);
  if (from === null || hours === null || active === null || hours <= 0) return null;
  const max = BALANCE.provisional.idle.maxHours;
  const h = Math.min(max, hours);
  const l = raw.lost as Partial<IdleLost> | undefined;
  const lost = l && typeof l === 'object' ? { down: num(l.down) ?? 0, hungry: num(l.hungry) ?? 0, weak: num(l.weak) ?? 0 } : undefined;
  return { from, hours: h, activeHours: Math.min(h, active), ...(lost ? { lost } : {}) };
}

/** 다시 열었을 때 쌓은 결과: awayHours = 이번에 꺼 둔 실제 시간(자르지 않음, 복귀 창 "○시간 ○분 만에"), added = 이번에 받을 보상에 더한 시간(24시간 상한에 막히면 줄어듦) */
export interface IdleAccrual {
  awayHours: number;
  added: number;
  pending: IdlePending;
}

/** 대기 모드 쌓기 (GDD 85장 6번·92장 3번·95장 B1): 마지막 정산 시각(lastSeenAt) 뒤로 흐른 실제 시간을 받을 보상(idlePending)에 더한다 — 지급은 claimIdle([받기]).
 *  정산 시각은 하나(lastSeenAt)뿐이다: 다시 열 때(꺼 둔 시간) · 켜 둔 동안 1분마다와 저장할 때(tickIdle) 모두 여기서 쌓고, 쌓은 뒤에는 늘 markSeen 으로 시각을 지금으로 옮긴다 → 같은 시간을 두 번 세지 않는다.
 *  다시 열 때는 applyAbsence(허기·접속 시각 갱신) 보다 먼저 부른다 — 자동 모험 시간은 쌓을 때의 허기로 정하고, 이 함수는 접속 시각을 바꾸지 않는다.
 *  첫 원정 전이면 쌓지 않는다(null). 꺼 둔 시간(online false)은 원정 중간 저장이 있으면 쌓지 않는다(허기도 안 오르는 C.140 규칙) — 켜 둔 동안은 원정·전투 중에도 쌓인다.
 *  10분 미만 버림(minMinutes)은 쌓인 합계 기준(95장 B1): 조각도 더해 두고, 합계가 minMinutes 이상일 때만 배지·[받기](idleClaimable). 합계는 maxHours 까지 — 넘친 시간은 버린다 */
export function accrueIdle(save: SaveData, nowMs: number = Date.now(), online = false): IdleAccrual | null {
  if (save.runLog.runs.length === 0) return null;
  if (!online && save.activeExpedition != null) return null;
  const hours = offlineHours(save.lastSeenAt, nowMs);
  if (!(hours > 0)) return null;
  const IX = BALANCE.provisional.idle;
  const prev = save.idlePending;
  // GDD 241-A 7: 아직 받을 게 없는(한 바퀴도 못 돈) 쌓인 시간이 상한에 닿아 있으면 오래된 빈 시간을 밀어내고 새 시간을 받는다 — 상한에 막혀 영영 못 받는 일이 없게
  const stale = prev !== null && !idleClaimable(save);
  const room = stale ? hours : Math.max(0, IX.maxHours - (prev?.hours ?? 0));
  const added = Math.min(hours, room);
  const active = idleActiveHours(hours, save.nest) * (added / hours);
  const sumHours = (prev?.hours ?? 0) + added;
  const lost = idleLostHours(hours, save.nest);
  const sumLost = (k: keyof IdleLost): number => (prev?.lost?.[k] ?? 0) + lost[k] * (added / hours);
  const pending: IdlePending = { from: prev?.from ?? save.lastSeenAt, hours: Math.min(IX.maxHours, sumHours), activeHours: Math.min(IX.maxHours, (prev?.activeHours ?? 0) + active), lost: { down: sumLost('down'), hungry: sumLost('hungry'), weak: sumLost('weak') } };
  if (pending.hours > 0) save.idlePending = pending;
  return { awayHours: Math.max(0, (nowMs - save.lastSeenAt) / 3_600_000), added, pending };
}

/** 켜 둔 동안 쌓기 (95장 B1): 방·원정·전투 어디서든 1분마다·저장할 때 부른다 — 흐른 시간을 쌓고 정산 시각을 지금으로. 쌓였으면 true */
export function tickIdle(save: SaveData, nowMs: number = Date.now()): boolean {
  // 켜 둔 동안 시간 흐름 (GDD 102-1): 허기·컨디션 — 원정 중이면 원정이 자기 수치를 쓴다
  const alive = !save.nest.dead;
  holdTutorialDying(save, nowMs);
  const clock = careClockOf(save); // 튜토리얼 중엔 멈춘 시계 (GDD 13-5 v6.200)
  logSpaEnd(save, tickNestOnline(save.nest, nowMs, save.activeExpedition != null, clock.decay, clock.idleHeal)?.spaEnded);
  if (alive && save.nest.dead) logVital(save, { at: nowMs, kind: 'death' }); // 빈사 시간이 켜 둔 동안 다 됐다 (GDD 102장 수정)
  settleTraining(save, nowMs); // 맡겨 둔 수련 (GDD 8-9)
  const r = accrueIdle(save, nowMs, true);
  markSeen(save, nowMs);
  return r !== null && r.added > 0;
}

/** 대기 보상 시간 몫을 받을 수 있나 (95장 B1): 쌓인 합계가 minMinutes 이상이고 한 바퀴 이상 */
function idleTimeClaimable(save: Pick<SaveData, 'idlePending'> & { nest?: Partial<Pick<NestState, 'bond'>> }): boolean {
  const p = save.idlePending;
  // GDD 241-A 7: 쌓인 시간만 차고 실제로 한 바퀴도 못 돌았으면(배고픔·쇠약·빈사로 덜 돎) '받을 수 있다'·배지·[받기]를 켜지 않는다
  return p != null && idleCounts(p.hours) && idleYield(p.activeHours, idleRateOf(save.nest ?? {})).laps >= 1; // 받을 수 있나 = 바퀴 수만 (★ 와 무관)
}

/** 남긴 장비를 지금 받을 수 있나 (GDD 3-8 v6.505, C.777): 남긴 장비가 있고 가방에 빈 칸이 있다 */
/** 남긴 장비 수 = 대기 보상에서 남긴 것 + 소급 지급에서 남긴 것 */
export const heldGearCount = (save: { idleGearHeld?: number; shared?: Partial<Pick<SharedState, 'gearOwed'>> }): number => (save.idleGearHeld ?? 0) + (save.shared?.gearOwed?.length ?? 0);

function idleHeldClaimable(save: { idleGearHeld?: number; shared?: Pick<SharedState, 'gear'> & Partial<Pick<SharedState, 'unlocks' | 'gearOwed'>> }): boolean {
  return heldGearCount(save) > 0 && save.shared !== undefined && featureUnlocked({ shared: save.shared }, 'gear') && !gearFull(save.shared.gear);
}

/** 받을 수 있나 (95장 B1 · GDD 3-8 v6.505): 시간 몫(합계 minMinutes 이상·한 바퀴 이상) 또는 남긴 장비(가방 빈 칸 있음) — 배지·[받기]·복귀 창의 기준 */
export function idleClaimable(save: Pick<SaveData, 'idlePending'> & { nest?: Partial<Pick<NestState, 'bond'>>; idleGearHeld?: number; shared?: Pick<SharedState, 'gear'> }): boolean {
  return idleTimeClaimable(save) || idleHeldClaimable(save);
}

/** 대기 보상 기준 ★ (C.915, GDD 3-8 v6.631 — 사용자 2026-12-17 "그 대기보상은 지금까지 열어 놓은 스토리 스테이지까지 기준으로 보상 주자"):
 *  지금 트랙이 깬 가장 높은 일반 스토리 스테이지의 ★(stageStar). 하나도 못 깼으면 첫 스테이지 기준. 골드 배율·장비 ★ 가 이것을 쓴다 */
export function idleStarOf(save: Pick<SaveData, 'adventure'>): number {
  return stageStar((highestClearedStage(save.adventure) ?? STAGES[0]!).id);
}

/** 받을 보상 미리 보기 (아이콘 창·복귀 창): 지금 받으면 들어올 기준량 (타일은 장 수만 — 무엇이 나올지는 받을 때 뽑는다). 진화 걸음·노력치·먹이는 받을 때 상한에서 잘릴 수 있다 */
export function idlePendingYield(save: Pick<SaveData, 'idlePending' | 'tiles' | 'nest' | 'shared' | 'adventure'>): IdleYield | null {
  const p = save.idlePending;
  if (!p) return null;
  const y = idleYield(p.activeHours, idleRateOf(save.nest), idleStarOf(save));
  // 장비 해금 전 = 장비 몫 0 (C.840, GDD 3-8 — 다른 보상으로 바꾸지 않고 뺀다)
  const g = gearUnlocked(save) ? y : { ...y, gear: 0, gearChance: 0 };
  return save.tiles.unlocked ? g : { ...g, tiles: 0 };
}

/** 대기 보상 장비 칸 미리 보기 (GDD 3-8 v6.505): 받을 장비(이번 확정 수 + 남긴 수) · 가방 빈 칸 · 가방이 차서 못 받을 수 */
export function idleGearOutlook(save: Pick<SaveData, 'idlePending' | 'tiles' | 'nest' | 'idleGearHeld' | 'shared' | 'adventure'>): { owed: number; space: number; blocked: number } {
  const y = idleTimeClaimable(save) ? idlePendingYield(save) : null;
  const owed = gearUnlocked(save) ? (y?.gear ?? 0) + heldGearCount(save) : 0;
  const space = Math.max(0, BALANCE.provisional.gear.cap - save.shared.gear.items.length);
  return { owed, space, blocked: Math.max(0, owed - space) };
}

/** 장비 n개를 받는다(가방 빈 칸만큼, 등급 = 일반 전투 드롭표, ★ = 대기 보상 기준 ★ idleStarOf). 받은 수.
 *  C.915 (GDD 3-8 v6.631): 장신구가 아직 안 열렸으면(unlocks.accessory — 해방 클리어 뒤) 방어구만 — 옛 규칙은 종류를 방어구·장신구 중 무작위로 골라
 *  해방 전에 끼지도 못하는 장신구가 대기 보상으로 들어왔다(사용자 2026-12-17 "장비 아쥬커스까지 못끼는데, 대기보상으로 받은건가? 왜 가지고 있지.") */
function grantIdleGear(save: SaveData, n: number, nowMs: number, rand: () => number): number {
  const G = BALANCE.provisional.gear;
  const star = idleStarOf(save);
  const kind = featureUnlocked(save, 'accessory') ? undefined : 'armor';
  let got = 0;
  for (let i = 0; i < n && !gearFull(save.shared.gear); i++) {
    const roll = rollGear({ grade: rollGrade(G.dropGrades.normal!, rand), star, ...(kind ? { kind } : {}) }, rand);
    const it = grantGear(save.shared.gear, roll, nowMs);
    if (!it) break;
    save.runLog.gear.push({ at: nowMs, factionId: save.factionId, gearKind: roll.kind, grade: roll.grade, star: roll.star, ...(roll.legend ? { legend: roll.legend } : {}), source: 'idle' as const, kind: 'get', uid: it.uid });
    got++;
  }
  return got;
}

/** [받기] (GDD 92장 3번 · 3-8 v6.505): 쌓인 받을 보상을 한 번에 지급하고 비운다. 런 로그에는 요약 1건만 (88장 7번). 받을 것이 없으면 null.
 *  지급: 골드 · 걸음(다음 진화에 필요한 만큼까지 — 진화는 다음 원정 귀환 때 평소처럼) · 노력치(지금 비율대로, 상한까지) · 타일(열렸을 때, 뽑기 표) · 먹이(보관 상한까지) · 데리고 다니는 펫 친밀도(90장 5번)
 *  장비 = 가방 빈 칸만큼만, 넘치는 장비는 팔지 않고 idleGearHeld 로 남긴다(다음 [받기] 때 — 남긴 장비만 있어도 가방에 빈 칸이 있으면 받는다) */
export function claimIdle(save: SaveData, nowMs: number = Date.now(), rand: () => number = Math.random): IdleRecord | null {
  if (!idleClaimable(save)) return null;
  const p = save.idlePending;
  const timed = idleTimeClaimable(save) && p !== null;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const IX = BALANCE.provisional.idle;
  if (!timed) {
    // 남긴 장비만 (GDD 3-8 v6.505): 가방 빈 칸만큼 받고 나머지는 계속 남긴다. 시간 몫(idlePending)은 그대로
    const retro = grantOwedGear(save, nowMs);
    const idleGot = grantIdleGear(save, save.idleGearHeld, nowMs, rand);
    save.idleGearHeld -= idleGot;
    const got = retro + idleGot;
    const rec: IdleRecord = { at: nowMs, factionId: save.factionId, from: nowMs, hours: 0, activeHours: 0, share: 0, laps: 0, steps: 0, gold: 0, ev: 0, tiles: [], food: 0, gear: got, ...(heldGearCount(save) > 0 ? { gearHeld: heldGearCount(save) } : {}) };
    save.runLog.idle.push(rec);
    return rec;
  }
  const rate = idleRateOf(save.nest);
  const y = idleYield(p.activeHours, rate, idleStarOf(save));
  if (y.laps < 1) return null; // 한 바퀴도 못 돌았으면 받지 않고 쌓인 시간을 그대로 둔다 (GDD 222장 3)
  save.idlePending = null;
  save.shared.tradeCoins += y.gold;
  // 진화 걸음·노력치는 C.915 (GDD 3-8 v6.631)부터 대기 보상에서 뺐다 — 기록은 0
  const steps = 0;
  const ev = 0;
  const tiles: string[] = [];
  if (save.tiles.unlocked) {
    for (let i = 0; i < y.tiles; i++) {
      const id = rollTileDraw(save.factionId, false, rand);
      save.tiles.collection[id] = (save.tiles.collection[id] ?? 0) + 1;
      tiles.push(id);
    }
  }
  // 장비 (GDD 119장 5 · 3-8 v6.505): 남긴 장비 먼저 + 이번 정수 부분 + 남은 확률 굴림 — 가방 빈 칸만큼 받고 넘치면 남긴다(자동 판매 없음)
  // 장비 해금 전(C.840)에는 장비 몫 없음 — 굴리지도 않는다
  const gearOpen = gearUnlocked(save);
  const gearN = !gearOpen ? 0 : y.gear + (y.gearChance > 0 && rand() < y.gearChance ? 1 : 0);
  const owed = gearOpen ? save.idleGearHeld + gearN : 0;
  const retro = gearOpen ? grantOwedGear(save, nowMs) : 0; // 소급 장비 먼저
  const idleGot = grantIdleGear(save, owed, nowMs, rand);
  save.idleGearHeld = owed - idleGot;
  const gotGear = retro + idleGot;
  // 음식 (GDD 3-8 v6.650, C.932): 정수 부분 + 남은 확률 굴림 (자주 받아도 평균이 같다)
  const food = addFood(save.shared.food, IX.foodId as FoodId, y.food + (y.foodChance > 0 && rand() < y.foodChance ? 1 : 0));
  // 대기 모드 바퀴도 데리고 다니는 펫의 친밀도에 센다 (GDD 90장 5번, 바퀴는 이미 × 효율) — 받을 때 반영
  const pet = carriedPet(save.shared.pets);
  const pet2 = carriedPetsOf(save).pet2;
  if (pet) petLaps(save, pet.id, y.laps, nowMs);
  if (pet2) petLaps(save, pet2.id, y.laps, nowMs); // 2번째 칸 펫 (C.506)
  const rec: IdleRecord = { at: nowMs, factionId: save.factionId, from: p.from, hours: r2(p.hours), activeHours: r2(p.activeHours), share: r2(rate), laps: y.laps, steps, gold: y.gold, ev, tiles, food, gear: gotGear, ...(heldGearCount(save) > 0 ? { gearHeld: heldGearCount(save) } : {}) };
  save.runLog.idle.push(rec);
  return rec;
}

/** 쌓고 바로 받기 (C.140 의 자동 정산과 같은 결과 — 시험·도구용). 이번에 셀 만큼 꺼 두지 않았으면 null */
export function settleIdle(save: SaveData, nowMs: number = Date.now(), rand: () => number = Math.random): IdleRecord | null {
  return accrueIdle(save, nowMs) && idleClaimable(save) ? claimIdle(save, nowMs, rand) : null;
}

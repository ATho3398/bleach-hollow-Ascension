// 부활

import { newNest, reviveEvLossOf } from '../engine/nest';
import { cloneEvolution, newEvolution, nextStageSeed, zeroStats } from '../engine/evolution';
import { cloneLoadout } from '../engine/evolution';
import { STAT_IDS } from '../data/schema';
import { canWear, getSkin, validModelLook } from '../data/skins';
import type { SaveData } from './types';
import { trackRulesOf } from './tracks';
import { logVital } from './runLogs';
import { syncPetSlots } from './unlocks';
import { syncTrackFormMain } from './kit';

/** 부활 결과 */
export type ReviveResult = { ok: true; evLoss: number; prevTierIndex: number; prevFormId: string | null } | { ok: false };

/** 부활 (GDD 102-3): 사망 상태에서만. 노력치 전부 × (1 − 손실 비율)(내림, 교감 문턱별 50·40·30%), 진화 초기화(1단계, 진화 경로·진화체 비움 — 도감은 유지),
 *  배부름·컨디션은 시작값, 상태 전부 해제. 가진 물건·골드·타일·흡수 특성·도감·칭호·스킨·환생 계승·런 기록은 유지. 환생(22-7)과 달리 보상·횟수 없음 */
export function performRevive(save: SaveData, nowMs: number = Date.now()): ReviveResult {
  if (!save.nest.dead || save.activeExpedition != null) return { ok: false };
  const prev = save.evolution;
  const evLoss = reviveEvLossOf(save.nest.bond);
  // 퇴화 없는 트랙 (트랙 종류 devolution: false — 초월자, GDD 12-4 v6.028): 진화체·단계는 그대로, 노력치 손실만
  const evolution = trackRulesOf(save).devolution ? newEvolution(nextStageSeed(prev.stageSeed, 200 + save.runLog.vitals.length)) : { ...cloneEvolution(prev), ev: zeroStats() };
  delete evolution.evFree;
  for (const id of STAT_IDS) evolution.ev[id] = Math.floor(prev.ev[id] * (1 - evLoss));
  // 상한 밖 몫(튜토리얼 보상, GDD 217장 2)도 같은 비율로 — 일반 노력치처럼 따라간다
  if (prev.evFree) {
    const free = zeroStats();
    for (const id of STAT_IDS) free[id] = Math.min(evolution.ev[id], Math.floor(prev.evFree[id] * (1 - evLoss)));
    if (STAT_IDS.some((id) => free[id] > 0)) evolution.evFree = free;
  }
  if (prev.carry) evolution.carry = { ...prev.carry };
  if (prev.evCapBonus !== undefined) evolution.evCapBonus = prev.evCapBonus; // 환생으로 오른 노력치 상한은 부활해도 유지 (GDD 3-6)
  if (prev.abilities) evolution.abilities = cloneLoadout(prev.abilities); // 보유 특성은 부활해도 남는다 (GDD 126-1 수정 1)
  save.evolution = evolution;
  syncTrackFormMain(save); // 퇴화하면 1번 칸 잠금이 풀린다 (C.798)
  const fresh = newNest(nowMs);
  save.nest = { ...fresh, bond: save.nest.bond, bondDay: save.nest.bondDay, bondToday: save.nest.bondToday, ...(save.nest.bondDays ? { bondDays: save.nest.bondDays } : {}), careRequest: null };
  save.skin = save.skin && ((canWear(save.factionId, save.skin) && !getSkin(save.skin)?.tierLook) || validModelLook(save.factionId, save.skin)) ? save.skin : null;
  save.lastScreen = 'room';
  logVital(save, { at: nowMs, kind: 'revive', evLoss, tierIndex: prev.tierIndex, formId: prev.formId });
  syncPetSlots(save, nowMs); // 퇴화로 펫 칸이 줄면 2번째 펫은 보유 목록으로 (C.508 점검B 2 — 진화·환생·트랙 바꾸기와 같이)
  return { ok: true, evLoss, prevTierIndex: prev.tierIndex, prevFormId: prev.formId };
}
